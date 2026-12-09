// Familles de mécanismes chargées à la demande (lot OP-1, docs/61 ; ADR 0101 DP4, DP12).
import { readFileSync } from 'node:fs';
import { expect, test, vi } from 'vitest';
import { familiesOf, familyLoaded, loadFamilies } from '../src/runtime/families';
import { World } from '../src/runtime/world';
import { terminalsLabRoom } from '../src/content/terminals-lab';

const terminalScene = () => terminalsLabRoom();

test('une salle sans programme ne demande aucune famille ; une salle à terminaux demande la leur', () => {
  expect(familiesOf({ entities: [] })).toEqual([]);
  expect(familiesOf({ terminals: [] })).toEqual([]);
  expect(familiesOf({ terminals: [{ id: 't' }] })).toEqual(['terminals']);
  expect(familiesOf(null)).toEqual([]);
  expect(familiesOf('texte')).toEqual([]);
});

test('les tests enregistrent toutes les familles, comme le Studio : un monde à terminaux démarre', async () => {
  expect(familyLoaded('terminals')).toBe(true);
  await loadFamilies([{ terminals: [{ id: 't' }] }]);
  const world = new World(terminalScene());
  expect(world.terminals).toBeDefined();
});

test('sans sa famille, un monde à terminaux refuse de démarrer avec un message (DP12) ; chargée, il démarre', async () => {
  vi.resetModules();
  const families = await import('../src/runtime/families');
  const { World: FreshWorld } = await import('../src/runtime/world');
  const { terminalsLabRoom: freshRoom } = await import('../src/content/terminals-lab');
  const terminalScene = () => freshRoom();
  expect(families.familyLoaded('terminals')).toBe(false);
  expect(() => new FreshWorld(terminalScene())).toThrow(/Mécanisme non chargé : terminaux programmables/);
  // A room without programs needs nothing.
  expect(() => new FreshWorld(JSON.parse(readFileSync('public/game/levels/annex.json', 'utf8')))).not.toThrow();
  await families.loadFamilies([terminalScene()]);
  expect(families.familyLoaded('terminals')).toBe(true);
  expect(new FreshWorld(terminalScene()).terminals?.engines.size).toBeGreaterThan(0);
});
