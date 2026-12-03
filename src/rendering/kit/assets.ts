import type { KitAssetId } from '../../content/asset-kit';
import type { Mechanism } from '../../content/room';
import { mix, rgb, type Axis, type Mesher, type RGB, type Vec3 } from './mesher';
import { consoleScreenRect } from './console-layout';

export interface KitParts {
  /** Vertex-coloured body sharing one material across the whole kit. */
  readonly body: Mesher;
  /** Functional indicator: rendered with a state material (dim when inactive, emissive when active). */
  readonly light: Mesher;
}

export interface KitSpec {
  readonly size: Vec3;
  readonly color: string;
  readonly mechanism?: Mechanism;
  /** Rising direction of a ramp (entity `slope`). */
  readonly slope?: '+x' | '-x' | '+z' | '-z';
}

type Builder = (parts: KitParts, spec: KitSpec) => void;

const steel = rgb('#6c7a83');
const darkSteel = rgb('#2c343a');
const black = rgb('#1b1f23');
const hazard = rgb('#e2b13c');
const glass = rgb('#b4e3ee');
const wood = rgb('#8a6440');
const white = rgb('#e8eef0');

/** A detail sits this far proud of the face it decorates: two faces on one plane flicker (z-fighting). */
const skin = 0.002;

const shades = (color: string) => ({ base: rgb(color), dark: rgb(color, 0.5), light: rgb(color, 1.35) });

/** Indices of the two axes other than `axis`, longest first. */
function planar(size: Vec3, axis: Axis): [Axis, Axis] {
  const [a, b] = ([0, 1, 2] as Axis[]).filter(k => k !== axis) as [Axis, Axis];
  return size[a] >= size[b] ? [a, b] : [b, a];
}

function along(axis: Axis, value: number, rest: Vec3 = [0, 0, 0]): Vec3 {
  const point: Vec3 = [...rest];
  point[axis] = value;
  return point;
}

function sized(axis: Axis, length: number, other: number, otherAxis: Axis, third: number): Vec3 {
  const size: Vec3 = [third, third, third];
  size[axis] = length;
  size[otherAxis] = other;
  return size;
}

/**
 * Boxes placed by their extents in fractions of the entity box: x and z from −0.5 to 0.5, y from 0
 * (floor) to 1 (top). Parts that must touch then share a figure, which is easy to check by eye.
 */
function fitted([w, h, d]: Vec3) {
  return (m: Mesher, x: readonly [number, number], y: readonly [number, number], z: readonly [number, number], color: RGB) =>
    m.box([(x[0] + x[1]) / 2 * w, ((y[0] + y[1]) / 2 - 0.5) * h, (z[0] + z[1]) / 2 * d],
      [(x[1] - x[0]) * w, (y[1] - y[0]) * h, (z[1] - z[0]) * d], color);
}

/** Square frame of four bars in the plane perpendicular to `normal`, filling width × height. */
function frame(m: Mesher, size: Vec3, normal: Axis, bar: number, color: RGB, depth = size[normal], offset: Vec3 = [0, 0, 0]) {
  const at = (p: Vec3): Vec3 => [p[0] + offset[0], p[1] + offset[1], p[2] + offset[2]];
  const [u, v] = ([0, 1, 2] as Axis[]).filter(k => k !== normal) as [Axis, Axis];
  for (const sign of [-1, 1]) {
    const centerU: Vec3 = [0, 0, 0];
    centerU[u] = sign * (size[u] - bar) / 2;
    const sizeU: Vec3 = [0, 0, 0];
    sizeU[u] = bar;
    sizeU[v] = size[v];
    sizeU[normal] = depth;
    m.box(at(centerU), sizeU, color);
    const centerV: Vec3 = [0, 0, 0];
    centerV[v] = sign * (size[v] - bar) / 2;
    const sizeV: Vec3 = [0, 0, 0];
    sizeV[u] = size[u] - 2 * bar;
    sizeV[v] = bar;
    sizeV[normal] = depth;
    m.box(at(centerV), sizeV, color);
  }
}

const block: Builder = ({ body }, { size, color }) => body.box([0, 0, 0], size, rgb(color));

/** Switch box: a rocker in its bezel, one end pressed down, on a housing screwed at the corners. */
const switchPanel: Builder = ({ body, light }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  body.box([0, y0 + 0.1 * h, 0], [w, 0.2 * h, d], darkSteel);
  body.frustum([0, y0 + 0.4 * h, 0], [0.9 * w, 0.4 * h, 0.9 * d], [0.8 * w, 0.8 * d], c.base);
  body.box([0, y0 + 0.64 * h, 0], [0.5 * w, 0.08 * h, 0.66 * d], black);
  for (const x of [-1, 1]) for (const z of [-1, 1]) body.disc([x * 0.32 * w, y0 + 0.6 * h + skin / 2, z * 0.32 * d], 1, 0.04 * Math.min(w, d), 6, steel, 1);
  // Rocker. Corner index: +x (1), top (2), +z (4): low at the back, high at the front.
  light.hexahedron(Array.from({ length: 8 }, (_, index): Vec3 => [
    (index & 1 ? 0.19 : -0.19) * w,
    y0 + (index & 2 ? (index & 4 ? 1 : 0.76) : 0.66) * h,
    (index & 4 ? 0.27 : -0.27) * d,
  ]), c.light);
};

const pushButton: Builder = ({ body, light }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  const r = Math.min(w, d) / 2;
  body.frustum([0, y0 + 0.2 * h, 0], [w, 0.4 * h, d], [0.82 * w, 0.82 * d], darkSteel);
  body.prism([0, 0, 0], 1, y0 + 0.4 * h, y0 + 0.62 * h, 0.8 * r, 8, c.dark);
  body.prism([0, 0, 0], 1, y0 + 0.62 * h, y0 + 0.68 * h, 0.86 * r, 8, steel);
  light.prism([0, 0, 0], 1, y0 + 0.68 * h, y0 + h, 0.66 * r, 8, c.light, 0.5 * r);
};

/** Logic module: a chip on its six legs, with a lit window and a pin-one dot on top. */
const logicUnit: Builder = ({ body, light }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.36, 0.36], [0.26, 0.74], [-0.46, 0.46], c.base);
  body.frustum([0, y0 + 0.8 * h, 0], [0.72 * w, 0.12 * h, 0.92 * d], [0.6 * w, 0.8 * d], c.dark);
  for (const z of [-0.3, 0, 0.3]) {
    put(body, [-0.5, -0.36], [0, 0.5], [z - 0.07, z + 0.07], steel);
    put(body, [0.36, 0.5], [0, 0.5], [z - 0.07, z + 0.07], steel);
  }
  put(light, [-0.16, 0.16], [0.8, 1], [-0.2, 0.3], c.light);
  body.disc([-0.19 * w, y0 + 0.86 * h + skin / 2, -0.3 * d], 1, 0.05 * Math.min(w, d), 6, white, 1);
};

const signalLamp: Builder = ({ body, light }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  const r = Math.min(w, d) / 2;
  body.frustum([0, y0 + 0.15 * h, 0], [w, 0.3 * h, d], [0.84 * w, 0.84 * d], darkSteel);
  body.prism([0, 0, 0], 1, y0 + 0.3 * h, y0 + 0.38 * h, 0.82 * r, 8, steel);
  light.prism([0, 0, 0], 1, y0 + 0.38 * h, y0 + 0.82 * h, 0.72 * r, 8, c.light, 0.68 * r);
  light.prism([0, 0, 0], 1, y0 + 0.82 * h, y0 + h, 0.68 * r, 8, c.light, 0.3 * r);
  for (const angle of [0, Math.PI / 2]) {
    body.orientedBox([0, y0 + 0.62 * h, 0], [[Math.cos(angle), 0, Math.sin(angle)], [0, 1, 0], [-Math.sin(angle), 0, Math.cos(angle)]],
      [0.78 * r, 0.03 * h, 0.03 * r], black);
  }
};

/** Industrial door: one plain slab, an inset panel and a hazard band on each side. */
const blastDoor: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const h = size[1];
  const thin: Axis = size[0] < size[2] ? 0 : 2;
  const wide: Axis = thin === 0 ? 2 : 0;
  const t = size[thin];
  const span = size[wide];
  const lip = Math.min(skin, 0.05 * t);
  body.box([0, 0, 0], sized(wide, span, t - 2 * lip, thin, h), c.base);
  const margin = 0.07 * Math.min(span, h);
  for (const side of [-1, 1] as const) {
    body.face([0, 0.06 * h, 0], sized(wide, span - 2 * margin, t, thin, 0.88 * h - 2 * margin), thin, side, c.dark);
    body.face([0, -0.44 * h, 0], sized(wide, span, t, thin, 0.08 * h), thin, side, hazard);
  }
};

const shutter: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const thin: Axis = size[0] < size[2] ? 0 : 2;
  const wide: Axis = thin === 0 ? 2 : 0;
  const bar = 0.1 * Math.min(size[wide], size[1]);
  frame(body, size, thin, bar, darkSteel);
  const slats = 5;
  const inner = size[1] - 2 * bar;
  for (let i = 0; i < slats; i++) {
    const center: Vec3 = [0, -inner / 2 + (i + 0.5) * inner / slats, 0];
    center[thin] = (i % 2 ? 0.12 : -0.12) * size[thin];
    body.box(center, sized(wide, size[wide] - 2 * bar, 0.7 * size[thin], thin, 0.8 * inner / slats), i % 2 ? c.base : c.dark);
  }
};

/** Crank: a flanged shaft, a tapered arm and a grip standing at its end. */
const crank: Builder = ({ body }, { size, color, mechanism }) => {
  const c = shades(color);
  const axis: Axis = mechanism && 'axis' in mechanism ? ({ x: 0, y: 1, z: 2 } as const)[mechanism.axis] : 1;
  const [long, third] = planar(size, axis);
  const [L, T, A] = [size[long], size[third], size[axis]];
  const hub = Math.min(0.48 * T, 0.2 * L);
  body.prism([0, 0, 0], axis, -0.5 * A, -0.22 * A, hub, 8, darkSteel);
  body.prism([0, 0, 0], axis, -0.22 * A, 0.3 * A, 0.5 * hub, 6, steel);
  // Arm: wide around the shaft, narrow under the grip. Corner index: grip end (1), far edge (2), top (4).
  body.hexahedron(Array.from({ length: 8 }, (_, index): Vec3 => {
    const point: Vec3 = [0, 0, 0];
    point[long] = index & 1 ? 0.48 * L : -0.8 * hub;
    point[third] = (index & 2 ? 1 : -1) * (index & 1 ? 0.34 : 0.62) * hub;
    point[axis] = (index & 4 ? 0.2 : 0.02) * A;
    return point;
  }), c.base);
  const grip = Math.min(0.07 * L, 0.42 * hub);
  body.prism(along(long, 0.4 * L), axis, 0.2 * A, 0.5 * A, grip, 6, c.light, 0.8 * grip);
};

/** Lever: a pivot drum, a tapered stick and a faceted knob. */
const lever: Builder = ({ body }, { size, color, mechanism }) => {
  const c = shades(color);
  const axis: Axis = mechanism && 'axis' in mechanism ? ({ x: 0, y: 1, z: 2 } as const)[mechanism.axis] : 2;
  const [long, third] = planar(size, axis);
  const [L, T, A] = [size[long], size[third], size[axis]];
  const drum = Math.min(0.42 * T, 0.2 * L);
  body.prism([0, 0, 0], axis, -0.5 * A, 0.5 * A, drum, 8, darkSteel);
  // Stick. Corner index: knob end (1), far edge (2), far side (4).
  body.hexahedron(Array.from({ length: 8 }, (_, index): Vec3 => {
    const point: Vec3 = [0, 0, 0];
    point[long] = index & 1 ? 0.38 * L : 0;
    point[third] = (index & 2 ? 1 : -1) * (index & 1 ? 0.2 : 0.36) * drum;
    point[axis] = (index & 4 ? 1 : -1) * (index & 1 ? 0.1 : 0.2) * A;
    return point;
  }), steel);
  const knob = 0.34 * Math.min(T, A);
  body.prism([0, 0, 0], long, 0.34 * L, 0.42 * L, 0.55 * knob, 8, c.base, knob);
  body.prism([0, 0, 0], long, 0.42 * L, 0.5 * L, knob, 8, c.base, 0.55 * knob);
};

/** Gear: tapered teeth, wider at the root than at the tip, each centred on a flat of the wheel. */
const gear: Builder = ({ body }, { size, color, mechanism }) => {
  const c = shades(color);
  const axis: Axis = mechanism && 'axis' in mechanism ? ({ x: 0, y: 1, z: 2 } as const)[mechanism.axis] : 1;
  const [u, v] = planar(size, axis);
  const R = Math.min(size[u], size[v]) / 2;
  const t = size[axis];
  const teeth = 10;
  body.prism([0, 0, 0], axis, -0.36 * t, 0.36 * t, 0.76 * R, teeth, c.base);
  body.prism([0, 0, 0], axis, -0.5 * t, 0.5 * t, 0.24 * R, 6, darkSteel);
  for (let i = 0; i < teeth; i++) {
    const angle = i * 2 * Math.PI / teeth;
    const radial: Vec3 = [0, 0, 0];
    radial[u] = Math.cos(angle);
    radial[v] = Math.sin(angle);
    const tangent: Vec3 = [0, 0, 0];
    tangent[u] = -Math.sin(angle);
    tangent[v] = Math.cos(angle);
    // Corner index: tip (1), far flank (2), far side of the wheel (4).
    body.hexahedron(Array.from({ length: 8 }, (_, index): Vec3 => {
      const [r, half] = index & 1 ? [0.99 * R, 0.07 * R] : [0.7 * R, 0.17 * R];
      const s = (index & 2 ? 1 : -1) * half;
      const point: Vec3 = [radial[0] * r + tangent[0] * s, radial[1] * r + tangent[1] * s, radial[2] * r + tangent[2] * s];
      point[axis] = (index & 4 ? 1 : -1) * 0.36 * t;
      return point;
    }), c.base);
  }
};

const mirror: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const bar = Math.min(0.08 * Math.min(w, h), 0.03);
  frame(body, [w, h, d], 2, bar, darkSteel);
  body.box([0, 0, 0.12 * d], [w - 2 * bar, h - 2 * bar, 0.76 * d], mix(glass, c.light, 0.25));
  body.box([0, 0, -0.38 * d], [w - 2 * bar, h - 2 * bar, 0.24 * d], darkSteel);
};

/**
 * Spherical mirror (lot O3): the rim of the plane mirror, a glass face sunk in its middle
 * (concave) or raised (convex) by low-poly steps. Visual only: the optics are analytic.
 */
const curvedMirror = (concave: boolean): Builder => ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const bar = Math.min(0.08 * Math.min(w, h), 0.03);
  frame(body, [w, h, d], 2, bar, darkSteel);
  body.box([0, 0, -0.38 * d], [w - 2 * bar, h - 2 * bar, 0.24 * d], darkSteel);
  const face = mix(glass, c.light, 0.25);
  const r = 0.5 * Math.min(w - 2 * bar, h - 2 * bar);
  // Three rings: deeper (concave) or higher (convex) towards the centre.
  for (const [k, ratio] of [[0, 1], [1, 0.66], [2, 0.33]] as const) {
    const depth = concave ? (0.5 - 0.12 * k) * d : (0.5 + 0.12 * k) * d;
    body.prism([0, 0, 0], 2, -0.26 * d, -0.26 * d + depth, r * ratio, 10, mix(face, c.light, 0.1 * k));
  }
};

/**
 * Thin lens (lot O3): a ring mount and a glass disc, thick in the middle (converging) or at the
 * edge (diverging); a cylindrical lens is a glass slab with a bar along its power axis.
 */
const lens: Builder = ({ body }, { size: [w, h, d], color, mechanism }) => {
  const c = shades(color);
  const r = 0.5 * Math.min(w, h);
  const focal = mechanism?.type === 'lens' ? mechanism.focal : 1;
  const cylindrical = mechanism?.type === 'lens' && mechanism.form === 'cylindrical';
  const pane = mix(glass, c.light, 0.3);
  if (cylindrical) {
    frame(body, [w, h, d], 2, 0.08 * Math.min(w, h), darkSteel);
    body.box([0, 0, 0], [0.84 * w, 0.84 * h, 0.4 * d], pane);
    const across = mechanism.power === 'horizontal';
    body.box([0, 0, 0], across ? [0.84 * w, 0.2 * h, (focal > 0 ? 0.9 : 0.2) * d] : [0.2 * w, 0.84 * h, (focal > 0 ? 0.9 : 0.2) * d], mix(pane, c.light, 0.2));
    return;
  }
  body.prism([0, 0, 0], 2, -0.25 * d, 0.25 * d, r, 12, darkSteel);
  body.prism([0, 0, 0], 2, -0.3 * d, 0.3 * d, 0.86 * r, 12, pane);
  if (focal > 0) body.prism([0, 0, 0], 2, -0.5 * d, 0.5 * d, 0.5 * r, 12, mix(pane, c.light, 0.2));
  else body.prism([0, 0, 0], 2, -0.12 * d, 0.12 * d, 0.5 * r, 12, mix(pane, darkSteel, 0.15));
};

/** Optical rail (lot O6): a steel bar with graduations every tenth of its length. */
const opticalRail: Builder = ({ body }, { size: [w, h, d] }) => {
  body.box([0, -0.25 * h, 0], [w, 0.5 * h, d], darkSteel);
  body.box([0, 0.25 * h, 0], [w, 0.5 * h, 0.4 * d], steel);
  for (let i = 0; i <= 10; i++) body.box([(-0.5 + i / 10) * w * 0.96, 0.45 * h, 0.35 * d], [0.005 * w, 0.1 * h, 0.25 * d], i % 5 ? white : hazard);
};

/** Rail carriage (lot O6): a block riding the rail, with a clamp on top. */
const opticalCarriage: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  body.box([0, -0.2 * h, 0], [w, 0.6 * h, d], c.dark);
  body.box([0, 0.3 * h, 0], [0.5 * w, 0.4 * h, 0.5 * d], c.base);
};

/** Beam splitter (lot O5): a thin half-silvered pane in a frame. */
const beamSplitter: Builder = ({ body }, { size: [w, h, d], color }) => {
  const bar = 0.08 * Math.min(w, h);
  frame(body, [w, h, d], 2, bar, darkSteel);
  body.box([0, 0, 0], [w - 2 * bar, h - 2 * bar, 0.3 * d], mix(glass, rgb(color), 0.4));
};

/** Prism (lot O5): a triangular glass bar standing on a small base. */
const prism: Builder = ({ body }, { size: [w, h, d], color }) => {
  body.box([0, -0.45 * h, 0], [w, 0.1 * h, d], darkSteel);
  body.prism([0, 0, 0], 1, -0.4 * h, 0.5 * h, 0.5 * Math.min(w, d), 3, mix(glass, rgb(color), 0.25));
};

/** Diaphragm or mask (lot O4): a dark plate around a square-ish opening (the size at rest). */
const diaphragm: Builder = ({ body }, { size: [w, h, d], mechanism }) => {
  // The kit pack samples a bare `{ type: 'aperture' }` (no diameter): never a NaN opening.
  const diameter = mechanism?.type === 'aperture' && Number.isFinite(mechanism.diameter) ? mechanism.diameter : undefined;
  const opening = diameter !== undefined ? Math.min(diameter, 0.9 * Math.min(w, h)) : 0.5 * Math.min(w, h);
  const side = (Math.min(w, h) - opening) / 2;
  // Four bars around the opening (the hole lets the projector's light through).
  body.box([0, (h - (h - opening) / 2) / 2, 0], [w, (h - opening) / 2, d], darkSteel);
  body.box([0, -(h - (h - opening) / 2) / 2, 0], [w, (h - opening) / 2, d], darkSteel);
  body.box([(w - side) / 2, 0, 0], [side, opening, d], black);
  body.box([-(w - side) / 2, 0, 0], [side, opening, d], black);
};

/** Photosensitive matrix (lot O4): a frame, a grid of cells, an indicator rim lit when matched. */
const photodiodeArray: Builder = ({ body, light }, { size: [w, h, d], color, mechanism }) => {
  const columns = mechanism?.type === 'photo-matrix' ? mechanism.columns : 3;
  const rows = mechanism?.type === 'photo-matrix' ? mechanism.rows : 3;
  body.box([0, 0, -0.25 * d], [w, h, 0.5 * d], darkSteel);
  light.box([0, 0, 0.1 * d], [0.96 * w, 0.96 * h, 0.2 * d], rgb(color));
  const cw = 0.86 * w / columns;
  const ch = 0.86 * h / rows;
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      body.box([(-0.43 * w + (column + 0.5) * cw), (0.43 * h - (row + 0.5) * ch), 0.3 * d], [0.8 * cw, 0.8 * ch, 0.4 * d], (row + column) % 2 ? black : darkSteel);
    }
  }
};

const projector: Builder = ({ body, light }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  body.box([0, y0 + 0.1 * h, 0.05 * d], [0.9 * w, 0.2 * h, 0.9 * d], darkSteel);
  body.box([0, y0 + 0.55 * h, 0.12 * d], [w, 0.7 * h, 0.76 * d], c.base);
  for (const x of [-0.3, 0, 0.3]) body.box([x * w, y0 + 0.95 * h, 0.14 * d], [0.12 * w, 0.1 * h, 0.6 * d], c.dark);
  const lens = Math.min(0.34 * Math.min(w, h), 0.5 * w);
  body.prism([0, y0 + 0.55 * h, 0], 2, -0.26 * d, -0.4 * d, lens, 8, black);
  light.prism([0, y0 + 0.55 * h, 0], 2, -0.4 * d, -0.5 * d, 0.8 * lens, 8, glass);
};

const receiver: Builder = ({ body, light }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  body.frustum([0, y0 + 0.08 * h, 0], [w, 0.16 * h, d], [0.86 * w, 0.86 * d], darkSteel);
  body.box([0, y0 + 0.55 * h, 0], [0.86 * w, 0.78 * h, 0.86 * d], c.dark);
  body.frustum([0, y0 + 0.97 * h, 0], [0.86 * w, 0.06 * h, 0.86 * d], [0.6 * w, 0.6 * d], c.base);
  light.box([0, y0 + 0.55 * h, 0], [0.56 * w, 0.4 * h, d], c.light);
  light.box([0, y0 + 0.55 * h, 0], [w, 0.4 * h, 0.56 * d], c.light);
};

const filterFrame: Builder = ({ body }, { size, color }) => {
  const thin = ([0, 1, 2] as Axis[]).reduce((a, b) => size[b] < size[a] ? b : a);
  const others = ([0, 1, 2] as Axis[]).filter(k => k !== thin);
  const bar = 0.12 * Math.min(...others.map(k => size[k]));
  frame(body, size, thin, bar, darkSteel);
  const pane: Vec3 = [...size];
  for (const k of others) pane[k] = size[k] - 2 * bar;
  pane[thin] = 0.5 * size[thin];
  body.box([0, 0, 0], pane, rgb(color, 1.2));
};

const moduleCartridge: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  body.box([0, y0 + 0.32 * h, 0], [0.92 * w, 0.64 * h, 0.92 * d], c.base);
  body.frustum([0, y0 + 0.7 * h, 0], [0.92 * w, 0.12 * h, 0.92 * d], [0.76 * w, 0.76 * d], c.dark);
  body.box([0, y0 + 0.32 * h, 0], [w, 0.14 * h, d], c.light);
  for (const x of [-0.25, 0.25]) body.box([x * w, y0 + 0.84 * h, 0], [0.08 * w, 0.16 * h, 0.12 * d], steel);
  body.box([0, y0 + 0.96 * h, 0], [0.58 * w, 0.08 * h, 0.12 * d], black);
};

const socket: Builder = ({ body, light }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  body.frustum([0, y0 + 0.25 * h, 0], [w, 0.5 * h, d], [0.9 * w, 0.9 * d], darkSteel);
  body.box([0, y0 + 0.52 * h, 0], [0.66 * w, 0.04 * h, 0.66 * d], black);
  frame(body, [0.9 * w, 0.24 * h, 0.9 * d], 1, 0.12 * Math.min(w, d), c.base, 0.24 * h, [0, y0 + 0.62 * h, 0]);
  for (const s of [-1, 1]) light.box([s * 0.36 * w, y0 + 0.82 * h, s * 0.36 * d], [0.12 * w, 0.16 * h, 0.12 * d], c.light);
};

const floorPlate: Builder = ({ body, light }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const border = Math.min(0.12 * Math.min(w, d), 0.06);
  frame(body, [w, h, d], 1, border, darkSteel);
  light.box([0, -0.2 * h, 0], [w - 2 * border, 0.6 * h, d - 2 * border], c.light);
};

const cargoCrate: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  body.box([0, 0, 0], [0.9 * w, 0.9 * h, 0.9 * d], c.base);
  const e = 0.12 * Math.min(w, h, d);
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    body.box([a * (w - e) / 2, 0, b * (d - e) / 2], [e, h, e], c.dark);
    body.box([0, a * (h - e) / 2, b * (d - e) / 2], [w - 2 * e, e, e], c.dark);
    body.box([a * (w - e) / 2, b * (h - e) / 2, 0], [e, e, d - 2 * e], c.dark);
  }
  body.box([0, 0, 0], [0.3 * w, 0.12 * h, d * 0.94], hazard);
};

/** Terminal: the screen housing stands in the desk, leaning back, with the keyboard in front. */
const terminal: Builder = ({ body, light }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  body.box([0, y0 + 0.03 * h, 0], [0.8 * w, 0.06 * h, 0.8 * d], darkSteel);
  body.box([0, y0 + 0.3 * h, -0.08 * d], [0.5 * w, 0.48 * h, 0.5 * d], c.dark);
  body.box([0, y0 + 0.57 * h, 0], [w, 0.06 * h, d], c.base);
  body.frustum([0, y0 + 0.62 * h, 0.22 * d], [0.8 * w, 0.04 * h, 0.4 * d], [0.76 * w, 0.36 * d], black);
  const tilt = 0.32;
  // Screen leans back so its face (third axis) looks up towards the robot approaching from +Z.
  const axes: [Vec3, Vec3, Vec3] = [[1, 0, 0], [0, Math.cos(tilt), -Math.sin(tilt)], [0, Math.sin(tilt), Math.cos(tilt)]];
  // Screen extents follow the smallest dimension so the tilted box always stays in the entity box.
  const half: Vec3 = [0.34 * w, Math.min(0.2 * h, 0.3 * d), 0.07 * Math.min(d, h)];
  // Its lower edge is sunk in the desk top: nothing floats.
  const center: Vec3 = [0, y0 + 0.6 * h + 0.9 * half[1] * Math.cos(tilt), -0.2 * d];
  body.orientedBox(center, axes, half, c.base);
  const corner = (a: number, b: number): Vec3 => [0, 1, 2].map(k =>
    center[k]! + axes[0][k]! * a * 0.86 * half[0] + axes[1][k]! * b * 0.8 * half[1] + axes[2][k]! * (half[2] + skin)) as Vec3;
  light.quad(corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1), c.light, axes[2]);
};


/**
 * AGI-R console (concept « Terminal v2 »): olive chassis under a wide-toothed gear crown, cream
 * bezel around the CRT, two ears with 2 × 3 speaker holes, a shallow base carrying the red scan
 * camera on the left, the empty floppy slot in the centre and the power button on the right
 * (seen from the front, +Z). The screen picture itself is drawn at runtime (console-layout).
 */
const aiConsole: Builder = ({ body, light }, { size: [w, h, d] }) => {
  const olive = rgb('#7f8c2c');
  const oliveDark = rgb('#4f5a1c');
  const cream = rgb('#e9dcb0');
  const y0 = -h / 2;
  const front = d / 2;
  const screen = consoleScreenRect([w, h, d]);
  const [, cy] = screen.center;
  // Gear crown behind the screen housing: a disc and seven wide teeth over the top half.
  const crown = Math.min(0.36 * w, 0.32 * h);
  body.prism([0, cy, 0], 2, -0.45 * d, 0.1 * d, crown, 10, oliveDark);
  for (let i = 0; i < 7; i++) {
    const angle = Math.PI * (0.06 + 0.88 * i / 6);
    const axes: [Vec3, Vec3, Vec3] = [[Math.cos(angle), Math.sin(angle), 0], [-Math.sin(angle), Math.cos(angle), 0], [0, 0, 1]];
    const reach = Math.min(crown + 0.05 * h, h / 2 - cy - 0.01 * h, w / 2 - 0.01 * w);
    const tooth = 0.07 * Math.min(w, h);
    body.orientedBox([Math.cos(angle) * (reach - tooth), cy + Math.sin(angle) * (reach - tooth), -0.15 * d], axes, [tooth, 0.06 * Math.min(w, h), 0.28 * d], olive);
  }
  // CRT housing, cream bezel and dark recess (the dynamic screen sits just in front of it).
  body.box([0, cy, 0], [0.76 * w, 0.56 * h, 0.72 * d], olive);
  const bezel = 0.06 * Math.min(w, h);
  const opening: Vec3 = [screen.width + 2 * bezel, screen.height + 2 * bezel, 0.08 * d];
  frame(body, opening, 2, bezel, cream, opening[2], [0, cy, screen.center[2] - 0.02 * d]);
  body.box([0, cy, screen.center[2] - 0.05 * d], [screen.width, screen.height, 0.04 * d], black);
  // Ears with 2 × 3 speaker holes.
  for (const side of [-1, 1]) {
    const x = side * 0.43 * w;
    body.box([x, cy, 0.05 * d], [0.11 * w, 0.3 * h, 0.5 * d], olive);
    for (let row = 0; row < 3; row++) for (let col = 0; col < 2; col++) {
      body.box([x + (col - 0.5) * 0.04 * w, cy + (row - 1) * 0.07 * h, 0.3 * d + 0.006 * d], [0.022 * w, 0.03 * h, 0.012 * d], black);
    }
  }
  // Base: camera (left, -X), floppy slot (centre), power button (right, +X).
  body.frustum([0, y0 + 0.1 * h, 0], [0.96 * w, 0.2 * h, 0.94 * d], [0.9 * w, 0.88 * d], olive);
  const baseFront = front - 0.04 * d;
  const by = y0 + 0.1 * h;
  body.box([-0.3 * w, by, baseFront], [0.16 * w, 0.14 * h, 0.03 * d], darkSteel);
  body.prism([-0.3 * w, by, baseFront], 2, 0, 0.03 * d, 0.045 * Math.min(w, h), 8, rgb('#d22b2b'));
  for (const corner of [-1, 1]) body.box([-0.3 * w + corner * 0.065 * w, by + corner * 0.055 * h, baseFront + 0.016 * d], [0.02 * w, 0.02 * h, 0.006 * d], hazard);
  body.box([0, by, baseFront + 0.005 * d], [0.32 * w, 0.045 * h, 0.03 * d], black);
  body.prism([0.3 * w, by, baseFront], 2, 0, 0.02 * d, 0.06 * Math.min(w, h), 10, oliveDark);
  light.prism([0.3 * w, by, baseFront], 2, 0.02 * d, 0.035 * d, 0.035 * Math.min(w, h), 8, rgb('#7cff3a'));
};

/** 3.5-inch disk: the metal shutter wraps one edge, the label fills the other half. */
const floppy: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const lip = Math.min(skin, 0.02 * d, 0.1 * h);
  body.box([0, 0, -lip / 2], [w, 0.8 * h, d - lip], c.base);
  body.box([-0.06 * w, 0, 0.33 * d], [0.5 * w, h - 2 * lip, 0.34 * d], steel);
  body.face([-0.16 * w, 0, 0.33 * d], [0.14 * w, h, 0.24 * d], 1, 1, black);
  body.face([0, 0, -0.24 * d], [0.8 * w, 0.8 * h + 2 * lip, 0.48 * d], 1, 1, white);
  body.disc([0, -0.4 * h - lip, -0.02 * d], 1, 0.15 * Math.min(w, d), 8, steel, -1);
};

const exitHatch: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const border = 0.1 * Math.min(w, d);
  frame(body, [w, h, d], 1, border, hazard);
  body.box([0, -0.1 * h, 0], [w - 2 * border, 0.8 * h, d - 2 * border], darkSteel);
  const inner = w - 2 * border;
  for (let i = 0; i < 3; i++) {
    const x = -inner / 2 + (i + 0.5) * inner / 3;
    const m = Math.min(w, d);
    for (const side of [-1, 1]) {
      const angle = side * 0.6;
      body.orientedBox([x + side * 0.03 * m, 0.1 * h, 0], [[Math.cos(angle), 0, Math.sin(angle)], [0, 1, 0], [-Math.sin(angle), 0, Math.cos(angle)]],
        [0.08 * m, 0.4 * h, 0.12 * m], c.light);
    }
  }
};

const beacon: Builder = ({ body, light }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const r = 0.45 * Math.min(w, h);
  const y = 0.05 * h;
  body.box([0, -h / 2 + 0.08 * h, 0], [0.6 * w, 0.16 * h, d], darkSteel);
  body.prism([0, y, 0], 2, -0.5 * d + skin, 0.2 * d, r, 10, c.dark);
  light.prism([0, y, 0], 2, 0.2 * d, 0.36 * d, r * 0.96, 10, c.light);
  body.prism([0, y, 0], 2, 0.36 * d, 0.46 * d, r * 0.5, 10, white);
  body.prism([0, y, 0], 2, 0.46 * d, 0.5 * d, r * 0.22, 8, black);
};

const barrel: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const r = Math.min(w, d) / 2;
  // The shell ends inside the outer hoops, which stand on the floor and carry the lid.
  body.prism([0, 0, 0], 1, -0.46 * h, 0.46 * h, 0.94 * r, 10, c.base);
  for (const y of [-0.5, -0.05, 0.37]) body.prism([0, 0, 0], 1, y * h, (y + 0.1) * h, r, 10, c.dark);
  const lip = Math.min(2 * skin, 0.01 * h);
  body.prism([0, 0, 0], 1, 0.47 * h, 0.5 * h - lip, 0.8 * r, 10, darkSteel);
  body.prism([0.4 * r, 0, 0.2 * r], 1, 0.5 * h - lip, 0.5 * h, 0.12 * r, 6, steel);
};

const pillar: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const r = Math.min(w, d) / 2;
  body.box([0, -h / 2 + 0.04 * h, 0], [w, 0.08 * h, d], c.dark);
  body.prism([0, 0, 0], 1, -h / 2 + 0.08 * h, h / 2 - 0.08 * h, 0.82 * r, 8, c.base);
  body.box([0, h / 2 - 0.04 * h, 0], [w, 0.08 * h, d], c.dark);
  body.box([0, -h / 2 + 0.2 * h, 0], [0.9 * w, 0.04 * h, 0.9 * d], hazard);
};

function pipe(axis: Axis): Builder {
  return ({ body }, { size, color }) => {
    const c = shades(color);
    const [u, v] = ([0, 1, 2] as Axis[]).filter(k => k !== axis);
    const r = Math.min(size[u!], size[v!]) / 2;
    const L = size[axis];
    body.prism([0, 0, 0], axis, -L / 2, L / 2, 0.66 * r, 8, c.base);
    for (const f of [-0.42, 0, 0.42]) body.prism([0, 0, 0], axis, (f - 0.04) * L, (f + 0.04) * L, r, 8, c.dark);
  };
}

const shelf: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const post = 0.06 * Math.min(w, d);
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    body.box([x * (w - post) / 2, 0, z * (d - post) / 2], [post, h, post], darkSteel);
  }
  const boards = 4;
  for (let i = 0; i < boards; i++) {
    const y = -h / 2 + 0.06 * h + i * (0.88 * h) / (boards - 1);
    body.box([0, y, 0], [w - 2 * post, 0.03 * h, d - 2 * post], c.base);
    if (i < boards - 1) {
      const fill = [white, hazard, c.dark, wood][i]!;
      body.box([-0.2 * w + i * 0.12 * w, y + 0.09 * h, 0], [0.26 * w, 0.15 * h, 0.6 * d], fill);
    }
  }
};

/** Workbench: the drawer unit hangs under the top; a steel plate is let into it. */
const workbench: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const y0 = -h / 2;
  const lip = Math.min(skin, 0.01 * h);
  body.box([0, y0 + 0.96 * h - lip / 2, 0], [w, 0.08 * h - lip, d], wood);
  const leg = 0.07 * Math.min(w, d);
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    body.box([x * (w / 2 - leg), y0 + 0.46 * h, z * (d / 2 - leg)], [leg, 0.92 * h, leg], c.dark);
  }
  body.box([0, y0 + 0.18 * h, 0], [w - 2 * leg, 0.04 * h, d - 2 * leg], c.base);
  put(body, [0.12, 0.42], [0.72, 0.92], [-0.05, 0.42], c.base);
  put(body, [0.14, 0.4], [0.75, 0.89], [0.42, 0.44], c.light);
  put(body, [0.22, 0.32], [0.8, 0.84], [0.44, 0.47], steel);
  body.face([-0.28 * w, h / 2 - 0.02 * h, -0.1 * d], [0.22 * w, 0.04 * h, 0.3 * d], 1, 1, steel);
};

const locker: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  body.box([0, 0, -0.02 * d], [w, h, 0.96 * d], c.base);
  body.box([0, 0.02 * h, 0.48 * d], [0.02 * w, 0.92 * h, 0.04 * d], c.dark);
  for (const x of [-0.25, 0.25]) {
    for (let i = 0; i < 4; i++) body.box([x * w, 0.32 * h + i * 0.04 * h, 0.48 * d], [0.3 * w, 0.015 * h, 0.04 * d], c.dark);
    body.box([x * w + (x < 0 ? 0.18 : -0.18) * w, 0, 0.48 * d], [0.03 * w, 0.1 * h, 0.04 * d], steel);
  }
  body.box([0, -h / 2 + 0.03 * h, 0.48 * d], [w, 0.06 * h, 0.04 * d], darkSteel);
};

/** Server rack: unit fronts just short of the box, status LEDs proud of them. */
const serverRack: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  body.box([0, 0, -0.03 * d], [w, h, 0.94 * d], darkSteel);
  const units = 8;
  const lip = Math.min(2 * skin, 0.01 * d);
  for (let i = 0; i < units; i++) {
    const y = -h / 2 + (i + 0.5) * h / units;
    body.box([0, y, 0.47 * d - lip / 2], [0.88 * w, 0.8 * h / units, 0.06 * d - lip], i % 3 === 0 ? c.dark : black);
    body.face([0.32 * w, y, 0.49 * d], [0.08 * w, 0.2 * h / units, 0.02 * d], 2, 1, i % 2 ? rgb('#5df08f') : c.light);
    body.face([0.2 * w, y, 0.49 * d], [0.04 * w, 0.2 * h / units, 0.02 * d], 2, 1, i % 3 ? rgb('#5df08f') : hazard);
  }
};

const vent: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const thin = ([0, 1, 2] as Axis[]).reduce((a, b) => size[b] < size[a] ? b : a);
  const [u, v] = ([0, 1, 2] as Axis[]).filter(k => k !== thin) as [Axis, Axis];
  const bar = 0.1 * Math.min(size[u], size[v]);
  frame(body, size, thin, bar, c.dark);
  const slats = 6;
  const inner = size[v] - 2 * bar;
  for (let i = 0; i < slats; i++) {
    const center: Vec3 = [0, 0, 0];
    center[v] = -inner / 2 + (i + 0.5) * inner / slats;
    const slat: Vec3 = [0, 0, 0];
    slat[u] = size[u] - 2 * bar;
    slat[v] = 0.45 * inner / slats;
    slat[thin] = 0.7 * size[thin];
    body.box(center, slat, i % 2 ? c.base : steel);
  }
  const back: Vec3 = [0, 0, 0];
  back[u] = size[u] - 2 * bar;
  back[v] = inner;
  back[thin] = 0.2 * size[thin];
  body.box(along(thin, -0.38 * size[thin]), back, black);
};

const cableReel: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const axis = ([0, 2] as Axis[]).reduce((a, b) => size[b] < size[a] ? b : a);
  const r = Math.min(size[1], size[axis === 0 ? 2 : 0]) / 2;
  const t = size[axis];
  for (const s of [-1, 1]) body.prism([0, 0, 0], axis, s * 0.5 * t, s * 0.38 * t, r, 10, wood);
  body.prism([0, 0, 0], axis, -0.38 * t, 0.38 * t, 0.72 * r, 10, c.base);
  body.prism([0, 0, 0], axis, -0.4 * t, 0.4 * t, 0.2 * r, 6, darkSteel);
};

/** Traffic cone with its two white reflective bands. */
const trafficCone: Builder = ({ body }, { size: [w, h, d] }) => {
  const r = Math.min(w, d) / 2;
  const orange = rgb('#f07a2a');
  body.box([0, -h / 2 + 0.04 * h, 0], [w, 0.08 * h, d], black);
  const levels = [0.08, 0.32, 0.44, 0.58, 0.7, 1];
  const radius = (level: number) => (0.7 - 0.62 * (level - 0.08) / 0.92) * r;
  for (let i = 0; i + 1 < levels.length; i++) {
    const [low, high] = [levels[i]!, levels[i + 1]!];
    body.prism([0, 0, 0], 1, (low - 0.5) * h, (high - 0.5) * h, radius(low), 8, i % 2 ? white : orange, radius(high));
  }
};

const toolbox: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  // The front stops just short of the latch.
  body.box([0, y0 + 0.3 * h, -skin / 2], [w, 0.6 * h, d - skin], c.base);
  body.frustum([0, y0 + 0.7 * h, -skin / 2], [w, 0.2 * h, d - skin], [0.86 * w, 0.8 * d], c.dark);
  for (const x of [-0.3, 0.3]) body.box([x * w, y0 + 0.86 * h, 0], [0.06 * w, 0.12 * h, 0.1 * d], steel);
  body.box([0, y0 + 0.96 * h, 0], [0.66 * w, 0.08 * h, 0.1 * d], black);
  body.face([0, y0 + 0.4 * h, 0.49 * d], [0.14 * w, 0.12 * h, 0.02 * d], 2, 1, steel);
};

const girder: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const axis = ([0, 1, 2] as Axis[]).reduce((a, b) => size[b] > size[a] ? b : a);
  const [u, v] = planar(size, axis);
  const flange: Vec3 = [...size];
  flange[v] = 0.16 * size[v];
  for (const s of [-1, 1]) body.box(along(v, s * 0.42 * size[v]), flange, c.base);
  const web: Vec3 = [...size];
  web[u] = 0.18 * size[u];
  web[v] = 0.68 * size[v];
  body.box([0, 0, 0], web, c.dark);
};

const table: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  body.box([0, h / 2 - 0.04 * h, 0], [w, 0.08 * h, d], c.base);
  body.box([0, h / 2 - 0.1 * h, 0], [0.9 * w, 0.04 * h, 0.9 * d], c.dark);
  const leg = 0.06 * Math.min(w, d);
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    body.box([x * (w / 2 - 1.5 * leg), -0.04 * h, z * (d / 2 - 1.5 * leg)], [leg, 0.92 * h, leg], darkSteel);
  }
};

/** Chair: the rear legs carry on upwards as the posts of the backrest. */
const chair: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const leg = 0.08 * Math.min(w, d);
  const [lx, lz] = [leg / w, leg / d];
  for (const x of [-1, 1]) {
    body.box([x * (w / 2 - leg), -0.265 * h, -(d / 2 - leg)], [leg, 0.47 * h, leg], darkSteel);
    body.box([x * (w / 2 - leg), 0, d / 2 - leg], [leg, h, leg], darkSteel);
  }
  put(body, [-0.5, 0.5], [0.47, 0.53], [-0.5, 0.5], c.base);
  // Backrest and lower rail, held between the two posts.
  put(body, [-0.5 + lx, 0.5 - lx], [0.66, 0.97], [0.5 - 1.3 * lz, 0.5 - 0.7 * lz], c.base);
  put(body, [-0.5 + lx, 0.5 - lx], [0.56, 0.6], [0.5 - 1.2 * lz, 0.5 - 0.8 * lz], c.dark);
};

const ladder: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const thin: Axis = size[0] < size[2] ? 0 : 2;
  const wide: Axis = thin === 0 ? 2 : 0;
  const rail = 0.1 * size[wide];
  for (const s of [-1, 1]) {
    const rails: Vec3 = [0, 0, 0];
    rails[wide] = rail;
    rails[1] = size[1];
    rails[thin] = size[thin];
    body.box(along(wide, s * (size[wide] - rail) / 2), rails, c.base);
  }
  const rungs = Math.max(3, Math.min(10, Math.round(size[1] / 0.3)));
  for (let i = 0; i < rungs; i++) {
    const rung: Vec3 = [0, 0, 0];
    rung[wide] = size[wide] - 2 * rail;
    rung[1] = 0.035 * size[1] / rungs * 6;
    rung[thin] = 0.5 * size[thin];
    body.box([0, -size[1] / 2 + (i + 0.5) * size[1] / rungs, 0], rung, steel);
  }
};

const deskLamp: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  const r = Math.min(w, d) / 2;
  body.prism([0, 0, 0], 1, y0, y0 + 0.08 * h, 0.8 * r, 8, darkSteel);
  body.box([0, y0 + 0.4 * h, 0], [0.08 * w, 0.64 * h, 0.08 * d], steel);
  body.frustum([0, y0 + 0.82 * h, 0.1 * d], [0.9 * w, 0.24 * h, 0.7 * d], [0.4 * w, 0.3 * d], c.base);
  body.prism([0, 0, 0.1 * d], 1, y0 + 0.66 * h, y0 + 0.72 * h, 0.22 * r, 6, rgb('#fff2b0'));
};

/** Screen: a bezel around a recessed panel left blank, ready to show an image or a text. */
const monitor: Builder = ({ body, light }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  const bar = 0.05 * Math.min(w, h);
  body.box([0, y0 + 0.03 * h, 0], [0.5 * w, 0.06 * h, 0.8 * d], darkSteel);
  body.box([0, y0 + 0.2 * h, -0.1 * d], [0.1 * w, 0.3 * h, 0.2 * d], darkSteel);
  body.box([0, y0 + 0.66 * h, -0.1 * d], [w, 0.68 * h, 0.3 * d], c.dark);
  frame(body, [w, 0.68 * h, 0.1 * d], 2, bar, c.base, 0.1 * d, [0, y0 + 0.66 * h, 0.1 * d]);
  light.face([0, y0 + 0.66 * h, 0.05 * d], [w - 2 * bar, 0.68 * h - 2 * bar, 2 * skin], 2, 1, rgb('#17324a'));
};

const keypad: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const thin = ([0, 1, 2] as Axis[]).reduce((a, b) => size[b] < size[a] ? b : a);
  const [u, v] = ([0, 1, 2] as Axis[]).filter(k => k !== thin) as [Axis, Axis];
  const plate: Vec3 = [...size];
  plate[thin] = 0.6 * size[thin];
  body.box(along(thin, -0.2 * size[thin]), plate, darkSteel);
  for (let row = 0; row < 4; row++) for (let col = 0; col < 3; col++) {
    const center: Vec3 = [0, 0, 0];
    center[u] = (col - 1) * 0.26 * size[u];
    center[v] = (1.5 - row) * 0.2 * size[v];
    center[thin] = 0.3 * size[thin];
    const key: Vec3 = [0, 0, 0];
    key[u] = 0.2 * size[u];
    key[v] = 0.14 * size[v];
    key[thin] = 0.4 * size[thin];
    body.box(center, key, row === 3 && col !== 1 ? c.light : steel);
  }
};

/** Fan: pitched blades widening towards the tip, on a hub held by a cross brace in its frame. */
const fan: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const axis = ([0, 1, 2] as Axis[]).reduce((a, b) => size[b] < size[a] ? b : a);
  const [u, v] = planar(size, axis);
  const R = Math.min(size[u], size[v]) / 2;
  const t = size[axis];
  const bar = 0.08 * Math.min(size[u], size[v]);
  frame(body, [...size], axis, bar, darkSteel);
  // Motor cross at the back, hub through it.
  for (const spoke of [u, v]) {
    const brace: Vec3 = [0, 0, 0];
    brace[spoke] = size[spoke] - 2 * bar;
    brace[spoke === u ? v : u] = 0.12 * R;
    brace[axis] = 0.12 * t;
    body.box(along(axis, -0.36 * t), brace, darkSteel);
  }
  body.prism([0, 0, 0], axis, -0.46 * t, 0.3 * t, 0.24 * R, 8, steel);
  // Four broad paddles at rest on the diagonals: narrow at the hub, widest at two thirds, rounded
  // tip, swept and pitched at a constant angle (each face stays flat).
  const stations = [[0.16, 0.11, 0], [0.58, 0.34, 0.05], [0.82, 0.2, 0.1]] as const;
  const pitch = 0.22 * t / (0.34 * R);
  for (let i = 0; i < 4; i++) {
    const angle = Math.PI / 4 + i * Math.PI / 2;
    const point = (station: readonly [number, number, number], edge: number, skinSide: number): Vec3 => {
      const [reach, chord, sweep] = station;
      const across = (sweep + edge * chord) * R;
      const p: Vec3 = [0, 0, 0];
      p[u] = Math.cos(angle) * reach * R - Math.sin(angle) * across;
      p[v] = Math.sin(angle) * reach * R + Math.cos(angle) * across;
      p[axis] = pitch * edge * chord * R + skinSide * 0.035 * t;
      return p;
    };
    for (let k = 0; k < 2; k++) {
      // Corner index: outer station (1), trailing edge (2), back skin (4).
      body.hexahedron(Array.from({ length: 8 }, (_, index) =>
        point(stations[k + (index & 1)]!, index & 2 ? 1 : -1, index & 4 ? -1 : 1)), c.light);
    }
  }
};

const generator: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  body.box([0, y0 + 0.05 * h, 0], [w, 0.1 * h, d], darkSteel);
  body.box([0, y0 + 0.5 * h, 0], [0.86 * w, 0.8 * h, 0.86 * d], c.base);
  for (let i = 0; i < 5; i++) body.box([-0.3 * w + i * 0.15 * w, y0 + 0.5 * h, 0], [0.04 * w, 0.82 * h, 0.9 * d], c.dark);
  body.box([0.3 * w, y0 + 0.6 * h, 0.45 * d - skin / 2], [0.2 * w, 0.3 * h, 0.1 * d - skin], black);
  body.face([0.3 * w, y0 + 0.66 * h, 0.48 * d], [0.12 * w, 0.06 * h, 0.04 * d], 2, 1, hazard);
  body.prism([-0.32 * w, 0, -0.3 * d], 1, y0 + 0.9 * h, y0 + h, 0.1 * Math.min(w, d), 6, darkSteel);
};

const tank: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const r = Math.min(w, d) / 2;
  const y0 = -h / 2;
  for (const x of [-1, 1]) for (const z of [-1, 1]) body.box([x * 0.5 * r, y0 + 0.06 * h, z * 0.5 * r], [0.12 * r, 0.12 * h, 0.12 * r], darkSteel);
  body.prism([0, 0, 0], 1, y0 + 0.12 * h, y0 + 0.82 * h, 0.96 * r, 10, c.base);
  body.prism([0, 0, 0], 1, y0 + 0.82 * h, y0 + 0.96 * h, 0.96 * r, 10, c.dark, 0.5 * r);
  body.prism([0, 0, 0], 1, y0 + 0.96 * h, y0 + h, 0.2 * r, 6, steel);
  for (const f of [0.3, 0.6]) body.prism([0, 0, 0], 1, y0 + f * h, y0 + (f + 0.04) * h, r, 10, c.dark);
  body.box([0, y0 + 0.45 * h, 0.96 * r - 0.02 * r], [0.3 * r, 0.12 * h, 0.06 * r], hazard);
};

/** Valve: an octagonal handwheel of mitred segments on two crossed spokes, over the valve body. */
const valve: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const axis = ([0, 1, 2] as Axis[]).reduce((a, b) => size[b] < size[a] ? b : a);
  const [u, v] = planar(size, axis);
  const R = Math.min(size[u], size[v]) / 2;
  const t = size[axis];
  body.prism([0, 0, 0], axis, -0.5 * t, 0, 0.34 * R, 8, darkSteel);
  body.prism([0, 0, 0], axis, 0, 0.5 * t, 0.14 * R, 6, steel);
  const sides = 8;
  const corner = (index: number, radius: number, level: number): Vec3 => {
    const angle = (index + 0.5) * 2 * Math.PI / sides;
    const point: Vec3 = [0, 0, 0];
    point[u] = Math.cos(angle) * radius;
    point[v] = Math.sin(angle) * radius;
    point[axis] = level;
    return point;
  };
  for (let i = 0; i < sides; i++) {
    // Corner index: outer edge (1), next corner of the octagon (2), front (4).
    body.hexahedron(Array.from({ length: 8 }, (_, index) =>
      corner(i + (index & 2 ? 1 : 0), index & 1 ? R : 0.78 * R, (index & 4 ? 0.46 : 0.2) * t)), c.base);
  }
  for (const spoke of [u, v]) {
    const bar: Vec3 = [0, 0, 0];
    bar[spoke] = 1.5 * R;
    bar[spoke === u ? v : u] = 0.14 * R;
    bar[axis] = 0.12 * t;
    body.box(along(axis, 0.33 * t), bar, c.dark);
  }
};

/** Sign: a blank board on a post, framed, ready to show a text or an image on either side. */
const sign: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  const rim = 0.06 * Math.min(w, h);
  body.box([0, y0 + 0.02 * h, 0], [0.6 * w, 0.04 * h, d], darkSteel);
  body.box([0, y0 + 0.28 * h, 0], [0.06 * w, 0.48 * h, 0.3 * d], steel);
  body.box([0, y0 + 0.75 * h, 0], [w, 0.5 * h, 0.5 * d - 2 * skin], c.base);
  for (const side of [-1, 1] as const) body.face([0, y0 + 0.75 * h, 0], [w - 2 * rim, 0.5 * h - 2 * rim, 0.5 * d], 2, side, white);
};

const cableTray: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const axis: Axis = size[0] >= size[2] ? 0 : 2;
  const cross: Axis = axis === 0 ? 2 : 0;
  const plate: Vec3 = [...size];
  plate[1] = 0.12 * size[1];
  plate[cross] = 0.84 * size[cross];
  body.box([0, -0.44 * size[1], 0], plate, steel);
  for (const s of [-1, 1]) {
    const side: Vec3 = [...size];
    side[cross] = 0.08 * size[cross];
    side[1] = 0.6 * size[1];
    body.box(along(cross, s * 0.46 * size[cross], [0, -0.2 * size[1], 0]), side, darkSteel);
  }
  const colors = [c.base, rgb('#c4473a'), rgb('#2f7f74')];
  colors.forEach((cable, i) => {
    const center = along(cross, (i - 1) * 0.26 * size[cross], [0, -0.2 * size[1], 0]);
    body.prism(center, axis, -0.48 * size[axis], 0.48 * size[axis], 0.12 * Math.min(size[cross], size[1]), 6, cable);
  });
};

/** Pallet: deck boards, three stringer boards across them, nine blocks. */
const pallet: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const put = fitted(size);
  for (let i = 0; i < 5; i++) put(body, [-0.5, 0.5], [0.8, 1], [-0.5 + (i + 0.15) / 5, -0.5 + (i + 0.85) / 5], c.base);
  for (const x of [-0.43, 0, 0.43]) {
    put(body, [x - 0.07, x + 0.07], [0.64, 0.8], [-0.5, 0.5], c.light);
    for (const z of [-0.42, 0, 0.42]) put(body, [x - 0.07, x + 0.07], [0, 0.64], [z - 0.08, z + 0.08], c.dark);
  }
};

/** Wedge cut in bands along the slope: anti-slip stripes without leaving the entity box. */
const ramp: Builder = ({ body }, { size, color, slope = '+z' }) => {
  const c = shades(color);
  const axis: Axis = slope[1] === 'x' ? 0 : 2;
  const rising = slope[0] === '+' ? 1 : -1;
  const [w, h, d] = size;
  const run = size[axis];
  const bands = 8;
  for (let band = 0; band < bands; band++) {
    const a = band / bands;
    const b = (band + 1) / bands;
    // Positions along the slope axis, from the low edge, and their surface heights.
    const at = (t: number) => (t - 0.5) * run * rising;
    const corners: Vec3[] = [];
    for (let index = 0; index < 8; index++) {
      const far = (index & 1) !== 0;
      const high = (index & 2) !== 0;
      const side = (index & 4) !== 0 ? 0.5 : -0.5;
      const t = far ? b : a;
      const corner: Vec3 = [0, high ? -h / 2 + t * h : -h / 2, 0];
      corner[axis] = at(t);
      corner[axis === 0 ? 2 : 0] = side * (axis === 0 ? d : w);
      corners.push(corner);
    }
    const tone = band === 0 || band === bands - 1 ? hazard : band % 2 ? c.base : c.dark;
    body.hexahedron(corners, tone);
  }
};

/**
 * Stairs: one block per tread, from the floor to its top, with a dark nosing on each tread
 * edge (read from afar as steps). Same tread count as the walking surface (risers of 6 cm).
 */
const stairs: Builder = ({ body }, { size, color, slope = '+z' }) => {
  const c = shades(color);
  const axis: Axis = slope[1] === 'x' ? 0 : 2;
  const rising = slope[0] === '+' ? 1 : -1;
  const [w, h, d] = size;
  const run = size[axis];
  const across = axis === 0 ? d : w;
  // Every riser drawn up to 48 steps (2.9 m); the nosing only while it fits the triangle budget.
  const steps = Math.min(48, Math.max(1, Math.ceil(h / 0.06 - 1e-9)));
  const nosing = steps <= 24;
  for (let step = 0; step < steps; step++) {
    // Tread `step` covers the run from step/steps to (step + 1)/steps, at height (step + 1)/steps.
    const top = (step + 1) / steps * h;
    // The tread lies just under its painted nosing stripe: no shared plane.
    const lip = Math.min(skin, 0.1 * h / steps);
    const centre: Vec3 = [0, -h / 2 + (top - lip) / 2, 0];
    centre[axis] = ((step + 0.5) / steps - 0.5) * run * rising;
    const extent: Vec3 = [0, top - lip, 0];
    extent[axis] = run / steps;
    extent[axis === 0 ? 2 : 0] = across;
    body.box(centre, extent, step % 2 ? c.base : c.light);
    if (!nosing && step < steps - 1) continue;
    const nose: Vec3 = [0, -h / 2 + top - 0.006, 0];
    nose[axis] = centre[axis]! - rising * (run / steps) * 0.42;
    const noseSize: Vec3 = [0, 0.012, 0];
    noseSize[axis] = (run / steps) * 0.16;
    noseSize[axis === 0 ? 2 : 0] = across * 0.98;
    body.face(nose, noseSize, 1, 1, step === steps - 1 ? hazard : c.dark);
  }
};

const platformPlate: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const border = Math.min(0.08, 0.1 * Math.min(w, d));
  body.box([0, -0.1 * h, 0], [w, 0.8 * h, d], c.dark);
  body.box([0, 0.4 * h, 0], [w - 2 * border, 0.2 * h, d - 2 * border], c.base);
  for (const s of [-1, 1]) {
    body.box([s * (w - border) / 2, 0.4 * h, 0], [border, 0.2 * h, d], hazard);
    body.box([0, 0.4 * h, s * (d - border) / 2], [w - 2 * border, 0.2 * h, border], hazard);
  }
};

const platformBlock: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const trim = Math.min(0.06, 0.12 * Math.min(w, h, d));
  // Body up to just below the top; raised grip strips and corner posts reach the top face.
  body.box([0, -trim / 4 + skin / 2, 0], [w - 2 * skin, h - trim / 2 - skin, d - 2 * skin], c.base);
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    body.box([a * (w - trim) / 2, 0, b * (d - trim) / 2], [trim, h, trim], c.dark);
  }
  const lines = 4;
  for (let i = 0; i < lines; i++) {
    body.box([-w / 2 + trim + (i + 0.5) * (w - 2 * trim) / lines, h / 2 - trim / 4, 0], [0.04 * w, trim / 2, d - 2 * trim], c.light);
  }
};

/** Lift deck: hazard border all round and two chevrons pointing up the shaft. */
const liftPlatform: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const border = Math.min(0.07, 0.12 * Math.min(w, d));
  body.box([0, -0.15 * h, 0], [w, 0.7 * h, d], darkSteel);
  // Deck and border share one level; the chevrons are painted just above it.
  const lip = Math.min(skin, 0.05 * h);
  const top = 0.3 * h - lip;
  const y = 0.2 * h + top / 2;
  body.box([0, y, 0], [w - 2 * border, top, d - 2 * border], c.base);
  const stripes = 6;
  for (const s of [-1, 1]) {
    for (let i = 0; i < stripes; i++) {
      const color = i % 2 ? black : hazard;
      body.box([-w / 2 + (i + 0.5) * w / stripes, y, s * (d - border) / 2], [w / stripes, top, border], color);
      body.box([s * (w - border) / 2, y, -d / 2 + border + (i + 0.5) * (d - 2 * border) / stripes], [border, top, (d - 2 * border) / stripes], color);
    }
  }
  for (const z of [-0.18, 0.12]) {
    for (const side of [-1, 1]) {
      const angle = side * 0.75;
      const [u, v] = [0.12 * Math.min(w, d), 0.03 * Math.min(w, d)];
      const corner = (a: number, b: number): Vec3 =>
        [side * 0.08 * w + a * u * Math.cos(angle) - b * v * Math.sin(angle), h / 2, z * d + a * u * Math.sin(angle) + b * v * Math.cos(angle)];
      body.quad(corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1), c.light, [0, 1, 0]);
    }
  }
};

const warm = rgb('#fff2b0');

const lampBulb: Builder = ({ body, light }, { size: [w, h, d], color }) => {
  const r = Math.min(w, d) / 2;
  body.box([0, h / 2 - 0.03 * h, 0], [0.5 * w, 0.06 * h, 0.5 * d], darkSteel);
  body.box([0, 0.2 * h, 0], [0.05 * w, 0.5 * h, 0.05 * d], black);
  body.prism([0, 0, 0], 1, -0.1 * h, -0.05 * h, 0.35 * r, 8, steel);
  light.prism([0, 0, 0], 1, -0.5 * h, -0.1 * h, 0.75 * r, 8, rgb(color, 1.2), 0.4 * r);
};

const lampCeiling: Builder = ({ body, light }, { size: [w, h, d] }) => {
  body.box([0, 0.2 * h, 0], [w, 0.6 * h, d], darkSteel);
  frame(body, [w, 0.4 * h, d], 1, 0.08 * Math.min(w, d), steel, 0.4 * h, [0, -0.3 * h, 0]);
  light.box([0, -0.3 * h, 0], [w - 0.16 * Math.min(w, d), 0.4 * h, d - 0.16 * Math.min(w, d)], warm);
};

const lampWall: Builder = ({ body, light }, { size: [w, h, d], color }) => {
  const c = shades(color);
  body.box([0, 0, -0.45 * d], [0.6 * w, h, 0.1 * d], darkSteel);
  body.box([0, -0.1 * h, -0.15 * d], [0.12 * w, 0.12 * h, 0.5 * d], steel);
  body.frustum([0, 0.1 * h, 0.2 * d], [w, 0.5 * h, 0.6 * d], [0.6 * w, 0.4 * d], c.base);
  light.box([0, -0.2 * h, 0.2 * d], [0.8 * w, 0.1 * h, 0.5 * d], warm);
};

const lampFloor: Builder = ({ body, light }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const r = Math.min(w, d) / 2;
  body.prism([0, 0, 0], 1, -h / 2, -h / 2 + 0.03 * h, 0.8 * r, 8, darkSteel);
  body.prism([0, 0, 0], 1, -h / 2 + 0.03 * h, 0.3 * h, 0.08 * r, 6, steel);
  body.prism([0, 0, 0], 1, 0.3 * h, h / 2, r, 8, c.base, 0.55 * r);
  light.prism([0, 0, 0], 1, 0.29 * h, 0.31 * h, 0.9 * r, 8, warm);
};

/** Spotlight: the lamp is held by two pins in a U-shaped yoke bolted to the base. */
const lampSpot: Builder = ({ body, light }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const r = 0.45 * Math.min(w, h);
  put(body, [-0.3, 0.3], [0, 0.16], [-0.15, 0.35], darkSteel);
  put(body, [-0.5, 0.5], [0.16, 0.2], [0.025, 0.175], steel);
  for (const s of [-1, 1]) {
    put(body, s < 0 ? [-0.5, -0.42] : [0.42, 0.5], [0.16, 0.64], [0.025, 0.175], steel);
    body.box([s * (0.42 * w + 0.8 * r) / 2, 0.05 * h, 0.1 * d], [0.42 * w - 0.8 * r + 0.06 * w, 0.1 * h, 0.1 * d], black);
  }
  body.prism([0, 0.05 * h, 0], 2, 0.5 * d, -0.35 * d, 0.85 * r, 8, c.base);
  body.prism([0, 0.05 * h, 0], 2, -0.35 * d, -0.45 * d, r, 8, black);
  light.prism([0, 0.05 * h, 0], 2, -0.45 * d, -0.5 * d, 0.8 * r, 8, warm);
};

const lampStrip: Builder = ({ body, light }, { size }) => {
  const axis: Axis = size[0] >= size[2] ? 0 : 2;
  const housing: Vec3 = [...size];
  housing[1] = 0.5 * size[1];
  body.box([0, 0.25 * size[1], 0], housing, darkSteel);
  const tube: Vec3 = [...size];
  tube[axis] = 0.94 * size[axis];
  tube[1] = 0.5 * size[1];
  tube[axis === 0 ? 2 : 0] = 0.6 * size[axis === 0 ? 2 : 0];
  light.box([0, -0.25 * size[1], 0], tube, warm);
};

const lightSensor: Builder = ({ body, light }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const r = Math.min(w, d) / 2;
  body.frustum([0, -0.3 * h, 0], [w, 0.4 * h, d], [0.8 * w, 0.8 * d], darkSteel);
  body.prism([0, 0, 0], 1, -0.1 * h, 0.05 * h, 0.7 * r, 8, c.dark);
  light.prism([0, 0, 0], 1, 0.05 * h, h / 2, 0.65 * r, 8, c.light, 0.25 * r);
};

// ---- Kit lot 4: rooms of a human building — office, break room, living room, storage (front +Z). ----

const desk: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  body.box([0, h / 2 - 0.03 * h, 0], [w, 0.06 * h, d], c.base);
  // Drawer block on the right, a panel leg on the left, a modesty panel at the back: the robot passes under.
  body.box([0.33 * w, y0 + 0.47 * h, 0], [0.3 * w, 0.88 * h, 0.92 * d], c.light);
  for (let i = 0; i < 3; i++) body.box([0.33 * w, y0 + (0.17 + i * 0.28) * h, 0.47 * d], [0.05 * w, 0.025 * h, 0.03 * d], darkSteel);
  body.box([-0.47 * w, y0 + 0.47 * h, 0], [0.04 * w, 0.94 * h, 0.92 * d], c.light);
  body.box([-0.07 * w, y0 + 0.72 * h, -0.44 * d], [0.76 * w, 0.4 * h, 0.03 * d], c.dark);
};

/** Office chair: star base, gas column, seat, a spine holding the backrest and armrests on their posts. */
const officeChair: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const y0 = -h / 2;
  const r = 0.48 * Math.min(w, d);
  for (let i = 0; i < 5; i++) {
    const a = i * 2 * Math.PI / 5;
    const along: Vec3 = [Math.sin(a), 0, Math.cos(a)];
    body.orientedBox([along[0] * r / 2, y0 + 0.025 * h, along[2] * r / 2], [along, [0, 1, 0], [along[2], 0, -along[0]]], [r / 2, 0.025 * h, 0.07 * r], darkSteel);
  }
  body.prism([0, 0, 0], 1, y0 + 0.05 * h, y0 + 0.44 * h, 0.09 * r, 6, steel);
  put(body, [-0.45, 0.45], [0.44, 0.52], [-0.42, 0.45], c.base);
  put(body, [-0.07, 0.07], [0.46, 0.72], [-0.48, -0.4], black);
  put(body, [-0.4, 0.4], [0.6, 0.98], [-0.46, -0.36], c.base);
  for (const side of [-1, 1]) {
    const x: [number, number] = side < 0 ? [-0.47, -0.42] : [0.42, 0.47];
    put(body, x, [0.48, 0.66], [-0.02, 0.06], black);
    put(body, side < 0 ? [-0.49, -0.4] : [0.4, 0.49], [0.66, 0.7], [-0.2, 0.26], black);
  }
};

/** Printer: a stack of blank paper stands in the rear feeder, printed sheets come out on the front tray. */
const printer: Builder = ({ body, light }, { size }) => {
  const put = fitted(size);
  const [w, h, d] = size;
  const [shell, cover] = [rgb('#d9dde0'), rgb('#9aa3a8')];
  put(body, [-0.5, 0.5], [0, 0.62], [-0.5, 0.26], shell);
  put(body, [-0.46, 0.46], [0.62, 0.7], [-0.3, 0.22], cover);
  // Rear feeder: a back rest and the paper stack going down into the machine.
  put(body, [-0.4, 0.4], [0.5, 1], [-0.48, -0.42], cover);
  put(body, [-0.33, 0.33], [0.5, 0.95], [-0.42, -0.34], white);
  // Front: the slot, the tray under it and the printed sheets lying on the tray.
  body.face([0, -0.2 * h, 0.26 * d], [0.72 * w, 0.1 * h, 2 * skin], 2, 1, black);
  put(body, [-0.38, 0.38], [0.18, 0.23], [0.1, 0.5], darkSteel);
  put(body, [-0.31, 0.31], [0.23, 0.26], [0.1, 0.46], white);
  light.face([0.4 * w, 0.04 * h, 0.26 * d], [0.06 * w, 0.06 * h, 2 * skin], 2, 1, rgb('#5bd16b'));
};

/** Water cooler: a cabinet with a dispensing alcove and two taps, under an upturned bottle. */
const waterCooler: Builder = ({ body }, { size }) => {
  const put = fitted(size);
  const [w, h, d] = size;
  const y0 = -h / 2;
  const r = 0.5 * Math.min(w, d);
  put(body, [-0.5, 0.5], [0, 0.36], [-0.5, 0.5], white);
  put(body, [-0.5, 0.5], [0.36, 0.52], [-0.5, 0.2], white);
  put(body, [-0.5, 0.5], [0.52, 0.62], [-0.5, 0.5], white);
  body.face([0, y0 + 0.36 * h, 0.35 * d], [0.7 * w, 2 * skin, 0.24 * d], 1, 1, darkSteel);
  for (const [x, tap] of [[-0.16, '#2a7de1'], [0.16, '#d1495b']] as const) put(body, [x - 0.05, x + 0.05], [0.46, 0.52], [0.2, 0.34], rgb(tap));
  // The bottle stands neck down in a collar: neck, shoulder, body, rounded base.
  const levels: [number, number][] = [[0.62, 0.72], [0.65, 0.3], [0.7, 0.3], [0.78, 0.84], [0.96, 0.84], [1, 0.62]];
  for (let i = 0; i + 1 < levels.length; i++) {
    const [low, from] = levels[i]!;
    const [high, to] = levels[i + 1]!;
    body.prism([0, 0, 0], 1, y0 + low * h, y0 + high * h, from * r, 8, i === 0 ? darkSteel : glass, i === 0 ? from * r : to * r);
  }
};

/** Coat stand: a round foot, a pole and four hooks rising from its top. */
const coatRack: Builder = ({ body }, { size: [w, h, d] }) => {
  const y0 = -h / 2;
  const r = 0.5 * Math.min(w, d);
  body.prism([0, 0, 0], 1, y0, y0 + 0.025 * h, 0.8 * r, 8, darkSteel, 0.7 * r);
  body.prism([0, 0, 0], 1, y0 + 0.025 * h, y0 + 0.96 * h, 0.08 * r, 6, wood);
  body.prism([0, 0, 0], 1, y0 + 0.96 * h, y0 + h, 0.14 * r, 6, rgb('#6e5033'), 0.06 * r);
  const rise = 0.6;
  const reach = Math.min(1.05 * r, 0.14 * h);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4;
    const out: Vec3 = [Math.sin(a) * Math.cos(rise), Math.sin(rise), Math.cos(a) * Math.cos(rise)];
    const flat: Vec3 = [Math.cos(a), 0, -Math.sin(a)];
    const up: Vec3 = [-Math.sin(a) * Math.sin(rise), Math.cos(rise), -Math.cos(a) * Math.sin(rise)];
    body.orientedBox([out[0] * reach / 2, y0 + 0.84 * h + out[1] * reach / 2, out[2] * reach / 2], [out, flat, up], [reach / 2, 0.05 * r, 0.05 * r], rgb('#6e5033'));
  }
};

const corkboard: Builder = ({ body }, { size }) => {
  const thin = ([0, 1, 2] as Axis[]).reduce((a, b) => size[b] < size[a] ? b : a);
  const [u, v] = planar(size, thin);
  const plane = (cu: number, cv: number, su: number, sv: number, depth: number, front: number, color: RGB) => {
    const center: Vec3 = [0, 0, 0];
    const extent: Vec3 = [0, 0, 0];
    center[u] = cu * size[u]; center[v] = cv * size[v]; center[thin] = front * size[thin];
    extent[u] = su * size[u]; extent[v] = sv * size[v]; extent[thin] = depth * size[thin];
    body.box(center, extent, color);
  };
  plane(0, 0, 1, 1, 0.6, -0.2, wood);
  plane(0, 0, 0.92, 0.9, 0.4, 0.2, rgb('#b88a5a'));
  const notes = ['#f4e285', '#f2f2f2', '#8ecae6', '#f4a261', '#f2f2f2'];
  notes.forEach((color, i) => plane(-0.34 + i * 0.17, (i % 2 ? 0.18 : -0.12), 0.13, 0.22 + (i % 3) * 0.04, 0.2, 0.38, rgb(color)));
};

/** Cardboard box: tape over the top seam, folded down both ends, and a shipping label. */
const cardboardBox: Builder = ({ body }, { size: [w, h, d] }) => {
  const lip = Math.min(skin, 0.02 * Math.min(h, d));
  const tape = rgb('#d8c49a');
  body.box([0, -lip / 2, 0], [w, h - lip, d - 2 * lip], rgb('#b78a55'));
  body.face([0, 0, 0], [0.16 * w, h, d - 2 * lip], 1, 1, tape);
  for (const side of [-1, 1] as const) body.face([0, 0.38 * h - lip / 2, 0], [0.16 * w, 0.24 * h - lip, d], 2, side, tape);
  body.face([-0.22 * w, -0.08 * h, 0], [0.34 * w, 0.26 * h, d - lip], 2, 1, white);
  body.face([-0.22 * w, -0.14 * h, 0], [0.26 * w, 0.05 * h, d], 2, 1, black);
};

/** Fridge: a freezer door over the main door, each with a bar handle standing proud. */
const fridge: Builder = ({ body }, { size }) => {
  const put = fitted(size);
  put(body, [-0.46, 0.46], [0, 0.02], [-0.46, 0.4], darkSteel);
  put(body, [-0.5, 0.5], [0.02, 1], [-0.5, 0.42], rgb('#e4e8ea'));
  put(body, [-0.48, 0.48], [0.03, 0.66], [0.42, 0.47], white);
  put(body, [-0.48, 0.48], [0.68, 0.99], [0.42, 0.47], white);
  put(body, [0.36, 0.4], [0.4, 0.62], [0.47, 0.5], steel);
  put(body, [0.36, 0.4], [0.72, 0.9], [0.47, 0.5], steel);
};

const kitchenCounter: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  body.box([0, y0 + 0.47 * h, -0.02 * d], [w, 0.94 * h, 0.96 * d], c.light);
  body.box([0, h / 2 - 0.03 * h, 0], [w, 0.06 * h, d], rgb('#3b4248'));
  for (const x of [-0.25, 0.25]) {
    body.box([x * w, y0 + 0.45 * h, 0.47 * d], [0.46 * w, 0.8 * h, 0.04 * d], white);
    body.box([x * w + 0.18 * w * Math.sign(-x), y0 + 0.75 * h, 0.485 * d], [0.02 * w, 0.1 * h, 0.03 * d], steel);
  }
  body.box([0.2 * w, h / 2 - 0.02 * h, 0.02 * d], [0.3 * w, 0.02 * h, 0.6 * d], steel);
  // Faucet: kept inside the box (the counter top is the box top).
  body.box([0.2 * w, h / 2 - 0.08 * h, -0.4 * d], [0.03 * w, 0.06 * h, 0.06 * d], steel);
};

/** Mug with its handle: goes under the coffee machine or on a desk. */
const mug: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const r = 0.36 * Math.min(w, d);
  const lip = Math.min(2 * skin, 0.06 * h);
  body.prism([-0.12 * w, 0, 0], 1, -h / 2, h / 2 - lip, r, 8, c.base);
  body.disc([-0.12 * w, h / 2, 0], 1, 0.8 * r, 8, rgb('#3a2418'), 1);
  body.box([0.33 * w, 0, 0], [0.3 * w, 0.5 * h, 0.14 * d], c.base);
};
/** Coffee machine: the cup is a separate object (asset `mug`) standing on the drip tray. */
const coffeeMachine: Builder = ({ body, light }, { size }) => {
  const put = fitted(size);
  const [w, h, d] = size;
  put(body, [-0.5, 0.5], [0, 0.1], [-0.5, 0.5], black);
  put(body, [-0.5, 0.5], [0.1, 1], [-0.5, 0.1], darkSteel);
  put(body, [-0.5, 0.5], [0.7, 1], [0.1, 0.4], darkSteel);
  put(body, [-0.08, 0.08], [0.62, 0.7], [0.18, 0.32], black);
  body.face([0, -0.4 * h, 0.28 * d], [0.7 * w, 2 * skin, 0.3 * d], 1, 1, steel);
  light.face([0.3 * w, 0.38 * h, 0.4 * d], [0.12 * w, 0.06 * h, 2 * skin], 2, 1, rgb('#ff8a3d'));
};

/** Microwave: a door with its dark window and a handle, a control panel with a display and two dials. */
const microwave: Builder = ({ body, light }, { size }) => {
  const put = fitted(size);
  const [w, h, d] = size;
  const lip = Math.min(2 * skin, 0.01 * d);
  const front = 0.5 - lip / d;
  put(body, [-0.5, 0.5], [0, 1], [-0.5, 0.46], rgb('#d4d8db'));
  put(body, [-0.48, 0.2], [0.06, 0.94], [0.46, front], rgb('#b9bfc4'));
  put(body, [0.22, 0.48], [0.06, 0.94], [0.46, front], darkSteel);
  body.face([-0.17 * w, 0, 0.5 * d - skin], [0.52 * w, 0.62 * h, 0], 2, 1, black);
  body.face([0.165 * w, 0, 0.5 * d], [0.03 * w, 0.7 * h, 0], 2, 1, steel);
  light.face([0.35 * w, 0.26 * h, 0.5 * d], [0.2 * w, 0.14 * h, 0], 2, 1, rgb('#5bd16b'));
  for (const y of [0, -0.24]) body.disc([0.35 * w, y * h, 0.5 * d], 2, 0.09 * Math.min(w, h), 8, steel, 1);
};

/** Vending machine: products behind a recessed window, a control column, a delivery bin and a lit banner. */
const vendingMachine: Builder = ({ body, light }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const lip = Math.min(2 * skin, 0.01 * d);
  const front = 0.5 - lip / d;
  /** Flat rectangle looking forward, at depth `z` (fractions of the box, as `fitted`). */
  const flat = (m: Mesher, x: readonly [number, number], y: readonly [number, number], z: number, tint: RGB) =>
    m.face([(x[0] + x[1]) / 2 * w, ((y[0] + y[1]) / 2 - 0.5) * h, z * d], [(x[1] - x[0]) * w, (y[1] - y[0]) * h, 0], 2, 1, tint);
  put(body, [-0.47, 0.47], [0, 0.03], [-0.46, 0.44], darkSteel);
  put(body, [-0.5, 0.5], [0.03, 1], [-0.5, 0.38], c.base);
  put(body, [-0.5, -0.44], [0.3, 0.93], [0.38, front], c.base);
  put(body, [-0.5, 0.5], [0.93, 1], [0.38, front], c.base);
  put(body, [0.2, 0.5], [0.3, 0.93], [0.38, front], c.base);
  put(body, [-0.5, 0.5], [0.03, 0.3], [0.38, front], c.base);
  // Behind the window: four shelves of products.
  const [pane, stock] = [0.38 + skin / d, 0.38 + 3 * skin / d];
  flat(body, [-0.44, 0.2], [0.3, 0.93], pane, rgb('#16232b'));
  const tints = ['#d1495b', '#2a9d8f', '#e9c46a', '#3d5a80'];
  for (let row = 0; row < 4; row++) {
    const y = 0.33 + row * 0.15;
    flat(body, [-0.43, 0.19], [y, y + 0.012], stock, steel);
    for (let col = 0; col < 4; col++) {
      const x = -0.41 + col * 0.15;
      flat(body, [x, x + 0.11], [y + 0.012, y + 0.105], stock, rgb(tints[(row + col) % 4]!));
    }
  }
  // Control column: selection screen, keypad, coin slot. Then the delivery bin and the banner.
  flat(light, [0.25, 0.45], [0.74, 0.84], 0.5, rgb('#7fe8ff'));
  flat(body, [0.27, 0.43], [0.52, 0.7], 0.5, black);
  flat(body, [0.32, 0.38], [0.4, 0.46], 0.5, steel);
  flat(body, [-0.4, 0.16], [0.08, 0.24], 0.5 - lip / (2 * d), black);
  flat(body, [-0.4, 0.16], [0.2, 0.24], 0.5, steel);
  flat(light, [-0.46, 0.46], [0.945, 0.985], 0.5, rgb('#fff1c1'));
};

const armchair: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  // The seat base sits between the armrests, which go down to the feet.
  body.box([0, y0 + 0.27 * h, 0.05 * d], [0.68 * w, 0.34 * h, 0.9 * d], c.base);
  body.box([0, y0 + 0.64 * h, -0.38 * d], [w, 0.72 * h, 0.24 * d], c.dark);
  for (const side of [-1, 1]) body.box([side * 0.42 * w, y0 + 0.4 * h, 0.05 * d], [0.16 * w, 0.6 * h, 0.9 * d], c.dark);
  body.box([0, y0 + 0.47 * h, 0.1 * d], [0.66 * w, 0.08 * h, 0.66 * d], c.light);
  for (const x of [-0.42, 0.42]) for (const z of [-0.4, 0.4]) body.box([x * w, y0 + 0.05 * h, z * d], [0.08 * w, 0.1 * h, 0.08 * d], darkSteel);
};

const coffeeTable: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  body.box([0, h / 2 - 0.06 * h, 0], [w, 0.12 * h, d], c.base);
  body.box([0, y0 + 0.2 * h, 0], [0.9 * w, 0.06 * h, 0.85 * d], c.dark);
  for (const x of [-1, 1]) for (const z of [-1, 1]) body.box([x * 0.45 * w, -0.06 * h, z * 0.42 * d], [0.05 * w, 0.88 * h, 0.08 * d], c.dark);
};

/** Rug: one slab; the field, the two end stripes and the medallion are woven flat, one above the other. */
const rug: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const lip = Math.min(skin, 0.15 * h);
  body.box([0, -lip, 0], [w, h - 2 * lip, d], c.dark);
  body.face([0, -lip, 0], [0.9 * w, h, 0.84 * d], 1, 1, c.base);
  for (const x of [-0.36, 0.36]) body.face([x * w, 0, 0], [0.05 * w, h, 0.76 * d], 1, 1, c.light);
  body.face([0, 0, 0], [0.4 * w, h, 0.4 * d], 1, 1, c.light);
};

const tvStand: Builder = ({ body, light }, { size: [w, h, d] }) => {
  const y0 = -h / 2;
  body.box([0, y0 + 0.2 * h, -skin / 2], [w, 0.4 * h, d - skin], wood);
  for (const x of [-0.25, 0.25]) body.face([x * w, y0 + 0.2 * h, 0.49 * d], [0.44 * w, 0.32 * h, 0.02 * d], 2, 1, rgb('#6e5033'));
  body.box([0, y0 + 0.44 * h, -0.1 * d], [0.3 * w, 0.06 * h, 0.4 * d], black);
  body.box([0, y0 + 0.72 * h, -0.1 * d], [0.92 * w, 0.52 * h, 0.12 * d], black);
  light.face([0, y0 + 0.72 * h, -0.04 * d], [0.86 * w, 0.46 * h, 2 * skin], 2, 1, rgb('#203a4a'));
};

const storageRack: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const post = 0.05 * Math.min(w, d) + 0.02;
  for (const x of [-1, 1]) for (const z of [-1, 1]) body.box([x * (w - post) / 2, 0, z * (d - post) / 2], [post, h, post], rgb('#2f6db3'));
  const levels = 4;
  for (let i = 0; i < levels; i++) {
    const y = -h / 2 + 0.04 * h + i * 0.31 * h;
    for (const z of [-1, 1]) body.box([0, y, z * (d - post) / 2], [w - 2 * post, 0.03 * h, post], hazard);
    body.box([0, y + 0.02 * h, 0], [w - 2 * post, 0.01 * h, d - 2 * post], c.dark);
    if (i === levels - 1) continue;
    for (let b = 0; b < 3; b++) body.box([(-0.3 + b * 0.3) * w, y + 0.11 * h, 0], [0.26 * w, 0.17 * h, 0.75 * d], rgb(['#b78a55', '#a0784a', '#c9a06a'][(b + i) % 3]!));
  }
};

const stackedBoxes: Builder = ({ body }, { size: [w, h, d] }) => {
  const y0 = -h / 2;
  const tones = ['#b78a55', '#a0784a', '#c9a06a'];
  body.box([-0.25 * w, y0 + 0.2 * h, 0], [0.5 * w, 0.4 * h, d], rgb(tones[0]!));
  body.box([0.25 * w, y0 + 0.2 * h, 0], [0.5 * w, 0.4 * h, d], rgb(tones[1]!));
  body.box([-0.1 * w, y0 + 0.58 * h, -0.05 * d], [0.6 * w, 0.36 * h, 0.9 * d], rgb(tones[2]!));
  body.box([-0.05 * w, y0 + 0.88 * h, 0], [0.45 * w, 0.24 * h, 0.7 * d], rgb(tones[0]!));
};

// ---- Kit lot 3: furniture and equipment for offices, laboratories and workshops (front +Z). ----

/** Whiteboard: a framed writing surface, a tray under it with two markers. */
const whiteboard: Builder = ({ body }, { size: [w, h, d] }) => {
  const lip = Math.min(skin, 0.05 * d);
  body.box([0, 0, -0.1 * d - lip / 2], [w, h, 0.8 * d - lip], steel);
  body.face([0, 0.03 * h, 0.3 * d], [0.94 * w, 0.86 * h, 0], 2, 1, white);
  body.box([0, -0.47 * h, 0.35 * d], [0.6 * w, 0.06 * h, 0.3 * d], steel);
  for (const [x, color] of [[-0.2, '#d1495b'], [-0.08, '#1f6fd1']] as const) {
    body.box([x * w, -0.425 * h, 0.4 * d], [0.07 * w, 0.03 * h, 0.2 * d], rgb(color));
  }
};

/** Filing cabinet: four drawer fronts, each with a handle and a label holder. */
const filingCabinet: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const lip = Math.min(2 * skin, 0.01 * d);
  body.box([0, 0, -0.03 * d], [w, h, 0.94 * d], c.base);
  for (let i = 0; i < 4; i++) {
    const y = -h / 2 + (i + 0.5) * h / 4;
    body.box([0, y, 0.47 * d - lip / 2], [0.9 * w, 0.22 * h, 0.06 * d - lip], c.light);
    body.face([0, y + 0.05 * h, 0.5 * d], [0.34 * w, 0.025 * h, 0], 2, 1, darkSteel);
    body.face([0, y - 0.02 * h, 0.5 * d], [0.2 * w, 0.035 * h, 0], 2, 1, white);
  }
};

/** Snake plant: stiff blades of different heights fanning out of the pot. */
const plantSnake: Builder = ({ body }, { size }) => {
  const [w, h, d] = size;
  const y0 = -h / 2;
  const r = 0.5 * Math.min(w, d);
  const soil = plantPot(body, size);
  const blades = 7;
  for (let i = 0; i < blades; i++) {
    const a = i * 2.4;
    const radial: Vec3 = [Math.sin(a), 0, Math.cos(a)];
    const side: Vec3 = [Math.cos(a), 0, -Math.sin(a)];
    const height = (0.62 + 0.38 * ((i * 5) % blades) / (blades - 1)) * (h - soil);
    const [foot, tip] = [i ? 0.3 * r : 0, i ? 0.72 * r : 0];
    // Corner index: tip (1), far edge (2), outer face (4).
    body.hexahedron(Array.from({ length: 8 }, (_, index): Vec3 => {
      const out = (index & 1 ? tip : foot) + (index & 4 ? 0.05 : -0.05) * r;
      const across = (index & 2 ? 1 : -1) * (index & 1 ? 0.07 : 0.2) * r;
      return [radial[0] * out + side[0] * across, y0 + soil + (index & 1 ? height : -0.02 * h), radial[2] * out + side[2] * across];
    }), [leaf, leafLight, leafDark][i % 3]!);
  }
};
/** Cactus: a ribless column with two bent arms. */
const plantCactus: Builder = ({ body }, { size }) => {
  const [w, h, d] = size;
  const y0 = -h / 2;
  const r = 0.5 * Math.min(w, d);
  const soil = plantPot(body, size);
  const tall = h - soil;
  const trunk = 0.3 * r;
  body.prism([0, 0, 0], 1, y0 + soil, y0 + soil + 0.9 * tall, trunk, 6, leaf);
  body.prism([0, 0, 0], 1, y0 + soil + 0.9 * tall, y0 + h, trunk, 6, leafLight, 0.5 * trunk);
  for (const [side, low, high] of [[-1, 0.36, 0.74], [1, 0.5, 0.86]] as const) {
    const arm = 0.62 * trunk;
    body.box([side * 0.5 * r, y0 + soil + low * tall, 0], [0.56 * r, 2 * arm, 1.6 * arm], leafDark);
    body.prism([side * 0.72 * r, 0, 0], 1, y0 + soil + low * tall + arm, y0 + soil + high * tall, 0.9 * arm, 6, leaf, 0.6 * arm);
  }
};
/** Terracotta pot with its rim and soil; returns the height of the soil above the floor. */
function plantPot(body: Mesher, [w, h, d]: Vec3) {
  const r = 0.5 * Math.min(w, d);
  const top = Math.min(0.32 * h, 1.5 * r);
  const y0 = -h / 2;
  body.prism([0, 0, 0], 1, y0, y0 + 0.86 * top, 0.52 * r, 8, rgb('#b0603c'), 0.7 * r);
  body.prism([0, 0, 0], 1, y0 + 0.86 * top, y0 + top, 0.76 * r, 8, rgb('#c97a50'));
  body.disc([0, y0 + top + skin / 2, 0], 1, 0.64 * r, 8, rgb('#4a3423'), 1);
  return top;
}
const leaf = rgb('#3f8f4a');
const leafDark = rgb('#2f6b38');
const leafLight = rgb('#5aa863');
/** Potted shrub: a short trunk under three faceted tiers of foliage. */
const plant: Builder = ({ body }, { size }) => {
  const [w, h, d] = size;
  const y0 = -h / 2;
  const r = 0.5 * Math.min(w, d);
  const soil = plantPot(body, size);
  const crown = y0 + soil + 0.3 * (h - soil);
  body.prism([0, 0, 0], 1, y0 + soil, crown + 0.05 * h, 0.07 * r, 5, rgb('#5a4430'));
  const tiers: [number, number, number, RGB][] = [[0, 0.5, 0.98, leafDark], [0.34, 0.98, 0.8, leaf], [0.66, 0.8, 0.28, leafLight]];
  tiers.forEach(([from, low, high, color], i) => {
    const next = tiers[i + 1]?.[0] ?? 1;
    body.prism([0, 0, 0], 1, crown + from * (h / 2 - crown), crown + next * (h / 2 - crown), low * r, 6, color, high * r, i * 0.5);
  });
};

/** Sofa: the seat base sits between armrests that go down to the feet; seat and back cushions. */
const sofa: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const put = fitted(size);
  put(body, [-0.4, 0.4], [0.1, 0.4], [-0.4, 0.5], c.base);
  put(body, [-0.5, 0.5], [0.3, 1], [-0.5, -0.26], c.dark);
  for (const side of [-1, 1]) {
    put(body, side < 0 ? [-0.5, -0.4] : [0.4, 0.5], [0.1, 0.75], [-0.4, 0.5], c.dark);
    const x: [number, number] = side < 0 ? [-0.39, -0.01] : [0.01, 0.39];
    put(body, x, [0.4, 0.5], [-0.26, 0.47], c.light);
    put(body, x, [0.5, 0.88], [-0.26, -0.13], c.base);
    for (const z of [-0.4, 0.4]) put(body, side < 0 ? [-0.48, -0.42] : [0.42, 0.48], [0, 0.1], [z - 0.03, z + 0.03], darkSteel);
  }
};

const bookcase: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  // Back panel and shelves fit between the two sides; the books stand on the shelves.
  body.box([0, 0, -0.45 * d], [0.88 * w, h, 0.1 * d], c.dark);
  for (const side of [-1, 1]) body.box([side * 0.47 * w, 0, 0], [0.06 * w, h, d], c.base);
  const shelves = 5;
  const colors = ['#8c2f39', '#2a6f97', '#c9a227', '#3d5a40', '#6d597a', '#b56576'];
  for (let i = 0; i < shelves; i++) {
    const y = -h / 2 + i * h / (shelves - 1) * 0.96 + 0.02 * h;
    body.box([0, y, 0.05 * d], [0.88 * w, 0.03 * h, 0.9 * d], c.base);
    if (i === shelves - 1) continue;
    for (let b = 0; b < 6; b++) {
      const bw = 0.11 * w;
      body.box([-0.36 * w + b * 0.145 * w, y + 0.085 * h, 0], [bw, 0.14 * h, 0.8 * d], rgb(colors[(b + i) % colors.length]!));
    }
  }
};

const clock: Builder = ({ body }, { size }) => {
  const thin = ([0, 1, 2] as Axis[]).reduce((a, b) => size[b] < size[a] ? b : a);
  const radius = 0.5 * Math.min(...size.filter((_, k) => k !== thin));
  body.prism([0, 0, 0], thin, -size[thin] / 2, size[thin] / 2 - 0.2 * size[thin], radius, 12, darkSteel);
  body.prism([0, 0, 0], thin, size[thin] / 2 - 0.2 * size[thin], size[thin] / 2, 0.88 * radius, 12, white);
  const hand = (length: number, angle: number) => {
    const center: Vec3 = [0, 0, 0];
    const half: Vec3 = [0, 0, 0];
    const [u, v] = ([0, 1, 2] as Axis[]).filter(k => k !== thin) as [Axis, Axis];
    center[u] = Math.cos(angle) * length / 2;
    center[v] = Math.sin(angle) * length / 2;
    center[thin] = size[thin] / 2 - 0.05 * size[thin];
    half[u] = Math.abs(Math.cos(angle)) * length / 2 + 0.02 * radius;
    half[v] = Math.abs(Math.sin(angle)) * length / 2 + 0.02 * radius;
    half[thin] = 0.04 * size[thin];
    body.box(center, [2 * half[0], 2 * half[1], 2 * half[2]], black);
  };
  hand(0.5 * radius, Math.PI / 2);
  hand(0.75 * radius, 0);
};

const trashBin: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const r = 0.5 * Math.min(w, d);
  body.prism([0, 0, 0], 1, -h / 2, h / 2 - 0.06 * h, 0.8 * r, 8, c.base, 0.95 * r);
  body.prism([0, 0, 0], 1, h / 2 - 0.06 * h, h / 2, r, 8, c.dark);
  // Crumpled paper just below the rim.
  body.box([0.15 * r, h / 2 - 0.1 * h, 0.1 * r], [0.5 * r, 0.12 * h, 0.45 * r], white);
  body.box([-0.25 * r, h / 2 - 0.12 * h, -0.2 * r], [0.4 * r, 0.1 * h, 0.4 * r], rgb('#f4e285'));
};

/** Microscope: lamp in the foot, stage, objective, and an eyepiece tube leaning towards the user. */
const microscope: Builder = ({ body, light }, { size }) => {
  const put = fitted(size);
  const [w, h, d] = size;
  const y0 = -h / 2;
  const m = Math.min(w, d);
  put(body, [-0.45, 0.45], [0, 0.1], [-0.5, 0.5], white);
  put(body, [-0.12, 0.12], [0.1, 0.8], [-0.44, -0.2], white);
  put(body, [-0.14, 0.14], [0.66, 0.82], [-0.44, 0.18], white);
  put(body, [-0.36, 0.36], [0.36, 0.41], [-0.2, 0.4], darkSteel);
  body.prism([0, 0, 0.08 * d], 1, y0 + 0.48 * h, y0 + 0.66 * h, 0.07 * m, 6, steel, 0.16 * m);
  body.frustum([0, y0 + 0.91 * h, -0.14 * d], [0.2 * w, 0.18 * h, 0.2 * d], [0.13 * w, 0.13 * d], black, [0, 0.1 * d]);
  body.prism([0, y0 + 0.28 * h, -0.32 * d], 0, -0.24 * w, 0.24 * w, 0.14 * m, 6, darkSteel);
  put(light, [-0.12, 0.12], [0.1, 0.15], [-0.02, 0.2], rgb('#fff6c0'));
};

const beakerRack: Builder = ({ body }, { size: [w, h, d] }) => {
  const y0 = -h / 2;
  body.box([0, y0 + 0.04 * h, 0], [w, 0.08 * h, d], steel);
  body.box([0, y0 + 0.5 * h, 0], [w, 0.05 * h, d], steel);
  const colors = ['#7fe8ff', '#9be564', '#f7b267', '#e56b6f'];
  for (let i = 0; i < 4; i++) {
    const x = -0.36 * w + i * 0.24 * w;
    const r = Math.min(0.08 * w, 0.4 * d);
    body.prism([x, 0, 0], 1, y0 + 0.08 * h, y0 + 0.9 * h, r, 6, glass);
    body.prism([x, 0, 0], 1, y0 + 0.08 * h, y0 + 0.45 * h, 0.85 * r, 6, rgb(colors[i]!));
  }
};

const computerTower: Builder = ({ body, light }, { size: [w, h, d], color }) => {
  const c = shades(color);
  body.box([0, 0, 0], [w, h, 0.96 * d], c.base);
  body.box([0, 0.2 * h, 0.47 * d], [0.7 * w, 0.4 * h, 0.06 * d], c.dark);
  for (let i = 0; i < 6; i++) body.box([0, -0.05 * h - i * 0.06 * h, 0.485 * d], [0.7 * w, 0.02 * h, 0.03 * d], black);
  light.box([0.25 * w, 0.42 * h, 0.49 * d], [0.12 * w, 0.03 * h, 0.02 * d], rgb('#7cff3a'));
};

/** Pillar drill: a table clamped on the column, the head with its spindle and chuck, a feed lever. */
const drillPress: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const y0 = -h / 2;
  const m = Math.min(w, d);
  put(body, [-0.5, 0.5], [0, 0.05], [-0.5, 0.3], darkSteel);
  body.prism([0, 0, -0.32 * d], 1, y0 + 0.05 * h, y0 + 0.8 * h, 0.07 * m, 6, steel);
  put(body, [-0.11, 0.11], [0.38, 0.44], [-0.42, -0.1], darkSteel);
  put(body, [-0.28, 0.28], [0.42, 0.45], [-0.2, 0.3], steel);
  put(body, [-0.22, 0.22], [0.78, 0.98], [-0.46, 0.18], c.base);
  body.frustum([0, y0 + 0.99 * h, -0.14 * d], [0.44 * w, 0.02 * h, 0.64 * d], [0.36 * w, 0.54 * d], c.dark);
  body.prism([0, 0, 0.04 * d], 1, y0 + 0.66 * h, y0 + 0.78 * h, 0.05 * m, 6, steel);
  body.prism([0, 0, 0.04 * d], 1, y0 + 0.58 * h, y0 + 0.66 * h, 0.03 * m, 6, darkSteel, 0.06 * m);
  put(body, [0.22, 0.46], [0.84, 0.87], [0.02, 0.07], black);
  put(body, [0.4, 0.5], [0.82, 0.89], [0, 0.09], hazard);
};

const conveyor: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  const belt = Math.max(w, d) === w ? 0 : 2;
  const length: Vec3 = belt === 0 ? [w, 0.07 * h, 0.8 * d] : [0.8 * w, 0.07 * h, d];
  body.box([0, y0 + 0.905 * h, 0], length, black);
  body.box([0, y0 + 0.82 * h, 0], belt === 0 ? [w, 0.1 * h, d] : [w, 0.1 * h, d], c.base);
  for (const t of [-0.42, 0, 0.42]) for (const s of [-0.4, 0.4]) {
    const center: Vec3 = belt === 0 ? [t * w, y0 + 0.4 * h, s * d] : [s * w, y0 + 0.4 * h, t * d];
    body.box(center, [0.06 * Math.min(w, d), 0.8 * h, 0.06 * Math.min(w, d)], darkSteel);
  }
  for (let i = 0; i < 8; i++) {
    const t = -0.44 + i * 0.125;
    body.box(belt === 0 ? [t * w, y0 + 0.955 * h, 0] : [0, y0 + 0.955 * h, t * d], belt === 0 ? [0.02 * w, 0.03 * h, 0.78 * d] : [0.78 * w, 0.03 * h, 0.02 * d], hazard);
  }
};

/** Optical table: a breadboard top ruled as a grid, on four legs. */
const opticalTable: Builder = ({ body }, { size: [w, h, d] }) => {
  const y0 = -h / 2;
  const lip = Math.min(skin, 0.01 * h);
  body.box([0, y0 + 0.94 * h - lip / 2, 0], [w, 0.12 * h - lip, d], darkSteel);
  for (let i = 1; i < 6; i++) body.face([-w / 2 + i * w / 6, 0, 0], [0.01 * w, h, 0.96 * d], 1, 1, black);
  for (let i = 1; i < 4; i++) body.face([0, 0, -d / 2 + i * d / 4], [0.96 * w, h, 0.012 * d], 1, 1, black);
  const leg = 0.12 * Math.min(w, d);
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    body.box([x * (w / 2 - leg), y0 + 0.44 * h, z * (d / 2 - leg)], [leg, 0.88 * h, leg], steel);
  }
};

const laserEmitter: Builder = ({ body, light }, { size: [w, h, d], color }) => {
  const c = shades(color);
  body.box([0, -0.35 * h, 0], [0.6 * w, 0.3 * h, 0.8 * d], darkSteel);
  body.box([0, 0.1 * h, -0.05 * d], [w, 0.6 * h, 0.8 * d], c.base);
  body.prism([0, 0.1 * h, 0], 2, 0.35 * d, 0.5 * d - skin, 0.2 * Math.min(w, h), 8, black);
  light.disc([0, 0.1 * h, 0.5 * d], 2, 0.1 * Math.min(w, h), 8, rgb('#ff3b3b'), 1);
};

const lensMount: Builder = ({ body }, { size: [w, h, d] }) => {
  const y0 = -h / 2;
  body.box([0, y0 + 0.04 * h, 0], [w, 0.08 * h, d], darkSteel);
  body.prism([0, 0, 0], 1, y0 + 0.08 * h, y0 + 0.55 * h, 0.12 * Math.min(w, d), 6, steel);
  body.prism([0, y0 + 0.75 * h, 0], 2, -0.2 * d, 0.2 * d, 0.45 * Math.min(w, h * 0.5), 10, darkSteel);
  body.prism([0, y0 + 0.75 * h, 0], 2, -0.1 * d, 0.1 * d, 0.36 * Math.min(w, h * 0.5), 10, glass);
};

/** Brass key lying flat: ring bow, shank and two bits. */
const key: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  body.prism([-0.3 * w, 0, 0], 1, -h / 2, h / 2, 0.2 * Math.min(w, 2 * d), 8, c.base);
  body.box([0.15 * w, 0, 0], [0.6 * w, 0.6 * h, 0.2 * d], c.light);
  body.box([0.38 * w, 0, 0.22 * d], [0.06 * w, 0.6 * h, 0.25 * d], c.light);
  body.box([0.26 * w, 0, 0.18 * d], [0.05 * w, 0.6 * h, 0.17 * d], c.light);
};

/** Wall lock plate with a keyhole that lights up when the key is in. */
/** Lock: a thick escutcheon whose keyhole is a real opening, down to a dark floor. */
const keyhole: Builder = ({ body, light }, { size: [w, h, d], color }) => {
  const c = shades(color);
  body.box([0, 0, -0.2 * d], [w, h, 0.6 * d], darkSteel);
  const [z0, z1] = [0.1 * d, 0.5 * d - skin];
  const [pw, ph] = [0.8 * w, 0.85 * h];
  const r = 0.15 * Math.min(w, h);
  const [top, neck, foot] = [0.1 * h + r, 0.1 * h - r, -0.26 * h];
  // The plate is built around the opening: two sides, a lintel, a sill and the two cheeks of the slot.
  const piece = (x0: number, x1: number, y0: number, y1: number) =>
    body.box([(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2], [x1 - x0, y1 - y0, z1 - z0], c.base);
  piece(-pw / 2, -r, -ph / 2, ph / 2);
  piece(r, pw / 2, -ph / 2, ph / 2);
  piece(-r, r, top, ph / 2);
  piece(-r, r, -ph / 2, foot);
  // The slot flares towards the bottom, as on a real keyhole.
  for (const side of [-1, 1]) {
    body.hexahedron([z0, z1].flatMap(z => [foot, neck].flatMap(y =>
      [side * r, side * (y === foot ? 0.7 : 0.3) * r].map((x): Vec3 => [x, y, z]))), c.dark);
  }
  body.face([0, (top + foot) / 2, z0], [2 * r, top - foot, 2 * skin], 2, 1, black);
  light.face([0, 0.34 * h, z1], [0.3 * w, 0.05 * h, 2 * skin], 2, 1, c.light);
};

/* ---------- Bureau, technique et signalétique (docs/38) ---------- */

const paper = rgb('#efe6c8');
const alarm = rgb('#c0392b');

/** A flat bar in the plane z = `z`, from the centre along the clock angle `angle` (clockwise from up). */
function hand(m: Mesher, center: Vec3, angle: number, length: number, width: number, thick: number, color: RGB) {
  const u: Vec3 = [Math.sin(angle), Math.cos(angle), 0];
  const v: Vec3 = [-Math.cos(angle), Math.sin(angle), 0];
  m.orientedBox([center[0] + u[0] * length / 2, center[1] + u[1] * length / 2, center[2] + thick / 2], [u, v, [0, 0, 1]],
    [length / 2, width / 2, thick / 2], color);
}

/** Time clock: a wall cabinet with its dial (twenty past seven), a card in the top slot and a punch slot. */
const timeClock: Builder = ({ body, light }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 0.86], [-0.5, 0.2], c.base);
  body.frustum([0, y0 + 0.9 * h, -0.15 * d], [w, 0.08 * h, 0.7 * d], [0.9 * w, 0.6 * d], c.dark);
  body.face([0, y0 + 0.94 * h + skin, -0.15 * d], [0.36 * w, 0, 0.1 * d], 1, 1, black);
  put(body, [-0.13, 0.13], [0.72, 1], [-0.17, -0.13], paper);
  // Dial on a bezel standing out of the front.
  const r = 0.3 * Math.min(w, h);
  const dial: Vec3 = [0, y0 + 0.6 * h, 0];
  body.prism(dial, 2, 0.2 * d, 0.4 * d, r, 12, darkSteel);
  body.disc([dial[0], dial[1], 0.4 * d + skin], 2, 0.86 * r, 12, white, 1);
  hand(body, [dial[0], dial[1], 0.4 * d + 2 * skin], 7.33 / 12 * 2 * Math.PI, 0.5 * r, 0.08 * r, 0.004, black);
  hand(body, [dial[0], dial[1], 0.4 * d + 2 * skin], 20 / 60 * 2 * Math.PI, 0.78 * r, 0.06 * r, 0.004, black);
  // Punch slot and its ready light.
  body.face([0, y0 + 0.22 * h, 0.2 * d + skin], [0.5 * w, 0.03 * h, 0], 2, 1, black);
  light.face([0.36 * w, y0 + 0.22 * h, 0.2 * d + skin], [0.06 * w, 0.04 * h, 0], 2, 1, rgb('#5bd16b'));
};

/** Time card rack: a board with five pocket rows; eight cards, two pockets empty (a clue by absence). */
const timecardRack: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const lip = skin / d;
  put(body, [-0.5, 0.5], [0, 1], [-0.5, -0.1], c.base);
  const empty = new Set([3, 6]);
  for (let row = 0; row < 5; row++) {
    const y = 0.04 + 0.19 * row;
    put(body, [-0.48, 0.48], [y, y + 0.06], [-0.1, 0.5 - lip], c.dark);
    for (let column = 0; column < 2; column++) {
      const x = column ? 0.24 : -0.24;
      body.face([x * w, (y + 0.03 - 0.5) * h, 0.5 * d], [0.2 * w, 0.03 * h, 0], 2, 1, white);
      const index = row * 2 + column;
      if (empty.has(index)) continue;
      const top = y + 0.06 + [0.1, 0.12, 0.08, 0.11, 0.09][(index * 3) % 5]!;
      put(body, [x - 0.19, x + 0.19], [y + 0.01, top], [-0.1, 0.1], index === 5 ? rgb('#f2b8b8') : paper);
    }
  }
};

/** Shortwave radio: speaker grille, lit tuning scale with its needle, two knobs, carry handle, folded aerial. */
const shortwaveRadio: Builder = ({ body, light }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const y0 = -h / 2;
  const front = 0.44 * d;
  put(body, [-0.5, 0.5], [0, 0.8], [-0.5, 0.44], c.base);
  body.face([0, y0 + 0.4 * h, front + skin], [0.94 * w, 0.72 * h, 0], 2, 1, steel);
  body.face([-0.24 * w, y0 + 0.4 * h, front + 2 * skin], [0.4 * w, 0.6 * h, 0], 2, 1, black);
  for (const y of [0.22, 0.34, 0.46, 0.58]) body.face([-0.24 * w, y0 + y * h, front + 3 * skin], [0.36 * w, 0.025 * h, 0], 2, 1, darkSteel);
  light.face([0.24 * w, y0 + 0.58 * h, front + 2 * skin], [0.4 * w, 0.2 * h, 0], 2, 1, rgb('#f4e2a1'));
  body.face([0.2 * w, y0 + 0.58 * h, front + 3 * skin], [0.008 * w, 0.18 * h, 0], 2, 1, alarm);
  const k = Math.min(w, h, d);
  for (const x of [0.14, 0.34]) body.prism([x * w, y0 + 0.24 * h, 0], 2, front, 0.5 * d, 0.1 * Math.min(w, h), 8, black);
  // Handle on two posts, aerial folded along the back.
  for (const x of [-0.42, 0.37]) put(body, [x, x + 0.05], [0.8, 0.92], [-0.15, -0.05], c.dark);
  put(body, [-0.44, 0.44], [0.92, 0.98], [-0.17, -0.03], c.dark);
  body.prism([0, y0 + 0.83 * h, -0.4 * d], 0, -0.32 * w, 0.48 * w, 0.03 * k, 6, steel);
  body.prism([0, y0 + 0.83 * h, -0.4 * d], 0, 0.5 * w - 0.12 * k, 0.5 * w - skin, 0.065 * k, 6, darkSteel);
};

/** Cassette recorder: cassette window with two reels, a row of piano keys (record in red, play pressed), carry handle. */
const cassetteRecorder: Builder = ({ body, light }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const y0 = -h / 2;
  const top = y0 + 0.7 * h;
  put(body, [-0.5, 0.5], [0, 0.7], [-0.5, 0.5], c.base);
  body.face([-0.17 * w, top + skin, -0.12 * d], [0.6 * w, 0, 0.5 * d], 1, 1, black);
  body.face([-0.17 * w, top + 2 * skin, -0.12 * d], [0.44 * w, 0, 0.22 * d], 1, 1, rgb('#4a5560'));
  for (const x of [-0.3, -0.04]) body.disc([x * w, top + 3 * skin, -0.12 * d], 1, 0.07 * Math.min(w, d), 8, white, 1);
  // Speaker grille on the right.
  body.face([0.3 * w, top + skin, -0.12 * d], [0.32 * w, 0, 0.5 * d], 1, 1, darkSteel);
  for (const z of [-0.3, -0.18, -0.06, 0.06]) body.face([0.3 * w, top + 2 * skin, z * d], [0.28 * w, 0, 0.04 * d], 1, 1, black);
  // Six keys along the front edge.
  for (let i = 0; i < 6; i++) {
    const x = -0.44 + i * 0.09;
    put(body, [x, x + 0.075], [0.55, i === 1 ? 0.8 : 0.9], [0.24, 0.46], i === 0 ? alarm : steel);
  }
  light.face([0.36 * w, top + skin, 0.35 * d], [0.05 * w, 0, 0.06 * d], 1, 1, alarm);
  // Handle at the back.
  for (const x of [-0.36, 0.31]) put(body, [x, x + 0.05], [0.7, 0.92], [-0.46, -0.38], c.dark);
  put(body, [-0.38, 0.38], [0.92, 1], [-0.47, -0.37], c.dark);
};

/** Dictaphone lying on its back: microphone grille, mini-cassette window, three keys and the record light. */
const dictaphone: Builder = ({ body, light }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const y0 = -h / 2;
  const top = y0 + 0.75 * h;
  body.frustum([0, y0 + 0.375 * h, 0], [w, 0.75 * h, d], [0.9 * w, 0.96 * d], c.base);
  body.face([0, top + skin, -0.34 * d], [0.7 * w, 0, 0.18 * d], 1, 1, black);
  for (const z of [-0.39, -0.34, -0.29]) body.face([0, top + 2 * skin, z * d], [0.6 * w, 0, 0.015 * d], 1, 1, c.dark);
  body.face([0, top + skin, -0.04 * d], [0.66 * w, 0, 0.3 * d], 1, 1, rgb('#4a5560'));
  for (const x of [-0.16, 0.16]) body.disc([x * w, top + 2 * skin, -0.04 * d], 1, 0.12 * Math.min(w, d), 6, white, 1);
  for (const [x, tint] of [[-0.25, alarm], [0, steel], [0.25, steel]] as const) put(body, [x - 0.1, x + 0.1], [0.6, 1], [0.22, 0.34], tint);
  light.face([0, top + skin, 0.42 * d], [0.12 * w, 0, 0.04 * d], 1, 1, alarm);
};

/** Key cabinet without its door: twelve numbered hooks on three rows, eight keys with coloured tags. */
const keyCabinet: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const back = -0.35;
  put(body, [-0.5, 0.5], [0, 1], [-0.5, back], c.dark);
  put(body, [-0.5, -0.45], [0, 1], [back, 0.5], c.base);
  put(body, [0.45, 0.5], [0, 1], [back, 0.5], c.base);
  put(body, [-0.45, 0.45], [0.93, 1], [back, 0.5], c.base);
  put(body, [-0.45, 0.45], [0, 0.07], [back, 0.5], c.base);
  const tags = [alarm, hazard, rgb('#2a6f97'), rgb('#3f8f4a')];
  const missing = new Set([2, 5, 9, 11]);
  for (let row = 0; row < 3; row++) {
    const hy = 0.8 - row * 0.27;
    for (let column = 0; column < 4; column++) {
      const x = -0.3 + column * 0.2;
      const index = row * 4 + column;
      body.face([x * w, (hy + 0.06 - 0.5) * h, back * d + skin], [0.1 * w, 0.04 * h, 0], 2, 1, white);
      put(body, [x - 0.012, x + 0.012], [hy - 0.015, hy + 0.015], [back, 0.05], steel);
      if (missing.has(index)) continue;
      // Blade hanging from the hook, tag below it.
      body.face([x * w, (hy - 0.07 - 0.5) * h, -0.08 * d], [0.035 * w, 0.11 * h, 0], 2, 1, rgb('#c9b26a'));
      put(body, [x - 0.05, x + 0.05], [hy - 0.22, hy - 0.11], [-0.2, -0.04], tags[index % tags.length]!);
    }
  }
};

/** Pressure gauge on its stem and nut: white dial, ticks, red zone and a needle in the safe range. */
const pressureGauge: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const r = 0.5 * Math.min(w, h);
  const y0 = -h / 2;
  const dial: Vec3 = [0, h / 2 - r, 0];
  // The dial face leaves room in front for the needle and its cap, whatever the depth.
  const face = Math.min(0.4 * d, 0.5 * d - 4 * skin - 0.006);
  body.prism(dial, 2, -0.5 * d, 0.5 * face, r, 12, c.base);
  body.prism(dial, 2, 0.5 * face, face, r, 12, steel);
  body.disc([dial[0], dial[1], face + skin], 2, 0.86 * r, 12, white, 1);
  const at = (angle: number, radius: number, z: number): Vec3 => [dial[0] + Math.sin(angle) * radius, dial[1] + Math.cos(angle) * radius, z];
  const sweep = 0.75 * Math.PI;
  // Red zone: the last quarter of the scale, in two facets.
  for (let i = 0; i < 2; i++) {
    const a = sweep * (0.5 + i * 0.25);
    const b = sweep * (0.75 + i * 0.25);
    body.quad(at(a, 0.6 * r, face + 2 * skin), at(a, 0.8 * r, face + 2 * skin), at(b, 0.8 * r, face + 2 * skin), at(b, 0.6 * r, face + 2 * skin), alarm, [0, 0, 1]);
  }
  for (let i = 0; i <= 4; i++) {
    const a = -sweep + i * sweep / 2;
    const s = 0.025;
    body.quad(at(a - s, 0.66 * r, face + 3 * skin), at(a - s, 0.8 * r, face + 3 * skin), at(a + s, 0.8 * r, face + 3 * skin), at(a + s, 0.66 * r, face + 3 * skin), black, [0, 0, 1]);
  }
  hand(body, [dial[0], dial[1], face + 4 * skin], 0.15 * Math.PI, 0.72 * r, 0.06 * r, 0.003, black);
  body.prism(dial, 2, face + 4 * skin, face + 4 * skin + 0.005, 0.1 * r, 6, black);
  // Stem and hexagon nut below the dial.
  body.prism([0, 0, -0.1 * d], 1, y0 + 0.2 * h, dial[1] - 0.8 * r, Math.min(0.12 * r, 0.15 * d), 6, steel);
  body.prism([0, 0, -0.1 * d], 1, y0, y0 + 0.2 * h, Math.min(0.26 * r, 0.35 * d), 6, rgb('#b08d3a'));
};

/** Cast-iron radiator: rounded sections on two feet, joined by hidden hubs, its pipe going into the floor. */
const castIronRadiator: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const y0 = -h / 2;
  const count = Math.max(4, Math.round(w / 0.08));
  const pitch = 0.92 / count;
  const half = 0.36 * pitch;
  const centers = Array.from({ length: count }, (_, i) => -0.46 + (i + 0.5) * pitch);
  put(body, [centers[0]!, centers[count - 1]!], [0.14, 0.22], [-0.25, 0.25], c.dark);
  put(body, [centers[0]!, centers[count - 1]!], [0.8, 0.88], [-0.25, 0.25], c.dark);
  for (const x of centers) {
    put(body, [x - half, x + half], [0.08, 0.92], [-0.42, 0.42], c.base);
    body.frustum([x * w, y0 + 0.96 * h, 0], [2 * half * w, 0.08 * h, 0.84 * d], [2 * half * w, 0.4 * d], c.base);
  }
  for (const x of [centers[1]!, centers[count - 2]!]) put(body, [x - 0.6 * half, x + 0.6 * half], [0, 0.08], [-0.3, 0.3], c.dark);
  const pipe = Math.min(0.018, 0.04 * w, 0.2 * d, 0.05 * h);
  const px = 0.5 * w - 1.2 * pipe;
  body.prism([px, 0, -0.1 * d], 1, y0, y0 + 0.2 * h, pipe, 6, steel);
  body.prism([0, y0 + 0.17 * h, -0.1 * d], 0, px - 2.4 * pipe, px, 0.8 * pipe, 6, steel);
};

/** Split air conditioner: a wall unit with a slanted lower face, its air outlet and two vanes, a display. */
const wallAc: Builder = ({ body, light }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const y0 = -h / 2;
  const front = 0.5 * d - skin;
  const split = 0.32 * h;
  body.box([0, (y0 + split + h / 2 - skin) / 2, (front - 0.5 * d) / 2], [w, h / 2 - skin - y0 - split, front + 0.5 * d], c.base);
  // Lower part, slanted from 0.05 d at the bottom to the front.
  const bottomFront = 0.05 * d;
  body.frustum([0, y0 + split / 2, (bottomFront - 0.5 * d) / 2], [w, split, bottomFront + 0.5 * d], [w, front + 0.5 * d],
    c.base, [0, (front - bottomFront) / 2]);
  const dy = split;
  const dz = front - bottomFront;
  const length = Math.hypot(dy, dz);
  const n: Vec3 = [0, -dz / length, dy / length];
  const onSlope = (x: number, s: number, lift: number): Vec3 => [x, y0 + s * dy + n[1] * lift, bottomFront + s * dz + n[2] * lift];
  const outlet = (s0: number, s1: number, x: number, lift: number, tint: RGB) =>
    body.quad(onSlope(-x, s0, lift), onSlope(x, s0, lift), onSlope(x, s1, lift), onSlope(-x, s1, lift), tint, n);
  outlet(0.15, 0.75, 0.44 * w, skin, darkSteel);
  outlet(0.3, 0.36, 0.42 * w, 2 * skin, c.dark);
  outlet(0.52, 0.58, 0.42 * w, 2 * skin, c.dark);
  // Top intake grille, front crease and display.
  body.face([0, h / 2 - skin, -0.1 * d], [0.9 * w, skin, 0.5 * d], 1, 1, c.dark);
  body.face([0, y0 + 0.62 * h, front], [w - 0.01, 0.02 * h, skin], 2, 1, c.dark);
  light.face([0.34 * w, y0 + 0.46 * h, front], [0.08 * w, 0.05 * h, skin], 2, 1, rgb('#6fd4e8'));
};

/** Floor marking tape: black base with yellow chevrons (the entity colour) at 45°. */
const floorTape: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const long: Axis = size[0] >= size[2] ? 0 : 2;
  const across: Axis = long === 0 ? 2 : 0;
  const L = size[long];
  const t = size[across];
  const h = size[1];
  const base: Vec3 = [...size];
  base[1] = h - skin;
  body.box([0, -skin / 2, 0], base, black);
  // A short or wide tape keeps its chevrons inside: slant and stripe shrink with the length.
  const slant = Math.min(t, 0.4 * L);
  const stripe = Math.min(t / 2, 0.2 * L);
  const count = Math.floor((0.96 * L - stripe - slant) / (2 * stripe)) + 1;
  const span = (count - 1) * 2 * stripe + stripe + slant;
  const point = (a: number, b: number): Vec3 => {
    const p: Vec3 = [0, h / 2, 0];
    p[long] = a;
    p[across] = b;
    return p;
  };
  for (let i = 0; i < count; i++) {
    const x = -span / 2 + i * 2 * stripe;
    body.quad(point(x, -t / 2), point(x + stripe, -t / 2), point(x + stripe + slant, t / 2), point(x + slant, t / 2), c.base, [0, 1, 0]);
  }
};

/** Emergency stop: yellow housing, red mushroom head (the indicator), clear guard lifted on its hinge. */
const emergencyStop: Builder = ({ body, light }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const y0 = -h / 2;
  const front = -0.05 * d;
  put(body, [-0.5, 0.5], [0, 0.78], [-0.5, -0.05], hazard);
  const k = Math.min(w, h);
  const at: Vec3 = [0, y0 + 0.45 * h, 0];
  body.prism(at, 2, front, 0.05 * d, 0.3 * k, 10, black);
  body.prism(at, 2, 0.05 * d, 0.15 * d, 0.18 * k, 8, steel);
  light.prism(at, 2, 0.15 * d, 0.35 * d, 0.4 * k, 10, c.base, 0.3 * k);
  body.face([0, y0 + 0.1 * h, front + skin], [0.7 * w, 0.06 * h, 0], 2, 1, black);
  // Guard lifted 30° above horizontal from the top front edge.
  const hinge: Vec3 = [0, y0 + 0.78 * h, front];
  const angle = Math.PI / 6;
  const v: Vec3 = [0, Math.sin(angle), Math.cos(angle)];
  const n: Vec3 = [0, Math.cos(angle), -Math.sin(angle)];
  const length = Math.min(0.38 * h, (0.48 * d - front) / Math.cos(angle));
  const thick = Math.min(0.004, 0.02 * h);
  body.orientedBox([0, hinge[1] + v[1] * length / 2 + n[1] * thick / 2, hinge[2] + v[2] * length / 2 + n[2] * thick / 2],
    [[1, 0, 0], v, n], [0.46 * w, length / 2, thick / 2], glass);
  const rod = Math.min(0.008, 0.04 * k);
  body.prism([0, hinge[1] - rod, hinge[2] - 0.75 * rod], 0, -0.48 * w, 0.48 * w, rod, 6, darkSteel);
};

/* ---------- Lot 2 : bureau, atelier, technique, abandon (docs/38) ---------- */

const copper = rgb('#c98b12');
const rust = rgb('#8a4b2a');
const grass = rgb('#3f8f4a');
const sand = rgb('#c9b26a');

/** A square-section bar from `p` to `q` (cables, rods, arms). */
function rod(m: Mesher, p: Vec3, q: Vec3, half: number, color: RGB) {
  const dir: Vec3 = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
  const length = Math.hypot(...dir);
  const u: Vec3 = [dir[0] / length, dir[1] / length, dir[2] / length];
  const ref: Vec3 = Math.abs(u[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
  const dot = ref[0] * u[0] + ref[1] * u[1] + ref[2] * u[2];
  const raw: Vec3 = [ref[0] - dot * u[0], ref[1] - dot * u[1], ref[2] - dot * u[2]];
  const n = Math.hypot(...raw);
  const v: Vec3 = [raw[0] / n, raw[1] / n, raw[2] / n];
  const t: Vec3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  m.orientedBox([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2], [u, v, t], [length / 2, half, half], color);
}

/** Seven-segment digit drawn with flat faces in the plane z = `z`, facing +z. */
const digitSegments = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'];
function digit(m: Mesher, cx: number, cy: number, z: number, cw: number, ch: number, value: number, color: RGB) {
  const t = 0.18 * cw;
  const bars: Record<string, [number, number, number, number]> = {
    a: [cx, cy + ch / 2 - t / 2, cw, t], g: [cx, cy, cw, t], d: [cx, cy - ch / 2 + t / 2, cw, t],
    f: [cx - cw / 2 + t / 2, cy + ch / 4, t, ch / 2], b: [cx + cw / 2 - t / 2, cy + ch / 4, t, ch / 2],
    e: [cx - cw / 2 + t / 2, cy - ch / 4, t, ch / 2], c: [cx + cw / 2 - t / 2, cy - ch / 4, t, ch / 2],
  };
  for (const s of digitSegments[value]!) {
    const [x, y, sw, sh] = bars[s]!;
    m.face([x, y, z], [sw, sh, 0], 2, 1, color);
  }
}

/** A flat quad turned by `angle` about the vertical, at height `y` (cards, patterns on the floor). */
function flatQuad(m: Mesher, cx: number, cz: number, y: number, hw: number, hd: number, angle: number, color: RGB, diamond = false) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const at = (x: number, z: number): Vec3 => [cx + c * x - s * z, y, cz + s * x + c * z];
  if (diamond) m.quad(at(0, -hd), at(hw, 0), at(0, hd), at(-hw, 0), color, [0, 1, 0]);
  else m.quad(at(-hw, -hd), at(hw, -hd), at(hw, hd), at(-hw, hd), color, [0, 1, 0]);
}

/**
 * Rotary phone: sloped base, dial with ten finger holes, finger stop and number card; the handset
 * (bar and two round cups) rests on its cradle forks, its coiled cord runs down the left side.
 */
const rotaryPhone: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const y0 = -h / 2;
  const top = y0 + 0.5 * h;
  body.frustum([0, y0 + 0.25 * h, 0], [w, 0.5 * h, d], [0.82 * w, 0.9 * d], c.base, [0, -0.05 * d]);
  const r = 0.21 * Math.min(w, d);
  const dial: Vec3 = [0, 0, 0.15 * d];
  const plate = top + 0.06 * h;
  body.prism(dial, 1, top, plate, r, 8, steel);
  for (let i = 0; i < 10; i++) {
    const angle = -0.4 * Math.PI + i * 0.16 * Math.PI;
    body.disc([Math.sin(angle) * 0.68 * r, plate + skin, dial[2] - Math.cos(angle) * 0.68 * r], 1, 0.14 * r, 5, black, 1);
  }
  body.disc([0, plate + skin, dial[2]], 1, 0.36 * r, 8, white, 1);
  body.box([Math.sin(0.62 * Math.PI) * 0.9 * r, plate + 0.03 * h, dial[2] - Math.cos(0.62 * Math.PI) * 0.9 * r], [0.08 * r, 0.06 * h, 0.08 * r], steel);
  // Cradle forks, handset bar and its two cups (wider at the mouth, turned down).
  for (const x of [-0.27, 0.27]) put(body, [x - 0.04, x + 0.04], [0.5, 0.7], [-0.32, -0.24], c.dark);
  put(body, [-0.4, 0.4], [0.7, 0.82], [-0.34, -0.22], c.base);
  const cup = 0.13 * Math.min(w, d);
  for (const x of [-0.36, 0.36]) body.prism([x * w, 0, -0.28 * d], 1, y0 + 0.54 * h, y0 + 0.8 * h, cup, 8, c.base, 0.7 * cup);
  // Coiled cord: a zigzag from the left cup down the side into the base.
  const k = 0.02 * Math.min(w, h, d);
  const cord: Vec3[] = [[-0.36, 0.6, -0.28], [-0.47, 0.46, -0.2], [-0.47, 0.34, -0.36], [-0.47, 0.22, -0.2], [-0.42, 0.1, -0.28]]
    .map(([x, y, z]): Vec3 => [x! * w, y0 + y! * h, z! * d]);
  for (let i = 0; i < cord.length - 1; i++) rod(body, cord[i]!, cord[i + 1]!, k, black);
};

/** Letter tray: three shelves between two side panels, papers in the bottom and top ones. */
const letterTray: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const put = fitted(size);
  put(body, [-0.5, -0.46], [0, 1], [-0.5, 0.5], c.base);
  put(body, [0.46, 0.5], [0, 1], [-0.5, 0.5], c.base);
  put(body, [-0.46, 0.46], [0, 1], [-0.5, -0.44], c.dark);
  for (let i = 0; i < 3; i++) {
    const b = i * 0.34;
    put(body, [-0.46, 0.46], [b, b + 0.04], [-0.44, 0.5], c.base);
    put(body, [-0.46, 0.46], [b + 0.04, b + 0.09], [0.44, 0.5], c.base);
    if (i !== 1) put(body, [-0.38, 0.38], [b + 0.04, b + 0.07], [-0.42, 0.36], white);
  }
  put(body, [-0.3, 0.3], [0.08, 0.1], [-0.4, 0.3], rgb('#e8d9a8'));
};

/** Architect lamp clamped to a desk edge: C clamp, two arms with their joints, conical shade. */
const architectLamp: Builder = ({ body, light }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const y0 = -h / 2;
  const k = Math.min(w, d);
  const t = Math.min(0.012, 0.05 * k, 0.03 * h);
  put(body, [-0.46, -0.34], [0, 0.3], [-0.5, -0.38], darkSteel);
  put(body, [-0.46, -0.34], [0.24, 0.3], [-0.38, -0.05], darkSteel);
  put(body, [-0.46, -0.34], [0, 0.05], [-0.38, -0.12], darkSteel);
  body.prism([-0.4 * w, 0, -0.2 * d], 1, y0 + 0.05 * h, y0 + 0.14 * h, 0.04 * k, 6, steel);
  const z = -0.2 * d;
  const r = Math.min(0.2 * w, 0.28 * d, 0.12 * h);
  const shade = Math.min(0.16 * h, 1.2 * r);
  const p0: Vec3 = [-0.4 * w, y0 + 0.3 * h, z];
  const p1: Vec3 = [-0.12 * w, y0 + 0.88 * h, z];
  const p2: Vec3 = [0.22 * w, y0 + 0.74 * h, z];
  rod(body, p0, p1, t, c.base);
  rod(body, p1, p2, t, c.base);
  for (const p of [p0, p1]) body.prism(p, 2, z - 2 * t, z + 2 * t, 1.5 * t, 6, steel);
  body.prism([p2[0], 0, z], 1, p2[1] - shade, p2[1], r, 10, c.base, 0.35 * r);
  light.disc([p2[0], p2[1] - shade - skin, z], 1, 0.8 * r, 10, rgb('#fff2b0'), -1);
};

/** Breaker panel, cover off: two rows of six breakers, one tripped (lever down), labels and a warning sticker. */
const breakerPanel: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const y0 = -h / 2;
  const panel = 0.1 * d;
  put(body, [-0.5, 0.5], [0, 1], [-0.5, 0.1], c.base);
  body.face([0, 0, panel + skin], [0.9 * w, 0.92 * h, 0], 2, 1, c.dark);
  body.face([0.36 * w, y0 + 0.9 * h, panel + 2 * skin], [0.1 * w, 0.06 * h, 0], 2, 1, hazard);
  const tripped = 7;
  for (let row = 0; row < 2; row++) {
    const yc = row ? 0.3 : 0.68;
    put(body, [-0.42, 0.42], [yc - 0.12, yc + 0.12], [0.1, 0.3], white);
    body.face([0, y0 + (yc - 0.17) * h, panel + 2 * skin], [0.84 * w, 0.05 * h, 0], 2, 1, paper);
    for (let j = 0; j < 6; j++) {
      const x = -0.35 + j * 0.14;
      if (j) body.face([(x - 0.07) * w, y0 + yc * h, 0.3 * d + skin], [0.008 * w, 0.24 * h, 0], 2, 1, steel);
      const lever = yc + (row * 6 + j === tripped ? -0.05 : 0.05);
      put(body, [x - 0.025, x + 0.025], [lever - 0.04, lever + 0.04], [0.3, 0.46], black);
    }
  }
};

/** Electricity meter on its board: index on five number wheels (04172), rotating disc mark, terminal cover, cables. */
const electricMeter: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 1], [-0.5, -0.3], wood);
  put(body, [-0.42, 0.42], [0.3, 0.96], [-0.3, 0.3], c.base);
  put(body, [-0.36, 0.36], [0.12, 0.3], [-0.3, 0.22], c.dark);
  const front = 0.3 * d;
  body.face([0, y0 + 0.65 * h, front + skin], [0.72 * w, 0.54 * h, 0], 2, 1, rgb('#d9dde0'));
  body.face([0, y0 + 0.78 * h, front + 2 * skin], [0.66 * w, 0.13 * h, 0], 2, 1, black);
  [0, 4, 1, 7, 2].forEach((value, i) => {
    const x = (-0.24 + i * 0.12) * w;
    body.face([x, y0 + 0.78 * h, front + 3 * skin], [0.1 * w, 0.1 * h, 0], 2, 1, white);
    digit(body, x, y0 + 0.78 * h, front + 4 * skin, 0.06 * w, 0.075 * h, value, black);
  });
  body.face([0, y0 + 0.52 * h, front + 2 * skin], [0.6 * w, 0.02 * h, 0], 2, 1, steel);
  body.face([0.12 * w, y0 + 0.52 * h, front + 3 * skin], [0.05 * w, 0.025 * h, 0], 2, 1, alarm);
  const cable = 0.04 * Math.min(w, d);
  for (const x of [-0.15, 0.15]) body.prism([x * w, 0, 0], 1, y0, y0 + 0.14 * h, cable, 6, black);
};

/** Junction box: lid with four screws and a warning sticker, three glands and their cables going down. */
const junctionBox: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0.35, 1], [-0.5, 0.2], c.base);
  put(body, [-0.46, 0.46], [0.38, 0.97], [0.2, 0.4], c.light);
  const lid = 0.4 * d + skin;
  for (const x of [-0.38, 0.38]) for (const y of [0.44, 0.91]) body.disc([x * w, y0 + y * h, lid], 2, 0.04 * Math.min(w, h), 6, steel, 1);
  body.face([0, y0 + 0.68 * h, lid], [0.2 * w, 0.12 * h, 0], 2, 1, hazard);
  const gland = Math.min(0.07 * w, 0.3 * d);
  const sheaths = [black, rgb('#8b9399'), rgb('#2a6f97')];
  [-0.3, 0, 0.3].forEach((x, i) => {
    body.prism([x * w, 0, -0.15 * d], 1, y0 + 0.27 * h, y0 + 0.36 * h, gland, 6, darkSteel);
    body.prism([x * w, 0, -0.15 * d], 1, y0, y0 + 0.3 * h, 0.6 * gland, 6, sheaths[i]!);
  });
};

/**
 * Pedestal fan without its guard: round foot, pole with its height collar, motor pod, and a large
 * three-bladed propeller (pitched blades, wide and swept at the tip) on its hub.
 */
const pedestalFan: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const y0 = -h / 2;
  const k = Math.min(w, d);
  const R = Math.min(0.45 * w, 0.32 * h);
  const cy = h / 2 - R;
  body.prism([0, 0, 0], 1, y0, y0 + 0.03 * h, 0.45 * k, 10, c.dark, 0.4 * k);
  const pz = -Math.max(0.1 * d, Math.min(0.25 * d, 0.3 * k));
  const motor = Math.min(0.24 * R, 0.2 * d);
  body.prism([0, 0, pz], 1, y0 + 0.03 * h, cy - 0.5 * motor, 0.03 * k, 6, steel);
  body.prism([0, 0, pz], 1, y0 + 0.45 * h, y0 + 0.5 * h, 0.05 * k, 6, c.dark);
  body.prism([0, cy, 0], 2, -0.45 * d, -0.3 * d, 0.6 * motor, 8, c.dark, motor);
  body.prism([0, cy, 0], 2, -0.3 * d, 0.02 * d, motor, 8, c.base);
  body.prism([0, cy, 0], 2, 0.02 * d, 0.2 * d, 0.6 * motor, 8, steel);
  body.prism([0, cy, 0], 2, 0.2 * d, 0.27 * d, 0.6 * motor, 8, c.base, 0.25 * motor);
  // Blades: flat pitched plates (z rises across the chord), so each one stays convex: a twisted
  // blade is not, and its faces would be turned inside out.
  const pitch = Math.min(0.6, 0.6 * d / R);
  const thick = 0.012 * d;
  for (let i = 0; i < 3; i++) {
    const a = Math.PI / 2 + i * 2 * Math.PI / 3;
    // Corner index: tip (1), leading edge (2), front face (4).
    const corner = (index: number): Vec3 => {
      const tip = (index & 1) !== 0;
      const x = tip ? 0.97 * R : 0.4 * motor;
      const y = (index & 2 ? 0.5 : -0.5) * (tip ? 0.62 * R : 0.3 * R) - (tip ? 0.12 * R : 0);
      const z = 0.11 * d + pitch * y + (index & 4 ? thick : -thick);
      return [Math.cos(a) * x - Math.sin(a) * y, cy + Math.sin(a) * x + Math.cos(a) * y, z];
    };
    body.hexahedron(Array.from({ length: 8 }, (_, index) => corner(index)), c.dark);
  }
};

/** Round extractor in a square wall plate: housing, dark grille, five slats and a hub. */
const extractorFan: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const R = 0.44 * Math.min(w, h);
  put(body, [-0.5, 0.5], [0, 1], [-0.5, -0.3], c.base);
  body.prism([0, 0, 0], 2, -0.3 * d, 0.1 * d, R, 12, c.light);
  body.disc([0, 0, 0.1 * d + skin], 2, 0.9 * R, 12, darkSteel, 1);
  for (const f of [-0.56, -0.28, 0, 0.28, 0.56]) {
    const y = f * R;
    const half = 0.92 * Math.sqrt((0.85 * R) ** 2 - y * y);
    body.box([0, y, 0.2 * d], [2 * half, 0.1 * R, 0.2 * d], c.base);
  }
  body.prism([0, 0, 0], 2, 0.1 * d, 0.36 * d, 0.16 * R, 8, steel);
};

/** Manhole cover in its square frame: ribbed lid and two lifting holes, flush with the floor. */
const manholeCover: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const y0 = -h / 2;
  const R = 0.46 * Math.min(w, d);
  body.box([0, y0 + 0.35 * h, 0], [w, 0.7 * h, d], c.dark);
  body.prism([0, 0, 0], 1, y0 + 0.2 * h, h / 2 - skin, R, 12, c.base);
  for (const z of [-0.75, -0.45, -0.15, 0.15, 0.45, 0.75]) {
    const half = 0.9 * Math.sqrt(R * R - (z * R) ** 2);
    body.face([0, h / 2 - skin, z * R], [2 * half, skin, 0.08 * R], 1, 1, c.light);
  }
  for (const x of [-0.6, 0.6]) body.disc([x * R, h / 2, 0], 1, 0.06 * R, 6, black, 1);
};

/** Gutter grate: dark slot under a steel frame and cross bars, flush with the floor. */
const drainGrate: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const long: Axis = size[0] >= size[2] ? 0 : 2;
  const across: Axis = long === 0 ? 2 : 0;
  const L = size[long];
  const t = size[across];
  const h = size[1];
  const base: Vec3 = [...size];
  base[1] = h - skin;
  body.box([0, -skin / 2, 0], base, black);
  const border = Math.min(0.12 * t, 0.15 * L);
  const plate = (a: number, b: number, sa: number, sb: number) => {
    const center: Vec3 = [0, h / 2 - skin, 0];
    center[long] = a;
    center[across] = b;
    const extent: Vec3 = [0, skin, 0];
    extent[long] = sa;
    extent[across] = sb;
    body.face(center, extent, 1, 1, c.base);
  };
  for (const side of [-1, 1]) {
    plate(0, side * (t - border) / 2, L, border);
    plate(side * (L - border) / 2, 0, border, t - 2 * border);
  }
  const bar = Math.min(0.25 * t, 0.03, 0.1 * L);
  const count = Math.max(1, Math.floor((L - 2 * border) / (2.5 * bar)));
  const pitch = (L - 2 * border) / count;
  for (let i = 0; i < count; i++) plate(-L / 2 + border + (i + 0.5) * pitch, 0, bar, t - 2 * border);
};

/** Bench vice: base plate with two bolts, fixed and moving jaws with steel faces, slide, screw and tommy bar. */
const benchVise: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const y0 = -h / 2;
  const k = Math.min(w, h);
  put(body, [-0.42, 0.42], [0, 0.1], [-0.46, 0.2], c.dark);
  put(body, [-0.34, 0.34], [0.1, 0.78], [-0.46, -0.08], c.base);
  put(body, [-0.32, 0.32], [0.6, 1], [-0.12, -0.06], steel);
  put(body, [-0.32, 0.32], [0.6, 1], [0.02, 0.08], steel);
  put(body, [-0.3, 0.3], [0.12, 0.78], [0.06, 0.36], c.base);
  put(body, [-0.12, 0.12], [0.1, 0.34], [-0.3, 0.4], c.dark);
  for (const x of [-0.37, 0.37]) body.disc([x * w, y0 + 0.1 * h + skin, 0.12 * d], 1, 0.04 * Math.min(w, d), 6, steel, 1);
  const sy = y0 + 0.45 * h;
  body.prism([0, sy, 0], 2, 0.36 * d, 0.46 * d, 0.05 * k, 6, steel);
  const bar = Math.min(0.018 * k, 0.03 * d);
  body.prism([0, sy, 0.46 * d], 0, -0.42 * w, 0.42 * w, bar, 6, steel);
  for (const sx of [-1, 1]) body.prism([0, sy, 0.46 * d], 0, sx > 0 ? 0.42 * w : -0.48 * w, sx > 0 ? 0.48 * w : -0.42 * w, Math.min(0.04 * k, 0.035 * d), 6, darkSteel);
};

/**
 * Tool pegboard: a hammer, three pliers (standard, long-nose, cutting), a set of four combination
 * wrenches (open end up, ring end down, by size), three screwdrivers and an adjustable wrench.
 * Tools are placed in fractions of the board: x from −0.5 to 0.5, y from 0 (bottom) to 1 (top).
 */
const toolPegboard: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const front = -0.2;
  const z0 = front * d;
  put(body, [-0.5, 0.5], [0, 1], [-0.5, front], c.base);
  const slab = (x0: number, x1: number, y0: number, y1: number, t: number, tint: RGB) => put(body, [x0, x1], [y0, y1], [front, front + t], tint);
  const at = (x: number, y: number, z: number): Vec3 => [x * w, (y - 0.5) * h, z];
  const half = Math.min(0.12 * d, 0.006 * w, 0.012 * h);
  const bar = (x0: number, y0: number, x1: number, y1: number, tint: RGB) => rod(body, at(x0, y0, z0 + half), at(x1, y1, z0 + half), half, tint);
  const blue = rgb('#2a6f97');
  // Hammer.
  slab(-0.43, -0.4, 0.12, 0.74, 0.2, wood);
  slab(-0.47, -0.35, 0.74, 0.86, 0.4, steel);
  // Pliers: two grips meeting at the pivot, then the jaws.
  const pliers = [[-0.29, 0.014, 0.74, alarm], [-0.21, 0.009, 0.84, blue], [-0.13, 0.018, 0.66, hazard]] as const;
  for (const [x, jaw, top, grip] of pliers) {
    for (const side of [-1, 1]) bar(x + side * 0.028, 0.12, x + side * 0.008, 0.5, grip);
    slab(x - jaw, x + jaw, 0.5, top, 0.3, steel);
  }
  // Combination wrenches hanging from the top row, smallest first.
  const ring = (x: number, y: number, radius: number) => {
    body.prism(at(x, y, 0), 2, z0, z0 + 0.2 * d, radius, 6, steel, radius, 0);
    body.disc(at(x, y, z0 + 0.2 * d + skin), 2, 0.5 * radius, 6, black, 1, 0);
  };
  [0.03, 0.034, 0.038, 0.042].forEach((s, i) => {
    const x = -0.04 + i * 0.06;
    const top = 0.86;
    const bottom = top - 0.5 - 0.06 * i;
    const hy = 1.2 * s * w / h;
    const radius = Math.min(0.5 * s * w, 0.5 * hy * h);
    slab(x - s / 2, x + s / 2, top - hy, top, 0.2, steel);
    body.face(at(x, top - 0.3 * hy, z0 + 0.2 * d + skin), [0.4 * s * w, 0.6 * hy * h, 0], 2, 1, black);
    slab(x - 0.22 * s, x + 0.22 * s, bottom + radius / h, top - hy, 0.16, steel);
    ring(x, bottom + radius / h, radius);
  });
  // Screwdrivers: handle up, shaft down.
  const drivers = [[0.21, 0.26, alarm], [0.26, 0.32, hazard], [0.31, 0.38, blue]] as const;
  for (const [x, tip, grip] of drivers) {
    slab(x - 0.014, x + 0.014, 0.6, 0.84, 0.4, grip);
    slab(x - 0.004, x + 0.004, tip, 0.6, 0.2, steel);
  }
  // Adjustable wrench: handle with its hole, head, fixed and moving jaws, worm.
  slab(0.405, 0.435, 0.16, 0.62, 0.2, steel);
  slab(0.385, 0.455, 0.62, 0.72, 0.24, steel);
  slab(0.385, 0.405, 0.72, 0.86, 0.24, steel);
  slab(0.435, 0.455, 0.72, 0.8, 0.24, steel);
  body.face(at(0.42, 0.67, z0 + 0.24 * d + skin), [0.012 * w, 0.06 * h, 0], 2, 1, darkSteel);
  body.disc(at(0.42, 0.22, z0 + 0.2 * d + skin), 2, Math.min(0.008 * w, 0.03 * h), 6, black, 1);
};

/** Hammer lying on its side: wooden handle, rubber grip, head with striking face and claw. */
const hammer: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.44, 0.32], [0.04, 0.6], [-0.14, 0.14], wood);
  put(body, [-0.5, -0.12], [0, 0.66], [-0.17, 0.17], c.base);
  put(body, [0.3, 0.48], [0, 1], [-0.1, 0.15], steel);
  body.prism([0.39 * w, y0 + 0.5 * h, 0], 2, 0.15 * d, 0.5 * d, Math.min(0.48 * h, 0.09 * w), 8, steel);
  // Claw: tapering towards −z. Corner index: +x (1), top (2), front (4).
  body.hexahedron(Array.from({ length: 8 }, (_, index): Vec3 => {
    const front = (index & 4) !== 0;
    const x = front ? (index & 1 ? 0.48 : 0.3) : (index & 1 ? 0.45 : 0.33);
    const y = front ? (index & 2 ? 1 : 0) : (index & 2 ? 0.5 : 0.1);
    return [x * w, y0 + y * h, (front ? -0.1 : -0.5) * d];
  }), steel);
};

/** Adjustable wrench lying flat: tapered handle with its hole, head, fixed and moving jaws, worm. */
const adjustableWrench: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const y0 = -h / 2;
  body.hexahedron(Array.from({ length: 8 }, (_, index): Vec3 => {
    const head = (index & 1) !== 0;
    return [(head ? 0.2 : -0.5) * w, y0 + (index & 2 ? 0.8 : 0) * h, (index & 4 ? 1 : -1) * (head ? 0.26 : 0.18) * d];
  }), c.base);
  put(body, [0.18, 0.42], [0, 1 - skin / h], [-0.5, 0.5], c.base);
  put(body, [0.42, 0.5], [0, 1], [0.12, 0.5], c.base);
  put(body, [0.42, 0.5], [0.05, 0.95], [-0.5, -0.18], c.base);
  body.disc([-0.4 * w, y0 + 0.8 * h + skin, 0], 1, 0.1 * Math.min(w, d), 6, black, 1);
  body.face([0.3 * w, h / 2, -0.1 * d], [0.1 * w, 0, 0.4 * d], 1, 1, c.dark);
};

/** Screwdriver lying along its length: hexagonal handle, ferrule, shaft and flat tip. */
const screwdriver: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const r = 0.48 * Math.min(h, d);
  body.prism([0, 0, 0], 0, -0.5 * w, -0.08 * w, r, 6, c.base, 0.9 * r);
  body.prism([0, 0, 0], 0, -0.08 * w, -0.02 * w, 0.55 * r, 6, steel);
  body.prism([0, 0, 0], 0, -0.02 * w, 0.44 * w, 0.2 * r, 6, steel);
  body.box([0.47 * w, 0, 0], [0.06 * w, 0.6 * r, 0.14 * r], steel);
};

/** Hand truck: two rails, three cross bars, handle with its grip, toe plate, wheels on an axle. */
const handTruck: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const y0 = -h / 2;
  for (const x of [-1, 1]) put(body, x < 0 ? [-0.4, -0.33] : [0.33, 0.4], [0.03, 0.99], [-0.2, -0.1], c.base);
  for (const y of [0.3, 0.55, 0.8]) put(body, [-0.33, 0.33], [y - 0.015, y + 0.015], [-0.18, -0.12], c.base);
  put(body, [-0.4, 0.4], [0.95, 0.99], [-0.19, -0.11], c.base);
  put(body, [-0.25, 0.25], [0.945, 1], [-0.2, -0.1], black);
  put(body, [-0.45, 0.45], [0, 0.03], [-0.2, 0.5], steel);
  const R = Math.min(0.12 * h, 0.3 * d, 0.25 * w);
  const wheel: Vec3 = [0, y0 + R, -0.5 * d + R];
  for (const sx of [-1, 1]) {
    body.prism(wheel, 0, sx * 0.41 * w, sx * (0.5 * w - skin), R, 10, black);
    body.disc([sx * 0.5 * w, wheel[1], wheel[2]], 0, 0.45 * R, 8, steel, sx as 1 | -1);
  }
  body.prism(wheel, 0, -0.41 * w, 0.41 * w, 0.15 * R, 6, steel);
};

/**
 * Welding cart: oxygen and acetylene bottles strapped on a two-wheeled cart, their two hoses
 * gathered by a clamp into one hose that runs down, coils on the floor in front and ends at the
 * torch lying there. The cart keeps the back two thirds of the box, the coil and torch the front.
 */
const weldingCart: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.46, 0.46], [0.03, 0.08], [-0.47, 0.1], c.dark);
  put(body, [-0.1, 0.1], [0, 0.03], [0.03, 0.1], c.dark);
  for (const x of [-0.41, 0.41]) put(body, [x - 0.03, x + 0.03], [0.08, 0.99], [-0.47, -0.4], c.base);
  put(body, [-0.44, 0.44], [0.95, 0.99], [-0.47, -0.4], c.base);
  put(body, [-0.38, 0.38], [0.6, 0.64], [-0.4, -0.3], c.dark);
  const R = Math.min(0.08 * h, 0.13 * d, 0.12 * w);
  for (const sx of [-1, 1]) body.prism([0, y0 + R, -0.5 * d + R], 0, sx > 0 ? 0.4 * w : -0.5 * w, sx > 0 ? 0.5 * w : -0.4 * w, R, 8, black);
  const r = Math.min(0.2 * w, 0.23 * d);
  const zb = -0.17 * d;
  const bottles = [[-0.22, black, white], [0.22, rgb('#7a2a2a'), rgb('#5a1f1f')]] as const;
  for (const [x, bodyColor, shoulder] of bottles) {
    const at: Vec3 = [x * w, 0, zb];
    body.prism(at, 1, y0 + 0.08 * h, y0 + 0.78 * h, r, 8, bodyColor);
    body.prism(at, 1, y0 + 0.78 * h, y0 + 0.88 * h, r, 8, shoulder, 0.3 * r);
    body.box([x * w, y0 + 0.92 * h, zb], [0.5 * r, 0.08 * h, 0.5 * r], steel);
    body.prism([x * w, y0 + 0.93 * h, zb], 2, zb + 0.25 * r, zb + 0.6 * r, 0.15 * r, 6, steel);
  }
  // The two hoses meet at a clamp in front of the bottles and go on as one.
  const hose = Math.min(0.012, 0.02 * Math.min(w, d), 0.01 * h);
  const clamp: Vec3 = [0, y0 + 0.7 * h, zb + 0.95 * r];
  rod(body, [-0.22 * w, y0 + 0.93 * h, zb + 0.6 * r], clamp, hose, rgb('#2a6f97'));
  rod(body, [0.22 * w, y0 + 0.93 * h, zb + 0.6 * r], clamp, hose, alarm);
  body.box(clamp, [4 * hose, 5 * hose, 3 * hose], steel);
  // Coil on the floor: one turn and a half, the hose arriving at its back.
  const rc = Math.min(0.17 * w, 0.13 * d);
  const coil = (k: number): Vec3 => {
    const turn = k / 6;
    const radius = turn < 1 ? rc : 0.8 * rc;
    // Lifted by half a hose: the slanting segments of the second turn must not dip under the floor.
    const y = y0 + (turn < 1 ? 1.5 : 3.5) * hose;
    const a = k * Math.PI / 3;
    return [-0.2 * w + Math.sin(a) * radius, y, 0.3 * d - Math.cos(a) * radius];
  };
  rod(body, clamp, coil(0), hose, black);
  for (let k = 0; k < 9; k++) rod(body, coil(k), coil(k + 1), hose, black);
  // Torch lying on the floor: grip, valve ring, neck and nozzle.
  const rt = Math.min(0.022, 0.05 * w, 0.04 * d);
  const ty = y0 + rt;
  const tz = 0.38 * d;
  rod(body, coil(9), [0.1 * w, ty, tz], hose, black);
  body.prism([0, ty, tz], 0, 0.1 * w, 0.3 * w, rt, 6, darkSteel);
  body.prism([0, ty, tz], 0, 0.3 * w, 0.33 * w, 0.8 * rt, 6, copper);
  rod(body, [0.33 * w, ty, tz], [0.42 * w, ty, 0.43 * d], 0.35 * rt, steel);
  rod(body, [0.42 * w, ty, 0.43 * d], [0.46 * w, y0 + 0.6 * rt, 0.46 * d], 0.5 * rt, copper);
};

/** Cables hanging from a broken ceiling box: five sheaths, two of them bent, bare copper at three ends. */
const hangingCables: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const y0 = -h / 2;
  const half = Math.min(0.008, 0.03 * Math.min(w, d));
  // Cables start inside the ceiling box, clear of its top whatever the height.
  const top = 1 - Math.max(0.03, 1.5 * half / h);
  const P = (x: number, y: number, z: number): Vec3 => [x * w, y0 + Math.min(y, top) * h, z * d];
  put(body, [-0.36, 0.36], [0.96, 1], [-0.36, 0.36], c.dark);
  const cables: readonly (readonly [readonly Vec3[], RGB, boolean])[] = [
    [[P(-0.3, 0.97, -0.1), P(-0.32, 0.15, -0.05)], c.base, true],
    [[P(-0.1, 0.97, 0.1), P(-0.05, 0.55, 0.15), P(0.1, 0.3, 0.25)], rgb('#8b9399'), false],
    [[P(0.05, 0.97, -0.15), P(0, 0.4, -0.2)], alarm, true],
    [[P(0.2, 0.97, 0.05), P(0.3, 0.6, 0), P(0.32, 0.1, 0.1)], rgb('#2a6f97'), true],
    [[P(0.3, 0.97, -0.25), P(0.15, 0.7, -0.3)], c.base, false],
  ];
  for (const [points, tint, bare] of cables) {
    for (let i = 0; i + 1 < points.length; i++) rod(body, points[i]!, points[i + 1]!, half, tint);
    if (!bare) continue;
    const a = points[points.length - 2]!;
    const b = points[points.length - 1]!;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const tip = 0.04 * h / len;
    rod(body, b, [b[0] + (b[0] - a[0]) * tip, b[1] + (b[1] - a[1]) * tip, b[2] + (b[2] - a[2]) * tip], 0.6 * half, copper);
  }
};

/** Fallen ceiling tile, broken in two on the floor, with a loose chip and its perforations. */
const fallenCeilingTile: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const y0 = -h / 2;
  const top = 0.7;
  // Corner index: +x (1), top (2), front (4); the break runs from 0.25 (back) to 0.4 (front).
  body.hexahedron(Array.from({ length: 8 }, (_, index): Vec3 => [
    (index & 1 ? (index & 4 ? 0.4 : 0.25) : -0.5) * w, y0 + (index & 2 ? top : 0) * h, (index & 4 ? 0.5 : -0.5) * d]), c.base);
  body.hexahedron(Array.from({ length: 8 }, (_, index): Vec3 => {
    const far = (index & 1) !== 0;
    const lift = far ? 0 : 0.3;
    return [(far ? 0.48 : 0.3) * w, y0 + (lift + (index & 2 ? top : 0)) * h, (index & 4 ? 0.1 : -0.45) * d];
  }), c.base);
  body.box([0.42 * w, y0 + 0.3 * h, 0.3 * d], [0.08 * w, 0.6 * h, 0.1 * d], c.dark);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    body.face([(-0.38 + i * 0.22) * w, y0 + top * h + skin, (-0.3 + j * 0.3) * d], [0.04 * w, 0, 0.04 * d], 1, 1, c.dark);
  }
};

/**
 * Rubble pile: a heap in two skewed mounds, tumbled concrete and brick chunks lying on it (some
 * rolled to the foot), a broken slab leaning on the heap, two bent rebars.
 */
const rubblePile: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const y0 = -h / 2;
  const s = Math.min(w, d);
  // Mound: a turned rectangle and a smaller copy of it higher up, so the sides stay flat. Turned in
  // fractions of the box, then stretched to it: a flat box gets a sheared heap, never an overflow.
  const mound = (cx: number, cz: number, bottom: number, top: number, hw: number, hd: number, angle: number, scale: number, shift: readonly [number, number], tint: RGB) => {
    const ca = Math.cos(angle);
    const sa = Math.sin(angle);
    body.hexahedron(Array.from({ length: 8 }, (_, index): Vec3 => {
      const up = (index & 2) !== 0;
      const k = up ? scale : 1;
      const x = (index & 1 ? 1 : -1) * hw * k;
      const z = (index & 4 ? 1 : -1) * hd * k;
      return [(cx + ca * x - sa * z + (up ? shift[0] : 0)) * w, y0 + (up ? top : bottom) * h, (cz + sa * x + ca * z + (up ? shift[1] : 0)) * d];
    }), tint);
  };
  mound(0, 0, 0, 0.55, 0.43, 0.39, 0.12, 0.35, [0.05, -0.04], c.base);
  mound(-0.1, 0.02, 0.3, 0.8, 0.2, 0.18, -0.5, 0.4, [0.04, 0], c.dark);
  const brick = rgb('#9c4a3a');
  const tumbled = (fx: number, bottom: number, fz: number, half: Vec3, yaw: number, pitch: number, tint: RGB) => {
    const [cy, sy, cp, sp] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch)];
    const rise = Math.abs(sp) * half[0] + cp * half[1];
    // A flat box keeps the top chunk under its lid.
    body.orientedBox([fx * w, Math.min(y0 + bottom * h + rise + skin, h / 2 - rise), fz * d],
      [[cy * cp, sp, sy * cp], [-cy * sp, cp, -sy * sp], [-sy, 0, cy]], half, tint);
  };
  const chunks = [
    [-0.33, 0, 0.24, 0.09, 0.06, 0.07, 0.4, 0.3, c.light], [0.32, 0, -0.16, 0.08, 0.05, 0.06, 1.1, -0.25, brick],
    [0.3, 0, 0.25, 0.06, 0.05, 0.05, 1.7, 0.5, c.dark], [-0.1, 0.38, 0.2, 0.08, 0.06, 0.07, 2, 0.35, c.light],
    [0.12, 0.45, -0.12, 0.09, 0.06, 0.07, 0.8, -0.3, brick], [-0.26, 0.26, -0.16, 0.08, 0.05, 0.06, 2.6, 0.2, c.dark],
    [-0.04, 0.74, 0, 0.07, 0.05, 0.06, 1.4, 0.4, brick],
  ] as const;
  for (const [fx, bottom, fz, a, b, t, yaw, pitch, tint] of chunks) tumbled(fx, bottom, fz, [a * s, b * s, t * s], yaw, pitch, tint);
  // Broken slab leaning on the heap, thin along its second axis.
  tumbled(0.18, 0, 0.18, [0.15 * s, 0.025 * s, 0.11 * s], 0.5, 0.6, c.light);
  const k = 0.012 * s;
  rod(body, [-0.05 * w, y0 + 0.45 * h, 0.02 * d], [0.12 * w, y0 + 0.95 * h, -0.05 * d], k, rust);
  rod(body, [0.12 * w, y0 + 0.95 * h, -0.05 * d], [0.26 * w, y0 + 0.86 * h, -0.02 * d], k, rust);
  rod(body, [0.2 * w, y0 + 0.15 * h, 0.22 * d], [0.34 * w, y0 + 0.45 * h, 0.34 * d], k, rust);
};

/** A flat hand in the plane z = `z`, facing +z: two triangles where a bar would cost twelve. */
function flatHand(m: Mesher, cx: number, cy: number, z: number, angle: number, length: number, width: number, color: RGB) {
  const u = [Math.sin(angle), Math.cos(angle)] as const;
  const v = [-u[1] * width / 2, u[0] * width / 2] as const;
  const at = (s: number, side: number): Vec3 => [cx + u[0] * s * length + side * v[0], cy + u[1] * s * length + side * v[1], z];
  m.quad(at(0, -1), at(1, -1), at(1, 1), at(0, 1), color, [0, 0, 1]);
}

/**
 * Mechanical alarm clock, hands stopped at ten to five: octagonal case, painted bezel and dial,
 * two bells and their hammer, square legs, winding key. Flat dial details keep it near 120 triangles.
 */
const alarmClock: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const y0 = -h / 2;
  const r = 0.38 * Math.min(w, h);
  const cy = y0 + 0.1 * h + r;
  const face = Math.min(0.35 * d, 0.5 * d - 6 * skin);
  body.prism([0, cy, 0], 2, -0.4 * d, face, r, 8, c.base);
  body.disc([0, cy, face + skin], 2, 0.94 * r, 8, steel, 1);
  body.disc([0, cy, face + 2 * skin], 2, 0.8 * r, 8, white, 1);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    body.face([Math.sin(a) * 0.66 * r, cy + Math.cos(a) * 0.66 * r, face + 3 * skin], [0.08 * r, 0.08 * r, 0], 2, 1, black);
  }
  flatHand(body, 0, cy, face + 4 * skin, (4 + 50 / 60) / 12 * 2 * Math.PI, 0.42 * r, 0.09 * r, black);
  flatHand(body, 0, cy, face + 5 * skin, 50 / 60 * 2 * Math.PI, 0.62 * r, 0.06 * r, black);
  const bell = Math.min(0.32 * r, 0.4 * d);
  const leg = Math.min(0.14 * r, 0.4 * d);
  for (const sx of [-1, 1]) {
    body.prism([sx * 0.55 * r, 0, -0.05 * d], 1, cy + 0.72 * r, cy + 1.12 * r, bell, 6, steel, 0.35 * bell);
    body.box([sx * 0.55 * r, (y0 + cy - 0.8 * r) / 2, 0], [leg, cy - 0.8 * r - y0, leg], steel);
  }
  body.box([0, cy + 1.02 * r, -0.05 * d], [0.12 * r, 0.2 * r, Math.min(0.12 * r, 0.3 * d)], steel);
  body.box([0, cy, -0.45 * d], [0.3 * r, 0.3 * r, 0.1 * d], steel);
};

/** Thermos flask: steel foot, painted body with a band, shoulder and its cup-stopper. */
const thermos: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const y0 = -h / 2;
  const r = 0.5 * Math.min(w, d);
  body.prism([0, 0, 0], 1, y0, y0 + 0.06 * h, r, 10, steel);
  body.prism([0, 0, 0], 1, y0 + 0.06 * h, y0 + 0.76 * h, 0.94 * r, 10, c.base);
  body.prism([0, 0, 0], 1, y0 + 0.4 * h, y0 + 0.46 * h, 0.97 * r, 10, white);
  body.prism([0, 0, 0], 1, y0 + 0.76 * h, y0 + 0.84 * h, 0.94 * r, 10, c.base, 0.7 * r);
  body.prism([0, 0, 0], 1, y0 + 0.84 * h, h / 2, 0.8 * r, 10, steel, 0.76 * r);
};

/** Boombox: two speakers with their cones, central cassette deck, keys on top, carry handle, aerial. */
const boombox: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const put = fitted(size);
  const y0 = -h / 2;
  const front = 0.4 * d;
  put(body, [-0.5, 0.5], [0, 0.78], [-0.5, 0.4], c.base);
  const r = Math.min(0.17 * w, 0.3 * h);
  for (const sx of [-1, 1]) {
    const center: Vec3 = [sx * 0.31 * w, y0 + 0.4 * h, 0];
    const grill = 0.5 * d - 2 * skin;
    body.prism(center, 2, front, grill, r, 10, black);
    body.disc([center[0], center[1], grill + skin], 2, 0.72 * r, 10, rgb('#8b9399'), 1);
    body.disc([center[0], center[1], grill + 2 * skin], 2, 0.25 * r, 6, black, 1);
  }
  body.face([0, y0 + 0.43 * h, front + skin], [0.22 * w, 0.46 * h, 0], 2, 1, black);
  body.face([0, y0 + 0.51 * h, front + 2 * skin], [0.16 * w, 0.18 * h, 0], 2, 1, rgb('#4a5560'));
  for (const x of [-0.04, 0.04]) body.disc([x * w, y0 + 0.51 * h, front + 3 * skin], 2, 0.025 * Math.min(w, h), 6, white, 1);
  for (let i = 0; i < 5; i++) {
    const x = -0.2 + i * 0.09;
    put(body, [x, x + 0.06], [0.74, 0.84], [-0.05, 0.25], i === 0 ? alarm : steel);
  }
  for (const x of [-0.4, 0.35]) put(body, [x, x + 0.05], [0.78, 0.94], [-0.1, 0], c.dark);
  put(body, [-0.42, 0.42], [0.94, 1], [-0.12, 0.02], c.dark);
  body.prism([0, y0 + 0.83 * h, -0.35 * d], 0, -0.3 * w, 0.46 * w, 0.012 * Math.min(h, d), 6, steel);
};

/** Playing cards on a table: four cards face up, a little apart, and the deck face down. */
const playingCards: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const y0 = -h / 2;
  const s = Math.min(w / 6, d / 1.7);
  body.box([0.5 * w - 0.55 * s, -skin / 2, 0], [s, h - skin, 1.4 * s], white);
  body.face([0.5 * w - 0.55 * s, h / 2 - skin, 0], [0.88 * s, skin, 1.28 * s], 1, 1, c.base);
  const angles = [-0.15, 0.08, -0.05, 0.12];
  angles.forEach((angle, i) => {
    const x = -0.5 * w + 0.62 * s + i * 1.22 * s;
    const tint = i % 2 ? black : alarm;
    flatQuad(body, x, 0, y0 + skin, 0.5 * s, 0.7 * s, angle, white);
    flatQuad(body, x, 0, y0 + 2 * skin, 0.18 * s, 0.26 * s, angle, tint, true);
    const ca = Math.cos(angle);
    const sa = Math.sin(angle);
    const [ox, oz] = [-0.36 * s, -0.54 * s];
    flatQuad(body, x + ca * ox - sa * oz, sa * ox + ca * oz, y0 + 2 * skin, 0.05 * s, 0.07 * s, angle, tint);
  });
};

/** Desk globe map, one facet per letter, from the south pole band up: ocean, grass, sand, ice. */
const globeMap = ['iiiiiiiiii', 'oggooooogo', 'gsgoooogso', 'sooooggogg', 'goooogggog', 'iiiiiiiiii'];

/**
 * Desk globe: round wooden foot, stem, faceted globe on an axis leaning by 23.5°, continents painted
 * on its facets, ice caps at the poles; the half meridian runs from pin to pin, held under the globe.
 */
const deskGlobe: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const [w, h, d] = size;
  const y0 = -h / 2;
  const R = Math.min(0.4 * w, 0.36 * h, 0.45 * d);
  const t = 0.06 * R;
  const arc = R + 3 * t;
  const gy = h / 2 - arc - t - 0.01 * h;
  const tilt = 23.5 * Math.PI / 180;
  const [ct, st] = [Math.cos(tilt), Math.sin(tilt)];
  body.prism([0, 0, 0], 1, y0, y0 + 0.05 * h, 0.42 * Math.min(w, d), 8, wood, 0.36 * Math.min(w, d));
  body.prism([0, 0, 0], 1, y0 + 0.05 * h, gy - arc + t, 0.08 * R, 6, steel);
  const tints: Record<string, RGB> = { o: c.base, g: grass, s: sand, i: white };
  body.sphere([0, gy, 0], R, 10, 6, (i, j) => tints[globeMap[j]![i]!]!, tilt);
  // Leaning frame: (x, y) in the globe's own frame, the axis along +y.
  const lean = (x: number, y: number): Vec3 => [x * ct + y * st, gy - x * st + y * ct, 0];
  // From the south pin down under the globe (where the stem holds it), then up the +x side to the north pin.
  const points = [0, tilt, tilt + (Math.PI - tilt) / 3, tilt + 2 * (Math.PI - tilt) / 3, Math.PI].map(a => lean(Math.sin(a) * arc, -Math.cos(a) * arc));
  for (let i = 0; i < points.length - 1; i++) rod(body, points[i]!, points[i + 1]!, t, steel);
  for (const sign of [1, -1]) rod(body, lean(0, sign * 0.9 * R), lean(0, sign * arc), 0.8 * t, steel);
};

export const kitBuilders: Record<KitAssetId, Builder> = {
  lens, 'mirror-concave': curvedMirror(true), 'mirror-convex': curvedMirror(false), 'optical-diaphragm': diaphragm, 'photodiode-array': photodiodeArray, 'beam-splitter': beamSplitter, prism, 'optical-rail': opticalRail, 'optical-carriage': opticalCarriage,
  block, 'switch-panel': switchPanel, 'push-button': pushButton, 'logic-unit': logicUnit,
  'signal-lamp': signalLamp, 'blast-door': blastDoor, shutter, crank, lever, gear, mirror, projector,
  receiver, 'filter-frame': filterFrame, module: moduleCartridge, socket, 'floor-plate': floorPlate,
  'cargo-crate': cargoCrate, terminal, 'ai-console': aiConsole, floppy, 'exit-hatch': exitHatch, beacon, barrel, pillar,
  'pipe-vertical': pipe(1), 'pipe-horizontal': ({ body, light }, spec) =>
    pipe(spec.size[0] >= spec.size[2] ? 0 : 2)({ body, light }, spec),
  shelf, workbench, locker, 'server-rack': serverRack, vent, 'cable-reel': cableReel,
  'traffic-cone': trafficCone, toolbox, girder, table, chair, ladder, 'desk-lamp': deskLamp, monitor, keypad, fan,
  generator, tank, valve, sign, 'cable-tray': cableTray, pallet, ramp, stairs, 'platform-plate': platformPlate,
  'platform-block': platformBlock, 'lift-platform': liftPlatform, 'lamp-bulb': lampBulb, 'lamp-ceiling': lampCeiling,
  'lamp-wall': lampWall, 'lamp-floor': lampFloor, 'lamp-spot': lampSpot, 'lamp-strip': lampStrip,
  'light-sensor': lightSensor,
  whiteboard, 'filing-cabinet': filingCabinet, plant, 'plant-snake': plantSnake, 'plant-cactus': plantCactus, sofa, bookcase, clock, 'trash-bin': trashBin, microscope,
  'beaker-rack': beakerRack, 'computer-tower': computerTower, 'drill-press': drillPress, conveyor,
  'optical-table': opticalTable, 'laser-emitter': laserEmitter, 'lens-mount': lensMount, key, keyhole,
  desk, 'office-chair': officeChair, printer, 'water-cooler': waterCooler, 'coat-rack': coatRack, corkboard,
  'cardboard-box': cardboardBox, fridge, 'kitchen-counter': kitchenCounter, 'coffee-machine': coffeeMachine, mug, microwave,
  'vending-machine': vendingMachine, armchair, 'coffee-table': coffeeTable, rug, 'tv-stand': tvStand,
  'storage-rack': storageRack, 'stacked-boxes': stackedBoxes,
  'time-clock': timeClock, 'timecard-rack': timecardRack, 'shortwave-radio': shortwaveRadio, 'cassette-recorder': cassetteRecorder,
  dictaphone, 'key-cabinet': keyCabinet, 'pressure-gauge': pressureGauge, 'cast-iron-radiator': castIronRadiator, 'wall-ac': wallAc,
  'floor-tape': floorTape, 'emergency-stop': emergencyStop,
  'rotary-phone': rotaryPhone, 'letter-tray': letterTray, 'architect-lamp': architectLamp, 'breaker-panel': breakerPanel,
  'electric-meter': electricMeter, 'junction-box': junctionBox, 'pedestal-fan': pedestalFan, 'extractor-fan': extractorFan,
  'manhole-cover': manholeCover, 'drain-grate': drainGrate, 'bench-vise': benchVise, 'tool-pegboard': toolPegboard, hammer,
  'adjustable-wrench': adjustableWrench, screwdriver, 'hand-truck': handTruck, 'welding-cart': weldingCart,
  'hanging-cables': hangingCables, 'fallen-ceiling-tile': fallenCeilingTile, 'rubble-pile': rubblePile, 'alarm-clock': alarmClock,
  thermos, boombox, 'playing-cards': playingCards, 'desk-globe': deskGlobe,
};
