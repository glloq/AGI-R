import { checkFloorPlan } from './floor-plan';
import { floorPlanSchema, type FloorPlan } from './room';

/*
 * Stairs, stairwells of the tank and interior walls set in the 3D view (outil « Pièces », lot
 * PIECES-7, greg 2026-12-18: « passer les escaliers, ascenseurs et autres spécificités robot dans
 * la vue 3D et les outils »). Pure operations on the whole floor plan (stairs and walls carry their
 * storey), each refused when it adds a problem to the plan's check, with that problem.
 */

export type PlanStairs = FloorPlan['stairs'][number];
type Direction = PlanStairs['direction'];
type Made = { plan: FloorPlan } | { reason: string };

const fixed = (value: number) => Math.round(value * 1000) / 1000;
/** A quarter turn clockwise seen from above (X east, Z south). */
const CLOCKWISE: Record<Direction, Direction> = { '+x': '+z', '+z': '-x', '-x': '-z', '-z': '+x' };

/** The plan after a change, or the first problem the change adds. */
function guarded(before: FloorPlan, make: () => unknown): Made {
  let after: FloorPlan;
  try {
    after = floorPlanSchema.parse(make());
  } catch (error) {
    return { reason: error instanceof Error ? error.message : String(error) };
  }
  const old = new Set(checkFloorPlan(before));
  const added = checkFloorPlan(after).filter(issue => !old.has(issue));
  return added.length ? { reason: added[0]! } : { plan: after };
}

/** The stairs an entity of the room belongs to (`plan-stairs-<id>` and its parts). */
export function stairsOfEntity(plan: Pick<FloorPlan, 'stairs'>, entityId: string): PlanStairs | undefined {
  if (!entityId.startsWith('plan-stairs-')) return undefined;
  const rest = entityId.slice('plan-stairs-'.length);
  // The longest id that fits: `escalier-1` and `escalier-12` both start `escalier-1`.
  return [...plan.stairs].sort((a, b) => b.id.length - a.id.length).find(item => rest === item.id || rest.startsWith(`${item.id}-`));
}

/** The interior wall an entity of the room belongs to (`plan-partition-<id>-<n>`). */
export function partitionOfEntity(plan: Pick<FloorPlan, 'partitions'>, entityId: string): string | undefined {
  const id = /^plan-partition-(.+)-\d+$/.exec(entityId)?.[1];
  return id && plan.partitions.some(item => item.id === id) ? id : undefined;
}

/** Stairs given new settings (type, width, sides, underneath, turns…): undefined values clear a setting. */
export function editStairs(whole: FloorPlan, id: string, patch: Partial<PlanStairs>): Made {
  if (!whole.stairs.some(item => item.id === id)) return { reason: 'Cet escalier n’existe plus.' };
  return guarded(whole, () => ({ ...whole, stairs: whole.stairs.map(item => {
    if (item.id !== id) return item;
    const next: Record<string, unknown> = { ...item, ...patch };
    for (const key of Object.keys(next)) if (next[key] === undefined) delete next[key];
    return next;
  }) }));
}

/**
 * Stairs given another type. A stairwell of the tank needs room before its way in: when it lacks
 * it, it is moved forward by up to 1 m (as the plan's window does).
 */
export function setStairsType(whole: FloorPlan, id: string, steps: NonNullable<PlanStairs['steps']>): Made {
  const stairs = whole.stairs.find(item => item.id === id);
  if (!stairs) return { reason: 'Cet escalier n’existe plus.' };
  const sign = stairs.direction[0] === '+' ? 1 : -1;
  let first: Made | undefined;
  for (const shift of [0, 0.25, 0.5, 0.75, 1]) {
    const place = stairs.direction[1] === 'x' ? { x: fixed(stairs.x + sign * shift) } : { z: fixed(stairs.z + sign * shift) };
    const made = editStairs(whole, id, { steps, ...place });
    first ??= made;
    if ('plan' in made) return made;
  }
  return first!;
}

/** Stairs turned a quarter turn (clockwise; the next way that fits when that one does not). */
export function turnStairs(whole: FloorPlan, id: string): Made {
  const stairs = whole.stairs.find(item => item.id === id);
  if (!stairs) return { reason: 'Cet escalier n’existe plus.' };
  let direction = stairs.direction;
  let first: Made | undefined;
  for (let turn = 0; turn < 3; turn++) {
    direction = CLOCKWISE[direction];
    const made = editStairs(whole, id, { direction });
    first ??= made;
    if ('plan' in made) return made;
  }
  return first!;
}

/** Stairs moved so that their foot is at (x, z). */
export function moveStairs(whole: FloorPlan, id: string, x: number, z: number): Made {
  return editStairs(whole, id, { x: fixed(x), z: fixed(z) });
}

/** Stairs removed (with what they built). */
export function removeStairs(whole: FloorPlan, id: string): Made {
  if (!whole.stairs.some(item => item.id === id)) return { reason: 'Cet escalier n’existe plus.' };
  return guarded(whole, () => ({ ...whole, stairs: whole.stairs.filter(item => item.id !== id) }));
}

/** An interior wall moved by (dx, dz). */
export function movePartition(whole: FloorPlan, id: string, dx: number, dz: number): Made {
  if (!whole.partitions.some(item => item.id === id)) return { reason: 'Ce mur intérieur n’existe plus.' };
  return guarded(whole, () => ({ ...whole, partitions: whole.partitions.map(item => item.id === id ? { ...item, points: item.points.map(([x, z]) => [fixed(x + dx), fixed(z + dz)]) } : item) }));
}

/** An interior wall removed. */
export function removePartition(whole: FloorPlan, id: string): Made {
  if (!whole.partitions.some(item => item.id === id)) return { reason: 'Ce mur intérieur n’existe plus.' };
  return guarded(whole, () => ({ ...whole, partitions: whole.partitions.filter(item => item.id !== id) }));
}
