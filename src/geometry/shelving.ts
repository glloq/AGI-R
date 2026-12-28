import { makeMesh, type EditableMesh } from './mesh';

/*
 * Parametric shelving (lot MEUBLES-1, docs/134, greg 2026-12-21): one shape of the forms library for
 * every shelf and rack of a level. Width, height, depth, number of boards, back and sides closed or
 * open, and a style (painted steel, heavy rack, wood, black steel). Built as a few painted boxes (one
 * mesh, one draw call); it collides as its box. The objects on it (outil Déco › Garniture) are laid
 * on its boards (`shelvingBoards`), so the garnish follows its size and its boards.
 *
 * Local frame: x across, y up from the floor (0), z from the back (−z, against the wall) to the front (+z).
 */

export const SHELVING_STYLES = [
  { label: 'Métal gris', post: 0x8a949c, board: 0xb8bec4, accent: 0x8a949c },
  { label: 'Rayonnage lourd', post: 0x2f6db3, board: 0x9aa3a8, accent: 0xe08a1e },
  { label: 'Bois', post: 0x6e4826, board: 0xa8743f, accent: 0x8a5d33 },
  { label: 'Métal noir', post: 0x2c343a, board: 0x4a5259, accent: 0xd9a21b },
] as const;

/** Thickness of a post and of a board (m). */
const POST = 0.04;
const BOARD = 0.025;
/** Height of the lowest board's top over the floor (m), unless the bottom is left free (`low`: something stands there). */
const FOOT = 0.08;

const pick = (value: number | undefined, count: number) => Math.min(count - 1, Math.max(0, Math.round(value ?? 0)));

/** The parameters with their defaults (the form library clamps them before). */
const read = (p: Readonly<Record<string, number>>) => ({
  w: p.w ?? 1.2, h: p.h ?? 1.8, d: p.d ?? 0.45, n: Math.max(2, Math.round(p.n ?? 4)),
  low: p.low ?? 0, back: (p.back ?? 0) >= 0.5, sides: (p.sides ?? 0) >= 0.5, style: SHELVING_STYLES[pick(p.style, SHELVING_STYLES.length)]!,
});

/** The heights of the boards' tops over the floor, lowest first; the last one is the top of the shelving. */
export function shelvingBoards(p: Readonly<Record<string, number>>): number[] {
  const { h, n, low } = read(p);
  const lowest = low > 0 ? Math.min(Math.max(low, FOOT + BOARD), h * 0.75) : Math.min(FOOT + BOARD, h / 4);
  return Array.from({ length: n }, (_, i) => Math.round((lowest + (h - lowest) * i / (n - 1)) * 1000) / 1000);
}

/** A painted box by its two corners (local frame, y from the floor). */
export type Box = readonly [x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, color: number];

/** The painted boxes of the shelving (posts, boards, beams, back and sides). */
export function shelvingBoxes(p: Readonly<Record<string, number>>): Box[] {
  const { w, h, d, back, sides, style } = read(p);
  const [x0, x1, z0, z1] = [-w / 2, w / 2, -d / 2, d / 2];
  const boxes: Box[] = [];
  // Four posts from the floor to the top.
  for (const x of [x0, x1 - POST]) for (const z of [z0, z1 - POST]) boxes.push([x, 0, z, x + POST, h, z + POST, style.post]);
  for (const top of shelvingBoards(p)) {
    boxes.push([x0 + POST, top - BOARD, z0, x1 - POST, top, z1, style.board]);
    // A beam under the front edge of each board, in the accent colour (the heavy rack's orange).
    boxes.push([x0 + POST, top - BOARD - 0.04, z1 - 0.03, x1 - POST, top - BOARD, z1, style.accent]);
  }
  if (back) boxes.push([x0 + POST, FOOT, z0, x1 - POST, h, z0 + 0.012, style.board]);
  if (sides) for (const x of [x0, x1 - 0.012]) boxes.push([x, FOOT, z0 + POST, x + 0.012, h, z1 - POST, style.board]);
  return boxes;
}

function cuboid([x0, y0, z0, x1, y1, z1, color]: Box): EditableMesh {
  const positions = [x0, y0, z0, x1, y0, z0, x1, y1, z0, x0, y1, z0, x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1];
  return makeMesh(positions, [[0, 3, 2, 1], [4, 5, 6, 7], [0, 4, 7, 3], [1, 2, 6, 5], [0, 1, 5, 4], [3, 7, 6, 2]], 0, color);
}

/** Painted boxes joined in one mesh, lowered by half the height `h` (centred like every primitive). */
export function boxesMesh(boxes: readonly Box[], h: number): EditableMesh {
  const positions: number[] = [];
  const faces: EditableMesh['faces'][number][] = [];
  for (const box of boxes) {
    const mesh = cuboid(box);
    const offset = positions.length / 3;
    for (let i = 0; i < mesh.positions.length; i += 3) positions.push(mesh.positions[i]!, mesh.positions[i + 1]! - h / 2, mesh.positions[i + 2]!);
    for (const face of mesh.faces) faces.push({ ...face, id: faces.length, verts: face.verts.map(v => v + offset) });
  }
  return { positions, faces, nextFace: faces.length };
}

/** The shelving as one mesh, centred on the origin like every primitive (the box fits it). */
export function buildShelving(p: Readonly<Record<string, number>>): EditableMesh {
  return boxesMesh(shelvingBoxes(p), read(p).h);
}
