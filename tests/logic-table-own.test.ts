import { describe, expect, it } from 'vitest';
import { drawerFor, solve, verdictOf, withSolution } from '../src/content/logic-solver';
import { GATES, logicTable, resized, resultOf, solutionWiring, solved, tableOf, type Gate } from '../src/content/logic-table';
import { levelReview } from '../src/content/level-review';
import { puzzleWords } from '../src/content/puzzles';
import type { Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { slimeRoom } from './essai-slime';

const parse = (input: unknown) => roomSchema.parse(input) as Room;
const own = (result: string, ...drawer: Gate[]) => tableOf({ level: 1, seed: 1, own: { result, drawer } });

describe('Table à composants écrite par l’auteur (CIRCUIT-2, docs/164)', () => {
  it('lit la colonne « voulu » de haut en bas, A en premier', () => {
    const table = own('0010', 'and', 'not');
    expect(table).toMatchObject({ inputs: 2, sockets: 2 });
    // The only row asked: A at 1, B at 0.
    expect(table.target).toBe(1 << 1);
    expect(resultOf(table)).toBe('0010');
    const done = withSolution(table)!;
    expect(done.solution).toHaveLength(2);
    expect(solved(done, solutionWiring(done))).toBe(true);
  });

  it('retrouve une solution aussi courte que celle de chaque tirage', () => {
    for (let level = 0; level < 5; level++) for (let seed = 0; seed < 25; seed++) {
      const draw = logicTable(level, seed);
      const table = withSolution(own(resultOf(draw), ...draw.drawer))!;
      expect(table.solution.length, `${level}/${seed}`).toBe(draw.solution.length);
      expect(solved(table, solutionWiring(table))).toBe(true);
    }
  });

  it('tout résultat à deux ou trois entrées a un tiroir qui le donne', () => {
    for (const inputs of [2, 3]) for (let target = 0; target < 2 ** (1 << inputs); target++) {
      const result = target.toString(2).padStart(1 << inputs, '0');
      const drawer = drawerFor(own(result, 'and'))!;
      expect(drawer, result).toBeDefined();
      if (!drawer.length) continue;
      const table = withSolution(own(result, ...drawer))!;
      expect(solved(table, solutionWiring(table)), result).toBe(true);
    }
  });

  it('dit l’impossible, le trop simple, et ce qu’il n’a pas pu finir', () => {
    expect(verdictOf(own('0001', 'not', 'not'))).toEqual({ sure: true });
    const wire = withSolution(own('0011', 'and'))!;
    expect(wire.solution).toEqual([]);
    expect(solved(wire, solutionWiring(wire))).toBe(true);
    expect(solve(4, GATES.flatMap(gate => [gate, gate]), 0b0110100110010111, 6, 1000)).toEqual({ sure: false });
  });

  it('ajouter une entrée ne change pas le résultat, l’enlever le rend', () => {
    expect(resized('0110', 3)).toBe('00111100');
    expect(resized('0110', 4)).toHaveLength(16);
    expect(resized(resized('0110', 4), 2)).toBe('0110');
  });

  it('le niveau l’accepte, refuse une colonne incomplète, et « À vérifier » signale l’impossible', () => {
    const room = (result: string, drawer: string[]) => ({ ...slimeRoom(), entities: [...slimeRoom().entities, { id: 'table', label: 'Table', position: [0, 0.25, 0], size: [0.8, 0.5, 0.56], color: '#4a6472', solid: true,
      mechanism: { type: 'terminal', prompt: 'Câbler', answers: ['circuit'], circuit: { level: 1, seed: 1, own: { result, drawer } } } }] });
    const alert = (built: Room) => levelReview(built).filter(item => item.text.includes('n’a pas de solution')).map(item => item.entity);
    const good = parse(room('0001', ['and']));
    expect(alert(good)).toEqual([]);
    expect(puzzleWords(good.entities.at(-1)!)).toBe('Circuit à câbler, 2 entrées');
    expect(alert(parse(room('0001', ['not'])))).toEqual(['table']);
    expect(() => parse(room('00010', ['and']))).toThrow();
    expect(() => parse(room('0001', []))).toThrow();
  });
});
