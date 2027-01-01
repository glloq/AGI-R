import { subtractAll, type Rect } from './plan-rects';
import { numberedName } from './numbered-name';
import type { Entity, FloorPlan } from './room';

/*
 * Stairwells of the tank (lot ES-3, docs/74, greg 2026-12-10): a special room between two storeys
 * that the tank climbs (storey stairs have human steps, for the humanoid only). Inside its walls,
 * flights of the tank's steps (a slope of 1/2), open underneath, and flat landings:
 * - `spiral`: square turns round a core, `turns` per storey (2 by default: each turn rises half a storey);
 * - `switchback`: flights to and fro along a divider, `turns` U-turns (2 by default: 3 flights).
 * Built of the engine's own stairs and solids: nothing new to walk on.
 */

const round = (value: number) => Math.round(value * 10000) / 10000;
/** Width of the lane R-01 climbs in (it turns in place on a landing), of the walls and the divider. */
export const CAGE = { lane: 0.6, wall: 0.08, divider: 0.1, slope: 0.5, landing: 0.1, rail: 1, belt: 0.6, headroom: 0.5, guard: 1.5, passage: 1, approach: 1.5, door: 1.4, roof: 0.08, margin: 0.07, beside: 0.3 } as const;

/** A stairwell for people (lot ESC-1): a lane of 1 m, the slope of human steps (17 cm for 28 cm). */
export const HUMAN_CAGE = { lane: 1, slope: 0.17 / 0.28, riser: 0.17 } as const;

export type CageKind = 'spiral' | 'switchback';
type Stairs = FloorPlan['stairs'][number];

export const isCage = (stairs: Pick<Stairs, 'steps'>): boolean => stairs.steps === 'spiral' || stairs.steps === 'switchback';

/** A flight of a stairwell, on the ground (world axes): its rect, rising towards `slope` from `bottom` by `rise`. */
export interface CageFlight { readonly rect: Rect; readonly slope: '+x' | '-x' | '+z' | '-z'; readonly bottom: number; readonly rise: number }
/** A landing: its rect and the height of its top. */
export interface CageLanding { readonly rect: Rect; readonly top: number }

export interface CageShape {
  readonly kind: CageKind;
  /** The whole footprint, walls included. */
  readonly rect: Rect;
  /** Inside the walls (the hole cut in the slabs). */
  readonly inside: Rect;
  readonly flights: readonly CageFlight[];
  readonly landings: readonly CageLanding[];
  /** The core of a spiral, or the divider of a switchback: solid from the floor to over the top storey's rail. */
  readonly core: Rect;
  /** Openings in the walls: the way in at the bottom, the way out at the top (each a rect of wall to leave out). */
  readonly entrance: Rect;
  readonly exit: Rect;
  /** In its own shaft (docs/252): the landing behind its way in and its middle, and the edge a rail guards on the last storey. */
  readonly front?: Rect;
  readonly inner?: readonly [number, number];
  readonly edge?: Rect;
  /** A point just outside the way out (on the storey above), and the number of flights. */
  readonly top: readonly [number, number];
  /**
   * Switchback (greg 2026-12-11): the floor laid over the lane the last flight leaves free, on
   * the storey above (a small room on the left on the way out), when the flight under it clears
   * the folded tank; the height of its top.
   */
  readonly deck?: { readonly rect: Rect; readonly top: number };
  /** The opening of that floor onto the storey above, in the cage's outer wall (greg 2026-12-11: « passage ouvert »). */
  readonly passage?: Rect;
}

/**
 * Where a stairwell stands (plan coordinates): (x, z) is the middle of its way in, on the outer face
 * of its wall; it goes in towards `direction`; `hand` turns it left (default) or right.
 */
export function cageShape(stairs: Pick<Stairs, 'x' | 'z' | 'direction' | 'steps' | 'turns' | 'hand'> & Partial<Pick<Stairs, 'climber' | 'shaft'>>, rise: number): CageShape {
  const kind: CageKind = stairs.steps === 'switchback' ? 'switchback' : 'spiral';
  // For people (lot ESC-1): a 1 m lane and human steps (17 cm for 28 cm); else the tank's.
  const human = stairs.climber === 'human';
  const w = human ? HUMAN_CAGE.lane : CAGE.lane;
  // No steeper than stairs may be (room.ts: 60 cm a metre), whatever the storey's height.
  const slope = human ? Math.min(HUMAN_CAGE.slope, 0.6) : CAGE.slope;
  // In its own shaft (docs/252), the walls are its room's: nothing of its own stands there but this margin.
  const t = stairs.shaft ? CAGE.margin : CAGE.wall;
  const turns = stairs.turns ?? 2;
  const count = kind === 'spiral' ? 4 * turns : turns + 1;
  const step = rise / count;
  // Each flight at the tank's slope (1/2), its run rounded up to 5 cm.
  const run = round(Math.ceil(step / slope / 0.05 - 1e-6) * 0.05);
  // Local frame: `a` inwards along `direction` from the outer face, `b` across (0 at the side of the way in).
  const sign = stairs.direction[0] === '+' ? 1 : -1;
  const alongX = stairs.direction[1] === 'x';
  const hand = stairs.hand === 'right' ? -1 : 1;
  // `b` grows to the left of the way in (seen from above, x to the right and z down): left of +x is −z.
  const across = alongX ? -sign * hand : sign * hand;
  const [A, B] = kind === 'spiral' ? [run + 2 * w, run + 2 * w] : [run + 2 * w, 2 * w + CAGE.divider];
  const toWorld = (a0: number, a1: number, b0: number, b1: number): Rect => {
    // From the outer face of the wall: the wall, then the inside; b from the middle of the way in (w/2).
    const [p, q] = [sign * a0, sign * a1];
    const [r, s] = [across * (b0 - w / 2), across * (b1 - w / 2)];
    const [x0, x1] = alongX ? [stairs.x + p, stairs.x + q] : [stairs.x + r, stairs.x + s];
    const [z0, z1] = alongX ? [stairs.z + r, stairs.z + s] : [stairs.z + p, stairs.z + q];
    return { x: round(Math.min(x0, x1)), z: round(Math.min(z0, z1)), width: round(Math.abs(x1 - x0)), depth: round(Math.abs(z1 - z0)) };
  };
  // Inside coordinates start after the wall.
  const box = (a0: number, a1: number, b0: number, b1: number) => toWorld(t + a0, t + a1, b0, b1);
  const way = (local: '+a' | '-a' | '+b' | '-b'): CageFlight['slope'] => {
    const axisA = alongX ? 'x' : 'z';
    const axisB = alongX ? 'z' : 'x';
    if (local === '+a' || local === '-a') return `${(local === '+a' ? sign : -sign) > 0 ? '+' : '-'}${axisA}` as CageFlight['slope'];
    return `${(local === '+b' ? across : -across) > 0 ? '+' : '-'}${axisB}` as CageFlight['slope'];
  };
  const flights: CageFlight[] = [];
  const landings: CageLanding[] = [];
  let core: Rect;
  let exit: Rect;
  let top: readonly [number, number];
  let deck: CageShape['deck'];
  let passage: Rect | undefined;
  if (kind === 'spiral') {
    // Corners C0 (the way in), C1, C2, C3; flights along the four sides between them.
    const corners = [box(0, w, 0, w), box(A - w, A, 0, w), box(A - w, A, B - w, B), box(0, w, B - w, B)];
    const sides = [
      { rect: box(w, A - w, 0, w), slope: way('+a') }, { rect: box(A - w, A, w, B - w), slope: way('+b') },
      { rect: box(w, A - w, B - w, B), slope: way('-a') }, { rect: box(0, w, w, B - w), slope: way('-b') },
    ];
    for (let index = 0; index < count; index++) {
      flights.push({ ...sides[index % 4]!, bottom: round(index * step), rise: round(step) });
      landings.push({ rect: corners[(index + 1) % 4]!, top: round((index + 1) * step) });
    }
    core = box(w, A - w, w, B - w);
    // The way out: back over the way in, on the storey above.
    exit = toWorld(0, t, 0, w);
    top = centre(toWorld(-0.3, -0.29, 0, w));
  } else {
    // Lane 0 (the way in) and lane 1, a divider between them; landings across both lanes at each end.
    const lanes = [[0, w], [w + CAGE.divider, B]] as const;
    for (let index = 0; index < count; index++) {
      const [b0, b1] = lanes[index % 2]!;
      const forth = index % 2 === 0;
      flights.push({ rect: box(w, A - w, b0, b1), slope: way(forth ? '+a' : '-a'), bottom: round(index * step), rise: round(step) });
      landings.push({ rect: forth ? box(A - w, A, 0, B) : box(0, w, 0, B), top: round((index + 1) * step) });
    }
    core = box(w, A - w, w, w + CAGE.divider);
    // The last flight ends at the far end (an odd count) or back at the near end, in its lane.
    const [b0, b1] = lanes[(count - 1) % 2]!;
    const far = count % 2 === 1;
    // The way out opens over both lanes (greg 2026-12-11: « ouvrir plus la sortie »).
    exit = far ? toWorld(t + A, t + A + t, 0, B) : toWorld(0, t, 0, B);
    top = centre(far ? toWorld(2 * t + A + 0.29, 2 * t + A + 0.3, b0, b1) : toWorld(-0.3, -0.29, b0, b1));
    // The other lane floored on the storey above, up to the landing of the way out.
    const [f0, f1] = lanes[count % 2]!;
    if (count > 1 && step - CAGE.landing >= CAGE.headroom) {
      const [d0, d1] = far ? [0, A - w] : [w, A];
      deck = { rect: box(d0, d1, f0, f1), top: round(rise) };
      // An open way from it onto the storey, in the middle of its outer wall.
      const middle = (d0 + d1) / 2;
      const half = Math.min(CAGE.passage, d1 - d0) / 2;
      passage = f0 === 0 ? box(middle - half, middle + half, -t, 0) : box(middle - half, middle + half, B, B + t);
    }
  }
  if (stairs.shaft) {
    // Docs/252: in by the same opening as out, on every storey; the floor over the free lane has no
    // way of its own out (nothing but the shaft is there), a turning stairwell gets a rail instead.
    exit = toWorld(0, t, 0, w);
    top = centre(toWorld(-0.3, -0.29, 0, w));
    passage = undefined;
  }
  return {
    kind, rect: toWorld(0, A + 2 * t, -t, B + t), inside: box(0, A, 0, B), flights, landings, core,
    entrance: toWorld(0, t, 0, w), exit, top, ...(stairs.shaft ? { front: kind === 'spiral' ? box(0, w, 0, w) : box(0, w, 0, B), inner: centre(box(0, w, 0, w)), ...(kind === 'spiral' ? { edge: box(w, w + 0.05, 0, w) } : {}) } : {}), ...(deck ? { deck } : {}), ...(passage ? { passage } : {}),
  };
}

const centre = (rect: Rect): readonly [number, number] => [round(rect.x + rect.width / 2), round(rect.z + rect.depth / 2)];

type Box = { readonly rect: Rect; readonly low: number; readonly high: number };

/** One solid entity of several boxes (its colliders, each painted): fewer entities in the level. */
type Finish = { readonly material: string; readonly tint?: string };

function boxes(id: string, label: string, finish: Finish, parts: readonly Box[]): Entity {
  const x0 = Math.min(...parts.map(item => item.rect.x));
  const z0 = Math.min(...parts.map(item => item.rect.z));
  const x1 = Math.max(...parts.map(item => item.rect.x + item.rect.width));
  const z1 = Math.max(...parts.map(item => item.rect.z + item.rect.depth));
  const y0 = Math.min(...parts.map(item => item.low));
  const y1 = Math.max(...parts.map(item => item.high));
  const size = [round(x1 - x0), round(y1 - y0), round(z1 - z0)] as const;
  const part = (value: number, from: number, length: number) => round((value - from) / length);
  return {
    id, label, structure: 'wall', solid: true, color: finish.tint ?? '#7d868c', surface: { material: finish.material, ...(finish.tint ? { tint: finish.tint } : {}) },
    position: [round((x0 + x1) / 2), round((y0 + y1) / 2), round((z0 + z1) / 2)], size: [...size],
    colliders: parts.map(item => ({
      min: [part(item.rect.x, x0, size[0]), part(item.low, y0, size[1]), part(item.rect.z, z0, size[2])],
      max: [part(item.rect.x + item.rect.width, x0, size[0]), part(item.high, y0, size[1]), part(item.rect.z + item.rect.depth, z0, size[2])],
    })),
  } as Entity;
}

/** Without a room around it: brushed metal. */
const CAGE_METAL: Finish = { material: 'brushed-metal', tint: '#7d868c' };

const same = (a: Rect, b: Rect) => Math.abs(a.x - b.x) < 1e-6 && Math.abs(a.z - b.z) < 1e-6 && Math.abs(a.width - b.width) < 1e-6 && Math.abs(a.depth - b.depth) < 1e-6;

/**
 * The frame of a stairwell: its walls up to the storey above (less the way in), a rail round its
 * hole on that storey (less the way out) and its core; a wall the same in both goes up in one box.
 */
function frame(shape: CageShape, bottom: number, rise: number, wall: number, roof: boolean): Box[] {
  const ring = subtractAll([shape.rect], [shape.inside]);
  const cut = (opening: Rect) => subtractAll(ring, [opening]).filter(item => item.width > 1e-3 && item.depth > 1e-3);
  const high = bottom + rise + wall;
  const lower = cut(shape.entrance);
  const upper = shape.passage ? subtractAll(cut(shape.exit), [shape.passage]).filter(item => item.width > 1e-3 && item.depth > 1e-3) : cut(shape.exit);
  const parts: Box[] = [];
  for (const rect of lower) {
    if (upper.some(other => same(other, rect))) parts.push({ rect, low: bottom, high });
    else parts.push({ rect, low: bottom, high: bottom + rise });
  }
  for (const rect of upper) if (!lower.some(other => same(other, rect))) parts.push({ rect, low: bottom + rise, high });
  // The way in is a door, not a slot up to the storey above (greg 2026-12-12: no hole in the walls
  // on the way up): over it, the wall up to the floor above (the ring above stands on it).
  const door = Math.min(CAGE.door, rise);
  if (door < rise - 1e-3) parts.push({ rect: shape.entrance, low: bottom + door, high: bottom + rise });
  parts.push({ rect: shape.core, low: bottom, high });
  // A lid over the whole cage on the storey above (greg 2026-12-12): only the ways in and out open.
  if (roof) parts.push({ rect: shape.rect, low: high, high: high + CAGE.roof });
  return parts;
}

/**
 * The same of a stairwell in its own shaft (docs/252, greg 2027-01-01: no wall twice, a way in the
 * author moves): the walls and openings are those of its room, built with the plan. Left to it, its
 * core, a rail by the last flight, and a wall where the room stands further than its flights (a storey
 * lower than the others): nothing to fall by there.
 */
function shaftFrame(shape: CageShape, room: Rect | undefined, bottom: number, rise: number, ceiling: number | undefined): Box[] {
  const upper = bottom + rise;
  const high = ceiling === undefined ? upper : upper + ceiling;
  const { inside } = shape;
  const t = CAGE.wall;
  const parts: Box[] = [{ rect: shape.core, low: bottom, high: ceiling === undefined ? upper : upper + CAGE.rail }];
  if (ceiling !== undefined && shape.edge) parts.push({ rect: shape.edge, low: upper, high: upper + CAGE.rail });
  if (!room) return parts;
  const far = (gap: number) => gap > CAGE.beside;
  const [x1, z1] = [inside.x + inside.width, inside.z + inside.depth];
  const sides: [boolean, Rect][] = [
    [far(inside.x - room.x), { x: round(inside.x - t), z: inside.z, width: t, depth: inside.depth }], [far(room.x + room.width - x1), { x: round(x1), z: inside.z, width: t, depth: inside.depth }],
    [far(inside.z - room.z), { x: inside.x, z: round(inside.z - t), width: inside.width, depth: t }], [far(room.z + room.depth - z1), { x: inside.x, z: round(z1), width: inside.width, depth: t }],
  ];
  for (const [open, rect] of sides) if (open) parts.push({ rect, low: bottom, high });
  return parts;
}

/**
 * The entities of a stairwell from `bottom` up `rise` (lot ES-3): its flights (the tank's steps,
 * open underneath), landings, core or divider, its walls on the storey below (up through the slab)
 * and a rail of walls round its hole on the storey above, each with its opening.
 */
export function cageEntities(stairs: Pick<Stairs, 'id' | 'x' | 'z' | 'direction' | 'steps' | 'turns' | 'hand' | 'belt'> & Partial<Pick<Stairs, 'climber' | 'shaft' | 'twoWay'>>, bottom: number, rise: number, finish: Finish = CAGE_METAL, roof = true, ceiling = 2.6, room?: Rect): Entity[] {
  const shape = cageShape(stairs, rise);
  const id = `plan-stairs-${stairs.id}`;
  const human = stairs.climber === 'human';
  const label = human ? (shape.kind === 'spiral' ? 'Escalier autour d’un noyau' : 'Escalier à paliers') : shape.kind === 'spiral' ? 'Cage en spirale' : 'Cage en lacets';
  const entities: Entity[] = [];
  shape.flights.forEach((flight, index) => entities.push({
    id: `${id}-volee-${index + 1}`, label: `Volée ${index + 1} · ${numberedName(label, stairs.id)}`, structure: 'floor', solid: false,
    // With a belt, a ramp under the band (greg 2026-12-11: lighter than steps; stopped, it cannot be climbed).
    shape: stairs.belt ? 'ramp' : 'stairs', slope: flight.slope, open: true,
    // Human steps (ESC-1): as many as 17 cm allow on the flight's rise.
    ...(human && !stairs.belt ? { riser: round(flight.rise / Math.max(1, Math.ceil(flight.rise / HUMAN_CAGE.riser - 1e-6))) } : {}),
    color: '#9aa1a6', position: [round(flight.rect.x + flight.rect.width / 2), round(bottom + flight.bottom + flight.rise / 2), round(flight.rect.z + flight.rect.depth / 2)],
    size: [flight.rect.width, flight.rise, flight.rect.depth],
    // ES-5: a moving belt up the flight (the engine's conveyor, on a slope), R-01 driving or not;
    // it starts as R-01 comes near and stops once it has gone (greg's point 308).
    ...(stairs.belt ? { mechanism: { type: 'conveyor', axis: flight.slope[1], speed: flight.slope[0] === '+' ? CAGE.belt : -CAGE.belt, acceleration: 2, on: true, approach: CAGE.approach, ...(stairs.twoWay ? { twoWay: true } : {}) } } : {}),
  } as Entity));
  // Landings in one entity, the walls, rail and core in another (each box a collider, ES-3).
  // (12 colliders at most an entity: a spiral of 4 turns takes two.)
  const landings = [...shape.landings, ...(shape.deck ? [shape.deck] : [])].map(landing => ({ rect: landing.rect, low: bottom + landing.top - CAGE.landing, high: bottom + landing.top }));
  // Walls and landings in the finish of the room's walls (no new material for the static decor).
  for (let from = 0; from < landings.length; from += 12) {
    entities.push(boxes(`${id}-paliers${from ? `-${from / 12 + 1}` : ''}`, `Paliers · ${numberedName(label, stairs.id)}`, finish, landings.slice(from, from + 12)));
  }
  // On the storey above (greg 2026-12-12): walls of 1.5 m and a lid, open only by the way out (and
  // the passage of a floored lane); without a lid (a cage stacked over it), a guard as before.
  entities.push(boxes(`${id}-murs`, `${stairs.shaft ? 'Noyau' : 'Murs'} · ${numberedName(label, stairs.id)}`, finish, stairs.shaft ? shaftFrame(shape, room, bottom, rise, roof ? ceiling : undefined) : frame(shape, bottom, rise, roof || shape.deck ? CAGE.guard : CAGE.rail, roof)));
  // Its inside, a zone where R-01 folds up when the level allows it (ES-4: E in front of the way in).
  // The tank folds up in its own stairwells only (people's have human steps).
  if (!human) entities.push({
    id: `${id}-zone`, label: `Volume · ${numberedName(label, stairs.id)}`, structure: 'trigger', solid: false, color: '#9be15d', mechanism: { type: 'zone', fold: true },
    position: [round(shape.inside.x + shape.inside.width / 2), round(bottom + (rise + 0.5) / 2), round(shape.inside.z + shape.inside.depth / 2)],
    size: [shape.inside.width, round(rise + 0.5), shape.inside.depth],
  } as Entity);
  return entities;
}
