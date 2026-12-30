import { expect, it } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import type { Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { driveShares, type RobotDrive } from '../src/content/robot-drive';
import { DRIVE_STYLES, styleOf, withDrive, writtenShares } from '../src/content/robot-drive-edit';
import { jumpLinks, type Top } from '../src/runtime/jump-reach';
import { World } from '../src/runtime/world';

const dt = 1 / 30;
const level = (robotDrive?: RobotDrive): Room => {
  const room = createClosedRoom('conduite', 'Conduite', { width: 12, depth: 12, height: 3 });
  return roomSchema.parse({ ...room, settings: { ...room.settings, capabilities: { ...room.settings?.capabilities, jump: 'start', boost: 'start' }, robotModes: { allowed: ['compact', 'tall', 'humanoid'] }, ...(robotDrive ? { robotDrive } : {}) } });
};
const run = (world: World, ticks: number, throttle: number, steering = 0, boost = false) => { for (let tick = 0; tick < ticks; tick++) world.drive(throttle, steering, dt, boost); };
const speedOf = (drive?: RobotDrive, boost = false) => {
  const world = new World(level(drive));
  run(world, 60, 1, 0, boost);
  return world.motion.forward;
};

it('sans réglage, ou avec les parts habituelles, R-01 roule exactement comme avant', () => {
  const before = new World(level()), same = new World(level({ speed: 1, turn: 1, pull: 1, brake: 1, boost: 1, climb: 1, jump: 1 }));
  for (const world of [before, same]) { run(world, 20, 1); run(world, 15, 1, 1, true); run(world, 20, 0); }
  expect(same.player).toEqual(before.player);
  expect(same.heading).toBe(before.heading);
});

it('la vitesse, la rotation, l’élan, le freinage et le boost suivent leurs parts', () => {
  expect(speedOf()).toBeCloseTo(1.3);
  expect(speedOf({ speed: 0.5 })).toBeCloseTo(0.65);
  expect(speedOf({ speed: 1.5 })).toBeCloseTo(1.95);
  expect(speedOf(undefined, true)).toBeCloseTo(1.3 * 1.8);
  expect(speedOf({ boost: 0 }, true)).toBeCloseTo(1.3);
  const turned = (turn: number) => { const world = new World(level({ turn })); run(world, 30, 0, 1); return Math.abs(world.heading); };
  expect(turned(0.5)).toBeLessThan(turned(1) * 0.65);
  const stopped = (brake: number) => { const world = new World(level({ brake })); run(world, 40, 1); const from = world.player[2]; run(world, 60, 0); return Math.abs(world.player[2] - from); };
  expect(stopped(0.25)).toBeGreaterThan(stopped(1) * 3);
  const started = (pull: number) => { const world = new World(level({ pull })); run(world, 5, 1); return world.motion.forward; };
  expect(started(0.5)).toBeCloseTo(started(1) / 2);
});

it('une forme a sa conduite à elle, prise dès qu’il change de forme', () => {
  const world = new World(level({ speed: 1.2, modes: { compact: { speed: 0.5 } } }));
  run(world, 40, 1);
  expect(world.motion.forward).toBeCloseTo(1.56);
  expect(world.apply({ type: 'mode', mode: 'compact' })).toBe(true);
  run(world, 40, -1); run(world, 40, 1);
  expect(world.motion.forward).toBeCloseTo(0.65);
});

it('le saut monte à la hauteur réglée, et l’aide au saut de l’éditeur le sait', () => {
  const top = (jump: number) => {
    const world = new World(level({ jump }));
    run(world, 1, 0);
    expect(world.apply({ type: 'jump' })).toBe(true);
    let height = 0;
    for (let tick = 0; tick < 40; tick++) { world.drive(0, 0, dt); height = Math.max(height, world.player[1]); }
    return height;
  };
  expect(top(1)).toBeGreaterThan(0.28);
  expect(top(2)).toBeGreaterThan(top(1) * 1.8);
  const ledge: Top = { id: 'caisse', x0: 0, x1: 1, z0: 0, z1: 1, y: 0.7, bottom: 0 };
  expect(jumpLinks(ledge, [])[0]!.up).toBe('none');
  expect(jumpLinks(ledge, [], undefined, 1, { speed: 1, jump: 2 })[0]!.up).toBe('hop');
});

it('seul ce qui change est écrit, et une forme qui répète les autres disparaît', () => {
  expect(withDrive(undefined, undefined, { speed: 1 })).toBeUndefined();
  const common = withDrive(undefined, undefined, { speed: 1.3, turn: 1 })!;
  expect(common).toEqual({ speed: 1.3 });
  const apart = withDrive(common, 'humanoid', { speed: 0.6, jump: 1 })!;
  expect(apart).toEqual({ speed: 1.3, modes: { humanoid: { speed: 0.6 } } });
  // Back to the usual speed in one form, while the others go faster: that is written.
  expect(withDrive(common, 'tall', { speed: 1 })).toEqual({ speed: 1.3, modes: { tall: { speed: 1 } } });
  expect(withDrive(apart, undefined, { speed: 0.6 })).toEqual({ speed: 0.6 });
  expect(withDrive(apart, 'humanoid', {})).toEqual({ speed: 1.3 });
  expect(driveShares(apart, 'humanoid').speed).toBe(0.6);
  expect(writtenShares(apart, 'humanoid')).toEqual({ speed: 0.6 });
  for (const [id, , shares] of DRIVE_STYLES) { expect(styleOf(shares)).toBe(id); expect(() => level(shares as RobotDrive)).not.toThrow(); }
});

it('l’adhérence, le dérapage et la force de poussée suivent leurs parts, sur un sol nu aussi', () => {
  const skid = (drive?: RobotDrive, boost = false) => {
    const world = new World(level(drive));
    run(world, 40, 1, 0, boost);
    let most = 0;
    for (let tick = 0; tick < 20; tick++) { world.drive(1, 1, dt, boost); most = Math.max(most, Math.abs(world.motion.lateral)); }
    return { most, lost: world.motion.lost };
  };
  expect(skid().most).toBeLessThan(0.01);
  expect(skid({ grip: 0.25 }).most).toBeGreaterThan(0.3);
  expect(skid({ skid: 2 }, true).most).toBeGreaterThan(skid(undefined, true).most);
  expect(skid({ skid: 0 }, true).most).toBeLessThan(skid(undefined, true).most);
  expect(new World(level({ push: 2 })).driving.push).toBe(80);
  expect(new World(level()).driving.push).toBe(40);
});
