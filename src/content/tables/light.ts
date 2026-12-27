/*
 * Lot TABLES-1: light on the puzzle tables, as the optics of the engine count it
 * (runtime/optics/spectrum.ts): a colour is the set of its channels, bit 1 red, 2 green, 4 blue;
 * a filter keeps the channels of its own colour, two beams that meet add theirs.
 * `tests/tables.test.ts` holds the two in step.
 */
export const COLOR_WORDS = ['éteint', 'rouge', 'vert', 'jaune', 'bleu', 'magenta', 'cyan', 'blanc'] as const;
/** The names of the room schema (`spectrum`), by channel set. */
export const COLOR_KEYS = [undefined, 'red', 'green', 'yellow', 'blue', 'magenta', 'cyan', 'white'] as const;
export const COLOR_HEX = ['#1b2126', '#ff5f52', '#5ad468', '#ffd84a', '#5590ff', '#e66bff', '#4fe0df', '#f4f7fa'] as const;
export const WHITE = 7;

/** Directions of a ray on a grid: east, south, west, north. */
export const DX = [1, 0, -1, 0] as const, DY = [0, 1, 0, -1] as const;
/** Where a mirror sends a ray: « / » (turn 0) and « \ » (turn 1). */
const SLASH = [3, 2, 1, 0] as const, BACK = [1, 0, 3, 2] as const;
export const reflect = (direction: number, turn: number) => (turn ? BACK : SLASH)[direction]!;
