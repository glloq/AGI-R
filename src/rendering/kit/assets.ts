import type { KitAssetId } from '../../content/asset-kit';
import { mix, rgb, type Axis, type Mesher, type RGB, type Vec3 } from './mesher';
import { OPEN_UNDERSIDE, STAIR_RISER } from '../../runtime/terrain';
import { arcadeScreenLayout, consoleScreenRect, terminalScreenLayout } from './console-layout';
import {
  black, darkSteel, fitted, glass, hazard, shades, skin, steel, white, wood,
  type Builder,
} from './parts';
import { lampLot28Builders } from './assets-lamps-28';
import { DECOR_LOTS } from './decor-index';

export type { KitParts, KitSpec } from './parts';

/** Indices of the two axes other than `axis`, longest first. */
export function planar(size: Vec3, axis: Axis): [Axis, Axis] {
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
  const face = mix(glass, c.light, 0.25);
  body.box([0, 0, 0.09 * d], [w - 2 * bar, h - 2 * bar, 0.7 * d], face);
  body.box([0, 0, -0.38 * d], [w - 2 * bar, h - 2 * bar, 0.24 * d], darkSteel);
  // Painted glint: two slanted bands of light across the glass, the drawn sign of a mirror. A flat
  // pale panel read as a board or a screen in every profile (docs/38 H11); no reflection is
  // rendered, and the optics stay analytic. The glass is sunk in its frame so that the bands
  // stay inside the box of the entity.
  const [gw, gh] = [w - 2 * bar, h - 2 * bar];
  const z = 0.5 * d;
  const glint = mix(face, white, 0.7);
  for (const [from, width] of [[0.18, 0.16], [0.42, 0.06]] as const) {
    const x = (from - 0.5) * gw;
    const lean = 0.3 * gw;
    body.quad([x, -gh / 2, z], [x + width * gw, -gh / 2, z], [x + width * gw + lean, gh / 2, z], [x + lean, gh / 2, z], glint, [0, 0, 1]);
  }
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

/**
 * Photo projector with a floppy slot (docs/engine/20), modelled pointing -Z like the emitter: a
 * body on feet, the slot on top where the floppy goes in, a wide lens. The lens and the pilot
 * light are the indicator: lit while it projects.
 */
const slideProjector: Builder = ({ body, light }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  for (const x of [-0.34, 0.34]) body.box([x * w, y0 + 0.05 * h, 0.04 * d], [0.14 * w, 0.1 * h, 0.8 * d], darkSteel);
  body.box([0, y0 + 0.5 * h, 0.08 * d], [0.94 * w, 0.8 * h, 0.76 * d], c.base);
  // Cooling slats on both sides.
  for (const x of [-0.48, 0.48]) for (const z of [0, 0.14, 0.28]) body.box([x * w, y0 + 0.45 * h, z * d], [0.04 * w, 0.4 * h, 0.06 * d], c.dark);
  // The floppy slot: a raised lip around a dark slit, across the top.
  body.box([0, y0 + 0.93 * h, 0.12 * d], [0.62 * w, 0.06 * h, 0.2 * d], steel);
  body.box([0, y0 + 0.97 * h, 0.12 * d], [0.5 * w, 0.06 * h, 0.06 * d], black);
  const lens = Math.min(0.32 * h, 0.3 * w);
  body.prism([0, y0 + 0.52 * h, 0], 2, -0.3 * d, -0.44 * d, 1.2 * lens, 8, black);
  light.prism([0, y0 + 0.52 * h, 0], 2, -0.44 * d, -0.5 * d, lens, 8, glass);
  light.box([0.34 * w, y0 + 0.93 * h, 0.36 * d], [0.1 * w, 0.06 * h, 0.08 * d], c.light);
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
  // Screen leans back so its face (third axis) looks up towards the robot approaching from +Z;
  // its lower edge is sunk in the desk top (shared with the robot's approach and the camera).
  const { axes, half, center } = terminalScreenLayout([w, h, d]);
  body.orientedBox(center, axes, half, c.base);
  const corner = (a: number, b: number): Vec3 => [0, 1, 2].map(k =>
    center[k]! + axes[0][k]! * a * 0.86 * half[0] + axes[1][k]! * b * 0.8 * half[1] + axes[2][k]! * (half[2] + skin)) as Vec3;
  light.quad(corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1), c.light, axes[2]);
};


/**
 * MJ-12 (docs/86 § 11): a small arcade cabinet, low poly. The colour of the entity (that of the
 * game chosen, set by the sheet) paints the sides, the marquee and the buttons; the rest is dark.
 * Front +Z: plinth, lower body with coin door, sloped control panel with a stick knob and two buttons,
 * screen leaning back in the upper body, lit marquee on top.
 */
const arcadeCabinet: Builder = ({ body, light }, { size: [w, h, d], color }) => {
  const c = shades(color);
  const y0 = -h / 2;
  // Plinth and lower body.
  body.box([0, y0 + 0.03 * h, 0], [w, 0.06 * h, d], darkSteel);
  body.box([0, y0 + 0.3 * h, -0.05 * d], [0.86 * w, 0.48 * h, 0.9 * d], c.dark);
  body.box([0, y0 + 0.3 * h, 0.4 * d], [0.8 * w, 0.44 * h, 0.01 * d], black);
  for (const s of [-1, 1]) body.box([s * 0.465 * w, y0 + 0.5 * h, 0], [0.07 * w, 0.88 * h, d], c.base);
  body.box([0, y0 + 0.26 * h, 0.4 * d + skin], [0.3 * w, 0.14 * h, 0.02 * d], c.dark);
  // Control panel: a slab leaning forward, a stick and two buttons.
  const lean = -0.35;
  const panelAxes: [Vec3, Vec3, Vec3] = [[1, 0, 0], [0, Math.cos(lean), -Math.sin(lean)], [0, Math.sin(lean), Math.cos(lean)]];
  // Panel parts are sized by the smaller of height and depth: any box keeps them inside.
  const m = Math.min(h, d);
  const panel: Vec3 = [0, y0 + 0.56 * h, 0.24 * d];
  body.orientedBox(panel, panelAxes, [0.43 * w, 0.03 * m, 0.17 * d], c.dark);
  const top = (x: number, z: number, lift: number): Vec3 => [panel[0] + x, panel[1] + panelAxes[1][1] * lift + panelAxes[2][1] * z, panel[2] + panelAxes[1][2] * lift + panelAxes[2][2] * z];
  const knob = Math.min(0.07 * w, 0.06 * d);
  light.box(top(-0.18 * w, 0, 0.07 * m), [knob, 0.06 * m, knob], c.light);
  for (const x of [0.08, 0.2]) light.box(top(x * w, 0, 0.04 * m), [knob, 0.03 * m, knob], c.light);
  // Upper body around the screen, the screen glass, the marquee.
  body.box([0, y0 + 0.74 * h, -0.12 * d], [0.86 * w, 0.36 * h, 0.66 * d], c.dark);
  const { axes, half, center } = arcadeScreenLayout([w, h, d]);
  body.orientedBox(center, axes, [half[0] * 1.08, half[1] * 1.1, half[2]], darkSteel);
  const corner = (a: number, b: number): Vec3 => [0, 1, 2].map(k =>
    center[k]! + axes[0][k]! * a * 0.9 * half[0] + axes[1][k]! * b * 0.86 * half[1] + axes[2][k]! * (half[2] + skin)) as Vec3;
  light.quad(corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1), rgb(color, 0.45), axes[2]);
  body.box([0, y0 + 0.95 * h, -0.02 * d], [0.86 * w, 0.1 * h, 0.8 * d], c.base);
  light.box([0, y0 + 0.95 * h, 0.38 * d + skin], [0.8 * w, 0.07 * h, 0.02 * d], c.light);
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

/**
 * A point of a ramp or stairs from its own coordinates: `t` along the run (0 at the low edge, 1 at
 * the high one), `y` from the bottom, `side` across (−0.5 to 0.5).
 */
function slopeFrame(size: readonly [number, number, number], slope: string) {
  const axis: Axis = slope[1] === 'x' ? 0 : 2;
  const rising = slope[0] === '+' ? 1 : -1;
  const across: Axis = axis === 0 ? 2 : 0;
  const point = (t: number, y: number, side: number): Vec3 => {
    const p: Vec3 = [0, -size[1] / 2 + y, 0];
    p[axis] = (t - 0.5) * size[axis] * rising;
    p[across] = side * size[across];
    return p;
  };
  const toward = (a: Axis, sign: number): Vec3 => {
    const v: Vec3 = [0, 0, 0];
    v[a] = sign;
    return v;
  };
  return { axis, across, point, up: toward(1, 1), high: toward(axis, rising), low: toward(axis, -rising), side: (sign: number) => toward(across, sign) };
}

/**
 * Ramp (greg 2026-12-10 : « pas des cubes étirés ») : one sloped surface in bands (anti-slip
 * stripes, hazard at both edges), a triangle on each side and the high end's face; nothing under
 * it, nothing between the bands: 20 triangles instead of 96.
 */
const ramp: Builder = ({ body }, { size, color, slope = '+z', open = false }) => {
  const c = shades(color);
  const h = size[1];
  const f = slopeFrame(size, slope);
  const bands = 8;
  for (let band = 0; band < bands; band++) {
    const [a, b] = [band / bands, (band + 1) / bands];
    const tone = band === 0 || band === bands - 1 ? hazard : band % 2 ? c.base : c.dark;
    // Facing up and towards the low edge (the surface's own normal side).
    body.quad(f.point(a, a * h, -0.5), f.point(b, b * h, -0.5), f.point(b, b * h, 0.5), f.point(a, a * h, 0.5), tone, [f.low[0] + f.up[0], f.low[1] + f.up[1], f.low[2] + f.up[2]]);
  }
  // Open underneath (lot ES-1): a slab of OPEN_UNDERSIDE along the slope; else down to the floor.
  const under = (t: number) => open ? Math.max(0, t * h - OPEN_UNDERSIDE) : 0;
  const meets = open ? Math.min(1, OPEN_UNDERSIDE / h) : 1;
  for (const side of [-0.5, 0.5]) {
    const a = f.point(0, 0, side);
    if (open) body.quad(f.point(meets, 0, side), f.point(1, under(1), side), f.point(1, h, side), f.point(meets, meets * h, side), c.dark, f.side(Math.sign(side)));
    body.quad(a, f.point(meets, 0, side), f.point(meets, meets * h, side), a, c.dark, f.side(Math.sign(side)));
  }
  if (open) body.quad(f.point(meets, 0, -0.5), f.point(meets, 0, 0.5), f.point(1, under(1), 0.5), f.point(1, under(1), -0.5), c.dark, [f.high[0], -1, f.high[2]]);
  body.quad(f.point(1, under(1), -0.5), f.point(1, under(1), 0.5), f.point(1, h, 0.5), f.point(1, h, -0.5), c.dark, f.high);
};

/**
 * Stairs (greg 2026-12-10 : « pas des cubes étirés ») : a staircase skin, treads and risers, each
 * side one staircase outline, the high end's face, a dark nosing on each tread edge while it fits
 * the triangle budget; no hidden face between the steps, none under them. Same tread count as the
 * walking surface (risers of 6 cm).
 */
const stairs: Builder = ({ body }, { size, color, slope = '+z', riser = STAIR_RISER, open = false }) => {
  const c = shades(color);
  const h = size[1];
  const f = slopeFrame(size, slope);
  const steps = Math.min(48, Math.max(1, Math.ceil(h / riser - 1e-9)));
  const nosing = steps <= 24;
  // Open underneath (lot ES-1): the sides stop at a sloped underside, OPEN_UNDERSIDE under the
  // nosing line, which closes the flight from below.
  const under = (t: number) => open ? Math.max(0, t * h - OPEN_UNDERSIDE) : 0;
  // Every tread lies a hair under its painted nosing stripe: no shared plane, all in the box.
  const lift = Math.min(skin, 0.1 * h / steps);
  const tread = (step: number) => step < 0 ? 0 : (step + 1) / steps * h - lift;
  for (let step = 0; step < steps; step++) {
    const [a, b] = [step / steps, (step + 1) / steps];
    const [low, top] = [tread(step - 1), tread(step)];
    const tone = step % 2 ? c.base : c.light;
    // Riser at the front of the tread, then the tread.
    body.quad(f.point(a, low, -0.5), f.point(a, low, 0.5), f.point(a, top, 0.5), f.point(a, top, -0.5), tone, f.low);
    body.quad(f.point(a, top, -0.5), f.point(a, top, 0.5), f.point(b, top, 0.5), f.point(b, top, -0.5), tone, f.up);
    // Sides: the column of this step, from the floor to its tread.
    for (const side of [-0.5, 0.5]) body.quad(f.point(a, under(a), side), f.point(b, under(b), side), f.point(b, top, side), f.point(a, top, side), c.dark, f.side(Math.sign(side)));
    if (!nosing && step < steps - 1) continue;
    const nose = a + 0.16 / steps;
    body.quad(f.point(a, top + lift, -0.49), f.point(a, top + lift, 0.49), f.point(nose, top + lift, 0.49), f.point(nose, top + lift, -0.49), step === steps - 1 ? hazard : c.dark, f.up);
  }
  if (open) {
    const meets = Math.min(1, OPEN_UNDERSIDE / h);
    body.quad(f.point(meets, 0, -0.5), f.point(meets, 0, 0.5), f.point(1, under(1), 0.5), f.point(1, under(1), -0.5), c.dark, [f.high[0], -1, f.high[2]]);
  }
  body.quad(f.point(1, under(1), -0.5), f.point(1, under(1), 0.5), f.point(1, tread(steps - 1), 0.5), f.point(1, tread(steps - 1), -0.5), c.dark, f.high);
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

export const kitBuilders: Record<KitAssetId, Builder> = {
  // Decor lots load on demand (`decor-lots.ts`, ADR 0106): until then, a box of the object's size.
  // Every object has a builder (`tests/kit-decor-lots.test.ts` checks the index against the lots).
  ...Object.fromEntries(Object.values(DECOR_LOTS).flat().map(id => [id, block])) as Record<KitAssetId, Builder>,
  lens, 'mirror-concave': curvedMirror(true), 'mirror-convex': curvedMirror(false), 'optical-diaphragm': diaphragm, 'photodiode-array': photodiodeArray, 'beam-splitter': beamSplitter, prism, 'optical-rail': opticalRail, 'optical-carriage': opticalCarriage,
  block, 'switch-panel': switchPanel, 'push-button': pushButton, 'logic-unit': logicUnit,
  'signal-lamp': signalLamp, 'blast-door': blastDoor, shutter, crank, lever, gear, mirror, projector, 'slide-projector': slideProjector,
  receiver, 'filter-frame': filterFrame, module: moduleCartridge, socket, 'floor-plate': floorPlate,
  'cargo-crate': cargoCrate, terminal, 'arcade-cabinet': arcadeCabinet, 'ai-console': aiConsole, floppy, 'exit-hatch': exitHatch, beacon, barrel, pillar,
  'pipe-vertical': pipe(1), 'pipe-horizontal': ({ body, light }, spec) =>
    pipe(spec.size[0] >= spec.size[2] ? 0 : 2)({ body, light }, spec),
  shelf, workbench, locker, 'server-rack': serverRack, vent, 'cable-reel': cableReel,
  'traffic-cone': trafficCone, toolbox, girder, table, chair, ladder, 'desk-lamp': deskLamp, monitor, keypad, fan,
  generator, tank, valve, sign, 'cable-tray': cableTray, pallet, ramp, stairs, 'platform-plate': platformPlate,
  'platform-block': platformBlock, 'lift-platform': liftPlatform, 'lamp-bulb': lampBulb, 'lamp-ceiling': lampCeiling,
  'lamp-wall': lampWall, 'lamp-floor': lampFloor, 'lamp-spot': lampSpot, 'lamp-strip': lampStrip,
  'light-sensor': lightSensor,
  ...lampLot28Builders,
};
