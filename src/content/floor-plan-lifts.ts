import { roomRects } from './floor-plan-data';
import { cutSlabs, storeyCount, storeyElevation, storeyLabel } from './floor-plan-storeys';
import type { Entity, FloorPlan } from './room';
import type { Rect } from './plan-rects';

/**
 * Lifts between two storeys (lot PIECES-8, greg 2026-12-18: « passer les escaliers, ascenseurs et
 * autres spécificités robot dans la vue 3D »), pure. As a floor hatch (PIECES-2), the floor of the
 * upper storey and the ceiling under it are cut around the lift's rectangle; a platform of the
 * engine's `elevator` stands on the floor below and travels up to the floor above. No mechanism
 * of its own: R-01 rides it in every mode, the folded tank too (what stairs of humans refuse it).
 * - `cycle` (default): up and down by itself, waiting `dwell` at each floor;
 * - `auto`: rises while R-01 stands on it; a panel in the cabin and a call button on each floor
 *   (ESC-3, ESC-4) send it to the floor chosen, and it waits where it was left.
 */
export type PlanLift = NonNullable<FloorPlan['lifts']>[number];

/** Thickness of the platform (as the catalogue's lift). */
export const LIFT_DECK = 0.06;
const LOOK = { color: '#6f7b83', surface: { material: 'tread-plate', tint: '#6f7b83' } } as const;

/** The storey a lift leaves from (ESC-1: lower than the one under its top to rise through several). */
export const liftFrom = (lift: PlanLift) => lift.from ?? lift.storey - 1;
const rectOf = (lift: PlanLift): Rect => ({ x: lift.x - lift.width / 2, z: lift.z - lift.depth / 2, width: lift.width, depth: lift.depth });
const round = (value: number) => Math.round(value * 10000) / 10000;

function roomHolding(plan: FloorPlan, storey: number, rect: Rect) {
  return plan.rooms.find(room => (room.storey ?? 0) === storey && roomRects(room).some(item =>
    rect.x >= item.x - 1e-6 && rect.z >= item.z - 1e-6 && rect.x + rect.width <= item.x + item.width + 1e-6 && rect.z + rect.depth <= item.z + item.depth + 1e-6));
}

/** What is wrong with the lifts of a plan (French, for the author). */
export function liftProblems(plan: FloorPlan): string[] {
  const ids = new Set<string>();
  return (plan.lifts ?? []).flatMap(lift => {
    const name = `Ascenseur ${lift.id}`;
    if (ids.has(lift.id)) return [`Deux ascenseurs portent l’identifiant « ${lift.id} ».`];
    ids.add(lift.id);
    if (lift.storey >= storeyCount(plan)) return [`${name} : il n’y a pas d’étage ${lift.storey}.`];
    const from = liftFrom(lift);
    if (from >= lift.storey) return [`${name} : il part d’un étage sous celui où il arrive.`];
    const rect = rectOf(lift);
    if (!roomHolding(plan, from, rect)) return [`${name} : il doit tenir dans une pièce de ${storeyLabel(plan, from)}.`];
    // Through every storey on its way (ESC-1): a room round its shaft on each.
    for (let storey = from + 1; storey <= lift.storey; storey++) {
      if (!roomHolding(plan, storey, rect)) return [`${name} : il faut une pièce au-dessus de lui, à ${storeyLabel(plan, storey)}.`];
    }
    return [];
  });
}

/** Each lift's platform, and the slabs over it cut (the floor above, the ceiling below). */
export function withStoreyLifts(plan: FloorPlan, entities: Entity[]): Entity[] {
  let all = entities;
  for (const lift of plan.lifts ?? []) {
    if (liftProblems({ ...plan, lifts: [lift] }).length) continue;
    const rect = rectOf(lift);
    const from = liftFrom(lift);
    const below = roomHolding(plan, from, rect)!;
    const above = roomHolding(plan, lift.storey, rect)!;
    const bottom = round(storeyElevation(plan, from) + (below.raise ?? 0));
    const top = round(storeyElevation(plan, lift.storey) + (above.raise ?? 0));
    // A call button on each floor it serves (ESC-4), for the lift « à la demande » only.
    const calls = (lift.mode ?? 'cycle') === 'auto' ? [from, ...servedStoreys(lift), lift.storey].map((storey, index) => landingButton(plan, lift, rect, storey, index)) : [];
    // The slabs of every storey it goes through (ESC-1), not only the last.
    all = cutSlabs(all, rect, round(top + 0.02), round(storeyElevation(plan, from + 1) - 1.2));
    all.push({
      id: `plan-lift-${lift.id}`, label: `Ascenseur · ${lift.id}`, structure: 'floor', solid: true, ...LOOK,
      position: [lift.x, round(bottom + LIFT_DECK / 2), lift.z], size: [lift.width, LIFT_DECK, lift.depth],
      mechanism: { type: 'elevator', mode: lift.mode ?? 'cycle', travel: round(top - bottom), speed: 0.5, dwell: lift.dwell ?? 3, ...liftStops(plan, lift, rect, bottom),
        ...(calls.length ? { calls: calls.map(call => call?.id ?? '') } : {}) },
    } as Entity);
    for (const call of calls) if (call) all.push(...call.parts);
  }
  return all;
}

/** The storeys a lift stops at between its ends (lot ESC-3): those chosen, else every one on its way. */
export function servedStoreys(lift: PlanLift): number[] {
  const from = liftFrom(lift);
  const between = Array.from({ length: Math.max(0, lift.storey - from - 1) }, (_, index) => from + 1 + index);
  return lift.stops ? between.filter(storey => lift.stops!.includes(storey)) : between;
}

/** Room left between the lift and its room's walls on each side, and where a button would stand there. */
const BUTTON_GAP = 0.55;

/**
 * The call button of a floor (lot ESC-4, greg 2026-12-18: « boutons d'étage »): a small post beside
 * the shaft, on the side with the most room, at the end of that side so it does not bar the way in.
 * Undefined when no side leaves room for it.
 */
function landingButton(plan: FloorPlan, lift: PlanLift, rect: Rect, storey: number, index: number) {
  const room = roomHolding(plan, storey, rect);
  const box = room && roomRects(room).find(item => rect.x >= item.x - 1e-6 && rect.z >= item.z - 1e-6 &&
    rect.x + rect.width <= item.x + item.width + 1e-6 && rect.z + rect.depth <= item.z + item.depth + 1e-6);
  if (!room || !box) return undefined;
  const sides = [
    { room: box.x + box.width - rect.x - rect.width, at: (d: number): [number, number] => [rect.x + rect.width + d, rect.z + rect.depth - 0.2] },
    { room: rect.x - box.x, at: (d: number): [number, number] => [rect.x - d, rect.z + 0.2] },
    { room: box.z + box.depth - rect.z - rect.depth, at: (d: number): [number, number] => [rect.x + 0.2, rect.z + rect.depth + d] },
    { room: rect.z - box.z, at: (d: number): [number, number] => [rect.x + rect.width - 0.2, rect.z - d] },
  ].sort((a, b) => b.room - a.room);
  if (sides[0]!.room < BUTTON_GAP) return undefined;
  const [x, z] = sides[0]!.at(0.3);
  const floor = storeyElevation(plan, storey) + (room.raise ?? 0);
  const id = `plan-lift-${lift.id}-appel-${index}`;
  const name = storeyLabel(plan, storey).slice(0, 30);
  // Generated by the plan (`structure`): rebuilt with it, never kept as the author's own objects.
  const parts: Entity[] = [
    { id: `${id}-socle`, label: `Socle de l’appel · ${name}`, position: [round(x), round(floor + 0.19), round(z)], size: [0.3, 0.38, 0.3], color: '#5a6f79', solid: true, structure: 'pillar' } as Entity,
    { id, label: `Appel de l’ascenseur · ${name}`, position: [round(x), round(floor + 0.45), round(z)], size: [0.16, 0.14, 0.16], color: '#e48a3c', solid: false, structure: 'pillar',
      mechanism: { type: 'timed-button', seconds: 1 } } as Entity,
  ];
  return { id, parts };
}

/** Its stops as heights over its bottom, and the floors of its panel out of reach. */
function liftStops(plan: FloorPlan, lift: PlanLift, rect: Rect, bottom: number) {
  const served = servedStoreys(lift);
  const stops = served.map(storey => round(storeyElevation(plan, storey) + (roomHolding(plan, storey, rect)?.raise ?? 0) - bottom));
  const labels = [liftFrom(lift), ...served, lift.storey].map(storey => storeyLabel(plan, storey).slice(0, 40));
  return { ...(stops.length ? { stops } : {}), ...(lift.fake?.length ? { fake: lift.fake } : {}), labels };
}

/**
 * A lift laid by a click at (x, z) of storey `from` (the tool « Pièces »): up to the storey above,
 * or down to the storey below from the top storey. Refused with the plan's reason.
 */
export function addLift(plan: FloorPlan, from: number, x: number, z: number, nextId: (used: readonly { id: string }[]) => string): { plan: FloorPlan; id: string } | { reason: string } {
  const count = storeyCount(plan);
  if (count < 2) return { reason: 'Ascenseur : ajoutez d’abord un étage (bouton « ＋ Étage » en haut de l’outil).' };
  const storey = from + 1 < count ? from + 1 : from;
  const lifts = plan.lifts ?? [];
  const id = nextId(lifts);
  const next = { ...plan, lifts: [...lifts, { id, storey, x: round(x), z: round(z), width: 1.2, depth: 1.2, mode: 'auto' }] } as FloorPlan;
  const issue = liftProblems(next).find(item => item.startsWith(`Ascenseur ${id} `));
  return issue ? { reason: issue } : { plan: next, id };
}
