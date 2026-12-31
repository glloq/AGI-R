// Complexe, le robot porteur du grand hall (ROBOTS-3 et 4, docs/229, docs/232).
import { expect, it } from 'vitest';
import { CARRIER_TEST } from '../src/content/maps/complexe/parties/99-robot-porteur';
import { World } from '../src/runtime/world';
import { UP } from '../src/content/maps/complexe/commun';
import { at, direct, drive, settle } from './complexe-kit';

const { robot, crate, plate, button, lift } = CARRIER_TEST;

it('le bouton : il suit R-01 jusque dans l’accueil, monte la caisse à l’étage de ZIA par la plateforme, la redescend, revient à sa place', () => {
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
  settle(world, 45);
  expect(place(crate)[0]).toBeCloseTo(mark[0], 2);
  expect(place(crate)[2]).toBeCloseTo(mark[2], 2);
  expect(place(crate)[1]).toBeGreaterThan(UP);
  expect(world.active(plate)).toBe(true);
  press();
  settle(world, 45);
  place(crate).forEach((value, axis) => expect(value).toBeCloseTo(own[axis]!, 2));
  expect(world.active(plate)).toBe(false);
  press();
  settle(world, 20);
  place(robot).forEach((value, axis) => expect(value).toBeCloseTo(home[axis]!, 2));
}, 20_000);

it('l’ordre « suivre » : R-01 à l’étage de ZIA, il monte par la plateforme ; redescendu, il le rejoint', () => {
  const room = direct();
  const world = new World(room);
  const place = (id: string) => world.position(room.entities.find(entity => entity.id === id)!);
  settle(world, 1);
  at(world, 5.4, 7.5, Math.PI);
  settle(world, 0.3);
  world.apply({ type: 'interact', entity: button });
  settle(world, 1);
  world.player.splice(0, 3, 2.4, UP, 5.4);
  settle(world, 25);
  expect(place(robot)[1]).toBeCloseTo(UP + 0.1, 1);
  expect(Math.hypot(place(robot)[0] - world.player[0], place(robot)[2] - world.player[2])).toBeLessThan(2);
  world.player.splice(0, 3, 5.4, 0, 8);
  settle(world, 30);
  expect(place(robot)[1]).toBeCloseTo(0.1, 1);
}, 20_000);

it('la plateforme laisse R-01 entrer dans le conduit, et le panneau l’envoie à l’étage', () => {
  const world = new World(direct());
  at(world, 2.37, 7.64);
  settle(world, 6);
  expect(world.player[1]).toBeLessThan(0.1);
  expect(world.liftPanel?.floors.map(floor => floor.label)).toEqual(['Grand hall', 'Étage de ZIA']);
  expect(world.apply({ type: 'call-lift', entity: lift, stop: 1 })).toBe(true);
  settle(world, 9);
  expect(world.player[1]).toBeCloseTo(UP, 2);
});
