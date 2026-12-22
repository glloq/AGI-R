import { boxesMesh, type Box } from './shelving';
import type { EditableMesh } from './mesh';

/*
 * Parametric work table (lot MEUBLES-3, docs/134, greg 2026-12-21): one shape of the forms library
 * for the tables, desks and workbenches of a level. Width, height, depth, legs (four legs, frame with
 * a low shelf, drawer pedestal, trestles), drawers under the top, a tool pegboard at the back, an L
 * return on the right, and a style (office, workbench, steel, laboratory). Painted boxes in one mesh;
 * it collides as its top and its return (`worktableColliders`), so the inner corner of an L stays
 * free. The objects on it (outil Déco › Garniture) are laid on its top (`worktableTops`).
 *
 * Local frame: x across, y up from the floor (0), z from the back (−z, against the wall) to the front
 * (+z); the L return goes toward the front on the +x side.
 */

export const WORKTABLE_STYLES = [
  { label: 'Bureau', top: 0xc8b08a, frame: 0x8a949c, drawer: 0xb89f78, thick: 0.035 },
  { label: 'Établi', top: 0xa8743f, frame: 0x2f6db3, drawer: 0x9aa3a8, thick: 0.06 },
  { label: 'Métal', top: 0x9aa3a8, frame: 0x5f6b75, drawer: 0x7d8a92, thick: 0.03 },
  { label: 'Laboratoire', top: 0xe8eef0, frame: 0xb9bfc4, drawer: 0xd6dade, thick: 0.035 },
] as const;

export const WORKTABLE_LEGS = ['Quatre pieds', 'Cadre et tablette basse', 'Caisson à tiroirs', 'Tréteaux'] as const;

/** Height of the tool pegboard over the top (m). */
export const PEGBOARD = 0.7;
const LEG = 0.05;

const pick = (value: number | undefined, count: number) => Math.min(count - 1, Math.max(0, Math.round(value ?? 0)));

/** The parameters with their defaults (the form library clamps them before). */
function read(p: Readonly<Record<string, number>>) {
  const w = p.w ?? 1.4;
  const d = p.d ?? 0.7;
  const l = p.l ?? 0;
  return {
    w, h: p.h ?? 0.75, d, legs: pick(p.legs, WORKTABLE_LEGS.length), drawers: pick(p.drawers, 5),
    board: (p.board ?? 0) >= 0.5, style: WORKTABLE_STYLES[pick(p.style, WORKTABLE_STYLES.length)]!,
    // The return of an L is drawn only when it reaches past the top (at least 30 cm of it).
    depth: l >= d + 0.3 ? l : d, wing: l >= d + 0.3 ? Math.min(d, 0.8, w / 2) : 0,
  };
}

/** A flat area that takes objects, in the centred frame (x and z from the centre, y from the floor). */
export type TopArea = { readonly x0: number; readonly x1: number; readonly z0: number; readonly z1: number };

/**
 * The surfaces of the table: its main top (behind it the pegboard, if any), and the L return's
 * top in front of it on the right. The garnish lays its objects on them, at height `y`.
 */
export function worktableTops(p: Readonly<Record<string, number>>): { y: number; main: TopArea; wing?: TopArea } {
  const { w, h, d, board, depth, wing } = read(p);
  const z0 = -depth / 2;
  const main = { x0: -w / 2, x1: w / 2, z0: z0 + (board ? 0.03 : 0), z1: z0 + d };
  return { y: h, main, ...(wing ? { wing: { x0: w / 2 - wing, x1: w / 2, z0: z0 + d, z1: depth / 2 } } : {}) };
}

/** The painted boxes of the table (top, return, legs, drawers, pegboard). */
export function worktableBoxes(p: Readonly<Record<string, number>>): Box[] {
  const { w, h, d, legs, drawers, board, style, depth, wing } = read(p);
  const [x0, x1, z0] = [-w / 2, w / 2, -depth / 2];
  const z1 = z0 + d;
  const t = Math.min(style.thick, h / 4);
  const under = h - t;
  const boxes: Box[] = [[x0, under, z0, x1, h, z1, style.top]];
  if (wing) boxes.push([x1 - wing, under, z1, x1, h, depth / 2, style.top]);
  const post = (x: number, z: number) => boxes.push([x, 0, z, x + LEG, under, z + LEG, style.frame]);
  // The pedestal (legs 2) stands under the right end of the top; legs on the left only then.
  const pedestal = legs === 2 ? Math.min(0.45, w / 3) : 0;
  if (legs === 3) {
    // Trestles: a foot along z on the floor, an upright, a bar under the top, at each end.
    for (const x of [x0 + 0.12, x1 - 0.12 - LEG]) {
      boxes.push([x, 0, z0 + 0.04, x + LEG, 0.05, z1 - 0.04, style.frame]);
      boxes.push([x, 0.05, -LEG + (z0 + z1) / 2, x + LEG, under - 0.05, LEG + (z0 + z1) / 2, style.frame]);
      boxes.push([x, under - 0.05, z0 + 0.04, x + LEG, under, z1 - 0.04, style.frame]);
    }
  } else {
    for (const x of pedestal ? [x0 + 0.02] : [x0 + 0.02, x1 - 0.02 - LEG]) for (const z of [z0 + 0.02, z1 - 0.02 - LEG]) post(x, z);
  }
  if (legs === 1) {
    // Frame: a low shelf between the legs, an apron under the top.
    boxes.push([x0 + 0.02, 0.12, z0 + 0.02, x1 - 0.02, 0.15, z1 - 0.02, style.top]);
    boxes.push([x0 + 0.02, under - 0.08, z1 - 0.04, x1 - 0.02, under, z1 - 0.02, style.frame]);
  }
  if (pedestal) {
    boxes.push([x1 - pedestal, 0, z0 + 0.02, x1 - 0.02, under, z1 - 0.02, style.frame]);
    const step = under / 3;
    for (let i = 0; i < 3; i++) {
      boxes.push([x1 - pedestal + 0.03, i * step + 0.02, z1 - 0.02, x1 - 0.05, (i + 1) * step - 0.02, z1 - 0.005, style.drawer]);
      boxes.push([x1 - pedestal / 2 - 0.06, (i + 0.6) * step, z1 - 0.005, x1 - pedestal / 2 + 0.03, (i + 0.6) * step + 0.02, z1, 0x2c343a]);
    }
  }
  if (wing) {
    for (const x of [x1 - wing + 0.02, x1 - 0.02 - LEG]) post(x, depth / 2 - 0.02 - LEG);
  }
  if (drawers) {
    // Drawers under the top, from the left (the pedestal takes the right end).
    const span = w - pedestal - 0.1;
    const width = Math.min(0.5, span / drawers - 0.02);
    for (let i = 0; i < drawers; i++) {
      const x = x0 + 0.08 + i * (width + 0.02);
      if (x + width > x1 - pedestal - 0.02) break;
      boxes.push([x, under - 0.13, z1 - 0.03, x + width, under - 0.01, z1 - 0.01, style.drawer]);
      boxes.push([x + width / 2 - 0.05, under - 0.08, z1 - 0.01, x + width / 2 + 0.05, under - 0.06, z1, 0x2c343a]);
    }
  }
  if (board) {
    // Tool pegboard: a hardboard panel and the outlines of hanging tools.
    boxes.push([x0, h, z0, x1, h + PEGBOARD, z0 + 0.02, 0xc9a77a]);
    const tools = Math.max(2, Math.min(8, Math.floor(w / 0.25)));
    for (let i = 0; i < tools; i++) {
      const x = x0 + (i + 0.5) * w / tools;
      const tall = i % 3 === 0 ? 0.32 : i % 3 === 1 ? 0.22 : 0.16;
      boxes.push([x - 0.025, h + PEGBOARD - 0.1 - tall, z0 + 0.02, x + 0.025, h + PEGBOARD - 0.1, z0 + 0.03, i % 2 ? 0xc0392b : 0x2c343a]);
    }
  }
  return boxes;
}

/** Height of the table's box: the pegboard rises above the top. */
const height = (p: Readonly<Record<string, number>>) => read(p).h + (read(p).board ? PEGBOARD : 0);

/** The table as one mesh, centred on the origin like every primitive (the box fits it). */
export function buildWorktable(p: Readonly<Record<string, number>>): EditableMesh {
  return boxesMesh(worktableBoxes(p), height(p));
}

/**
 * What the table blocks, in fractions of its box: the top down to the floor, the L return, the
 * pegboard; the inner corner of an L stays free to walk in.
 */
export function worktableColliders(p: Readonly<Record<string, number>>) {
  const { w, h, d, board, depth, wing } = read(p);
  const H = height(p);
  const f = (value: number) => Math.round(Math.min(1, Math.max(0, value)) * 10000) / 10000;
  const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => ({
    min: [f(x0 / w + 0.5), f(y0 / H), f(z0 / depth + 0.5)] as [number, number, number],
    max: [f(x1 / w + 0.5), f(y1 / H), f(z1 / depth + 0.5)] as [number, number, number],
  });
  const z0 = -depth / 2;
  return [
    box(-w / 2, 0, z0, w / 2, h, z0 + d),
    ...(wing ? [box(w / 2 - wing, 0, z0 + d, w / 2, h, depth / 2)] : []),
    ...(board ? [box(-w / 2, h, z0, w / 2, H, z0 + 0.02)] : []),
  ];
}
