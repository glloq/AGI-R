import { expect, test } from 'vitest';
import { loadLabScenes } from './lab-scenes';
import { replay, roomFingerprint, simulateTick, type ReplayEntry } from '../src/runtime/replay';
import { World } from '../src/runtime/world';

const labScenes = await loadLabScenes();

const scene = (key: string) => labScenes.find(entry => entry.key === key)!.room;

/** Drive towards the switch of the reference room, press it, then cross the open door. */
const switchRun: ReplayEntry[] = [
  ...Array.from({ length: 20 }, (_, tick) => ({ tick, drive: [0, 1] as const })),
  ...Array.from({ length: 40 }, (_, i) => ({ tick: 20 + i, drive: [1, 0] as const })),
];

test('rejouer les mêmes entrées donne exactement le même état', () => {
  const a = replay(scene('switch'), switchRun, 90).snapshot();
  const b = replay(scene('switch'), switchRun, 90).snapshot();
  expect(a).toEqual(b);
  expect(a.player).not.toEqual(new World(scene('switch')).player);
});

test('un instantané restauré poursuit la simulation à l’identique pour chaque scène du Lab', { timeout: 20_000 }, () => {
  for (const { key, room } of labScenes) {
    const inputs: ReplayEntry[] = Array.from({ length: 80 }, (_, tick) => ({
      tick, drive: [tick % 40 < 25 ? 1 : -0.6, tick % 30 < 10 ? 0.8 : 0] as const,
    }));
    const world = new World(room);
    const ids = world.room.entities.filter(entity => entity.mechanism).map(entity => entity.id);
    // Poke every interactive mechanism within reach as the robot moves around.
    const withActions = inputs.map(entry => entry.tick % 9 === 0
      ? { ...entry, actions: [...ids.map(entity => ({ type: 'interact', entity }) as const), { type: 'grip' } as const] }
      : entry);
    const straight = replay(room, withActions, 120);
    const half = replay(room, withActions.filter(entry => entry.tick < 60), 60);
    const saved = JSON.parse(JSON.stringify(half.snapshot()));
    const resumed = replay(room, withActions.filter(entry => entry.tick >= 60).map(entry => ({ ...entry, tick: entry.tick - 60 })), 60, saved);
    expect(resumed.snapshot(), key).toEqual(straight.snapshot());
  }
});

test('refuse un instantané d’une autre salle ou incohérent sans rien appliquer', () => {
  const world = new World(scene('memory'));
  for (let i = 0; i < 10; i++) simulateTick(world, { drive: [1, 0] });
  const snapshot = world.snapshot();
  expect(World.restore(scene('memory'), snapshot)?.snapshot()).toEqual(snapshot);
  expect(World.restore(scene('switch'), snapshot)).toBeUndefined();
  expect(World.restore(scene('memory'), { ...snapshot, outputs: {} })).toBeUndefined();
  const wall = world.room.entities.find(entity => entity.solid && entity.size[1] > 1)!;
  expect(World.restore(scene('memory'), { ...snapshot, player: [wall.position[0], 0, wall.position[2]] })).toBeUndefined();
  expect(World.restore(scene('memory'), { ...snapshot, inventory: ['gate'] })).toBeUndefined();
  expect(World.restore(scene('memory'), 'texte')).toBeUndefined();
  expect(roomFingerprint(scene('memory'))).toMatch(/^[0-9a-f]{8}$/);
  expect(roomFingerprint(scene('memory'))).not.toBe(roomFingerprint(scene('switch')));
});

test('le minuteur de signal et la séquence survivent à l’instantané', () => {
  const room = scene('relay');
  const world = new World(room);
  const timer = world.room.entities.find(entity => entity.mechanism?.type === 'signal-timer')!;
  const snapshot = world.snapshot();
  expect(Object.keys(snapshot.elapsed)).toContain(timer.id);
  const sequenceRoom = scene('sequence');
  const sequenceWorld = new World(sequenceRoom);
  expect(Object.keys(sequenceWorld.snapshot().sequences).length).toBeGreaterThan(0);
});
