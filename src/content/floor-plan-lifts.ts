import { isWindow } from './windows';
import { DOOR_LOOK_SPECS, roomRects } from './floor-plan-data';
import { roomCeilingY, roomFloorY } from './room-rects';
import { numberedName } from './numbered-name';
import { cutSlabs, storeyCount, storeyElevation, storeyLabel } from './floor-plan-storeys';
import type { Entity, FloorPlan } from './room';
import type { Rect } from './plan-rects';
import { kitColors } from './asset-kit';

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
/** The floor of a cabin (lot ASC-3): carpet. */
const CARPET = { color: '#4a5560', surface: { material: 'carpet', tint: '#4a5560' } } as const;
/** How long a cabin's doors stay open at a floor by default (s, lot ASC-3). */
export const DOOR_TIME = 6;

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
    const name = numberedName('Ascenseur', lift.id);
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
    const bottom = round(storeyElevation(plan, from) + roomFloorY(below));
    const top = round(storeyElevation(plan, lift.storey) + roomFloorY(above));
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
    // From the ceiling of the room it leaves: lower than its storey, it stopped the platform (ASC-4).
    const low = Math.min(storeyElevation(plan, from + 1) - 1.2, storeyElevation(plan, from) + roomCeilingY(plan, below) - 0.02);
    all = cutSlabs(all, shaft ? roomRects(shaft)[0]! : rect, round(top + 0.02), round(low));
    const box = boxed ? cabin(plan, lift, rect, bottom, floors, boxed.flat()) : undefined;
    // ASC-5 (greg 2027-01-01: « un trou entre l'entrée et la cage, et le sol n'est pas au même niveau »): the
    // floor of a cabin is the floor of its storeys, so it stands in a pit of the lowest one.
    const sink = boxed ? LIFT_DECK : 0;
    if (boxed) all = withPit(all, lift, rect, bottom);
    all.push({
      id: `plan-lift-${lift.id}`, label: numberedName('Ascenseur', lift.id), structure: 'floor', solid: true, ...(boxed ? CARPET : LOOK),
      position: [lift.x, round(bottom - sink + LIFT_DECK / 2), lift.z], size: [lift.width, LIFT_DECK, lift.depth],
      mechanism: { type: 'elevator', mode: lift.mode ?? 'cycle', travel: round(top - bottom), speed: 0.5, dwell: lift.dwell ?? 3, ...liftStops(plan, lift, rect, bottom),
        ...(calls.length ? { calls: calls.map(call => call?.id ?? '') } : {}),
        ...(boxed ? { landings: boxed.map((list, index) => [...list.map(door => `plan-door-${door.id}`), ...lamps[index]!.map(lamp => lamp.id), ...box!.doors]), doorTime: lift.doorTime ?? DOOR_TIME } : {}) },
    } as Entity);
    for (const call of calls) if (call) all.push(...call.parts);
    if (boxed) {
      all.push(...lamps.flat());
      // The shaft is open from wall to wall over its lowest floor: a sill at each doorway above it.
      all.push(...floors.slice(1).flatMap((storey, index) => boxed[index + 1]!.flatMap((door, nth) => landingSill(plan, lift, rect, storey, door, nth))));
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
  const floor = storeyElevation(plan, storey) + roomFloorY(room);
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
  return plan.doors.filter(door => !isWindow(door) && (door.storey ?? 0) === storey && sideOf(rect, door) && built.some(entity => entity.id === `plan-door-${door.id}`)).slice(0, 2);
}

/** A point on the face of the landing's wall outside the shaft: `along` the wall from the door's middle, `out` off it. */
function onLanding(plan: FloorPlan, lift: PlanLift, storey: number, door: Landing, along: number, out: number): [number, number] {
  const rect = roomRects(shaftOf(plan, lift, storey)!)[0]!;
  const [nx, nz] = sideOf(rect, door)!;
  const face = plan.wall / 2 + out;
  return [round(door.x + nx * face + (nx ? 0 : along)), round(door.z + nz * face + (nz ? 0 : along))];
}

/** Floor height of a storey at the lift (its room's raised floor included). */
const floorAt = (plan: FloorPlan, lift: PlanLift, storey: number) => storeyElevation(plan, storey) + roomFloorY(shaftOf(plan, lift, storey));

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

/** Room the cabin's leaves and its own sill take outside its platform (they ride past the landings), and the slit left there. */
const SILL = { cabin: 0.035, slit: 0.005, color: '#8d989f' } as const;
const SILL_LOOK = { color: SILL.color, surface: { material: 'brushed-metal', tint: SILL.color } } as const;

/**
 * The pit of a cabin (lot ASC-5): the floor it leaves from is opened under the platform and its leaves, and
 * closed again a little lower. Over a room, that room's ceiling goes on under it, in its own finish.
 */
function withPit(entities: Entity[], lift: PlanLift, rect: Rect, bottom: number): Entity[] {
  const out = SILL.cabin + SILL.slit;
  const hole = { x: rect.x - out, z: rect.z - out, width: rect.width + 2 * out, depth: rect.depth + 2 * out };
  const under = entities.find(entity => entity.structure === 'ceiling' && Math.abs(entity.position[1] + entity.size[1] / 2 - bottom + 0.01) < 0.005
    && Math.abs(entity.position[0] - lift.x) < entity.size[0] / 2 && Math.abs(entity.position[2] - lift.z) < entity.size[2] / 2);
  const [low, high] = [bottom - (under ? 0.16 : 0.15), bottom - LIFT_DECK - 0.01];
  return [...cutSlabs(entities, hole, round(bottom + 0.02), round(bottom - 0.05), 'f'), {
    id: `plan-lift-${lift.id}-fosse`, label: `Fosse · ${numberedName('ascenseur', lift.id)}`, structure: under ? 'ceiling' : 'floor', solid: true, castShadow: false,
    color: under?.color ?? LOOK.color, ...(under?.surface ? { surface: under.surface } : {}),
    position: [lift.x, round((low + high) / 2), lift.z], size: [round(hole.width), round(high - low), round(hole.depth)],
  } as Entity];
}

/** The sill of a landing door (lot ASC-5): from the landing's floor to the cabin, less the way of its leaves. */
function landingSill(plan: FloorPlan, lift: PlanLift, rect: Rect, storey: number, door: Landing, nth: number): Entity[] {
  const [nx, nz] = sideOf(roomRects(shaftOf(plan, lift, storey)!)[0]!, door)!;
  const edge = nx ? (nx < 0 ? rect.x : rect.x + rect.width) : nz < 0 ? rect.z : rect.z + rect.depth;
  const line = nx ? door.x : door.z;
  const deep = Math.abs(line - edge) - SILL.cabin - SILL.slit;
  if (deep < 0.01) return [];
  const middle = round(line - (nx + nz) * deep / 2);
  return [{
    id: `plan-lift-${lift.id}-seuil-${storey}${nth ? `-${nth}` : ''}`, label: `Seuil de l’ascenseur · ${storeyLabel(plan, storey).slice(0, 24)}`, structure: 'pillar', solid: true, ...SILL_LOOK,
    position: [nx ? middle : door.x, round(floorAt(plan, lift, storey) - 0.05), nx ? door.z : middle], size: nx ? [round(deep), 0.1, door.width] : [door.width, 0.1, round(deep)],
  } as Entity];
}

/** The call button of a landing (lot ASC-1): on the wall beside its door, at R-01's height. */
function wallButton(plan: FloorPlan, lift: PlanLift, storey: number, index: number, door: Landing) {
  const rect = roomRects(shaftOf(plan, lift, storey)!)[0]!;
  const across = sideOf(rect, door)![0] !== 0;
  const [x, z] = onLanding(plan, lift, storey, door, door.width / 2 + 0.22, 0.025);
  const [px, pz] = onLanding(plan, lift, storey, door, door.width / 2 + 0.22, 0.01);
  // On the floor R-01 stands on there: a raised one when the room's is.
  const level = plan.rooms.filter(item => (item.storey ?? 0) === storey && item.core === undefined && roomRects(item).some(part => x > part.x && x < part.x + part.width && z > part.z && z < part.z + part.depth));
  const floor = Math.max(floorAt(plan, lift, storey), ...level.map(item => storeyElevation(plan, storey) + roomFloorY(item)));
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

/** The lower metre of the cabin's walls (lot ASC-3, `trim`): wood by default, brushed metal, black plastic. */
const TRIMS = {
  wood: { color: '#8a5a36', surface: { material: 'wood', tint: '#8a5a36' } },
  metal: { color: '#7d868c', surface: { material: 'brushed-metal', tint: '#7d868c' } },
  plastic: { color: '#24272a', surface: { material: 'plaster', tint: '#24272a', roughness: 0.35 } },
} as const;
// greg (2026-12-22 18 h 19): « descendre un peu la séparation haut / bas des murs »: 1 m, the mirror's foot.
const TRIM_HEIGHT = 1;
const PANEL = { color: '#3a4046', button: '#e48a3c', mirror: '#dde8ee', light: '#fff4dc' } as const;
/** The free width a lift leaves R-01 (robot-passage.ts): its platform, or the inside of its cabin (a called lift of a core). */
export function liftClearance(lift: PlanLift) {
  const side = Math.min(lift.width, lift.depth);
  return lift.mode === 'auto' && lift.core ? round(side - 2 * (CABIN.wall + CABIN.inset)) : side;
}

/**
 * The cabin (lots ASC-1 to ASC-3): walls riding the platform (`parent`, content/lift-cabin.ts), as
 * high as the lowest room it serves allows. Lot ASC-3 (greg 2026-12-22: « un double des portes
 * extérieures à l'intérieur… agrandir l'intérieur… les boutons à droite des portes… une vitre/miroir
 * à mi-hauteur en face… moquette… un contour jusqu'à 1,2 m… une fausse lumière au plafond »): on the
 * side of a landing door, a front with a doorway as wide and two leaves of the same lift doors that
 * slide apart with them, hidden behind the front (between the cabin and the landing); the panel of
 * floors beside the doorway, on the right seen from inside; the other walls trimmed up to 1 m (1,2 m first), a
 * mirror over the trim of the wall facing the door, a glowing panel under the roof, carpet (the deck).
 */
function cabin(plan: FloorPlan, lift: PlanLift, rect: Rect, bottom: number, floors: readonly number[], doors: readonly Landing[]): { entities: Entity[]; doors: string[] } {
  // The landing door of each open side (the first one met), by side.
  const fronts = new Map<string, { n: [number, number]; door: Landing }>();
  for (const door of doors) {
    const n = sideOf(roomRects(shaftOf(plan, lift, door.storey ?? 0)!)[0]!, door)!;
    if (!fronts.has(String(n))) fronts.set(String(n), { n, door });
  }
  const room = Math.min(...floors.map(storey => shaftOf(plan, lift, storey)?.height ?? plan.height));
  const height = round(Math.max(1.2, Math.min(CABIN.height, room - LIFT_DECK - 0.12)));
  const { wall, inset } = CABIN;
  // Its platform's top: the floor of the storey (ASC-5).
  const floor = bottom;
  const parent = `plan-lift-${lift.id}`;
  const metal = { color: CABIN.color, surface: { material: 'brushed-metal', tint: CABIN.color } };
  const trim = TRIMS[lift.trim ?? 'wood'];
  const entities: Entity[] = [];
  const leaves: string[] = [];
  const part = (key: string, label: string, centre: [number, number, number], size: [number, number, number], look: object, extra: object = {}) => {
    entities.push({ id: `${parent}-${key}`, label: `${label} · ${numberedName('ascenseur', lift.id)}`, structure: 'pillar', solid: true, parent, ...look,
      position: centre.map(round), size: size.map(round), ...extra } as Entity);
  };
  // A side: its normal, the line of its wall (the middle of its thickness), and its extent along it.
  const sides = ([[-1, 0], [1, 0], [0, -1], [0, 1]] as [number, number][]).map(n => {
    const across = n[0] !== 0;
    const line = across ? (n[0] < 0 ? rect.x + inset + wall / 2 : rect.x + rect.width - inset - wall / 2) : (n[1] < 0 ? rect.z + inset + wall / 2 : rect.z + rect.depth - inset - wall / 2);
    const [from, to] = across ? [rect.z + inset, rect.z + rect.depth - inset] : [rect.x + inset + wall, rect.x + rect.width - inset - wall];
    return { n, across, line, from, to };
  });
  type Side = (typeof sides)[number];
  // A box of a side from `a` to `b` along it, `low` to `high` over the floor, `deep` thick, `off` inward from its line.
  const box = (side: Side, a: number, b: number, low: number, high: number, deep: number = wall, off = 0): [[number, number, number], [number, number, number]] => {
    const middle = (a + b) / 2;
    const at = side.line - (side.across ? side.n[0] : side.n[1]) * off;
    const y = floor + (low + high) / 2;
    return side.across ? [[at, y, middle], [deep, high - low, b - a]] : [[middle, y, at], [b - a, high - low, deep]];
  };
  let count = 0;
  const facing = fronts.size ? [...fronts.values()][0]!.n : undefined;
  for (const side of sides) {
    const front = fronts.get(String(side.n));
    if (!front) {
      // A wall: the trim up to 1 m, metal above; the mirror on the one facing the door.
      const low = Math.min(TRIM_HEIGHT, height - 0.1);
      part(`cabine-${count}`, 'Paroi de la cabine (bas)', ...box(side, side.from, side.to, 0, low), trim);
      part(`cabine-${count}-haut`, 'Paroi de la cabine', ...box(side, side.from, side.to, low, height), metal);
      if (facing && facing[0] === -side.n[0] && facing[1] === -side.n[1]) {
        const span = (side.to - side.from) * 0.7;
        const middle = (side.from + side.to) / 2;
        part('miroir', 'Miroir de la cabine', ...box(side, middle - span / 2, middle + span / 2, low + 0.06, height - 0.18, 0.012, wall / 2 + 0.006),
          { color: PANEL.mirror, surface: { material: 'plaster', tint: PANEL.mirror, roughness: 0.03, metalness: 0.55, emission: 0.12 } }, { solid: false });
      }
      count++;
      continue;
    }
    // The front: a doorway as wide as the landing door, centred on it, and its two leaves.
    const { door } = front;
    const centre = side.across ? door.z : door.x;
    const half = Math.min(door.width / 2, (side.to - side.from) / 2 - 0.05);
    const middle = Math.min(side.to - half, Math.max(side.from + half, centre));
    const [a, b] = [middle - half, middle + half];
    const top = Math.min(door.height, height - 0.08);
    const key = `${count}`;
    part(`facade-${key}-g`, 'Façade de la cabine', ...box(side, side.from, a, 0, height), metal);
    part(`facade-${key}-d`, 'Façade de la cabine', ...box(side, b, side.to, 0, height), metal);
    part(`facade-${key}-h`, 'Façade de la cabine', ...box(side, a, b, top, height), metal);
    // Its sill, under its leaves, up to the landing's.
    part(`seuil-cabine-${key}`, 'Seuil de la cabine', ...box(side, a, b, -LIFT_DECK, 0, SILL.cabin, -(wall / 2 + inset + SILL.cabin / 2)), SILL_LOOK, { solid: false });
    // Its leaves: outside the front (between it and the landing), sliding apart behind it.
    const look = DOOR_LOOK_SPECS.elevator.model;
    const yaw = side.across ? (side.n[0] > 0 ? 3 : 1) : side.n[1] > 0 ? 2 : 0;
    for (const way of [-1, 1] as const) {
      const [leafA, leafB] = way < 0 ? [a, middle] : [middle, b];
      const [position, size] = box(side, leafA, leafB, 0, top, 0.03, -(wall / 2 + 0.02));
      const travel: [number, number, number] = [0, 0, 0];
      travel[side.across ? 2 : 0] = round(way * half * 0.95);
      const id = `${parent}-porte-${key}${way < 0 ? '' : '-2'}`;
      leaves.push(id);
      entities.push({ id, label: `Porte de la cabine · ${numberedName('ascenseur', lift.id)}`, structure: 'pillar', solid: true, parent, model: look, ...(yaw ? { yaw } : {}),
        color: door.tint ?? kitColors[look] ?? CABIN.color, position: position.map(round), size: size.map(round), mechanism: { type: 'door', travel } } as Entity);
    }
    // The panel of floors on the right of the doorway seen from inside (left going in): R-01's height.
    if (front === [...fronts.values()][0]) {
      // Facing the door from inside (towards n), the right is (−nz, nx): along the side, its sign.
      const sign = side.across ? side.n[0] : -side.n[1];
      const room = sign > 0 ? side.to - b : a - side.from;
      if (room >= 0.12) {
        const along = sign > 0 ? b + Math.min(0.14, room / 2) : a - Math.min(0.14, room / 2);
        const shown = Math.min(floors.length, 6);
        const plateHigh = 0.12 + shown * 0.06;
        part('panneau', 'Panneau d’étages de la cabine', ...box(side, along - 0.06, along + 0.06, 0.62 - plateHigh / 2, 0.62 + plateHigh / 2, 0.012, wall / 2 + 0.006), { color: PANEL.color, surface: { material: 'brushed-metal', tint: PANEL.color } }, { solid: false });
        for (let index = 0; index < shown; index++) {
          const y = 0.62 - plateHigh / 2 + 0.09 + index * 0.06;
          part(`bouton-${index}`, `Bouton d’étage de la cabine (${storeyLabel(plan, floors[index]!).slice(0, 24)})`, ...box(side, along - 0.018, along + 0.018, y - 0.018, y + 0.018, 0.012, wall / 2 + 0.016),
            { color: PANEL.button, surface: { material: 'plaster', tint: PANEL.button, emission: 0.6 } }, { solid: false });
        }
      }
    }
    count++;
  }
  // The roof and, under it, its light: one white glowing slab (greg: « une unique dalle blanche »).
  part('toit', 'Toit de la cabine', [lift.x, floor + height + wall / 2, lift.z], [rect.width - 2 * inset, wall, rect.depth - 2 * inset], metal, { solid: false });
  part('plafonnier', 'Plafonnier de la cabine', [lift.x, floor + height - 0.006, lift.z], [(rect.width - 2 * wall) * 0.7, 0.012, (rect.depth - 2 * wall) * 0.7],
    { color: PANEL.light, surface: { material: 'plaster', tint: '#ffffff', emission: 1.1 } }, { solid: false, castShadow: false });
  return { entities, doors: leaves };
}

/** Its stops as heights over its bottom, and the floors of its panel out of reach. */
function liftStops(plan: FloorPlan, lift: PlanLift, rect: Rect, bottom: number) {
  const served = servedStoreys(lift);
  const stops = served.map(storey => round(storeyElevation(plan, storey) + roomFloorY(roomHolding(plan, storey, rect)) - bottom));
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
  const issue = liftProblems(next).find(item => item.startsWith(`${numberedName('Ascenseur', id)} :`));
  return issue ? { reason: issue } : { plan: next, id };
}
