import type { PartKeys } from './animation/edit';
import { builtMoves, ownVersion } from './built-moves';
import { layModes, modesOf, withTraits, type ReadyModes } from './character-modes';
import { entityMotions } from './clerk-copy';
import { hasBodyJoints } from './body-joints';
import { BODY_JOINTS } from './kit-joint-list';
import { mobileRobot } from './mobile-robots';
import { CLERK_JOINTS, jointShare, jointTitle, QUADRUPED_JOINTS, SLIME_JOINTS, Z_PET_JOINTS, type KitJoint } from './kit-joints';
import type { ModeTraits } from './mode-traits';
import { puppetOf } from './puppets';
import type { Entity, Room } from './room';

/*
 * « Sa fin » (docs/238 § 7): a mood in which a character is out of action, beaten, broken down or asleep. The game
 * only knows that it does nothing there (`modeTraits[mode].out`); how it lies is an animation of the level laid here
 * in place of its rest, changed like any other. What takes it out of there (repaired, woken up) is a passage.
 */
export type End = NonNullable<ModeTraits['out']>;
export const ENDS: Readonly<Record<End, { readonly label: string; readonly pose: string; readonly title: string }>> = {
  beaten: { label: 'Vaincu', pose: 'Vaincu', title: 'Il s’écroule et ne fait plus rien' },
  broken: { label: 'En panne', pose: 'En panne', title: 'Il se fige de travers, avec quelques à-coups' },
  asleep: { label: 'Endormi', pose: 'Endormi', title: 'Il dort et respire, sans réagir à R-01' },
};

type Track = readonly (readonly [t: number, value: number])[];
type Pose = Readonly<Record<string, number | Track>>;
/** A jolt now and then, around a value. */
const jolt = (value: number, by: number, at = 0): Track => [[0, value], [at + 1, value], [at + 1.08, value + by], [at + 1.16, value], [at + 1.24, value + by / 2], [at + 1.32, value], [4, value]];
const breathes = (low: number, high: number): Track => [[0, low], [2, high], [4, low]];
const SLIME: Readonly<Record<End, Pose>> = {
  beaten: { 'corps-hauteur': breathes(52, 58), 'corps-largeur': breathes(130, 126), paupieres: 100 },
  broken: { 'corps-hauteur': jolt(82, 10), 'corps-largeur': 112, 'corps-penche': jolt(16, 10), paupieres: jolt(55, -40, 1), 'regard-haut': -60 },
  asleep: { 'corps-hauteur': breathes(90, 96), 'corps-largeur': breathes(105, 102), paupieres: 100 },
};
const DOG: Readonly<Record<End, Pose>> = {
  beaten: { 'corps-monte': -0.2, 'corps-penche': 14, 'tete-leve': -32, 'tete-penche': 24, 'tete-tourne': 20, antenne: 40 },
  broken: { 'corps-monte': -0.08, 'corps-cabre': 7, 'corps-penche': 5, 'tete-leve': -18, 'tete-tourne': jolt(24, 14), 'tete-penche': 18, antenne: jolt(-30, 60, 1) },
  asleep: { 'corps-monte': breathes(-0.2, -0.186), 'tete-leve': breathes(-28, -24), 'tete-tourne': 28, 'tete-penche': 12, antenne: 30 },
};
const CLERK: Readonly<Record<End, Pose>> = {
  beaten: { 'buste-tourne': -24, 'tete-incline': 45, 'tete-tourne': -30, 'epaule-droit-leve': -20, 'coude-droit': 20, 'epaule-gauche-leve': -20, 'coude-gauche': 20 },
  broken: { 'buste-tourne': 18, 'tete-tourne': jolt(110, 25), 'tete-incline': -20, 'epaule-droit-leve': jolt(95, 12, 1), 'coude-droit': 60 },
  asleep: { 'tete-incline': breathes(45, 40), 'tete-tourne': 0 },
};
const PET: Readonly<Record<End, Pose>> = {
  beaten: { 'paupiere-droite': 100, 'paupiere-gauche': 100, 'oreille-droite': -27, 'oreille-gauche': -27, bascule: 9 },
  broken: { 'paupiere-droite': 65, 'paupiere-gauche': jolt(10, 60, 1), 'oreille-droite': jolt(20, -30), 'oreille-gauche': -25, bec: 18, bascule: 5 },
  asleep: { 'paupiere-droite': 100, 'paupiere-gauche': 100, 'oreille-droite': breathes(-22, -17), 'oreille-gauche': breathes(-22, -17), bascule: breathes(3, 1) },
};
/** A robot on wheels, whose body alone speaks. */
const MOBILE: Readonly<Record<End, Pose>> = {
  beaten: { 'corps-penche': 26, 'corps-cabre': -10 },
  broken: { 'corps-penche': jolt(9, 6), 'corps-cabre': -8, 'corps-tourne': jolt(14, -9, 1) },
  asleep: { 'corps-cabre': breathes(-4, -2.5) },
};
/** Its joints, its poses, and the movements it makes when it minds nobody. */
function bodyOf(entity: Entity): { readonly joints: readonly KitJoint[]; readonly poses: Readonly<Record<End, Pose>>; readonly rests: readonly string[] } | undefined {
  if (entity.slime) return { joints: SLIME_JOINTS, poses: SLIME, rests: ['sleep'] };
  // A copy published from Meshs has other ends: its author poses it.
  if (entity.importedModel) return undefined;
  const puppet = puppetOf(entity)?.id;
  if (hasBodyJoints(entity.model) && mobileRobot(entity)) return { joints: BODY_JOINTS, poses: MOBILE, rests: ['rests'] };
  if (puppet === 'companion') return { joints: QUADRUPED_JOINTS, poses: DOG, rests: ['rests'] };
  if (puppet === 'clerk') return { joints: CLERK_JOINTS, poses: CLERK, rests: ['type', 'file'] };
  return puppet === 'z-pet' ? { joints: Z_PET_JOINTS, poses: PET, rests: ['sleep'] } : undefined;
}
const keysOf = (joints: readonly KitJoint[], pose: Pose): PartKeys[] => Object.entries(pose).map(([id, value]) => {
  const joint = joints.find(item => item.id === id)!, track: Track = typeof value === 'number' ? [[0, value]] : value;
  return { part: id, title: jointTitle(joint), ease: 'smoothstep' as const, keys: track.map(([t, v]) => [t, Math.round(Math.min(1, Math.max(0, jointShare(joint, v))) * 1000) / 1000] as const) };
});

/** What it is in a mood: in action (undefined), or out of it; its pose there is laid with it, or taken away. */
export function setEnd(room: Room, id: string, mode: string, end: End | undefined): Room {
  const entity = room.entities.find(item => item.id === id);
  if (!entity) return room;
  const body = bodyOf(entity), before = entity.modeTraits?.[mode], moves: Record<string, string> = { ...before?.moves };
  const gone = new Set<string>();
  if (before?.out) for (const move of body?.rests ?? []) if (moves[move]) { gone.add(moves[move]); delete moves[move]; }
  const traits = (change: Parameters<typeof withTraits>[2]) => (now: Room): Room => ({ ...now, entities: now.entities.map(item => (item.id === id ? withTraits(item, mode, change) : item)) });
  let next = traits({ out: end, moves: Object.keys(moves).length ? moves : undefined })(room);
  const used = JSON.stringify([next.entities, next.reactions]);
  if (gone.size && next.animations) next = { ...next, animations: { ...next.animations, clips: next.animations.clips.filter(clip => !gone.has(clip.id) || used.includes(`"${clip.id}"`)) } };
  const first = end && body && !body.rests.some(move => moves[move]) ? builtMoves(entity).find(move => move.id === body.rests[0]) : undefined;
  if (!end || !body || !first || !entityMotions(entity, undefined)) return next;
  const made = ownVersion(next, next.entities.find(item => item.id === id)!, { ...first, label: ENDS[end].pose, seconds: 4, loop: true }, keysOf(body.joints, body.poses[end]), mode);
  if (!made) return next;
  return traits({ moves: { ...moves, ...Object.fromEntries(body.rests.map(move => [move, made.clip])) } })(made.room);
}

/** A ready-made set of moods, its ends posed. */
export function layMoods(room: Room, id: string, ready: ReadyModes): Room {
  let next = layModes(room, id, ready);
  const entity = next.entities.find(item => item.id === id);
  for (const mode of modesOf(next, entity)?.names ?? []) {
    const end = entity?.modeTraits?.[mode]?.out;
    if (end) next = setEnd(next, id, mode, end);
  }
  return next;
}
