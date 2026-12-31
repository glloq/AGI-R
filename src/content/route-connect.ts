import type { ConnectRule } from './route-presets';
import type { TubePoint } from './route-schema';

/**
 * « Relier deux objets » (docs/55 § 5.6): the route between two objects of the room, laid by the
 * rule of its preset, without a click on the way. Pure: boxes in, points out; the Studio checks
 * the result like a drawn route (schema, too close points) and records it in one step of undo.
 *
 * Every route leaves the first object from the side that faces the second, on the axis (x or z)
 * where they are furthest apart, and reaches the second on its side facing back. In between it
 * goes at right angles: along that axis to half way, across, then on (a « Z »).
 */

type V3 = readonly [number, number, number];
type P2 = readonly [number, number];

/** An object as the rule sees it: its box, centred, along the room's axes. */
export interface ConnectBox {
  readonly position: V3;
  readonly size: V3;
}

/** What the rule asks of the room: the ground under a point, the ceiling over it. */
export interface ConnectRoom {
  /** Height of the ground at (x, z). */
  ground(x: number, z: number): number;
  /** Height of the underside of what is over (x, y, z), if anything. */
  ceiling(x: number, y: number, z: number): number | undefined;
  /** The walls of the room (their boxes), for the rule « le long des murs ». */
  walls?: readonly ConnectBox[];
  /**
   * A path on the ground round the furniture from `from` to `to`, `width` wide: its points after
   * `from`, ending at `to`; undefined when there is no passage (the route then goes in a « Z »).
   */
  avoid?(from: P2, to: P2, width: number, band?: readonly [number, number]): readonly P2[] | undefined;
  /**
   * The solid things of the room besides the two objects (their boxes along the axes): a route at a
   * height that would go through one of them goes round it, through `avoid` with the band of
   * heights it takes (only what is in that band is in the way).
   */
  boxes?: readonly ConnectBox[];
}

interface Standing extends ConnectBox { readonly id: string; readonly parent?: string; readonly structure?: string }

/**
 * The piece of furniture an object stands on, for a route along the ground or at a height
 * (CONTROLE-2): a click on the keyboard of a desk laid the « floor » cable at the height of the
 * desk top. A floor, a platform or a wall is not furniture: the object itself is linked there.
 */
export function standingOn<T extends Standing>(entity: T, entities: readonly T[]): T {
  let found = entity;
  for (let step = 0; step < 8 && found.parent; step++) {
    const under = entities.find(item => item.id === found.parent);
    if (!under || under.structure || low(found, 1) < high(under, 1) - 0.05) break;
    if (Math.min(under.size[0], under.size[2]) >= 2 && under.size[1] <= 0.5) break;
    found = under;
  }
  return found;
}

/** Closer than this, two points are one (the routes' own limit is 2 cm). */
const SAME = 0.025;
/** Over the higher top, a rigid tube from top to top without a ceiling goes this high (m). */
const OVER = 0.3;

const low = (box: ConnectBox, axis: number) => box.position[axis]! - box.size[axis]! / 2;
const high = (box: ConnectBox, axis: number) => box.position[axis]! + box.size[axis]! / 2;
const clamp = (value: number, min: number, max: number) => (min > max ? (min + max) / 2 : Math.min(max, Math.max(min, value)));
const round = (value: number) => Math.round(value * 1e4) / 1e4;

/** The axis (0: x, 2: z) along which `b` is furthest from `a`, the side of `a` it is on, and the other axis. */
function axesOf(a: ConnectBox, b: ConnectBox) {
  const dx = b.position[0] - a.position[0];
  const dz = b.position[2] - a.position[2];
  const along = Math.abs(dx) >= Math.abs(dz) ? 0 : 2;
  const sign = Math.sign(along === 0 ? dx : dz) || 1;
  return { along, across: along === 0 ? 2 : 0, sign };
}

/** Face number of a box's side along `axis` towards `sign` (1 +x, 2 −x, 5 +z, 6 −z). */
const sideFace = (axis: number, sign: number) => (axis === 0 ? (sign > 0 ? 1 : 2) : (sign > 0 ? 5 : 6));

/** Drops points on their neighbour and the middle of three on one line. */
function tidy(points: TubePoint[]): TubePoint[] {
  const kept: TubePoint[] = [];
  for (const point of points) {
    const last = kept.at(-1);
    if (last && Math.hypot(point[0] - last[0], point[1] - last[1], point[2] - last[2]) < SAME) {
      // The one with a face wins: it is laid on something.
      if (point.length > last.length) kept[kept.length - 1] = point;
      continue;
    }
    kept.push(point);
  }
  return kept.filter((point, index) => {
    const before = kept[index - 1];
    const after = kept[index + 1];
    if (!before || !after) return true;
    const u = [point[0] - before[0], point[1] - before[1], point[2] - before[2]];
    const v = [after[0] - point[0], after[1] - point[1], after[2] - point[2]];
    const cross = Math.hypot(u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!);
    // Same line and same face: the middle point says nothing.
    return cross > 1e-6 * Math.hypot(...u) * Math.hypot(...v) || point[3] !== before[3] || point[3] !== after[3];
  });
}

const at = (x: number, y: number, z: number, face?: number): TubePoint =>
  (face === undefined ? [round(x), round(y), round(z)] : [round(x), round(y), round(z), face]);

/**
 * The corners from `from` to `to` in a « Z » along `along`: to half way at the height of `from`,
 * across, then up or down to the height of `to` (face: all of them). `to` itself is not in it.
 */
function zPath(from: V3, to: V3, along: number, face: number | undefined): TubePoint[] {
  const middle = (from[along]! + to[along]!) / 2;
  const set = (point: V3, axis: number, value: number): V3 => point.map((item, index) => (index === axis ? value : item)) as unknown as V3;
  const first = set(from, along, middle);
  const second = set(to, along, middle);
  return [first, set(second, 1, from[1]), second].map(point => at(point[0], point[1], point[2], face));
}

/**
 * The points of a tube of `radius` from `a` to `b` by `rule`, or why there is none. `rigid`: a
 * pipe, a conduit or a busbar trunk (right angles everywhere); else a supple cable.
 */
export function connectTube(a: ConnectBox, b: ConnectBox, radius: number, rule: ConnectRule, rigid: boolean, room: ConnectRoom): TubePoint[] | string {
  const { along, across, sign } = axesOf(a, b);
  const gap = sign > 0 ? low(b, along) - high(a, along) : low(a, along) - high(b, along);
  if (rule.kind === 'top' || rule.kind === 'ceiling') {
    const start: V3 = [a.position[0], high(a, 1) + radius, a.position[2]];
    const end: V3 = [b.position[0], high(b, 1) + radius, b.position[2]];
    if (rule.kind === 'top' && !rigid) return tidy([at(...start, 3), at(...end, 3)]);
    const roof = rule.kind === 'ceiling'
      ? Math.min(room.ceiling(start[0], start[1], start[2]) ?? Number.POSITIVE_INFINITY, room.ceiling(end[0], end[1], end[2]) ?? Number.POSITIVE_INFINITY)
      : Number.POSITIVE_INFINITY;
    const ceiling = Number.isFinite(roof);
    if (rule.kind === 'ceiling' && !ceiling) return 'Pas de plafond au-dessus de ces objets : choisissez un modèle au sol ou en hauteur.';
    const y = ceiling ? roof - radius : Math.max(start[1], end[1]) + OVER;
    if (y < Math.max(start[1], end[1]) + 2 * radius) return 'Le plafond est trop bas au-dessus de ces objets pour y passer.';
    const face = ceiling ? 4 : undefined;
    const up: V3 = [start[0], y, start[2]];
    const down: V3 = [end[0], y, end[2]];
    return tidy([at(...start, 3), at(...up, face), ...zPath(up, down, along, face), at(...down, face), at(...end, 3)]);
  }
  if (rule.kind === 'walls') return alongWalls(a, b, radius, rule.height, room);
  if (gap < 2 * radius + SAME) return 'Ces deux objets se touchent ou se chevauchent de ce côté : écartez-les, ou tracez point par point.';
  // Leaving `a` from its side facing `b`, a radius off it; across, in front of `b` if they overlap.
  const startAlong = (sign > 0 ? high(a, along) : low(a, along)) + sign * radius;
  const endAlong = (sign > 0 ? low(b, along) : high(b, along)) - sign * radius;
  const startAcross = clamp(b.position[across]!, low(a, across) + radius, high(a, across) - radius);
  const endAcross = clamp(startAcross, low(b, across) + radius, high(b, across) - radius);
  const place = (alongValue: number, acrossValue: number, y: number): V3 => (along === 0 ? [alongValue, y, acrossValue] : [acrossValue, y, alongValue]);
  if (rule.kind === 'floor') {
    const startPoint = place(startAlong, startAcross, 0);
    const endPoint = place(endAlong, endAcross, 0);
    const ground = Math.max(room.ground(startPoint[0], startPoint[2]), low(a, 1));
    const y = ground + radius;
    // Round the furniture when the room says how; else, and when there is no passage, a « Z ».
    const around = room.avoid?.([startPoint[0], startPoint[2]], [endPoint[0], endPoint[2]], 2 * radius);
    const middle = around ? around.slice(0, -1).map(([x, z]) => at(x, y, z, 3)) : zPath([startPoint[0], y, startPoint[2]], [endPoint[0], y, endPoint[2]], along, 3);
    return tidy([at(startPoint[0], y, startPoint[2], 3), ...middle, at(endPoint[0], y, endPoint[2], 3)]);
  }
  // At a height: on the side of `a`, within its height; the same on `b` if it can.
  const groundA = room.ground(a.position[0], a.position[2]);
  const groundB = room.ground(b.position[0], b.position[2]);
  // Never under the ground: a flat object (a plate) is reached a radius over the floor.
  const startY = Math.max(groundA + radius, clamp(groundA + rule.height, low(a, 1) + radius, high(a, 1) - radius));
  const endY = Math.max(groundB + radius, clamp(startY, low(b, 1) + radius, high(b, 1) - radius));
  const start = place(startAlong, startAcross, startY);
  const end = place(endAlong, endAcross, endY);
  const faceA = sideFace(along, sign);
  const faceB = sideFace(along, -sign);
  const z = [at(...start, faceA), ...zPath(start, end, along, undefined), at(...end, faceB)];
  // Something on the way at that height: round it, leaving and reaching by whichever sides give
  // the shortest clear way; nothing clear: said (a pipe through a cupboard is no route).
  if (room.boxes && blocked(z, room.boxes, radius)) {
    if (!room.avoid) return tidy(z);
    return around(a, b, radius, startY, endY, room) ?? 'Quelque chose barre le passage à cette hauteur, de tous côtés : choisissez un modèle au plafond, ou tracez point par point.';
  }
  return tidy(z);
}

/** Off a side, the router starts this far out (m, besides the radius): past its clearance. */
const OUT = 0.1;
/** A corner costs this much length (m) when choosing between ways round. */
const TURN = 0.5;

/** The four sides of a box: axis (0: x, 2: z) and sign. */
const SIDES = [[0, 1], [0, -1], [2, 1], [2, -1]] as const;

/**
 * The way round at a height from `a` to `b`: for each side of `a` and of `b`, a point on it, one
 * out in front, and the router's path between the two out points at the height of the route; the
 * shortest that goes through nothing (the two objects included), or undefined.
 */
function around(a: ConnectBox, b: ConnectBox, radius: number, startY: number, endY: number, room: ConnectRoom): TubePoint[] | undefined {
  const band: [number, number] = [Math.min(startY, endY) - radius, Math.max(startY, endY) + radius];
  const solid = [...room.boxes!, a, b];
  const onSide = (box: ConnectBox, axis: number, sign: number, towards: ConnectBox, y: number, out: number): V3 => {
    const across = axis === 0 ? 2 : 0;
    const value = (sign > 0 ? high(box, axis) : low(box, axis)) + sign * out;
    const side = clamp(towards.position[across]!, low(box, across) + radius, high(box, across) - radius);
    return axis === 0 ? [value, y, side] : [side, y, value];
  };
  let best: { points: TubePoint[]; cost: number } | undefined;
  for (const [axisA, signA] of SIDES) {
    for (const [axisB, signB] of SIDES) {
      const start = onSide(a, axisA, signA, b, startY, radius);
      const leave = onSide(a, axisA, signA, b, startY, radius + OUT);
      const end = onSide(b, axisB, signB, a, endY, radius);
      const reach = onSide(b, axisB, signB, a, startY, radius + OUT);
      const path = room.avoid!([leave[0], leave[2]], [reach[0], reach[2]], 2 * radius, band);
      if (!path) continue;
      const points = tidy([
        at(...start, sideFace(axisA, signA)), at(...leave), ...path.map(([x, z]) => at(x, startY, z)),
        ...(Math.abs(endY - startY) >= SAME ? [at(reach[0], endY, reach[2])] : []), at(...end, sideFace(axisB, signB)),
      ]);
      // The first and last legs leave and reach the objects' sides: only the rest must be clear.
      if (blocked(points.slice(1, -1), solid, radius)) continue;
      let cost = 0;
      for (let i = 1; i < points.length; i++) cost += Math.hypot(points[i]![0] - points[i - 1]![0], points[i]![1] - points[i - 1]![1], points[i]![2] - points[i - 1]![2]);
      cost += TURN * (points.length - 2);
      if (!best || cost < best.cost) best = { points, cost };
    }
  }
  return best?.points;
}

/** Whether a path along the axes goes through one of `boxes` (grown by `radius`, a millimetre spared). */
export function blocked(points: readonly TubePoint[], boxes: readonly ConnectBox[], radius: number) {
  const grow = radius - 0.001;
  for (let i = 1; i < points.length; i++) {
    const from = points[i - 1]!;
    const to = points[i]!;
    for (const box of boxes) {
      let inside = true;
      for (let axis = 0; axis < 3 && inside; axis++) {
        const min = Math.min(from[axis]!, to[axis]!);
        const max = Math.max(from[axis]!, to[axis]!);
        inside = max > low(box, axis) - grow && min < high(box, axis) + grow;
      }
      if (inside) return true;
    }
  }
  return false;
}

/**
 * The two anchors of a floor marking from `a` to `b`: on the ground in front of the side of each
 * that faces the other, `margin` off it. The floor-line tool lays the line between them (going
 * round furniture if the preset says so).
 */
export function connectMarking(a: ConnectBox, b: ConnectBox, margin: number): readonly [P2, P2] | string {
  const { along, across, sign } = axesOf(a, b);
  const gap = sign > 0 ? low(b, along) - high(a, along) : low(a, along) - high(b, along);
  if (gap < 2 * margin + SAME) return 'Ces deux objets se touchent de ce côté : écartez-les, ou tracez point par point.';
  const startAlong = (sign > 0 ? high(a, along) : low(a, along)) + sign * margin;
  const endAlong = (sign > 0 ? low(b, along) : high(b, along)) - sign * margin;
  const startAcross = clamp(b.position[across]!, low(a, across), high(a, across));
  const endAcross = clamp(startAcross, low(b, across), high(b, across));
  const point = (alongValue: number, acrossValue: number): P2 => (along === 0 ? [round(alongValue), round(acrossValue)] : [round(acrossValue), round(alongValue)]);
  return [point(startAlong, startAcross), point(endAlong, endAcross)];
}

/** The face of a wall an object looks at: its axis (0: x, 2: z), the face's coordinate, its outward sign. */
interface WallFace { readonly axis: number; readonly at: number; readonly sign: number; readonly wall: ConnectBox; readonly distance: number }

/** The nearest wall face in front of `box` (the wall runs along the box's side), if any. */
function nearestWall(box: ConnectBox, walls: readonly ConnectBox[]): WallFace | undefined {
  let best: WallFace | undefined;
  for (const wall of walls) {
    // A wall is thin along the axis of its faces' normal.
    const axis = wall.size[0] <= wall.size[2] ? 0 : 2;
    const along = axis === 0 ? 2 : 0;
    // The box must be beside the wall, not past its end.
    if (box.position[along]! < low(wall, along) || box.position[along]! > high(wall, along)) continue;
    const sign = box.position[axis]! >= wall.position[axis]! ? 1 : -1;
    const at = sign > 0 ? high(wall, axis) : low(wall, axis);
    const distance = sign > 0 ? low(box, axis) - at : at - high(box, axis);
    if (distance < -SAME) continue;
    if (!best || distance < best.distance) best = { axis, at, sign, wall, distance };
  }
  return best;
}

/**
 * « Le long des murs »: from `a` to its nearest wall at `height`, along it, round the corner to the
 * nearest wall of `b` if they meet, and from the wall to `b`. Each leg is along one axis; the
 * points against a wall or a side carry its face.
 */
function alongWalls(a: ConnectBox, b: ConnectBox, radius: number, height: number, room: ConnectRoom): TubePoint[] | string {
  const walls = room.walls ?? [];
  const wallA = nearestWall(a, walls);
  const wallB = nearestWall(b, walls);
  if (!wallA || !wallB) return 'Pas de mur le long de ces objets : choisissez un modèle en hauteur ou au sol.';
  const groundA = room.ground(a.position[0], a.position[2]);
  const groundB = room.ground(b.position[0], b.position[2]);
  const startY = Math.max(groundA + radius, clamp(groundA + height, low(a, 1) + radius, high(a, 1) - radius));
  const endY = Math.max(groundB + radius, clamp(startY, low(b, 1) + radius, high(b, 1) - radius));
  /** A point at `y` a radius off a wall face, at `across` along the wall. */
  const onWall = (face: WallFace, across: number, y: number): TubePoint => {
    const offAxis = face.at + face.sign * radius;
    return face.axis === 0 ? at(offAxis, y, across, sideFace(0, face.sign)) : at(across, y, offAxis, sideFace(2, face.sign));
  };
  /** The point on the side of `box` facing its wall, a radius off it, at `y`. */
  const onSide = (box: ConnectBox, face: WallFace, y: number): TubePoint => {
    const side = (face.sign > 0 ? low(box, face.axis) : high(box, face.axis)) - face.sign * radius;
    const across = box.position[face.axis === 0 ? 2 : 0]!;
    return face.axis === 0 ? at(side, y, across, sideFace(0, -face.sign)) : at(across, y, side, sideFace(2, -face.sign));
  };
  const runA = wallA.axis === 0 ? 2 : 0;
  const runB = wallB.axis === 0 ? 2 : 0;
  const sameFace = wallA.axis === wallB.axis && Math.abs(wallA.at - wallB.at) < SAME && wallA.sign === wallB.sign;
  // The faces the run follows: one, two at right angles (one corner), or two facing each other and
  // the wall between them (two corners, on the side with the shortest run).
  let faces: WallFace[];
  if (sameFace) faces = [wallA];
  else if (wallA.axis !== wallB.axis) faces = [wallA, wallB];
  else {
    const between = joiningWall(a, b, wallA, wallB, walls, radius);
    if (!between) return 'Ces objets sont le long de deux murs qui se font face, sans mur entre eux : choisissez un modèle en hauteur ou au plafond.';
    faces = [wallA, between, wallB];
  }
  /** Along `face`, where its corner with `next` is (a radius off the next face). */
  const cornerOn = (next: WallFace) => next.at + next.sign * radius;
  const towards = faces.length === 1 ? b.position[runA]! : cornerOn(faces[1]!);
  const from = faces.length === 1 ? a.position[runB]! : cornerOn(faces.at(-2)!);
  /** An object against its wall (no room for the tube behind it): the run starts or ends on its side along the wall. */
  const against = (face: WallFace) => face.distance < 2 * radius + SAME;
  /** The point on the side of `box` that faces `direction` along the run, against the wall. */
  const sideAlong = (box: ConnectBox, face: WallFace, run: number, direction: number, y: number): TubePoint => {
    const along = (direction > 0 ? high(box, run) : low(box, run)) + direction * radius;
    const point = onWall(face, along, y);
    return [point[0], point[1], point[2], sideFace(run, direction)];
  };
  const points: TubePoint[] = [];
  if (against(wallA)) points.push(sideAlong(a, wallA, runA, Math.sign(towards - a.position[runA]!) || 1, startY));
  else points.push(onSide(a, wallA, startY), onWall(wallA, a.position[runA]!, startY));
  // Each corner, a radius off both faces.
  for (let k = 1; k < faces.length; k++) points.push(onWall(faces[k - 1]!, cornerOn(faces[k]!), startY));
  const arriving = Math.sign(b.position[runB]! - from) || 1;
  if (against(wallB)) {
    if (Math.abs(endY - startY) >= SAME) points.push(sideAlong(b, wallB, runB, -arriving, startY));
    points.push(sideAlong(b, wallB, runB, -arriving, endY));
  } else {
    points.push(onWall(wallB, b.position[runB]!, startY));
    if (Math.abs(endY - startY) >= SAME) points.push(onWall(wallB, b.position[runB]!, endY));
    points.push(onSide(b, wallB, endY));
  }
  return tidy(points);
}

/**
 * The wall that joins two facing wall faces (`faceA` of `a`, `faceB` of `b`): it runs across them,
 * reaches both, and its face looks at the objects. The one nearest the two objects wins.
 */
function joiningWall(a: ConnectBox, b: ConnectBox, faceA: WallFace, faceB: WallFace, walls: readonly ConnectBox[], radius: number): WallFace | undefined {
  const across = faceA.axis;
  const run = across === 0 ? 2 : 0;
  const near = Math.min(faceA.at, faceB.at);
  const far = Math.max(faceA.at, faceB.at);
  let best: { face: WallFace; cost: number } | undefined;
  for (const wall of walls) {
    // Thin along the run of the two faces, and long enough to reach both.
    if (wall.size[run]! > wall.size[across]!) continue;
    if (low(wall, across) > near + SAME || high(wall, across) < far - SAME) continue;
    const sign = (a.position[run]! + b.position[run]!) / 2 >= wall.position[run]! ? 1 : -1;
    const at = sign > 0 ? high(wall, run) : low(wall, run);
    // Both objects on its room side.
    if (sign * (a.position[run]! - at) < radius || sign * (b.position[run]! - at) < radius) continue;
    const cost = Math.abs(a.position[run]! - at) + Math.abs(b.position[run]! - at);
    if (!best || cost < best.cost) best = { face: { axis: run, at, sign, wall, distance: Math.abs(a.position[run]! - at) }, cost };
  }
  return best?.face;
}
