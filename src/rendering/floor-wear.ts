import type { FloorLine } from '../content/route-schema';

/**
 * Wear painted along a floor line's path (docs/149, ADR 0221): a passage worn by people, or the two
 * tracks of a robot. This file has what needs neither Three.js nor the ground (tested in Node): the
 * path with its corners rounded (nobody walks a right angle), the strip in the path's frame, and the
 * picture. The ground itself (ramps, hatches) is `floor-line-mesh.ts`, as for any floor line.
 *
 * The picture only holds a darkness (alpha): black over the lit floor. It never glows in a dark room,
 * needs no light of its own and takes the colour of whatever floor is under it.
 */

type P2 = readonly [number, number];

/** The strip is wider than the wear it shows: its soft edge fades in this margin. */
export const WEAR_MARGIN = 1.3;
/** One repeat of the picture along the path (m). */
const REPEAT = { steps: 3.2, tracks: 1.6 } as const;
/** Darkness of a wear whose strength is not written in the room. */
export const WEAR_STRENGTH = 0.7;
/** Distance between two knots of the strip (m): its darkness and its edge drift from one to the next. */
const KNOT = 0.6;
/** Both ends fade over this length (m), a third of a short path at most. */
const FADE = 0.5;
/** R-01's tracks (public/robot/r01-beta.glb): 34 cm over both, each 8 cm wide. */
export const TRACK_SPAN = 0.34;
const TRACK_SHARE = 0.08 / TRACK_SPAN;

/** How far from its corners a wear turns when the room does not say. */
export const wearBend = (route: Pick<FloorLine, 'bend' | 'width'>) => route.bend ?? Math.max(0.3, route.width);

/** The path with each corner replaced by a curve that starts `reach` before it, as far as its two sides allow. */
export function roundedPath(points: readonly P2[], reach: number): P2[] {
  if (reach < 0.01) return [...points];
  const path: P2[] = [points[0]!];
  for (let i = 1; i + 1 < points.length; i++) {
    const [a, b, c] = [points[i - 1]!, points[i]!, points[i + 1]!];
    const before = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const after = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const turn = ((b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1])) / (before * after);
    // Less than about 8° is a straight line.
    if (!(turn < 0.99)) {
      path.push(b);
      continue;
    }
    const cut = Math.min(reach, before * 0.49, after * 0.49);
    const from: P2 = [b[0] + (a[0] - b[0]) * cut / before, b[1] + (a[1] - b[1]) * cut / before];
    const to: P2 = [b[0] + (c[0] - b[0]) * cut / after, b[1] + (c[1] - b[1]) * cut / after];
    const steps = 6;
    for (let k = 0; k <= steps; k++) {
      const t = k / steps;
      const u = 1 - t;
      path.push([u * u * from[0] + 2 * u * t * b[0] + t * t * to[0], u * u * from[1] + 2 * u * t * b[1] + t * t * to[1]]);
    }
  }
  path.push(points.at(-1)!);
  return path;
}

/** A repeatable number in [0, 1) for a whole `n`. */
const chance = (seed: number, n: number) => {
  let h = Math.imul(seed ^ Math.imul(n + 1, 0x9e3779b1), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const seedOf = (id: string) => [...id].reduce((sum, letter) => Math.imul(sum, 31) + letter.charCodeAt(0) | 0, 7);

/** The strip of a wear in the path's frame: quads, and what each of their points shows. */
export interface WearStrip {
  readonly quads: readonly (readonly P2[])[];
  /** Place in the picture and darkness at a point (s along the path, o across it). */
  at(s: number, o: number): { readonly u: number; readonly v: number; readonly alpha: number };
}

/** Nearest point of a path, and its distance. */
export function nearestOn(path: readonly P2[], [x, z]: P2): { readonly point: P2; readonly distance: number } {
  let best = { point: path[0]!, distance: Infinity };
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1]!, path[i]!];
    const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
    const point: P2 = [a[0] + dx * t, a[1] + dz * t];
    const distance = Math.hypot(x - point[0], z - point[1]);
    if (distance < best.distance) best = { point, distance };
  }
  return best;
}

/** Where a point drawn near other wears joins one: on its end, else on its middle line. */
export function joinWear(point: P2, others: readonly FloorLine[]): { readonly point: P2; readonly id: string } | undefined {
  let best: { point: P2; id: string; distance: number } | undefined;
  for (const other of others) {
    const path = roundedPath(other.points, wearBend(other));
    for (const end of [path[0]!, path.at(-1)!]) {
      const distance = Math.hypot(end[0] - point[0], end[1] - point[1]);
      if (distance <= 0.2 && (!best || distance < best.distance)) best = { point: end, id: other.id, distance };
    }
  }
  if (best) return best;
  for (const other of others) {
    const near = nearestOn(roundedPath(other.points, wearBend(other)), point);
    if (near.distance <= Math.max(0.12, other.width / 2) && (!best || near.distance < best.distance)) best = { ...near, id: other.id };
  }
  return best;
}

/** A wear ready to be cut on the ground: its path, and how each end meets another wear. */
export interface WornPath { readonly route: FloorLine; readonly path: readonly P2[]; readonly joined: readonly [number, number] }

/**
 * The paths of the wears, those whose end lies on another one (or on their own start) carried a
 * little past its middle: that end does not fade before the junction, it melts into the other.
 */
export function wornPaths(routes: readonly FloorLine[]): WornPath[] {
  const paths = routes.map(route => roundedPath(route.points, wearBend(route)));
  return routes.map((route, index) => {
    const path = paths[index]!;
    const loop = path.length > 3 && Math.hypot(path[0]![0] - path.at(-1)![0], path[0]![1] - path.at(-1)![1]) < 0.05;
    const reach = (end: P2) => routes.reduce((most, other, i) => (i !== index && nearestOn(paths[i]!, end).distance <= other.width / 2 ? Math.max(most, (other.style === 'tracks' ? 0.5 : 0.3) * other.width) : most), loop ? 0.3 * route.width : 0);
    const beyond = (end: P2, from: P2, by: number): P2 => {
      const length = Math.hypot(end[0] - from[0], end[1] - from[1]) || 1;
      return [end[0] + (end[0] - from[0]) / length * by, end[1] + (end[1] - from[1]) / length * by];
    };
    const joined = [reach(path[0]!), reach(path.at(-1)!)] as const;
    const longer = [...path];
    if (joined[0]) longer[0] = beyond(path[0]!, path[1]!, joined[0]);
    if (joined[1]) longer[longer.length - 1] = beyond(path.at(-1)!, path.at(-2)!, joined[1]);
    return { route, path: longer, joined };
  });
}

export function wearStrip(route: FloorLine, length: number, joined: readonly [number, number] = [0, 0]): WearStrip {
  const tracks = route.style === 'tracks';
  const seed = seedOf(route.id);
  const half = route.width * WEAR_MARGIN / 2;
  const strength = route.strength ?? WEAR_STRENGTH;
  // A joined end stays dark up to the middle of the other wear, then melts into it.
  const [head, tail] = joined.map(past => Math.min(past ? Math.max(0.12, past * 0.9) : FADE, length / 3)) as [number, number];
  const count = Math.max(1, Math.round((length - head - tail) / KNOT));
  const knots = [0, ...Array.from({ length: count + 1 }, (_, i) => head + (length - head - tail) * i / count), length];
  const last = knots.length - 1;
  const dark = knots.map((_, i) => (i === 0 || i === last ? 0 : strength * (0.72 + 0.28 * chance(seed, i))));
  // People do not walk on a ruler; a robot does.
  const drift = knots.map((_, i) => (tracks ? 0 : (chance(seed, i + 1000) - 0.5) * 0.16 * route.width));
  const start = chance(seed, 5000);
  const read = (values: readonly number[], s: number) => {
    let i = 0;
    while (i < last - 1 && knots[i + 1]! < s) i++;
    const t = Math.max(0, Math.min(1, (s - knots[i]!) / (knots[i + 1]! - knots[i]!)));
    return values[i]! + (values[i + 1]! - values[i]!) * t;
  };
  return {
    quads: knots.slice(1).map((to, i) => {
      const from = knots[i]!;
      return [[from, drift[i]! - half], [to, drift[i + 1]! - half], [to, drift[i + 1]! + half], [from, drift[i]! + half]];
    }),
    at(s, o) {
      const across = Math.max(0, Math.min(1, (o - read(drift, s) + half) / (2 * half)));
      return { u: start + s / REPEAT[tracks ? 'tracks' : 'steps'], v: (across + (tracks ? 1 : 0)) / 2, alpha: read(dark, s) };
    },
  };
}

export const WEAR_PICTURE = { width: 512, height: 256 } as const;

/** Smooth noise in [0, 1], `cells` repeats of its grid over a width of 1 (it wraps along x). */
function noise(seed: number, x: number, y: number, cells: number) {
  const gx = x * cells;
  const gy = y * cells;
  const x0 = Math.floor(gx);
  const y0 = Math.floor(gy);
  const ease = (t: number) => t * t * (3 - 2 * t);
  const fx = ease(gx - x0);
  const fy = ease(gy - y0);
  const value = (i: number, j: number) => chance(seed, ((i % cells + cells) % cells) + (j + 64) * 1024);
  const low = value(x0, y0) + (value(x0 + 1, y0) - value(x0, y0)) * fx;
  const high = value(x0, y0 + 1) + (value(x0 + 1, y0 + 1) - value(x0, y0 + 1)) * fx;
  return low + (high - low) * fy;
}
const smooth = (from: number, to: number, value: number) => {
  const t = Math.max(0, Math.min(1, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/**
 * The picture shared by every wear of a level, as darkness (0 to 1), rows from v = 0: first the
 * passage of people, then the robot's two tracks. It repeats along x.
 */
export function wearPicture(): Float32Array {
  const { width, height } = WEAR_PICTURE;
  const row = height / 2;
  const picture = new Float32Array(width * height);
  for (let y = 0; y < row; y++) for (let x = 0; x < width; x++) {
    const px = x / width;
    // Distance to the middle: 1 at the edge of the wear, more in the margin.
    const side = ((y + 0.5) / row - 0.5) * 2 * WEAR_MARGIN;
    const away = Math.abs(side);
    const patch = noise(11, px, side * 0.1, 7);
    const small = noise(12, px, side * 0.12, 28);
    // Nothing left at the border of the strip, however ragged the wear is.
    const rim = 1 - smooth(1.12, 1.27, away);
    const grain = noise(13, px, side * 0.25, 128);

    // People: a grey smear, darker in the middle, whose edge comes and goes.
    const edge = 0.72 + 0.34 * noise(14, px, side > 0 ? 0.3 : 0.9, 11) - 0.12 * small;
    const smear = (1 - smooth(edge - 0.5, edge + 0.16, away)) * (0.42 + 0.34 * patch + 0.24 * small) * (0.82 + 0.36 * grain);
    picture[y * width + x] = 0.55 * smear * rim;

    // Tracks: a print of bars in each, a smudge round it, a faint veil of dirt between the two.
    const track = Math.abs(away - (1 - TRACK_SHARE)) / TRACK_SHARE;
    const ragged = track + 0.35 * (small - 0.5);
    const print = 1 - smooth(0.72, 1.12, ragged);
    const bars = 0.62 + 0.38 * smooth(-0.25, 0.35, Math.cos(px * 40 * 2 * Math.PI));
    const smudge = (1 - smooth(0.5, 2.6, track)) * (0.06 + 0.42 * patch * (0.6 + 0.8 * small));
    const worn = smooth(0.12, 0.55, 0.6 * patch + 0.4 * small);
    const veil = away < 1 ? 0.1 * patch : 0;
    picture[(y + row) * width + x] = rim * Math.min(0.85, Math.max(veil, smudge) + print * bars * (0.2 + 0.42 * worn) * (0.8 + 0.4 * grain));
  }
  // Heel marks: short dark arcs along the way, inside the passage.
  for (let mark = 0; mark < 34; mark++) {
    const x0 = chance(21, mark) * width;
    const y0 = (0.5 + (chance(22, mark) - 0.5) * 0.56) * row;
    const span = 8 + 18 * chance(23, mark);
    const slant = (chance(24, mark) - 0.5) * 0.7;
    const bend = (chance(25, mark) - 0.5) * 9;
    const force = 0.1 + 0.2 * chance(26, mark);
    for (let step = 0; step <= span * 2; step++) {
      const t = step / (span * 2);
      const x = Math.round(x0 + t * span) % width;
      const y = Math.round(y0 + slant * t * span + bend * t * (1 - t));
      for (const [dy, share] of [[0, 1], [1, 0.5]] as const) {
        const at = (y + dy) * width + x;
        if (y + dy >= 0 && y + dy < row) picture[at] = Math.min(0.8, picture[at]! + force * share * Math.sin(Math.PI * t) * 0.6);
      }
    }
  }
  return picture;
}
