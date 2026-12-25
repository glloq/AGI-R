// Objectives of a level in its data (docs/engine/19): followed by the world from signal changes,
// kept in the snapshot, shown by the Lab in words; they never change what the simulation does.
import { expect, it } from 'vitest';
import fixture from '../src/content/reference.json';
import { objectiveLines, objectiveSummary } from '../src/apps/why';
import { roomSchema } from '../src/content/room-migrations';
import { roomFingerprint } from '../src/runtime/replay';
import { World } from '../src/runtime/world';
import { use } from './hands-kit';

const steps = [
  { id: 'open', label: 'Ouvrir la porte', signal: 'gate', expected: true },
  { id: 'lit', signal: 'indicator', expected: true },
  { id: 'closed', signal: 'gate', expected: false },
];
const room = (order: 'sequence' | 'any' = 'sequence') => roomSchema.parse({ ...fixture, objectives: { order, steps, note: 'Franchir la porte.' } });

/** The robot in reach of the switch of the reference room. */
function atSwitch(world: World) {
  const control = world.room.entities.find(entity => entity.id === 'control')!;
  world.player[0] = control.position[0];
  world.player[2] = control.position[2] + 0.6;
  return world;
}

it('le monde prouve les étapes dans l’ordre, à partir des changements de signaux', () => {
  const world = atSwitch(new World(room()));
  // The door is closed from the start: « closed » only counts after the two steps before it.
  expect(world.objectiveProgress).toEqual({ proven: [], complete: false });
  expect(use(world, 'control')).toBe(true);
  expect(world.objectiveProgress).toEqual({ proven: [0, 1], complete: false });
  const revision = world.revision;
  expect(use(world, 'control')).toBe(true);
  expect(world.objectiveProgress).toEqual({ proven: [0, 1, 2], complete: true });
  expect(world.revision).toBeGreaterThan(revision);
  // Proven stays proven when the signals move again.
  use(world, 'control');
  expect(world.objectiveProgress?.complete).toBe(true);
});

it('dans n’importe quel ordre, une étape déjà vraie au départ est obtenue d’emblée', () => {
  const world = atSwitch(new World(room('any')));
  expect(world.objectiveProgress?.proven).toEqual([2]);
  use(world, 'control');
  expect(world.objectiveProgress).toEqual({ proven: [2, 0, 1], complete: true });
});

it('l’instantané garde les étapes obtenues et refuse un état impossible', () => {
  const world = atSwitch(new World(room()));
  use(world, 'control');
  const saved = world.snapshot();
  expect(saved.objectives).toEqual([0, 1]);
  const restored = World.restore(room(), JSON.parse(JSON.stringify(saved)))!;
  expect(restored.objectiveProgress).toEqual({ proven: [0, 1], complete: false });
  expect(roomFingerprint(restored.snapshot())).toBe(roomFingerprint(saved));
  use(atSwitch(restored), 'control');
  expect(restored.objectiveProgress?.complete).toBe(true);
  // Out of order, unknown step, or objectives for a room that has none: refused whole.
  expect(World.restore(room(), { ...saved, objectives: [1] })).toBeUndefined();
  expect(World.restore(room(), { ...saved, objectives: [0, 1, 2, 3] })).toBeUndefined();
  expect(World.restore(roomSchema.parse(fixture), saved)).toBeUndefined();
  // A snapshot made before the room had objectives: they start from the signals as restored.
  const older: Partial<typeof saved> = { ...saved };
  delete older.objectives;
  expect(World.restore(room(), older)?.objectiveProgress).toEqual({ proven: [0, 1], complete: false });
});

it('les objectifs ne changent rien à la simulation : mêmes états avec et sans', () => {
  const plain = atSwitch(new World(roomSchema.parse(fixture)));
  const watched = atSwitch(new World(room()));
  for (const world of [plain, watched]) {
    use(world, 'control');
    for (let tick = 0; tick < 30; tick++) world.step(0, 0, 1 / 30);
  }
  const state: Partial<ReturnType<World['snapshot']>> = watched.snapshot();
  delete state.objectives;
  // The statistics count the steps reached (Z-12): the only trace of the objectives.
  if (state.stats) delete state.stats.values.objectives;
  expect(state).toEqual(plain.snapshot());
  expect(plain.objectiveProgress).toBeUndefined();
});

it('le Lab dit en clair ce qui est obtenu, ce qui est attendu et ce qui vient ensuite', () => {
  const level = room();
  expect(objectiveLines(level, [0]).map(line => [line.state, line.text])).toEqual([
    ['done', 'Ouvrir la porte (« Porte de test » : actif)'],
    ['next', '« Voyant » : actif'],
    ['waiting', '« Porte de test » : inactif'],
  ]);
  expect(objectiveSummary(level, [0])).toBe('Objectifs du niveau : 1 sur 3 (dans l’ordre).');
  expect(objectiveSummary(level, [0, 1, 2])).toBe('Objectifs du niveau : 3 sur 3, tous obtenus.');
  expect(objectiveLines(room('any'), [2]).map(line => line.state)).toEqual(['next', 'next', 'done']);
  expect(objectiveSummary(room('any'), [2])).toBe('Objectifs du niveau : 1 sur 3 (dans n’importe quel ordre).');
  expect(objectiveLines(roomSchema.parse(fixture), [])).toEqual([]);
});
