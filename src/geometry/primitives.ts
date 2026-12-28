import { makeMesh, type EditableMesh } from './mesh';
import { buildPlatform } from './platform';
import { buildStairRail } from './stair-rail';
import { buildShelving } from './shelving';
import { buildWorktable } from './worktable';
import { buildCabinet } from './cabinet';
import { buildConsole } from './console';
import { buildCounter } from './counter';
import { buildCurtain, buildPlinth } from './stage';

/**
 * Parametric low-poly primitives (docs/53 § 7.1). Two generators cover almost every shape:
 * `lathe` (a profile turned around Y: cylinders, cones, spheres, tubes, tori, pulleys, knobs) and
 * `extrudeOutline` (a 2D outline pushed along Z: boxes, industrial profiles, gears, ramps, custom
 * polygons). Faces are wound counter-clockwise from outside, quads where the shape allows, caps as
 * one n-gon: the editor keeps a readable topology, the compiler triangulates.
 *
 * Every primitive is centred on the origin; `axis` turns its main axis (Y for lathes, Z for
 * extrusions) onto X, Y or Z.
 */
export type Axis = 'x' | 'y' | 'z';
type P2 = readonly [number, number];

/** Rotates positions so that `from` becomes `to` (right-handed, determinate). */
function reorient(positions: number[], from: Axis, to: Axis) {
  if (from === to) return positions;
  const out = positions.slice();
  for (let i = 0; i < out.length; i += 3) {
    const [x, y, z] = [positions[i]!, positions[i + 1]!, positions[i + 2]!];
    let p: [number, number, number];
    const key = `${from}${to}`;
    // Quarter turns: y→z is a +90° turn about X, y→x a −90° turn about Z, z→x a +90° turn about Y.
    if (key === 'yz') p = [x, -z, y];
    else if (key === 'zy') p = [x, z, -y];
    else if (key === 'yx') p = [y, -x, z];
    else if (key === 'xy') p = [-y, x, z];
    else if (key === 'zx') p = [z, y, -x];
    else p = [-z, y, x];
    out[i] = p[0]; out[i + 1] = p[1]; out[i + 2] = p[2];
  }
  return out;
}

/**
 * Turns a profile ([radius, y] points, bottom to top on the outer side) around Y with `segments`
 * sides. A point of radius 0 is a pole (one vertex); open ends of radius > 0 get a cap. `closed`
 * joins the last point to the first (tubes, tori): no cap then.
 */
export function lathe(profile: readonly P2[], segments: number, options: { closed?: boolean; caps?: boolean; angle?: number; color?: number } = {}): EditableMesh {
  const n = Math.max(3, Math.round(segments));
  const offset = options.angle ?? 0;
  const positions: number[] = [];
  const ring: number[][] = [];
  for (const [radius, y] of profile) {
    if (radius <= 1e-9) {
      ring.push(new Array<number>(n).fill(positions.length / 3));
      positions.push(0, y, 0);
      continue;
    }
    const row: number[] = [];
    for (let k = 0; k < n; k++) {
      const theta = offset + (2 * Math.PI * k) / n;
      row.push(positions.length / 3);
      positions.push(radius * Math.cos(theta), y, radius * Math.sin(theta));
    }
    ring.push(row);
  }
  const polygons: number[][] = [];
  const rows = options.closed ? profile.length : profile.length - 1;
  for (let j = 0; j < rows; j++) {
    const a = ring[j]!;
    const b = ring[(j + 1) % profile.length]!;
    for (let k = 0; k < n; k++) {
      const quad = [a[k]!, b[k]!, b[(k + 1) % n]!, a[(k + 1) % n]!];
      const unique = quad.filter((value, index) => quad.indexOf(value) === index);
      if (unique.length >= 3) polygons.push(unique);
    }
  }
  if (!options.closed && options.caps !== false) {
    const first = ring[0]!;
    const last = ring[ring.length - 1]!;
    if (profile[0]![0] > 1e-9) polygons.push([...first]);
    if (profile[profile.length - 1]![0] > 1e-9) polygons.push([...last].reverse());
  }
  return makeMesh(positions, polygons, 0, options.color);
}

/** Pushes a counter-clockwise outline of the XY plane along Z, centred, with both caps. */
export function extrudeOutline(outline: readonly P2[], depth: number, color?: number): EditableMesh {
  const n = outline.length;
  const positions: number[] = [];
  for (const [x, y] of outline) positions.push(x, y, -depth / 2);
  for (const [x, y] of outline) positions.push(x, y, depth / 2);
  const polygons: number[][] = [];
  for (let i = 0; i < n; i++) polygons.push([i, (i + 1) % n, n + ((i + 1) % n), n + i]);
  polygons.push(outline.map((_, i) => n + i));
  polygons.push(outline.map((_, i) => n - 1 - i));
  return makeMesh(positions, polygons, 0, color);
}

/** Signed area of a 2D outline (positive when counter-clockwise). */
export function outlineArea(outline: readonly P2[]) {
  let area = 0;
  for (let i = 0; i < outline.length; i++) {
    const [x0, y0] = outline[i]!;
    const [x1, y1] = outline[(i + 1) % outline.length]!;
    area += x0 * y1 - x1 * y0;
  }
  return area / 2;
}

const ccw = (outline: P2[]) => (outlineArea(outline) < 0 ? outline.reverse() : outline);

/** Outlines of the industrial profiles (section in XY, metres): U, L, T, I, H. */
export function profileOutline(shape: 'u' | 'l' | 't' | 'i' | 'h', width: number, height: number, thickness: number): P2[] {
  const w = width / 2;
  const h = height / 2;
  const t = Math.min(thickness, width / 2.01, height / 2.01);
  switch (shape) {
    case 'l': return ccw([[-w, -h], [w, -h], [w, -h + t], [-w + t, -h + t], [-w + t, h], [-w, h]]);
    case 'u': return ccw([[-w, -h], [w, -h], [w, h], [w - t, h], [w - t, -h + t], [-w + t, -h + t], [-w + t, h], [-w, h]]);
    case 't': return ccw([[-t / 2, -h], [t / 2, -h], [t / 2, h - t], [w, h - t], [w, h], [-w, h], [-w, h - t], [-t / 2, h - t]]);
    case 'i':
    case 'h': {
      // I: flanges top and bottom; H: the same section turned a quarter (flanges left and right).
      const outline: P2[] = [[-w, -h], [w, -h], [w, -h + t], [t / 2, -h + t], [t / 2, h - t], [w, h - t], [w, h], [-w, h], [-w, h - t], [-t / 2, h - t], [-t / 2, -h + t], [-w, -h + t]];
      return ccw(shape === 'i' ? outline : outline.map(([x, y]) => [y * (width / height), x * (height / width)]));
    }
  }
}

/** Gear outline: `teeth` trapezoid teeth between the root and tip radii. */
export function gearOutline(teeth: number, tip: number, root: number): P2[] {
  const n = Math.max(4, Math.round(teeth));
  const points: P2[] = [];
  const step = (2 * Math.PI) / n;
  for (let k = 0; k < n; k++) {
    const a = k * step;
    for (const [fraction, radius] of [[0, root], [0.2, tip], [0.5, tip], [0.7, root]] as const) {
      const angle = a + fraction * step;
      points.push([radius * Math.cos(angle), radius * Math.sin(angle)]);
    }
  }
  return points;
}

export function regularOutline(sides: number, radius: number, angle = Math.PI / 2): P2[] {
  const n = Math.max(3, Math.round(sides));
  return Array.from({ length: n }, (_, k) => [radius * Math.cos(angle + (2 * Math.PI * k) / n), radius * Math.sin(angle + (2 * Math.PI * k) / n)] as P2);
}

function oriented(mesh: EditableMesh, from: Axis, axis: Axis | undefined): EditableMesh {
  return axis && axis !== from ? { ...mesh, positions: reorient([...mesh.positions], from, axis) } : mesh;
}

/** Flat grid facing +Y. */
export function plane(width: number, depth: number, columns = 1, rows = 1, color?: number): EditableMesh {
  const cx = Math.max(1, Math.round(columns));
  const cz = Math.max(1, Math.round(rows));
  const positions: number[] = [];
  for (let j = 0; j <= cz; j++) for (let i = 0; i <= cx; i++) positions.push(-width / 2 + (width * i) / cx, 0, -depth / 2 + (depth * j) / cz);
  const polygons: number[][] = [];
  const at = (i: number, j: number) => j * (cx + 1) + i;
  // Counter-clockwise seen from +Y: x right, z towards the viewer.
  for (let j = 0; j < cz; j++) for (let i = 0; i < cx; i++) polygons.push([at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)]);
  return makeMesh(positions, polygons, 0, color);
}

function icosahedron(): { positions: number[]; faces: number[][] } {
  const t = (1 + Math.sqrt(5)) / 2;
  const raw = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]];
  const positions = raw.flatMap(p => { const l = Math.hypot(p[0]!, p[1]!, p[2]!); return p.map(value => value / l); });
  const faces = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  return { positions, faces };
}

export function icosphere(radius: number, subdivisions = 1, color?: number): EditableMesh {
  const base = icosahedron();
  const positions = base.positions;
  let faces = base.faces;
  for (let level = 0; level < Math.min(3, Math.max(0, Math.round(subdivisions))); level++) {
    const cache = new Map<string, number>();
    const middle = (a: number, b: number) => {
      const key = a < b ? `${a}_${b}` : `${b}_${a}`;
      const known = cache.get(key);
      if (known !== undefined) return known;
      const p = [0, 1, 2].map(k => (positions[a * 3 + k]! + positions[b * 3 + k]!) / 2);
      const l = Math.hypot(p[0]!, p[1]!, p[2]!);
      const index = positions.length / 3;
      positions.push(p[0]! / l, p[1]! / l, p[2]! / l);
      cache.set(key, index);
      return index;
    };
    faces = faces.flatMap(([a, b, c]) => {
      const ab = middle(a!, b!);
      const bc = middle(b!, c!);
      const ca = middle(c!, a!);
      return [[a!, ab, ca], [b!, bc, ab], [c!, ca, bc], [ab, bc, ca]];
    });
  }
  return makeMesh(positions.map(value => value * radius), faces, 0, color);
}

export interface PrimitiveParam {
  readonly key: string;
  readonly label: string;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly value: number;
}

export type PrimitiveId =
  | 'box' | 'plane' | 'cylinder' | 'cone' | 'frustum' | 'prism' | 'pyramid' | 'sphere' | 'icosphere' | 'tube' | 'ring' | 'torus' | 'polygon'
  | 'profile-u' | 'profile-l' | 'profile-t' | 'profile-i' | 'profile-h' | 'square-tube' | 'ramp' | 'gear' | 'wheel' | 'knob' | 'pulley' | 'axle'
  | 'platform' | 'stair-rail' | 'shelving' | 'worktable' | 'cabinet' | 'console' | 'counter' | 'plinth' | 'curtain';

export interface PrimitiveSpec {
  readonly label: string;
  readonly family: 'primitives' | 'profiles' | 'mechanical' | 'platforms' | 'furniture' | 'stage';
  readonly params: readonly PrimitiveParam[];
  /** Main axis of the generator, turned by the `axis` parameter. */
  readonly axis: Axis;
  build(p: Readonly<Record<string, number>>): EditableMesh;
}

const size = (key: string, label: string, value: number, max = 4): PrimitiveParam => ({ key, label, min: 0.005, max, step: 0.005, value });
const count = (key: string, label: string, value: number, min: number, max: number): PrimitiveParam => ({ key, label, min, max, step: 1, value });

/**
 * The library's primitives and industrial parts (docs/53 § 5.1), with their parameters. Default
 * sizes are those of a small prop; segments stay low (the budgets of docs/53 § 13).
 */
export const primitives: Record<PrimitiveId, PrimitiveSpec> = {
  box: { label: 'Cube', family: 'primitives', axis: 'z', params: [size('w', 'Largeur', 0.4), size('h', 'Hauteur', 0.4), size('d', 'Profondeur', 0.4)],
    build: p => extrudeOutline([[-p.w! / 2, -p.h! / 2], [p.w! / 2, -p.h! / 2], [p.w! / 2, p.h! / 2], [-p.w! / 2, p.h! / 2]], p.d!) },
  plane: { label: 'Plan', family: 'primitives', axis: 'y', params: [size('w', 'Largeur', 1), size('d', 'Profondeur', 1), count('cx', 'Divisions X', 1, 1, 16), count('cz', 'Divisions Z', 1, 1, 16)],
    build: p => plane(p.w!, p.d!, p.cx, p.cz) },
  cylinder: { label: 'Cylindre', family: 'primitives', axis: 'y', params: [size('r', 'Rayon', 0.2), size('h', 'Hauteur', 0.4), count('n', 'Segments', 12, 3, 48)],
    build: p => lathe([[p.r!, -p.h! / 2], [p.r!, p.h! / 2]], p.n!) },
  cone: { label: 'Cône', family: 'primitives', axis: 'y', params: [size('r', 'Rayon', 0.2), size('h', 'Hauteur', 0.4), count('n', 'Segments', 12, 3, 48)],
    build: p => lathe([[p.r!, -p.h! / 2], [0, p.h! / 2]], p.n!) },
  frustum: { label: 'Tronc de cône', family: 'primitives', axis: 'y', params: [size('r', 'Rayon bas', 0.2), size('t', 'Rayon haut', 0.1), size('h', 'Hauteur', 0.4), count('n', 'Segments', 12, 3, 48)],
    build: p => lathe([[p.r!, -p.h! / 2], [p.t!, p.h! / 2]], p.n!) },
  prism: { label: 'Prisme', family: 'primitives', axis: 'y', params: [size('r', 'Rayon', 0.2), size('h', 'Hauteur', 0.4), count('n', 'Côtés', 6, 3, 24)],
    build: p => lathe([[p.r!, -p.h! / 2], [p.r!, p.h! / 2]], p.n!) },
  pyramid: { label: 'Pyramide', family: 'primitives', axis: 'y', params: [size('r', 'Rayon de base', 0.25), size('h', 'Hauteur', 0.4), count('n', 'Côtés', 4, 3, 12)],
    build: p => lathe([[p.r!, -p.h! / 2], [0, p.h! / 2]], p.n!, { angle: Math.PI / p.n! }) },
  sphere: { label: 'Sphère low-poly', family: 'primitives', axis: 'y', params: [size('r', 'Rayon', 0.2), count('n', 'Segments', 10, 3, 32), count('rings', 'Anneaux', 6, 2, 24)],
    build: p => lathe(Array.from({ length: p.rings! + 1 }, (_, j) => { const phi = -Math.PI / 2 + (Math.PI * j) / p.rings!; return [Math.abs(j === 0 || j === p.rings ? 0 : p.r! * Math.cos(phi)), p.r! * Math.sin(phi)] as P2; }), p.n!) },
  icosphere: { label: 'Icosphère', family: 'primitives', axis: 'y', params: [size('r', 'Rayon', 0.2), count('sub', 'Subdivisions', 1, 0, 2)],
    build: p => icosphere(p.r!, p.sub) },
  tube: { label: 'Tube', family: 'primitives', axis: 'y', params: [size('r', 'Rayon extérieur', 0.2), size('i', 'Rayon intérieur', 0.15), size('h', 'Hauteur', 0.4), count('n', 'Segments', 12, 3, 48)],
    build: p => lathe([[p.r!, -p.h! / 2], [p.r!, p.h! / 2], [Math.min(p.i!, p.r! * 0.98), p.h! / 2], [Math.min(p.i!, p.r! * 0.98), -p.h! / 2]], p.n!, { closed: true }) },
  ring: { label: 'Anneau', family: 'primitives', axis: 'y', params: [size('r', 'Rayon extérieur', 0.25), size('i', 'Rayon intérieur', 0.15), count('n', 'Segments', 16, 3, 48)],
    build: p => lathe([[p.r!, 0], [Math.min(p.i!, p.r! * 0.98), 0]], p.n!, { caps: false }) },
  torus: { label: 'Tore simplifié', family: 'primitives', axis: 'y', params: [size('r', 'Rayon', 0.2), size('t', 'Épaisseur', 0.05), count('n', 'Segments', 12, 3, 32), count('s', 'Côtés', 6, 3, 16)],
    // The tube's section, counter-clockwise in (radius, y): up on the outer side, as `lathe` wants.
    build: p => lathe(Array.from({ length: p.s! }, (_, j) => { const phi = (2 * Math.PI * j) / p.s!; return [p.r! + Math.min(p.t!, p.r! * 0.95) * Math.cos(phi), Math.min(p.t!, p.r! * 0.95) * Math.sin(phi)] as P2; }), p.n!, { closed: true }) },
  polygon: { label: 'Forme polygonale', family: 'primitives', axis: 'z', params: [size('r', 'Rayon', 0.2), count('n', 'Côtés', 6, 3, 24), size('d', 'Épaisseur', 0.05)],
    build: p => extrudeOutline(regularOutline(p.n!, p.r!), p.d!) },
  'profile-u': { label: 'Profilé U', family: 'profiles', axis: 'z', params: [size('w', 'Largeur', 0.1), size('h', 'Hauteur', 0.1), size('t', 'Épaisseur', 0.01), size('l', 'Longueur', 1)],
    build: p => extrudeOutline(profileOutline('u', p.w!, p.h!, p.t!), p.l!) },
  'profile-l': { label: 'Cornière L', family: 'profiles', axis: 'z', params: [size('w', 'Largeur', 0.08), size('h', 'Hauteur', 0.08), size('t', 'Épaisseur', 0.01), size('l', 'Longueur', 1)],
    build: p => extrudeOutline(profileOutline('l', p.w!, p.h!, p.t!), p.l!) },
  'profile-t': { label: 'Profilé T', family: 'profiles', axis: 'z', params: [size('w', 'Largeur', 0.1), size('h', 'Hauteur', 0.1), size('t', 'Épaisseur', 0.012), size('l', 'Longueur', 1)],
    build: p => extrudeOutline(profileOutline('t', p.w!, p.h!, p.t!), p.l!) },
  'profile-i': { label: 'Poutre I', family: 'profiles', axis: 'z', params: [size('w', 'Largeur', 0.1), size('h', 'Hauteur', 0.16), size('t', 'Épaisseur', 0.012), size('l', 'Longueur', 1)],
    build: p => extrudeOutline(profileOutline('i', p.w!, p.h!, p.t!), p.l!) },
  'profile-h': { label: 'Poutre H', family: 'profiles', axis: 'z', params: [size('w', 'Largeur', 0.14), size('h', 'Hauteur', 0.14), size('t', 'Épaisseur', 0.012), size('l', 'Longueur', 1)],
    build: p => extrudeOutline(profileOutline('h', p.w!, p.h!, p.t!), p.l!) },
  'square-tube': { label: 'Tube carré', family: 'profiles', axis: 'y', params: [size('r', 'Demi-côté', 0.04), size('i', 'Demi-côté intérieur', 0.034), size('h', 'Longueur', 1)],
    build: p => lathe([[p.r! * Math.SQRT2, -p.h! / 2], [p.r! * Math.SQRT2, p.h! / 2], [Math.min(p.i!, p.r! * 0.98) * Math.SQRT2, p.h! / 2], [Math.min(p.i!, p.r! * 0.98) * Math.SQRT2, -p.h! / 2]], 4, { closed: true, angle: Math.PI / 4 }) },
  ramp: { label: 'Rampe', family: 'profiles', axis: 'z', params: [size('w', 'Longueur', 1), size('h', 'Hauteur', 0.3), size('d', 'Largeur', 0.6)],
    build: p => extrudeOutline([[-p.w! / 2, -p.h! / 2], [p.w! / 2, -p.h! / 2], [p.w! / 2, p.h! / 2]], p.d!) },
  gear: { label: 'Engrenage', family: 'mechanical', axis: 'z', params: [count('n', 'Dents', 12, 4, 32), size('r', 'Rayon', 0.1), size('d', 'Épaisseur', 0.03)],
    build: p => extrudeOutline(gearOutline(p.n!, p.r!, p.r! * 0.82), p.d!) },
  wheel: { label: 'Roue', family: 'mechanical', axis: 'x', params: [size('r', 'Rayon', 0.15), size('h', 'Largeur', 0.06), count('n', 'Segments', 16, 6, 48)],
    build: p => lathe([[p.r! * 0.35, -p.h! / 2], [p.r!, -p.h! / 2], [p.r!, p.h! / 2], [p.r! * 0.35, p.h! / 2]], p.n!) },
  knob: { label: 'Molette', family: 'mechanical', axis: 'y', params: [size('r', 'Rayon', 0.03), size('h', 'Hauteur', 0.025), count('n', 'Crans', 12, 6, 32)],
    build: p => lathe([[p.r!, -p.h! / 2], [p.r!, p.h! / 4], [p.r! * 0.8, p.h! / 2]], p.n!) },
  pulley: { label: 'Poulie', family: 'mechanical', axis: 'x', params: [size('r', 'Rayon', 0.1), size('h', 'Largeur', 0.04), count('n', 'Segments', 16, 6, 48)],
    build: p => lathe([[p.r!, -p.h! / 2], [p.r! * 0.8, 0], [p.r!, p.h! / 2]], p.n!) },
  axle: { label: 'Axe', family: 'mechanical', axis: 'x', params: [size('r', 'Rayon', 0.015), size('h', 'Longueur', 0.4), count('n', 'Segments', 8, 3, 24)],
    build: p => lathe([[p.r!, -p.h! / 2], [p.r!, p.h! / 2]], p.n!) },
  // Lot P-0 (docs/73): a platform of « Plateformes », its form, style and edge as numbers.
  platform: { label: 'Plateforme', family: 'platforms', axis: 'y',
    // Lot PF-1 (docs/92): up to 8 × 8 m and 8 m high (a mezzanine, a tower), how it holds, its colour, its size class.
    params: [size('w', 'Largeur', 1, 8), size('d', 'Profondeur', 1, 8), size('h', 'Hauteur', 0.3, 8), count('kind', 'Forme (carrée, ronde, en L, marches, pont)', 0, 0, 4), count('style', 'Style (béton, caillebotis, bois, caisse, industriel)', 0, 0, 4), count('edge', 'Bords (aucun, rambarde, bande jaune)', 0, 0, 2),
      count('mount', 'Support (bloc plein, volante, pieds au sol, au mur, au plafond, mât central)', 0, 0, 5), count('tint', 'Couleur (celle du style, gris clair, bleu, rouge, vert, jaune, blanc)', 0, 0, 6), count('scale', 'Taille (robot, humaine)', 0, 0, 1), size('up', 'Suspentes', 1, 8)],
    build: p => buildPlatform(p) },
  // Railing or handrail of a flight of stairs (greg 2026-12-11, answers 285-286): along X, rising towards +X.
  'stair-rail': { label: 'Rampe d’escalier', family: 'profiles', axis: 'x',
    params: [size('l', 'Longueur', 3, 12), size('h', 'Montée', 1.5, 6), size('r', 'Hauteur de la main courante', 0.9, 1.2), count('kind', 'Type (rambarde, main courante mur à +Z, main courante mur à −Z)', 0, 0, 2)],
    build: p => buildStairRail(p) },
  // Lot MEUBLES-1 (docs/134, greg 2026-12-21): every shelf and rack of a level, in « Outils › Déco ».
  shelving: { label: 'Étagère réglable', family: 'furniture', axis: 'y',
    params: [size('w', 'Largeur', 1.2, 3), size('h', 'Hauteur', 1.8, 3), size('d', 'Profondeur', 0.45, 1.2), count('n', 'Tablettes', 4, 2, 8),
      count('back', 'Fond fermé', 0, 0, 1), count('sides', 'Côtés fermés', 0, 0, 1), count('style', 'Style (gris, lourd, bois, noir)', 0, 0, 3),
      { key: 'low', label: 'Libre en bas (0 = première tablette au sol)', min: 0, max: 1.5, step: 0.05, value: 0 }],
    build: p => buildShelving(p) },
  // Lot MEUBLES-3 (docs/134): the tables, desks and workbenches, in « Outils › Déco ».
  worktable: { label: 'Table réglable', family: 'furniture', axis: 'y',
    params: [size('w', 'Largeur', 1.4, 3), size('h', 'Hauteur', 0.75, 1.2), size('d', 'Profondeur', 0.7, 1.2),
      count('legs', 'Pieds (4 pieds, cadre, caisson, tréteaux)', 0, 0, 3), count('drawers', 'Tiroirs', 0, 0, 4), count('board', 'Panneau à outils', 0, 0, 1),
      { key: 'l', label: 'Retour en L (0 = droite)', min: 0, max: 2, step: 0.05, value: 0 }, count('style', 'Style (bureau, établi, métal, labo)', 0, 0, 3)],
    build: p => buildWorktable(p) },
  // Lot MEUBLES-4 (docs/134): the cupboards, lockers and display cases, in « Outils › Déco ».
  cabinet: { label: 'Armoire réglable', family: 'furniture', axis: 'y',
    params: [size('w', 'Largeur', 1, 3), size('h', 'Hauteur', 1.9, 2.5), size('d', 'Profondeur', 0.45, 1),
      count('cols', 'Colonnes', 2, 1, 4), count('rows', 'Portes par colonne', 1, 1, 4), count('doors', 'Portes (pleines, vitrées, sans)', 1, 0, 2),
      count('n', 'Tablettes', 4, 1, 6), count('style', 'Style (gris, vestiaire, bois, labo)', 0, 0, 3)],
    build: p => buildCabinet(p) },
  // Lot MEUBLES-5 (docs/134): the control desks and technical racks, in « Outils › Déco ».
  console: { label: 'Pupitre ou baie réglable', family: 'furniture', axis: 'y',
    params: [count('kind', 'Type (pupitre, baie)', 0, 0, 1), count('modules', 'Modules', 2, 1, 6), size('mw', 'Largeur d’un module', 0.8, 1.2), size('h', 'Hauteur', 1.25, 2.4),
      size('d', 'Profondeur', 0.8, 1.2), count('screens', 'Écrans par module', 1, 0, 2), count('buttons', 'Rangées de boutons', 2, 0, 3), count('style', 'Style (gris, bleu nuit, beige, noir)', 0, 0, 3)],
    build: p => buildConsole(p) },
  // Lot MEUBLES-6 (docs/134): the kitchen runs, counters and lab benches with cupboards, in « Outils › Déco ».
  counter: { label: 'Comptoir réglable', family: 'furniture', axis: 'y',
    params: [count('modules', 'Éléments', 3, 1, 8), size('mw', 'Largeur d’un élément', 0.6, 1.2), size('h', 'Hauteur', 0.9, 1.2), size('d', 'Profondeur', 0.62, 1),
      count('ret', 'Retour en L (éléments)', 0, 0, 4), count('sink', 'Évier (n° de l’élément, 0 = aucun)', 0, 0, 12), count('drawers', 'Tiroirs', 0, 0, 1),
      count('style', 'Style (blanc, inox, bois, labo)', 0, 0, 3)],
    build: p => buildCounter(p) },
  // Lot OBJETS-1 (docs/206): what shows something off, in « Formes ».
  plinth: { label: 'Socle réglable', family: 'stage', axis: 'y',
    params: [size('w', 'Largeur', 0.6), size('h', 'Hauteur', 0.5, 2), size('d', 'Profondeur', 0.6), count('kind', 'Forme (carrée, ronde)', 0, 0, 1),
      count('style', 'Style (uni, dessus clair, bois, noir et or)', 0, 0, 3)],
    build: p => buildPlinth(p) },
  curtain: { label: 'Rideau réglable', family: 'stage', axis: 'y',
    params: [size('w', 'Largeur', 2, 6), size('h', 'Hauteur', 2.2, 6), { key: 'open', label: 'Ouverture (0 = fermé, 1 = ouvert)', min: 0, max: 1, step: 0.05, value: 0 },
      count('side', 'Tissu (deux pans, à gauche, à droite)', 0, 0, 2), count('rod', 'Tringle', 1, 0, 1)],
    build: p => buildCurtain(p) },
};

/** Default parameters of a primitive. */
export function primitiveDefaults(id: PrimitiveId) {
  return Object.fromEntries(primitives[id].params.map(param => [param.key, param.value]));
}

/**
 * Builds a primitive with its parameters clamped to their range, turned onto `axis` and painted
 * `color` (faces carry the colour; material 0).
 */
export function buildPrimitive(id: PrimitiveId, values: Readonly<Record<string, number>> = {}, options: { axis?: Axis; color?: number } = {}): EditableMesh {
  const spec = primitives[id];
  const p: Record<string, number> = {};
  for (const param of spec.params) {
    const raw = values[param.key];
    const value = typeof raw === 'number' && Number.isFinite(raw) ? raw : param.value;
    p[param.key] = Math.min(param.max, Math.max(param.min, param.step === 1 ? Math.round(value) : value));
  }
  const mesh = oriented(spec.build(p), spec.axis, options.axis);
  return options.color === undefined ? mesh : { ...mesh, faces: mesh.faces.map(face => ({ ...face, color: options.color! })) };
}
