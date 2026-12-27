import { compose, decompose, invert, multiply, transformPoint } from '../geometry/matrix';
import type { Vec3 } from '../geometry/mesh';
import { localMatrix, meshOf, subtree, worldMatrix, type AssetClip, type AssetNode, type AssetPart, type MeshAsset } from './mesh-asset';

/**
 * Moving parts of an asset (lot M10, docs/53 § 7.6). Pure: what a part's motion is, where the
 * nodes are for a given pose (the atelier's « Essayer » slider), how the published GLB is cut
 * into a fixed body and moving parts, and the pivot presets of a node.
 *
 * A part moves its node about the node's own origin, along its own axis, exactly as the room's
 * `ModelRig` moves the published node (`rendering/imported-model.ts`): for a turn the local
 * rotation becomes `rest × axisAngle`, for a slide the position moves along the rest-rotated
 * axis. The scale stays outside the motion (three.js composes T · R · S).
 */

const AXES: Record<AssetPart['axis'], Vec3> = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };

/** Where a part is at `share`: from its `min` (share 0, 0 when absent) to `travel` (share 1). */
export function partAmount(part: Pick<AssetPart, 'travel' | 'min'>, share: number) {
  const from = part.min ?? 0;
  return from + (part.travel - from) * share;
}

/** The share at which a part stands in its modelled pose (amount 0), within 0..1. */
export function modelledShare(part: Pick<AssetPart, 'travel' | 'min'>) {
  const from = part.min ?? 0;
  return part.travel === from ? 0 : Math.min(1, Math.max(0, -from / (part.travel - from)));
}

/** The motion of a part at `share` (0: its `min`, at rest; 1: full travel), in the node's unscaled frame. */
export function partMotion(part: Pick<AssetPart, 'kind' | 'axis' | 'travel' | 'min'>, share: number): number[] {
  const amount = partAmount(part, share);
  const axis = AXES[part.axis];
  if (part.kind === 'slide') return compose([axis[0] * amount, axis[1] * amount, axis[2] * amount], [0, 0, 0], [1, 1, 1]);
  const angles: Vec3 = [axis[0] * amount, axis[1] * amount, axis[2] * amount];
  return compose([0, 0, 0], angles, [1, 1, 1]);
}

/** A node's local matrix with a motion between its rotation and its scale (T · R · M · S). */
export function posedLocal(node: Pick<AssetNode, 'position' | 'rotation' | 'scale'>, motion: number[] | undefined): number[] {
  if (!motion) return localMatrix(node);
  return multiply(compose(node.position, node.rotation, [1, 1, 1]), multiply(motion, compose([0, 0, 0], [0, 0, 0], node.scale)));
}

/**
 * World matrices of every node for a pose: `shares` gives the share (0..1) of each part by id;
 * parts not named stay at rest.
 */
export function posedMatrices(asset: Pick<MeshAsset, 'nodes' | 'config'>, shares: ReadonlyMap<string, number>): Map<string, number[]> {
  const motionOf = new Map<string, number[]>();
  for (const part of asset.config.parts) {
    const share = shares.get(part.id);
    if (share !== undefined && (share !== 0 || part.min)) motionOf.set(part.node, partMotion(part, share));
  }
  const byId = new Map(asset.nodes.map(node => [node.id, node]));
  const result = new Map<string, number[]>();
  const visit = (id: string, depth: number): number[] => {
    const known = result.get(id);
    if (known) return known;
    const node = byId.get(id)!;
    const local = posedLocal(node, motionOf.get(id));
    const parent = node.parent !== undefined && byId.has(node.parent) && depth < 64 ? visit(node.parent, depth + 1) : undefined;
    const matrix = parent ? multiply(parent, local) : local;
    result.set(id, matrix);
    return matrix;
  };
  for (const node of asset.nodes) visit(node.id, 0);
  return result;
}

/** Where a part is (° or m from its modelled pose) when nothing moves it. */
export const restAmount = (part: Pick<AssetPart, 'travel' | 'min' | 'rest' | 'input'>) => (part.rest && part.input === 'value' ? Math.round(partAmount(part, modelledShare(part)) * 1e6) / 1e6 || 0 : part.min ?? 0);

/**
 * Liaisons (lot AR-1, docs/105): the asset as the published model holds it. A part with a `min`
 * rests there, or at its modelled pose when `rest` says so (lot CLERK-3): its node is turned (or
 * slid) to that place once for all, and its two ends are counted from it.
 * The same asset when every part rests as it is modelled.
 */
export function bakeLimits<T extends Pick<MeshAsset, 'nodes' | 'config'>>(asset: T): T {
  const moved = new Map(asset.config.parts.filter(restAmount).map(part => [part.node, part]));
  if (!moved.size) return asset;
  const near = (value: number) => Math.round(value * 1e6) / 1e6 || 0;
  return {
    ...asset,
    nodes: asset.nodes.map(node => {
      const part = moved.get(node.id);
      if (!part) return node;
      const posed = decompose(multiply(compose(node.position, node.rotation, [1, 1, 1]), partMotion({ ...part, min: undefined, travel: restAmount(part) }, 1)));
      return { ...node, position: posed.position.map(near) as Vec3, rotation: posed.rotation.map(near) as Vec3 };
    }),
    config: {
      ...asset.config,
      parts: asset.config.parts.map(part => {
        const at = restAmount(part);
        if (!at) return part;
        const { min = 0, ...rest } = part, low = near(min - at);
        return { ...rest, travel: near(part.travel - at), ...(low ? { min: low } : {}) };
      }),
    },
  };
}

/** The part a node moves with: its own, else its nearest ancestor's (undefined: the fixed body). */
export function partOfNode(asset: Pick<MeshAsset, 'nodes' | 'config'>, id: string): AssetPart | undefined {
  const byNode = new Map(asset.config.parts.map(part => [part.node, part]));
  const byId = new Map(asset.nodes.map(node => [node.id, node]));
  for (let node = byId.get(id), guard = 0; node && guard < 64; node = node.parent === undefined ? undefined : byId.get(node.parent), guard++) {
    const part = byNode.get(node.id);
    if (part) return part;
  }
  return undefined;
}

export interface PartBucket {
  readonly part: AssetPart;
  /** The part it is carried by (a hand on an arm), or undefined: on the fixed body. */
  readonly parent?: string;
  /** Rest matrix relative to the carrying part's node (or to the asset). */
  readonly local: number[];
  /** The part node's world matrix at rest. */
  readonly world: number[];
}

/**
 * How the published model is cut: the fixed body (every mesh node moving with no part) and one
 * bucket per part, parents before children, each mesh node in exactly one place.
 */
export function partLayout(asset: Pick<MeshAsset, 'nodes' | 'config'>): { parts: PartBucket[]; meshesOf: Map<string | undefined, string[]> } {
  const meshesOf = new Map<string | undefined, string[]>();
  for (const node of asset.nodes) {
    if (node.kind !== 'mesh') continue;
    const owner = partOfNode(asset, node.id)?.id;
    const list = meshesOf.get(owner) ?? [];
    list.push(node.id);
    meshesOf.set(owner, list);
  }
  const byId = new Map(asset.nodes.map(node => [node.id, node]));
  const depthOf = (id: string) => {
    let depth = 0;
    for (let node = byId.get(id); node?.parent !== undefined && depth < 64; node = byId.get(node.parent)) depth++;
    return depth;
  };
  const ordered = [...asset.config.parts].sort((a, b) => depthOf(a.node) - depthOf(b.node));
  const parts = ordered.map(part => {
    const node = byId.get(part.node)!;
    const parent = node.parent !== undefined ? partOfNode(asset, node.parent) : undefined;
    const world = worldMatrix(asset, part.node);
    const local = parent ? multiply(invert(worldMatrix(asset, parent.node)), world) : world;
    return { part, ...(parent ? { parent: parent.id } : {}), local, world };
  });
  return { parts, meshesOf };
}

export type PivotPreset = 'center' | 'bottom' | 'top' | 'left' | 'right' | 'back' | 'front';
export const pivotPresets: readonly { id: PivotPreset; label: string }[] = [
  { id: 'center', label: 'Centre' }, { id: 'bottom', label: 'Dessous' }, { id: 'top', label: 'Dessus' },
  { id: 'left', label: 'Gauche (−X)' }, { id: 'right', label: 'Droite (+X)' }, { id: 'back', label: 'Arrière (−Z)' }, { id: 'front', label: 'Avant (+Z)' },
];

/** The box of a node and what it holds, in the node's own space (undefined: no geometry). */
export function localBounds(asset: MeshAsset, id: string): { min: Vec3; max: Vec3 } | undefined {
  const base = invert(worldMatrix(asset, id));
  const min: Vec3 = [Infinity, Infinity, Infinity];
  const max: Vec3 = [-Infinity, -Infinity, -Infinity];
  let any = false;
  for (const nodeId of subtree(asset, id)) {
    const node = asset.nodes.find(item => item.id === nodeId)!;
    const mesh = meshOf(asset, node);
    if (!mesh) continue;
    const matrix = multiply(base, worldMatrix(asset, nodeId));
    const used = new Set(mesh.faces.flatMap(face => face.verts));
    for (const v of used) {
      const p = transformPoint(matrix, [mesh.positions[v * 3]!, mesh.positions[v * 3 + 1]!, mesh.positions[v * 3 + 2]!]);
      for (let k = 0; k < 3; k++) {
        min[k] = Math.min(min[k]!, p[k]!);
        max[k] = Math.max(max[k]!, p[k]!);
      }
      any = true;
    }
  }
  return any ? { min, max } : undefined;
}

/** A pivot preset of a node, in its own space: the centre of its box or of one of its sides. */
export function pivotPoint(asset: MeshAsset, id: string, preset: PivotPreset): Vec3 | undefined {
  const box = localBounds(asset, id);
  if (!box) return undefined;
  const centre: Vec3 = [(box.min[0] + box.max[0]) / 2, (box.min[1] + box.max[1]) / 2, (box.min[2] + box.max[2]) / 2];
  switch (preset) {
    case 'center': return centre;
    case 'bottom': return [centre[0], box.min[1], centre[2]];
    case 'top': return [centre[0], box.max[1], centre[2]];
    case 'left': return [box.min[0], centre[1], centre[2]];
    case 'right': return [box.max[0], centre[1], centre[2]];
    case 'back': return [centre[0], centre[1], box.min[2]];
    case 'front': return [centre[0], centre[1], box.max[2]];
  }
}

/** A smooth arrival is drawn by this many straight pieces: the atelier, the GLB and the room the same. */
export const CLIP_SMOOTH_PIECES = 8;
/** A sharp arrival holds the previous pose until this long before its key (at most half the gap). */
export const CLIP_SNAP_SECONDS = 0.01;

/**
 * The break points of a clip (version 6): its keys, and between two keys what the arrival asks —
 * a smooth one (`smoothstep`) by `CLIP_SMOOTH_PIECES` pieces, a sharp one by the pose held until
 * just before the key. Shares go straight from one point to the next: that is what the atelier
 * shows, what the published animation stores (`LINEAR`) and so what the room plays.
 */
export function clipPoints(clip: Pick<AssetClip, 'keys'>): { at: number; shares: readonly number[] }[] {
  const points: { at: number; shares: readonly number[] }[] = [];
  clip.keys.forEach((key, k) => {
    const before = clip.keys[k - 1];
    if (before && key.ease === 'smooth') {
      for (let piece = 1; piece < CLIP_SMOOTH_PIECES; piece++) {
        const u = piece / CLIP_SMOOTH_PIECES;
        const s = u * u * (3 - 2 * u);
        points.push({ at: before.at + (key.at - before.at) * u, shares: before.shares.map((from, c) => from + (key.shares[c]! - from) * s) });
      }
    } else if (before && key.ease === 'snap') {
      points.push({ at: key.at - Math.min(CLIP_SNAP_SECONDS, (key.at - before.at) / 2), shares: before.shares });
    }
    points.push({ at: key.at, shares: key.shares });
  });
  return points;
}

/**
 * Shares of a clip's parts at `time` seconds: straight between the two break points around it
 * (`clipPoints`), the first key before 0, the last after the end — what the published animation plays.
 */
export function clipShares(clip: Pick<AssetClip, 'parts' | 'keys'>, time: number): Map<string, number> {
  const points = clipPoints(clip);
  let next = points.findIndex(point => point.at > time);
  if (next < 0) next = points.length;
  const before = points[Math.max(0, next - 1)]!;
  const after = points[Math.min(points.length - 1, next)]!;
  const span = after.at - before.at;
  const t = span > 0 ? Math.min(1, Math.max(0, (time - before.at) / span)) : 0;
  return new Map(clip.parts.map((part, index) => [part, before.shares[index]! + (after.shares[index]! - before.shares[index]!) * t]));
}

/** Length of a clip: the time of its last key. */
export const clipDuration = (clip: Pick<AssetClip, 'keys'>) => clip.keys[clip.keys.length - 1]!.at;
