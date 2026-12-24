// Familles de mécanismes chargées à la demande (lot OP-1, docs/61 ; ADR 0101 DP4, DP12).
import { expect, test, vi } from 'vitest';
import { families, familiesOf, familyLoaded } from '../src/runtime/families';
import { World } from '../src/runtime/world';
import { createClosedRoom } from '../src/content/room-builder';
import { fromTemplate } from '../src/content/terminal-templates';

/** A level where R-01 has neither camera nor projector (else it waits for the photo family). */
const quiet = (level: object) => ({ settings: { capabilities: { camera: 'off', projector: 'off' } }, ...level });

/** A closed room with one terminal and its program: built here, it depends on no example scene. */
function terminalRoom(templates: typeof fromTemplate = fromTemplate, closed: typeof createClosedRoom = createClosedRoom) {
  const shell = closed('familles', 'Familles', { width: 4, depth: 4, height: 2.6 });
  const terminal = { id: 'term', label: 'Terminal', position: [0, 0.6, -1.5], size: [0.6, 1.2, 0.4], color: '#3a4a5a', solid: true,
    mechanism: { type: 'terminal', prompt: 'Code ?', answers: ['1234'] } };
  return { ...shell, entities: [...shell.entities, terminal], terminals: [templates('password', 'programme', 'term')] };
}
const terminalScene = () => terminalRoom();

test('une salle sans programme ne demande aucune famille ; une salle à terminaux demande la leur', () => {
  expect(familiesOf(quiet({ entities: [] }))).toEqual([]);
  expect(familiesOf(quiet({ terminals: [] }))).toEqual([]);
  expect(familiesOf(quiet({ terminals: [{ id: 't' }] }))).toEqual(['terminals']);
});

test('animations et réactions (lot OP-6) : leur moteur n’est demandé que par une salle qui en a', () => {
  expect(familiesOf(quiet({ animations: { clips: [], cameras: [] }, reactions: [] }))).toEqual([]);
  expect(familiesOf(quiet({ animations: { clips: [{ id: 'c' }], cameras: [] } }))).toEqual(['animation']);
  expect(familiesOf(quiet({ animations: { clips: [], cameras: [{ id: 'cam' }] } }))).toEqual(['animation']);
  // The moves of R-01 played by reactions are clips of the same engine.
  expect(familiesOf(quiet({ reactions: [{ id: 'r' }] }))).toEqual(['animation', 'reactions']);
  expect(familiesOf(quiet({ animations: 'non', reactions: 'non' }))).toEqual([]);
});

test('les tests enregistrent toutes les familles, comme le Studio : un monde à terminaux démarre', async () => {
  expect(familyLoaded('terminals')).toBe(true);
  await families.load([{ terminals: [{ id: 't' }] }]);
  const world = new World(terminalScene());
  expect(world.terminals).toBeDefined();
});

test('sans sa famille, un monde à terminaux refuse de démarrer avec un message (DP12) ; chargée, il démarre', async () => {
  vi.resetModules();
  const { families, familyLoaded: freshLoaded } = await import('../src/runtime/families');
  const { World: FreshWorld } = await import('../src/runtime/world');
  const { fromTemplate: freshTemplate } = await import('../src/content/terminal-templates');
  const { createClosedRoom: freshClosed } = await import('../src/content/room-builder');
  const terminalScene = () => quiet(terminalRoom(freshTemplate, freshClosed));
  expect(freshLoaded('terminals')).toBe(false);
  expect(() => new FreshWorld(terminalScene())).toThrow(/Mécanisme non chargé : terminaux programmables/);
  // A room without programs needs nothing.
  expect(() => new FreshWorld({ ...terminalScene(), terminals: [] })).not.toThrow();
  await families.load([terminalScene()]);
  expect(freshLoaded('terminals')).toBe(true);
  expect(new FreshWorld(terminalScene()).terminals?.engines.size).toBeGreaterThan(0);
});
