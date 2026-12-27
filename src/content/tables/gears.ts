import { random } from '../grid-games';
import { drawerOf, kept, pick, type Bench, type Puzzle, type Reading, type TableRules } from './bench';

/*
 * Lot TABLES-1: the gear table. Shafts in a row, the first one turned by a motor; gears of the
 * drawer go on the shafts, in front or behind. Two gears mesh when their teeth just fill the gap
 * between their shafts; two gears of one shaft turn together. The last shaft must turn at the speed
 * and in the direction asked. The gears are those of the kit's generator (geometry/primitives.ts,
 * `gearOutline`): the same teeth counts, the same outline.
 */
export interface GearsPuzzle extends Puzzle {
  readonly shafts: number;
  /** 1: every gear in front; 2: in front or behind. */
  readonly layers: number;
  /** Between a shaft and the next: the teeth two meshing gears have together. */
  readonly gaps: readonly number[];
  /** Turns of the last shaft for one of the motor: a fraction, positive in the motor's direction. */
  readonly want: Speed;
}
export type Speed = readonly [number, number];
/** Teeth counts the generator draws well at this size (4 to 32). */
export const TEETH = [8, 12, 16, 20, 24, 32] as const;
export const gearSlot = (puzzle: Pick<GearsPuzzle, 'layers'>, shaft: number, layer: number) => shaft * puzzle.layers + layer;
/** The teeth of the gear on a slot, 0 for none. */
export const teethAt = (puzzle: Pick<GearsPuzzle, 'tiles'>, bench: Bench, slot: number) => Number(puzzle.tiles[bench.at.indexOf(slot)]?.slice(5) ?? 0);

const gcd = (a: number, b: number): number => b ? gcd(b, a % b) : Math.abs(a);
const fraction = (n: number, d: number): Speed => { const k = gcd(n, d) || 1; return [n / k, d / k]; };

/** How each shaft turns (0 when nothing drives it); `jam`: two pairs of gears ask a shaft for two speeds. */
export function speeds(puzzle: Pick<GearsPuzzle, 'shafts' | 'layers' | 'gaps' | 'tiles'>, bench: Bench): { speed: Speed[]; jam: boolean } {
  const speed: Speed[] = [[1, 1]];
  for (let shaft = 0; shaft + 1 < puzzle.shafts; shaft++) {
    const [n, d] = speed[shaft]!;
    const driven: Speed[] = [];
    for (let layer = 0; layer < puzzle.layers; layer++) {
      const a = teethAt(puzzle, bench, gearSlot(puzzle, shaft, layer)), b = teethAt(puzzle, bench, gearSlot(puzzle, shaft + 1, layer));
      if (a && b && a + b === puzzle.gaps[shaft]) driven.push(fraction(-n * a, d * b));
    }
    if (driven.some(([m, e]) => m !== driven[0]![0] || e !== driven[0]![1])) return { speed: Array.from({ length: puzzle.shafts }, () => [0, 1] as const), jam: true };
    speed.push(n && driven[0] ? driven[0] : [0, 1]);
  }
  return { speed, jam: false };
}
/** A speed in words: « × 3 », « ÷ 2 », « × 3/2 ». */
export const speedWords = ([n, d]: Speed) => !n ? 'à l’arrêt' : d === 1 ? `× ${Math.abs(n)}` : Math.abs(n) === 1 ? `÷ ${d}` : `× ${Math.abs(n)}/${d}`;
export const wayWords = ([n]: Speed) => !n ? '–' : n > 0 ? '↻ comme le moteur' : '↺ à l’inverse';

function read(puzzle: GearsPuzzle, bench: Bench): Reading {
  const { speed, jam } = speeds(puzzle, bench);
  const got = speed.at(-1)!, { want } = puzzle;
  const rows = [
    { label: 'Vitesse', want: speedWords(want), got: speedWords(got), right: Math.abs(got[0]) === Math.abs(want[0]) && got[1] === want[1] },
    { label: 'Sens', want: wayWords(want), got: wayWords(got), right: Math.sign(got[0]) === Math.sign(want[0]) },
  ];
  return { rows, won: rows.every(row => row.right), ...(jam ? { note: 'Bloqué : deux paires de roues demandent deux vitesses au même axe.' } : {}) };
}

/** A gear clears the next shaft itself when its radius (half its teeth) stays this far from it. */
const clears = (teeth: number, gap: number) => teeth <= 2 * gap - 6;

function refusal(puzzle: GearsPuzzle, bench: Bench, tile: number, slot: number) {
  const shaft = Math.floor(slot / puzzle.layers), layer = slot % puzzle.layers, teeth = Number(puzzle.tiles[tile]!.slice(5));
  for (const [other, gap] of [[shaft - 1, puzzle.gaps[shaft - 1]], [shaft + 1, puzzle.gaps[shaft]]] as const) {
    if (gap === undefined) continue;
    if (!clears(teeth, gap)) return 'Trop grande ici : elle bute sur l’axe voisin.';
    const beside = teethAt(puzzle, bench, gearSlot(puzzle, other, layer));
    if (beside && teeth + beside > gap) return 'Trop grande ici : elle mord sur la roue voisine.';
  }
  return undefined;
}

/** Shafts, layers, gears too many. */
const LEVELS = [{ shafts: 2, layers: 1, extra: 1 }, { shafts: 3, layers: 1, extra: 1 }, { shafts: 3, layers: 2, extra: 1 }, { shafts: 4, layers: 2, extra: 1 }, { shafts: 4, layers: 2, extra: 2 }, { shafts: 5, layers: 2, extra: 2 }] as const;

function draw(level: number, seed: number): GearsPuzzle {
  const { shafts, layers, extra } = LEVELS[level]!;
  const next = random(seed * 16 + level + 1);
  for (let attempt = 0; ; attempt++) {
    // The layer each pair of shafts meshes on; with two layers, one shaft at least carries two gears.
    const layerOf = Array.from({ length: shafts - 1 }, () => Math.floor(next() * layers));
    if (layers > 1 && new Set(layerOf).size < 2) continue;
    const teeth = Array.from({ length: shafts }, () => Array<number>(layers).fill(0));
    const gaps = layerOf.map((layer, shaft) => {
      teeth[shaft]![layer] ||= pick(TEETH, next);
      teeth[shaft + 1]![layer] = pick(TEETH, next);
      return teeth[shaft]![layer]! + teeth[shaft + 1]![layer]!;
    });
    // On the other layer, the gears of two neighbouring shafts must not touch.
    if (layerOf.some((layer, shaft) => layers > 1 && teeth[shaft]![1 - layer]! && teeth[shaft + 1]![1 - layer]! && teeth[shaft]![1 - layer]! + teeth[shaft + 1]![1 - layer]! >= gaps[shaft]!)) continue;
    // And no gear reaches the shaft beside it.
    if (teeth.some((row, shaft) => row.some(count => count && [gaps[shaft - 1], gaps[shaft]].some(gap => gap !== undefined && !clears(count, gap))))) continue;
    const pieces = teeth.flatMap((row, shaft) => row.flatMap((count, layer) => count ? [{ kind: `gear-${count}`, at: gearSlot({ layers }, shaft, layer) }] : []));
    const drawn = drawerOf([...pieces, ...Array.from({ length: extra }, () => ({ kind: `gear-${pick(TEETH, next)}` }))]);
    const base = { shafts, layers, gaps, ...drawn };
    const want = speeds(base, drawn.solution).speed.at(-1)!;
    // Never the motor's own speed, and a fraction one can read.
    if (attempt < 200 && (Math.abs(want[0]) === want[1] || Math.abs(want[0]) > 9 || want[1] > 9)) continue;
    return { ...base, want };
  }
}

export const gears: TableRules<GearsPuzzle> = { draw: kept(draw), slots: puzzle => puzzle.shafts * puzzle.layers, refusal, read };
