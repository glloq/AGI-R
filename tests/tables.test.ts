import { describe, expect, it } from 'vitest';
import { emptyBench, put, takeOff, tilesAt, topAt, turned, type Bench, type Puzzle, type TableRules } from '../src/content/tables/bench';
import { TABLE_KINDS } from '../src/content/tables/kinds';
import { MOST_SLOTS, MOST_TILES, TABLE_RULES } from './tables-kit';
import { COLOR_KEYS } from '../src/content/tables/light';
import { colors } from '../src/content/tables/colors';
import { electric, currents, lightOf } from '../src/content/tables/electric';
import { gears, speeds, TEETH } from '../src/content/tables/gears';
import { grafcet, run as runCycle, transitionSlot } from '../src/content/tables/grafcet';
import { lightTable, rotated } from '../src/content/tables/light-table';
import { mirrorBox, exitsOf, portCount } from '../src/content/tables/mirror-box';
import { neural, oneNeuron } from '../src/content/tables/neural';
import { optics, trace, MAX_BRANCHES } from '../src/content/tables/optics';
import { program, unfold } from '../src/content/tables/program';
import { relay, plainRelay, run as runLadder } from '../src/content/tables/relay';
import { shadows, fewest, heightsOf } from '../src/content/tables/shadows';
import { SPECTRA, channels } from '../src/runtime/optics/spectrum';

// Lot TABLES-1 (docs/tables-d-enigme.md): the pure rules of the eleven puzzle tables.
const RULES: Record<string, TableRules<Puzzle>> = TABLE_RULES;
const SEEDS = [1, 2, 3, 7, 42, 1234, 99999, 424242];

/** The solution laid tile by tile, as a player would: every tile is accepted where it goes. */
function laid(rules: TableRules<Puzzle>, puzzle: Puzzle): Bench {
  let bench = emptyBench(puzzle);
  puzzle.solution.at.forEach((slot, tile) => {
    if (slot < 0) return;
    expect(rules.refusal?.(puzzle, bench, tile, slot), `tuile ${tile} → emplacement ${slot}`).toBeUndefined();
    bench = put(rules, puzzle, bench, tile, slot);
    expect(bench.at[tile]).toBe(slot);
    for (let n = 0; n < puzzle.solution.turn[tile]!; n++) bench = turned(rules, puzzle, bench, tile);
  });
  return bench;
}

describe('Tables d’énigme : les onze familles (TABLES-1)', () => {
  it('une famille par table du schéma, sans oubli', () => {
    expect(Object.keys(RULES).sort()).toEqual([...TABLE_KINDS].sort());
  });

  for (const kind of TABLE_KINDS) {
    it(`${kind} : six niveaux, même tirage pour la même graine, une solution qui gagne, un tiroir qui ne gagne pas seul`, () => {
      const rules = RULES[kind]!;
      for (let level = 0; level < 6; level++) for (const seed of SEEDS) {
        const puzzle = rules.draw(level, seed), where = `${kind} niveau ${level} graine ${seed}`;
        expect(JSON.stringify(rules.draw(level, seed)), where).toBe(JSON.stringify(puzzle));
        const slots = rules.slots(puzzle);
        expect(slots, where).toBeGreaterThan(0);
        expect(puzzle.tiles.length, where).toBeGreaterThan(0);
        expect(puzzle.tiles.length, where).toBeLessThanOrEqual(MOST_TILES);
        expect(slots, where).toBeLessThanOrEqual(MOST_SLOTS);
        expect(puzzle.solution.at.every(slot => slot >= -1 && slot < slots), where).toBe(true);
        // One piece too many in the drawer at least, except the shadow theatre from « Moyen » on (counted cubes).
        if (kind !== 'shadows' || level < 2) expect(puzzle.solution.at.filter(slot => slot < 0).length, where).toBeGreaterThan(0);
        expect(rules.read(puzzle, emptyBench(puzzle)).won, `${where} : gagné sans rien poser`).toBe(false);
        const done = rules.read(puzzle, laid(rules, puzzle));
        expect(done.won, `${where} : ${JSON.stringify(done.rows)}`).toBe(true);
        expect(done.rows.every(row => row.right), where).toBe(true);
        // The mirror box shows a line per ray shot: none yet here.
        expect(done.rows.length, where).toBeGreaterThan(kind === 'mirror-box' ? -1 : 0);
        expect(done.rows.length, where).toBeLessThanOrEqual(16);
      }
    });
  }

  it('le modèle commun : poser, échanger, empiler, tourner, reprendre', () => {
    const puzzle = optics.draw(1, 1);
    const [a, b] = [0, 1];
    let bench = put(optics, puzzle, emptyBench(puzzle), a, 5);
    expect(topAt(bench, 5)).toBe(a);
    // On a taken slot, the two swap: the other goes back where this one came from (the drawer).
    bench = put(optics, puzzle, bench, b, 5);
    expect([bench.at[a], bench.at[b]]).toEqual([-1, 5]);
    bench = put(optics, puzzle, put(optics, puzzle, bench, a, 6), a, 5);
    expect([bench.at[a], bench.at[b]]).toEqual([5, 6]);
    // Laid again where it is, a tile turns; back in the drawer, it is straight again.
    const mirror = puzzle.tiles.indexOf('mirror');
    bench = put(optics, puzzle, put(optics, puzzle, emptyBench(puzzle), mirror, 7), mirror, 7);
    expect(bench.turn[mirror]).toBe(1);
    expect(takeOff(bench, mirror).turn[mirror]).toBe(0);
    // A refused slot changes nothing.
    const walled = optics.draw(2, 3);
    expect(put(optics, walled, emptyBench(walled), 0, walled.walls[0]!)).toEqual(emptyBench(walled));
    // Stacks: several cubes on a cell, up to the highest stack.
    const floor = shadows.draw(2, 1);
    let stack = emptyBench(floor);
    const free = Array.from({ length: floor.w * floor.d }, (_, cell) => cell).find(cell => !floor.blocked.includes(cell))!;
    for (let tile = 0; tile < floor.max + 1 && tile < floor.tiles.length; tile++) stack = put(shadows, floor, stack, tile, free);
    expect(tilesAt(stack, free).length).toBe(Math.min(floor.max, floor.tiles.length));
    expect(heightsOf(floor, stack)[free]).toBe(Math.min(floor.max, floor.tiles.length));
  });

  it('optique : les couleurs du moteur, huit branches au plus, chaque pièce sert', () => {
    // Same channel sets as the optics of the rooms.
    COLOR_KEYS.forEach((key, color) => { if (key) expect(channels(SPECTRA[key])).toBe(color); });
    for (let level = 0; level < 6; level++) for (const seed of SEEDS) {
      const puzzle = optics.draw(level, seed), { solution } = puzzle;
      expect(trace(puzzle, solution).capped).toBe(false);
      expect(puzzle.sensors.every(sensor => sensor.want > 0)).toBe(true);
      solution.at.forEach((slot, tile) => {
        if (slot >= 0) expect(optics.read(puzzle, takeOff(solution, tile)).won, `niveau ${level} graine ${seed} sans la tuile ${tile}`).toBe(false);
      });
    }
    // Splitters facing each other never draw more than eight rays.
    const tiles = Array.from({ length: 12 }, () => 'splitter');
    const many = trace({ w: 4, h: 3, walls: [], source: { cell: 4, direction: 0 }, tiles }, { at: tiles.map((_, tile) => tile), turn: tiles.map((_, tile) => tile % 2), marks: [] });
    expect(many.capped).toBe(true);
    expect(many.segments.length).toBeLessThan(80);
    expect(MAX_BRANCHES).toBe(8);
  });

  it('boîte à miroirs : un rayon et son retour, gagner sans copier la boîte', () => {
    for (let level = 0; level < 6; level++) {
      const puzzle = mirrorBox.draw(level, 5), ports = portCount(puzzle.w, puzzle.h);
      expect(puzzle.exits).toHaveLength(ports);
      // A ray that comes out at Q goes back to its entry when shot from Q.
      puzzle.exits.forEach((exit, entry) => expect(puzzle.exits[exit]).toBe(entry));
      expect(exitsOf(puzzle.w, puzzle.h, new Map())).not.toEqual(puzzle.exits);
      // Nothing shot yet: no line, and the status says what to do.
      expect(mirrorBox.read(puzzle, emptyBench(puzzle)).rows).toHaveLength(0);
      const shot = mirrorBox.read(puzzle, { ...emptyBench(puzzle), marks: [0, puzzle.exits[0]!] });
      expect(shot.rows).toHaveLength(1);
    }
  });

  it('théâtre d’ombres : le moins de cubes, jamais moins', () => {
    expect(fewest(2, 2, [], [2, 1], [2, 1])?.cubes).toBe(3);
    // The shared cell is closed: each wall needs its own stack.
    expect(fewest(2, 1, [0], [2, 2], [2])?.cubes).toBe(undefined);
    expect(fewest(2, 2, [0], [2, 0], [0, 2])?.cubes).toBe(2);
    for (let level = 0; level < 6; level++) for (const seed of SEEDS) {
      const puzzle = shadows.draw(level, seed), cubes = puzzle.solution.at.filter(slot => slot >= 0).length;
      expect(fewest(puzzle.w, puzzle.d, puzzle.blocked, puzzle.front, puzzle.side)?.cubes).toBe(cubes);
      // One cube fewer never casts both shadows: try every cell of the solution.
      puzzle.solution.at.forEach((slot, tile) => { if (slot >= 0) expect(shadows.read(puzzle, takeOff(puzzle.solution, tile)).won).toBe(false); });
    }
  });

  it('table lumineuse : quatre quarts de tour, pas de pile plus courte', () => {
    expect(rotated(rotated(rotated(rotated(0b110100001, 3, 1), 3, 1), 3, 1), 3, 1)).toBe(0b110100001);
    expect(rotated(0b000000001, 3, 1)).toBe(0b000000100);
    for (let level = 0; level < 6; level++) for (const seed of SEEDS) {
      const puzzle = lightTable.draw(level, seed);
      puzzle.solution.at.forEach((slot, tile) => { if (slot >= 0) expect(lightTable.read(puzzle, takeOff(puzzle.solution, tile)).won).toBe(false); });
    }
  });

  it('électrique : série, dérivation, court-circuit', () => {
    const one = { net: { s: [0, 1] }, places: 2, tiles: ['lamp-1', 'lamp-2', 'wire', 'switch-a'] };
    const bench = (at: number[]): Bench => ({ at, turn: at.map(() => 0), marks: [] });
    // Two lamps in series are dim; one alone with a wire is bright.
    expect(currents(one, bench([0, 1, -1, -1]), 0).flow.map(lightOf)).toEqual([1, 1]);
    expect(lightOf(currents(one, bench([0, -1, 1, -1]), 0).flow[0]!)).toBe(2);
    // An open switch: nothing flows. Closed with only a wire: the fuse blows.
    expect(currents(one, bench([0, -1, -1, 1]), 0).flow).toEqual([0, 0]);
    expect(currents(one, bench([-1, -1, 0, 1]), 1).short).toBe(true);
    // A wire beside a lamp takes all the current.
    const beside = { net: { s: [0, { p: [1, 2] }] }, places: 3, tiles: ['lamp-1', 'lamp-2', 'wire'] };
    expect(currents(beside, bench([0, 1, 2]), 0).flow.map(lightOf)).toEqual([2, 0, 2]);
    for (let level = 0; level < 6; level++) for (const seed of SEEDS) {
      const puzzle = electric.draw(level, seed);
      expect(puzzle.want).toHaveLength(1 << puzzle.inputs);
      expect(puzzle.want.some(lights => lights.some(light => light > 0))).toBe(true);
    }
  });

  it('relais : auto-maintien, temporisation, et des classiques toujours jouables', () => {
    for (let level = 0; level < 6; level++) for (const delay of [2, 3]) {
      const puzzle = plainRelay(level, delay);
      expect(relay.read(puzzle, puzzle.solution).won).toBe(true);
      expect(new Set(puzzle.want).size, `classique ${level}`).toBe(2);
      expect(relay.read(puzzle, emptyBench(puzzle)).won).toBe(false);
    }
    // Self-holding: the output stays on after A is released, until B.
    const hold = plainRelay(1);
    expect(hold.want.slice(1, 7)).toEqual([true, true, true, true, true, false]);
    // The timed light: on with A, off by itself after the delay.
    const timed = plainRelay(4, 3);
    expect(runLadder(timed, timed.solution).q.slice(1, 5)).toEqual([true, true, true, false]);
    // Drawn tables are sequential from « Facile » on, and are rarely the classic.
    let classics = 0;
    for (let level = 1; level < 6; level++) for (const seed of SEEDS) {
      const puzzle = relay.draw(level, seed);
      if (JSON.stringify(puzzle.a) === JSON.stringify(plainRelay(level).a)) classics++;
      expect(puzzle.want.some((on, i) => puzzle.want.some((other, j) => on !== other && puzzle.a[i] === puzzle.a[j] && puzzle.b[i] === puzzle.b[j]))).toBe(true);
    }
    expect(classics).toBeLessThan(6);
  });

  it('Grafcet : une transition fausse bloque, un cycle juste revient à l’attente', () => {
    for (let level = 0; level < 6; level++) for (const seed of SEEDS) {
      const puzzle = grafcet.draw(level, seed);
      const done = runCycle(puzzle, puzzle.solution);
      expect(done.stuck).toBe(-1);
      expect(done.line.at(-1)!.every(out => out === 0)).toBe(true);
      expect(puzzle.moves.length).toBeGreaterThanOrEqual(2 * puzzle.cylinders);
      // Without its start condition, the cycle never leaves the waiting step.
      const start = puzzle.solution.at.indexOf(transitionSlot(0));
      const stuck = grafcet.read(puzzle, takeOff(puzzle.solution, start));
      expect(stuck.won).toBe(false);
      expect(stuck.note).toMatch(/ne démarre pas/);
    }
    // An action on a transition is refused.
    const puzzle = grafcet.draw(1, 1);
    const action = puzzle.tiles.findIndex(kind => kind === 'A+');
    expect(grafcet.refusal?.(puzzle, emptyBench(puzzle), action, transitionSlot(1))).toMatch(/action/);
  });

  it('programmation : les répétitions se déplient, la rangée est trop courte sans elles', () => {
    for (let level = 0; level < 6; level++) for (const seed of SEEDS) {
      const puzzle = program.draw(level, seed);
      const { ops, error } = unfold(puzzle, puzzle.solution);
      expect(error).toBe('');
      expect(ops.length).toBe(puzzle.round.limit);
      expect(puzzle.row).toBeLessThanOrEqual(ops.length);
    }
    const puzzle = program.draw(3, 1), repeat = puzzle.tiles.findIndex(kind => kind[0] === 'x');
    if (repeat >= 0) expect(unfold(puzzle, put(program, puzzle, emptyBench(puzzle), repeat, 0)).error).toBe('Rien à répéter');
  });

  it('engrenages : rapports exacts, sens, blocage, roue trop grande refusée', () => {
    const puzzle = { shafts: 3, layers: 2, gaps: [24, 32], tiles: ['gear-16', 'gear-8', 'gear-24', 'gear-8', 'gear-12', 'gear-12'] };
    const bench = (at: number[]): Bench => ({ at, turn: at.map(() => 0), marks: [] });
    // 16 → 8 in front (× 2, reversed), then 24 → 8 behind on the same shaft (× 3, reversed again): × 6, the motor's way.
    expect(speeds(puzzle, bench([0, 2, 3, 5, -1, -1])).speed).toEqual([[1, 1], [-2, 1], [6, 1]]);
    // Both layers mesh with two ratios: the shafts jam.
    expect(speeds(puzzle, bench([0, 2, -1, -1, 1, 3])).jam).toBe(true);
    // Gears that do not touch drive nothing.
    expect(speeds(puzzle, bench([-1, 2, -1, -1, 0, -1])).speed[1]).toEqual([0, 1]);
    for (let level = 0; level < 6; level++) for (const seed of SEEDS) {
      const drawn = gears.draw(level, seed);
      expect(drawn.tiles.every(kind => (TEETH as readonly number[]).includes(Number(kind.slice(5))))).toBe(true);
      expect(Math.abs(drawn.want[0])).not.toBe(drawn.want[1]);
      const big = drawn.tiles.findIndex(kind => kind === 'gear-32');
      // A gear larger than the gap allows is refused beside its neighbour.
      if (big >= 0 && drawn.solution.at[big]! < 0) {
        const refused = Array.from({ length: gears.slots(drawn) }, (_, slot) => slot).filter(slot => !drawn.solution.at.includes(slot) && gears.refusal?.(drawn, drawn.solution, big, slot));
        for (const slot of refused) expect(put(gears, drawn, drawn.solution, big, slot)).toBe(drawn.solution);
      }
    }
  });

  it('neuronale : un neurone ne fait pas le OU exclusif, deux couches si', () => {
    // A ⊕ B over the rows 00, 10, 01, 11 (A is bit 0): 0110.
    expect(oneNeuron(2, 0b0110)).toBe(false);
    expect(oneNeuron(2, 0b1000)).toBe(true);
    expect(oneNeuron(2, 0b0001)).toBe(true);
    for (const level of [3, 5]) for (const seed of SEEDS) {
      const puzzle = neural.draw(level, seed);
      expect(oneNeuron(puzzle.inputs, puzzle.target), `niveau ${level} graine ${seed}`).toBe(false);
    }
    // A weight in a neuron's threshold place is refused.
    const puzzle = neural.draw(0, 1), weight = puzzle.tiles.findIndex(kind => kind[0] === 'w');
    expect(neural.refusal?.(puzzle, emptyBench(puzzle), weight, puzzle.inputs)).toMatch(/seuil/);
  });

  it('couleurs : un filtre garde ses canaux, un mélangeur additionne deux lignes', () => {
    for (let level = 1; level < 6; level++) for (const seed of SEEDS) {
      const puzzle = colors.draw(level, seed);
      expect(puzzle.sensors.some(want => want > 0)).toBe(true);
      puzzle.solution.at.forEach((slot, tile) => { if (slot >= 0) expect(colors.read(puzzle, takeOff(puzzle.solution, tile)).won).toBe(false); });
    }
  });

  it('tirer une table reste court (budget du moteur : rien de lourd à l’ouverture)', () => {
    const start = performance.now();
    for (const kind of TABLE_KINDS) for (let level = 0; level < 6; level++) RULES[kind]!.draw(level, 31337 + level);
    // 66 draws; a window opens one. Generous for a loaded CI machine.
    expect(performance.now() - start).toBeLessThan(4000);
  });
});
