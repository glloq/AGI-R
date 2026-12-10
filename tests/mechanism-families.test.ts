// Familles de mécanismes chargées à la demande (lot OP-1, docs/61 ; ADR 0101 DP4, DP12).
import { expect, test, vi } from 'vitest';
import { familiesOf, familyLoaded, loadFamilies } from '../src/runtime/families';
import { World } from '../src/runtime/world';
import { createClosedRoom } from '../src/content/room-builder';
import { fromTemplate } from '../src/content/terminal-templates';

/** A closed room with one terminal and its program: built here, it depends on no example scene. */
function terminalRoom(templates: typeof fromTemplate = fromTemplate, closed: typeof createClosedRoom = createClosedRoom) {
  const shell = closed('familles', 'Familles', { width: 4, depth: 4, height: 2.6 });
  const terminal = { id: 'term', label: 'Terminal', position: [0, 0.6, -1.5], size: [0.6, 1.2, 0.4], color: '#3a4a5a', solid: true,
    mechanism: { type: 'terminal', prompt: 'Code ?', answers: ['1234'] } };
  return { ...shell, entities: [...shell.entities, terminal], terminals: [templates('password', 'programme', 'term')] };
}
const terminalScene = () => terminalRoom();

test('une salle sans programme ne demande aucune famille ; une salle à terminaux demande la leur', () => {
  expect(familiesOf({ entities: [] })).toEqual([]);
  expect(familiesOf({ terminals: [] })).toEqual([]);
  expect(familiesOf({ terminals: [{ id: 't' }] })).toEqual(['terminals']);
  expect(familiesOf(null)).toEqual([]);
  expect(familiesOf('texte')).toEqual([]);
});

test('animations et réactions (lot OP-6) : leur moteur n’est demandé que par une salle qui en a', () => {
  expect(familiesOf({ animations: { clips: [], cameras: [] }, reactions: [] })).toEqual([]);
  expect(familiesOf({ animations: { clips: [{ id: 'c' }], cameras: [] } })).toEqual(['animation']);
  expect(familiesOf({ animations: { clips: [], cameras: [{ id: 'cam' }] } })).toEqual(['animation']);
  // The moves of R-01 played by reactions are clips of the same engine.
  expect(familiesOf({ reactions: [{ id: 'r' }] })).toEqual(['animation']);
  expect(familiesOf({ animations: 'non', reactions: 'non' })).toEqual([]);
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
  const { fromTemplate: freshTemplate } = await import('../src/content/terminal-templates');
  const { createClosedRoom: freshClosed } = await import('../src/content/room-builder');
  const terminalScene = () => terminalRoom(freshTemplate, freshClosed);
  expect(families.familyLoaded('terminals')).toBe(false);
  expect(() => new FreshWorld(terminalScene())).toThrow(/Mécanisme non chargé : terminaux programmables/);
  // A room without programs needs nothing.
  expect(() => new FreshWorld({ ...terminalScene(), terminals: [] })).not.toThrow();
  await families.loadFamilies([terminalScene()]);
  expect(families.familyLoaded('terminals')).toBe(true);
  expect(new FreshWorld(terminalScene()).terminals?.engines.size).toBeGreaterThan(0);
});
