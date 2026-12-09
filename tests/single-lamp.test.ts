import { expect, it } from 'vitest';
import * as T from 'three';
import { singleLampRoom } from './fixtures/scenes/single-lamp-room';
import { RoomLights } from '../src/rendering/room-lights';
import { World } from '../src/runtime/world';

it('salle noire : l’interrupteur allume l’unique lampe, le marquage n’apparaît que sous elle', () => {
  const world = new World(singleLampRoom());
  expect(world.room.lighting).toMatchObject({ sun: false });
  expect(world.room.lighting!.ambient).toBeLessThan(0.1);
  const lights = world.room.entities.filter(entity => entity.mechanism?.type === 'light');
  expect(lights.map(entity => entity.id)).toEqual(['centre-lamp']);
  expect(world.active('centre-lamp')).toBe(false);
  const mark = world.room.entities.find(entity => entity.id === 'floor-mark')!;
  expect(world.visible(mark)).toBe(false);
  world.player.splice(0, 3, -0.7, 0, 2.95);
  expect(world.interact('lamp-switch')).toBe(true);
  expect(world.active('centre-lamp')).toBe(true);
  world.step(0, 0, 1 / 30);
  expect(world.visible(mark)).toBe(true);
});

it('la lampe centrale a son ombre dans les trois profils ; la lampe du robot en a une en normal', () => {
  const lights = new RoomLights(new T.Scene(), new World(singleLampRoom()));
  // Eco keeps one room light beside the head lamp, and its one shadow slot goes to the bulb.
  expect(lights.setBudget('eco', false)).toEqual({ sun: false, robotLamp: false, roomLights: 1 });
  expect(lights.setBudget('normal', false)).toEqual({ sun: false, robotLamp: true, roomLights: 1 });
  expect(lights.setBudget('fluid', false)).toEqual({ sun: false, robotLamp: true, roomLights: 1 });
  expect(lights.culled).toBe(0);
});

it('sans soleil, l’ombre douce du robot s’étire à l’opposé de la lampe allumée la plus proche', () => {
  const world = new World(singleLampRoom());
  const lights = new RoomLights(new T.Scene(), world);
  lights.setBudget('normal', false);
  lights.update(world);
  // Lamp off: no direction, the robot keeps its round shadow only.
  expect(lights.towardsNearestLit([1, 0, 1])).toBeUndefined();
  world.player.splice(0, 3, -0.7, 0, 2.95);
  world.interact('lamp-switch');
  lights.update(world);
  const towards = lights.towardsNearestLit([1, 0, 1])!;
  // From (1, 0, 1) the bulb is up, towards −x and −z.
  expect(towards.y).toBeGreaterThan(0.7);
  expect(towards.x).toBeLessThan(0);
  expect(towards.z).toBeLessThan(0);
});
