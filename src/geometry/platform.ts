import { makeMesh, type EditableMesh } from './mesh';

/**
 * Parametric platform (lot P-0, docs/73): one shape of the forms library with its size, a form
 * (square, round, L, steps, bridge), a style (concrete, grating, wood, crate, industrial) and an
 * edge (none, railing, hazard band). Built as a few painted boxes (one mesh, one draw call); its
 * collision boxes are the deck pieces and the railings, never the thin details.
 *
 * Local frame: x across, y up from the floor (0), z front (−z) to back (+z).
 */

export const PLATFORM_KINDS = ['square', 'round', 'l', 'steps', 'bridge'] as const;
export const PLATFORM_STYLES = ['concrete', 'grating', 'wood', 'crate', 'industrial'] as const;
export const PLATFORM_EDGES = ['none', 'rail', 'band'] as const;
export type PlatformKind = (typeof PLATFORM_KINDS)[number];

/** Height of a railing over the deck (m) and its bars' thickness. */
export const RAIL_HEIGHT = 0.5;
const BAR = 0.04;

type Box = { min: [number, number, number]; max: [number, number, number]; color: number; top?: number };
export interface PlatformLayout {
  /** Painted boxes of the visual (deck, details, railings). */
  readonly boxes: readonly Box[];
  /** Round deck (12 sides), drawn as a prism instead of a box. */
  readonly disc?: { readonly radiusX: number; readonly radiusZ: number; readonly height: number; readonly color: number; readonly top: number };
  /** Collision boxes, local (min, max). */
  readonly colliders: readonly { readonly min: readonly [number, number, number]; readonly max: readonly [number, number, number] }[];
}

const STYLE: Record<(typeof PLATFORM_STYLES)[number], { top: number; side: number; accent: number }> = {
  concrete: { top: 0x9a9fa3, side: 0x7d8287, accent: 0x6c7176 },
  grating: { top: 0x4a5259, side: 0x4a5259, accent: 0x8a949c },
  wood: { top: 0xa8743f, side: 0x8a5d33, accent: 0x6e4826 },
  crate: { top: 0xc08a4c, side: 0xb07d43, accent: 0x6f4a24 },
  industrial: { top: 0x56616c, side: 0x46505a, accent: 0xe8b51e },
};
const RAIL = 0xd9a21b;
const BLACK = 0x22262a;

const pick = <T>(list: readonly T[], index: number | undefined) => list[Math.min(list.length - 1, Math.max(0, Math.round(index ?? 0)))]!;

/** The kind, style and edge named by the numeric parameters of the form. */
export function platformChoice(p: Readonly<Record<string, number>>) {
  return { kind: pick(PLATFORM_KINDS, p.kind), style: pick(PLATFORM_STYLES, p.style), edge: pick(PLATFORM_EDGES, p.edge) };
}

/** Whether a railing can go round that form (not round). */
export const railable = (kind: PlatformKind) => kind !== 'round';

/** The boxes of a platform `w` wide, `d` deep, `h` high (its deck's top), with its choices. */
export function platformLayout(p: Readonly<Record<string, number>>): PlatformLayout {
  const w = p.w ?? 1;
  const d = p.d ?? 1;
  const h = p.h ?? 0.3;
  const { kind, style, edge } = platformChoice(p);
  const colours = STYLE[style];
  const boxes: Box[] = [];
  const colliders: { min: [number, number, number]; max: [number, number, number] }[] = [];
  const x0 = -w / 2;
  const x1 = w / 2;
  const z0 = -d / 2;
  const z1 = d / 2;
  const solid = (min: [number, number, number], max: [number, number, number], color = colours.side) => {
    boxes.push({ min, max, color, top: color === colours.side ? colours.top : color });
    colliders.push({ min, max });
  };
  /** Decks: rectangles of the top (x0, x1, z0, z1, top), for the style's details. */
  const decks: [number, number, number, number, number][] = [];
  let disc: PlatformLayout['disc'];
  if (kind === 'square') {
    solid([x0, 0, z0], [x1, h, z1]);
    decks.push([x0, x1, z0, z1, h]);
  } else if (kind === 'round') {
    disc = { radiusX: w / 2, radiusZ: d / 2, height: h, color: colours.side, top: colours.top };
    // Two crossed boxes inside the 12 sides: the robot stands on (nearly) all of the disc.
    colliders.push({ min: [-0.46 * w, 0, -0.19 * d], max: [0.46 * w, h, 0.19 * d] }, { min: [-0.19 * w, 0, -0.46 * d], max: [0.19 * w, h, 0.46 * d] });
  } else if (kind === 'l') {
    // The back strip, full width, and the left strip in front of it: an L seen from above.
    solid([x0, 0, 0], [x1, h, z1]);
    solid([x0, 0, z0], [0, h, 0]);
    decks.push([x0, x1, 0, z1, h], [x0, 0, z0, 0, h]);
  } else if (kind === 'steps') {
    // Three steps rising towards the back, each a third of the height and of the depth.
    for (let k = 0; k < 3; k++) {
      const a = z0 + (k * d) / 3;
      const b = z0 + ((k + 1) * d) / 3;
      solid([x0, 0, a], [x1, ((k + 1) * h) / 3, b]);
      decks.push([x0, x1, a, b, ((k + 1) * h) / 3]);
    }
  } else {
    // A narrow deck on two legs: the robot may pass under a high one.
    const t = Math.min(0.08, h);
    solid([x0, h - t, z0], [x1, h, z1]);
    decks.push([x0, x1, z0, z1, h]);
    if (h - t > 0.01) {
      const leg = Math.min(0.12, d / 4);
      solid([x0 + w * 0.1, 0, z0 + leg / 2], [x1 - w * 0.1, h - t, z0 + leg * 1.5], colours.accent);
      solid([x0 + w * 0.1, 0, z1 - leg * 1.5], [x1 - w * 0.1, h - t, z1 - leg / 2], colours.accent);
    }
  }
  // The style's details on each deck (no collision); the decks' top faces carry its top colour.
  for (const [a, b, c, e, top] of decks) details(style, a, b, c, e, top, colours.accent, boxes);
  if (edge === 'band') {
    // Hazard band on the front edge of each deck: yellow and black, 10 cm segments.
    for (const [a, b, c, , top] of kind === 'round' ? [] : decks) {
      const count = Math.min(10, Math.max(1, Math.round((b - a) / 0.15)));
      for (let k = 0; k < count; k++) {
        boxes.push({ min: [a + ((b - a) * k) / count, top, c], max: [a + ((b - a) * (k + 1)) / count, top + 0.004, c + 0.06], color: k % 2 ? BLACK : 0xf2c31b });
      }
    }
  }
  if (edge === 'rail' && railable(kind)) {
    // Railings on the sides the robot should not fall from: the back and both sides (bridge and
    // steps: both sides only), the front left open. Solid: they stop the robot.
    const top = h;
    const sides: [number, number, number, number][] = kind === 'bridge' || kind === 'steps'
      ? [[x0, z0, x0, z1], [x1, z0, x1, z1]]
      : kind === 'l' ? [[x0, z1, x1, z1], [x0, z0, x0, z1], [x1, 0, x1, z1]] : [[x0, z1, x1, z1], [x0, z0, x0, z1], [x1, z0, x1, z1]];
    for (const [ax, az, bx, bz] of sides) {
      const alongX = Math.abs(bx - ax) > Math.abs(bz - az);
      const inset = BAR / 2;
      const [mx0, mx1] = alongX ? [ax, bx] : [ax + (ax < 0 ? inset : -inset) - BAR / 2, ax + (ax < 0 ? inset : -inset) + BAR / 2];
      const [mz0, mz1] = alongX ? [az + (az < 0 ? inset : -inset) - BAR / 2, az + (az < 0 ? inset : -inset) + BAR / 2] : [az, bz];
      const base = kind === 'steps' ? h / 3 : top;
      // The top rail and a middle one, posts at the ends and about every metre.
      boxes.push({ min: [mx0, top + RAIL_HEIGHT - BAR, mz0], max: [mx1, top + RAIL_HEIGHT, mz1], color: RAIL });
      boxes.push({ min: [mx0, top + RAIL_HEIGHT / 2 - BAR / 2, mz0], max: [mx1, top + RAIL_HEIGHT / 2 + BAR / 2, mz1], color: RAIL });
      const length = alongX ? mx1 - mx0 : mz1 - mz0;
      const posts = Math.max(1, Math.ceil(length / 1));
      for (let k = 0; k <= posts; k++) {
        const t = Math.min(length - BAR, Math.max(0, (length * k) / posts - BAR / 2));
        const px = alongX ? mx0 + t : mx0;
        const pz = alongX ? mz0 : mz0 + t;
        boxes.push({ min: [px, base, pz], max: [alongX ? px + BAR : mx1, top + RAIL_HEIGHT - BAR, alongX ? mz1 : pz + BAR], color: RAIL });
      }
      colliders.push({ min: [mx0, base, mz0], max: [mx1, top + RAIL_HEIGHT, mz1] });
    }
  }
  return { boxes, disc, colliders };
}

/** Details of a style on a deck: grating bars, wood planks, crate frame, industrial band. */
function details(style: (typeof PLATFORM_STYLES)[number], a: number, b: number, c: number, e: number, top: number, color: number, boxes: Box[]) {
  if (style === 'grating' || style === 'wood') {
    // Bars (grating: raised 1 cm) or plank joints (wood: 2 mm), across the depth.
    const gap = style === 'grating' ? 0.1 : 0.15;
    const count = Math.min(16, Math.max(1, Math.floor((b - a) / gap)));
    const raise = style === 'grating' ? 0.01 : 0.003;
    const width = style === 'grating' ? 0.025 : 0.008;
    for (let k = 1; k <= count; k++) {
      const x = a + ((b - a) * k) / (count + 1);
      boxes.push({ min: [x - width / 2, top, c], max: [x + width / 2, top + raise, e], color });
    }
  } else if (style === 'crate' || style === 'industrial') {
    // A frame round the top: crate battens (2 cm high) or the industrial yellow band (flush).
    const band = style === 'crate' ? 0.05 : 0.05;
    const raise = style === 'crate' ? 0.02 : 0.004;
    boxes.push({ min: [a, top, c], max: [b, top + raise, c + band], color }, { min: [a, top, e - band], max: [b, top + raise, e], color });
    boxes.push({ min: [a, top, c + band], max: [a + band, top + raise, e - band], color }, { min: [b - band, top, c + band], max: [b, top + raise, e - band], color });
  }
}

/** A box as six quads, wound counter-clockwise from outside. */
function cuboid([x0, y0, z0]: readonly number[], [x1, y1, z1]: readonly number[], color: number, top = color): EditableMesh {
  const positions = [x0, y0, z0, x1, y0, z0, x1, y1, z0, x0, y1, z0, x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1] as number[];
  const mesh = makeMesh(positions, [[0, 3, 2, 1], [4, 5, 6, 7], [0, 4, 7, 3], [1, 2, 6, 5], [0, 1, 5, 4], [3, 7, 6, 2]], 0, color);
  return top === color ? mesh : { ...mesh, faces: mesh.faces.map((face, index) => (index === 5 ? { ...face, color: top } : face)) };
}

/** A 12-sided prism, radii along X and Z, from the floor to `height`; its top a lighter cap. */
function prism(rx: number, rz: number, height: number, side: number, top: number): EditableMesh {
  const n = 12;
  const positions: number[] = [];
  for (const y of [0, height]) for (let k = 0; k < n; k++) positions.push(rx * Math.cos((2 * Math.PI * k) / n), y, rz * Math.sin((2 * Math.PI * k) / n));
  const sides: number[][] = [];
  // Seen from outside, counter-clockwise: going round +Y, k then k+1 at the bottom, back on top.
  for (let k = 0; k < n; k++) sides.push([k, n + k, n + ((k + 1) % n), (k + 1) % n]);
  const mesh = makeMesh(positions, sides, 0, side);
  const bottom = Array.from({ length: n }, (_, k) => k);
  const cap = Array.from({ length: n }, (_, k) => n + n - 1 - k);
  const id = mesh.faces.length;
  return { ...mesh, faces: [...mesh.faces, { id, verts: bottom, material: 0, color: side }, { id: id + 1, verts: cap, material: 0, color: top }], nextFace: id + 2 };
}

/** Joins meshes into one (positions appended, faces renumbered). */
function join(meshes: readonly EditableMesh[]): EditableMesh {
  const positions: number[] = [];
  const faces: EditableMesh['faces'][number][] = [];
  for (const mesh of meshes) {
    const offset = positions.length / 3;
    positions.push(...mesh.positions);
    for (const face of mesh.faces) faces.push({ ...face, id: faces.length, verts: face.verts.map(v => v + offset) });
  }
  return { positions, faces, nextFace: faces.length };
}

/** The platform as one mesh, centred on the origin like every primitive (the box fits it). */
export function buildPlatform(p: Readonly<Record<string, number>>): EditableMesh {
  const layout = platformLayout(p);
  const parts = layout.boxes.map(box => cuboid(box.min, box.max, box.color, box.top));
  if (layout.disc) parts.push(prism(layout.disc.radiusX, layout.disc.radiusZ, layout.disc.height, layout.disc.color, layout.disc.top));
  const mesh = join(parts);
  // Centred: the primitives are, and the entity's box is fitted to the mesh's bounds.
  let [minY, maxY] = [Infinity, -Infinity];
  let [minX, maxX, minZ, maxZ] = [Infinity, -Infinity, Infinity, -Infinity];
  for (let i = 0; i < mesh.positions.length; i += 3) {
    minX = Math.min(minX, mesh.positions[i]!); maxX = Math.max(maxX, mesh.positions[i]!);
    minY = Math.min(minY, mesh.positions[i + 1]!); maxY = Math.max(maxY, mesh.positions[i + 1]!);
    minZ = Math.min(minZ, mesh.positions[i + 2]!); maxZ = Math.max(maxZ, mesh.positions[i + 2]!);
  }
  const centre = [(minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2];
  return { ...mesh, positions: mesh.positions.map((value, i) => value - centre[i % 3]!) };
}

/**
 * Collision boxes of a platform as fractions of its box (the `colliders` of the entity, 0..1 on
 * each axis), so that they follow its size and quarter turns.
 */
export function platformColliders(p: Readonly<Record<string, number>>) {
  const layout = platformLayout(p);
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  const grow = (point: readonly number[]) => point.forEach((value, k) => { min[k] = Math.min(min[k]!, value); max[k] = Math.max(max[k]!, value); });
  for (const box of layout.boxes) { grow(box.min); grow(box.max); }
  if (layout.disc) { grow([-layout.disc.radiusX, 0, -layout.disc.radiusZ]); grow([layout.disc.radiusX, layout.disc.height, layout.disc.radiusZ]); }
  const fraction = (value: number, k: number) => Math.round(Math.min(1, Math.max(0, (value - min[k]!) / Math.max(1e-6, max[k]! - min[k]!))) * 10000) / 10000;
  return layout.colliders.map(box => ({
    min: box.min.map(fraction) as [number, number, number],
    max: box.max.map(fraction) as [number, number, number],
  }));
}
