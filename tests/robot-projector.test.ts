import { expect, it } from 'vitest';
import { insertPrefab } from '../src/content/prefabs';
import { createClosedRoom } from '../src/content/room-builder';
import { replay, simulateTick } from '../src/runtime/replay';
import { PROJECTOR_THROW } from '../src/runtime/photo-sight';
import { World } from '../src/runtime/world';

function fixture() {
  return insertPrefab(
    { ...createClosedRoom('photo-test', 'Atelier', { width: 4, depth: 4, height: 2.4 }), spawn: [0, 0, 0.8] },
    'photo-lock', [0, 0, 0],
  );
}
const clueCode = (world: World) => {
  const clue = world.room.entities.find(entity => entity.mechanism?.type === 'photo-clue')?.mechanism;
  return clue?.type === 'photo-clue' ? clue.code : '';
};
const content = (code?: string) => ({ ...(code ? { code } : {}), images: [], throwRatio: 1.2, aspect: 4 / 3 });

it('allume le projecteur seulement avec une photo, et lui donne le rapport 1:1 de la prise', () => {
  const world = new World(fixture());
  expect(world.apply({ type: 'projector', toggle: true })).toBe(false);
  expect(world.apply({ type: 'photo', content: content() })).toBe(true);
  expect(world.projector.throwRatio).toBe(1.2);
  expect(world.apply({ type: 'projector', toggle: true })).toBe(true);
  expect(world.projector.on).toBe(true);
  // Two steps in the same tick are two steps (relative changes).
  world.apply({ type: 'projector', throwStep: -1 });
  world.apply({ type: 'projector', throwStep: -1 });
  expect(world.projector.throwRatio).toBeCloseTo(Math.max(PROJECTOR_THROW.min, 1.2 / PROJECTOR_THROW.step ** 2), 9);
  world.apply({ type: 'projector', keystoneStep: [0, 1] });
  world.apply({ type: 'projector', flipAxis: 1 });
  expect(world.projector.keystone).toEqual([0.05, 0]);
  expect(world.projector.flip).toEqual([false, true]);
  world.apply({ type: 'projector', reset: true });
  expect(world.projector.keystone).toEqual([0, 0]);
  expect(world.projector.flip).toEqual([false, false]);
});

it('le monde lit lui-même la photo projetée sur le lecteur visé, au tick', () => {
  const world = new World(fixture());
  world.apply({ type: 'photo', content: content(clueCode(world)) });
  world.heading = -Math.PI / 2;
  world.step(0, 0, 1 / 30);
  expect(world.active('photo-lock-1-door')).toBe(false);
  world.apply({ type: 'projector', on: true });
  world.step(0, 0, 1 / 30);
  expect(world.active('photo-lock-1-door')).toBe(true);
});

it('une photo d’un autre indice ne lit rien, une photo sans code non plus', () => {
  for (const code of ['autre-indice', undefined]) {
    const world = new World(fixture());
    world.apply({ type: 'photo', content: content(code) });
    world.apply({ type: 'projector', on: true });
    world.heading = -Math.PI / 2;
    world.step(0, 0, 1 / 30);
    expect(world.active('photo-lock-1-door')).toBe(false);
  }
});

it('la mémoire photo exige la disquette rouge', () => {
  const world = new World(fixture());
  world.apply({ type: 'photo', content: content('a') });
  expect(world.apply({ type: 'memorize' })).toBe(false);
  expect(world.projector.memory).toBeUndefined();
});

it('l’état du projecteur passe par l’instantané et le rejeu', () => {
  const room = fixture();
  const world = new World(room);
  const entries = [
    { tick: 0, actions: [{ type: 'photo', content: content(clueCode(world)) }, { type: 'projector', toggle: true }] as const },
    { tick: 1, actions: [{ type: 'projector', throwStep: 1 }, { type: 'projector', keystoneStep: [1, -1] }] as const },
  ];
  const live = new World(room);
  live.heading = -Math.PI / 2;
  const start = live.snapshot();
  for (let tick = 0; tick < 5; tick++) simulateTick(live, entries.find(entry => entry.tick === tick));
  const replayed = replay(room, entries, 5, start);
  expect(replayed.snapshot()).toEqual(live.snapshot());
  expect(live.active('photo-lock-1-door')).toBe(true);
  const restored = World.restore(room, live.snapshot())!;
  expect(restored.projector.state).toEqual(live.projector.state);
  // Older snapshots have no projector: off and empty.
  const { projector: _projector, ...older } = start;
  void _projector;
  expect(World.restore(room, older)?.projector.on).toBe(false);
  // A projector on without any photo is refused as a whole.
  expect(World.restore(room, { ...start, projector: { ...live.projector.state, last: undefined, memory: undefined } })).toBeUndefined();
});
