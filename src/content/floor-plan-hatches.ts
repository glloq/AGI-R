import { roomRects } from './floor-plan-data';
import { roomFloorY } from './room-rects';
import { numberedName } from './numbered-name';
import { cutSlabs, storeyCount, storeyElevation, storeyLabel } from './floor-plan-storeys';
import type { Entity, FloorPlan } from './room';
import type { Rect } from './plan-rects';

/**
 * Floor hatches to the storey below (lot PIECES-2, note 21 of greg), pure. The floor of the upper
 * storey and the ceiling under it are cut around the hatch's square (`cutSlabs`, as for the
 * openings of a duct's floor, PL-21) and a leaf closes it: a trap of the platforms (P-3) that falls
 * away after R-01 stood on it, or while the object it names sends yes, and comes back. Open,
 * R-01 drops into the room below. No mechanism of its own: the engine already plays traps and falls.
 */
export type PlanHatch = NonNullable<FloorPlan['hatches']>[number];

/** Thickness of a hatch's leaf (m), its top flush with the floor. */
export const HATCH_LEAF = 0.04;
/** Look of the leaf: tread plate, dark metal, in the finish of the floors (no material of its own). */
const LEAF_LOOK = { color: '#5b6770', surface: { material: 'tread-plate', tint: '#5b6770' } } as const;

const square = (hatch: PlanHatch): Rect => ({ x: hatch.x - hatch.width / 2, z: hatch.z - hatch.depth / 2, width: hatch.width, depth: hatch.depth });
const round = (value: number) => Math.round(value * 10000) / 10000;

/** The room of a storey that holds a whole rectangle, if any. */
function roomHolding(plan: FloorPlan, storey: number, rect: Rect) {
  return plan.rooms.find(room => (room.storey ?? 0) === storey && roomRects(room).some(item =>
    rect.x >= item.x - 1e-6 && rect.z >= item.z - 1e-6 && rect.x + rect.width <= item.x + item.width + 1e-6 && rect.z + rect.depth <= item.z + item.depth + 1e-6));
}

/** What is wrong with the floor hatches of a plan (French, for the author). */
export function hatchProblems(plan: FloorPlan): string[] {
  const ids = new Set<string>();
  return (plan.hatches ?? []).flatMap(hatch => {
    const name = numberedName('Trappe', hatch.id);
    if (ids.has(hatch.id)) return [`Deux trappes portent l’identifiant « ${hatch.id} ».`];
    ids.add(hatch.id);
    if (hatch.storey >= storeyCount(plan)) return [`${name} : il n’y a pas d’${hatch.storey === 1 ? 'étage 1' : 'étage 2'}.`];
    const rect = square(hatch);
    if (!roomHolding(plan, hatch.storey, rect)) return [`${name} : elle doit tenir dans une pièce de ${storeyLabel(plan, hatch.storey)}.`];
    if (!roomHolding(plan, hatch.storey - 1, rect)) return [`${name} : il faut une pièce sous elle, à ${storeyLabel(plan, hatch.storey - 1)}.`];
    return [];
  });
}

/** The leaf of each hatch, and the slabs under it cut (the floor above, the ceiling below). */
export function withFloorHatches(plan: FloorPlan, entities: Entity[]): Entity[] {
  let all = entities;
  for (const hatch of plan.hatches ?? []) {
    if (hatchProblems({ ...plan, hatches: [hatch] }).length) continue;
    const rect = square(hatch);
    const room = roomHolding(plan, hatch.storey, rect)!;
    const floor = round(storeyElevation(plan, hatch.storey) + roomFloorY(room));
    all = cutSlabs(all, rect, round(floor + 0.02), round(floor - 1.2));
    all.push({
      id: `plan-hatch-${hatch.id}`, label: numberedName('Trappe', hatch.id), structure: 'floor', solid: true, ...LEAF_LOOK,
      position: [hatch.x, round(floor - HATCH_LEAF / 2), hatch.z], size: [hatch.width, HATCH_LEAF, hatch.depth],
      trap: hatch.on ? { kind: 'signal', on: hatch.on, after: hatch.after ?? 1, back: hatch.back ?? 4 } : { kind: 'collapse', after: hatch.after ?? 1, back: hatch.back ?? 4 },
    } as Entity);
  }
  return all;
}
