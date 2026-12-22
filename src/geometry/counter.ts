import { boxesMesh, type Box } from './shelving';
import type { EditableMesh } from './mesh';

/*
 * Parametric counter (lot MEUBLES-6, docs/134, greg 2026-12-21): one shape of the forms library for
 * the kitchen runs, lab benches with cupboards and work counters of a level. A row of base units
 * under one worktop, an L return on the right, a sink in one unit, fronts with doors or drawers,
 * and a style (white kitchen, stainless steel, wood, black lab resin). Painted boxes in one mesh;
 * it collides as its run and its return (`counterColliders`), the inner corner of an L stays free.
 * The objects on it (outil Déco › Garniture) stand on the worktop, one per unit (`counterUnits`).
 *
 * Local frame: x across, y up from the floor (0), z from the back (−z, against the wall) to the
 * front (+z); the L return goes toward the front on the +x side.
 */

export const COUNTER_STYLES = [
  { label: 'Cuisine blanche', top: 0x8a949c, front: 0xe8eef0, plinth: 0x5f6b75 },
  { label: 'Inox', top: 0xc9ced2, front: 0xa9b3b8, plinth: 0x5f6b75 },
  { label: 'Bois', top: 0xa8743f, front: 0xc8b08a, plinth: 0x6e4826 },
  { label: 'Laboratoire', top: 0x2c343a, front: 0xd6dade, plinth: 0x5f6b75 },
] as const;

const TOP = 0.04;
const PLINTH = 0.1;
const DARK = 0x2c343a;

const pick = (value: number | undefined, count: number) => Math.min(count - 1, Math.max(0, Math.round(value ?? 0)));

/** The parameters with their defaults (the form library clamps them before). */
function read(p: Readonly<Record<string, number>>) {
  const modules = Math.max(1, Math.round(p.modules ?? 3));
  const ret = Math.max(0, Math.round(p.ret ?? 0));
  const mw = p.mw ?? 0.6;
  const d = p.d ?? 0.62;
  return {
    modules, ret, mw, d, h: p.h ?? 0.9, sink: Math.min(modules + ret, Math.max(0, Math.round(p.sink ?? 0))),
    drawers: (p.drawers ?? 0) >= 0.5, style: COUNTER_STYLES[pick(p.style, COUNTER_STYLES.length)]!,
    w: modules * mw, depth: d + ret * mw,
  };
}

/** One base unit: its worktop area in the centred frame, and whether it holds the sink. */
export type CounterUnit = { readonly x0: number; readonly x1: number; readonly z0: number; readonly z1: number; readonly sink: boolean };

/** The units, the run from left to right, then the return from the corner to its end. */
export function counterUnits(p: Readonly<Record<string, number>>): CounterUnit[] {
  const { modules, ret, mw, d, sink, w, depth } = read(p);
  const z0 = -depth / 2;
  const run = Array.from({ length: modules }, (_, i) => ({ x0: -w / 2 + i * mw, x1: -w / 2 + (i + 1) * mw, z0, z1: z0 + d, sink: sink === i + 1 }));
  const wing = Array.from({ length: ret }, (_, i) => ({ x0: w / 2 - d, x1: w / 2, z0: z0 + d + i * mw, z1: z0 + d + (i + 1) * mw, sink: sink === modules + i + 1 }));
  return [...run, ...wing];
}

/** Height of the worktop over the floor. */
export const counterTop = (p: Readonly<Record<string, number>>) => read(p).h;

/** The painted boxes of the counter (plinths, units, fronts, worktop, sink, tap). */
export function counterBoxes(p: Readonly<Record<string, number>>): Box[] {
  const { h, drawers, style, modules, w, d, depth } = read(p);
  const under = h - TOP;
  const boxes: Box[] = [];
  counterUnits(p).forEach((unit, index) => {
    const wing = index >= modules;
    // A unit of the run faces +z; a unit of the return faces the inner side of the L (−x).
    const { x0, x1, z0, z1 } = unit;
    if (!wing) {
      boxes.push([x0, 0, z0, x1, PLINTH, z1 - 0.06, style.plinth]);
      boxes.push([x0, PLINTH, z0, x1, under, z1 - 0.02, style.front]);
      const rows = drawers && !unit.sink ? 3 : 1;
      const span = (under - PLINTH) / rows;
      for (let r = 0; r < rows; r++) {
        const [y0, y1] = [PLINTH + r * span + 0.005, PLINTH + (r + 1) * span - 0.005];
        boxes.push([x0 + 0.005, y0, z1 - 0.02, x1 - 0.005, y1, z1 - 0.004, style.front]);
        const y = rows > 1 ? (y0 + y1) / 2 : y1 - 0.08;
        boxes.push([(x0 + x1) / 2 - 0.08, y - 0.01, z1 - 0.004, (x0 + x1) / 2 + 0.08, y + 0.01, z1, DARK]);
      }
    } else {
      boxes.push([x0 + 0.06, 0, z0, x1, PLINTH, z1, style.plinth]);
      boxes.push([x0 + 0.02, PLINTH, z0, x1, under, z1, style.front]);
      boxes.push([x0 + 0.004, PLINTH + 0.005, z0 + 0.005, x0 + 0.02, under - 0.005, z1 - 0.005, style.front]);
      boxes.push([x0, under - 0.1, (z0 + z1) / 2 - 0.08, x0 + 0.004, under - 0.08, (z0 + z1) / 2 + 0.08, DARK]);
    }
    if (unit.sink) {
      // The basin: a steel rim, a dark bowl, a tap at the back.
      const [cx, cz] = [(x0 + x1) / 2, (z0 + z1) / 2];
      const [hx, hz] = [Math.min(0.24, (x1 - x0) / 2 - 0.06), Math.min(0.2, (z1 - z0) / 2 - 0.08)];
      boxes.push([cx - hx, h, cz - hz, cx + hx, h + 0.008, cz + hz, 0xc9ced2]);
      boxes.push([cx - hx + 0.03, h + 0.008, cz - hz + 0.03, cx + hx - 0.03, h + 0.01, cz + hz - 0.03, 0x1b1f23]);
      const back = wing ? [x1 - 0.06, cz] : [cx, z0 + 0.05];
      boxes.push([back[0]! - 0.015, h, back[1]! - 0.015, back[0]! + 0.015, h + 0.28, back[1]! + 0.015, 0xa9b3b8]);
      const reach = wing ? [-0.16, 0] : [0, 0.16];
      boxes.push([Math.min(back[0]!, back[0]! + reach[0]!) - 0.012, h + 0.26, Math.min(back[1]!, back[1]! + reach[1]!) - 0.012,
        Math.max(back[0]!, back[0]! + reach[0]!) + 0.012, h + 0.285, Math.max(back[1]!, back[1]! + reach[1]!) + 0.012, 0xa9b3b8]);
    }
  });
  // The worktop over the run and the return, a small upstand along the wall.
  const z0 = -depth / 2;
  boxes.push([-w / 2, under, z0, w / 2, h, z0 + d, style.top]);
  if (depth > d) boxes.push([w / 2 - d, under, z0 + d, w / 2, h, depth / 2, style.top]);
  boxes.push([-w / 2, h, z0, w / 2, h + 0.08, z0 + 0.015, style.top]);
  return boxes;
}

/** Height of the counter's box: the tap rises over the worktop. */
const height = (p: Readonly<Record<string, number>>) => read(p).h + (read(p).sink ? 0.285 : 0.08);

/** The counter as one mesh, centred on the origin like every primitive (the box fits it). */
export function buildCounter(p: Readonly<Record<string, number>>): EditableMesh {
  return boxesMesh(counterBoxes(p), height(p));
}

/** What the counter blocks, in fractions of its box: the run and the return, not the corner of an L. */
export function counterColliders(p: Readonly<Record<string, number>>) {
  const { h, w, d, depth } = read(p);
  const H = height(p);
  const f = (value: number) => Math.round(Math.min(1, Math.max(0, value)) * 10000) / 10000;
  const box = (x0: number, z0: number, x1: number, z1: number) => ({
    min: [f(x0 / w + 0.5), 0, f(z0 / depth + 0.5)] as [number, number, number],
    max: [f(x1 / w + 0.5), f(h / H), f(z1 / depth + 0.5)] as [number, number, number],
  });
  const z0 = -depth / 2;
  return [box(-w / 2, z0, w / 2, z0 + d), ...(depth > d ? [box(w / 2 - d, z0 + d, w / 2, depth / 2)] : [])];
}
