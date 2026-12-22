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
    const floors = [from, ...servedStoreys(lift), lift.storey];
    // Lot ASC-1 (greg 2026-12-20: « une box fermée comme un vrai ascenseur »): a lift of a core is a
    // cabin behind lift doors, with a call button and a « présent » lamp on each landing.
    const doors = (lift.mode ?? 'cycle') === 'auto' && lift.core ? floors.map(storey => landingDoors(plan, lift, storey, all)) : undefined;
    const boxed = doors?.some(list => list.length) ? doors : undefined;
    // A call button on each floor it serves (ESC-4), for the lift « à la demande » only.
    const calls = (lift.mode ?? 'cycle') === 'auto' ? floors.map((storey, index) => boxed?.[index]?.length
      ? wallButton(plan, lift, storey, index, boxed[index]![0]!) : landingButton(plan, lift, rect, storey, index)) : [];
    const lamps = boxed ? floors.map((storey, index) => boxed[index]!.map((door, nth) => landingLamp(plan, lift, storey, door, nth))) : [];
    // The slabs of every storey it goes through (ESC-1), not only the last.
    // Lot ASC-2 (greg: « il reste encore le sol et ça se voit quand on passe à travers »): a cabin's
    // shaft is open from wall to wall on its way, not only over the platform.
    const shaft = boxed && shaftOf(plan, lift, from);
    all = cutSlabs(all, shaft ? roomRects(shaft)[0]! : rect, round(top + 0.02), round(storeyElevation(plan, from + 1) - 1.2));
    const box = boxed ? cabin(plan, lift, rect, bottom, floors, boxed.flat()) : undefined;
    all.push({
      id: `plan-lift-${lift.id}`, label: `Ascenseur · ${lift.id}`, structure: 'floor', solid: true, ...LOOK,
      position: [lift.x, round(bottom + LIFT_DECK / 2), lift.z], size: [lift.width, LIFT_DECK, lift.depth],
      mechanism: { type: 'elevator', mode: lift.mode ?? 'cycle', travel: round(top - bottom), speed: 0.5, dwell: lift.dwell ?? 3, ...liftStops(plan, lift, rect, bottom),
        ...(calls.length ? { calls: calls.map(call => call?.id ?? '') } : {}),
        ...(boxed ? { landings: boxed.map((list, index) => [...list.map(door => `plan-door-${door.id}`), ...lamps[index]!.map(lamp => lamp.id), ...box!.doors]) } : {}) },
    } as Entity);
    for (const call of calls) if (call) all.push(...call.parts);
    if (boxed) {
      all.push(...lamps.flat());
      all.push(...box!.entities);
    }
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

type Landing = NonNullable<FloorPlan['doors']>[number];
const CABIN = { wall: 0.04, height: 2.25, color: '#b9c2c8', inset: 0.005 } as const;

/** Where a door stands on the outline of a rectangle: the side it is on, its outward normal (x, z). */
function sideOf(rect: Rect, door: { x: number; z: number }): [number, number] | undefined {
  const eps = 0.02;
  const alongZ = door.z > rect.z - eps && door.z < rect.z + rect.depth + eps;
  const alongX = door.x > rect.x - eps && door.x < rect.x + rect.width + eps;
  if (alongZ && Math.abs(door.x - rect.x) < eps) return [-1, 0];
  if (alongZ && Math.abs(door.x - rect.x - rect.width) < eps) return [1, 0];
  if (alongX && Math.abs(door.z - rect.z) < eps) return [0, -1];
  if (alongX && Math.abs(door.z - rect.z - rect.depth) < eps) return [0, 1];
  return undefined;
}

/** The core's room on a storey (its shaft there). */
function shaftOf(plan: FloorPlan, lift: PlanLift, storey: number) {
  return plan.rooms.find(room => room.core === lift.core && (room.storey ?? 0) === storey);
}

/** The doors into the lift on a floor (lot ASC-1): on its shaft's walls, built with a leaf; two at most. */
function landingDoors(plan: FloorPlan, lift: PlanLift, storey: number, built: readonly Entity[]): Landing[] {
  const shaft = shaftOf(plan, lift, storey);
  if (!shaft) return [];
  const rect = roomRects(shaft)[0]!;
  return plan.doors.filter(door => (door.storey ?? 0) === storey && sideOf(rect, door) && built.some(entity => entity.id === `plan-door-${door.id}`)).slice(0, 2);
}

/** A point on the face of the landing's wall outside the shaft: `along` the wall from the door's middle, `out` off it. */
function onLanding(plan: FloorPlan, lift: PlanLift, storey: number, door: Landing, along: number, out: number): [number, number] {
  const rect = roomRects(shaftOf(plan, lift, storey)!)[0]!;
  const [nx, nz] = sideOf(rect, door)!;
  const face = plan.wall / 2 + out;
  return [round(door.x + nx * face + (nx ? 0 : along)), round(door.z + nz * face + (nz ? 0 : along))];
}

/** Floor height of a storey at the lift (its room's raised floor included). */
const floorAt = (plan: FloorPlan, lift: PlanLift, storey: number) => storeyElevation(plan, storey) + (shaftOf(plan, lift, storey)?.raise ?? 0);

/**
 * The « présent » lamp over a landing door (lot ASC-1, greg: « un voyant au-dessus pour indiquer si
 * l'ascenseur est présent ou non comme en réel »): lit while the cabin waits at that floor.
 */
function landingLamp(plan: FloorPlan, lift: PlanLift, storey: number, door: Landing, nth: number): Entity {
  const [x, z] = onLanding(plan, lift, storey, door, 0, 0.02);
  const across = sideOf(roomRects(shaftOf(plan, lift, storey)!)[0]!, door)![0] !== 0;
  const name = storeyLabel(plan, storey).slice(0, 24);
  return {
    id: `plan-lift-${lift.id}-voyant-${storey}${nth ? `-${nth}` : ''}`, label: `Voyant « présent » · ${name}`, structure: 'pillar', solid: false, color: '#5be36b',
    position: [x, round(floorAt(plan, lift, storey) + door.height + 0.14), z], size: across ? [0.04, 0.08, 0.34] : [0.34, 0.08, 0.04],
    mechanism: { type: 'lamp' },
  } as Entity;
}

/** The call button of a landing (lot ASC-1): on the wall beside its door, at R-01's height. */
function wallButton(plan: FloorPlan, lift: PlanLift, storey: number, index: number, door: Landing) {
  const rect = roomRects(shaftOf(plan, lift, storey)!)[0]!;
  const across = sideOf(rect, door)![0] !== 0;
  const [x, z] = onLanding(plan, lift, storey, door, door.width / 2 + 0.22, 0.025);
  const [px, pz] = onLanding(plan, lift, storey, door, door.width / 2 + 0.22, 0.01);
  const floor = floorAt(plan, lift, storey);
  const id = `plan-lift-${lift.id}-appel-${index}`;
  const name = storeyLabel(plan, storey).slice(0, 30);
  const flat = (along: number, high: number, deep: number): [number, number, number] => (across ? [deep, high, along] : [along, high, deep]);
  const parts: Entity[] = [
    { id: `${id}-socle`, label: `Plaque de l’appel · ${name}`, position: [px, round(floor + 0.45), pz], size: flat(0.16, 0.26, 0.02), color: '#8d989f', solid: false, structure: 'pillar' } as Entity,
    { id, label: `Appel de l’ascenseur · ${name}`, position: [x, round(floor + 0.45), z], size: flat(0.08, 0.08, 0.03), color: '#e48a3c', solid: false, structure: 'pillar',
      mechanism: { type: 'timed-button', seconds: 1 } } as Entity,
  ];
  return { id, parts };
}

/** The free width a lift leaves R-01 (robot-passage.ts): its platform, or the inside of its cabin (a called lift of a core). */
export function liftClearance(lift: PlanLift) {
  const side = Math.min(lift.width, lift.depth);
  return lift.mode === 'auto' && lift.core ? round(side - 2 * (CABIN.wall + CABIN.inset)) : side;
}

/**
 * The cabin (lot ASC-1): walls on the sides without a landing door and a roof, riding the platform
 * (`parent`, content/lift-cabin.ts). As high as the lowest room it serves allows.
 */
function cabin(plan: FloorPlan, lift: PlanLift, rect: Rect, bottom: number, floors: readonly number[], doors: readonly Landing[]): { entities: Entity[]; doors: string[] } {
  const open = new Set<string>();
  for (const door of doors) {
    const shaft = roomRects(shaftOf(plan, lift, door.storey ?? 0)!)[0]!;
    open.add(String(sideOf(shaft, door)));
  }
  const room = Math.min(...floors.map(storey => shaftOf(plan, lift, storey)?.height ?? plan.height));
  const height = round(Math.max(1.2, Math.min(CABIN.height, room - LIFT_DECK - 0.12)));
  const { wall, inset } = CABIN;
  const floor = bottom + LIFT_DECK;
  const y = round(floor + height / 2);
  const parent = `plan-lift-${lift.id}`;
  const sides: { n: [number, number]; position: [number, number, number]; size: [number, number, number] }[] = [
    { n: [-1, 0], position: [rect.x + inset + wall / 2, y, lift.z], size: [wall, height, rect.depth - 2 * inset] },
    { n: [1, 0], position: [rect.x + rect.width - inset - wall / 2, y, lift.z], size: [wall, height, rect.depth - 2 * inset] },
    { n: [0, -1], position: [lift.x, y, rect.z + inset + wall / 2], size: [rect.width - 2 * inset - 2 * wall, height, wall] },
    { n: [0, 1], position: [lift.x, y, rect.z + rect.depth - inset - wall / 2], size: [rect.width - 2 * inset - 2 * wall, height, wall] },
  ];
  const look = { color: CABIN.color, surface: { material: 'brushed-metal', tint: CABIN.color } };
  const walls = sides.filter(side => !open.has(String(side.n))).map((side, index) => ({
    id: `${parent}-cabine-${index}`, label: `Paroi de la cabine · ${lift.id}`, structure: 'pillar', solid: true, parent, ...look,
    position: side.position.map(round), size: side.size.map(round),
  }) as Entity);
  // Lot ASC-2 (greg: « une boîte fermée propre qui ne montre pas les déplacements »): the open sides
  // shut by the cabin's own door while it travels. It sinks under the cabin's floor to open (out of
  // sight there, and no room needed beside the doorway), as the landing doors open.
  const leaves = sides.filter(side => open.has(String(side.n))).map((side, index) => ({
    id: `${parent}-porte-${index}`, label: `Porte de la cabine · ${lift.id}`, structure: 'pillar', solid: true, parent, ...look,
    position: side.position.map(round), size: side.size.map(round),
    mechanism: { type: 'door', travel: [0, -round(height + 0.02), 0], seconds: 0.8 },
  }) as Entity);
  const roof = {
    id: `${parent}-toit`, label: `Toit de la cabine · ${lift.id}`, structure: 'pillar', solid: false, parent, ...look,
    position: [lift.x, round(floor + height + wall / 2), lift.z], size: [round(rect.width - 2 * inset), wall, round(rect.depth - 2 * inset)],
  } as Entity;
  return { entities: [...walls, ...leaves, roof], doors: leaves.map(leaf => leaf.id) };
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
