import { expect, it } from 'vitest';
import { DRONE_FILM } from './fixtures/maps/complexe-valides/99-camera-mobile';
import { VALIDATED_ROBOTS } from './fixtures/maps/complexe-valides/99-chien-drone';
import { World } from '../src/runtime/world';
import { at, directValides, settle } from './complexe-kit';

// Complexe, lot CAMERA-1 (docs/144), validated, on tests/fixtures/maps/complexe-valides.ts: the button films the drone with one camera that moves.
it('joué : le bouton lance le film ; la caméra garde R-01, puis le drone, au centre, vole avec lui et revient', () => {
  const button = directValides().entities.find(entity => entity.id === DRONE_FILM.button)!;
  // Flat on the south wall, facing the hall.
  expect(button.position[2] + button.size[2] / 2).toBeCloseTo(6.925, 3);
  const world = new World(directValides());
  // The drone in the middle of its round: the film finds it where it is.
  settle(world, 6);
  at(world, 6.2, 6.45, Math.PI);
  expect(world.apply({ type: 'interact', entity: DRONE_FILM.button })).toBe(true);
  settle(world, 0.2);
  const engine = world.animation!;
  expect(engine.status(DRONE_FILM.clip)).toBe('playing');
  const drone = world.room.entities.find(entity => entity.id === VALIDATED_ROBOTS.drone)!;
  const shots = engine.compiled.byId.get(DRONE_FILM.clip)!.shots!;
  const pose = { position: [0, 0, 0] as [number, number, number], target: [0, 0, 0] as [number, number, number], fov: 0, roll: 0 };
  const off = (thing: readonly number[]) => {
    const to = (point: readonly number[]) => point.map((value, axis) => value - pose.position[axis]!);
    const [a, b] = [to(pose.target), to(thing)];
    return Math.acos(Math.min(1, a.reduce((sum, value, axis) => sum + value * b[axis]!, 0) / Math.hypot(...a) / Math.hypot(...b))) * 180 / Math.PI;
  };
  const robot = () => [world.player[0], world.player[1] + 0.3, world.player[2]];
  let before: number[] | undefined;
  for (let t = 0; t <= 11; t += 0.1) {
    settle(world, 0.1);
    expect(engine.shotPose(shots, t, world.seconds, pose)).toBe(true);
    if (t < 0.05 || t > 7.99 && t < 11) expect(off(robot()), `R-01 à ${t} s`).toBeLessThan(0.1);
    if (t > 2.49 && t < 5.01) expect(off(world.position(drone)), `drone à ${t} s`).toBeLessThan(0.1);
    // Always inside the hall, and never a jump.
    expect(pose.position[0]).toBeGreaterThan(0.2); expect(pose.position[0]).toBeLessThan(8.8);
    expect(pose.position[1]).toBeGreaterThan(0.2); expect(pose.position[1]).toBeLessThan(2.7);
    expect(pose.position[2]).toBeGreaterThan(0.2); expect(pose.position[2]).toBeLessThan(6.8);
    if (before) expect(Math.hypot(...pose.position.map((value, axis) => value - before![axis]!)), `pas à ${t} s`).toBeLessThan(0.35);
    before = [...pose.position];
  }
  settle(world, 3);
  expect(engine.status(DRONE_FILM.clip)).not.toBe('playing');
});
