import { describe, expect, it } from 'vitest';
import { GATES, TABLE_LEVELS, connect, emptyWiring, lampPin, logicTable, place, reaches, refusal, remove, rightRows, rowsOf, solutionWiring, solutionWords, solved, valueOf, type LogicTable } from '../src/content/logic-table';

const stock = (table: LogicTable) => Object.fromEntries(GATES.map(gate => [gate, table.drawer.filter(kind => kind === gate).length])) as Record<typeof GATES[number], number>;

describe('Table à composants (LOGIQUE-1, docs/164)', () => {
  it.each(Array.from({ length: TABLE_LEVELS }, (_, level) => level))('niveau %i : chaque tirage a une solution et pas de plus courte', level => {
    const results = new Set<number>();
    for (let seed = 0; seed < (level === TABLE_LEVELS - 1 ? 40 : 200); seed++) {
      const table = logicTable(level, seed);
      expect(table).toEqual(logicTable(level, seed));
      expect(table.solution.length).toBeLessThanOrEqual(table.sockets);
      expect(table.drawer.length).toBeLessThanOrEqual(7);
      expect(solved(table, emptyWiring(table))).toBe(false);
      expect(solved(table, solutionWiring(table)), `tirage ${seed}`).toBe(true);
      const rows = 1 << table.inputs, full = 2 ** rows - 1;
      const inputs = Array.from({ length: table.inputs }, (_, i) => rowsOf(table).reduce((bits, row) => bits | (row >> i & 1) << row, 0));
      expect(reaches(inputs, stock(table), table.target, table.solution.length - 1, full)).toBe(false);
      results.add(table.target);
    }
    // The draws differ: there are only three results to ask with one gate.
    expect(results.size).toBeGreaterThanOrEqual(level === 0 ? 3 : level === 1 ? 5 : 20);
  });

  const table: LogicTable = { inputs: 2, sockets: 3, drawer: ['and', 'or', 'not'], target: 0b0111, solution: [{ gate: 'and', from: [0, 1] }, { gate: 'not', from: [2] }] };

  it('un circuit incomplet ne donne rien ; complet, il donne le résultat', () => {
    let wiring = place(table, emptyWiring(table), 0, 0);
    wiring = connect(table, wiring, 0, 0);
    wiring = connect(table, wiring, 2, lampPin(table));
    expect(valueOf(table, wiring, 2, 0)).toBeUndefined();
    expect(rightRows(table, wiring)).toBe(0);
    wiring = connect(table, wiring, 1, 1);
    expect([0, 1, 2, 3].map(row => valueOf(table, wiring, 2, row))).toEqual([0, 0, 0, 1]);
    expect(solved(table, wiring)).toBe(false);
    wiring = place(table, wiring, 2, 1);
    wiring = connect(table, wiring, 2, 2);
    wiring = connect(table, wiring, 3, lampPin(table));
    expect(solved(table, wiring)).toBe(true);
    expect(solutionWords(table)).toEqual(['1 : A ET B', '2 : NON (1)']);
  });

  it('déplacer un composant garde ses fils, le retirer les enlève, un remplaçant les reprend', () => {
    const wiring = solutionWiring(table);
    const moved = place(table, wiring, 0, 2);
    expect(moved.chips).toEqual([-1, 2, 0]);
    expect(solved(table, moved)).toBe(true);
    const swapped = place(table, wiring, 0, 1);
    expect(swapped.chips).toEqual([2, 0, -1]);
    expect(solved(table, swapped)).toBe(true);
    const removed = remove(table, wiring, 0);
    expect(removed.wires[0]).toBe(-1);
    expect(removed.wires[2]).toBe(-1);
    // OU in the place of ET: same wires, another result.
    const replaced = place(table, wiring, 1, 0);
    expect(replaced.wires).toEqual(wiring.wires);
    expect(rightRows(table, replaced)).toBe(2);
    // NON in the place of ET has one input: the second wire falls.
    expect(place(table, remove(table, wiring, 1), 2, 0).wires.slice(0, 2)).toEqual([0, -1]);
  });

  it('refuse une boucle et une broche sans composant', () => {
    const wiring = solutionWiring(table);
    expect(refusal(table, wiring, 3, 0)).toContain('boucle');
    expect(connect(table, wiring, 3, 0)).toBe(wiring);
    expect(refusal(table, wiring, 2, 0)).toContain('boucle');
    expect(refusal(table, wiring, 0, 4)).toContain('composant');
    expect(refusal(table, wiring, 0, 3)).toContain('composant');
  });
});
