import type { PartKeys } from './animation/edit';
import type { Animations } from './animation/schema';
import { hasBodyJoints, isBodyJoint } from './body-joints';
import { CLERK_PARTS, partShareOf, type KitPart } from './clerk-parts';
import { jointTitle, jointValue } from './kit-joints';
import { kitMotions, modelMotions, type ModelManifest, type ModelMotion } from './model-manifest';
import { puppetIn, puppetOf } from './puppets';
import type { Entity } from './room';

/*
 * A copy of CLERK or of the Z-PET made in Meshs, seen by the ateliers (lot CLERK-3, docs/197 § 8): its joints keep
 * their names and their groups in « Animer », a gesture ready made is laid within its limits.
 */

/** What « Animer » moves on an entity: the parts of its model, else the joints of the kit's. */
export function entityMotions(entity: Pick<Entity, 'model' | 'mechanism' | 'slime'>, manifest: ModelManifest | undefined): ModelMotion[] | undefined {
  // Its cannons are an option of its sheet.
  if (entity.slime) return kitMotions('slime')!.filter(({ id }) => id !== 'canons' || entity.slime!.laser);
  if (!manifest) return kitMotions(entity.model);
  // The game moves the body of a mobile robot whole, whatever draws it.
  if (hasBodyJoints(entity.model)) return [...kitMotions(entity.model)!.filter(({ id }) => isBodyJoint(id)), ...modelMotions(manifest)];
  const puppet = puppetOf(entity), copy = puppet && puppetIn(manifest.parts);
  const kits = new Map<string, KitPart>(copy?.puppet === puppet ? copy?.parts.map(({ part, kit }) => [part.id, kit]) : []);
  const motions = modelMotions(manifest).map(motion => {
    const kit = motion.kind === 'part' ? kits.get(motion.id) : undefined;
    if (!kit) return motion;
    const { joint } = kit, title = kit.id === joint.id ? jointTitle(joint) : `${joint.group} : ${kit.label.toLowerCase()}`;
    return { ...motion, name: kit.label, group: joint.group, title };
  });
  // What the game adds to the copy: the sheet and the box.
  return kits.size ? [...motions, ...(kitMotions(puppet!.kit) ?? []).filter(motion => motion.range?.unit === '%' && !puppet!.parts.some(part => part.joint.id === motion.id))] : motions;
}

/** The keys of a gesture (shares of the kit's travels) as shares of the parts of a copy, within their limits. */
export function gestureKeysFor(keys: readonly PartKeys[], manifest: Pick<ModelManifest, 'parts'> | undefined): readonly PartKeys[] {
  const found = manifest && puppetIn(manifest.parts)?.parts;
  if (!found) return keys;
  const parts = new Map(found.map(item => [item.part.id, item]));
  return keys.flatMap(track => {
    const item = parts.get(track.part);
    if (!item) return track.part.startsWith('feuille') || track.part.startsWith('classeur') ? [track] : [];
    return [{ ...track, keys: track.keys.map(([t, share]) => [t, Math.round(partShareOf(item.kit, item.part, jointValue(item.kit.joint, share), true) * 1000) / 1000] as const) }];
  });
}

/** The two ends of each part (° or m from the modelled pose). */
export type PartEnds = ReadonlyMap<string, readonly [low: number, high: number]>;
export const kitEnds = (parts: readonly KitPart[]): PartEnds => new Map(parts.map(part => [part.id, [part.from, part.to]]));
export const clerkEnds: PartEnds = kitEnds(CLERK_PARTS);
export const publishedEnds = ({ parts }: Pick<ModelManifest, 'parts'>): PartEnds => new Map(parts.map(part => [part.id, [part.min ?? 0, (part.min ?? 0) + part.travel]]));

/**
 * The animations of a level once `entities` are drawn by a model whose parts have other ends: a key
 * keeps its angle, stopped at the new end. Tracks shared with other objects stay as they are.
 */
export function refitParts(section: Animations, entities: ReadonlySet<string>, before: PartEnds, after: PartEnds): Animations {
  let changed = false;
  const clips = section.clips.map(clip => {
    const tracks = clip.tracks.map(track => {
      if (track.type !== 'keys' || track.property !== 'model.part' || !track.part || !track.targets.every(id => entities.has(id))) return track;
      const from = before.get(track.part), to = after.get(track.part);
      if (!from || !to || to[0] === to[1] || Math.abs(from[0] - to[0]) + Math.abs(from[1] - to[1]) < 1e-4) return track;
      changed = true;
      return { ...track, keys: track.keys.map(key => (typeof key.v === 'number' ? { ...key, v: Math.round(Math.min(1, Math.max(0, (from[0] + (from[1] - from[0]) * key.v - to[0]) / (to[1] - to[0]))) * 1000) / 1000 } : key)) };
    });
    return { ...clip, tracks };
  });
  return changed ? { ...section, clips } : section;
}
