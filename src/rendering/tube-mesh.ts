import type { Barrier, Cable, Glow, Pipe, Tube, TubePoint } from '../content/route-schema';
import { pipeJunctions, type PipeJunction } from '../content/tube-junctions';
import type { LineMesh } from './floor-line-mesh';

/**
 * Cables and pipes (v56, docs/55, ADR 0131): tubes generated from the points of a route, without
 * Three.js (tested in Node). Everything is computed once when a room is built: no texture, no
 * per-frame work, one mesh for every tube of the level. What keeps them cheap (docs/55 § 4.1):
 *
 * - a part laid against a surface (both its points on the same face, running along it) only has
 *   its visible half, its edges down on the surface: a cable there is a ridge of two faces whose
 *   normals make it look round, a pipe half of its sides;
 * - few sides: 3 for a cable in the air, 6 for a pipe;
 * - rings only where the path turns: a straight part has two, a sagging cable as many as keep
 *   the curve within 3 mm, a bend of a pipe two segments;
 * - an end that goes into its surface has no cap.
 */

type V3 = [number, number, number];

/** Sides of a whole tube; a tube laid against a surface has half of them (at least two). */
export const TUBE_SIDES = { cable: 3, pipe: 6, conduit: 6 } as const;
/** Largest gap allowed between a sagging cable and its curve (m). */
export const SAG_TOLERANCE = 0.003;
/** Most segments of one sagging part of a cable. */
export const MAX_SAG_SEGMENTS = 6;
/** Radius of a bend of a pipe, in pipe radii (1.5 diameters, like a standard elbow). */
export const BEND_RADIUS = 3;
/** Segments of a bend of a pipe. */
export const BEND_SEGMENTS = 2;
/** Distance between two clamps of a pipe (m), their length (m) and their radius (in pipe radii). */
export const CLAMP = { spacing: 1, length: 0.025, radius: 1.18 } as const;

/** sRGB colours of cables and pipes (docs/55 § 3.1). `earth` is green with a yellow stripe. */
export const TUBE_HEX = {
  cable: { black: '#202224', grey: '#8a8f93', red: '#c23a2e', blue: '#2f64b8', yellow: '#e0b62a', earth: '#3f9a46' },
  pipe: { green: '#3d8f4e', red: '#b8352b', yellow: '#d9ae2c', blue: '#3b74b5', grey: '#80878c', orange: '#d4732a', metal: '#b4bbc0' },
  barrier: { grey: '#6f767b', black: '#26282a', white: '#d9dcd8', yellow: '#e0b62a', red: '#b23a30', metal: '#b4bbc0', wood: '#8a6440', green: '#2fa65a', blue: '#2f74d0' },
  glow: { white: '#f4f7ff', warm: '#ffd08a', blue: '#6fb4ff', green: '#6dff9e', red: '#ff5a4e', amber: '#ffae2e' },
} as const;
const EARTH_STRIPE = '#e3c22a';

const linear = (hex: string): V3 => {
  const channel = (offset: number) => {
    const value = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return [channel(1), channel(3), channel(5)];
};

const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const scale = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const length = (a: V3) => Math.hypot(a[0], a[1], a[2]);
const unit = (a: V3): V3 => {
  const size = length(a);
  return size > 1e-9 ? scale(a, 1 / size) : [0, 0, 0];
};

/** Outward normal of a face of a point (1 to 6: +x, −x, +y, −y, +z, −z). */
const FACES: readonly V3[] = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const faceOf = (point: TubePoint): V3 | undefined => (point.length === 4 ? FACES[point[3] - 1] : undefined);
const centre = (point: TubePoint): V3 => [point[0], point[1], point[2]];

/** A point of the generated path; the part from it to the next lies against `mount` if set. */
interface Node {
  readonly at: V3;
  /** Outward normal of the surface the part after this node lies against. */
  mount?: V3 | undefined;
}

/** A vertex of a tube's cross-section, in its frame: `u` away from the surface, `w` across. */
interface Corner { readonly u: number; readonly w: number; readonly nu: number; readonly nw: number; readonly stripe?: boolean; readonly gap?: boolean }
/** A cross-section: closed (a whole tube) or open (a half laid on a surface, edges on it). */
interface Profile { readonly corners: readonly Corner[]; readonly closed: boolean }

/** A whole tube of `sides` sides; its first corner carries the stripe of an earth cable. */
function wholeProfile(sides: number): Profile {
  const corners: Corner[] = [];
  for (let k = 0; k < sides; k++) {
    const angle = (2 * Math.PI * k) / sides;
    corners.push({ u: Math.cos(angle), w: Math.sin(angle), nu: Math.cos(angle), nw: Math.sin(angle), stripe: k === 0 });
  }
  return { corners, closed: true };
}

/**
 * The visible half of a tube laid on a surface: `faces` faces from one edge on the surface, over
 * the top, to the other. The edges sit on the surface (u = −1), so nothing shows under the tube;
 * their normals point sideways, which shades the half like a round tube seen from the front.
 */
function halfProfile(faces: number): Profile {
  const corners: Corner[] = [];
  for (let k = 0; k <= faces; k++) {
    const angle = -Math.PI / 2 + (Math.PI * k) / faces;
    const edge = k === 0 || k === faces;
    corners.push({ u: edge ? -1 : Math.cos(angle), w: Math.sin(angle), nu: edge ? 0 : Math.cos(angle), nw: Math.sin(angle), stripe: k === Math.floor(faces / 2) });
  }
  return { corners, closed: false };
}

/** Busbar trunk: a section twice as wide as thick, flat faces (`gap`: an edge, no face to the next corner). */
export const BUSBAR_WIDTH = 2;
const corner = (u: number, w: number, nu: number, nw: number, gap = false): Corner => ({ u, w, nu, nw, gap });
const W = BUSBAR_WIDTH;
const BOX: Profile = {
  closed: true,
  corners: [corner(1, -W, 1, 0), corner(1, W, 1, 0, true), corner(1, W, 0, 1), corner(-1, W, 0, 1, true), corner(-1, W, -1, 0), corner(-1, -W, -1, 0, true), corner(-1, -W, 0, -1), corner(1, -W, 0, -1, true)],
};
/** A busbar against a surface: its two sides and its front. */
const BOX_HALF: Profile = {
  closed: false,
  corners: [corner(-1, -W, 0, -1), corner(1, -W, 0, -1, true), corner(1, -W, 1, 0), corner(1, W, 1, 0, true), corner(1, W, 0, 1), corner(-1, W, 0, 1)],
};

/**
 * A profile with flat faces from a polygon of (u, w) points: each edge its own face, its normal
 * outward (whichever way the polygon turns). `closed`: the last point joins the first.
 */
function flatProfile(points: readonly (readonly [number, number])[], closed: boolean): Profile {
  let area = 0;
  for (let k = 0; k < points.length; k++) {
    const [u0, w0] = points[k]!;
    const [u1, w1] = points[(k + 1) % points.length]!;
    area += u0 * w1 - u1 * w0;
  }
  const sign = area >= 0 ? 1 : -1;
  const corners: Corner[] = [];
  const edges = closed ? points.length : points.length - 1;
  for (let k = 0; k < edges; k++) {
    const [u0, w0] = points[k]!;
    const [u1, w1] = points[(k + 1) % points.length]!;
    const length = Math.hypot(u1 - u0, w1 - w0) || 1;
    const nu = (sign * (w1 - w0)) / length;
    const nw = (-sign * (u1 - u0)) / length;
    corners.push(corner(u0, w0, nu, nw), corner(u1, w1, nu, nw, true));
  }
  return { corners, closed };
}

/**
 * Cable tray (lot TR-10): an open U, three radii each side of its centre, its bottom on the
 * surface (or under the cable in the air), thin sides 1.6 radii tall: the cables are seen in it.
 */
export const TRAY = { half: 3, side: 0.6, thick: 0.25 } as const;
const TRAY_SHAPE: readonly (readonly [number, number])[] = [
  [-1, -TRAY.half], [-1, TRAY.half], [TRAY.side, TRAY.half], [TRAY.side, TRAY.half - TRAY.thick],
  [-1 + TRAY.thick, TRAY.half - TRAY.thick], [-1 + TRAY.thick, -TRAY.half + TRAY.thick], [TRAY.side, -TRAY.half + TRAY.thick], [TRAY.side, -TRAY.half],
];
/** Floor cable protector (lot TR-10): a low ramp four radii each side, its top 1.5 radii wide. */
export const PROTECTOR = { half: 4, top: 1.5, height: 0.8 } as const;
const PROTECTOR_SHAPE: readonly (readonly [number, number])[] = [[-1, -PROTECTOR.half], [PROTECTOR.height, -PROTECTOR.top], [PROTECTOR.height, PROTECTOR.top], [-1, PROTECTOR.half]];

const PROFILES = {
  cable: { whole: wholeProfile(TUBE_SIDES.cable), half: halfProfile(2) },
  pipe: { whole: wholeProfile(TUBE_SIDES.pipe), half: halfProfile(TUBE_SIDES.pipe / 2) },
  clamp: { whole: wholeProfile(4), half: halfProfile(2) },
  conduit: { whole: wholeProfile(TUBE_SIDES.conduit), half: halfProfile(TUBE_SIDES.conduit / 2) },
  busbar: { whole: BOX, half: BOX_HALF },
  tray: { whole: flatProfile(TRAY_SHAPE, true), half: flatProfile(TRAY_SHAPE, true) },
  protector: { whole: flatProfile(PROTECTOR_SHAPE, true), half: flatProfile(PROTECTOR_SHAPE, false) },
};

/** Whether the part from `a` to `b` lies against one surface: same face, running along it. */
function mountOf(a: TubePoint, b: TubePoint): V3 | undefined {
  const face = faceOf(a);
  if (!face || a[3] !== b[3]) return undefined;
  const along = sub(centre(b), centre(a));
  return Math.abs(dot(along, face)) <= 0.1 * length(along) ? face : undefined;
}

/** The path of a cable: its points, and the dip of each part in the air sampled as a parabola. */
function cablePath(points: readonly TubePoint[], sag: number): Node[] {
  const nodes: Node[] = [];
  points.forEach((point, index) => {
    const next = points[index + 1];
    const mount = next && mountOf(point, next);
    nodes.push({ at: centre(point), mount });
    if (!next || mount || sag <= 0) return;
    const a = centre(point);
    const b = centre(next);
    const reach = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const dip = sag * reach;
    // A near-vertical part (or a very short one) hangs straight.
    if (reach < 0.05 || dip < SAG_TOLERANCE) return;
    // A parabola cut into k chords strays from it by about dip / k².
    const segments = Math.min(MAX_SAG_SEGMENTS, Math.ceil(Math.sqrt(dip / SAG_TOLERANCE)));
    for (let k = 1; k < segments; k++) {
      const t = k / segments;
      const at = add(a, scale(sub(b, a), t));
      at[1] -= 4 * dip * t * (1 - t);
      nodes.push({ at });
    }
  });
  return nodes;
}

/** The path of a pipe: straight parts, and a bend of `BEND_SEGMENTS` segments at each point. */
function pipePath(points: readonly TubePoint[], radius: number): Node[] {
  const nodes: Node[] = [];
  points.forEach((point, index) => {
    const previous = points[index - 1];
    const next = points[index + 1];
    const at = centre(point);
    const mount = next && mountOf(point, next);
    if (!previous || !next) {
      nodes.push({ at, mount });
      return;
    }
    const before = sub(at, centre(previous));
    const after = sub(centre(next), at);
    const back = unit(scale(before, -1));
    const ahead = unit(after);
    // The angle between the part back and the part ahead: π for a straight line.
    const opening = Math.acos(Math.max(-1, Math.min(1, dot(back, ahead))));
    if (Math.PI - opening < 0.02) {
      nodes.push({ at, mount });
      return;
    }
    // Where the bend leaves each part: shortened when the parts are too short for a full bend.
    const trim = Math.min(BEND_RADIUS * radius / Math.tan(opening / 2), 0.5 * length(before), 0.5 * length(after));
    const bendRadius = trim * Math.tan(opening / 2);
    const middle = unit(add(back, ahead));
    const pivot = add(at, scale(middle, bendRadius / Math.sin(opening / 2)));
    const start = add(at, scale(back, trim));
    const end = add(at, scale(ahead, trim));
    // The bend lies against a surface when both parts do, on the same face.
    // (Both parts lie on a surface only if the three points are on one face.)
    const bendMount = mountOf(previous, point) && mount;
    nodes.push({ at: start, mount: bendMount });
    for (let k = 1; k < BEND_SEGMENTS; k++) {
      // A point of the arc: from the pivot, between its directions to the start and to the end.
      const t = k / BEND_SEGMENTS;
      const from = unit(sub(start, pivot));
      const to = unit(sub(end, pivot));
      const angle = Math.acos(Math.max(-1, Math.min(1, dot(from, to))));
      const s = Math.sin(angle);
      const direction = s < 1e-6 ? from : add(scale(from, Math.sin((1 - t) * angle) / s), scale(to, Math.sin(t * angle) / s));
      nodes.push({ at: add(pivot, scale(direction, bendRadius)), mount: bendMount });
    }
    nodes.push({ at: end, mount });
  });
  // Points closer than a millimetre (a bend that ends where the next starts) are merged.
  return nodes.filter((node, index) => index === 0 || length(sub(node.at, nodes[index - 1]!.at)) > 1e-3);
}

/**
 * A ring of a tube: its centre, its frame and the stretch of a mitred joint. A half laid on a
 * surface turns in its plane: it stretches across only, and its edges stay on the surface.
 */
interface Ring { readonly at: V3; readonly u: V3; readonly w: V3; readonly stretch: number; readonly bend?: V3 | undefined }

/** Where a corner of a profile goes on a ring: stretched along the bend only (a true mitre). */
function place(ring: Ring, corner: Corner, radius: number): V3 {
  const offset = add(scale(ring.u, corner.u * radius), scale(ring.w, corner.w * radius));
  const extra = ring.bend && ring.stretch !== 1 ? scale(ring.bend, (ring.stretch - 1) * dot(offset, ring.bend)) : undefined;
  return add(ring.at, extra ? add(offset, extra) : offset);
}

class TubeBuilder {
  readonly positions: number[] = [];
  readonly normals: number[] = [];
  readonly colors: number[] = [];
  readonly indices: number[] = [];

  /** The vertices of one ring for a profile; returns the index of its first one. */
  private ring(ring: Ring, profile: Profile, radius: number, color: V3, stripe: V3) {
    const first = this.positions.length / 3;
    for (const corner of profile.corners) {
      const at = place(ring, corner, radius);
      const normal = unit(add(scale(ring.u, corner.nu), scale(ring.w, corner.nw)));
      const tint = corner.stripe ? stripe : color;
      this.positions.push(at[0], at[1], at[2]);
      this.normals.push(normal[0], normal[1], normal[2]);
      this.colors.push(tint[0], tint[1], tint[2]);
    }
    return first;
  }

  /** A flat polygon (convex, its points in order) facing `normal`. */
  polygon(points: readonly V3[], normal: V3, color: V3) {
    const first = this.positions.length / 3;
    for (const at of points) {
      this.positions.push(at[0], at[1], at[2]);
      this.normals.push(normal[0], normal[1], normal[2]);
      this.colors.push(color[0], color[1], color[2]);
    }
    // Wound counter-clockwise seen from the normal's side.
    const turn = dot(cross(sub(points[1]!, points[0]!), sub(points[2]!, points[0]!)), normal) >= 0;
    for (let k = 1; k < points.length - 1; k++) this.indices.push(first, turn ? first + k : first + k + 1, turn ? first + k + 1 : first + k);
  }

  /** The side of a tube between two rings. */
  segment(from: Ring, to: Ring, profile: Profile, radius: number, color: V3, stripe: V3) {
    const a = this.ring(from, profile, radius, color, stripe);
    const b = this.ring(to, profile, radius, color, stripe);
    const count = profile.corners.length;
    const faces = profile.closed ? count : count - 1;
    for (let k = 0; k < faces; k++) {
      if (profile.corners[k]!.gap) continue;
      const next = (k + 1) % count;
      // Wound counter-clockwise seen from outside (the front side three.js draws, PR 17).
      this.indices.push(a + k, b + next, b + k, a + k, a + next, b + next);
    }
  }

  /** A flat cap over a ring, facing `outward`. */
  cap(ring: Ring, profile: Profile, radius: number, outward: V3, color: V3) {
    const first = this.positions.length / 3;
    // A corner of a flat-faced profile appears twice (one per face): once in the cap.
    const corners = profile.corners.filter((item, index, all) => {
      const previous = all[index - 1];
      return !previous || previous.u !== item.u || previous.w !== item.w;
    });
    if (corners.length > 2 && corners[0]!.u === corners.at(-1)!.u && corners[0]!.w === corners.at(-1)!.w) corners.pop();
    for (const corner of corners) {
      const at = place(ring, corner, radius);
      this.positions.push(at[0], at[1], at[2]);
      this.normals.push(outward[0], outward[1], outward[2]);
      this.colors.push(color[0], color[1], color[2]);
    }
    const count = corners.length;
    // Fanned from the first corner, wound to face `outward`.
    const flip = dot(cross(ring.u, ring.w), outward) < 0;
    for (let k = 1; k < count - 1; k++) {
      if (flip) this.indices.push(first, first + k + 1, first + k);
      else this.indices.push(first, first + k, first + k + 1);
    }
  }

  get triangles() {
    return this.indices.length / 3;
  }

  mesh(): LineMesh {
    const count = this.positions.length / 3;
    return {
      positions: new Float32Array(this.positions),
      normals: new Float32Array(this.normals),
      colors: new Float32Array(this.colors),
      indices: count > 65535 ? new Uint32Array(this.indices) : new Uint16Array(this.indices),
      triangles: this.triangles,
    };
  }
}

/** Any direction square to `tangent`, near `hint` when it can be. */
function across(tangent: V3, hint: V3): V3 {
  const projected = sub(hint, scale(tangent, dot(hint, tangent)));
  if (length(projected) > 1e-4) return unit(projected);
  const other: V3 = Math.abs(tangent[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  return unit(sub(other, scale(tangent, dot(other, tangent))));
}

/** Adds one tube to the builder; `joined`: ends that go into another pipe (a tee, lot C4): no cap there. */
function addTube(builder: TubeBuilder, tube: Cable | Pipe, joined: ReadonlySet<0 | 1> = new Set(), tint?: V3) {
  const kind = tube.profile;
  const look = kind === 'cable' ? tube.look : 'pipe';
  // A conduit bends like a pipe; a busbar turns with mitred corners, like a straight cable.
  const nodes = look === 'bare' || look === 'busbar' || look === 'tray' || look === 'protector' ? cablePath(tube.points, look === 'bare' && kind === 'cable' ? tube.sag : 0) : pipePath(tube.points, tube.radius);
  if (nodes.length < 2) return;
  // An end that goes into the surface its point is on (whose centre is a radius off it) reaches it.
  for (const [end, inner, point] of [[0, 1, tube.points[0]!], [nodes.length - 1, nodes.length - 2, tube.points.at(-1)!]] as const) {
    const face = faceOf(point);
    const outward = unit(sub(nodes[end]!.at, nodes[inner]!.at));
    if (face && dot(outward, face) < -0.5) nodes[end] = { ...nodes[end]!, at: add(nodes[end]!.at, scale(outward, tube.radius)) };
  }
  const color = tint ?? linear(kind === 'cable' ? TUBE_HEX.cable[tube.color] : TUBE_HEX.pipe[tube.color]);
  const stripe = kind === 'cable' && tube.color === 'earth' ? linear(EARTH_STRIPE) : color;
  const profiles = look === 'bare' ? PROFILES.cable : PROFILES[look];
  const directions = nodes.slice(1).map((node, index) => unit(sub(node.at, nodes[index]!.at)));
  // The tangent at each node (mitred: halfway between the parts on each side) and its stretch.
  const tangents = nodes.map((_, index) => unit(add(directions[index - 1] ?? directions[index]!, directions[index] ?? directions[index - 1]!)));
  const stretch = nodes.map((_, index) => {
    const before = directions[index - 1];
    const after = directions[index];
    if (!before || !after) return 1;
    return Math.min(1.5, 1 / Math.max(0.2, dot(tangents[index]!, after)));
  });
  // A frame carried along the tube (no twist), replaced by the surface's normal where it lies on one.
  let carried = across(tangents[0]!, [0, 1, 0]);
  const frame = (index: number, mount: V3 | undefined): Ring => {
    const tangent = tangents[index]!;
    const u = mount ? across(tangent, mount) : across(tangent, carried);
    const before = directions[index - 1];
    const after = directions[index];
    // The plane of the turn: the mitre stretches the section in it only.
    const bend = before && after ? sub(after, before) : undefined;
    const square = bend && sub(bend, scale(tangent, dot(bend, tangent)));
    return { at: nodes[index]!.at, u, w: cross(tangent, u), stretch: stretch[index]!, bend: square && length(square) > 1e-6 ? unit(square) : undefined };
  };
  const rings: { start: Ring; end: Ring; profile: Profile }[] = [];
  for (let index = 0; index < nodes.length - 1; index++) {
    const mount = nodes[index]!.mount;
    const start = frame(index, mount);
    const end = frame(index + 1, mount);
    if (!mount) carried = end.u;
    const profile = mount ? profiles.half : profiles.whole;
    builder.segment(start, end, profile, tube.radius, color, stripe);
    rings.push({ start, end, profile });
  }
  // Ends: none where the tube goes into the surface its point is on, a flat cap elsewhere.
  const ends = [
    { ring: rings[0]!.start, profile: rings[0]!.profile, point: tube.points[0]!, outward: scale(directions[0]!, -1) },
    { ring: rings.at(-1)!.end, profile: rings.at(-1)!.profile, point: tube.points.at(-1)!, outward: directions.at(-1)! },
  ];
  for (const [index, end] of ends.entries()) {
    if (joined.has(index as 0 | 1)) continue;
    const face = faceOf(end.point);
    if (face && dot(end.outward, face) < -0.5) continue;
    builder.cap(end.ring, end.profile, tube.radius, end.outward, color);
  }
  if (kind === 'pipe' && tube.clamps) addClamps(builder, nodes, directions, tube.radius, color);
}

/** Clamps along the straight parts of a pipe laid on a surface, about one a metre. */
function addClamps(builder: TubeBuilder, nodes: readonly Node[], directions: readonly V3[], radius: number, color: V3) {
  const dark = scale(color, 0.55);
  nodes.slice(0, -1).forEach((node, index) => {
    const mount = node.mount;
    if (!mount) return;
    const from = node.at;
    const span = length(sub(nodes[index + 1]!.at, from));
    const count = Math.floor(span / CLAMP.spacing);
    const direction = directions[index]!;
    const u = across(direction, mount);
    const w = cross(direction, u);
    for (let k = 0; k < count; k++) {
      const middle = add(from, scale(direction, (k + 0.5) * (span / count)));
      const half = scale(direction, CLAMP.length / 2);
      const ring = (at: V3): Ring => ({ at, u, w, stretch: 1 });
      builder.segment(ring(sub(middle, half)), ring(add(middle, half)), PROFILES.clamp.half, radius * CLAMP.radius, dark, dark);
    }
  });
}

/** Size of a tee (lot C4): the sleeve around the host, in host radii, and its length past the branch. */
export const TEE = { radius: 1.18, margin: 0.6 } as const;

/** A tee where a pipe joins another: a sleeve around the host, wider than it, closed at both ends. */
function addTee(builder: TubeBuilder, junction: PipeJunction, host: Pipe, branch: Pipe) {
  const color = scale(linear(TUBE_HEX.pipe[host.color]), 0.7);
  const along = junction.along;
  const half = scale(along, branch.radius + host.radius * TEE.margin);
  const u = across(along, [0, 1, 0]);
  const w = cross(along, u);
  const ring = (at: V3): Ring => ({ at, u, w, stretch: 1 });
  const from = ring(sub(junction.at, half));
  const to = ring(add(junction.at, half));
  const radius = host.radius * TEE.radius;
  builder.segment(from, to, PROFILES.pipe.whole, radius, color, color);
  builder.cap(from, PROFILES.pipe.whole, radius, scale(along, -1), color);
  builder.cap(to, PROFILES.pipe.whole, radius, along, color);
}

/**
 * Barriers (v71, docs/60 § 6, lot TR-2): built from the same pieces as the tubes, in the same
 * mesh. Posts are spaced at most `BARRIER.post` apart; a rope's posts stand on a base; a handrail
 * stands `BARRIER.gap` off its wall on brackets.
 */
export const BARRIER = { post: 1, bracket: 1.2, gap: 0.05, base: 0.03, sag: 0.12, mid: 0.5 } as const;

/** A rail through centres in the air: a round tube with a rounded bend at each point (`busbar`: square). */
const run = (points: readonly V3[], radius: number, look: 'conduit' | 'busbar' = 'conduit'): Cable =>
  ({ id: 'barrier', profile: 'cable', color: 'black', radius, sag: 0, look, points: points.map(point => [...point] as [number, number, number]) });
/** Tint of a glass railing's panes, whatever the barrier's colour (no transparency: one opaque mesh). */
const GLASS = linear('#9cc6d2');
/** Bars of a railing with bars (lot TR-8): at most this far apart (m). */
const BAR_SPACING = 0.15;

/**
 * Points every at most `spacing` along a path, its own points included (where posts stand), with
 * the part each is on (the first point: part 0).
 */
function spaced(points: readonly V3[], spacing: number): { at: V3; part: number }[] {
  const out = [{ at: points[0]!, part: 0 }];
  for (let index = 1; index < points.length; index++) {
    const a = points[index - 1]!;
    const b = points[index]!;
    const count = Math.max(1, Math.ceil(length(sub(b, a)) / spacing - 1e-6));
    for (let k = 1; k <= count; k++) out.push({ at: add(a, scale(sub(b, a), k / count)), part: index - 1 });
  }
  return out;
}

/** An upright post from `base`, `height` tall, closed on top. */
function addPost(builder: TubeBuilder, base: V3, height: number, radius: number, color: V3) {
  const top: V3 = [base[0], base[1] + height, base[2]];
  const ring = (at: V3): Ring => ({ at, u: [1, 0, 0], w: [0, 0, -1], stretch: 1 });
  builder.segment(ring(base), ring(top), PROFILES.pipe.whole, radius, color, color);
  builder.cap(ring(top), PROFILES.pipe.whole, radius, [0, 1, 0], color);
}

/** Painted bands (lot TR-7b): lift off their surface, dashes, hazard stripes and arrows (m). */
export const PAINT = { lift: 0.003, dash: 0.3, gap: 0.2, stripe: 0.15, arrow: 1, arrowLength: 0.6 } as const;
/**
 * A band painted on a wall or a ceiling (lot TR-7b): flat quads a few millimetres off the surface
 * its points are on, `2 × radius` wide; dashed, in hazard stripes, or as arrows pointing on.
 */
function addPaint(builder: TubeBuilder, barrier: Barrier, color: V3) {
  const black = linear(TUBE_HEX.barrier.black);
  const base = barrier.points.map(centre);
  const half = barrier.radius;
  for (let index = 1; index < base.length; index++) {
    const normal = faceOf(barrier.points[index - 1]!) ?? faceOf(barrier.points[index]!) ?? [0, 1, 0];
    const a = add(base[index - 1]!, scale(normal, PAINT.lift));
    const b = add(base[index]!, scale(normal, PAINT.lift));
    const length = Math.hypot(...sub(b, a));
    if (length < 1e-6) continue;
    const along = scale(sub(b, a), 1 / length);
    const side = unit(cross(normal, along));
    const at = (s: number, o: number): V3 => add(add(a, scale(along, s)), scale(side, o));
    const piece = (s0: number, s1: number, tint: V3) => builder.polygon([at(s0, -half), at(s1, -half), at(s1, half), at(s0, half)], normal, tint);
    if (barrier.style === 'arrows') {
      const count = Math.max(1, Math.floor(length / PAINT.arrow));
      const step = length / count;
      const head = Math.min(PAINT.arrowLength, step * 0.8);
      for (let k = 0; k < count; k++) {
        const s0 = k * step + (step - head) / 2;
        // A shaft then a wider head, pointing from the first point to the last.
        piece(s0, s0 + head * 0.55, color);
        builder.polygon([at(s0 + head * 0.55, -half * 2.2), at(s0 + head, 0), at(s0 + head * 0.55, half * 2.2)], normal, color);
      }
    } else if (barrier.style === 'dashes' || barrier.style === 'hazard') {
      const on = barrier.style === 'dashes' ? PAINT.dash : PAINT.stripe;
      const off = barrier.style === 'dashes' ? PAINT.gap : PAINT.stripe;
      for (let s = 0, k = 0; s < length; s += k % 2 ? off : on, k++) {
        const e = Math.min(length, s + (k % 2 ? off : on));
        if (k % 2 === 0) piece(s, e, color);
        else if (barrier.style === 'hazard') piece(s, e, black);
      }
    } else piece(0, length, color);
  }
}

/** Sprinkler heads (lot TR-9): a short metal drop under the pipe and its deflector disc. */
export const HEAD = { drop: 0.07, radius: 0.008, deflector: 0.025, thick: 0.006 } as const;
function addHeads(builder: TubeBuilder, heads: readonly V3[], pipeRadius: number) {
  const metal = linear(TUBE_HEX.pipe.metal);
  for (const head of heads) {
    const bottom: V3 = [head[0], head[1] - pipeRadius - HEAD.drop, head[2]];
    addPost(builder, bottom, HEAD.drop, HEAD.radius, metal);
    const ring = (at: V3): Ring => ({ at, u: [1, 0, 0], w: [0, 0, -1], stretch: 1 });
    const disc: V3 = [bottom[0], bottom[1] - HEAD.thick, bottom[2]];
    builder.segment(ring(disc), ring(bottom), PROFILES.pipe.whole, HEAD.deflector, metal, metal);
    builder.cap(ring(disc), PROFILES.pipe.whole, HEAD.deflector, [0, -1, 0], metal);
  }
}

/** A flat band standing on its points, `height` tall and `2 × radius` thick (a plinth). */
function addBand(builder: TubeBuilder, points: readonly V3[], height: number, radius: number, color: V3) {
  const top = height / radius;
  const profile: Profile = {
    closed: true,
    corners: [corner(0, -1, 0, -1), corner(top, -1, 0, -1, true), corner(top, -1, 1, 0), corner(top, 1, 1, 0, true), corner(top, 1, 0, 1), corner(0, 1, 0, 1, true), corner(0, 1, -1, 0), corner(0, -1, -1, 0, true)],
  };
  for (let index = 1; index < points.length; index++) {
    const a = points[index - 1]!;
    const b = points[index]!;
    const along = unit(sub(b, a));
    const u = across(along, [0, 1, 0]);
    const w = cross(along, u);
    // Each part runs a thickness past its ends: the corners close without a gap.
    const from: Ring = { at: sub(a, scale(along, radius)), u, w, stretch: 1 };
    const to: Ring = { at: add(b, scale(along, radius)), u, w, stretch: 1 };
    builder.segment(from, to, profile, radius, color, color);
    builder.cap(from, profile, radius, scale(along, -1), color);
    builder.cap(to, profile, radius, along, color);
  }
}

function addBarrier(builder: TubeBuilder, barrier: Barrier) {
  const color = linear(TUBE_HEX.barrier[barrier.color]);
  const { radius, height } = barrier;
  const base = barrier.points.map(centre);
  const up = (points: readonly V3[], lift: number) => points.map(point => add(point, [0, lift, 0]));
  switch (barrier.kind) {
    case 'paint':
      addPaint(builder, barrier, color);
      return;
    case 'low-wall':
      addBand(builder, base, height, radius, color);
      return;
    case 'plinth': {
      // Against a wall (a point on a side face), the band stands a thickness off it, not in it.
      const off = barrier.points.map((point, index) => {
        const face = faceOf(point);
        return face && Math.abs(face[1]) < 0.5 ? add(base[index]!, scale(face, radius)) : base[index]!;
      });
      addBand(builder, off, height, radius, color);
      return;
    }
    case 'railing': {
      for (const post of spaced(base, BARRIER.post)) addPost(builder, post.at, height, radius, color);
      addTube(builder, run(up(base, height), radius * 1.2), new Set(), color);
      const style = barrier.style;
      if (style === 'tube') return;
      if (style === 'bars') {
        // Thin square bars between a low rail and the top one.
        addTube(builder, run(up(base, height * 0.08), radius * 0.6), new Set(), color);
        for (const bar of spaced(base, BAR_SPACING)) {
          const foot = add(bar.at, [0, height * 0.08, 0]);
          const ring = (at: V3): Ring => ({ at, u: [1, 0, 0], w: [0, 0, -1], stretch: 1 });
          builder.segment(ring(foot), ring(add(foot, [0, height * 0.92, 0])), PROFILES.clamp.whole, radius * 0.4, color, color);
        }
        return;
      }
      if (style === 'panel' || style === 'glass') {
        // A thin panel between the rails: perforated sheet of the barrier's colour, or a tinted pane.
        addBand(builder, up(base, height * 0.12), height * 0.8, radius * 0.25, style === 'glass' ? GLASS : color);
        return;
      }
      if (style === 'frame') {
        // Laminated glass in a frame: a low rail, a pane, an upright at each post.
        addTube(builder, run(up(base, height * 0.1), radius * 0.9, 'busbar'), new Set(), color);
        addBand(builder, up(base, height * 0.1), height * 0.85, radius * 0.35, GLASS);
        return;
      }
      if (style === 'mesh') {
        // Wire mesh: a low rail, a thin sheet and a criss-cross of wires over it (few triangles).
        addTube(builder, run(up(base, height * 0.08), radius * 0.6), new Set(), color);
        addBand(builder, up(base, height * 0.08), height * 0.84, radius * 0.1, scale(color, 0.55));
        for (const share of [0.3, 0.55, 0.8]) addTube(builder, run(up(base, height * share), radius * 0.25), new Set(), color);
        return;
      }
      if (style === 'planks') {
        // Wooden boards: three flat planks between the posts, wood whatever the colour.
        const wood = linear(TUBE_HEX.barrier.wood);
        for (const share of [0.18, 0.48, 0.78]) addBand(builder, up(base, height * share), height * 0.16, radius * 0.6, wood);
        return;
      }
      if (style === 'cables') {
        for (const share of [0.25, 0.5, 0.75]) addTube(builder, run(up(base, height * share), radius * 0.3), new Set(), color);
        return;
      }
      addTube(builder, run(up(base, height * BARRIER.mid), radius * 0.8), new Set(), color);
      return;
    }
    case 'bumper': {
      // Industrial anti-shock rail (lot TR-8, greg): a thick flat band centred on its points (≈30 cm),
      // a thickness off its wall; on the floor it stands on its points.
      const faces = barrier.points.map(faceOf);
      const wall = faces.every(face => face && Math.abs(face[1]) < 0.5) ? faces as V3[] : undefined;
      const points = wall ? base.map((point, index) => add(add(point, scale(wall[index]!, radius * 2)), [0, -height / 2, 0])) : base;
      addBand(builder, points, height, radius * 2, color);
      return;
    }
    case 'cord': {
      // Chromed posts on a round base; the rope, of the barrier's colour, hangs from post to post.
      const metal = linear(TUBE_HEX.barrier.metal);
      for (const post of base) {
        addPost(builder, post, BARRIER.base, radius * 4, metal);
        addPost(builder, post, height, radius * 1.5, metal);
      }
      if (barrier.style === 'belt') {
        // A retractable belt: a flat strap from post to post, taut.
        addBand(builder, up(base, height - radius * 4), radius * 3, radius * 0.2, color);
        return;
      }
      for (const lift of barrier.style === 'double' ? [height - radius * 2, height * 0.6] : [height - radius * 2]) {
        const rope: Cable = { id: 'barrier', profile: 'cable', color: 'black', radius: radius * 0.8, sag: BARRIER.sag, look: 'bare', points: up(base, lift).map(point => [...point] as [number, number, number]) };
        // A chain: metal, square-sided and thicker (no links: its few faces catch the light like one).
        if (barrier.style === 'chain') addTube(builder, { ...rope, radius: radius }, new Set(), metal);
        else addTube(builder, rope, new Set(), color);
      }
      return;
    }
    case 'handrail': {
      // On a wall: the rail stands off it on brackets; elsewhere (on the floor), on posts.
      const faces = barrier.points.map(faceOf);
      const wall = faces.every(face => face && Math.abs(face[1]) < 0.5) ? faces as V3[] : undefined;
      const look = barrier.style === 'square' ? 'busbar' : 'conduit';
      // Double: a second rail 25 cm under the first (a lower one for the small).
      const rails = barrier.style === 'double' ? [0, -0.25] : [0];
      if (!wall) {
        for (const post of spaced(base, BARRIER.post)) addPost(builder, post.at, height, radius * 0.8, color);
        for (const drop of rails) addTube(builder, run(up(base, height + drop), radius, look), new Set(), color);
        return;
      }
      const off = BARRIER.gap + radius;
      const rail = base.map((point, index) => add(point, scale(wall[index]!, off)));
      for (const drop of rails) addTube(builder, run(up(rail, drop), radius, look), new Set(), color);
      // A bracket at each point and between, square to the wall of its part.
      for (const { at: point, part } of spaced(base, BARRIER.bracket)) {
        const normal = wall[part]!;
        const u = across(normal, [0, 1, 0]);
        const w = cross(normal, u);
        const ring = (at: V3): Ring => ({ at, u, w, stretch: 1 });
        builder.segment(ring(point), ring(add(point, scale(normal, off))), PROFILES.clamp.whole, radius * 0.5, color, color);
      }
      return;
    }
  }
}

/** Height of a night light or of a LED strip off its surface, in radii. */
export const GLOW = { dot: 0.6, strip: 0.35 } as const;

/**
 * A glowing line (v71, docs/60 § 7, lot TR-3): night lights every `spacing` metres, or a flat strip
 * on the surface. Off any surface: along `up`. Since lot LUMIERE-2 (greg's note 31) a night light is
 * no longer a little cylinder (16 triangles) but one quad turned to the camera (`glowDots`, drawn by
 * `glow-dots.ts`, 2 triangles); only the strips are built here.
 */
function addGlow(builder: TubeBuilder, glow: Glow) {
  if (glow.kind === 'dots') return;
  const color = linear(TUBE_HEX.glow[glow.color]);
  const base = glow.points.map(centre);
  const normalOf = (index: number): V3 => faceOf(glow.points[index]!) ?? [0, 1, 0];
  const { radius } = glow;
  const thick = GLOW.strip;
  const flat: Profile = {
    closed: false,
    corners: [corner(0, -1, 0, -1), corner(thick, -1, 0, -1, true), corner(thick, -1, 1, 0), corner(thick, 1, 1, 0, true), corner(thick, 1, 0, 1), corner(0, 1, 0, 1)],
  };
  for (let index = 1; index < base.length; index++) {
    const a = base[index - 1]!;
    const b = base[index]!;
    const along = unit(sub(b, a));
    const u = across(along, normalOf(index - 1));
    const w = cross(along, u);
    builder.segment({ at: a, u, w, stretch: 1 }, { at: b, u, w, stretch: 1 }, flat, radius, color, color);
  }
}

/** One night light of a glowing line: its centre (off its surface), its radius (m) and its colour (linear). */
export interface GlowDot {
  readonly at: readonly [number, number, number];
  readonly radius: number;
  readonly color: readonly [number, number, number];
}

/** The night lights of the glowing lines (`kind: 'dots'`), one point each, every `spacing` metres. */
export function glowDots(tubes: readonly Tube[]): GlowDot[] {
  const dots: GlowDot[] = [];
  for (const glow of tubes) {
    if (glow.profile !== 'glow' || glow.kind !== 'dots') continue;
    const color = linear(TUBE_HEX.glow[glow.color]);
    const base = glow.points.map(centre);
    for (const { at, part } of spaced(base, glow.spacing)) {
      const normal = faceOf(glow.points[part]!) ?? [0, 1, 0];
      // Where the top of the old cylinder was: the light stands off its wall as before.
      dots.push({ at: add(at, scale(normal, glow.radius * GLOW.dot)), radius: glow.radius, color });
    }
  }
  return dots;
}

/** Every glowing line of a level as one mesh (an unlit material: one draw call for them all). */
export function glowMesh(tubes: readonly Tube[]): LineMesh {
  const builder = new TubeBuilder();
  for (const tube of tubes) if (tube.profile === 'glow') addGlow(builder, tube);
  return builder.mesh();
}

/** Every cable, pipe and barrier of a level as one mesh: positions, normals, colours (linear), indices. */
export function tubesMesh(tubes: readonly Tube[]): LineMesh {
  const builder = new TubeBuilder();
  const junctions = pipeJunctions(tubes);
  const byId = new Map(tubes.map(tube => [tube.id, tube]));
  for (const tube of tubes) {
    if (tube.profile === 'barrier') addBarrier(builder, tube);
    else if (tube.profile !== 'glow') {
      addTube(builder, tube, new Set(junctions.filter(item => item.branch === tube.id).map(item => item.end)));
      if (tube.profile === 'pipe' && tube.heads) addHeads(builder, tube.heads, tube.radius);
    }
  }
  for (const junction of junctions) addTee(builder, junction, byId.get(junction.host) as Pipe, byId.get(junction.branch) as Pipe);
  return builder.mesh();
}

/** Triangles of one tube, for the tests and the Resource Monitor. */
export const tubeTriangles = (tube: Tube) => (tube.profile === 'glow' ? glowMesh([tube]).triangles + glowDots([tube]).length * 2 : tubesMesh([tube]).triangles);
