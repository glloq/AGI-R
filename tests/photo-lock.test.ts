import { expect, it } from 'vitest';
import { insertPrefab } from '../src/content/prefabs';
import { createClosedRoom } from '../src/content/room-builder';
import { firstPhotoSurface, robotSight } from '../src/runtime/photo-sight';
import { World } from '../src/runtime/world';

function fixture() {
  return insertPrefab(
    { ...createClosedRoom('photo-test', 'Atelier', { width: 4, depth: 4, height: 2.4 }), spawn: [0, 0, 0.8] },
    'photo-lock', [0, 0, 0],
  );
}

const look = (world: World) => {
  const { eye, direction } = robotSight(world, { height: 0, yaw: 0, pitch: 0 });
  return firstPhotoSurface(world, eye, direction)?.entity;
};

it('reconnaît l’indice visé puis n’ouvre la porte qu’avec son code', () => {
  const world = new World(fixture());
  const clue = look(world)?.mechanism;
  expect(clue?.type).toBe('photo-clue');
  world.heading = -Math.PI / 2;
  const reader = look(world)!;
  expect(reader.id).toBe('photo-lock-1-reader');
  expect(world.readPhoto(reader, 'mauvais-indice')).toBe(false);
  expect(world.active('photo-lock-1-door')).toBe(false);
  expect(world.readPhoto(reader, clue?.type === 'photo-clue' ? clue.code : '')).toBe(true);
  expect(world.active('photo-lock-1-door')).toBe(true);
});

it('identifie le premier obstacle à la place d’un indice masqué', () => {
  const room = fixture();
  const world = new World({ ...room, entities: [...room.entities, {
    id: 'obstacle', label: 'Écran opaque', size: [0.5, 0.7, 0.12], position: [0, 0.35, 0], solid: true, color: '#000000',
  }] });
  expect(look(world)?.id).toBe('obstacle');
});

it('exige le bon angle de grille même lorsque la photo contient le bon indice', () => {
  const room = insertPrefab(
    { ...createClosedRoom('moire-test', 'Atelier', { width: 4, depth: 4, height: 2.4 }), spawn: [0, 0, 0.8] },
    'moire', [0, 0, 0],
  );
  const world = new World(room);
  world.heading = -Math.PI / 2;
  const reader = look(world)!;
  expect(world.readPhoto(reader, 'moire-panel')).toBe(false);
  expect(world.interact('moire-1-crank')).toBe(true);
  expect(world.photoAngle(reader)).toBeCloseTo(Math.PI / 8);
  expect(world.readPhoto(reader, 'mauvais-indice')).toBe(false);
  expect(world.readPhoto(reader, 'moire-panel')).toBe(true);
  expect(world.active('moire-1-door')).toBe(true);
});

it('recule dans le référentiel du robot sans changer son cap', () => {
  const world = new World(fixture());
  world.step(1, 0, 1 / 30);
  const heading = world.heading;
  const [x, , z] = world.player;
  world.reverse(0, 1 / 30);
  expect(world.heading).toBe(heading);
  expect(world.player[0]).toBeLessThan(x);
  expect(world.player[2]).toBeCloseTo(z);
  world.reverse(1, 1 / 30);
  expect(world.heading).toBeCloseTo(heading + 1.8 / 30);
  expect(world.player[2]).toBeGreaterThan(z);
});
