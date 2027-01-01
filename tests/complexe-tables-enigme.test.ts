import { describe, expect, it } from 'vitest';
import { World } from '../src/runtime/world';
import { PUZZLE_TABLES, standAt, tableId } from './fixtures/maps/complexe-valides-accueil/62-tables-enigme';
import { useVerb } from '../src/runtime/action-spots';
import { TABLE_KINDS } from '../src/content/tables/kinds';
import { TABLE_WORDS } from '../src/content/tables/words';
import { partsOf } from '../src/apps/hosted-game';
import { insertPrefab } from '../src/content/prefabs';
import { n1Room } from '../src/content/maps/une-piece';
import { at, directAccueil, settle } from './complexe-kit';

describe('Complexe, les tables d’énigme (TABLES-1)', () => {
  it('joué : R-01 atteint chacune des onze tables ; montée, elle donne son signal', () => {
    const world = new World(directAccueil());
    expect(PUZZLE_TABLES.map(table => table.kind).sort()).toEqual([...TABLE_KINDS].sort());
    for (const place of PUZZLE_TABLES) {
      const { kind } = place;
      const id = tableId(kind), table = world.room.entities.find(entity => entity.id === id)!;
      expect(table.model, kind).toBe('logic-table');
      // Its light is not in the map (a light map), nothing else was added.
      expect(world.room.entities.some(entity => entity.id === id.replace(/table$/, 'lamp'))).toBe(false);
      expect(table.label, kind).toBe(TABLE_WORDS[kind].label);
      at(world, ...standAt(place));
      settle(world);
      expect(useVerb(world, table), kind).toBe('Monter');
      expect(world.affordance(id), kind).toMatchObject({ kind: 'answer', solved: false, table: { kind, level: 1, seed: 4127, answer: 'table' } });
      expect(world.active(id)).toBe(false);
      expect(world.submitAnswer(id, 'table')).toBe('accepted');
      settle(world);
      expect(world.active(id), kind).toBe(true);
    }
  });

  it('un jeu prêt à héberger emporte la fenêtre des jeux dès qu’un niveau a une table, et seulement alors', () => {
    const bare = n1Room();
    expect(partsOf([bare])).not.toContain('games');
    expect(partsOf([insertPrefab(bare, 'table-puzzle', [0, 0, 0])])).toContain('games');
  });
});
