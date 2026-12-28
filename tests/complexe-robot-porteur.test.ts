// Complexe, le robot porteur du grand hall (ROBOTS-3, docs/229).
import { expect, it } from 'vitest';
import { CARRIER_TEST } from '../src/content/maps/complexe/parties/99-robot-porteur';
import { World } from '../src/runtime/world';
import { at, direct, drive, settle } from './complexe-kit';

const { robot, crate, plate, button } = CARRIER_TEST;

it('le bouton : il suit R-01 jusque dans l’accueil, livre la caisse sur la plaque, la range, revient à sa place', () => {
  const room = direct();
  expect(room.entities.length).toBeLessThanOrEqual(260);
  const world = new World(room);
  const place = (id: string) => [...world.position(room.entities.find(entity => entity.id === id)!)] as [number, number, number];
  const home = place(robot), own = place(crate), mark = place(plate);
  const press = () => {
    at(world, 5.4, 7.5, Math.PI);
    settle(world, 0.3);
    expect(world.apply({ type: 'interact', entity: button })).toBe(true);
    settle(world, 1.5);
  };
  settle(world, 1);
  press();
  drive(world, [[6.3, 7.6], [6.3, 5.8], [4.5, 3.6]]);
  settle(world, 12);
  expect(Math.hypot(place(robot)[0] - world.player[0], place(robot)[2] - world.player[2])).toBeLessThan(2);
  press();
  settle(world, 40);
  expect(place(crate)[0]).toBeCloseTo(mark[0], 2);
  expect(place(crate)[2]).toBeCloseTo(mark[2], 2);
  expect(world.active(plate)).toBe(true);
  press();
  settle(world, 30);
  place(crate).forEach((value, axis) => expect(value).toBeCloseTo(own[axis]!, 2));
  expect(world.active(plate)).toBe(false);
  press();
  settle(world, 20);
  place(robot).forEach((value, axis) => expect(value).toBeCloseTo(home[axis]!, 2));
});
