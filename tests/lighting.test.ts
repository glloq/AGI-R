import { expect, test } from 'vitest';
import { lightingRoom } from './fixtures/scenes/lighting-lab';
import { illuminates, illumination, lightDirection, robotLampEmitter } from '../src/runtime/lighting';
import { World } from '../src/runtime/world';

test('direction des spots et lampe du robot suivent le cap', () => {
  lightDirection({ yaw: 0, pitch: -Math.PI / 2 }).forEach((value, axis) => expect(value).toBeCloseTo([0, -1, 0][axis]!, 9));
  expect(lightDirection({ yaw: 0, pitch: 0 })).toEqual([0, 0, -1]);
  const lamp = robotLampEmitter([0, 0, 0], Math.PI / 2);
  expect(lamp.cone!.direction[0]).toBeLessThan(-0.9);
  expect(illuminates(lamp, [-1.5, 0.1, 0], () => 1)).toBe(true);
  expect(illuminates(lamp, [1.5, 0.1, 0], () => 1)).toBe(false);
  expect(illuminates(lamp, [-1.5, 0.1, 0], () => 0.5)).toBe(false);
});

test('les lampes suivent leurs commandes et le capteur ne voit que la lampe du robot', () => {
  const world = new World(lightingRoom());
  expect(world.active('ceiling-light')).toBe(false);
  expect(world.active('sconce')).toBe(true);
  expect(world.active('bulb')).toBe(false);
  world.player.splice(0, 3, 1.8, 0, 1.85);
  expect(world.apply({ type: 'interact', entity: 'ceiling-switch' })).toBe(true);
  expect(world.active('ceiling-light') && world.active('strip') && world.active('bulb')).toBe(true);
  world.drive(0, 0, 1 / 30);
  expect(world.active('dark-sensor')).toBe(false);
  // Facing the dark corner with the head lamp on.
  world.player.splice(0, 3, -1.3, 0, -1.3);
  world.heading = Math.PI / 4;
  expect(world.apply({ type: 'lamp' })).toBe(true);
  world.drive(0, 0, 1 / 30);
  expect(world.active('dark-sensor')).toBe(true);
  expect(world.active('sensor-lamp')).toBe(true);
  world.heading = -Math.PI / 4;
  world.drive(0, 0, 1 / 30);
  expect(world.active('dark-sensor')).toBe(false);
});

test('la silhouette s’aligne après trois crans et l’état se restaure', () => {
  const world = new World(lightingRoom());
  world.player.splice(0, 3, 0.9, 0, -0.45);
  for (let press = 0; press < 3; press++) {
    expect(world.active('glyph-aligned')).toBe(false);
    expect(world.apply({ type: 'interact', entity: 'glyph-crank' })).toBe(true);
  }
  expect(world.active('glyph-aligned')).toBe(true);
  const snapshot = world.snapshot();
  expect(World.restore(lightingRoom(), snapshot)?.active('glyph-aligned')).toBe(true);
});

test('le schéma refuse deux spots à ombre, accepte des lampes ponctuelles à ombre', () => {
  const room = lightingRoom();
  const spot = room.entities.find(entity => entity.id === 'shadow-spot')!;
  expect(() => new World({ ...room, entities: [...room.entities, { ...spot, id: 'second-spot' }] })).toThrow(/Un seul spot à ombre/);
  // Point lights may cast shadows (budgeted), beside the room's clue spot.
  const point = { ...spot, id: 'shadow-bulb-1', position: [0, 2, 0], mechanism: { ...spot.mechanism, kind: 'point' } };
  expect(() => new World({ ...room, entities: [...room.entities, point, { ...point, id: 'shadow-bulb-2' }] })).not.toThrow();
});

test('la lampe frontale suit la hauteur de la tête et garde sa visée', () => {
  const rest = robotLampEmitter([1, 0, 2], 0);
  const raised = robotLampEmitter([1, 0, 2], 0, 0.12);
  const lowered = robotLampEmitter([1, 0, 2], 0, -0.06);
  expect(raised.origin[1] - rest.origin[1]).toBeCloseTo(0.12, 9);
  expect(lowered.origin[1] - rest.origin[1]).toBeCloseTo(-0.06, 9);
  expect(raised.cone!.direction).toEqual(rest.cone!.direction);
  expect([raised.origin[0], raised.origin[2]]).toEqual([rest.origin[0], rest.origin[2]]);
});

test('l’éclairement donne la première raison qui échoue, la même règle que le capteur', () => {
  const lamp = robotLampEmitter([0, 0, 0], Math.PI / 2);
  expect(illumination(lamp, [-1.5, 0.1, 0], () => 1)).toBe('lit');
  expect(illumination(lamp, [1.5, 0.1, 0], () => 1)).toBe('cone');
  expect(illumination(lamp, [-1.5, 0.1, 0], () => 0.5)).toBe('blocked');
  expect(illumination(lamp, [-500, 0.1, 0], () => 1)).toBe('range');
  // Lab diagnostic: one reason per room light, never « lit » while the sensor is dark.
  const world = new World(lightingRoom());
  const before = JSON.stringify(world.snapshot());
  const reasons = world.lightReasons('dark-sensor');
  expect(reasons.length).toBeGreaterThan(2);
  expect(world.active('dark-sensor')).toBe(false);
  for (const item of reasons) {
    expect(item.reason).not.toBe('lit');
    expect(item.reason === 'off').toBe(!world.active(item.light));
  }
  expect(world.lightReasons('ceiling-light')).toEqual([]);
  expect(JSON.stringify(world.snapshot())).toBe(before);
});
