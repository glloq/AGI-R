// Level 3: the four rows of racks of the hangar (greg, 2026-12-27: « la pièce centrale fait trop
// vide », « mieux incorporer le mot dans le décor »). They are the maze R-01 crosses, and each carries
// a board of location lights on its top shelf, as in a real warehouse. Seen from the middle window of
// duct C2, and from there only, the four boards stack up into one and their lights write the word.
import { VIEWPOINT } from './commun';

type Vec = [number, number, number];
export interface Piece { readonly at: Vec; readonly size: Vec }

/** A rack: its depth, and how far its board stands in front of it. */
export const DEEP = 0.6;
const EYE = VIEWPOINT.floor + 0.22, FIRST = 0.05, SLICE = 0.04;
/** West and east ends of the rows; past the east end, a fence and the lane that opens last. */
export const WEST = -9.92, EAST = 8;
/** Each row from the farthest from the duct (north) to the nearest: its south face, and its way through [from, to]. */
export const ROWS = [
  { z: -5.7, gap: [-4.6, -3.4] }, { z: -4.2, gap: [3.4, 4.6] }, { z: -2.7, gap: [-7.2, -6] }, { z: -1.2, gap: [5.4, 6.6] },
] as const;
/** Heights of the board of a row: the slice of the word it carries, from the eye. Its rack ends where it does. */
export const board = (row: number) => {
  const far = VIEWPOINT.z - ROWS[row]!.z, slope = FIRST + SLICE * row;
  return { far, top: EYE - slope * far, low: EYE - (slope + SLICE) * far, /** Lower at its back: it hides nothing of the row behind. */ rack: EYE - slope * (far + DEEP + 0.05) };
};
export const spans = (row: number) => { const [from, to] = ROWS[row]!.gap; return [[WEST, from], [to, EAST]] as const; };

/** A light of the board: `u` across and `v` down its slice, in tangents and in shares, as the eye sees them. */
function light(row: number, [u0, u1]: readonly [number, number], [v0, v1]: readonly [number, number]): Piece {
  const { far, top, low } = board(row), near = far - 0.03, y = (v: number) => EYE - (EYE - (top + (low - top) * v)) * near / far;
  return { at: [VIEWPOINT.x + (u0 + u1) / 2 * near, (y(v0) + y(v1)) / 2, VIEWPOINT.z - near], size: [(u1 - u0) * near, y(v0) - y(v1), 0.012] };
}

const STROKE = 0.03, ALL = [0.03, 0.97] as const;
/** V, U, E: four slices from top to bottom, one per row. */
export const WORD: readonly Piece[] = [0, 1, 2, 3].flatMap(row => [
  ...[0, 1].flatMap(half => {
    const slant = (row * 2 + half + 0.5) / 8 * 0.067, share = [half / 2 + 0.02, half / 2 + 0.48] as const;
    return [light(row, [-0.264 + slant, -0.264 + slant + STROKE], share), light(row, [-0.1 - slant - STROKE, -0.1 - slant], share)];
  }),
  light(row, [-0.07, -0.07 + STROKE], ALL), light(row, [0.07 - STROKE, 0.07], ALL),
  ...(row === 3 ? [light(row, [-0.04, 0.04], [0.45, 0.97])] : []),
  light(row, [0.1, 0.1 + STROKE], ALL),
  ...(row === 0 ? [light(row, [0.13, 0.264], [0.03, 0.55])] : row === 1 ? [light(row, [0.13, 0.235], [0.6, 0.97])] : row === 3 ? [light(row, [0.13, 0.264], [0.45, 0.97])] : []),
]);

/** Other lights of the boards, of the same make: they write nothing, wherever one stands. */
export const DECOYS: readonly Piece[] = ROWS.flatMap((_, row) => {
  const { far } = board(row);
  return spans(row).flatMap(([from, to], side) => Array.from({ length: 5 }, (_, k): Piece | undefined => {
    const x = from + 0.5 + (to - from - 1) * ((k * 0.37 + row * 0.23 + side * 0.41) % 1), wide = (k + row) % 3 === 0;
    // Clear of the word on both sides: nobody reads a letter more.
    return Math.abs(x) / far < 0.36 ? undefined : light(row, wide ? [x / far, x / far + 0.05] : [x / far, x / far + 0.022], k % 2 ? [0.55, 0.95] : [0.08, 0.6]);
  })).filter(piece => piece !== undefined);
});

/** The dark boards behind the lights, a row at a time. */
export const SIGNBOARDS: readonly (readonly Piece[])[] = ROWS.map(({ z }, row) => {
  const { top, low } = board(row);
  return spans(row).map(([from, to]): Piece => ({ at: [(from + to) / 2, (top + low) / 2, z - 0.01], size: [to - from, top - low, 0.02] }));
});

/** The racks under the boards: the middle of each, its width. */
export const RACKS = ROWS.flatMap(({ z }, row) => spans(row).flatMap(([from, to]) => {
  const count = Math.max(1, Math.round((to - from) / 2.6)), width = (to - from) / count;
  return Array.from({ length: count }, (_, k) => ({ row, x: from + (k + 0.5) * width, z: z - 0.02 - DEEP / 2, width, height: board(row).rack }));
}));

/** What is stored on the three shelves of each rack, in three tones: two loads a shelf, a place left empty now and then. */
export const GOODS: readonly (readonly Piece[])[] = (() => {
  const tones: Piece[][] = [[], [], []];
  RACKS.forEach(({ x, z, width, height }, rack) => {
    for (let k = 0; k < 6; k++) {
      const draw = (rack * 7 + k * 5) % 13, shelf = Math.floor(k / 2);
      if (draw === 6) continue;
      const wide = width * (0.32 + 0.1 * (draw % 3) / 2), high = height * (0.16 + 0.1 * (draw % 4) / 3), low = height * (0.07 + 0.31 * shelf);
      tones[(rack + k * 2 + (draw % 2)) % 3]!.push({ at: [x + (k % 2 ? 0.24 : -0.24) * width, low + high / 2, z], size: [wide, high, DEEP - 0.14 - 0.05 * (draw % 2)] });
    }
  });
  return tones;
})();
