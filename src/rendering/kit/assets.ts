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

const unit = (axis: Axis): Vec3 => [axis === 0 ? 1 : 0, axis === 1 ? 1 : 0, axis === 2 ? 1 : 0];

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

const switchPanel: Builder = ({ body, light }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  body.box([0, y0 + 0.15 * h, 0], [w, 0.3 * h, d], darkSteel);
  body.frustum([0, y0 + 0.525 * h, 0], [0.86 * w, 0.45 * h, 0.86 * d], [0.7 * w, 0.7 * d], c.base);
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    body.box([x * 0.4 * w, y0 + 0.32 * h, z * 0.4 * d], [0.07 * w, 0.04 * h, 0.07 * d], steel);
  }
  body.box([0, y0 + 0.78 * h, 0], [0.4 * w, 0.06 * h, 0.5 * d], black);
  light.frustum([0, y0 + 0.9 * h, 0.06 * d], [0.22 * w, 0.2 * h, 0.3 * d], [0.18 * w, 0.2 * d], c.light, [0, 0.08 * d]);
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

const logicUnit: Builder = ({ body, light }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  body.box([0, y0 + 0.35 * h, 0], [0.84 * w, 0.7 * h, 0.84 * d], c.base);
  body.frustum([0, y0 + 0.78 * h, 0], [0.84 * w, 0.16 * h, 0.84 * d], [0.6 * w, 0.6 * d], c.dark);
  for (const x of [-1, 1]) {
    for (const z of [-0.22, 0.22]) body.box([x * 0.46 * w, y0 + 0.4 * h, z * d], [0.08 * w, 0.14 * h, 0.12 * d], steel);
  }
  body.box([0, y0 + 0.4 * h, 0.43 * d], [0.5 * w, 0.12 * h, 0.04 * d], white);
  light.box([0, y0 + 0.92 * h, 0], [0.3 * w, 0.16 * h, 0.3 * d], c.light);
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

const blastDoor: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const h = size[1];
  const thin: Axis = size[0] < size[2] ? 0 : 2;
  const wide: Axis = thin === 0 ? 2 : 0;
  const t = size[thin];
  const span = size[wide];
  const panel: Vec3 = [...size];
  panel[thin] = 0.72 * t;
  body.box([0, 0, 0], panel, c.base);
  for (const fraction of [0.08, 0.36, 0.64]) {
    body.box([0, -h / 2 + fraction * h + 0.04 * h, 0], sized(wide, span, t, thin, 0.06 * h), c.dark);
  }
  body.box([0, h / 2 - 0.04 * h, 0], sized(wide, span, t, thin, 0.08 * h), c.dark);
  const stripes = 8;
  for (let i = 0; i < stripes; i++) {
    const center = along(wide, -span / 2 + (i + 0.5) * span / stripes, [0, -h / 2 + 0.03 * h, 0]);
    body.box(center, sized(wide, span / stripes, t, thin, 0.06 * h), i % 2 ? black : hazard);
  }
  const window: Vec3 = [0, 0, 0];
  window[wide] = 0.3 * span;
  window[1] = 0.1 * h;
  window[thin] = 0.8 * t;
  body.box([0, 0.24 * h, 0], window, black);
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

const crank: Builder = ({ body }, { size, color, mechanism }) => {
  const c = shades(color);
  const axis: Axis = mechanism && 'axis' in mechanism ? ({ x: 0, y: 1, z: 2 } as const)[mechanism.axis] : 1;
  const [long, third] = planar(size, axis);
  const L = size[long];
  const hub = 0.45 * Math.min(size[long], size[third]);
  body.prism([0, 0, 0], axis, -0.3 * size[axis], 0.3 * size[axis], hub, 8, darkSteel);
  const arm: Vec3 = [0, 0, 0];
  arm[long] = 0.52 * L;
  arm[third] = 0.4 * size[third];
  arm[axis] = 0.36 * size[axis];
  body.box(along(long, 0.16 * L, along(axis, 0.2 * size[axis])), arm, c.base);
  const grip = Math.min(0.08 * L, 0.3 * size[third]);
  const handle: Vec3 = [0, 0, 0];
  handle[long] = 0.42 * L;
  body.prism(handle, axis, 0.05 * size[axis], 0.5 * size[axis], grip, 6, c.light);
};

const lever: Builder = ({ body }, { size, color, mechanism }) => {
  const c = shades(color);
  const axis: Axis = mechanism && 'axis' in mechanism ? ({ x: 0, y: 1, z: 2 } as const)[mechanism.axis] : 2;
  const [long, third] = planar(size, axis);
  const L = size[long];
  body.prism([0, 0, 0], axis, -0.5 * size[axis], 0.5 * size[axis], 0.4 * Math.min(size[third], L), 8, darkSteel);
  const bar: Vec3 = [0, 0, 0];
  bar[long] = 0.42 * L;
  bar[third] = 0.3 * size[third];
  bar[axis] = 0.4 * size[axis];
  body.box(along(long, 0.24 * L), bar, steel);
  const knob: Vec3 = [0, 0, 0];
  knob[long] = 0.12 * L;
  knob[third] = 0.7 * size[third];
  knob[axis] = 0.8 * size[axis];
  body.box(along(long, 0.44 * L), knob, c.base);
};

const gear: Builder = ({ body }, { size, color, mechanism }) => {
  const c = shades(color);
  const axis: Axis = mechanism && 'axis' in mechanism ? ({ x: 0, y: 1, z: 2 } as const)[mechanism.axis] : 1;
  const [u, v] = planar(size, axis);
  const R = Math.min(size[u], size[v]) / 2;
  const t = size[axis];
  body.prism([0, 0, 0], axis, -0.4 * t, 0.4 * t, 0.76 * R, 12, c.base);
  body.prism([0, 0, 0], axis, -0.5 * t, 0.5 * t, 0.24 * R, 6, darkSteel);
  const teeth = 10;
  for (let i = 0; i < teeth; i++) {
    const angle = i * 2 * Math.PI / teeth;
    const radial: Vec3 = [0, 0, 0];
    radial[u] = Math.cos(angle);
    radial[v] = Math.sin(angle);
    const tangent: Vec3 = [0, 0, 0];
    tangent[u] = -Math.sin(angle);
    tangent[v] = Math.cos(angle);
    const center: Vec3 = [radial[0] * 0.86 * R, radial[1] * 0.86 * R, radial[2] * 0.86 * R];
    body.orientedBox(center, [radial, tangent, unit(axis)], [0.13 * R, 0.13 * R, 0.4 * t], c.dark);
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
  const half: Vec3 = [0.46 * w, Math.min(0.17 * h, 0.22 * d), 0.07 * Math.min(d, h)];
  const center: Vec3 = [0, y0 + 0.79 * h, -0.2 * d];
  body.orientedBox(center, axes, half, c.base);
  const front: Vec3 = [center[0], center[1] + axes[2][1] * half[2], center[2] + axes[2][2] * half[2]];
  light.orientedBox(front, axes, [0.84 * half[0], 0.78 * half[1], 0.02 * d], c.light);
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

/** 3.5" floppy: flat case in the disk colour, metal shutter at the front, white label at the back. */
const floppy: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  body.box([0, 0, 0], [w, 0.8 * h, d], c.base);
  body.box([-0.08 * w, 0.42 * h, 0.3 * d], [0.5 * w, 0.1 * h, 0.36 * d], steel);
  body.box([0, 0.42 * h, -0.22 * d], [0.76 * w, 0.1 * h, 0.44 * d], white);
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

const workbench: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  body.box([0, h / 2 - 0.04 * h, 0], [w, 0.08 * h, d], wood);
  const leg = 0.07 * Math.min(w, d);
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    body.box([x * (w / 2 - leg), y0 + 0.46 * h, z * (d / 2 - leg)], [leg, 0.92 * h, leg], c.dark);
  }
  body.box([0, y0 + 0.18 * h, 0], [w - 2 * leg, 0.04 * h, d - 2 * leg], c.base);
  body.box([0.3 * w, y0 + 0.75 * h, 0.3 * d], [0.3 * w, 0.18 * h, 0.3 * d], c.base);
  body.box([0.3 * w, y0 + 0.75 * h, 0.46 * d], [0.12 * w, 0.06 * h, 0.06 * d], steel);
  body.box([-0.28 * w, h / 2 - 0.02 * h, -0.1 * d], [0.22 * w, 0.04 * h, 0.3 * d], steel);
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

const serverRack: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  body.box([0, 0, -0.03 * d], [w, h, 0.94 * d], darkSteel);
  const units = 8;
  for (let i = 0; i < units; i++) {
    const y = -h / 2 + (i + 0.5) * h / units;
    body.box([0, y, 0.47 * d], [0.88 * w, 0.8 * h / units, 0.06 * d], i % 3 === 0 ? c.dark : black);
    body.box([0.32 * w, y, 0.49 * d], [0.08 * w, 0.2 * h / units, 0.02 * d], i % 2 ? rgb('#5df08f') : c.light);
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

const trafficCone: Builder = ({ body }, { size: [w, h, d] }) => {
  const r = Math.min(w, d) / 2;
  const orange = rgb('#f07a2a');
  body.box([0, -h / 2 + 0.04 * h, 0], [w, 0.08 * h, d], black);
  body.prism([0, 0, 0], 1, -h / 2 + 0.08 * h, -0.05 * h, 0.7 * r, 8, orange, 0.48 * r);
  body.prism([0, 0, 0], 1, -0.05 * h, 0.12 * h, 0.48 * r, 8, white, 0.38 * r);
  body.prism([0, 0, 0], 1, 0.12 * h, h / 2, 0.38 * r, 8, orange, 0.08 * r);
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

const chair: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  const leg = 0.08 * Math.min(w, d);
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    body.box([x * (w / 2 - leg), y0 + 0.24 * h, z * (d / 2 - leg)], [leg, 0.48 * h, leg], darkSteel);
  }
  body.box([0, y0 + 0.5 * h, 0], [w, 0.06 * h, d], c.base);
  body.box([0, y0 + 0.78 * h, d / 2 - 0.06 * d], [w, 0.44 * h, 0.12 * d], c.base);
  body.box([0, y0 + 0.6 * h, d / 2 - 0.04 * d], [0.9 * w, 0.06 * h, 0.08 * d], c.dark);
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

const monitor: Builder = ({ body, light }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  body.box([0, y0 + 0.03 * h, 0], [0.5 * w, 0.06 * h, 0.8 * d], darkSteel);
  body.box([0, y0 + 0.2 * h, -0.1 * d], [0.1 * w, 0.3 * h, 0.2 * d], darkSteel);
  body.box([0, y0 + 0.66 * h, -0.05 * d], [w, 0.68 * h, 0.4 * d], c.dark);
  // A lit screen (emissive, no texture): a window and a few lines of text.
  light.box([0, y0 + 0.66 * h, 0.17 * d], [0.9 * w, 0.58 * h, 0.04 * d], rgb('#17324a'));
  light.box([-0.2 * w, y0 + 0.8 * h, 0.2 * d], [0.4 * w, 0.06 * h, 0.02 * d], rgb('#4fa3d1'));
  for (let i = 0; i < 3; i++) light.box([-0.1 * w + (i % 2) * 0.05 * w, y0 + (0.68 - i * 0.09) * h, 0.2 * d], [0.6 * w - i * 0.1 * w, 0.03 * h, 0.02 * d], rgb('#8fd3f0'));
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

const fan: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const axis = ([0, 1, 2] as Axis[]).reduce((a, b) => size[b] < size[a] ? b : a);
  const [u, v] = planar(size, axis);
  const R = Math.min(size[u], size[v]) / 2;
  const t = size[axis];
  const frameSize: Vec3 = [...size];
  frame(body, frameSize, axis, 0.08 * Math.min(size[u], size[v]), darkSteel);
  body.prism([0, 0, 0], axis, -0.3 * t, 0.3 * t, 0.18 * R, 8, steel);
  for (let i = 0; i < 4; i++) {
    const angle = i * Math.PI / 2 + Math.PI / 8;
    const radial: Vec3 = [0, 0, 0];
    radial[u] = Math.cos(angle);
    radial[v] = Math.sin(angle);
    const tangent: Vec3 = [0, 0, 0];
    tangent[u] = -Math.sin(angle);
    tangent[v] = Math.cos(angle);
    const center: Vec3 = [radial[0] * 0.5 * R, radial[1] * 0.5 * R, radial[2] * 0.5 * R];
    body.orientedBox(center, [radial, tangent, unit(axis)], [0.3 * R, 0.12 * R, 0.1 * t], c.base);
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

const valve: Builder = ({ body }, { size, color }) => {
  const c = shades(color);
  const axis = ([0, 1, 2] as Axis[]).reduce((a, b) => size[b] < size[a] ? b : a);
  const [u, v] = planar(size, axis);
  const R = Math.min(size[u], size[v]) / 2;
  const t = size[axis];
  body.prism([0, 0, 0], axis, -0.5 * t, 0, 0.3 * R, 8, darkSteel);
  body.prism([0, 0, 0], axis, 0, 0.3 * t, 0.16 * R, 6, steel);
  const spokes = 8;
  for (let i = 0; i < spokes; i++) {
    const angle = i * 2 * Math.PI / spokes;
    const radial: Vec3 = [0, 0, 0];
    radial[u] = Math.cos(angle);
    radial[v] = Math.sin(angle);
    const tangent: Vec3 = [0, 0, 0];
    tangent[u] = -Math.sin(angle);
    tangent[v] = Math.cos(angle);
    const rim: Vec3 = [radial[0] * 0.88 * R, radial[1] * 0.88 * R, radial[2] * 0.88 * R];
    rim[axis] = 0.35 * t;
    body.orientedBox(rim, [radial, tangent, unit(axis)], [0.1 * R, 0.36 * R, 0.15 * t], c.base);
    if (i % 2 === 0) {
      const spoke: Vec3 = [radial[0] * 0.45 * R, radial[1] * 0.45 * R, radial[2] * 0.45 * R];
      spoke[axis] = 0.35 * t;
      body.orientedBox(spoke, [radial, tangent, unit(axis)], [0.35 * R, 0.05 * R, 0.08 * t], c.dark);
    }
  }
};

const sign: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  body.box([0, y0 + 0.02 * h, 0], [0.6 * w, 0.04 * h, d], darkSteel);
  body.box([0, y0 + 0.35 * h, 0], [0.06 * w, 0.7 * h, 0.3 * d], steel);
  body.box([0, y0 + 0.82 * h, 0], [w, 0.36 * h, 0.5 * d], c.base);
  const stripes = 5;
  for (let i = 0; i < stripes; i++) {
    body.box([-w / 2 + (i + 0.5) * w / stripes, y0 + 0.68 * h, 0], [w / stripes, 0.06 * h, 0.6 * d], i % 2 ? black : hazard);
  }
  body.box([0, y0 + 0.86 * h, 0], [0.12 * w, 0.18 * h, 0.6 * d], black);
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

const pallet: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  for (let i = 0; i < 5; i++) body.box([0, h / 2 - 0.15 * h, -d / 2 + (i + 0.5) * d / 5], [w, 0.3 * h, 0.7 * d / 5], c.base);
  for (const x of [-0.42, 0, 0.42]) {
    for (const z of [-0.4, 0, 0.4]) body.box([x * w, -0.2 * h, z * d], [0.14 * w, 0.6 * h, 0.16 * d], c.dark);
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

/** Modelled pointing -Z, like the projector: the view turns it with the light yaw and pitch. */
const lampSpot: Builder = ({ body, light }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const r = 0.45 * Math.min(w, h);
  body.box([0, -0.42 * h, 0.1 * d], [0.6 * w, 0.16 * h, 0.5 * d], darkSteel);
  for (const s of [-1, 1]) body.box([s * 0.45 * w, -0.15 * h, 0.1 * d], [0.1 * w, 0.4 * h, 0.15 * d], steel);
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

/** Flat arrow-and-ring silhouette in the XY plane: edge-on it casts a line, face-on a sign. */
const shadowGlyph: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const t = d;
  body.box([0, -0.1 * h, 0], [0.16 * w, 0.6 * h, t], c.base);
  for (const side of [-1, 1]) {
    const angle = side * 0.7;
    body.orientedBox([side * 0.17 * w, 0.22 * h, 0], [[Math.cos(angle), Math.sin(angle), 0], [-Math.sin(angle), Math.cos(angle), 0], [0, 0, 1]],
      [0.2 * Math.min(w, h), 0.07 * Math.min(w, h), t / 2], c.base);
  }
  body.box([0, -0.45 * h, 0], [0.7 * w, 0.1 * h, t], c.dark);
  for (const side of [-1, 1]) body.box([side * 0.4 * w, -0.3 * h, 0], [0.12 * w, 0.2 * h, t], c.dark);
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

const officeChair: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  const r = 0.5 * Math.min(w, d);
  for (let i = 0; i < 5; i++) {
    const a = i * 2 * Math.PI / 5;
    body.box([Math.sin(a) * 0.45 * r, y0 + 0.04 * h, Math.cos(a) * 0.45 * r], [Math.abs(Math.cos(a)) * 0.08 * r + Math.abs(Math.sin(a)) * 0.9 * r, 0.05 * h, Math.abs(Math.sin(a)) * 0.08 * r + Math.abs(Math.cos(a)) * 0.9 * r], darkSteel);
  }
  body.prism([0, 0, 0], 1, y0 + 0.06 * h, y0 + 0.44 * h, 0.06 * r, 6, steel);
  body.box([0, y0 + 0.48 * h, 0.05 * d], [0.9 * w, 0.08 * h, 0.85 * d], c.base);
  body.box([0, y0 + 0.77 * h, -0.42 * d], [0.85 * w, 0.44 * h, 0.1 * d], c.base);
  for (const side of [-1, 1]) body.box([side * 0.45 * w, y0 + 0.6 * h, 0], [0.08 * w, 0.04 * h, 0.5 * d], black);
};

const printer: Builder = ({ body, light }, { size: [w, h, d] }) => {
  const y0 = -h / 2;
  body.box([0, y0 + 0.4 * h, 0], [w, 0.8 * h, d], rgb('#d9dde0'));
  body.box([0, y0 + 0.88 * h, -0.1 * d], [0.9 * w, 0.16 * h, 0.7 * d], rgb('#9aa3a8'));
  body.box([0, y0 + 0.3 * h, 0.45 * d], [0.7 * w, 0.06 * h, 0.1 * d], darkSteel);
  body.box([0, y0 + 0.55 * h, 0.46 * d], [0.6 * w, 0.03 * h, 0.08 * d], white);
  light.box([0.38 * w, y0 + 0.7 * h, 0.495 * d], [0.06 * w, 0.06 * h, 0.01 * d], rgb('#5bd16b'));
};

const waterCooler: Builder = ({ body }, { size: [w, h, d] }) => {
  const y0 = -h / 2;
  const r = 0.5 * Math.min(w, d);
  body.box([0, y0 + 0.36 * h, 0], [w, 0.72 * h, d], white);
  body.box([0, y0 + 0.55 * h, 0.48 * d], [0.5 * w, 0.12 * h, 0.04 * d], darkSteel);
  for (const [x, color] of [[-0.15, '#2a7de1'], [0.15, '#d1495b']] as const) body.box([x * w, y0 + 0.6 * h, 0.5 * d - 0.03 * d], [0.08 * w, 0.04 * h, 0.06 * d], rgb(color));
  body.prism([0, 0, 0], 1, y0 + 0.72 * h, y0 + h, 0.85 * r, 8, glass, 0.6 * r);
};

const coatRack: Builder = ({ body }, { size: [w, h, d] }) => {
  const y0 = -h / 2;
  const r = 0.5 * Math.min(w, d);
  body.prism([0, 0, 0], 1, y0, y0 + 0.03 * h, 0.8 * r, 8, darkSteel);
  body.prism([0, 0, 0], 1, y0 + 0.03 * h, y0 + 0.97 * h, 0.06 * r, 6, wood);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + Math.PI / 4;
    body.box([Math.sin(a) * 0.3 * r, y0 + 0.93 * h, Math.cos(a) * 0.3 * r], [0.5 * r * Math.abs(Math.sin(a)) + 0.05 * r, 0.03 * h, 0.5 * r * Math.abs(Math.cos(a)) + 0.05 * r], wood);
  }
  body.box([0.2 * r, y0 + 0.7 * h, 0.2 * r], [0.7 * r, 0.4 * h, 0.35 * r], rgb('#3d5a80'));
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

const cardboardBox: Builder = ({ body }, { size: [w, h, d] }) => {
  body.box([0, 0, 0], [w, h, d], rgb('#b78a55'));
  body.box([0, h / 2 - 0.015 * h, 0], [0.15 * w, 0.03 * h, d], rgb('#d8c49a'));
  body.box([0, 0.1 * h, 0.49 * d], [0.4 * w, 0.25 * h, 0.02 * d], white);
};

const fridge: Builder = ({ body }, { size: [w, h, d] }) => {
  const y0 = -h / 2;
  body.box([0, 0, -0.03 * d], [w, h, 0.94 * d], rgb('#e4e8ea'));
  body.box([0, y0 + 0.36 * h, 0.47 * d], [0.96 * w, 0.68 * h, 0.06 * d], white);
  body.box([0, y0 + 0.86 * h, 0.47 * d], [0.96 * w, 0.26 * h, 0.06 * d], white);
  for (const y of [0.5, 0.8]) body.box([0.4 * w, y0 + y * h, 0.485 * d], [0.04 * w, 0.14 * h, 0.03 * d], steel);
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

const coffeeMachine: Builder = ({ body, light }, { size: [w, h, d] }) => {
  const y0 = -h / 2;
  body.box([0, y0 + 0.05 * h, 0], [w, 0.1 * h, d], black);
  body.box([0, y0 + 0.55 * h, -0.2 * d], [w, 0.9 * h, 0.6 * d], darkSteel);
  body.box([0, y0 + 0.85 * h, 0.2 * d], [w, 0.3 * h, 0.4 * d], darkSteel);
  body.prism([0, 0, 0.15 * d], 1, y0 + 0.1 * h, y0 + 0.32 * h, 0.18 * Math.min(w, d), 8, white);
  light.box([0.3 * w, y0 + 0.88 * h, 0.4 * d], [0.12 * w, 0.06 * h, 0.02 * d], rgb('#ff8a3d'));
};

const microwave: Builder = ({ body, light }, { size: [w, h, d] }) => {
  body.box([0, 0, 0], [w, h, d], rgb('#d4d8db'));
  body.box([-0.12 * w, 0, 0.48 * d], [0.66 * w, 0.8 * h, 0.04 * d], black);
  body.box([0.33 * w, 0, 0.48 * d], [0.26 * w, 0.8 * h, 0.04 * d], darkSteel);
  light.box([0.33 * w, 0.25 * h, 0.49 * d], [0.18 * w, 0.12 * h, 0.02 * d], rgb('#5bd16b'));
};

const vendingMachine: Builder = ({ body, light }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  // Cabinet with a recessed, dark display: the products show (no opaque glass in front).
  body.box([0, 0, -0.06 * d], [w, h, 0.88 * d], c.dark);
  body.box([-0.12 * w, y0 + 0.6 * h, 0.39 * d], [0.66 * w, 0.66 * h, 0.02 * d], black);
  for (const x of [-0.46, 0.22]) body.box([x * w, y0 + 0.6 * h, 0.44 * d], [0.04 * w, 0.68 * h, 0.12 * d], c.base);
  for (const y of [0.26, 0.94]) body.box([-0.12 * w, y0 + y * h, 0.44 * d], [0.72 * w, 0.03 * h, 0.12 * d], c.base);
  const colors = ['#d1495b', '#2a9d8f', '#e9c46a', '#3d5a80'];
  for (let row = 0; row < 4; row++) {
    body.box([-0.12 * w, y0 + (0.3 + row * 0.16) * h, 0.43 * d], [0.64 * w, 0.012 * h, 0.08 * d], steel);
    for (let col = 0; col < 3; col++) {
      body.box([(-0.32 + col * 0.2) * w, y0 + (0.35 + row * 0.16) * h, 0.43 * d], [0.13 * w, 0.08 * h, 0.06 * d], rgb(colors[(row + col) % 4]!));
    }
  }
  // Coin panel, delivery slot, lit selection screen.
  body.box([0.34 * w, y0 + 0.55 * h, 0.44 * d], [0.22 * w, 0.5 * h, 0.12 * d], c.base);
  body.box([-0.12 * w, y0 + 0.13 * h, 0.44 * d], [0.6 * w, 0.1 * h, 0.12 * d], black);
  light.box([0.34 * w, y0 + 0.72 * h, 0.49 * d], [0.16 * w, 0.08 * h, 0.02 * d], rgb('#7fe8ff'));
  light.box([-0.12 * w, y0 + 0.92 * h, 0.49 * d], [0.6 * w, 0.03 * h, 0.02 * d], rgb('#fff1c1'));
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

const rug: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  body.box([0, 0, 0], [w, h, d], c.dark);
  body.box([0, 0.1 * h, 0], [0.86 * w, 0.8 * h, 0.8 * d], c.base);
  body.box([0, 0.2 * h, 0], [0.5 * w, 0.6 * h, 0.4 * d], c.light);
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

const whiteboard: Builder = ({ body }, { size: [w, h, d] }) => {
  body.box([0, 0, -0.1 * d], [w, h, 0.8 * d], steel);
  body.box([0, 0.03 * h, 0.1 * d], [0.94 * w, 0.86 * h, 0.4 * d], white);
  body.box([0, -0.46 * h, 0.25 * d], [0.6 * w, 0.06 * h, 0.5 * d], steel);
  for (const [x, color] of [[-0.25, '#d1495b'], [-0.15, '#1f6fd1'], [-0.05, '#1b1f23']] as const) {
    body.box([x * w, -0.42 * h, 0.4 * d], [0.06 * w, 0.03 * h, 0.2 * d], rgb(color));
  }
};

const filingCabinet: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  body.box([0, 0, -0.02 * d], [w, h, 0.96 * d], c.base);
  for (let i = 0; i < 4; i++) {
    const y = -h / 2 + (i + 0.5) * h / 4;
    body.box([0, y, 0.47 * d], [0.9 * w, 0.22 * h, 0.06 * d], c.light);
    body.box([0, y + 0.04 * h, 0.495 * d], [0.3 * w, 0.025 * h, 0.01 * d], darkSteel);
  }
};

const plant: Builder = ({ body }, { size: [w, h, d] }) => {
  const y0 = -h / 2;
  const r = 0.5 * Math.min(w, d);
  body.prism([0, 0, 0], 1, y0, y0 + 0.32 * h, 0.7 * r, 8, rgb('#b0603c'), 0.85 * r);
  body.prism([0, 0, 0], 1, y0 + 0.3 * h, y0 + 0.34 * h, 0.8 * r, 8, rgb('#4a3423'));
  body.prism([0, 0, 0], 1, y0 + 0.33 * h, y0 + 0.55 * h, 0.05 * r, 5, rgb('#5a4430'));
  // Foliage: a few tilted leaf clusters around a crown (still a dozen boxes at most).
  const leaf = rgb('#3f8f4a');
  const leafDark = rgb('#2f6b38');
  const leafLight = rgb('#5aa863');
  body.frustum([0, y0 + 0.62 * h, 0], [1.1 * r, 0.3 * h, 1.1 * r], [0.7 * r, 0.7 * r], leafDark);
  for (let i = 0; i < 5; i++) {
    const a = i * 2 * Math.PI / 5 + 0.3;
    const out = 0.45 * r;
    const axes: [Vec3, Vec3, Vec3] = [[Math.cos(a), 0, -Math.sin(a)], [0.35 * Math.sin(a), 0.94, 0.35 * Math.cos(a)], [Math.sin(a), -0.3, Math.cos(a)]];
    body.orientedBox([Math.sin(a) * out, y0 + (0.72 + 0.06 * (i % 2)) * h, Math.cos(a) * out], axes, [0.3 * r, Math.min(0.16 * h, 0.5 * r), 0.07 * r], i % 2 ? leaf : leafLight);
  }
  body.frustum([0, y0 + 0.9 * h, 0], [0.9 * r, 0.2 * h, 0.9 * r], [0.25 * r, 0.25 * r], leaf);
};

const sofa: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  body.box([0, y0 + 0.25 * h, 0.05 * d], [w, 0.3 * h, 0.9 * d], c.base);
  body.box([0, y0 + 0.65 * h, -0.38 * d], [w, 0.7 * h, 0.24 * d], c.dark);
  for (const side of [-1, 1]) body.box([side * 0.45 * w, y0 + 0.5 * h, 0.05 * d], [0.1 * w, 0.5 * h, 0.9 * d], c.dark);
  for (const x of [-0.2, 0.2]) body.box([x * w, y0 + 0.44 * h, 0.08 * d], [0.38 * w, 0.1 * h, 0.7 * d], c.light);
  for (const x of [-0.45, 0.45]) for (const z of [-0.4, 0.4]) body.box([x * w, y0 + 0.05 * h, z * d], [0.06 * w, 0.1 * h, 0.06 * d], darkSteel);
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

const microscope: Builder = ({ body, light }, { size: [w, h, d] }) => {
  const y0 = -h / 2;
  body.box([0, y0 + 0.05 * h, 0], [w, 0.1 * h, d], white);
  body.box([0, y0 + 0.45 * h, -0.3 * d], [0.25 * w, 0.75 * h, 0.25 * d], white);
  body.box([0, y0 + 0.35 * h, 0.1 * d], [0.7 * w, 0.06 * h, 0.6 * d], darkSteel);
  body.frustum([0, y0 + 0.78 * h, -0.12 * d], [0.2 * w, 0.3 * h, 0.2 * d], [0.12 * w, 0.12 * d], black, [0, 0.06 * d]);
  light.box([0, y0 + 0.2 * h, 0.1 * d], [0.2 * w, 0.06 * h, 0.2 * d], rgb('#fff6c0'));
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

const drillPress: Builder = ({ body }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  body.box([0, y0 + 0.04 * h, -0.1 * d], [w, 0.08 * h, 0.8 * d], darkSteel);
  body.prism([0, 0, -0.35 * d], 1, y0 + 0.08 * h, y0 + 0.82 * h, 0.06 * Math.min(w, d), 8, steel);
  body.box([0, y0 + 0.4 * h, 0.05 * d], [0.5 * w, 0.03 * h, 0.5 * d], steel);
  body.box([0, y0 + 0.86 * h, -0.1 * d], [0.5 * w, 0.22 * h, 0.75 * d], c.base);
  body.prism([0, 0, 0.15 * d], 1, y0 + 0.6 * h, y0 + 0.76 * h, 0.035 * Math.min(w, d), 6, darkSteel);
  body.box([0.3 * w, y0 + 0.82 * h, 0.1 * d], [0.35 * w, 0.03 * h, 0.03 * d], black);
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

const opticalTable: Builder = ({ body }, { size: [w, h, d] }) => {
  const y0 = -h / 2;
  body.box([0, h / 2 - 0.06 * h, 0], [w, 0.12 * h, d], darkSteel);
  for (let i = 1; i < 6; i++) body.box([-w / 2 + i * w / 6, h / 2 - 0.001, 0], [0.01 * w, 0.002, 0.96 * d], black);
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
  'light-sensor': lightSensor, 'shadow-glyph': shadowGlyph,
  whiteboard, 'filing-cabinet': filingCabinet, plant, sofa, bookcase, clock, 'trash-bin': trashBin, microscope,
  'beaker-rack': beakerRack, 'computer-tower': computerTower, 'drill-press': drillPress, conveyor,
  'optical-table': opticalTable, 'laser-emitter': laserEmitter, 'lens-mount': lensMount, key, keyhole,
  desk, 'office-chair': officeChair, printer, 'water-cooler': waterCooler, 'coat-rack': coatRack, corkboard,
  'cardboard-box': cardboardBox, fridge, 'kitchen-counter': kitchenCounter, 'coffee-machine': coffeeMachine, microwave,
  'vending-machine': vendingMachine, armchair, 'coffee-table': coffeeTable, rug, 'tv-stand': tvStand,
  'storage-rack': storageRack, 'stacked-boxes': stackedBoxes,
};
