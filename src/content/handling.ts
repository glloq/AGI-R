import { ridable } from './riders';
import { kitAssetFits, kitAssetFor } from './asset-kit';
import { decorFunction } from './catalog-sections';
import { MASS_OF } from './handling-mass';
import { meshKind, toKind, toPhysics, physicsMode } from './mesh-config';
import { kitPhysics } from './physics-authoring';
import { combineSurfaces, NEUTRAL_SURFACE, PHYSICS_RANGES, resolveSurface, type PhysicsConfig } from './physics-materials';
import { pushPreset } from './push-presets';
import { descendants, supportOf } from './hierarchy';
import { carriable, CARRY_MAX, HOLD_MAX, holdSummary, LIFT, PUSH_CAPACITY, robotModeIds, robotModeLabels, type RobotModeId } from './robot-modes';
import type { Entity, Room } from './room';

/**
 * What R-01 does with an object (PORTER-1, docs/193, ADR 0265): one choice of four for every object
 * of the Lab. Read from the fields the engine plays (`push-block`, `grippable`, `hold`), never
 * stored apart from them. Studio side only.
 */
export const handlings = ['fixed', 'push', 'drag', 'carry'] as const;
export type Handling = (typeof handlings)[number];

export const HANDLING_LABELS: Readonly<Record<Handling, string>> = { fixed: 'Fixe', push: 'Pousser', drag: 'Traîner', carry: 'Porter' };
export const HANDLING_HELP: Readonly<Record<Handling, string>> = {
  fixed: 'R-01 ne le bouge pas.',
  push: 'R-01 le pousse en roulant contre lui.',
  drag: 'R-01 le pousse, ou le tient (G) pour le tirer et le tourner.',
  carry: 'R-01 le prend dans ses mains (G) : il le pose, l’empile ou le lance.',
};

/** Above this side (m) a thing taken off the floor is a solid one, that also blocks R-01 and can be pushed. */
const SMALL = HOLD_MAX.one;
/** What the hands lift in both forms, and what they still drag as a humanoid (kg): the most an unweighed object gets. */
const ESTIMATE_MAX: Readonly<Record<Exclude<Handling, 'fixed'>, number>> = { carry: LIFT.tall.heavy, drag: PUSH_CAPACITY.humanoid, push: PUSH_CAPACITY.tall };

/** Optical parts R-01 may hold: the rule of the level's validation (room.ts). */
const optical = ({ mechanism }: Pick<Entity, 'mechanism'>) => mechanism?.type === 'optical-filter' ||
  (mechanism !== undefined && ['mirror', 'lens', 'splitter', 'prism', 'aperture'].includes(mechanism.type) && 'axis' in mechanism && mechanism.axis === 'y');

export function handlingOf(entity: Pick<Entity, 'mechanism' | 'grippable' | 'hold'>): Handling {
  if (entity.grippable) return 'carry';
  if (entity.mechanism?.type !== 'push-block') return 'fixed';
  return entity.hold?.how === 'drag' ? 'drag' : 'push';
}

/** Kilograms per cubic metre of its box, for an object nobody weighed: mostly air in furniture. */
const DENSITY = { meuble: 45, rangement: 70, objet: 150, plante: 80, appareil: 150 } as const;
const SOLID_DENSITY = 200;
const tidy = (mass: number) => (mass >= 10 ? Math.round(mass) : Math.round(mass * 10) / 10);

/** What an object weighs (kg): as its author wrote, else as the real thing, else from its size. */
export function usualMass(entity: Entity): number {
  if (entity.physics?.mass !== undefined) return entity.physics.mass;
  const model = entity.importedModel || entity.form ? undefined : kitAssetFor(entity);
  const known = model && (pushPreset(model)?.mass ?? MASS_OF[model]);
  if (known) return Math.max(PHYSICS_RANGES.mass[0], known);
  const volume = entity.size[0] * entity.size[1] * entity.size[2];
  const density = entity.importedModel || entity.form ? DENSITY.meuble : !entity.model || model === 'block' ? SOLID_DENSITY : DENSITY[decorFunction(model!)];
  return Math.max(PHYSICS_RANGES.mass[0], Math.min(PHYSICS_RANGES.mass[1], tidy(volume * density)));
}

/** What already moves it (a rail, a trajectory, an animation): R-01 has no say in it, the choice is not even shown. */
export function movedOtherwise(entity: Entity, room?: Pick<Room, 'animations' | 'reactions'>): string | undefined {
  if (entity.mount !== undefined) return 'Il est porté par un chariot de rail.';
  if (entity.route || entity.trap || entity.spring || entity.slime) return 'Il bouge déjà par lui-même.';
  if (handlingOf(entity) === 'fixed' && physicsMode(entity, room) === 'kinematic' && !optical(entity)) return 'Une animation le déplace déjà.';
  return undefined;
}

/**
 * Why R-01 cannot do each thing with the object: nothing, it can. `undefined`: the question does
 * not arise (the shell of the level, a machine, a display).
 */
export function handlingRefusals(entity: Entity, room?: Pick<Room, 'animations' | 'reactions'>): Partial<Record<Handling, string>> | undefined {
  const lens = optical(entity);
  if (entity.structure || entity.backstage || entity.shape === 'ramp' || entity.shape === 'stairs' || (entity.mechanism && entity.mechanism.type !== 'push-block' && !lens)) return undefined;
  // The look of a control without its control (a bare push button) is no object of a level.
  if (entity.model && !entity.mechanism && !kitAssetFits(entity.model)) return undefined;
  const all = (why: string) => ({ push: why, drag: why, carry: why });
  if (entity.mesh?.lock) return all('Son LOD est verrouillé (Physique et collisions).');
  const moved = movedOtherwise(entity, room);
  if (moved) return all(moved);
  const largest = Math.max(...entity.size);
  const hands = `Trop grand pour les mains : ${CARRY_MAX.width * 100} cm de large et ${CARRY_MAX.height * 100} cm de haut au plus.`;
  if (lens) {
    const why = 'Une pièce d’optique se porte, ou reste fixe.';
    return { push: why, drag: why, ...(largest > HOLD_MAX.both ? { carry: `Trop grand pour les mains : ${HOLD_MAX.both * 100} cm au plus pour une pièce d’optique.` } : {}) };
  }
  const lying = entity.tilt || entity.shear ? 'Il est couché ou incliné : redressez-le d’abord.' : undefined;
  const carry = largest <= SMALL || (lying && largest <= HOLD_MAX.both) ? undefined : lying ?? (carriable(entity.size) ? undefined : hands);
  return { ...(lying ? { push: lying, drag: lying } : {}), ...(carry ? { carry } : {}) };
}

/** What suits an object by its size and its mass: carried, dragged or pushed; too heavy or flat on a wall, left alone. */
export function usualHandling(entity: Entity, room?: Pick<Room, 'animations' | 'reactions'>): Handling {
  const refusals = handlingRefusals(entity, room);
  if (!refusals) return 'fixed';
  const mass = usualMass(entity);
  const [width, height, depth] = entity.size;
  if (Math.min(width, depth) <= 0.1 && height > 0.24 && Math.max(width, depth) > 0.24) return 'fixed';
  if (Math.max(width, depth) > 0.45 && height <= 0.05) return 'fixed';
  if (!refusals.carry && mass <= LIFT.tall.heavy) return 'carry';
  if (!refusals.drag && mass <= PUSH_CAPACITY.humanoid) return 'drag';
  return !refusals.push && mass <= PUSH_CAPACITY.compact ? 'push' : 'fixed';
}

/** Whether it stands on furniture (a table, a wall shelf), not on a floor, a rug or a step. */
export function raisedOn(entities: Room['entities'], entity: Entity): boolean {
  const seen = new Set([entity.id]);
  const bottom = (item: Entity) => item.position[1] - item.size[1] / 2;
  let last = entity;
  for (;;) {
    const id = supportOf(entities, last);
    const under = id !== undefined && !seen.has(id) ? entities.find(other => other.id === id) : undefined;
    if (!under) break;
    seen.add(under.id);
    last = under;
  }
  // The lowest one is the floor, else a thing on its own: a shelf screwed to a wall.
  if (last === entity) return false;
  const floor = last.structure || Math.max(last.size[0], last.size[2]) >= 2.4;
  return floor ? bottom(entity) - (last.position[1] + last.size[1] / 2) > 0.2 : true;
}

/** A light thing taken off its place without ever blocking R-01 (a mug, a book on a shelf); a larger one on the floor is solid. */
const lightCarry = (entity: Entity, raised: boolean) => {
  const largest = Math.max(...entity.size);
  return optical(entity) || largest <= SMALL || (largest <= HOLD_MAX.both && (raised || entity.tilt !== undefined));
};

/** The object as plain decor again, its mass kept. `boxes`: the collision boxes of its model. */
function released(entity: Entity, boxes?: Entity['colliders']): Entity {
  if (entity.mechanism?.type === 'push-block') {
    const still = toPhysics(entity, 'static');
    return boxes?.length && still.mesh?.lod !== 'drawn' ? { ...still, colliders: boxes } : still;
  }
  if (!entity.grippable) return entity;
  const { grippable: _grippable, hold: _hold, physics: _physics, ...rest } = entity;
  void _grippable; void _hold; void _physics;
  return rest as Entity;
}

/**
 * The object R-01 now pushes, drags, carries or leaves alone (pure; throws with the reason when it
 * cannot). It keeps its look, its mass and its material; one nobody weighed gets a mass R-01 can
 * move that way. `raised`: it stands on something (a shelf, a table).
 */
export function withHandling(entity: Entity, to: Handling, options: { readonly boxes?: Entity['colliders']; readonly raised?: boolean; readonly room?: Pick<Room, 'animations' | 'reactions'> } = {}): Entity {
  if (handlingOf(entity) === to) return entity;
  const refusals = handlingRefusals(entity, options.room);
  if (!refusals) throw new Error(`« ${entity.label} » a déjà une fonction.`);
  const refusal = refusals[to];
  if (refusal) throw new Error(`« ${entity.label} » : ${refusal}`);
  if (to === 'fixed') return released(entity, options.boxes);
  const own = entity.physics?.mass;
  const mass = own ?? Math.min(ESTIMATE_MAX[to], usualMass(entity));
  if (to === 'carry' && lightCarry(entity, options.raised === true) && entity.mechanism?.type !== 'push-block') {
    const loose = meshKind(entity) === 'visual' ? entity : toKind(entity, 'visual');
    const { physics: _physics, ...rest } = loose;
    void _physics;
    return { ...rest, grippable: true, physics: { mass }, ...(entity.solid ? { castShadow: entity.castShadow ?? true } : {}) } as Entity;
  }
  const { hold: _hold, grippable: _grippable, ...before } = entity;
  void _hold; void _grippable;
  const material = entity.physics?.material ?? pushPreset(entity.model)?.material ?? (entity.model && kitPhysics[entity.model]);
  const physics: PhysicsConfig = { gravity: true, ...entity.physics, ...(material ? { material } : {}), mass };
  const block = entity.mechanism?.type === 'push-block' ? before as Entity : toPhysics({ ...before, physics: undefined } as Entity, 'dynamic');
  const { hold: _made, grippable: _light, ...pushed } = block;
  void _made; void _light;
  return { ...pushed, physics, ...(to === 'carry' ? { grippable: true } : to === 'drag' ? { hold: { how: 'drag' } } : {}) } as Entity;
}

/**
 * The room once `id` moves with R-01: what stands on it no longer blocks R-01 by itself, so that it
 * goes along (riders.ts). What stands beside it on the floor stays.
 */
export function withRiders(room: Room, id: string): Room {
  const base = room.entities.find(entity => entity.id === id);
  if (!base || handlingOf(base) === 'fixed') return room;
  const on = new Set(descendants(room.entities, [id]).filter(child => child !== id));
  if (!on.size) return room;
  const floor = base.position[1] - base.size[1] / 2 + 0.05;
  return { ...room, entities: room.entities.map(entity => on.has(entity.id) && entity.solid && ridable(entity) && !entity.trap && !entity.spring && !entity.slime && entity.position[1] - entity.size[1] / 2 > floor
    ? { ...toKind(entity, 'visual'), castShadow: entity.castShadow ?? true } as Entity : entity) };
}

/** What works from its own place on `id` and stays there when R-01 moves it (a projector, a camera, a machine). */
export const leftBehind = (room: Pick<Room, 'entities'>, id: string) => {
  const on = new Set(descendants(room.entities, [id]).filter(child => child !== id));
  return room.entities.filter(entity => on.has(entity.id) && entity.mechanism && entity.mechanism.type !== 'push-block' && !entity.grippable && !ridable(entity));
};

/** Whether `mode` moves a block of the level on a bare floor: what it takes to start it (`PushBlocks.effort`); `share`: of its usual force, in this level. */
export function pushes(entity: Entity, mode: RobotModeId, share = 1) {
  const surface = combineSurfaces(resolveSurface(entity.physics), NEUTRAL_SURFACE);
  return (entity.physics?.mass ?? 0) * surface.grip + (entity.physics?.threshold ?? 0) <= PUSH_CAPACITY[mode] * share;
}

/** Which form of R-01 does what with it, in a few words. */
export function handlingSummary(entity: Entity): string {
  const handling = handlingOf(entity);
  if (handling === 'fixed') return '';
  if (handling === 'carry') return holdSummary(entity);
  return robotModeIds.filter(mode => handling === 'push' || mode !== 'compact')
    .map(mode => `${robotModeLabels[mode]} : ${!pushes(entity, mode) ? 'trop lourd' : handling === 'push' ? 'le pousse' : 'le traîne'}`).join(' · ');
}
