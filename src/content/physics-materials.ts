import * as z from 'zod/mini';
import type { Entity } from './room';

/**
 * Physical materials (schema v60, ADR 0132): what a surface is to the tracks of R-01 and to the
 * blocks it pushes, apart from how it looks (`surface` is the picture, `physics` the mechanics).
 * Pure: no Three.js, no DOM. A short preset id and optional overrides are stored on the entity;
 * the runtime resolves them once per room (`World`), never during a tick.
 *
 * Reference: `concrete`. Its values are the neutral element of every formula of the drive, so an
 * entity without `physics` behaves exactly as before v60.
 */
export const physicsMaterialIds = ['concrete', 'metal', 'polished', 'oily', 'wood', 'rubber', 'ice', 'plastic', 'gravel', 'custom'] as const;
export type PhysicsMaterialId = (typeof physicsMaterialIds)[number];

/** Resolved mechanics of a surface (all values dimensionless, 1 = the concrete reference). */
export interface SurfacePhysics {
  /** Static adherence: traction when accelerating or turning, and the slope a body holds on. */
  readonly grip: number;
  /** Dynamic friction: braking, and how fast a slide dies out. */
  readonly friction: number;
  /** Resistance to motion (0 none … 1): share of the top speed lost, effort added to a push. */
  readonly drag: number;
  /** Damping of the running gear (0 bouncy … 1 dead): landing bounce and vibrations (presentation). */
  readonly damping: number;
  /** Mechanical roughness (0 smooth … 1 rough): vibrations of the hull while driving (presentation). */
  readonly rough: number;
  /** May be climbed onto and rested on by driving (a low solid that is not is an obstacle). */
  readonly support: boolean;
}

export const PHYSICS_MATERIALS: Readonly<Record<PhysicsMaterialId, SurfacePhysics>> = {
  concrete: { grip: 1, friction: 1, drag: 0, damping: 0.6, rough: 0.2, support: true },
  metal: { grip: 0.85, friction: 0.8, drag: 0, damping: 0.4, rough: 0.1, support: true },
  polished: { grip: 0.6, friction: 0.5, drag: 0, damping: 0.3, rough: 0, support: true },
  oily: { grip: 0.25, friction: 0.15, drag: 0, damping: 0.3, rough: 0, support: true },
  wood: { grip: 0.9, friction: 0.9, drag: 0.02, damping: 0.7, rough: 0.2, support: true },
  rubber: { grip: 1.3, friction: 1.3, drag: 0.05, damping: 0.9, rough: 0.1, support: true },
  ice: { grip: 0.15, friction: 0.06, drag: 0, damping: 0.2, rough: 0, support: true },
  plastic: { grip: 0.75, friction: 0.65, drag: 0, damping: 0.5, rough: 0.05, support: true },
  gravel: { grip: 0.8, friction: 0.9, drag: 0.2, damping: 0.8, rough: 0.8, support: true },
  custom: { grip: 1, friction: 1, drag: 0, damping: 0.6, rough: 0.2, support: true },
};

/** The reference surface: the base floor of every room, and any entity without `physics`. */
export const NEUTRAL_SURFACE: SurfacePhysics = PHYSICS_MATERIALS.concrete;

/**
 * A belt stopped on a ramp (greg 2026-12-11, stairwell of the tank): its smooth band does not
 * hold the tracks on the slope; R-01 starts up it, then slides back. Running, it grips as usual.
 */
export const STOPPED_BELT: SurfacePhysics = { grip: 0.3, friction: 0.2, drag: 0, damping: 0.3, rough: 0, support: true };

/** Ranges of the stored values (validation and inspector). */
export const PHYSICS_RANGES = {
  grip: [0.05, 1.5], friction: [0.02, 1.5], drag: [0, 0.9], damping: [0, 1], rough: [0, 1],
  mass: [0.5, 500], resistance: [0, 0.9], threshold: [0, 200], inertia: [0, 1],
} as const;
export const SURFACE_KEYS = ['grip', 'friction', 'drag', 'damping', 'rough'] as const;
export type SurfaceKey = (typeof SURFACE_KEYS)[number];

const within = ([min, max]: readonly [number, number]) => z.optional(z.number().check(z.gte(min), z.lte(max)));

/** Stored values of `entity.physics`: only what differs from the preset, and from the defaults. */
export const physicsSchema = z.strictObject({
  /** Preset (absent: concrete, the reference). */
  material: z.optional(z.enum(physicsMaterialIds)),
  grip: within(PHYSICS_RANGES.grip),
  friction: within(PHYSICS_RANGES.friction),
  drag: within(PHYSICS_RANGES.drag),
  damping: within(PHYSICS_RANGES.damping),
  rough: within(PHYSICS_RANGES.rough),
  /** A low solid the robot and the blocks do not climb onto. */
  support: z.optional(z.literal(false)),
  /**
   * Pushed blocks, and what R-01 lifts (MAINS-4). `mass` (kg): the physical mass that resists a push, apart from the logical
   * `weight` of the weight plates. Without it the block moves as before v60, whoever pushes.
   */
  mass: within(PHYSICS_RANGES.mass),
  /** Share of the push speed lost to the block itself (a seized castor, a rough underside). */
  resistance: within(PHYSICS_RANGES.resistance),
  /** Effort added to start the block from rest (kg-equivalent), on top of mass × grip. */
  threshold: within(PHYSICS_RANGES.threshold),
  /** Falls progressively under gravity, and tips off a ledge once its centre is past the edge. */
  gravity: z.optional(z.literal(true)),
  /** Rests on ramps and slides down them when the slope beats its adherence. */
  slide: z.optional(z.literal(true)),
  /** Share of the push speed kept when the robot lets go (0: stops dead, as before v60). */
  inertia: within(PHYSICS_RANGES.inertia),
  /** False: what is stacked on it stays behind instead of travelling with it. */
  carry: z.optional(z.literal(false)),
});
export type PhysicsConfig = z.infer<typeof physicsSchema>;

/**
 * The resolved surface of an entity. The same object (`NEUTRAL_SURFACE`) is returned for whatever
 * resolves to the reference: the drive tests that identity to take its unchanged path.
 */
export function resolveSurface(physics: PhysicsConfig | undefined): SurfacePhysics {
  if (!physics) return NEUTRAL_SURFACE;
  const preset = PHYSICS_MATERIALS[physics.material ?? 'concrete'];
  const surface: SurfacePhysics = {
    grip: physics.grip ?? preset.grip, friction: physics.friction ?? preset.friction, drag: physics.drag ?? preset.drag,
    damping: physics.damping ?? preset.damping, rough: physics.rough ?? preset.rough, support: physics.support ?? preset.support,
  };
  const neutral = NEUTRAL_SURFACE;
  return surface.grip === neutral.grip && surface.friction === neutral.friction && surface.drag === neutral.drag &&
    surface.damping === neutral.damping && surface.rough === neutral.rough && surface.support === neutral.support ? neutral : surface;
}

/**
 * Two surfaces in contact (a block's underside on a floor, the tracks on a floor): the more
 * slippery one rules adherence and friction (oil under a rubber crate still slides), resistances
 * add up, the softer and the rougher one rule damping and roughness.
 */
export function combineSurfaces(a: SurfacePhysics, b: SurfacePhysics): SurfacePhysics {
  if (a === NEUTRAL_SURFACE) return b;
  if (b === NEUTRAL_SURFACE) return a;
  return {
    grip: Math.min(a.grip, b.grip), friction: Math.min(a.friction, b.friction), drag: Math.min(0.9, a.drag + b.drag),
    damping: Math.max(a.damping, b.damping), rough: Math.max(a.rough, b.rough), support: a.support && b.support,
  };
}

/**
 * Resolved dynamics of a pushed block, or undefined: the block of before v60 (no dynamics at all).
 * Any `physics` on a block makes it a physical one: its material then counts under it.
 */
export interface BlockPhysics {
  /** Physical mass (kg), or undefined: any robot mode pushes it at the push speed. */
  readonly mass: number | undefined;
  readonly resistance: number;
  readonly threshold: number;
  readonly gravity: boolean;
  readonly slide: boolean;
  readonly inertia: number;
  readonly carry: boolean;
}

export const BLOCK_KEYS = ['mass', 'resistance', 'threshold', 'gravity', 'slide', 'inertia', 'carry'] as const;

export function resolveBlock(physics: PhysicsConfig | undefined): BlockPhysics | undefined {
  if (!physics) return undefined;
  return {
    mass: physics.mass, resistance: physics.resistance ?? 0, threshold: physics.threshold ?? 0,
    gravity: physics.gravity === true, slide: physics.slide === true, inertia: physics.inertia ?? 0, carry: physics.carry !== false,
  };
}

export type PhysicsEntity = Pick<Entity, 'solid' | 'shape' | 'mechanism'> & { readonly grippable?: Entity['grippable']; readonly physics?: PhysicsConfig | undefined; readonly structure?: Entity['structure'] };

/** Whether the entity is a surface something may rest on or rub against (a solid, a ramp, stairs). */
export const hasSurface = (entity: Pick<Entity, 'solid' | 'shape'>) => entity.solid || entity.shape === 'ramp' || entity.shape === 'stairs' || entity.shape === 'curve';

/** Room validation of `physics` (called from room.ts): settings the engine would not use are refused. */
export function physicsIssues(entity: PhysicsEntity): string[] {
  const physics = entity.physics;
  if (!physics) return [];
  const issues: string[] = [];
  // What R-01 lifts weighs something (MAINS-4), and has nothing else of a surface.
  if (entity.grippable && entity.mechanism?.type !== 'push-block') return Object.keys(physics).some(key => key !== 'mass') ? ['Propriétés physiques : un objet que R-01 prend n’a qu’une masse.'] : [];
  if (!hasSurface(entity)) issues.push('Propriétés physiques : seuls un objet solide, une rampe ou un escalier ont une surface.');
  if (entity.mechanism?.type !== 'push-block' && BLOCK_KEYS.some(key => physics[key] !== undefined)) {
    issues.push('Propriétés physiques : masse, inertie, gravité et glissement ne valent que pour un bloc à pousser.');
  }
  if (physics.support === false && entity.shape && entity.shape !== 'box') issues.push('Propriétés physiques : une rampe ou un escalier est toujours un support.');
  return issues;
}

/**
 * The entity with only the physical properties that still mean something (pure): none for what is
 * no surface any more (decor made visual, a trigger volume), no block dynamics for what is no
 * pushed block any more, no `support` on a ramp. Used by every conversion of the inspector.
 */
export function fitPhysics<T extends PhysicsEntity>(entity: T): T {
  if (!entity.physics || !physicsIssues(entity).length) return entity;
  const copy = { ...entity } as T & { physics?: PhysicsConfig | undefined };
  delete copy.physics;
  if (entity.grippable && entity.mechanism?.type !== 'push-block') return entity.physics.mass === undefined ? copy : { ...copy, physics: { mass: entity.physics.mass } };
  if (!hasSurface(entity)) return copy;
  const next = { ...entity.physics } as Record<string, unknown>;
  if (entity.mechanism?.type !== 'push-block') for (const key of BLOCK_KEYS) delete next[key];
  if (entity.shape && entity.shape !== 'box') delete next.support;
  return Object.keys(next).length ? { ...copy, physics: next as PhysicsConfig } : copy;
}
