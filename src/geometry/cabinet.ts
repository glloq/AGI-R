import { boxesMesh, type Box } from './shelving';
import type { EditableMesh } from './mesh';

/*
 * Parametric cabinet (lot MEUBLES-4, docs/134, greg 2026-12-21): one shape of the forms library for
 * the cupboards, lockers and display cases of a level. Width, height, depth, columns, doors stacked
 * in each column (a locker bank has two or three), doors solid, glazed or none (open shelves),
 * boards inside, and a style (grey steel, locker blue, wood, laboratory white). Painted boxes in one
 * mesh; it collides as its box. The objects inside (outil Déco › Garniture) stand on its boards
 * (`cabinetBoards`), behind glazed doors or in the open; solid doors only show what stands on top.
 *
 * Local frame: x across, y up from the floor (0), z from the back (−z, against the wall) to the front (+z).
 */

export const CABINET_STYLES = [
  { label: 'Métal gris', body: 0x8a949c, door: 0xa9b3b8, inside: 0x6c7a83 },
  { label: 'Vestiaire', body: 0x2f6db3, door: 0x3d7cc4, inside: 0x2c4a6e },
  { label: 'Bois', body: 0x8a5d33, door: 0xa8743f, inside: 0x6e4826 },
  { label: 'Laboratoire', body: 0xd6dade, door: 0xe8eef0, inside: 0xb9bfc4 },
] as const;

export const CABINET_DOORS = ['Pleines', 'Vitrées', 'Sans portes'] as const;

/** Wall and board thickness (m), plinth height (m). */
const SKIN = 0.02;
const PLINTH = 0.08;

const pick = (value: number | undefined, count: number) => Math.min(count - 1, Math.max(0, Math.round(value ?? 0)));

/** The parameters with their defaults (the form library clamps them before). */
function read(p: Readonly<Record<string, number>>) {
  return {
    w: p.w ?? 1, h: p.h ?? 1.9, d: p.d ?? 0.45, cols: Math.max(1, Math.round(p.cols ?? 2)), rows: Math.max(1, Math.round(p.rows ?? 1)),
    doors: pick(p.doors, CABINET_DOORS.length), n: Math.max(1, Math.round(p.n ?? 4)), style: CABINET_STYLES[pick(p.style, CABINET_STYLES.length)]!,
  };
}

/** The columns' inner spans across (x0, x1, centred frame). */
export function cabinetColumns(p: Readonly<Record<string, number>>): [number, number][] {
  const { w, cols } = read(p);
  const inner = w - 2 * SKIN;
  const width = (inner - (cols - 1) * SKIN) / cols;
  return Array.from({ length: cols }, (_, i) => {
    const x0 = -w / 2 + SKIN + i * (width + SKIN);
    return [x0, x0 + width];
  });
}

/** The heights of the boards' tops inside, lowest (the floor of the cabinet) first; the last is under the roof. */
export function cabinetBoards(p: Readonly<Record<string, number>>): number[] {
  const { h, n } = read(p);
  const floor = PLINTH + SKIN;
  const roof = h - SKIN;
  return Array.from({ length: n }, (_, i) => Math.round((floor + (roof - floor) * i / n) * 1000) / 1000);
}

/** Inner height under the roof, for the clearance of the highest board. */
export const cabinetRoof = (p: Readonly<Record<string, number>>) => read(p).h - SKIN;

/** Whether the inside shows (glazed doors or none): the garnish then fills the boards. */
export const cabinetOpen = (p: Readonly<Record<string, number>>) => read(p).doors > 0;

/** Depth behind the doors (centred frame: from −d/2 to the returned front). */
export const cabinetInnerFront = (p: Readonly<Record<string, number>>) => read(p).d / 2 - 0.03;

/** The painted boxes of the cabinet (carcass, boards, doors, handles, vents). */
export function cabinetBoxes(p: Readonly<Record<string, number>>): Box[] {
  const { w, h, d, rows, doors, style } = read(p);
  const [x0, x1, z0, z1] = [-w / 2, w / 2, -d / 2, d / 2];
  const front = z1 - 0.025;
  const boxes: Box[] = [
    [x0, 0, z0, x1, PLINTH, front, 0x2c343a],
    [x0, PLINTH, z0, x1, PLINTH + SKIN, front, style.inside],
    [x0, h - SKIN, z0, x1, h, z1, style.body],
    [x0, PLINTH, z0, x0 + SKIN, h - SKIN, front, style.body],
    [x1 - SKIN, PLINTH, z0, x1, h - SKIN, front, style.body],
    [x0 + SKIN, PLINTH + SKIN, z0, x1 - SKIN, h - SKIN, z0 + SKIN, style.inside],
  ];
  const columns = cabinetColumns(p);
  columns.slice(1).forEach(([c0]) => boxes.push([c0 - SKIN, PLINTH + SKIN, z0 + SKIN, c0, h - SKIN, front, style.body]));
  for (const top of cabinetBoards(p).slice(1)) for (const [c0, c1] of columns) boxes.push([c0, top - SKIN, z0 + SKIN, c1, top, front - 0.01, style.inside]);
  if (doors === 2) return boxes;
  // Doors: `rows` per column, from the plinth to the roof, a small gap between them.
  const span = (h - SKIN - PLINTH) / rows;
  const dark = 0x2c343a;
  for (const [c0, c1] of columns) {
    for (let r = 0; r < rows; r++) {
      const [a, b, y0, y1] = [c0 + 0.004, c1 - 0.004, PLINTH + r * span + 0.004, PLINTH + (r + 1) * span - 0.004];
      if (doors === 0) {
        boxes.push([a, y0, front, b, y1, z1 - 0.005, style.door]);
        // Locker vents at the top of each door.
        if (style === CABINET_STYLES[1]) for (let k = 0; k < 3; k++) boxes.push([a + 0.25 * (b - a), y1 - 0.06 - k * 0.03, z1 - 0.005, b - 0.25 * (b - a), y1 - 0.05 - k * 0.03, z1, dark]);
      } else {
        // Glazed: the frame only, the pane left open so the objects show.
        const bar = 0.035;
        boxes.push([a, y0, front, b, y0 + bar, z1 - 0.005, style.door], [a, y1 - bar, front, b, y1, z1 - 0.005, style.door]);
        boxes.push([a, y0 + bar, front, a + bar, y1 - bar, z1 - 0.005, style.door], [b - bar, y0 + bar, front, b, y1 - bar, z1 - 0.005, style.door]);
      }
      // Handle on the side of the door away from the column's neighbour (right of the column).
      const y = (y0 + y1) / 2;
      boxes.push([b - 0.06, y - 0.06, z1 - 0.005, b - 0.04, y + 0.06, z1, dark]);
    }
  }
  return boxes;
}

/** The cabinet as one mesh, centred on the origin like every primitive (the box fits it). */
export function buildCabinet(p: Readonly<Record<string, number>>): EditableMesh {
  return boxesMesh(cabinetBoxes(p), read(p).h);
}
