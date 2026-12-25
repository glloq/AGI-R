// Lot MAINS-4 : objets lourds. La masse décide des mains, de la vitesse et de la forme qui peut les porter.
import { readFileSync } from 'node:fs';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { expect, test } from 'vitest';
import { levelIssues } from '../src/content/level-checks';
import { fitPhysics } from '../src/content/physics-materials';
import { createClosedRoom } from '../src/content/room-builder';
import { roomSchema } from '../src/content/room-migrations';
import { holdSummary, type RobotModeId } from '../src/content/robot-modes';
import { BETA_ROBOT_FILE, BetaRobot } from '../src/rendering/robot-beta';
import { batteryFactor } from '../src/runtime/robot-body';
import { World } from '../src/runtime/world';
import { WIDE_AT, WIDE_BOX } from '../src/content/maps/complexe/parties/99-prise-objets';
import { at, direct, settle } from './complexe-kit';

const SIZE: [number, number, number] = [0.3, 0.2, 0.2];
function room(mass: number | undefined, extra: object = {}, modes: readonly RobotModeId[] = ['compact', 'tall', 'humanoid']) {
  const shell = createClosedRoom('mains', 'Mains', { width: 5, depth: 9, height: 2.6 });
  return {
    ...shell, spawn: [0, 0, 3], spawnHeading: 0,
    settings: { capabilities: { camera: 'off', projector: 'off' }, robotModes: { allowed: modes } },
    entities: [...shell.entities, { id: 'caisse', label: 'Caisse', color: '#d8a45f', solid: false, grippable: true, position: [0, 0.1, 2.56], size: SIZE, ...(mass === undefined ? {} : { physics: { mass } }), ...extra }],
  };
}
const start = (mode: RobotModeId, mass?: number, extra: object = {}) => {
  const world = new World(roomSchema.parse(room(mass, extra)));
  world.body.mode = mode;
  world.apply({ type: 'arms' });
  return world;
};
const grip = (world: World) => world.apply({ type: 'grip' });
const crate = (world: World) => world.room.entities.find(entity => entity.id === 'caisse')!;

test('un objet à prendre a une masse, et rien d’autre de la physique', () => {
  const valid = (extra: object) => roomSchema.safeParse(room(8, extra)).success;
  expect(valid({})).toBe(true);
  expect(valid({ physics: { mass: 8, grip: 0.2 } })).toBe(false);
  expect(valid({ grippable: undefined })).toBe(false);
  expect(fitPhysics({ solid: false, grippable: true, physics: { mass: 3, grip: 0.2 } } as never)).toMatchObject({ physics: { mass: 3 } });
});

test.each([
  ['tall', 1, 'R', false], ['tall', 2.5, 'both', false], ['tall', 8, 'both', true], ['tall', 13, undefined, false],
  ['humanoid', 2.5, 'R', false], ['humanoid', 8, 'both', false], ['humanoid', 13, 'both', true], ['humanoid', 21, undefined, false],
] as const)('%s, %f kg : main %s, lourd %s', (mode, mass, by, heavy) => {
  const world = start(mode, mass, { size: [0.1, 0.1, 0.1], position: [0, 0.05, 2.6] });
  expect(grip(world)).toBe(by ? 'picked' : 'heavy');
  expect(world.heldBy).toBe(by);
  expect(Boolean(world.heavyObject)).toBe(heavy);
});

test('« Lourd » vaut sans masse ; trop lourd ou lourd, le résumé du Lab le dit', () => {
  const world = start('tall', undefined, { hold: { how: 'heavy' } });
  expect(grip(world)).toBe('picked');
  expect(world.heavyObject?.id).toBe('caisse');
  expect(holdSummary({ size: [0.1, 0.1, 0.1], physics: { mass: 13 } })).toBe('Tank debout : trop lourd · Humanoïde : lourd, lent et au ras du sol');
  expect(holdSummary({ size: SIZE })).toBe('Tank debout : deux mains · Humanoïde : deux mains');
});

test('lourd : plus lent, ni saut ni boost, tenu au ras du sol et posé au sol ; reposé, tout revient', () => {
  const speed = (world: World, boost = false) => {
    world.player[2] = 3;
    for (let i = 0; i < 45; i++) world.drive(1, 0, 1 / 30, boost);
    const top = Math.abs(world.motion.forward);
    for (let i = 0; i < 45; i++) world.drive(0, 0, 1 / 30, false);
    return top;
  };
  const free = speed(start('tall'));
  for (const [mode, mass, share] of [['tall', 12, 0.6], ['tall', 9, 0.8], ['humanoid', 20, 0.35]] as const) {
    const world = start(mode, mass);
    expect(grip(world)).toBe('picked');
    expect(speed(world)).toBeCloseTo(free * share, 2);
    expect(speed(world, true)).toBeCloseTo(free * share, 2);
    expect(world.driveBoost).toBe(false);
    expect(world.apply({ type: 'jump' })).toBe(false);
    expect(world.position(crate(world))[1]).toBeCloseTo(0.14, 6);
    expect(grip(world)).toBe('placed');
    expect(world.position(crate(world))[1]).toBeCloseTo(0.1, 6);
    expect(world.apply({ type: 'jump' })).toBe(true);
  }
  // Both hands, not heavy: the usual speed, a jump, no boost.
  const both = start('tall', 5);
  grip(both);
  expect(speed(both, true)).toBeCloseTo(free, 2);
  expect(both.apply({ type: 'jump' })).toBe(true);
});

test('une forme trop faible pour ce que R-01 porte est refusée, sa raison dite ; la batterie paie la masse', () => {
  const world = start('humanoid', 15);
  expect(grip(world)).toBe('picked');
  expect(world.modeRefusal('tall')).toBe('load');
  expect(world.modeRefusal('compact')).toBe('load');
  expect(world.apply({ type: 'mode', mode: 'tall' })).toBe(false);
  const battery = {} as never;
  expect(batteryFactor(battery, world.posture)).toBeGreaterThan(batteryFactor(battery, { ...world.posture, load: 1 }));
  expect(grip(world)).toBe('placed');
  expect(world.apply({ type: 'mode', mode: 'tall' })).toBe(true);
  // Heavy for the tall tank, lighter for the humanoid: it follows the mode.
  const lighter = start('tall', 8);
  grip(lighter);
  expect(lighter.heavyObject).toBeDefined();
  expect(lighter.apply({ type: 'mode', mode: 'humanoid' })).toBe(true);
  expect(lighter.heavyObject).toBeUndefined();
  const again = World.restore(lighter.room, JSON.parse(JSON.stringify(lighter.snapshot())))!;
  expect(again.heldBy).toBe('both');
});

test('Lab : un objet trop lourd pour toutes les formes permises est signalé', () => {
  const said = (mass: number, modes: readonly RobotModeId[]) => levelIssues(roomSchema.parse(room(mass, {}, modes))).some(issue => /trop lourd/.test(issue.text));
  expect(said(15, ['tall'])).toBe(true);
  expect(said(15, ['tall', 'humanoid'])).toBe(false);
  expect(said(25, ['tall', 'humanoid'])).toBe(true);
});

test('le modèle porte un objet lourd au ras du sol, genoux pliés, et se relève une fois l’objet posé', async () => {
  const bytes = readFileSync(`public/${BETA_ROBOT_FILE}`);
  const gltf = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
  const robot = new BetaRobot(gltf.scene);
  const real = performance.now.bind(performance);
  let clock = 1000;
  performance.now = () => clock;
  try {
    robot.restless(true);
    robot.mode('humanoid');
    robot.deploy(true);
    robot.snap();
    const hull = (robot as unknown as { chassis: { position: { y: number } } }).chassis;
    let last: number | undefined, jump = 0;
    const run = (seconds: number) => {
      for (let t = 0; t < seconds; t += 1 / 60) {
        clock += 1000 / 60;
        robot.update([0, 0, 0], 0, 0);
        robot.crouch(0);
        robot.holdObject(true);
        if (last !== undefined) jump = Math.max(jump, Math.abs(hull.position.y - last));
        last = hull.position.y;
      }
    };
    run(2);
    const rest = hull.position.y;
    robot.grip({ kind: 'take', id: 'a', at: [0, 0.1, -0.4], size: SIZE, by: 'both', heavy: true });
    run(2);
    expect(hull.position.y).toBeLessThan(rest - 0.05);
    expect(robot.heldPoint('a')![1]).toBeLessThan(0.3);
    robot.grip({ kind: 'put', id: 'a', at: [0, 0.1, -0.4], size: SIZE, by: 'both' });
    run(2);
    expect(hull.position.y).toBeCloseTo(rest, 3);
    // The knees go from one to the next without a jump.
    expect(jump).toBeLessThan(0.03);
  } finally {
    performance.now = real;
    robot.dispose();
  }
});

test('Complexe : la grande boîte de 9 kg, lourde en tank debout, portée en humanoïde', () => {
  const { trainee: _trainee, ...settings } = direct().settings ?? {};
  void _trainee;
  const world = new World(roomSchema.parse({ ...direct(), settings }));
  world.apply({ type: 'arms' });
  at(world, WIDE_AT[0], WIDE_AT[1] + 0.35, 0);
  settle(world, 0.2);
  expect(world.apply({ type: 'grip', entity: WIDE_BOX })).toBe('picked');
  expect(world.heavyObject?.id).toBe(WIDE_BOX);
  world.body.mode = 'humanoid';
  expect(world.heavyObject).toBeUndefined();
});
