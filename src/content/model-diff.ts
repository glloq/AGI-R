import { MODEL_LIMITS, modelManifestSchema, partIdOf, type ModelClip, type ModelManifest, type ModelPart, type NodeRole } from './model-manifest';

/** What the importer reads from the new file (no Three.js: names, roles, clips, bounds). */
export interface ModelShape {
  readonly nodes: readonly { readonly name: string; readonly role: NodeRole; readonly partId?: string }[];
  readonly clips: readonly string[];
  readonly size: readonly [number, number, number];
  readonly center: readonly [number, number, number];
  readonly colliders: ModelManifest['colliders'];
}

/**
 * Differences between a stored model and its new version (docs/05 « Réimportation non
 * destructive », P3d). Parts are matched by their stable id (`agirPart`), then by node name; a
 * part found under neither is broken and blocks the replacement until it is mapped or removed.
 */
export interface ModelDiff {
  readonly kept: ModelPart[];
  /** Parts found by id under another node name (renamed in Blender): kept, renamed. */
  readonly renamed: { part: ModelPart; node: string }[];
  readonly broken: ModelPart[];
  /** New PIVOT_ / SLIDE_ nodes, proposed as new parts. */
  readonly added: ModelPart[];
  readonly clipsKept: ModelClip[];
  readonly clipsBroken: ModelClip[];
  readonly clipsAdded: ModelClip[];
  /** Largest relative change of a side of the model's box (0.1 = 10 %). */
  readonly sizeChange: number;
  /** Nodes a broken part may be mapped to (not used by another part). */
  readonly free: string[];
}

export function diffModel(previous: ModelManifest, shape: ModelShape): ModelDiff {
  const byId = new Map(shape.nodes.filter(node => node.partId).map(node => [node.partId!, node.name]));
  const names = new Set(shape.nodes.map(node => node.name));
  const kept: ModelPart[] = [];
  const renamed: { part: ModelPart; node: string }[] = [];
  const broken: ModelPart[] = [];
  for (const part of previous.parts) {
    const node = byId.get(part.id);
    if (node !== undefined && node !== part.node) renamed.push({ part, node });
    else if (node !== undefined || names.has(part.node)) kept.push(part);
    else broken.push(part);
  }
  const used = new Set([...kept.map(part => part.node), ...renamed.map(item => item.node)]);
  const taken = new Set(previous.parts.map(part => part.id));
  const added: ModelPart[] = [];
  for (const node of shape.nodes) {
    if ((node.role !== 'pivot' && node.role !== 'slide') || used.has(node.name) || (node.partId && taken.has(node.partId))) continue;
    const id = node.partId && !taken.has(node.partId) ? node.partId : partIdOf(node.name, taken);
    taken.add(id);
    added.push({ id, node: node.name, kind: node.role === 'pivot' ? 'turn' : 'slide', axis: node.role === 'pivot' ? 'x' : 'y', travel: node.role === 'pivot' ? 90 : 0.2, input: 'in', seconds: 0.4 });
  }
  const clipNames = new Set(shape.clips);
  const clipsKept = previous.clips.filter(clip => clipNames.has(clip.name));
  const clipsBroken = previous.clips.filter(clip => !clipNames.has(clip.name));
  const clipIds = new Set(previous.clips.map(clip => clip.id));
  const clipsAdded: ModelClip[] = [];
  for (const name of shape.clips) {
    if (previous.clips.some(clip => clip.name === name)) continue;
    const id = partIdOf(name || 'clip', clipIds);
    clipIds.add(id);
    clipsAdded.push({ id, name, input: 'in' });
  }
  const sizeChange = Math.max(...previous.size.map((value, k) => Math.abs(shape.size[k]! - value) / value));
  const free = shape.nodes.filter(node => node.role !== 'collider' && node.role !== 'ignored' && !used.has(node.name)).map(node => node.name);
  return { kept, renamed, broken, added, clipsKept, clipsBroken, clipsAdded, sizeChange, free };
}

/** For each broken part or clip: the node (or clip) it now follows, or `remove`. */
export type Mapping = Readonly<Record<string, string>>;

/** Broken parts and clips that still need a choice. */
export function unresolved(diff: ModelDiff, parts: Mapping, clips: Mapping) {
  return [
    ...diff.broken.filter(part => !parts[part.id]).map(part => `pièce « ${part.id} » (nœud ${part.node})`),
    ...diff.clipsBroken.filter(clip => !clips[clip.id]).map(clip => `clip « ${clip.name} »`),
  ];
}

/**
 * The manifest of the new version: every setting of the author is kept (label, role, axes,
 * travels, inputs), parts follow their node (renamed or mapped), removed ones are dropped, and new
 * nodes and clips are added when `addNew`. Throws while a broken reference has no choice.
 */
export function mergeManifest(previous: ModelManifest, shape: ModelShape, diff: ModelDiff, parts: Mapping, clips: Mapping, addNew = true): ModelManifest {
  const missing = unresolved(diff, parts, clips);
  if (missing.length) throw new Error(`Références cassées à résoudre : ${missing.join(', ')}.`);
  const renamed = new Map(diff.renamed.map(item => [item.part.id, item.node]));
  const nextParts = previous.parts.flatMap(part => {
    if (renamed.has(part.id)) return [{ ...part, node: renamed.get(part.id)! }];
    if (!diff.broken.includes(part)) return [part];
    const choice = parts[part.id]!;
    return choice === 'remove' ? [] : [{ ...part, node: choice }];
  });
  const nextClips = previous.clips.flatMap(clip => {
    if (!diff.clipsBroken.includes(clip)) return [clip];
    const choice = clips[clip.id]!;
    return choice === 'remove' ? [] : [{ ...clip, name: choice }];
  });
  if (addNew) {
    nextParts.push(...diff.added.filter(part => !nextParts.some(item => item.node === part.node)));
    nextClips.push(...diff.clipsAdded.filter(clip => !nextClips.some(item => item.name === clip.name)));
  }
  const articulated = nextParts.length > 0 || nextClips.length > 0;
  return modelManifestSchema.parse({
    ...previous,
    size: [...shape.size], center: [...shape.center],
    colliders: shape.colliders.length ? shape.colliders : previous.colliders,
    parts: nextParts.slice(0, MODEL_LIMITS.parts), clips: nextClips.slice(0, MODEL_LIMITS.clips),
    role: articulated ? 'articulated' : previous.role === 'articulated' ? 'decor' : previous.role,
  });
}
