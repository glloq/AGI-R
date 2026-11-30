import { expect, test } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import { adjustOrbit, defaultOrbit, interiorReach, orbitDirection, ORBIT_LIMITS, placeOrbit, roomInterior } from '../src/runtime/orbit-camera';
import { World } from '../src/runtime/world';
import reference from '../src/content/reference.json';

const inside = (point: number[], interior: NonNullable<ReturnType<typeof roomInterior>>) =>
  point.every((value, axis) => value >= interior.min[axis]! - 1e-9 && value <= interior.max[axis]! + 1e-9);

test('la caméra orbitale reste dans la pièce fermée sous tous les angles', () => {
  const world = new World(createClosedRoom('closed', 'Fermée', { width: 4, depth: 3, height: 2.4 }));
  const interior = roomInterior(world.room)!;
  expect(interior.max[1]).toBeLessThan(2.4);
  expect(interior.min[0]).toBeGreaterThan(-2);
  const obstruction = (a: [number, number, number], b: [number, number, number], m: number) => world.obstruction(a, b, m);
  for (const target of [[0, 0.34, 0], [1.7, 0.34, 1.2], [-1.75, 0.34, -1.3]] as [number, number, number][]) {
    for (let yaw = 0; yaw < 2 * Math.PI; yaw += 0.4) {
      for (const pitch of [ORBIT_LIMITS.minPitch, 0.3, 0.8, ORBIT_LIMITS.maxPitch]) {
        const placed = placeOrbit(target, { yaw, pitch, distance: ORBIT_LIMITS.maxDistance }, interior, obstruction);
        expect(inside(placed.position, interior), `${target} ${yaw} ${pitch}`).toBe(true);
        expect(placed.distance).toBeLessThanOrEqual(ORBIT_LIMITS.maxDistance);
      }
    }
  }
});

test('le dézoom s’arrête au mur et le zoom avant réagit immédiatement', () => {
  const world = new World(createClosedRoom('closed', 'Fermée', { width: 4, depth: 4, height: 2.4 }));
  const interior = roomInterior(world.room)!;
  const eye: [number, number, number] = [0, 0.34, 0];
  const fits = (orbit: ReturnType<typeof defaultOrbit>) => interiorReach(eye, orbitDirection(orbit), interior);
  let orbit = { yaw: 0, pitch: 0.3, distance: 1 };
  for (let i = 0; i < 40; i++) orbit = adjustOrbit(orbit, { distance: 0.25 }, fits);
  const limit = fits(orbit);
  expect(orbit.distance).toBeCloseTo(Math.max(ORBIT_LIMITS.minDistance, limit), 6);
  const closer = adjustOrbit(orbit, { distance: -0.25 }, fits);
  expect(closer.distance).toBeCloseTo(orbit.distance - 0.25, 6);
  for (let i = 0; i < 40; i++) orbit = adjustOrbit(orbit, { distance: -0.25 }, fits);
  expect(orbit.distance).toBe(ORBIT_LIMITS.minDistance);
  expect(adjustOrbit(orbit, { pitch: 10 }, fits).pitch).toBe(ORBIT_LIMITS.maxPitch);
  expect(adjustOrbit(orbit, { pitch: -10 }, fits).pitch).toBe(ORBIT_LIMITS.minPitch);
});

test('un obstacle entre le robot et la caméra rapproche la vue', () => {
  const world = new World(reference);
  const interior = roomInterior(world.room);
  const target: [number, number, number] = [0, 0.34, -0.4];
  const free = placeOrbit(target, { yaw: Math.PI, pitch: 0.1, distance: 3 }, interior, () => 1);
  const blocked = placeOrbit(target, { yaw: Math.PI, pitch: 0.1, distance: 3 }, interior, (a, b, m) => world.obstruction(a, b, m));
  expect(blocked.distance).toBeLessThan(free.distance);
  expect(blocked.position[2]).toBeGreaterThan(-0.9);
});

test('près d’un mur la caméra monte pour garder sa distance au lieu de se coller au robot', () => {
  const world = new World(createClosedRoom('closed', 'Fermée', { width: 6, depth: 6, height: 2.4 }));
  const interior = roomInterior(world.room)!;
  const target: [number, number, number] = [0, 0.34, 2.4];
  const orbit = { yaw: 0, pitch: 0.4, distance: 1.6 };
  const placed = placeOrbit(target, orbit, interior, () => 1);
  expect(placed.pitch).toBeGreaterThan(orbit.pitch);
  expect(placed.distance).toBeGreaterThan(1.2);
  expect(inside(placed.position, interior)).toBe(true);
  const open = placeOrbit([0, 0.34, 0], orbit, interior, () => 1);
  expect(open.pitch).toBe(orbit.pitch);
  expect(open.distance).toBeCloseTo(1.6, 6);
});
