import { DEFAULT_VIEW, isWindow, sillOf, throughGlass, WINDOW_VIEW_SPECS } from '../content/windows';
import * as T from 'three';
import { ductBend, inRoom, litShafts, roomCeilingY, roomRects, roomTint } from '../content/room-rects';
import { LAMP_CORE } from '../content/light-shape';
import type { Entity, FloorPlan } from '../content/room';
import { patchShader } from './shader-patch';
import type { FaceTest } from './subdivide';

/**
 * Lamps stay in their room. Three.js lights reach every surface in range, through walls: only a
 * light with a shadow slot is stopped by them, and shadow slots are few on old PCs (ADR 0016).
 * For a room built from a floor plan, a small grid says which room each spot of the ground
 * belongs to; every lit material looks up the room of its fragment (just in front of its face,
 * so a wall is lit by the room it faces) and ignores point and spot lights of other rooms.
 * No extra pass, no shadow: one texture fetch per fragment.
 *
 * Lights or fragments outside every room of the plan (index 0) are not restricted; rooms without
 * a floor plan are not either. The sun, the ambient light and the fill probe light everything.
 *
 * The same chunk gives the robot's head lamp its halo (ADR 0137): a faint light all around the
 * lamp, out of its cone, so that a dark room shows where the robot stands. It is the spot light
 * itself, read once more with a short range and no cone: no second light, no shadow lookup.
 */

/**
 * Share of the head lamp's light given all around it, and how far (m). The halo fades with the
 * squared distance, (1 − d²/range²)², and never exceeds its share: the robot's own body, right
 * under the lamp, does not burn white.
 */
export const HALO = { share: 0.1, range: 3 };
/**
 * The LED of R-01 (lots GR-5b, GR-9, docs/61): one, round the camera of its head (greg's cyclops,
 * 2026-12-10), always lit, faint: it shows about a metre ahead of the head, half as much aside,
 * nothing behind, so the robot can be told and steered in a black room; the head lamp is what
 * lights far. Not a light of Three.js (it would cost every pixel of every material): a term of
 * this chunk, a window on the squared distance to one point, turned with the head. `range` in
 * metres; `light`: linear colour, as irradiance.
 */
export const LEDS = { range: 1, light: [1.1, 1.4, 1.75] as const };
/** Added to the room of a spot light in `agiSpotRooms` to say it has a halo (rooms are whole numbers). */
const HALO_MARK = 0.25;

/**
 * A room of the plan without a lit lamp (`darkRooms`) is a dark room (ADR 0137): its ambience, fill
 * suns and reflections included, is cut to this share: none since lot GR-5a (docs/61), the world
 * is black where no lamp reaches (it was 0.3). The test is made at the vertices, against the
 * rectangles of the dark rooms, and a fragment only multiplies its ambience by the result: tested per
 * fragment, even without a texture, it cost 5 to 15 % of the frame rate in software rendering.
 * A vertex of the decor is tested at the centre of its cell (`CELL_ATTRIBUTE`), just in front of
 * its face: corners lie exactly on the limits of the rooms. Only the materials of a plan that has
 * a dark room carry the test (`AGI_DARK`, the number of rectangles).
 */
export const DARK_PART = 0;
/**
 * How far out of a dark room a vertex still counts as inside (m). The centre of a cell can lie
 * exactly on a limit (the top of a wall, the jamb of a door): the rounding of each vertex would
 * then decide for it, and one face would get three answers.
 */
export const DARK_SLACK = 0.01;
/** Most rectangles of dark rooms tested per vertex; a plan with more keeps the first ones. */
export const MAX_DARK_RECTS = 16;

/**
 * Light spilling through an opening (lot GR-5c, docs/61): where a lit room meets a darker one
 * through a door or a passage, the ambience of the dark side rises on a disc around the opening,
 * to the light of the lit side, and a little further on a wider one (the room as a whole gets a
 * little of it). A door leaf shuts it as it closes. At most {@link MAX_SPILLS} openings.
 */
export const SPILL = { radius: 1.6, share: 0.85, wide: 3, wideShare: 0.12 } as const;
export const MAX_SPILLS = 12;
/**
 * The halo of an opening follows its shape (lot RENDU-3, note 85 of greg): the light falls off
 * with the distance to the opening's rectangle, not to its centre, over a reach that grows with
 * its size: a low hole lights a small patch around itself, a door about the old disc.
 */
export const spillReach = (largest: number) => 0.6 + 0.5 * largest;
/**
 * The inside of a closed duct is black (greg, 2026-12-10): the room's ambience does not reach it,
 * only the robot's LED and lamp do. At each mouth on a lit room the room's light comes in a little
 * way, fading over `reach` metres (a hatch shuts it as it closes). The boxes are tested in 3D
 * (the roof of a duct, seen from the room, keeps the room's light), within `slack` of their sides.
 * On a slope, a box leans with the duct (its floor and its roof each climb in one line, docs/117):
 * a flat box there would light or darken the walls in steps.
 *
 * A duct lit by its strips is closed the same way: no lamp and no ambience of the rooms reach it,
 * its strips give it one even glow (`agiDuctGlow`), and they light nothing outside it.
 * At most {@link MAX_DUCT_BOXES} boxes and {@link MAX_DUCT_SPILLS} mouths.
 */
export const DUCT_DARK = { reach: 0.9, share: 0.8, slack: 0.012 } as const;
export const MAX_DUCT_BOXES = 72;
/**
 * How many boxes the graphics card can hold: each takes three of its uniforms, and WebGL only
 * promises 224. A small card keeps the 32 boxes of before; the ducts past them keep the room's light.
 */
export const ductBoxesFor = (uniforms: number) => uniforms >= 512 ? MAX_DUCT_BOXES : 32;
export const MAX_DUCT_SPILLS = 12;
/** Added to the room of a cell of the grid over a duct: only there do fragments test its boxes. */
export const DUCT_CELL = 128;
/** Height of a mouth's light above the duct's inside floor (m). */
const MOUTH_HEIGHT = 0.15;

/** The inside of a piece of a duct's side, on the ground (centre, half sizes), and its height at its centre. */
export interface DuctDarkBox {
  readonly x: number;
  readonly z: number;
  readonly halfX: number;
  readonly halfZ: number;
  readonly bottom: number;
  readonly top: number;
  /** The way the duct runs through it. */
  readonly axis: 'x' | 'z';
  /** How much its floor and its roof climb per metre along `axis` (a slope); level when absent. */
  readonly lean?: { readonly bottom: number; readonly top: number };
  /** The duct it is part of. */
  readonly duct: string;
}

export interface DuctSpill {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** The light of the room in front of the mouth. */
  readonly tint: readonly [number, number, number];
  /** The entity of its hatch, which shuts the light as it closes. */
  readonly hatch?: string;
}

type Piece = Pick<Entity, 'id' | 'position' | 'size'> & { readonly solid?: boolean; readonly shape?: string; readonly slope?: string; readonly open?: boolean; readonly mechanism?: { readonly type: string; readonly duct?: boolean }; readonly colliders?: Entity['colliders'] };
const ZONE = /^plan-duct-(.+)-zone-\d+$/;
type Box = Omit<DuctDarkBox, 'axis' | 'duct'>;
/** The boxes of a piece: its colliders when it has some (a duct's merged shell, PL-29), else its box. */
const boxesOf = (piece: Piece): Box[] => (piece.colliders ?? [{ min: [0, 0, 0], max: [1, 1, 1] }]).map(({ min, max }) => {
  const at = (axis: number, value: number) => piece.position[axis]! + (value - 0.5) * piece.size[axis]!;
  return { x: (at(0, min[0]!) + at(0, max[0]!)) / 2, z: (at(2, min[2]!) + at(2, max[2]!)) / 2, halfX: (max[0]! - min[0]!) * piece.size[0]! / 2, halfZ: (max[2]! - min[2]!) * piece.size[2]! / 2, bottom: at(1, min[1]!), top: at(1, max[1]!) };
});
/** Heights of a box's floor and roof `along` metres from its centre. */
const heightsAt = (box: Pick<DuctDarkBox, 'bottom' | 'top' | 'lean'>, along: number) => [box.bottom + (box.lean?.bottom ?? 0) * along, box.top + (box.lean?.top ?? 0) * along] as const;
const within = (box: Box & { readonly axis?: 'x' | 'z' }, x: number, y: number, z: number, margin = 0) => {
  const [bottom, top] = heightsAt(box, box.axis === 'z' ? z - box.z : x - box.x);
  return Math.abs(x - box.x) <= box.halfX + margin && Math.abs(z - box.z) <= box.halfZ + margin && y >= bottom - margin && y <= top + margin;
};

/** The ducts lit by their own strips (`plan-duct-…-light-…`). */
const litDucts = (entities: readonly Piece[]) => new Set(entities.flatMap(item => /^plan-duct-(.+)-light-\d+$/.exec(item.id)?.[1] ?? []));

/**
 * The inside of a room's ducts, dark or lit: the volume of each side (`plan-duct-…-zone-…`,
 * generated by floor-plan-ducts.ts, read here so that the game does not load that module). Over a
 * continuous slope (`plan-duct-…-climb-…`, open underneath) that volume is a row of steps, right
 * for the physics: here, boxes that lean with it, cut where its roof bends (`ductBend`, a little
 * before its foot and its top). At most MAX_DUCT_BOXES.
 */
export function ductShells(entities: readonly Piece[]): DuctDarkBox[] {
  return entities.flatMap(item => {
    const duct = item.mechanism?.type === 'zone' && item.mechanism.duct ? ZONE.exec(item.id)?.[1] : undefined;
    if (duct === undefined) return [];
    const slopes = entities.filter(other => other.open && other.shape === 'ramp' && other.id.startsWith(`plan-duct-${duct}-climb-`) && /^\d+$/.test(other.id.slice(`plan-duct-${duct}-climb-`.length))).map(slope => {
      const axis = slope.slope!.slice(1) as 'x' | 'z';
      const [k, up] = [axis === 'x' ? 0 : 2, slope.slope!.startsWith('-') ? -1 : 1];
      const [run, rise] = [slope.size[k]!, slope.size[1]];
      const from = slope.position[k]! - run / 2;
      return { axis, across: slope.position[2 - k]!, from, to: from + run, run, grade: up * rise / run, low: slope.position[1] - rise / 2, rise };
    });
    let flat: DuctDarkBox[] = boxesOf(item).map(box => ({ ...box, axis: box.halfX > box.halfZ ? 'x' : 'z', duct }));
    const leaning: DuctDarkBox[] = [];
    for (const slope of slopes) {
      const { axis, across, from, to, run, grade, low, rise } = slope;
      const [at, other, half, side] = axis === 'x' ? ['x', 'z', 'halfX', 'halfZ'] as const : ['z', 'x', 'halfZ', 'halfX'] as const;
      const aligned = (box: DuctDarkBox) => Math.abs(box[other] - across) < 0.02;
      const steps = flat.filter(box => aligned(box) && box[at] > from && box[at] < to && box[half] <= run / 2 + 0.02 && box.bottom > low - 0.02 && box.bottom < low + rise);
      const step = steps[0];
      if (!step) continue;
      flat = flat.filter(box => !steps.includes(box));
      const height = step.top - step.bottom - Math.abs(grade) * 2 * step[half];
      const level = (along: number) => low + (grade > 0 ? 0 : rise) + grade * (along - from);
      // Its roof bends beside each end of the slope, on that slope or on what goes on past it.
      const bendAt = (end: 0 | 1) => {
        const along = end ? to : from;
        const next = slopes.find(item => item !== slope && item.axis === axis && Math.abs(item.across - across) < 0.02 && Math.abs((end ? item.from : item.to) - along) < 0.02 && Math.abs((item.grade > 0) === (end === 1) ? item.low - level(along) : item.low + item.rise - level(along)) < 0.02);
        const { shift, lift } = ductBend(end ? grade : next?.grade ?? 0, end ? next?.grade ?? 0 : grade, height, Math.min(run, next?.run ?? run));
        return { along: along + shift, y: level(along) + lift, own: next === undefined };
      };
      const [near, far] = [bendAt(0), bendAt(1)];
      const climb = (far.y - near.y) / (far.along - near.along);
      const piece = (a: number, b: number, floor: number, lean: number, roof: number, rises: number) => {
        if (b - a > 0.005) leaning.push({ ...step, [at]: (a + b) / 2, [half]: (b - a) / 2, axis, duct, bottom: floor + lean * (b - a) / 2, top: roof + rises * (b - a) / 2, lean: { bottom: lean, top: rises } });
      };
      const under = (a: number, b: number) => piece(a, b, level(a), grade, near.y + climb * (a - near.along), climb);
      // Over the slope itself, between the two bends.
      under(Math.max(from, near.along), Math.min(to, far.along));
      for (const [bend, end, way] of [[near, from, 1], [far, to, -1]] as const) {
        const [a, b] = [Math.min(bend.along, end), Math.max(bend.along, end)];
        // On the slope past its bend, the roof is that of what goes on: flat, or the next slope's.
        if ((bend.along - end) * way > 0) {
          const next = bend.own ? undefined : slopes.find(item => item !== slope && item.axis === axis && Math.abs(item.across - across) < 0.02 && Math.abs((way > 0 ? item.to : item.from) - end) < 0.02);
          const rises = next?.grade ?? 0;
          piece(a, b, level(a), grade, bend.y + rises * (a - bend.along), rises);
          continue;
        }
        // Before its foot, on the flat: the roof already climbs there.
        const landing = bend.own ? flat.find(box => aligned(box) && Math.abs(box[at] + way * box[half] - end) < 0.02 && Math.abs(box.bottom - level(end)) < 0.02) : undefined;
        const lead = landing ? Math.min(b - a, 2 * landing[half]) : 0;
        if (!landing || lead < 0.005) continue;
        const start = way > 0 ? end - lead : end;
        piece(start, start + lead, level(end), 0, near.y + climb * (start - near.along), climb);
        flat = flat.flatMap(box => box !== landing ? [box] : box[half] * 2 - lead > 0.01 ? [{ ...box, axis, [at]: box[at] - way * lead / 2, [half]: box[half] - lead / 2, [side]: box[side] }] : []);
      }
    }
    return [...flat, ...leaning];
  }).slice(0, MAX_DUCT_BOXES);
}

/** The boxes of the ducts without strips of their own: black, but for the light of their mouths. */
export function ductBoxes(entities: readonly Piece[]): DuctDarkBox[] {
  const lit = litDucts(entities);
  return ductShells(entities).filter(box => !lit.has(box.duct));
}

interface Mouth {
  readonly x: number;
  readonly z: number;
  /** Heights of the duct's floor and roof there. */
  readonly bottom: number;
  readonly top: number;
  readonly box: DuctDarkBox;
  readonly alongX: boolean;
  /** Where the room in front of it is looked for (x, z). */
  readonly front: readonly [number, number];
  readonly hatch?: string;
}

/**
 * The open ends of some boxes of a room's ducts (pure): the ends of each side that open neither
 * on another side nor on a solid piece of the duct (a cap), with the hatch that shuts it, if any.
 */
function mouthsOf(entities: readonly Piece[], boxes: readonly DuctDarkBox[]): Mouth[] {
  const all = ductShells(entities);
  return boxes.flatMap(box => {
    const pieces = entities.filter(item => item.id.startsWith(`plan-duct-${box.duct}-`));
    const alongX = box.axis === 'x';
    return ([1, -1] as const).flatMap((way): Mouth[] => {
      const [bottom, top] = heightsAt(box, way * (alongX ? box.halfX : box.halfZ));
      const y = bottom + MOUTH_HEIGHT;
      const [x, z] = alongX ? [box.x + way * box.halfX, box.z] : [box.x, box.z + way * box.halfZ];
      const step = (distance: number) => alongX ? [x + way * distance, z] as const : [x, z + way * distance] as const;
      // On another side of a duct: a bend or a branch, not a mouth.
      const [ox, oz] = step(0.05);
      if (all.some(other => !(other.x === box.x && other.z === box.z && other.bottom === box.bottom) && within(other, ox, y, oz, 0.01))) return [];
      // Closed by a solid piece of its duct (a cap).
      const [cx, cz] = step(0.025);
      if (pieces.some(item => item.solid !== false && !/-(zone|hatch|light|ramp)-\d+$/.test(item.id) && boxesOf(item).some(part => within(part, cx, y, cz)))) return [];
      const hatch = pieces.find(item => /-hatch-\d+$/.test(item.id) && Math.hypot(item.position[0] - x, item.position[2] - z) < 0.3);
      return [{ x, z, bottom, top, box, alongX, front: step(0.4), ...(hatch ? { hatch: hatch.id } : {}) }];
    });
  });
}

/** The mouths of the dark ducts on a lit room, with that room's light (pure). */
export function ductSpills(plan: Pick<FloorPlan, 'rooms'>, entities: readonly Piece[], dark: readonly boolean[] = [], fold: StoreyFold = FLAT): DuctSpill[] {
  const tints = roomTints(plan, dark);
  return mouthsOf(entities, ductBoxes(entities)).flatMap(({ x, z, bottom, front, hatch }): DuctSpill[] => {
    const y = bottom + MOUTH_HEIGHT;
    const room = plan.rooms.findIndex(item => roomStorey(item) === storeyAt(fold, y) && inRoom(item, front[0], front[1]));
    const tint = room < 0 ? [1, 1, 1] as const : tints[room]!;
    if (luma(tint) < 0.02) return [];
    return [{ x, y, z, tint, ...(hatch ? { hatch } : {}) }];
  }).slice(0, MAX_DUCT_SPILLS);
}

/** Light of a duct's strips seen from outside, through a mouth or a grate (r, g, b). */
const STRIP_SPILL = [0.55, 0.6, 0.65] as const;

/**
 * The halos of the lit ducts in a dark room (lot RENDU-3, note 86 of greg): their strips light
 * only the inside of the duct; the room gets their light only round the duct's open mouths and
 * its grates, as the halo of an opening (\`Spill\`). Pure.
 */
export function ductLightSpills(plan: Pick<FloorPlan, 'rooms'>, entities: readonly Piece[], dark: readonly boolean[] = [], fold: StoreyFold = FLAT): Spill[] {
  const lit = litDucts(entities);
  if (!lit.size) return [];
  const litBoxes = ductShells(entities).filter(box => lit.has(box.duct));
  const darkRoomAt = (x: number, y: number, z: number) => plan.rooms.findIndex((item, index) => !!dark[index] && roomStorey(item) === storeyAt(fold, y) && inRoom(item, x, z));
  const found: Spill[] = [];
  for (const { x, z, bottom, top, box, alongX, front, hatch } of mouthsOf(entities, litBoxes)) {
    const room = darkRoomAt(front[0], bottom + 0.1, front[1]);
    if (room < 0) continue;
    const half = (top - bottom) / 2;
    const side = alongX ? box.halfZ : box.halfX;
    found.push({
      x, z: foldZ(fold, bottom + 0.01, z), y: bottom + half, half: alongX ? [0, half, side] : [side, half, 0],
      reach: spillReach(Math.max(2 * half, 2 * side)), tint: STRIP_SPILL, room: room + 1, ...(hatch ? { leaf: hatch } : {}),
    });
  }
  // The grates on the roof of a lit duct.
  for (const item of entities) {
    const duct = /^plan-duct-(.+)-opening-\d+$/.exec(item.id)?.[1];
    if (duct === undefined || !lit.has(duct) || !item.colliders) continue;
    const top = item.position[1] + item.size[1] / 2;
    const room = darkRoomAt(item.position[0], top + 0.05, item.position[2]);
    if (room < 0) continue;
    found.push({
      x: item.position[0], z: foldZ(fold, top, item.position[2]), y: top, half: [item.size[0] / 2, 0, item.size[2] / 2],
      reach: spillReach(Math.max(item.size[0], item.size[2])), tint: STRIP_SPILL, room: room + 1,
    });
  }
  return found;
}

/** The ambience of a dark room without a light mode. */
const DARKISH = [DARK_PART, DARK_PART, DARK_PART] as const;

/** The ambience of each room of a plan, as `darkTints` gives it (white: unchanged). */
function roomTints(plan: Pick<FloorPlan, 'rooms'>, dark: readonly boolean[]) {
  return plan.rooms.map((room, index): readonly [number, number, number] =>
    roomTint(room, dark[index] ? DARKISH : undefined) ?? [1, 1, 1]);
}
const luma = (tint: readonly number[]) => 0.2126 * tint[0]! + 0.7152 * tint[1]! + 0.0722 * tint[2]!;

export interface Spill {
  readonly x: number;
  readonly z: number;
  /** Height of the opening's centre (m). */
  readonly y: number;
  /** Half sizes of the opening's box (x, y, z): a flat rectangle across a wall, or a grate on a roof. */
  readonly half: readonly [number, number, number];
  /** How far its halo reaches from that box (m). */
  readonly reach: number;
  /** The light of the lit side (the tint of its room). */
  readonly tint: readonly [number, number, number];
  /** The entity of the leaf that shuts it (`plan-door-…`), for a door that has one. */
  readonly leaf?: string;
  /**
   * The darker side (its room's index + 1): only that room gets the light. Spread on a disc, it
   * went through the walls into any room around, a closed dark room included (greg, 2026-12-12).
   */
  readonly room: number;
}

/** The openings of a plan between two rooms of different light (pure). */
export function spills(plan: Pick<FloorPlan, 'rooms' | 'doors'>, dark: readonly boolean[] = [], fold: StoreyFold = FLAT): Spill[] {
  const tints = roomTints(plan, dark);
  const roomAt = (x: number, z: number, storey: number) => plan.rooms.findIndex(room => reaches(plan, room, storey) && inRoom(room, x, z));
  const found: Spill[] = [];
  for (const door of plan.doors ?? []) {
    // The two sides: a little across the opening, whichever wall it is in, on its storey.
    const storey = roomStorey(door);
    const sides = [[0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]].map(([dx, dz]) => roomAt(door.x + dx!, door.z + dz!, storey)).filter(index => index >= 0);
    const rooms = [...new Set(sides)];
    const glass = isWindow(door);
    // Through a window, the colour of its glass; with nothing behind, the light of its view (docs/259).
    const outdoors = glass && rooms.length === 1 ? WINDOW_VIEW_SPECS[door.view ?? DEFAULT_VIEW].light : undefined;
    if (rooms.length !== 2 && !outdoors) continue;
    const [a, b] = [...rooms.map(index => tints[index]!), ...(outdoors ? [outdoors] : [])] as [readonly [number, number, number], readonly [number, number, number]];
    if (Math.abs(luma(a) - luma(b)) < 0.1) continue;
    const kind = door.kind ?? 'passage';
    const lit = luma(a) > luma(b);
    // Out of the level: nothing to light there.
    if (outdoors && lit) continue;
    // The opening's rectangle: across X when the rooms lie on either side along X.
    const acrossX = roomAt(door.x + 0.3, door.z, storey) !== roomAt(door.x - 0.3, door.z, storey);
    const light = lit ? a : b;
    const width = door.width ?? 0.9;
    const height = door.height ?? 2.1;
    const floor = (storey ? storeyFloor(plan as Storeyed, storey) : 0) + Math.max(...rooms.map(index => plan.rooms[index]!.elevation ?? 0)) + sillOf(door);
    found.push({
      x: door.x, z: door.z + storey * fold.stride, y: floor + height / 2, half: acrossX ? [0, height / 2, width / 2] : [width / 2, height / 2, 0],
      reach: spillReach(Math.max(width, height)), tint: glass ? throughGlass(light, door.tint) : light, room: rooms[lit ? 1 : 0]! + 1, ...(kind === 'door' || kind === 'sliding' ? { leaf: `plan-door-${door.id}` } : {}),
    });
    if (found.length === MAX_SPILLS) break;
  }
  return found;
}

/** The rooms whose ambience is changed: the dark ones, and those given a light mode (EX-1). */
const tinted = (plan: Pick<FloorPlan, 'rooms'>, dark: readonly boolean[]) =>
  plan.rooms.flatMap((room, index) => dark[index] || roomTint(room) ? Array.from({ length: topStorey(plan, room) - roomStorey(room) + 1 }, (_, up) => roomRects(room).map(item => ({ item, room, index, storey: roomStorey(room) + up }))).flat() : []).slice(0, MAX_DARK_RECTS);

/** The room of each rectangle of `darkRects` (its index + 1): the light of an opening stays in the room it leads to. */
export function darkRoomIds(plan: Pick<FloorPlan, 'rooms'>, dark: readonly boolean[] = []) {
  return tinted(plan, dark).map(({ index }) => index + 1);
}

/** The rectangles of the dark rooms of a plan, as centre and half size on the ground (x, z, hx, hz), flat; each storey moved by `fold`. */
export function darkRects(plan: Pick<FloorPlan, 'rooms'>, dark: readonly boolean[] = [], fold: StoreyFold = FLAT) {
  return tinted(plan, dark).flatMap(({ item, storey }) => [item.x + item.width / 2, item.z + item.depth / 2 + storey * fold.stride, item.width / 2, item.depth / 2]);
}

/**
 * The ambience of each rectangle of `darkRects`, as a colour it is multiplied by (r, g, b, flat):
 * the tint of the room's light mode (EX-1), else `DARK_PART` (a dark room without a mode).
 */
export function darkTints(plan: Pick<FloorPlan, 'rooms'>, dark: readonly boolean[] = []) {
  return tinted(plan, dark).flatMap(({ room, index }) => [...(roomTint(room, dark[index] ? DARKISH : undefined) ?? DARKISH)]);
}

/**
 * Vertex attribute of the cut decor: the vector from a vertex to the centre of its cell
 * (`subdivide.ts`). The room of a vertex is looked up there. A vertex on the axis of a shared
 * wall belongs to no room, or to the one next door: looked up at the vertex, the lamp of that
 * room would light the first cell of the wall beyond it. Meshes without the attribute (moving
 * objects) read zero: their vertices look up their own room.
 */
export const CELL_ATTRIBUTE = 'agiFixedCell';
/** Its declaration in a vertex shader, once whichever patches ask for it. */
export const CELL_DECLARATION = `#ifndef AGI_CELL\n#define AGI_CELL\nattribute vec3 ${CELL_ATTRIBUTE};\n#endif\n`;

/**
 * The faces of the decor that lie across the limit of a dark room (`darkRects`): they are cut
 * into cells, each wholly dark or wholly lit, whatever lamp reaches them. A face inside one
 * rectangle, or outside them all, is tested once at its centre and stays whole.
 */
export function acrossDark(rects: ArrayLike<number>, slack = 0.01, near: readonly Spill[] = [], ids: ArrayLike<number> = []): FaceTest {
  // A face near a spilling opening is cut too: its light is a disc (lot GR-5c). It falls in the dark
  // room only (`ids`: the room of each rectangle): the wall of a lit hall beside it stays whole.
  const lights = (spill: Spill, corners: Parameters<FaceTest>[0], normal: Parameters<FaceTest>[1]) => {
    if (!ids.length) return true;
    for (let i = 0; i < ids.length; i++) if (ids[i] === spill.room && [0, 2].every(axis => {
      const at = corners.map(corner => corner[axis]! + normal[axis]! * AHEAD - rects[i * 4 + axis / 2]!);
      const half = rects[i * 4 + 2 + axis / 2]! - slack;
      return Math.min(...at) < half && Math.max(...at) > -half;
    })) return true;
    return false;
  };
  const reach = SPILL.radius + 0.5;
  return (corners, normal) => {
    for (const spill of near) {
      const xs = corners.map(corner => corner[0]!);
      const zs = corners.map(corner => corner[2]!);
      const dx = Math.max(Math.min(...xs) - spill.x, 0, spill.x - Math.max(...xs));
      const dz = Math.max(Math.min(...zs) - spill.z, 0, spill.z - Math.max(...zs));
      if (dx * dx + dz * dz < reach * reach && lights(spill, corners, normal)) return true;
    }
    for (let i = 0; i + 3 < rects.length; i += 4) {
      let over = true;
      let within = true;
      for (const axis of [0, 2]) {
        // Where its vertices look: just in front of the face (a face lying on a limit faces one room).
        const at = corners.map(corner => corner[axis]! + normal[axis]! * AHEAD - rects[i + axis / 2]!);
        const half = rects[i + 2 + axis / 2]!;
        const low = Math.min(...at);
        const high = Math.max(...at);
        over &&= low < half - slack && high > slack - half;
        within &&= low >= -half - slack && high <= half + slack;
      }
      if (over && !within) return true;
    }
    return false;
  };
}

/** Grid cell (m): fine enough to tell the two faces of a 15 cm wall apart. */
const CELL = 0.05;
/** Largest side of the grid texture (texels). */
const MAX_TEXELS = 1024;
/** How far in front of its face a fragment looks up its room (m). */
export const AHEAD = 0.06;

export interface RoomGrid {
  readonly x: number;
  readonly z: number;
  readonly cell: number;
  readonly columns: number;
  readonly rows: number;
  /** Room index + 1 per cell, row by row along Z (0: outside every room). */
  readonly data: Uint8Array;
  /** The storeys (lot GR-12): `foldZ`. */
  readonly fold: StoreyFold;
}

/**
 * A plan of several storeys (PL-5) has rooms over rooms: the grid, the dark rectangles and the
 * openings are kept apart by moving each storey along Z by `stride` (the depth of the plan), as
 * if the storeys lay side by side on the ground (lot GR-12, docs/61 § 11). `levels`: the height
 * from which a point is on storey 1, 2 (its floor, less a little: the ceiling under it stays below).
 */
export interface StoreyFold {
  readonly levels: readonly number[];
  readonly stride: number;
}
export const FLAT: StoreyFold = { levels: [], stride: 0 };
/** How far under its floor a storey begins (m): between the ceiling below (−0.16) and the floor (0). */
export const STOREY_SLACK = 0.08;
/** The storey of a height. */
export const storeyAt = (fold: StoreyFold, y: number) => fold.levels.reduce((count, level) => count + (y >= level ? 1 : 0), 0);
/** Z of a point moved to its storey's place. */
export const foldZ = (fold: StoreyFold, y: number, z: number) => z + storeyAt(fold, y) * fold.stride;
/** How far under the floor of a storey the robot counts as on it (m): the top of the stairs. */
export const STOREY_REACH = 1;
/**
 * Height of the floor of a storey: \`storeyElevation\` of floor-plan-storeys.ts (each storey on
 * the ceiling of the one under it, its tallest room, a 15 cm slab and 1 cm), written again here
 * so that the game does not load that module of the editor (4 ko); a test keeps them equal.
 */
export function storeyFloor(plan: Storeyed, storey: number) {
  let elevation = 0;
  for (let below = 0; below < storey; below++) {
    const height = plan.height ?? 2.6;
    elevation += (plan.storeys?.[below]?.height ?? Math.max(height, ...plan.rooms.filter(room => roomStorey(room) === below).map(room => roomCeilingY({ height }, room) + (room.raise ?? 0)))) + 0.16;
  }
  return Math.round(elevation * 10000) / 10000;
}
const roomStorey = (room: { readonly storey?: number | undefined }) => room.storey ?? 0;
/** The highest storey a room goes up to: its own, or more for a tall room over storeys of a fixed height (PIECES-23). */
function topStorey(plan: Storeyed, room: FloorPlan['rooms'][number]) {
  let top = roomStorey(room);
  if (plan.storeys?.[top]?.height === undefined) return top;
  const ceiling = storeyFloor(plan, top) + roomCeilingY({ height: plan.height ?? 2.6 }, room);
  while (top + 1 < plan.storeys.length && ceiling > storeyFloor(plan, top + 1) + 0.05) top++;
  return top;
}
const reaches = (plan: Storeyed, room: FloorPlan['rooms'][number], storey: number) => roomStorey(room) <= storey && topStorey(plan, room) >= storey;
type Storeyed = Pick<FloorPlan, 'rooms'> & Partial<Pick<FloorPlan, 'storeys' | 'height'>>;
/** What tells which storeys a room sees. */
type Viewed = Storeyed & Partial<Pick<FloorPlan, 'doors' | 'stairs' | 'wells' | 'hatches' | 'lifts'>>;

/** The lowest and highest points of the inside of a box. */
const lowest = (box: DuctDarkBox) => box.bottom - Math.abs(box.lean?.bottom ?? 0) * (box.axis === 'x' ? box.halfX : box.halfZ);
const highest = (box: DuctDarkBox) => box.top + Math.abs(box.lean?.top ?? 0) * (box.axis === 'x' ? box.halfX : box.halfZ);

/** The room grid of a floor plan (pure). */
export function roomGrid(plan: Storeyed, ducts: readonly DuctDarkBox[] = []): RoomGrid {
  const rects = plan.rooms.flatMap(roomRects);
  const x = Math.min(...rects.map(item => item.x)) - 0.5;
  const z = Math.min(...rects.map(item => item.z)) - 0.5;
  const width = Math.max(...rects.map(item => item.x + item.width)) + 0.5 - x;
  const depth = Math.max(...rects.map(item => item.z + item.depth)) + 0.5 - z;
  // Each storey below the one above it, in rows of its own (lot GR-12).
  const storeys = Math.max(1, plan.storeys?.length ?? 1, ...plan.rooms.map(room => roomStorey(room) + 1));
  const cell = Math.max(CELL, width / MAX_TEXELS, depth * storeys / MAX_TEXELS);
  const columns = Math.ceil(width / cell);
  const each = Math.ceil(depth / cell);
  const rows = each * storeys;
  const fold: StoreyFold = storeys > 1 ? {
    stride: each * cell,
    levels: Array.from({ length: storeys - 1 }, (_, index) => storeyFloor(plan, index + 1) - STOREY_SLACK),
  } : FLAT;
  const data = new Uint8Array(columns * rows);
  plan.rooms.forEach((room, index) => {
    // A tall room fills its place on every storey it goes through.
    for (let storey = roomStorey(room); storey <= topStorey(plan, room); storey++) for (const item of roomRects(room)) {
      const shift = storey * fold.stride;
      // Cells whose centre lies in the rectangle.
      const c0 = Math.max(0, Math.round((item.x - x) / cell));
      const c1 = Math.min(columns, Math.round((item.x + item.width - x) / cell));
      const r0 = Math.max(0, Math.round((item.z + shift - z) / cell));
      const r1 = Math.min(rows, Math.round((item.z + shift + item.depth - z) / cell));
      for (let row = r0; row < r1; row++) data.fill(index + 1, row * columns + c0, row * columns + c1);
    }
  });
  // Cells over a duct, a cell beyond its sides (lot GR-11): their fragments test its boxes.
  // On every storey a box goes through (a duct that climbs to the one above).
  for (const box of ducts) for (let storey = storeyAt(fold, lowest(box) + 0.01); storey <= storeyAt(fold, highest(box)); storey++) {
    const centre = box.z + storey * fold.stride;
    const c0 = Math.max(0, Math.floor((box.x - box.halfX - x) / cell) - 1);
    const c1 = Math.min(columns, Math.ceil((box.x + box.halfX - x) / cell) + 1);
    const r0 = Math.max(0, Math.floor((centre - box.halfZ - z) / cell) - 1);
    const r1 = Math.min(rows, Math.ceil((centre + box.halfZ - z) / cell) + 1);
    for (let row = r0; row < r1; row++) for (let column = c0; column < c1; column++) data[row * columns + column]! |= DUCT_CELL;
  }
  return { x, z, cell, columns, rows, data, fold };
}

/**
 * The highest storey R-01 may see from each room (pure): the one its room goes up to (a tall room, or
 * open rooms over it), the one a hole of its ceiling opens on (a straight flight, a well, a hatch, a
 * lift without a shaft: seen black from below until R-01 was up, greg 2027-01-01), or that of a room an opening of
 * its own gives on. What the floors hide of that storey is left out of the picture (`wall-shade.ts`).
 */
export function viewTops(plan: Viewed): number[] {
  const tops = plan.rooms.map(room => topStorey(plan, room));
  // Every hole, by the storey it opens on, over the middles of its rectangles.
  const holes = [
    ...plan.rooms.flatMap(room => room.open ? [{ storey: roomStorey(room), at: roomRects(room).map(rect => [rect.x + rect.width / 2, rect.z + rect.depth / 2] as const) }] : []),
    // A stairwell of the tank is walled from floor to ceiling: nothing shows through it from its room.
    ...(plan.stairs ?? []).flatMap(({ storey = 0, x, z, steps }) => steps === 'spiral' || steps === 'switchback' ? [] : [{ storey: storey + 1, at: [[x, z] as const] }]),
    ...[...plan.wells ?? [], ...plan.hatches ?? []].map(({ storey, x, z }) => ({ storey, at: [[x, z] as const] })),
    ...(plan.lifts ?? []).flatMap(({ storey, from = storey - 1, x, z, core }) => core ? [] : Array.from({ length: storey - from }, (_, up) => ({ storey: from + up + 1, at: [[x, z] as const] }))),
  ];
  // From the top down: the room under a hole sees as far as the one over it.
  for (const { storey, at } of holes.sort((a, b) => b.storey - a.storey)) {
    const over = (index: number) => at.some(([x, z]) => inRoom(plan.rooms[index]!, x, z));
    const top = Math.max(storey, ...tops.filter((_, index) => roomStorey(plan.rooms[index]!) === storey && over(index)));
    plan.rooms.forEach((room, index) => { if (reaches(plan, room, storey - 1) && over(index)) tops[index] = Math.max(tops[index]!, top); });
  }
  // From inside the shaft of a stairwell, the storey its flight climbs to and no more: the next flight hides the rest (docs/252).
  plan.rooms.forEach((room, index) => {
    if (plan.stairs?.some(({ shaft, core, storey = 0 }) => shaft && core === room.core && storey === roomStorey(room))) tops[index] = Math.max(tops[index]!, topStorey(plan, room) + 1);
  });
  const own = [...tops];
  for (const door of plan.doors ?? []) {
    const beside = plan.rooms.flatMap((room, index) => reaches(plan, room, roomStorey(door)) && [[0.3, 0], [-0.3, 0], [0, 0.3], [0, -0.3]].some(([dx, dz]) => inRoom(room, door.x + dx!, door.z + dz!)) ? [index] : []);
    for (const a of beside) for (const b of beside) tops[a] = Math.max(tops[a]!, own[b]!);
  }
  return tops;
}

/** The room index (+1) of a point in the grid (at height `y`: its storey), 0 outside every room. */
export function gridRoom(grid: RoomGrid, x: number, z: number, y = 0) {
  const column = Math.floor((x - grid.x) / grid.cell);
  const row = Math.floor((foldZ(grid.fold, y, z) - grid.z) / grid.cell);
  if (column < 0 || row < 0 || column >= grid.columns || row >= grid.rows) return 0;
  return grid.data[row * grid.columns + column]! % DUCT_CELL;
}

/**
 * The order in which the WebGL renderer fills its light arrays: lights met while walking the
 * visible scene depth first, then a stable sort that puts shadow-casting lights (and lights with
 * a texture) first (three/src/renderers/webgl/WebGLLights.js, `shadowCastingAndTexturingLightsFirst`).
 */
export function rendererLightOrder(scene: T.Object3D, camera: T.Camera) {
  const lights: T.Light[] = [];
  scene.traverseVisible(object => {
    if ((object as T.Light).isLight && object.layers.test(camera.layers)) lights.push(object as T.Light);
  });
  return shadowsFirst(lights);
}

/** Lights found in the order of the scene, put in the order of the renderer. */
function shadowsFirst(lights: T.Light[]) {
  const weight = (light: T.Light) => (light.castShadow ? 2 : 0) + ((light as T.SpotLight).map ? 1 : 0);
  return lights.sort((a, b) => weight(b) - weight(a));
}

/** Uniforms shared by every patched material (one active view at a time). */
export const roomMaskUniforms = {
  /** 1 with a plan: read by the lamps lit at the vertices (fixed-lights.ts); the fragment test is a define. */
  agiRoomOn: { value: 0 },
  /** How much the dark and tinted rooms change their ambience: 1 in the game, 0 under the work light of the editor. */
  agiRoomDim: { value: 1 },
  /** Rectangles of the dark rooms (`darkRects`). */
  agiDarkRooms: { value: new Float32Array(0) },
  /** Their ambience (`darkTints`), r, g, b each. */
  agiDarkTints: { value: new Float32Array(0) },
  /** Their room (`darkRoomIds`), index + 1. */
  agiDarkIds: { value: new Float32Array(0) },
  agiRoomMap: { value: null as T.Texture | null },
  /** Grid origin (x, z) and size (m). */
  agiRoomBox: { value: new T.Vector4(0, 0, 1, 1) },
  agiPointRooms: { value: new Float32Array(0) },
  agiSpotRooms: { value: new Float32Array(0) },
  /** Openings that spill light (`spills`): x, z, the room lit (index + 1), how open (w); and the light of their lit side. */
  agiSpills: { value: new Float32Array(0) },
  /** r, g, b, and 1 / reach² (\`Spill.reach\`). */
  agiSpillTints: { value: new Float32Array(0) },
  /** The box of each opening: height of its centre, half sizes x, y, z (\`Spill\`). */
  agiSpillShapes: { value: new Float32Array(0) },
  /** Boxes of the ducts (`ductShells`), three vec4 each: x, z, half x, half z; bottom, top, how much each climbs per metre; glow of its strips (r, g, b), its way (0 along X, 1 along Z). */
  agiDucts: { value: new Float32Array(0) },
  /** Mouths of the ducts on a lit room (`ductSpills`): x, y, z, how open (w); and their light. */
  agiDuctSpills: { value: new Float32Array(0) },
  agiDuctSpillTints: { value: new Float32Array(0) },
  /** The LED of R-01 in view space (xyz) and whether it is lit (w); where the head looks (view space). */
  agiLed: { value: new T.Vector4() },
  agiLedAim: { value: new T.Vector3(0, 0, -1) },
  /** The storeys (`StoreyFold`): the levels of storeys 1 to 3, and the stride (0: one storey). */
  agiStoreys: { value: new T.Vector4(1e6, 1e6, 1e6, 0) },
};

/** Define of a material drawn in a room with a plan: without it the room test is not compiled at all. */
const ROOMS = 'AGI_ROOMS';
/** Define of a material drawn in a plan that has dark rooms: the number of their rectangles. */
const DARK = 'AGI_DARK';
/** Define of a plan whose openings spill light (`spills`): their number. */
const SPILLS = 'AGI_SPILLS';
/** Defines of a plan with ducts: the number of their boxes, and of their mouths on a lit room. */
const DUCTS = 'AGI_DUCTS';
const DUCT_SPILLS = 'AGI_DUCT_SPILLS';
/** Define of a view whose decor is not cut (the editor): the dark rooms are tested per fragment. */
const EXACT = 'AGI_DARK_EXACT';
/**
 * The ambience at a ground point, as a colour: the tint of the first rectangle of a dark or tinted
 * room it lies in (looked at from the last, so that the first one found is written last) (or within `slack` of), white elsewhere; `agiRoomDim` scales the change.
 */
/** A point moved to its storey's place (\`foldZ\`); declared once, whichever chunk asks first. */
const FLAT_DECLARATION = `#ifndef AGI_FLAT
#define AGI_FLAT
uniform vec4 agiStoreys;
vec3 agiFlat( vec3 p ) {
  return vec3( p.x, p.y, p.z + agiStoreys.w * ( step( agiStoreys.x, p.y ) + step( agiStoreys.y, p.y ) + step( agiStoreys.z, p.y ) ) );
}
#endif
`;
const AMBIENT_AT = `${FLAT_DECLARATION}uniform float agiRoomDim;
uniform vec4 agiDarkRooms[ ${DARK} ];
uniform vec3 agiDarkTints[ ${DARK} ];
#ifdef ${SPILLS}
uniform float agiDarkIds[ ${DARK} ];
uniform vec4 agiSpills[ ${SPILLS} ];
uniform vec4 agiSpillTints[ ${SPILLS} ];
uniform vec4 agiSpillShapes[ ${SPILLS} ];
#endif
// The room is the one of at (the centre of a cell); the light of an opening fades with the distance
// of from (the vertex itself): taken at the centre too, each cell was one flat tone, in visible steps.
vec3 agiAmbientAt( vec3 at, vec3 from, float slack ) {
  vec2 p = agiFlat( at ).xz;
  vec3 tint = vec3( 1.0 );
#ifdef ${SPILLS}
  float agiRoom = 0.0;
#endif
  for ( int i = ${DARK} - 1; i >= 0; i -- ) {
    vec2 away = abs( p - agiDarkRooms[ i ].xy ) - agiDarkRooms[ i ].zw;
    float agiInside = step( max( away.x, away.y ), slack );
    tint = mix( tint, agiDarkTints[ i ], agiInside );
#ifdef ${SPILLS}
    agiRoom = mix( agiRoom, agiDarkIds[ i ], agiInside );
#endif
  }
#ifdef ${SPILLS}
  vec3 agiFrom = agiFlat( from );
  for ( int i = 0; i < ${SPILLS}; i ++ ) {
    // Distance to the opening's box (RENDU-3): its rectangle, not its centre.
    vec3 agiAway = max( abs( agiFrom - vec3( agiSpills[ i ].x, agiSpillShapes[ i ].x, agiSpills[ i ].y ) ) - agiSpillShapes[ i ].yzw, 0.0 );
    float agiFar = dot( agiAway, agiAway ) * agiSpillTints[ i ].w;
    float agiNear = max( 0.0, 1.0 - agiFar );
    float agiWide = max( 0.0, 1.0 - agiFar * ${(1 / SPILL.wide ** 2).toFixed(4)} );
    // The wide light grows with the opening: a door gives it whole, a low hole a little.
    tint = max( tint, agiSpillTints[ i ].rgb * ( ( agiNear * agiNear * ${SPILL.share.toFixed(2)} + agiWide * ${SPILL.wideShare.toFixed(2)} * min( 1.0, ${(1 / SPILL.radius ** 2).toFixed(4)} / agiSpillTints[ i ].w ) ) * agiSpills[ i ].w
      // Only in the room the opening leads to: not through the walls into the rooms around.
      * step( abs( agiRoom - agiSpills[ i ].z ), 0.5 ) ) );
  }
#endif
  return mix( vec3( 1.0 ), tint, agiRoomDim );
}
`;
const VERTEX_DECLARATIONS = `#ifdef ${ROOMS}
varying vec3 vAgiWorld;
#if defined( ${DARK} ) && ! defined( ${EXACT} )
${CELL_DECLARATION}${AMBIENT_AT}varying vec3 vAgiAmbient;
#endif
#endif
`;
const VERTEX_WORLD = `
#ifdef ${ROOMS}
vec4 agiWorld = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
  agiWorld = batchingMatrix * agiWorld;
#endif
#ifdef USE_INSTANCING
  agiWorld = instanceMatrix * agiWorld;
#endif
vAgiWorld = ( modelMatrix * agiWorld ).xyz;
#if defined( ${DARK} ) && ! defined( ${EXACT} )
vec3 agiFront = vAgiWorld + inverseTransformDirection( transformedNormal, viewMatrix ) * ${AHEAD.toFixed(2)};
vAgiAmbient = agiAmbientAt( agiFront + mat3( modelMatrix ) * ${CELL_ATTRIBUTE}, agiFront, ${DARK_SLACK} );
#endif
#endif
`;
const FRAGMENT_DECLARATIONS = `
uniform vec4 agiLed;
uniform vec3 agiLedAim;
#if NUM_SPOT_LIGHTS > 0
uniform float agiSpotRooms[ NUM_SPOT_LIGHTS ];
#endif
#ifdef ${ROOMS}
varying vec3 vAgiWorld;
#ifdef ${DARK}
#ifdef ${EXACT}
${AMBIENT_AT}#else
varying vec3 vAgiAmbient;
#endif
#endif
uniform sampler2D agiRoomMap;
uniform vec4 agiRoomBox;
#if NUM_POINT_LIGHTS > 0
uniform float agiPointRooms[ NUM_POINT_LIGHTS ];
#endif
/** The cell of the grid at a point: its room (index + 1), plus ${DUCT_CELL} over a duct. */
${FLAT_DECLARATION}float agiCellAt( vec3 p ) {
  vec2 uv = ( agiFlat( p ).xz - agiRoomBox.xy ) / agiRoomBox.zw;
  if ( uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0 ) return 0.0;
  return floor( texture2D( agiRoomMap, uv ).r * 255.0 + 0.5 );
}
float agiRoomAt( vec3 p ) {
  return mod( agiCellAt( p ), ${DUCT_CELL.toFixed(1)} );
}
#ifdef ${DUCTS}
#if ! defined( ${DARK} ) || ! defined( ${EXACT} )
uniform float agiRoomDim;
#endif
uniform vec4 agiDucts[ ${DUCTS} * 3 ];
#ifdef ${DUCT_SPILLS}
uniform vec4 agiDuctSpills[ ${DUCT_SPILLS} ];
uniform vec3 agiDuctSpillTints[ ${DUCT_SPILLS} ];
#endif
/** The glow of the duct a point is in (r, g, b), and whether it is in one (a). */
vec4 agiInDuctAt( vec3 at ) {
  vec4 agiFound = vec4( 0.0 );
  for ( int i = 0; i < ${DUCTS}; i ++ ) {
    vec2 agiFrom = at.xz - agiDucts[ i * 3 ].xy;
    vec2 agiOut = abs( agiFrom ) - agiDucts[ i * 3 ].zw;
    vec4 agiGlow = agiDucts[ i * 3 + 2 ];
    // Its floor and its roof where the point is: they climb along a slope.
    vec2 agiHigh = agiDucts[ i * 3 + 1 ].xy + agiDucts[ i * 3 + 1 ].zw * mix( agiFrom.x, agiFrom.y, agiGlow.w );
    float agiBeyond = max( max( agiOut.x, agiOut.y ), max( agiHigh.x - at.y, at.y - agiHigh.y ) );
    agiFound = max( agiFound, step( agiBeyond, ${DUCT_DARK.slack} ) * vec4( agiGlow.rgb, 1.0 ) );
  }
  return agiFound;
}
vec3 agiMouthsAt( vec3 at ) {
  vec3 agiMouths = vec3( 0.0 );
#ifdef ${DUCT_SPILLS}
  for ( int i = 0; i < ${DUCT_SPILLS}; i ++ ) {
    vec3 agiFromMouth = at - agiDuctSpills[ i ].xyz;
    float agiMouth = max( 0.0, 1.0 - dot( agiFromMouth, agiFromMouth ) * ${(1 / DUCT_DARK.reach ** 2).toFixed(4)} );
    agiMouths = max( agiMouths, agiDuctSpillTints[ i ] * ( agiMouth * agiMouth * ${DUCT_DARK.share.toFixed(2)} * agiDuctSpills[ i ].w ) );
  }
#endif
  return agiMouths;
}
#endif
float agiLit( float lightRoom, float fragmentRoom ) {
  return ( lightRoom < 0.5 || fragmentRoom < 0.5 || abs( lightRoom - fragmentRoom ) < 0.5 ) ? 1.0 : 0.0;
}
#endif
`;

/**
 * The lighting chunk with the halo of the head lamp and, in a room with a plan (`AGI_ROOMS`), the
 * room test after each point and spot light; in a plan with dark rooms (`AGI_DARK`), the ambience
 * times the share its vertices computed. The halo is a window on the squared distance: no square
 * root, no power.
 */
/**
 * Inside a duct (lot GR-11), the lamps of the rooms do not reach either (the shell stops them;
 * their shadows are off): only the robot's lamp (out of the rooms, or marked as its halo) and the
 * lights out of any room do. \`agiOpenAir\`: 0 in a duct, 1 elsewhere; the lamps lit at the
 * vertices (fixed-lights.ts) use it too.
 */
const DUCT_AIR = `
#ifdef ${DUCTS}
	// Only the fragments over a duct (a bit of the grid) test its boxes.
	float agiInDuct = 0.0;
	vec3 agiDuctAmbient = vec3( 1.0 );
	vec3 agiDuctGlow = vec3( 0.0 );
	if ( agiFragmentCell > ${(DUCT_CELL - 0.5).toFixed(1)} ) {
		vec3 agiDuctAt = vAgiWorld + inverseTransformDirection( normal, viewMatrix ) * ${AHEAD.toFixed(2)};
		vec4 agiDuctFound = agiInDuctAt( agiDuctAt );
		agiInDuct = agiDuctFound.a;
		// Even all along; the roof and the walls a little darker than the floor, so that its shape reads.
		agiDuctGlow = agiDuctFound.rgb * ( ( 0.7 + 0.3 * inverseTransformDirection( normal, viewMatrix ).y ) * agiRoomDim );
		agiDuctAmbient = mix( vec3( 1.0 ), mix( vec3( 1.0 ), agiMouthsAt( agiDuctAt ), agiInDuct ), agiRoomDim );
	}
	float agiOpenAir = 1.0 - agiInDuct * agiRoomDim;
#endif
#ifdef ${DARK}
	// The ambience of the room; its tint stops at the shell of a duct.
	#ifdef ${EXACT}
		vec3 agiRoomAmbient = agiAmbientAt( vAgiWorld, vAgiWorld, 0.0 );
	#else
		vec3 agiRoomAmbient = vAgiAmbient;
	#endif
	#ifdef ${DUCTS}
		agiRoomAmbient = mix( agiRoomAmbient, vec3( 1.0 ), agiInDuct );
	#endif
#endif`;
const ductCut = (room: string) => `
#ifdef ${DUCTS}
		if ( ${room} > 0.5 && fract( ${room} ) < 0.1 ) {
			directLight.color *= agiOpenAir;
			directLight.visible = directLight.visible && agiOpenAir > 0.5;
		}
#endif`;
/** The decay of a point light is free in this law: `RoomLights` writes there its share upwards (`LAMP_UP`). */
const LAMP_LAW = `
		{ // Its own block: Three.js repeats the loop's body, one lamp after the other.
		vec3 agiToLamp = pointLight.position - geometryPosition;
		float agiAway = length( agiToLamp );
		float agiSoft = max( 0.0, 1.0 - pow2( agiAway / pointLight.distance ) );
		directLight.direction = agiToLamp / max( agiAway, 0.0001 );
		directLight.color = pointLight.color * ( mix( pointLight.decay, 1.0, clamp( dot( agiToLamp, ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ) + 0.5, 0.0, 1.0 ) ) * agiSoft * agiSoft * agiAway / ( agiAway * agiAway + pow2( pointLight.distance ) * ${(LAMP_CORE ** 2).toFixed(6)} ) );
		directLight.visible = agiSoft > 0.0;
		}`;
function maskedLights() {
  const chunk = T.ShaderChunk.lights_fragment_begin;
  const point = 'getPointLightInfo( pointLight, geometryPosition, directLight );';
  const spot = 'getSpotLightInfo( spotLight, geometryPosition, directLight );';
  const sun = 'getDirectionalLightInfo( directionalLight, directLight );';
  const start = 'vec3 geometryNormal = normal;';
  if (![point, spot, sun, start].every(text => chunk.includes(text))) throw new Error('three: lights_fragment_begin changed, room mask not applied');
  const rooms = (code: string) => `\n#ifdef ${ROOMS}\n${code}\n#endif`;
  return chunk
    .replace(start, start + rooms(`float agiFragmentCell = agiCellAt( vAgiWorld + inverseTransformDirection( normal, viewMatrix ) * ${AHEAD.toFixed(2)} );\nfloat agiFragmentRoom = mod( agiFragmentCell, ${DUCT_CELL.toFixed(1)} );${DUCT_AIR}`))
    // A light of another room is cut: no shadow lookup (\`visible\`) and no lighting term for it.
    // A room's lamp: the soft law of light-shape.ts (`lampFalloff`), the one of the vertices.
    .replace(point, LAMP_LAW + rooms('\t\tdirectLight.color *= agiLit( agiPointRooms[ i ], agiFragmentRoom );\n\t\tdirectLight.visible = directLight.visible && agiLit( agiPointRooms[ i ], agiFragmentRoom ) > 0.5;' + ductCut('agiPointRooms[ i ]')))
    // The sun stops at the shell of a duct too, with or without its shadow map.
    .replace(sun, `${sun}\n#if defined( ${ROOMS} ) && defined( ${DUCTS} )\n\t\tdirectLight.color *= agiOpenAir;\n#endif`)
    .replace(spot, `${spot}
		if ( fract( agiSpotRooms[ i ] ) > 0.1 ) {
			vec3 agiTo = spotLight.position - geometryPosition;
			float agiNear = max( 0.0, 1.0 - dot( agiTo, agiTo ) * ${(1 / HALO.range ** 2).toFixed(4)} );
			directLight.color = max( directLight.color, spotLight.color * ( ${HALO.share} * agiNear * agiNear ) );
		}${rooms('\t\tdirectLight.color *= agiLit( agiSpotRooms[ i ], agiFragmentRoom );\n\t\tdirectLight.visible = directLight.visible && agiLit( agiSpotRooms[ i ], agiFragmentRoom ) > 0.5;' + ductCut('agiSpotRooms[ i ]'))}`)
    // A light that brings nothing here (out of its range, its cone or its room) skips the lighting
    // model (lot OP-8): the same image, the BRDF of each such light saved per pixel.
    .replaceAll('RE_Direct( directLight,', 'if ( directLight.color != vec3( 0.0 ) ) RE_Direct( directLight,')
    + `
#if defined( ${DARK} ) && defined( RE_IndirectDiffuse )
	irradiance *= agiRoomAmbient;
#endif
#if defined( ${DUCTS} ) && defined( RE_IndirectDiffuse )
	irradiance = irradiance * agiDuctAmbient + agiDuctGlow;
#endif
#if defined( RE_IndirectDiffuse )
	if ( agiLed.w > 0.5 ) {
		vec3 agiToLed = agiLed.xyz - geometryPosition;
		float agiNearLed = max( 0.0, 1.0 - dot( agiToLed, agiToLed ) * ${(1 / LEDS.range ** 2).toFixed(4)} );
		vec3 agiFromLed = normalize( agiToLed );
		// Ahead of the head: full; aside: a quarter; behind: none.
		float agiAhead = clamp( 0.25 - 0.75 * dot( agiFromLed, agiLedAim ), 0.0, 1.0 );
		irradiance += vec3( ${LEDS.light.map(value => value.toFixed(3)).join(', ')} ) * ( agiNearLed * agiNearLed * agiAhead * max( dot( geometryNormal, agiFromLed ), 0.0 ) );
	}
#endif
`;
}
let lightsChunk: string | undefined;

type LitMaterial = T.MeshStandardMaterial | T.MeshLambertMaterial | T.MeshPhongMaterial;
const isLit = (material: T.Material): material is LitMaterial =>
  Boolean((material as T.MeshStandardMaterial).isMeshStandardMaterial || (material as T.MeshLambertMaterial).isMeshLambertMaterial || (material as T.MeshPhongMaterial).isMeshPhongMaterial);

const LIGHTS = '#include <lights_fragment_begin>';
const LIGHTS_END = '#include <lights_fragment_end>';
/**
 * The reflections of the environment (profiles Normal and Qualité) take the ambience of the
 * room too (lot GR-5a, docs/61): they stand for the light around the room, and lit the metal of
 * a dark room as if a lamp were on. Added after the maps of the environment, which they follow.
 */
const DARK_REFLECTIONS = `
#if defined( ${DUCTS} ) && defined( RE_IndirectSpecular )
	// Its roof hides what the metal of its floor would mirror: a bright patch there read as a stain.
	radiance *= agiOpenAir;
#endif
#if defined( ${DUCTS} ) && defined( RE_IndirectDiffuse )
	iblIrradiance *= agiDuctAmbient;
#endif
#if defined( ${DARK} ) && defined( RE_IndirectSpecular )
	radiance *= agiRoomAmbient;
#endif
#if defined( ${DARK} ) && defined( RE_IndirectDiffuse )
	iblIrradiance *= agiRoomAmbient;
#endif
`;

/**
 * What each material was last patched for (`patchKey`). Every render asks again for every material
 * of the scene: a material already patched for the same plan is left at once, without a look at
 * its defines (lot OPTIM-IMAGE). Not in `userData`: a clone copies that, not its shader patch.
 */
const patchedFor = new WeakMap<T.Material, number>();
/** The arguments of `patchMaterial` as one number (each count under 1024: the shaders hold far fewer). */
const patchKey = (rooms: boolean, dark: number, exact: boolean, spilled: number, ducts: number, ductSpilled: number) =>
  (((dark * 1024 + spilled) * 1024 + ducts) * 1024 + ductSpilled) * 4 + (rooms ? 1 : 0) + (exact ? 2 : 0);

/** Sets or removes one define of a material; the material recompiles when it changes. */
function define(material: T.Material, defines: Record<string, unknown>, name: string, value: string | number | undefined) {
  if (defines[name] === value) return;
  if (value === undefined) delete defines[name];
  else defines[name] = value;
  material.needsUpdate = true;
}

/**
 * Adds the halo and the room test to a lit material (once; it recompiles once). `rooms`: the
 * material is drawn in a room with a plan; elsewhere the room test is left out of its program
 * (one varying, one texture fetch and a few tests less per fragment).
 * `dark`: the number of rectangles of dark rooms in the plan; with none, no vertex tests them.
 * `exact`: they are tested per fragment (a view whose decor is not cut into cells).
 */
export function patchMaterial(material: T.Material, rooms = true, dark = 0, exact = false, spilled = 0, ducts = 0, ductSpilled = 0) {
  const key = patchKey(rooms, dark, exact, spilled, ducts, ductSpilled);
  if (patchedFor.get(material) === key) return false;
  if (!isLit(material)) return false;
  patchedFor.set(material, key);
  const defines: Record<string, unknown> = (material.defines ??= {});
  const darkened = rooms && dark > 0;
  const ducted = rooms && ducts > 0;
  define(material, defines, ROOMS, rooms ? '' : undefined);
  define(material, defines, DARK, darkened ? dark : undefined);
  define(material, defines, EXACT, darkened && exact ? '' : undefined);
  define(material, defines, SPILLS, darkened && spilled > 0 ? spilled : undefined);
  define(material, defines, DUCTS, ducted ? ducts : undefined);
  define(material, defines, DUCT_SPILLS, ducted && ductSpilled > 0 ? ductSpilled : undefined);
  lightsChunk ??= maskedLights();
  const chunk = lightsChunk;
  return patchShader(material, 'agiRoomMask', LIGHTS, shader => {
    Object.assign(shader.uniforms, roomMaskUniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERTEX_DECLARATIONS}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n${VERTEX_WORLD}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAGMENT_DECLARATIONS}`)
      .replace(LIGHTS, chunk)
      .replace(LIGHTS_END, `${DARK_REFLECTIONS}${LIGHTS_END}`);
  });
}

/** Keeps the lights of a scene in their rooms (see the module comment). */
export class RoomLightMask {
  private readonly grid?: RoomGrid;
  /** Rectangles of the dark rooms of the plan (`darkRects`). */
  readonly dark = new Float32Array(0);
  /** Their ambience (`darkTints`). */
  readonly tints = new Float32Array(0);
  /** Their room (`darkRoomIds`). */
  readonly ids = new Float32Array(0);
  private readonly texture?: T.DataTexture;
  private readonly position = new T.Vector3();
  /** Materials patched so far (for the diagnostics). */
  patched = 0;

  /** `exact`: the decor of the view is not cut into cells (the editor); dark rooms are tested per fragment. */
  /** Openings that spill light (`spills`), and how open each one is drawn (`open`). */
  readonly spills: readonly Spill[] = [];
  private readonly spillData = new Float32Array(0);
  private readonly spillTints = new Float32Array(0);
  private readonly spillShapes = new Float32Array(0);
  /** Boxes of the ducts, dark or lit (`ductShells`), and their mouths on a lit room (`ductSpills`, lot GR-11). */
  readonly ducts: readonly DuctDarkBox[] = [];
  readonly ductSpills: readonly DuctSpill[] = [];
  private readonly ductData = new Float32Array(0);
  private readonly ductSpillData = new Float32Array(0);
  private readonly ductSpillTints = new Float32Array(0);
  /** The highest storey seen from each room (`viewTops`). */
  private views: readonly number[] = [];
  /** The storeys for the shaders (`agiStoreys`): levels of storeys 1 to 3, and the stride. */
  private readonly storeys = new T.Vector4(1e6, 1e6, 1e6, 0);

  /**
   * Where the drawing is cut above a robot standing at height `y` (lot GR-12, greg: the storey
   * above is hidden while the robot is under it): just under the floor of the next storey; none
   * on the top storey or in a plan of one storey. The robot counts as upstairs from `REACH`
   * under its floor (on the last steps of the stairs).
   */
  cutAbove(y: number, x?: number, z?: number) {
    const fold = this.grid?.fold ?? FLAT;
    // In a room open to the storeys above, or beside one, up to the top of that room (PIECES-23).
    const room = this.grid && x !== undefined && z !== undefined ? gridRoom(this.grid, x, z, y + 0.1) : 0;
    const level = fold.levels[Math.max(storeyAt(fold, y + STOREY_REACH), this.views[room - 1] ?? 0)];
    if (level === undefined) return undefined;
    // In a duct that climbs to the storey above, up to its top: seen from inside, its end was cut open (CONDUITS-25).
    const own = x !== undefined && z !== undefined ? this.ducts.find(box => within(box, x, y + 0.1, z, 0.1))?.duct : undefined;
    const top = own === undefined ? 0 : Math.max(...this.ducts.filter(box => box.duct === own).map(box => box.top + Math.abs(box.lean?.top ?? 0) * (box.axis === 'x' ? box.halfX : box.halfZ))) + 0.06;
    return Math.max(level + STOREY_SLACK - 0.005, top);
  }

  get storeyed() {
    return (this.grid?.fold.levels.length ?? 0) > 0;
  }

  constructor(plan: Viewed | undefined, dark?: readonly boolean[], private readonly exact = false, entities: readonly Piece[] = [], most = MAX_DUCT_BOXES) {
    if (!plan) return;
    plan = litShafts(plan as typeof plan & { lifts?: FloorPlan['lifts'] });
    this.ducts = ductShells(entities).slice(0, most);
    this.grid = roomGrid(plan, this.ducts);
    const fold = this.grid.fold;
    this.dark = new Float32Array(darkRects(plan, dark, fold));
    this.tints = new Float32Array(darkTints(plan, dark));
    this.ids = new Float32Array(darkRoomIds(plan, dark));
    if (this.ducts.length) {
      this.ductData = new Float32Array(this.ducts.flatMap(box => [box.x, box.z, box.halfX, box.halfZ, box.bottom, box.top, box.lean?.bottom ?? 0, box.lean?.top ?? 0, 0, 0, 0, box.axis === 'x' ? 0 : 1]));
      this.ductSpills = ductSpills(plan, entities, dark, fold);
      this.ductSpillData = new Float32Array(this.ductSpills.flatMap(item => [item.x, item.y, item.z, item.hatch ? 0 : 1]));
      this.ductSpillTints = new Float32Array(this.ductSpills.flatMap(item => [...item.tint]));
    }
    // Only between rooms whose ambience the mask changes.
    if (this.dark.length) {
      this.spills = [...spills({ ...plan, rooms: plan.rooms, doors: plan.doors ?? [] }, dark, fold), ...ductLightSpills(plan, entities, dark, fold)].slice(0, MAX_SPILLS);
      this.spillData = new Float32Array(this.spills.flatMap(item => [item.x, item.z, item.room, item.leaf ? 0 : 1]));
      this.spillTints = new Float32Array(this.spills.flatMap(item => [...item.tint, 1 / item.reach ** 2]));
      this.spillShapes = new Float32Array(this.spills.flatMap(item => [item.y, ...item.half]));
    }
    this.storeys.set(fold.levels[0] ?? 1e6, fold.levels[1] ?? 1e6, fold.levels[2] ?? 1e6, fold.stride);
    this.views = viewTops(plan);
    const texture = new T.DataTexture(this.grid.data, this.grid.columns, this.grid.rows, T.RedFormat, T.UnsignedByteType);
    texture.magFilter = T.NearestFilter;
    texture.minFilter = T.NearestFilter;
    texture.generateMipmaps = false;
    texture.needsUpdate = true;
    this.texture = texture;
  }

  /** How bright the ambience of a room is (its index + 1): 1 for that of the level, 0 black. */
  ambienceOf(room: number) {
    const at = this.ids.indexOf(room);
    return at < 0 ? 1 : luma(this.tints.slice(at * 3, at * 3 + 3) as unknown as number[]);
  }

  get active() {
    return Boolean(this.grid);
  }

  /**
   * How open the leaf of each spilling door is drawn (0 shut, 1 open; `undefined`: no such leaf,
   * shut). Openings without a leaf are always open. Returns whether anything changed.
   */
  openSpills(open: (leaf: string) => number | undefined) {
    let changed = false;
    const follow = (leaf: string | undefined, data: Float32Array, index: number) => {
      if (!leaf) return;
      const value = open(leaf) ?? 0;
      if (data[index * 4 + 3] === value) return;
      data[index * 4 + 3] = value;
      changed = true;
    };
    this.spills.forEach((item, index) => follow(item.leaf, this.spillData, index));
    // The mouths of the ducts follow their hatches (lot GR-11).
    this.ductSpills.forEach((item, index) => follow(item.hatch, this.ductSpillData, index));
    return changed;
  }

  /** The light of each duct's own strips now (r, g, b), nothing for a duct without any. Returns whether one changed. */
  glowDucts(glowOf: (duct: string) => readonly [number, number, number] | undefined) {
    let changed = false;
    this.ducts.forEach(({ duct }, index) => {
      const glow = glowOf(duct);
      for (let channel = 0; channel < 3; channel++) {
        const value = Math.fround(glow?.[channel] ?? 0);
        const at = index * 12 + 8 + channel;
        if (this.ductData[at] === value) continue;
        this.ductData[at] = value;
        changed = true;
      }
    });
    return changed;
  }

  /**
   * Before each render (after the matrices are updated): new lit materials get the room test,
   * and every point and spot light gets the room it stands in, in the renderer's order. `halo`
   * is the spot light that also lights faintly all around itself (the robot's head lamp).
   */
  /**
   * `led`: where the LED of R-01 is, in the world, and where the head looks (a unit vector), or
   * nothing (no robot drawn).
   */
  prepare(scene: T.Scene, camera: T.Camera, halo?: T.Light, led?: { readonly at: T.Vector3; readonly aim: T.Vector3 }, also?: (material: T.Material) => void) {
    const uniform = roomMaskUniforms.agiLed.value;
    if (led) {
      this.position.copy(led.at).applyMatrix4(camera.matrixWorldInverse);
      uniform.set(this.position.x, this.position.y, this.position.z, 1);
      roomMaskUniforms.agiLedAim.value.copy(led.aim).transformDirection(camera.matrixWorldInverse);
    } else uniform.w = 0;
    // Every room patches its materials (the halo lives in the same chunk); the room test is
    // compiled only where there is a plan.
    const rooms = Boolean(this.grid);
    const patch = (material: T.Material) => {
      if (patchMaterial(material, rooms, this.dark.length / 4, this.exact, this.spills.length, this.ducts.length, this.ductSpills.length)) this.patched++;
      also?.(material);
    };
    // One walk for the materials (hidden objects too) and the lights in the picture.
    const lights: T.Light[] = [];
    const walk = (object: T.Object3D, visible: boolean) => {
      visible &&= object.visible;
      const material = (object as T.Mesh).material;
      if (material) {
        if (Array.isArray(material)) material.forEach(patch);
        else patch(material);
      }
      if (visible && (object as T.Light).isLight && object.layers.test(camera.layers)) lights.push(object as T.Light);
      const { children } = object;
      for (let index = 0; index < children.length; index++) walk(children[index]!, visible);
    };
    walk(scene, true);
    if (this.grid) {
      roomMaskUniforms.agiRoomMap.value = this.texture!;
      roomMaskUniforms.agiRoomBox.value.set(this.grid.x, this.grid.z, this.grid.columns * this.grid.cell, this.grid.rows * this.grid.cell);
      roomMaskUniforms.agiStoreys.value.copy(this.storeys);
    }
    roomMaskUniforms.agiRoomOn.value = this.grid ? 1 : 0;
    roomMaskUniforms.agiDarkRooms.value = this.dark;
    roomMaskUniforms.agiDarkTints.value = this.tints;
    roomMaskUniforms.agiDarkIds.value = this.ids;
    roomMaskUniforms.agiDucts.value = this.ductData;
    roomMaskUniforms.agiDuctSpills.value = this.ductSpillData;
    roomMaskUniforms.agiDuctSpillTints.value = this.ductSpillTints;
    roomMaskUniforms.agiSpills.value = this.spillData;
    roomMaskUniforms.agiSpillTints.value = this.spillTints;
    roomMaskUniforms.agiSpillShapes.value = this.spillShapes;
    // The light arrays always match the lights of this render (their sizes are in the shaders).
    const points: number[] = [];
    const spots: number[] = [];
    for (const light of shadowsFirst(lights)) {
      if (!(light as T.PointLight).isPointLight && !(light as T.SpotLight).isSpotLight) continue;
      light.getWorldPosition(this.position);
      // The head lamp with its shadow map is kept by the walls themselves: it is not cut at the
      // limit of its room, and lights through a door the robot stands in (lot GR-5d, docs/61).
      const free = light === halo && light.castShadow;
      const room = this.grid && !free ? gridRoom(this.grid, this.position.x, this.position.z, this.position.y) : 0;
      ((light as T.PointLight).isPointLight ? points : spots).push(room + (light === halo ? HALO_MARK : 0));
    }
    if (roomMaskUniforms.agiPointRooms.value.length !== points.length) roomMaskUniforms.agiPointRooms.value = new Float32Array(points.length);
    if (roomMaskUniforms.agiSpotRooms.value.length !== spots.length) roomMaskUniforms.agiSpotRooms.value = new Float32Array(spots.length);
    roomMaskUniforms.agiPointRooms.value.set(points);
    roomMaskUniforms.agiSpotRooms.value.set(spots);
  }

  dispose() {
    this.texture?.dispose();
    if (roomMaskUniforms.agiRoomMap.value === this.texture) {
      roomMaskUniforms.agiRoomMap.value = null;
      roomMaskUniforms.agiRoomOn.value = 0;
    }
  }
}
