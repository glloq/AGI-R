import type { KitAssetId } from '../../content/asset-kit';
import { mix, rgb, type Mesher, type RGB } from './mesher';
import { alarm, black, copper, darkSteel, fitted, hazard, shades, skin, steel, stroke, tri, white, rod, type Builder } from './parts';

/*
 * Lot 24 of the kit (docs/38): doors and controls, part 2 (docs/engine/28, ADR 0066). Leaves are
 * `door` entities drawn on both faces. A leaf that turns about a horizontal hinge line keeps its
 * hinges on the edge named in its comment (barrier: −x end, drawbridge: bottom, wall hatch: top),
 * the edge its prefab gives to `swing.hinge`. Same rules as the rest of the kit (ADR 0045): front
 * is +z, the entity box is centred, flat details sit `skin` proud.
 */

const brass = mix(copper, rgb('#e8d28a'), 0.35);
const ceramic = rgb('#e9e1cf');

/** A face on both sides of a leaf whose faces are at z = ±`half`. */
function faces(m: Mesher, x: number, y: number, half: number, w: number, h: number, color: RGB, lift = 1) {
  for (const sz of [-1, 1] as const) m.face([x, y, sz * (half + lift * skin)], [w, h, 0], 2, sz, color);
}

/** A four-sided spike pointing down, its base square of half-side `r` at `top`, its tip at `tip`. */
function spike(m: Mesher, x: number, z: number, top: number, tip: number, r: number, color: RGB) {
  const corners: [number, number][] = [[-r, -r], [r, -r], [r, r], [-r, r]];
  for (let k = 0; k < 4; k++) {
    const [ax, az] = corners[k]!;
    const [bx, bz] = corners[(k + 1) % 4]!;
    const out: [number, number, number] = [(ax + bx) / 2, -r, (az + bz) / 2];
    tri(m, [x + bx, top, z + bz], [x + ax, top, z + az], [x, tip, z], color, out);
  }
}

/**
 * Portcullis (herse): seven round iron bars ending in spikes, three flat cross straps riveted on
 * them and a top beam; it slides up into the wall (`travel` up).
 */
const portcullis: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  const r = Math.min(0.02, 0.2 * d, 0.025 * w);
  const tip = Math.min(0.08 * h, 0.12);
  for (let k = 0; k < 7; k++) {
    const x = -0.44 * w + k * 0.88 * w / 6;
    body.prism([x, 0, 0], 1, y0 + tip, y0 + 0.93 * h, r, 8, c.base);
    spike(body, x, 0, y0 + tip, y0, r, c.dark);
  }
  for (const y of [0.12, 0.45, 0.78]) {
    put(body, [-0.48, 0.48], [y, y + 0.035], [-0.4, 0.4], c.dark);
    for (let k = 0; k < 7; k++) faces(body, -0.44 * w + k * 0.88 * w / 6, y0 + (y + 0.0175) * h, 0.4 * d, 0.6 * r, 0.6 * r, steel);
  }
  put(body, [-0.5, 0.5], [0.93, 1], [-0.5, 0.5], darkSteel);
};

/**
 * One leaf of a centre-opening lift door: brushed steel with an inset panel on each face, a rubber
 * seal on its closing edge (+x) and a guide shoe under it. Its twin is the same model turned round.
 */
const elevatorLeaf: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.46], [0.01, 1], [-0.3, 0.3], c.base);
  put(body, [0.46, 0.5], [0.01, 1], [-0.5, 0.5], black);
  put(body, [-0.3, 0.3], [0, 0.01], [-0.2, 0.2], darkSteel);
  faces(body, -0.02 * w, y0 + 0.5 * h, 0.3 * d, 0.84 * w, 0.92 * h, c.light);
  // Brushed lines, a skin above the panel.
  for (let k = 0; k < 5; k++) faces(body, -0.36 * w + k * 0.17 * w, y0 + 0.5 * h, 0.3 * d, 0.006 * w + 0.002, 0.86 * h, c.base, 2);
  faces(body, 0.3 * w, y0 + 0.82 * h, 0.3 * d, 0.12 * w, 0.03 * h, hazard, 3);
};

/**
 * Boom of a lifting barrier, hinged at its −x end: counterweight and hub there, red and white
 * stripes along the bar, a reflector on its tip.
 */
const barrierArm: Builder = ({ body }, { size }) => {
  const [w, h, d] = size;
  const put = fitted(size);
  put(body, [-0.5, -0.43], [0, 1], [-0.45, 0.45], darkSteel);
  // The bar stops two skins short of the tip, where its reflector stands.
  const stripes = 8;
  const end = (0.5 * w - 2 * skin) / w;
  for (let k = 0; k < stripes; k++) {
    const x0 = -0.43 + k * (end + 0.43) / stripes;
    put(body, [x0, x0 + (end + 0.43) / stripes], [0.15, 0.85], [-0.35, 0.35], k % 2 ? white : alarm);
  }
  const r = Math.min(0.45 * h, 0.03 * w);
  body.prism([-0.465 * w, 0, 0], 2, -0.5 * d, 0.5 * d, r, 12, steel);
  body.face([end * w + skin, 0, 0], [0, 0.5 * h, 0.5 * d], 0, 1, hazard);
};

/**
 * Cabinet of a lifting barrier: the boom turns on the hub of its front face (the boom's −x end
 * stands there); hazard band, service door and a warning lamp on the cap.
 */
const barrierPost: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.45, 0.45], [0, 0.84], [-0.45, 0.4], c.base);
  put(body, [-0.5, 0.5], [0.84, 0.9], [-0.5, 0.45], c.dark);
  const s = Math.min(w, d);
  lamp.prism([0, 0, 0], 1, y0 + 0.9 * h, y0 + h, 0.18 * s, 12, hazard);
  body.disc([0, y0 + 0.74 * h, 0.4 * d + skin], 2, Math.min(0.22 * s, 0.08 * h), 16, steel, 1);
  body.face([0, y0 + 0.28 * h, 0.4 * d + skin], [0.6 * w, 0.32 * h, 0], 2, 1, c.light);
  body.face([0, y0 + 0.28 * h, 0.4 * d + 2 * skin], [0.08 * w, 0.06 * h, 0], 2, 1, black);
  for (let k = 0; k < 4; k++) body.face([-0.3 * w + k * 0.2 * w, y0 + 0.5 * h, 0.4 * d + skin], [0.1 * w, 0.05 * h, 0], 2, 1, k % 2 ? black : hazard);
};

/**
 * Drawbridge leaf, hinged along its bottom edge: vertical planks in two tones, three iron bands on
 * each face, the knuckles of its hinge at the bottom and a chain eye at each top corner.
 */
const drawbridge: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  const tones = [c.base, mix(c.base, c.dark, 0.25)];
  for (let k = 0; k < 6; k++) put(body, [-0.5 + k / 6, -0.5 + (k + 1) / 6], [0.06, 1], [-0.3, 0.3], tones[k % 2]!);
  for (const y of [0.2, 0.55, 0.88]) {
    faces(body, 0, y0 + y * h, 0.3 * d, w, 0.05 * h, darkSteel);
    for (const x of [-0.42, -0.08, 0.25]) faces(body, x * w, y0 + y * h, 0.3 * d, 0.012 * w + 0.004, 0.012 * h + 0.004, steel, 2);
  }
  const r = Math.min(0.03 * h, 0.5 * d, 0.06 * w);
  for (const x of [[-0.48, -0.3], [-0.1, 0.1], [0.3, 0.48]] as const) body.prism([0, y0 + r, 0], 0, x[0] * w, x[1] * w, r, 10, darkSteel);
  put(body, [-0.5, 0.5], [0, 0.06], [-0.25, 0.25], c.dark);
  const eye = Math.min(0.03 * h, 0.06 * w, 0.2 * d);
  for (const x of [-0.42, 0.42]) body.prism([x * w, y0 + 0.95 * h, 0], 2, 0.3 * d, 0.5 * d, eye, 8, steel);
};

/**
 * Access hatch of a wall, hinged along its top edge (it swings up over R-01): steel panel, hazard
 * edge, a pull bar near the bottom on each face, hinge knuckles along the top.
 */
const tiltHatch: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 0.9], [-0.35, 0.35], c.base);
  faces(body, 0, y0 + 0.06 * h, 0.35 * d, 0.96 * w, 0.08 * h, hazard);
  faces(body, 0, y0 + 0.5 * h, 0.35 * d, 0.7 * w, 0.5 * h, c.light);
  const half = Math.min(0.008, 0.045 * d, 0.03 * w);
  for (const sz of [-1, 1] as const) {
    rod(body, [-0.15 * w, y0 + 0.2 * h, sz * (0.35 * d + 2 * half)], [0.15 * w, y0 + 0.2 * h, sz * (0.35 * d + 2 * half)], half, steel);
    // An arrow up: the hatch lifts.
    const z = sz * (0.35 * d + 2 * skin);
    stroke(body, [0, 0.3 * h - 0.5 * h], [0, 0.62 * h - 0.5 * h], 0.03 * w, z, black);
    tri(body, sz > 0 ? [-0.06 * w, y0 + 0.62 * h, z] : [0.06 * w, y0 + 0.62 * h, z], [0, y0 + 0.72 * h, z], sz > 0 ? [0.06 * w, y0 + 0.62 * h, z] : [-0.06 * w, y0 + 0.62 * h, z], black, [0, 0, sz]);
  }
  const r = Math.min(0.05 * h, 0.5 * d, 0.05 * w);
  for (const x of [[-0.45, -0.25], [0.25, 0.45]] as const) body.prism([0, h / 2 - r, 0], 0, x[0] * w, x[1] * w, r, 10, darkSteel);
  put(body, [-0.5, 0.5], [0.9, 1], [-0.2, 0.2], darkSteel);
};

/** Cartridge fuse: ceramic body, brass caps at both ends, a red indicator band. */
const fuse: Builder = ({ body }, { size }) => {
  const [w, h, d] = size;
  const s = Math.min(h, d);
  body.prism([0, 0, 0], 0, -0.36 * w, 0.36 * w, 0.4 * s, 12, ceramic);
  for (const side of [-1, 1]) body.prism([0, 0, 0], 0, side < 0 ? -0.5 * w : 0.36 * w, side < 0 ? -0.36 * w : 0.5 * w, 0.48 * s, 12, brass);
  body.prism([0, 0, 0], 0, -0.06 * w, 0.06 * w, 0.43 * s, 12, alarm);
};

/**
 * Fuse box: grey wall case, open door hinged on the left, three fuse holders on the backplate:
 * two full, the middle one empty (brass clips, the socket), a lightning label over it.
 */
const fuseBox: Builder = ({ body, light: lamp }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 1], [-0.5, -0.3], c.base);
  for (const x of [[-0.5, -0.44], [0.44, 0.5]] as const) put(body, x, [0.05, 0.95], [-0.3, 0.3], c.base);
  for (const y of [[0, 0.05], [0.95, 1]] as const) put(body, [-0.5, 0.5], y, [-0.3, 0.3], c.base);
  body.face([0, y0 + 0.5 * h, -0.3 * d + skin], [0.88 * w, 0.9 * h, 0], 2, 1, darkSteel);
  const holder = (x: number, full: boolean) => {
    put(body, [x - 0.1, x + 0.1], [0.2, 0.7], [-0.3, -0.1], black);
    for (const y of [0.25, 0.65]) put(body, [x - 0.05, x + 0.05], [y - 0.03, y + 0.03], [-0.1, 0.05], brass);
    if (full) {
      body.prism([x * w, 0, 0.12 * d], 1, y0 + 0.28 * h, y0 + 0.62 * h, Math.min(0.04 * w, 0.18 * d), 10, ceramic);
      body.prism([x * w, 0, 0.12 * d], 1, y0 + 0.43 * h, y0 + 0.47 * h, Math.min(0.045 * w, 0.2 * d), 10, alarm);
    }
  };
  holder(-0.28, true);
  holder(0, false);
  holder(0.28, true);
  // Lightning label over the empty holder, and the lamp that lights once the circuit is closed.
  body.face([0, y0 + 0.82 * h, -0.3 * d + 2 * skin], [0.22 * w, 0.14 * h, 0], 2, 1, hazard);
  const z = -0.3 * d + 3 * skin;
  tri(body, [0.02 * w, y0 + 0.88 * h, z], [-0.05 * w, y0 + 0.8 * h, z], [0.01 * w, y0 + 0.81 * h, z], black, [0, 0, 1]);
  tri(body, [-0.01 * w, y0 + 0.83 * h, z], [0.05 * w, y0 + 0.84 * h, z], [-0.02 * w, y0 + 0.76 * h, z], black, [0, 0, 1]);
  lamp.prism([0.32 * w, y0 + 0.82 * h, 0], 2, -0.3 * d, -0.1 * d, Math.min(0.05 * w, 0.04 * h), 10, rgb('#6fd08a'));
  // The door, open against the left side.
  put(body, [-0.5, -0.46], [0.04, 0.96], [0.3, 0.5], c.light);
};

/**
 * Valve handwheel on its wall flange, turned by R-01 (`crank` about z): red rim of twelve
 * segments, three spokes, hub, and a knob on the rim that shows how far it has turned.
 */
const handwheel: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const s = Math.min(w, h);
  const r = Math.min(0.02, 0.06 * s, 0.12 * d);
  const R = 0.5 * s - 1.5 * r;
  body.disc([0, 0, -0.5 * d + skin], 2, 0.3 * s, 16, darkSteel, 1);
  body.prism([0, 0, 0], 2, -0.5 * d, -0.3 * d, 0.3 * s, 16, steel);
  body.prism([0, 0, 0], 2, -0.3 * d, 0.2 * d, 0.1 * s, 12, darkSteel);
  const z = 0.1 * d;
  const n = 12;
  for (let k = 0; k < n; k++) {
    const a = 2 * Math.PI * k / n;
    const b = 2 * Math.PI * (k + 1) / n;
    rod(body, [R * Math.cos(a), R * Math.sin(a), z], [R * Math.cos(b), R * Math.sin(b), z], r, c.base);
  }
  for (let k = 0; k < 3; k++) {
    const a = Math.PI / 2 + 2 * Math.PI * k / 3;
    rod(body, [0.09 * s * Math.cos(a), 0.09 * s * Math.sin(a), z], [R * Math.cos(a), R * Math.sin(a), z], 0.7 * r, c.dark);
  }
  body.prism([R, 0, 0], 2, z, 0.5 * d, 1.2 * r, 8, black);
};

export const decorLot24Builders = {
  portcullis, 'elevator-leaf': elevatorLeaf, 'barrier-arm': barrierArm, 'barrier-post': barrierPost,
  drawbridge, 'tilt-hatch': tiltHatch, fuse, 'fuse-box': fuseBox, handwheel,
} satisfies Partial<Record<KitAssetId, Builder>>;
