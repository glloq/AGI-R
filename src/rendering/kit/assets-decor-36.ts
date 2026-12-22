import type { KitAssetId } from '../../content/asset-kit';
import { rgb, type Vec3 } from './mesher';
import { black, darkSteel, fitted, glass, rod, shades, skin, steel, white, type Builder } from './parts';

/*
 * Lot 36 of the kit (lot PROJ-1, greg 2026-12-21, docs/135): projectors of five looks and two
 * canvases. Same rules as the rest of the kit (ADR 0045): the lens on +z, the box centred. The
 * place of each lens is repeated in `content/projectors.ts`, where the beam starts.
 */

const warm = rgb('#fff1c9');
const green = rgb('#4fd06a');
const canvasWhite = rgb('#f4f6f5');

/** A lens on +z: its barrel, its ring and its lit glass. */
const lens = ({ body, light }: Parameters<Builder>[0], [x, y]: readonly [number, number], from: number, to: number, r: number) => {
  body.prism([x, y, 0], 2, from, to, r, 12, black);
  body.prism([x, y, 0], 2, from, from + 0.35 * (to - from), 1.18 * r, 12, darkSteel);
  light.disc([x, y, to + skin], 2, 0.78 * r, 12, glass, 1);
};

/** Meeting-room projector: a low wide shell on three feet, its lens off to the side, vents, buttons on top. */
const deskProjector: Builder = (parts, { size, color }) => {
  const { body, light } = parts;
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  for (const [x, z] of [[-0.38, -0.34], [0.38, -0.34], [0, 0.34]] as const) body.prism([x * w, 0, z * d], 1, y0, y0 + 0.14 * h, 0.04 * w, 8, black);
  put(body, [-0.5, 0.5], [0.14, 0.72], [-0.48, 0.42], c.base);
  body.frustum([0, y0 + 0.86 * h, -0.03 * d], [w, 0.28 * h, 0.9 * d], [0.9 * w, 0.76 * d], c.light);
  put(body, [-0.5, 0.5], [0.2, 0.26], [0.42, 0.43], darkSteel);
  lens(parts, [0.22 * w, 0.02 * h], 0.4 * d, 0.5 * d, Math.min(0.3 * h, 0.12 * w));
  for (let k = 0; k < 6; k++) body.face([(-0.4 + 0.06 * k) * w, y0 + 0.46 * h, 0.42 * d + skin], [0.03 * w, 0.3 * h, 0], 2, 1, darkSteel);
  for (const side of [-1, 1] as const) for (let k = 0; k < 4; k++) body.face([side * (0.5 * w + skin), y0 + 0.44 * h, (-0.3 + 0.1 * k) * d], [0, 0.3 * h, 0.05 * d], 0, side, c.dark);
  body.prism([-0.2 * w, 0, -0.12 * d], 1, h / 2 - skin, h / 2 + skin / 2, 0.05 * w, 10, c.dark);
  light.box([-0.36 * w, h / 2, -0.12 * d], [0.03 * w, skin, 0.03 * d], green);
};

/** Pocket projector: a rounded cube, a big lens in front, a loudspeaker grille on the side. */
const pocketProjector: Builder = (parts, { size, color }) => {
  const { body, light } = parts;
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  // Eight-sided section: chamfered corners for a dozen triangles.
  const [a, b] = [0.5, 0.36];
  const ring = (z: number, k: number): Vec3[] => ([[-a, -b], [-b, -a], [b, -a], [a, -b], [a, b], [b, a], [-b, a], [-a, b]] as const).map(([x, y]) => [x * w * k, y * h * k, z * d]);
  body.loft(ring(-0.5, 0.9), ring(-0.42, 1), c.base);
  body.loft(ring(-0.42, 1), ring(0.36, 1), c.base);
  body.loft(ring(0.36, 1), ring(0.42, 0.92), c.light);
  body.box([0, 0, 0.41 * d], [0.9 * w * 0.8, 0.9 * h * 0.8, 0.02 * d], black);
  body.box([0, 0, -0.49 * d], [0.64 * w, 0.64 * h, 0.02 * d], darkSteel);
  lens(parts, [0, 0.08 * h], 0.4 * d, 0.5 * d, 0.24 * Math.min(w, h));
  for (const side of [-1, 1] as const) for (let k = 0; k < 4; k++) body.face([side * (0.5 * w + skin), y0 + (0.34 + 0.1 * k) * h, -0.03 * d], [0, 0.04 * h, 0.5 * d], 0, side, c.dark);
  light.box([0.26 * w, y0 + 0.2 * h, 0.42 * d], [0.05 * w, 0.05 * h, 0.01 * d], green);
};

/** Slide projector: its body, the round tray of slides standing out of the top, the lens tube, the lift foot. */
const carouselProjector: Builder = (parts, { size, color }) => {
  const { body } = parts;
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.44, 0.44], [0.06, 0.58], [-0.44, 0.36], c.base);
  put(body, [-0.46, 0.46], [0.3, 0.36], [-0.46, 0.38], steel);
  for (const x of [-0.34, 0.34]) put(body, [x - 0.06, x + 0.06], [0, 0.06], [-0.38, 0.3], black);
  const r = 0.44 * Math.min(w, d);
  const top: Vec3 = [0, 0, -0.04 * d];
  body.prism(top, 1, y0 + 0.58 * h, y0 + 0.66 * h, 0.86 * r, 16, darkSteel);
  body.prism(top, 1, y0 + 0.66 * h, y0 + 0.94 * h, r, 16, black);
  body.prism(top, 1, y0 + 0.94 * h, h / 2, 0.32 * r, 10, steel);
  // The slides standing in the tray: white edges round the rim.
  for (let k = 0; k < 16; k++) {
    const at = (k + 0.5) / 16 * Math.PI * 2;
    const [s, n] = [Math.sin(at), Math.cos(at)];
    body.orientedBox([top[0] + s * 0.68 * r, y0 + 0.95 * h, top[2] + n * 0.68 * r], [[s, 0, n], [0, 1, 0], [n, 0, -s]], [0.22 * r, 0.025 * h, 0.025 * r], k % 5 ? white : warm);
  }
  lens(parts, [0, -0.16 * h], 0.34 * d, 0.5 * d, Math.min(0.17 * h, 0.14 * w));
  for (let k = 0; k < 5; k++) body.face([(-0.36 + 0.05 * k) * w, y0 + 0.2 * h, 0.36 * d + skin], [0.025 * w, 0.16 * h, 0], 2, 1, darkSteel);
  parts.light.box([0.32 * w, y0 + 0.46 * h, 0.37 * d], [0.06 * w, 0.05 * h, 0.02 * d], warm);
};

/** Film projector: the lamp house and its lens low, two arms with their open reels, the film between them. */
const filmProjector: Builder = (parts, { size, color }) => {
  const { body } = parts;
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0, 0.07], [-0.34, 0.34], darkSteel);
  put(body, [-0.42, 0.22], [0.07, 0.56], [-0.2, 0.24], c.base);
  put(body, [-0.34, 0.14], [0.56, 0.62], [-0.14, 0.16], c.dark);
  lens(parts, [-0.1 * w, -0.08 * h], 0.24 * d, 0.5 * d, Math.min(0.24 * w, 0.075 * h));
  for (let k = 0; k < 4; k++) body.face([-0.42 * w - skin, y0 + (0.18 + 0.08 * k) * h, 0.02 * d], [0, 0.035 * h, 0.26 * d], 0, -1, darkSteel);
  // The reels turn in the plane of the film, on the right side: flange, spokes, film.
  const r = Math.min(0.24 * h, 0.25 * d);
  const x = 0.36 * w;
  const reels: [number, number, number][] = [[y0 + 0.74 * h, 0.22 * d, 0.55], [y0 + 0.72 * h, -0.24 * d, 0.82]];
  for (const [y, z, full] of reels) {
    rod(body, [0.24 * w, y0 + 0.5 * h, 0.5 * z], [0.24 * w, y, z], 0.03 * h, steel);
    body.prism([0, y, z], 0, 0.22 * w, 0.42 * w, 0.14 * r, 6, darkSteel);
    body.prism([0, y, z], 0, x - 0.05 * w, x + 0.05 * w, full * r, 12, black);
    // Two flanges, each pierced on its outer face with three holes that show the film.
    for (const side of [-1, 1] as const) {
      const at = x + side * 0.07 * w;
      body.prism([0, y, z], 0, at - 0.012 * w, at + 0.012 * w, r, 12, c.light);
      for (let k = 0; k < 3; k++) {
        const turn = k / 3 * Math.PI * 2 + 0.3;
        body.disc([at + side * (0.012 * w + skin), y + Math.cos(turn) * 0.56 * r, z + Math.sin(turn) * 0.56 * r], 0, 0.27 * r, 8, black, side);
      }
    }
  }
  rod(body, [x, reels[0]![0] - 0.5 * r, reels[0]![1]], [x, y0 + 0.44 * h, 0.12 * d], 0.008 * h, black);
  rod(body, [x, y0 + 0.44 * h, 0.12 * d], [x, reels[1]![0] - 0.7 * r, reels[1]![1]], 0.008 * h, black);
  put(body, [0.22, 0.34], [0.4, 0.48], [0.06, 0.18], steel);
  parts.light.box([0.23 * w, y0 + 0.2 * h, 0.12 * d], [0.02 * w, 0.03 * h, 0.05 * d], warm);
};

/** Workshop projector: wall plate and arm, a ribbed housing tilted to the floor, hazard band. */
const wallProjector: Builder = ({ body, light }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.3, 0.3], [0.34, 1], [-0.5, -0.44], darkSteel);
  put(body, [-0.1, 0.1], [0.66, 0.78], [-0.44, 0.02], steel);
  // The housing along the default aim, 55° down.
  const a = 55 * Math.PI / 180;
  const f: Vec3 = [0, -Math.sin(a), Math.cos(a)];
  const u: Vec3 = [0, Math.cos(a), Math.sin(a)];
  const tip: Vec3 = [0, -0.32 * h, 0.385 * d];
  const at = (k: number, up = 0): Vec3 => [0, tip[1] + f[1] * k + u[1] * up, tip[2] + f[2] * k + u[2] * up];
  const length = 0.62 * Math.min(h, d);
  const half = 0.2 * Math.min(h, d);
  const axes: [Vec3, Vec3, Vec3] = [[1, 0, 0], u, f];
  body.orientedBox(at(-0.6 * length), axes, [0.38 * w, half, 0.42 * length], c.base);
  for (let k = 0; k < 4; k++) body.orientedBox(at((-0.98 + 0.12 * k) * length), axes, [0.42 * w, 1.1 * half, 0.025 * length], c.dark);
  body.orientedBox(at(-0.26 * length), axes, [0.39 * w, 1.04 * half, 0.05 * length], rgb('#e2b13c'));
  for (const x of [-1, 1]) rod(body, [x * 0.41 * w, y0 + 0.72 * h, 0], [x * 0.41 * w, at(-0.6 * length)[1], at(-0.6 * length)[2]], 0.03 * h, steel);
  put(body, [-0.44, 0.44], [0.69, 0.75], [-0.03, 0.03], steel);
  const r = Math.min(0.24 * w, 0.75 * half);
  body.tube(at(-0.2 * length), at(-0.02 * length), r, 12, black);
  light.tube(at(-0.02 * length), at(0), 0.78 * r, 12, glass);
};

/** Wall canvas pulled down from its case: white cloth, black borders, weighted bar and its cord. */
const projectionScreen: Builder = ({ body }, { size, color }) => {
  const [w, h] = size;
  const c = shades(color);
  const put = fitted(size);
  const y0 = -h / 2;
  put(body, [-0.5, 0.5], [0.94, 1], [-0.5, 0.5], c.base);
  put(body, [-0.485, 0.485], [0.04, 0.94], [-0.12, 0.02], black);
  body.face([0, 0, 0.02 * size[2] + skin], [0.92 * w, 0.84 * h, 0], 2, 1, canvasWhite);
  put(body, [-0.49, 0.49], [0.02, 0.045], [-0.26, 0.16], c.dark);
  rod(body, [0, y0 + 0.02 * h, 0], [0, y0, 0], 0.004, black);
};

/** Canvas on a tripod: mast, three legs, case at the bottom, white cloth held up by the mast. */
const tripodCanvas: Builder = ({ body }, { size, color }) => {
  const [w, h, d] = size;
  const c = shades(color);
  const y0 = -h / 2;
  const back = -0.06 * d;
  body.box([0, y0 + 0.55 * h, back], [0.02 * w, 0.88 * h, 0.05 * d], steel);
  for (const [x, z] of [[-0.42, 0.42], [0.42, 0.42], [0, -0.48]] as const) rod(body, [0, y0 + 0.26 * h, back], [x * w, y0 + 0.012 * h, z * d], 0.008 * h, steel);
  body.box([0, y0 + 0.335 * h, 0.03 * d], [w, 0.035 * h, 0.1 * d], c.base);
  body.box([0, y0 + 0.66 * h, 0.01 * d], [0.96 * w, 0.62 * h, 0.012 * d], black);
  body.face([0, 0.16 * h, 0.016 * d + skin], [0.92 * w, 0.6 * h, 0], 2, 1, canvasWhite);
  body.box([0, y0 + 0.98 * h, 0.01 * d], [0.98 * w, 0.02 * h, 0.05 * d], c.dark);
};

export const decorLot36Builders = {
  'desk-projector': deskProjector, 'pocket-projector': pocketProjector, 'carousel-projector': carouselProjector, 'film-projector': filmProjector,
  'wall-projector': wallProjector, 'projection-screen': projectionScreen, 'tripod-canvas': tripodCanvas,
} satisfies Partial<Record<KitAssetId, Builder>>;
