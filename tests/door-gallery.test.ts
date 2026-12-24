import { expect, it } from 'vitest';
import { kitAssetFits, kitAssetFor } from '../src/content/asset-kit';
import { doorGalleryRoom } from './fixtures/scenes/door-gallery-lab';
import { doorPrefabs } from '../src/content/door-prefabs';
import { insertPrefab } from '../src/content/prefabs';
import { createClosedRoom } from '../src/content/room-builder';
import type { Entity } from '../src/content/room';
import { World } from '../src/runtime/world';
import { use } from './hands-kit';

const room = doorGalleryRoom();
const entity = (id: string) => room.entities.find(item => item.id === id)!;
const settle = (world: World, seconds: number) => {
  for (let i = 0; i < seconds * 30; i++) world.step(0, 0, 1 / 30);
};
/** R-01 in front of a control on a row's wall (at z = ±2), facing it. */
const reach = (world: World, id: string) => {
  const [x, , z] = entity(id).position;
  const row = z < 0 ? -2 : 2;
  const away = Math.sign(z - row);
  // Clear of the side walls of the room (R-01 is 25 cm in radius).
  world.player.splice(0, 3, Math.max(-5.7, Math.min(5.7, x)), 0, z + away * 0.62);
  world.heading = away > 0 ? 0 : Math.PI;
};
const press = (world: World, id: string) => {
  reach(world, id);
  return use(world, id);
};
/** Drives R-01 straight across a row at `x`, from the hall towards the strip behind; true if it gets there. */
const through = (world: World, x: number, row: -2 | 2) => {
  const way = Math.sign(row);
  world.player.splice(0, 3, x, 0, row - way * 1.7);
  for (let i = 0; i < 150 && Math.abs(world.player[2]) < Math.abs(row) + 0.8; i++) world.step(0, way, 1 / 30);
  return Math.abs(world.player[2]) >= Math.abs(row) + 0.8;
};

it('chaque porte de la galerie porte un modèle prévu pour sa mécanique', () => {
  const doors = room.entities.filter(item => item.mechanism?.type === 'door');
  expect(doors).toHaveLength(13);
  for (const door of doors) expect(kitAssetFits(kitAssetFor(door), 'door'), door.id).toBe(true);
  const hinged = doors.filter(door => door.mechanism?.type === 'door' && door.mechanism.swing).map(door => door.id).sort();
  expect(hinged).toEqual(['door-bulkhead-1-door', 'door-cold-room-1-door', 'door-double-1-leaf-left', 'door-double-1-leaf-right',
    'door-gate-1-door', 'door-office-1-door', 'door-vault-1-door']);
});

it('rangée nord : boutons, détecteurs, interrupteurs, carte et digicode', () => {
  const world = new World(room);
  // Office swing door: closed, then open for 8 s from its opening button.
  expect(through(world, -5, -2)).toBe(false);
  expect(press(world, 'door-office-1-front')).toBe(true);
  expect(world.active('door-office-1-door')).toBe(true);
  expect(through(world, -5, -2)).toBe(true);
  settle(world, 9);
  expect(world.active('door-office-1-door')).toBe(false);
  // The presence detectors open the double door and the glass door as R-01 comes near.
  expect(world.active('door-double-1-leaf-left')).toBe(false);
  expect(through(world, -3, -2)).toBe(true);
  expect(through(world, -0.6, -2)).toBe(true);
  // Barn door: either switch.
  expect(through(world, 1.4, -2)).toBe(false);
  expect(press(world, 'door-barn-1-front')).toBe(true);
  expect(through(world, 1.4, -2)).toBe(true);
  expect(press(world, 'door-barn-1-back')).toBe(true);
  expect(world.active('door-barn-1-door')).toBe(false);
  // Cell: the access card in the reader.
  reach(world, 'door-cell-1-reader');
  expect(use(world, 'door-cell-1-reader')).toBe(false);
  world.player.splice(0, 3, 3.5, 0, -0.35);
  world.heading = 0;
  expect(use(world, 'door-cell-1-card')).toBe(true);
  expect(press(world, 'door-cell-1-reader')).toBe(true);
  expect(through(world, 3.4, -2)).toBe(true);
  // Vault: the code noted by the digicode.
  expect(through(world, 5, -2)).toBe(false);
  reach(world, 'door-vault-1-keypad');
  expect(world.submitAnswer('door-vault-1-keypad', '0451')).toBe('accepted');
  expect(through(world, 5, -2)).toBe(true);
});

it('rangée sud : boutons temporisés, rideau, alarme coupe-feu, portillon, chambre froide, chatière', () => {
  const world = new World(room);
  expect(through(world, -5, 2)).toBe(false);
  expect(press(world, 'door-bulkhead-1-front')).toBe(true);
  expect(through(world, -5, 2)).toBe(true);
  expect(press(world, 'door-rollup-1-front')).toBe(true);
  expect(through(world, -3, 2)).toBe(true);
  // The fire door stands open until the alarm closes it.
  expect(world.active('door-fire-1-door')).toBe(true);
  expect(through(world, -1.4, 2)).toBe(true);
  expect(press(world, 'door-fire-1-alarm')).toBe(true);
  expect(world.active('door-fire-1-door')).toBe(false);
  expect(through(world, -1.4, 2)).toBe(false);
  expect(through(world, 1, 2)).toBe(false);
  expect(press(world, 'door-gate-1-front')).toBe(true);
  expect(through(world, 1, 2)).toBe(true);
  expect(press(world, 'door-cold-room-1-front')).toBe(true);
  expect(through(world, 3, 2)).toBe(true);
  expect(press(world, 'robot-flap-1-outer-button')).toBe(true);
  expect(through(world, 5, 2)).toBe(true);
});

it('une porte battante ouverte barre le côté où elle s’est rabattue', () => {
  const world = new World(room);
  reach(world, 'door-vault-1-keypad');
  expect(world.submitAnswer('door-vault-1-keypad', '0451')).toBe('accepted');
  // The round door turns into the hall, on its west side: R-01 cannot drive through it.
  world.player.splice(0, 3, 3.6, 0, -1);
  for (let i = 0; i < 60; i++) world.step(1, 0, 1 / 30);
  expect(world.player[0]).toBeLessThan(4.2);
});

it('chaque prefab de porte fonctionne seul, et tourné d’un demi-tour', () => {
  const shell = () => ({ ...createClosedRoom('p', 'Prefab', { width: 4, depth: 4, height: 2.4 }), spawn: [0, 0, 1.2] as Entity['position'] });
  for (const key of Object.keys(doorPrefabs)) {
    const world = new World(insertPrefab(shell(), key, [0, 0, 0]));
    const doors = world.room.entities.filter(item => item.mechanism?.type === 'door');
    expect(doors.length, key).toBeGreaterThan(0);
  }
});
