import { stairRailColliders } from '../geometry/stair-rail';
import { numberedName } from './numbered-name';
import type { Rect } from './plan-rects';
import type { Entity, FloorPlan } from './room';
import { underside, undersideReach, wallAlong } from './under-flight';

/*
 * What goes round a flight of storey stairs (greg 2026-12-11, answers 283-286): on each long side
 * nothing, a railing that follows the slope or a wall up to the storey above (`auto`: nothing
 * along a wall of the room, a railing over the void); a handrail along each wall side of human
 * stairs; a closet underneath, closed by a low door that opens as R-01 comes.
 */

type Stairs = FloorPlan['stairs'][number];
export type StairSide = 'auto' | 'none' | 'rail' | 'wall';
type Finish = { readonly material: string; readonly tint?: string };

const round = (value: number) => Math.round(value * 10000) / 10000;
/** Height of a railing or handrail over the nosing line, thickness of a side wall, the closet's door. */
export const TRIM = { rail: 0.9, railDepth: 0.04, handrail: 0.08, wall: 0.1, door: { width: 0.7, height: 1, approach: 0.9 }, panel: 0.05 } as const;
/** Gap between the edge of a flight and its railing, and the width a railing takes from it. */
const RAIL_GAP = 0.005;
export const RAIL_INSIDE = RAIL_GAP + TRIM.railDepth;

/** The flight as stairsShape gives it. */
export interface Flight {
  readonly rect: Rect;
  readonly alongX: boolean;
  readonly sign: number;
  readonly bottom: number;
  readonly rise: number;
  readonly run: number;
}

/** The two long sides, left then right of the way up: the line of each and the way out of the flight. */
export function flightSides({ rect, alongX, sign }: Flight) {
  // Left of +x is −z; left of +z is +x (x to the right, z down, seen from above).
  const low = alongX ? rect.z : rect.x;
  const high = alongX ? rect.z + rect.depth : rect.x + rect.width;
  const left = alongX ? (sign > 0 ? { line: low, out: -1 } : { line: high, out: 1 }) : (sign > 0 ? { line: high, out: 1 } : { line: low, out: -1 });
  const right = left.out < 0 ? { line: high, out: 1 } : { line: low, out: -1 };
  return [left, right] as const;
}

/** Whether a side lies along a wall of a room of that storey (its line within 12 cm of a room's edge). */
function alongWall(rooms: FloorPlan['rooms'], flight: Flight, side: { line: number; out: number }, reach = 0.12) {
  const { rect, alongX } = flight;
  return rooms.some(room => {
    const [from, to, edge] = alongX
      ? [room.x, room.x + room.width, side.out < 0 ? room.z : room.z + room.depth]
      : [room.z, room.z + room.depth, side.out < 0 ? room.x : room.x + room.width];
    const [a, b] = alongX ? [rect.x, rect.x + rect.width] : [rect.z, rect.z + rect.depth];
    return Math.abs(edge - side.line) < reach && a > from - 0.05 && b < to + 0.05;
  });
}

/** Each side's choice once `auto` is decided. */
export function sideModes(stairs: Pick<Stairs, 'sides'>, rooms: FloorPlan['rooms'], flight: Flight): readonly ('none' | 'rail' | 'wall')[] {
  return flightSides(flight).map((side, index) => {
    const mode = stairs.sides?.[index] ?? 'auto';
    if (mode !== 'auto') return mode;
    return alongWall(rooms, flight, side) ? 'none' : 'rail';
  });
}

/**
 * Colliders given in a form's own frame, as fractions of the world box once the form is turned by
 * `yaw` quarter turns (as `orientationMatrix`: one turn takes +X to −Z). Unturned, a rail going down
 * −X, +Z or −Z kept the slope of +X: R-01 met it rising the other way (greg 2026-12-18).
 */
export function turnedColliders(colliders: readonly { min: readonly [number, number, number]; max: readonly [number, number, number] }[], yaw: number) {
  const turns = ((yaw % 4) + 4) % 4;
  const round = (value: number) => Math.round(value * 1e6) / 1e6;
  return colliders.map(({ min, max }) => {
    let [a, b] = [[min[0] - 0.5, min[1], min[2] - 0.5], [max[0] - 0.5, max[1], max[2] - 0.5]];
    for (let turn = 0; turn < turns; turn++) [a, b] = [[a[2]!, a[1]!, -a[0]!], [b[2]!, b[1]!, -b[0]!]];
    return {
      min: [round(Math.min(a[0]!, b[0]!) + 0.5), min[1], round(Math.min(a[2]!, b[2]!) + 0.5)] as [number, number, number],
      max: [round(Math.max(a[0]!, b[0]!) + 0.5), max[1], round(Math.max(a[2]!, b[2]!) + 0.5)] as [number, number, number],
    };
  });
}

/** Quarter turns of a form rising along +X so that it rises the way of the flight. */
const yawOf = (alongX: boolean, sign: number) => alongX ? (sign > 0 ? 0 : 2) : (sign > 0 ? 3 : 1);

/** A box along a side, `inward` and `outward` of its line, from `low` to `high`, over the flight's run (or part of it). */
function sideBox(flight: Flight, line: number, from: number, to: number, a0: number, a1: number) {
  const { alongX } = flight;
  const [p, q] = [Math.min(from, to), Math.max(from, to)];
  return alongX ? { x: round(a0), z: round(line + p), width: round(a1 - a0), depth: round(q - p) } : { x: round(line + p), z: round(a0), width: round(q - p), depth: round(a1 - a0) };
}

export function stairTrims(stairs: Stairs, flight: Flight, rooms: FloorPlan['rooms'], finish: Finish | undefined): Entity[] {
  const { rect, alongX, sign, bottom, rise, run } = flight;
  const id = `plan-stairs-${stairs.id}`;
  const human = stairs.steps === 'human';
  const entities: Entity[] = [];
  const modes = sideModes(stairs, rooms, flight);
  const [a0, a1] = alongX ? [rect.x, rect.x + rect.width] : [rect.z, rect.z + rect.depth];
  const yaw = yawOf(alongX, sign);
  const centre = (box: Rect) => [round(box.x + box.width / 2), round(box.z + box.depth / 2)] as const;
  flightSides(flight).forEach((side, index) => {
    const mode = modes[index]!;
    const name = index ? 'droite' : 'gauche';
    if (mode === 'rail') {
      // Just inside the flight, rising with it: outside, its top ran through the slabs of the
      // storey above and stopped short of it (greg 2026-12-12).
      const box = sideBox(flight, side.line, -side.out * RAIL_GAP, -side.out * RAIL_INSIDE, a0, a1);
      const [x, z] = centre(box);
      const height = round(rise + TRIM.rail + 0.04);
      entities.push({
        id: `${id}-rambarde-${name}`, label: `Rambarde ${name} · ${numberedName('escalier', stairs.id)}`, structure: 'wall', solid: true, color: '#8c949a', model: 'block',
        // Panels without shadow, like the guards of the storey (`withStairs`): the same static batch, no extra draw.
        surface: { material: 'panels', tint: '#8c949a' }, castShadow: false,
        form: { shape: 'stair-rail', params: { l: run, h: rise, r: TRIM.rail, kind: 0 } }, yaw,
        position: [x, round(bottom + height / 2), z], size: alongX ? [run, height, TRIM.railDepth] : [TRIM.railDepth, height, run],
        // Fractions of the world box: the form's frame (rising towards +X) turned like the rail.
        colliders: turnedColliders(stairRailColliders({ l: run, h: rise, r: TRIM.rail, kind: 0 }), yaw),
      } as Entity);
    }
    if (mode === 'wall') {
      // Up to the storey above and on as its guard: the side of a stairwell.
      const box = sideBox(flight, side.line, 0, side.out * TRIM.wall, a0, a1);
      const [x, z] = centre(box);
      const high = rise + TRIM.rail;
      entities.push({
        id: `${id}-mur-${name}`, label: `Mur ${name} · ${numberedName('escalier', stairs.id)}`, structure: 'wall', solid: true,
        color: finish?.tint ?? '#c9c4b8', ...(finish ? { surface: { material: finish.material, ...(finish.tint ? { tint: finish.tint } : {}) } } : {}),
        position: [x, round(bottom + high / 2), z], size: [box.width, round(high), box.depth],
      } as Entity);
    }
    // A handrail along a wall, human stairs only (286): the room's wall or the side's own.
    // Along a wall (the room's, or one chosen); a side left open on purpose (« none ») takes nothing.
    if (human && mode !== 'rail' && stairs.sides?.[index] !== 'none') {
      const box = sideBox(flight, side.line, -side.out * TRIM.handrail, 0, a0, a1);
      const [x, z] = centre(box);
      const height = round(rise + TRIM.rail + 0.04);
      // Its brackets towards the wall: +Z of the form, turned with the flight (a mirror at the other side).
      const towards = handrailKind(alongX, sign, side.out);
      entities.push({
        id: `${id}-main-courante-${name}`, label: `Main courante ${name} · ${numberedName('escalier', stairs.id)}`, structure: 'wall', solid: false, color: '#6e4826', model: 'block',
        surface: { material: 'panels', tint: '#6e4826' }, castShadow: false,
        form: { shape: 'stair-rail', params: { l: run, h: rise, r: TRIM.rail, kind: towards } }, yaw,
        position: [x, round(bottom + height / 2), z], size: alongX ? [run, height, TRIM.handrail] : [TRIM.handrail, height, run],
      } as Entity);
    }
  });
  if (stairs.closet) entities.push(...closet(stairs, flight, rooms, finish));
  return entities;
}

/** The handrail kind whose brackets point out of the flight: 1 towards the form's +Z, 2 towards −Z. */
function handrailKind(alongX: boolean, sign: number, out: number) {
  // The form's +Z after its quarter turns (yaw 0: +z; 1: −x… as orientationMatrix turns +x to −z).
  const plusZ = alongX ? (sign > 0 ? 1 : -1) : (sign > 0 ? -1 : 1);
  return plusZ === out ? 1 : 2;
}

/** Where the low door of a closet stands: across its high end, or in one of its long sides. */
type ClosetDoor = NonNullable<Stairs['closetDoor']>;

/** What the closet closes itself: each long side but one along a wall of the room or walled by the stairs. */
function closetSides(stairs: Pick<Stairs, 'sides'>, rooms: FloorPlan['rooms'], flight: Flight): readonly [boolean, boolean] {
  const modes = sideModes(stairs, rooms, flight);
  const [left, right] = flightSides(flight).map((side, index) => modes[index] !== 'wall' && !alongWall(rooms, flight, side, 0.065));
  return [left!, right!];
}

/** The door as it can stand, in the middle of the high end by default; its place measured from the flight's foot along a side, from the low edge of the flight across its end. */
function closetDoor(stairs: Pick<Stairs, 'sides' | 'closetDoor'>, rooms: FloorPlan['rooms'], flight: Flight) {
  const across = flight.alongX ? flight.rect.depth : flight.rect.width;
  const height = round(Math.min(TRIM.door.height, underside(flight, flight.run) - 0.05));
  const asked = stairs.closetDoor;
  const clamp = (value: number, low: number, high: number) => round(Math.max(low, Math.min(high, value)));
  if (asked && asked.side !== 'end' && closetSides(stairs, rooms, flight)[asked.side === 'left' ? 0 : 1]) {
    // Where the underside is over it, and clear of the panel of the high end.
    const half = TRIM.door.width / 2;
    const [low, high] = [undersideReach(flight, height + 0.05) + half, flight.run - TRIM.panel - 0.05 - half];
    if (high >= low) return { side: asked.side, at: clamp(asked.at, low, high), width: TRIM.door.width, height };
  }
  const width = Math.min(TRIM.door.width, across - 0.2);
  return { side: 'end' as const, at: asked?.side === 'end' ? clamp(asked.at, width / 2 + 0.1, across - width / 2 - 0.1) : round(across / 2), width, height };
}

/** The place of the door of a closet moved to a point of the ground (greg 2027-01-01): in the nearest of its walls that can hold it. */
export function closetDoorTo(stairs: Pick<Stairs, 'sides'>, rooms: FloorPlan['rooms'], flight: Flight, x: number, z: number): ClosetDoor {
  const { rect, alongX, sign, run } = flight;
  const [along, across] = alongX ? [x, z] : [z, x];
  const [low, edge] = alongX ? [rect.x, rect.z] : [rect.z, rect.x];
  const distance = sign > 0 ? along - low : low + run - along;
  const closed = closetSides(stairs, rooms, flight);
  const places = [
    { far: Math.abs(run - distance), door: { side: 'end' as const, at: round(across - edge) } },
    ...flightSides(flight).flatMap((side, index) => (closed[index] ? [{ far: Math.abs(across - side.line), door: { side: index ? 'right' as const : 'left' as const, at: round(distance) } }] : [])),
  ];
  const { door } = places.reduce((best, item) => (item.far < best.far - 1e-6 ? item : best));
  const { side, at } = closetDoor({ ...stairs, closetDoor: door }, rooms, flight);
  return { side, at };
}

/**
 * A closet under an open flight (284, docs/255): along each side no wall stands on, a wall whose top
 * follows the underside of the flight; another across its high end; a low door in one of them (a
 * leaf that swings open as R-01 comes), moved in the view like the other doors of the plan.
 */
function closet(stairs: Stairs, flight: Flight, rooms: FloorPlan['rooms'], finish: Finish | undefined): Entity[] {
  const { rect, alongX, sign, bottom, run } = flight;
  const id = `plan-stairs-${stairs.id}`;
  const name = numberedName('escalier', stairs.id);
  const paint = { color: finish?.tint ?? '#c9c4b8', surface: finish ? { material: finish.material, ...(finish.tint ? { tint: finish.tint } : {}) } : { material: 'panels', tint: '#c9c4b8' } };
  const t = TRIM.panel;
  const door = closetDoor(stairs, rooms, flight);
  const [g0, g1] = [door.at - door.width / 2, door.at + door.width / 2];
  const entities: Entity[] = [];
  const closed = closetSides(stairs, rooms, flight);
  const top = underside(flight, run);
  flightSides(flight).forEach((side, index) => {
    if (!closed[index]) return;
    const which = index ? 'right' : 'left';
    // A hair inside the side of the flight, whose face stands over it.
    const across = { at: round(side.line - side.out * (t / 2 + 0.002)), thick: t };
    const pieces = door.side === which
      ? [...wallAlong(flight, across, 0, g0, 0), ...wallAlong(flight, across, g0, g1, door.height), ...wallAlong(flight, across, g1, run, 0)]
      : wallAlong(flight, across, 0, run, 0);
    pieces.forEach((piece, part) => entities.push({
      id: `${id}-placard-${index ? 'droite' : 'gauche'}${part ? `-${part + 1}` : ''}`, label: `Placard · ${name} · côté ${index ? 'droit' : 'gauche'}`, structure: 'wall', solid: true, ...paint, ...piece,
    } as Entity));
  });
  // The high end, between the sides: a panel across, round the door when it is there.
  const end = alongX ? (sign > 0 ? rect.x + rect.width : rect.x) : (sign > 0 ? rect.z + rect.depth : rect.z);
  const [e0, e1] = sign > 0 ? [end - t, end] : [end, end + t];
  const edge = alongX ? rect.z : rect.x;
  const width = alongX ? rect.depth : rect.width;
  const [lowSide, highSide] = flightSides(flight)[0]!.out < 0 ? closed : [closed[1], closed[0]];
  const [s0, s1] = [lowSide ? t + 0.002 : 0, width - (highSide ? t + 0.002 : 0)];
  const endBox = (c0: number, c1: number): Rect => alongX ? { x: round(e0), z: round(edge + c0), width: round(e1 - e0), depth: round(c1 - c0) } : { x: round(edge + c0), z: round(e0), width: round(c1 - c0), depth: round(e1 - e0) };
  entities.push(boxes(`${id}-placard`, `Placard · ${name}`, paint, door.side === 'end'
    ? [{ rect: endBox(s0, g0), low: 0, high: top }, { rect: endBox(g1, s1), low: 0, high: top }, { rect: endBox(g0, g1), low: door.height, high: top }]
    : [{ rect: endBox(s0, s1), low: 0, high: top }], bottom));
  // The door: a leaf hinged at one side of its opening, swinging out of the closet.
  const reach = TRIM.door.approach;
  const side = door.side === 'end' ? undefined : flightSides(flight)[door.side === 'left' ? 0 : 1];
  const sideRect = (from: number, to: number) => {
    const low = alongX ? rect.x : rect.z;
    const [a0, a1] = sign > 0 ? [low + g0, low + g1] : [low + run - g1, low + run - g0];
    return sideBox(flight, side!.line, side!.out * from, side!.out * to, a0, a1);
  };
  const leaf = side ? sideRect(-t, 0) : endBox(g0, g1);
  const zone = side ? sideRect(-reach, reach) : alongX ? { x: end - reach, z: edge + g0, width: 2 * reach, depth: door.width } : { x: edge + g0, z: end - reach, width: door.width, depth: 2 * reach };
  const out = (side ? side.out : sign) > 0 ? '+' : '-';
  // Across X for a door at the end of a flight along X, or in the side of one along Z.
  const facesX = alongX !== Boolean(side);
  entities.push({
    id: `${id}-porte`, label: `Porte basse · placard de l’${name}`, structure: 'door', solid: true, color: '#7f8f99',
    position: [round(leaf.x + leaf.width / 2), round(bottom + door.height / 2), round(leaf.z + leaf.depth / 2)], size: [leaf.width, door.height, leaf.depth],
    mechanism: { type: 'door', travel: [0, 0, 0], swing: facesX ? { hinge: '+z', toward: `${out}x` } : { hinge: '+x', toward: `${out}z` }, seconds: 0.6 },
  } as Entity);
  // Its approach: a volume on both sides of the door that opens it (wired in floorPlanLinks).
  entities.push({
    id: `${id}-placard-zone`, label: `Approche · placard de l’${name}`, structure: 'trigger', solid: false, color: '#4cd9ff', mechanism: { type: 'zone' },
    position: [round(zone.x + zone.width / 2), round(bottom + door.height / 2), round(zone.z + zone.depth / 2)], size: [round(zone.width), door.height, round(zone.depth)],
  } as Entity);
  return entities;
}

/** The low door of a closet under stairs: free to be moved in the view, from one wall of the closet to another. */
export const closetDoorOf = (entity: Pick<Entity, 'id' | 'structure'>) => (entity.structure === 'door' ? /^plan-stairs-(.+)-porte$/.exec(entity.id)?.[1] : undefined);

/** One solid of several painted boxes (its colliders), from `bottom`. */
function boxes(id: string, label: string, paint: Partial<Entity>, parts: readonly { rect: Rect; low: number; high: number }[], bottom: number): Entity {
  const x0 = Math.min(...parts.map(item => item.rect.x));
  const z0 = Math.min(...parts.map(item => item.rect.z));
  const x1 = Math.max(...parts.map(item => item.rect.x + item.rect.width));
  const z1 = Math.max(...parts.map(item => item.rect.z + item.rect.depth));
  const y0 = Math.min(...parts.map(item => item.low));
  const y1 = Math.max(...parts.map(item => item.high));
  const size = [round(x1 - x0), round(y1 - y0), round(z1 - z0)] as const;
  const f = (value: number, from: number, length: number) => round((value - from) / length);
  return {
    id, label, structure: 'wall', solid: true, ...paint,
    position: [round((x0 + x1) / 2), round(bottom + (y0 + y1) / 2), round((z0 + z1) / 2)], size: [...size],
    colliders: parts.map(item => ({
      min: [f(item.rect.x, x0, size[0]), f(item.low, y0, size[1]), f(item.rect.z, z0, size[2])],
      max: [f(item.rect.x + item.rect.width, x0, size[0]), f(item.high, y0, size[1]), f(item.rect.z + item.rect.depth, z0, size[2])],
    })),
  } as Entity;
}

/** The closets' doors and the volumes that open them (floorPlanLinks); a stairwell of the tank has none. */
export const closetLinks = (plan: Pick<FloorPlan, 'stairs'>) => plan.stairs.filter(stairs => stairs.closet && stairs.steps !== 'spiral' && stairs.steps !== 'switchback')
  .map(stairs => ({ from: `plan-stairs-${stairs.id}-placard-zone`, to: `plan-stairs-${stairs.id}-porte` }));
