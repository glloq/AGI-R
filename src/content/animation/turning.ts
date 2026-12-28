import type { Entity } from '../room';
import { behaviour as findBehaviour, reader } from './behaviours';
import type { AnimationClip } from './schema';
import { followsParent } from './validate';

/**
 * Which obstacles turn with their picture (docs/224, ADR 0296). Pure: the engine (what it computes
 * at each tick), the world (what R-01 meets) and the Lab (what it says) all read the answer here.
 */
export type Turnable = Pick<Entity, 'id' | 'position' | 'size' | 'solid'> & Partial<Entity>;
type RotationTrack = Extract<AnimationClip['tracks'][number], { type: 'keys' | 'behaviour' }>;

/** A plain solid: nothing else decides where it stands, and it is not walked up as a slope. */
export const plainSolid = (entity: Partial<Turnable>) => entity.solid === true && !entity.mechanism && !entity.grippable && !entity.mount && !entity.structure &&
  !entity.route && !entity.trap && !entity.spring && !entity.spin && !entity.jacks && !entity.slime && !entity.shear && !entity.hold &&
  entity.shape !== 'ramp' && entity.shape !== 'stairs' && entity.shape !== 'curve' &&
  !(entity.mesh?.robot === false && entity.mesh.camera === false && entity.mesh.optics === false);

/** The rotation tracks that play, by the object they turn. */
function rotations(clips: readonly AnimationClip[]) {
  const found = new Map<string, RotationTrack[]>();
  for (const clip of clips) {
    for (const track of clip.tracks) {
      if (!track.enabled || (track.type !== 'keys' && track.type !== 'behaviour') || track.property !== 'transform.rotation' || track.part) continue;
      for (const target of track.targets) found.set(target, [...found.get(target) ?? [], track]);
    }
  }
  return found;
}

/** Axes (0 x, 1 y, 2 z) a track ever turns about. */
function axesOf(track: RotationTrack): number[] {
  if (track.type === 'keys') return [0, 1, 2].filter(axis => track.keys.some(({ v }) => Array.isArray(v) && Math.abs(v[axis] as number) > 1e-6));
  const text = findBehaviour(track.behaviour) && reader(findBehaviour(track.behaviour)!, track.params).text('axis');
  return text ? ['xyz'.indexOf(text)] : [0, 1, 2];
}

/**
 * Turning on itself about the middle of a square section (a wheel, a gear, a post): a single box
 * then holds the same place at every angle, near enough, and costs nothing. Boxes drawn on the
 * object (`colliders`) say its real shape: they always turn.
 */
function inPlace(entity: Turnable, tracks: readonly RotationTrack[]) {
  if (entity.colliders?.length || entity.fittings?.length) return false;
  const axes = new Set(tracks.flatMap(axesOf));
  if (axes.size !== 1) return axes.size === 0;
  const [axis] = [...axes] as [number];
  const [a, b] = [0, 1, 2].filter(other => other !== axis) as [number, number];
  if (tracks.some(({ pivot }) => pivot && Math.hypot(pivot[a]!, pivot[b]!) > 0.01)) return false;
  const [width, height] = [entity.size[a]!, entity.size[b]!];
  return Math.abs(width - height) <= 0.05 * Math.max(width, height);
}

/** Whether a rotation track ever turns what it plays on. */
export const turns = (track: RotationTrack) => axesOf(track).length > 0;
/** A plain solid that turns like a wheel: its obstacle is the same at every angle (the Lab says so). */
export const turnsInPlace = (entity: Turnable, track: RotationTrack) => plainSolid(entity) && turns(track) && inPlace(entity, [track]);

export interface TurnedObstacles {
  /** Each solid that turns: the objects that carry it, farthest ancestor first, itself last. */
  readonly solids: ReadonlyMap<string, readonly string[]>;
  /** Every object of those chains: its moves are simulated, not only drawn. */
  readonly movers: ReadonlySet<string>;
}

/** The solids of a room that its clips turn, themselves or by what they are attached to; undefined: none. */
export function turnedObstacles(entities: readonly Turnable[], clips: readonly AnimationClip[]): TurnedObstacles | undefined {
  const turning = rotations(clips);
  if (!turning.size) return undefined;
  const byId = new Map(entities.map(entity => [entity.id, entity]));
  const solids = new Map<string, readonly string[]>();
  const movers = new Set<string>();
  for (const entity of entities) {
    if (!plainSolid(entity)) continue;
    const chain = [entity];
    for (let at = entity; at.parent !== undefined && followsParent(at) && chain.length < 64;) {
      const parent = byId.get(at.parent);
      if (!parent) break;
      chain.unshift(at = parent);
    }
    // On a platform or a robot that travels, the route decides (route-clips.ts).
    if (chain.some(item => item.route || item.trap || item.spin)) continue;
    const own = turning.get(entity.id);
    const turned = chain.some(item => (item === entity ? own && !inPlace(entity, own) : turning.get(item.id)?.some(track => axesOf(track).length)));
    if (!turned) continue;
    solids.set(entity.id, chain.map(item => item.id));
    for (const { id } of chain) movers.add(id);
  }
  return solids.size ? { solids, movers } : undefined;
}
