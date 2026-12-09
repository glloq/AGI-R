import type { Entity } from './room';

/**
 * Collision view of « Construire » (greg, 2026-12-09): every object coloured by what the engine
 * tests for it. Solid objects by the number of boxes the movement tests (the cost of their
 * collision mesh), objects the robot passes through, and objects without any collision.
 */
export type CollisionTier = 'one' | 'few' | 'many' | 'heavy' | 'pass' | 'none';

export const COLLISION_TIERS: readonly CollisionTier[] = ['one', 'few', 'many', 'heavy', 'pass', 'none'];

/** Colours of the tiers (sRGB 0–1), shared by the lines of the view and the legend. */
export const TIER_COLOURS: Record<CollisionTier, readonly [number, number, number]> = {
  one: [0.35, 0.86, 0.45],
  few: [0.95, 0.85, 0.25],
  many: [1, 0.55, 0.15],
  heavy: [1, 0.25, 0.25],
  pass: [0.3, 0.8, 1],
  none: [0.55, 0.57, 0.62],
};

export const TIER_LABELS: Record<CollisionTier, string> = {
  one: '1 boîte',
  few: '2 à 4 boîtes',
  many: '5 à 12 boîtes',
  heavy: 'plus de 12 boîtes',
  pass: 'le robot passe au travers',
  none: 'sans collision',
};

/** The tier of a solid object tested as `boxes` boxes. */
export function tierOfBoxes(boxes: number): Exclude<CollisionTier, 'pass' | 'none'> {
  return boxes <= 1 ? 'one' : boxes <= 4 ? 'few' : boxes <= 12 ? 'many' : 'heavy';
}

/**
 * The tier of each id: solid bodies (one per box the engine tests, sharing their object's id) by
 * their count, or `pass` when the robot is not stopped by them; entities that are neither solid
 * nor trigger zones are `none`. Counts of objects per tier, for the legend.
 */
export function collisionTiers(bodies: readonly Entity[], entities: readonly Entity[]) {
  const boxes = new Map<string, number>();
  const passing = new Set<string>();
  for (const body of bodies) {
    if (!body.solid) continue;
    boxes.set(body.id, (boxes.get(body.id) ?? 0) + 1);
    if (body.mesh?.robot === false) passing.add(body.id);
  }
  const tiers = new Map<string, CollisionTier>();
  for (const [id, count] of boxes) tiers.set(id, passing.has(id) ? 'pass' : tierOfBoxes(count));
  for (const entity of entities) {
    if (!tiers.has(entity.id) && !entity.solid && entity.mechanism?.type !== 'zone') tiers.set(entity.id, 'none');
  }
  const counts = Object.fromEntries(COLLISION_TIERS.map(tier => [tier, 0])) as Record<CollisionTier, number>;
  for (const tier of tiers.values()) counts[tier]++;
  return { tiers, boxes, counts };
}
