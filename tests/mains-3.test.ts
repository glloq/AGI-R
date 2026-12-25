// Lot MAINS-3 : prendre et poser en hauteur, objets jusqu'à 45 cm à deux mains, qui ne traversent pas les murs.
import { readFileSync } from 'node:fs';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { expect, test } from 'vitest';
import { complexeRoom } from '../src/content/maps/complexe';
import { TABLE, TABLE_BOX } from '../src/content/maps/complexe/parties/99-mains-hauteur';
import { SMALL_AT, SMALL_BOX } from '../src/content/maps/complexe/parties/99-prise-objets';
import type { RobotModeId } from '../src/content/robot-modes';
import { createClosedRoom } from '../src/content/room-builder';
import { roomSchema } from '../src/content/room-migrations';
import { BETA_ROBOT_FILE, BetaRobot } from '../src/rendering/robot-beta';
import { World } from '../src/runtime/world';
import { at, direct, settle } from './complexe-kit';

type Thing = { id: string; position: [number, number, number]; size: [number, number, number]; solid?: boolean; grippable?: boolean; hold?: { how: 'one' | 'both' }; mechanism?: unknown };
const CUBE: Thing = { id: 'cube', position: [0, 0.04, -0.4], size: [0.08, 0.08, 0.08], grippable: true };
const CRATE: Thing = { id: 'caisse', position: [0, 0.2, -0.45], size: [0.4, 0.4, 0.4], grippable: true };
/** A table `top` high, its near edge 30 cm ahead of R-01 at z = −1. */
const table = (top: number, extra: Partial<Thing> = {}): Thing => ({ id: 'table', position: [0, top / 2, -1.7], size: [1, top, 0.8], solid: true, ...extra });

function room(things: readonly Thing[], mode: RobotModeId = 'tall') {
  const shell = createClosedRoom('mains', 'Mains', { width: 5, depth: 5, height: 2.6 });
  return {
    ...shell, spawn: [0, 0, 0], spawnHeading: 0,
    settings: { capabilities: { camera: 'off', projector: 'off' }, robotModes: { allowed: ['compact', 'tall', 'humanoid'], start: mode } },
    entities: [...shell.entities, ...things.map(thing => ({ label: thing.id, color: '#d8a45f', solid: false, ...thing }))],
  };
}
const start = (things: readonly Thing[], mode: RobotModeId = 'tall') => {
  const world = new World(roomSchema.parse(room(things, mode)));
  world.body.mode = mode;
  expect(world.apply({ type: 'arms' })).toBe(true);
  return world;
};
const grip = (world: World, entity?: string) => world.apply({ type: 'grip', ...(entity ? { entity } : {}) });
const where = (world: World, id: string) => world.position(world.room.entities.find(entity => entity.id === id)!);
const goTo = (world: World, z: number) => { world.player[2] = z; };

test('tailles : 45 cm à deux mains, 24 cm à une main ; la façon de prendre va avec un objet à prendre', () => {
  const valid = (thing: Partial<Thing>) => roomSchema.safeParse(room([{ ...CRATE, ...thing }])).success;
  expect(valid({})).toBe(true);
  expect(valid({ size: [0.45, 0.45, 0.45] })).toBe(true);
  expect(valid({ size: [0.46, 0.2, 0.2] })).toBe(false);
  expect(valid({ hold: { how: 'one' } })).toBe(false);
  expect(valid({ hold: { how: 'one' }, size: [0.24, 0.1, 0.1] })).toBe(true);
  expect(valid({ grippable: undefined, hold: { how: 'both' } } as never)).toBe(false);
});

test('« Une main » et « Deux mains » passent avant la taille', () => {
  const world = start([{ ...CUBE, hold: { how: 'both' } }]);
  expect(grip(world)).toBe('picked');
  expect(world.heldBy).toBe('both');
  const wide = start([{ ...CUBE, size: [0.2, 0.08, 0.08], hold: { how: 'one' } }]);
  expect(grip(wide)).toBe('picked');
  expect(wide.heldBy).toBe('R');
});

test.each([
  ['tall', 0.3, true], ['tall', 0.75, false],
  ['humanoid', 0.75, true], ['humanoid', 1, true], ['humanoid', 1.2, false],
] as const)('%s : une table de %f m, à portée : %s', (mode, top, reached) => {
  const world = start([CUBE, table(top)], mode);
  expect(grip(world)).toBe('picked');
  goTo(world, -1);
  if (!reached) {
    expect(grip(world)).toBe('blocked');
    expect(world.heldObject?.id).toBe('cube');
    return;
  }
  expect(grip(world)).toBe('placed');
  expect(where(world, 'cube')[1]).toBeCloseTo(top + 0.04, 6);
  // Taken back from there, by the button that names it as by G.
  expect(world.gripTarget?.id).toBe('cube');
  expect(grip(world)).toBe('picked');
  goTo(world, 0);
  expect(grip(world)).toBe('placed');
  expect(where(world, 'cube')[1]).toBeCloseTo(0.04, 6);
});

test('un tapis et un bloc à pousser reçoivent l’objet ; une plateforme qui monte ou un support trop étroit, non ; au bord d’un vide non plus', () => {
  const put = (support: Partial<Thing>) => {
    const world = start([CUBE, table(0.3, support)]);
    expect(grip(world)).toBe('picked');
    goTo(world, -1);
    return { done: grip(world), at: where(world, 'cube') };
  };
  expect(put({ mechanism: { type: 'conveyor', axis: 'x', speed: 0.3, on: true } }).at[1]).toBeCloseTo(0.34, 6);
  // MAINS-9: on what R-01 pushes, as on a pile.
  expect(put({ mechanism: { type: 'push-block', weight: 10 } }).at[1]).toBeCloseTo(0.34, 6);
  expect(put({ mechanism: { type: 'elevator', mode: 'signal', travel: 1, speed: 0.3, dwell: 1 } }).done).toBe('blocked');
  // Not on top of a post: on the floor beside it.
  const beside = put({ size: [0.03, 0.3, 0.03], position: [0, 0.15, -1.4] });
  expect(beside.at[1]).toBeCloseTo(0.04, 6);
  expect(beside.at[0]).toBeCloseTo(0.15, 6);
  const high = start([CUBE]);
  expect(grip(high)).toBe('picked');
  high.player[1] = 1;
  expect(grip(high)).toBe('blocked');
});

test('un gros objet se tient devant le robot, tourne avec lui, garde son angle une fois posé, et se reprend d’une sauvegarde', () => {
  const world = start([CRATE]);
  expect(grip(world)).toBe('picked');
  expect(world.heldBy).toBe('both');
  // Clear of the hull (20 cm) and of the floor.
  expect(-where(world, 'caisse')[2]).toBeGreaterThan(0.2 + 0.2);
  expect(where(world, 'caisse')[1]).toBeGreaterThan(0.2);
  for (let i = 0; i < 10; i++) world.drive(0, 1, 1 / 30, false);
  expect(Math.abs(world.heading)).toBeGreaterThan(0.2);
  expect(world.angle('caisse')).toBeCloseTo(world.heading, 6);
  const again = World.restore(world.room, JSON.parse(JSON.stringify(world.snapshot())))!;
  expect(again.angle('caisse')).toBeCloseTo(world.heading, 6);
  expect(grip(world)).toBe('placed');
  const turned = world.angle('caisse');
  expect(turned).toBeCloseTo(world.heading, 6);
  for (let i = 0; i < 10; i++) world.drive(0, 1, 1 / 30, false);
  expect(world.angle('caisse')).toBeCloseTo(turned, 6);
});

test('un objet tenu à deux mains ne traverse pas un mur, ni en roulant ni en tournant ; déjà dedans, il en sort', () => {
  const wall: Thing = { id: 'mur', position: [0, 1.3, -1.6], size: [3, 2.6, 0.1], solid: true };
  const run = (thing: Thing) => {
    const world = start([thing, wall]);
    expect(grip(world)).toBe('picked');
    for (let i = 0; i < 90; i++) world.drive(1, 0, 1 / 30, false);
    return world;
  };
  // One hand: the hull stops against the wall, as before. Both: the crate does.
  expect(run(CUBE).player[2]).toBeCloseTo(-1.35, 1);
  const world = run(CRATE);
  expect(where(world, 'caisse')[2] - 0.2).toBeGreaterThan(-1.55 - 1e-6);
  expect(world.player[2]).toBeGreaterThan(-1);
  // Beside the wall, the turn that would swing it in is refused; backing up frees it.
  world.heading = Math.PI / 2;
  goTo(world, -1.3);
  for (let i = 0; i < 60; i++) world.drive(0, -1, 1 / 30, false);
  const stopped = where(world, 'caisse');
  expect(stopped[2]).toBeGreaterThan(-1.55 + 0.1);
  // A crate that starts inside the wall comes out.
  const inside = start([CRATE, wall]);
  grip(inside);
  goTo(inside, -1.2);
  for (let i = 0; i < 60; i++) inside.drive(-1, 0, 1 / 30, false);
  expect(inside.player[2]).toBeGreaterThan(-0.5);
  // What the arms lift it over does not stop it: it goes on the table.
  const over = start([CRATE, table(0.5)], 'humanoid');
  expect(grip(over)).toBe('picked');
  for (let i = 0; i < 90; i++) over.drive(1, 0, 1 / 30, false);
  expect(grip(over)).toBe('placed');
  expect(where(over, 'caisse')[1]).toBeCloseTo(0.7, 6);
});

test('Complexe : le carton de la table basse, et une petite boîte posée à sa place', () => {
  expect(complexeRoom().entities.find(entity => entity.id === TABLE_BOX)).toMatchObject({ grippable: true, mechanism: { type: 'push-block' } });
  const { trainee: _trainee, ...settings } = direct().settings ?? {};
  void _trainee;
  const world = new World(roomSchema.parse({ ...direct(), settings }));
  world.apply({ type: 'arms' });
  const board = world.room.entities.find(entity => entity.id === TABLE)!;
  const front = () => { at(world, 4.62, board.position[2] + board.size[2] / 2 + 0.22, 0); settle(world, 0.2); };
  front();
  // The tall tank's arms are too short for it.
  expect(grip(world, TABLE_BOX)).toBe('empty');
  world.body.mode = 'humanoid';
  expect(grip(world, TABLE_BOX)).toBe('picked');
  at(world, 3, 3, 0);
  settle(world, 0.2);
  expect(grip(world)).toBe('placed');
  world.body.mode = 'tall';
  at(world, SMALL_AT[0] - 0.05, SMALL_AT[1] + 0.35, 0);
  expect(grip(world, SMALL_BOX)).toBe('picked');
  front();
  expect(grip(world)).toBe('placed');
  expect(where(world, SMALL_BOX)[1]).toBeCloseTo(board.position[1] + board.size[1] / 2 + 0.03, 3);
});

test.each(['tall', 'humanoid'] as const)('le modèle porte une boîte de 40 cm devant lui, les mains à ses côtés ; debout, les genoux ne plient pas pour une table, %s', async mode => {
  const bytes = readFileSync(`public/${BETA_ROBOT_FILE}`);
  const gltf = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
  const robot = new BetaRobot(gltf.scene);
  const real = performance.now.bind(performance);
  let clock = 1000;
  performance.now = () => clock;
  try {
    robot.restless(true);
    robot.mode(mode);
    robot.deploy(true);
    robot.snap();
    let lowest = Infinity;
    const hull = (robot as unknown as { chassis: { position: { y: number } } }).chassis;
    const run = (seconds: number) => {
      lowest = Infinity;
      for (let t = 0; t < seconds; t += 0.05) {
        clock += 50;
        robot.update([0, 0, 0], 0, 0);
        robot.crouch(0);
        robot.holdObject(true);
        lowest = Math.min(lowest, hull.position.y);
      }
    };
    run(2);
    const rest = hull.position.y;
    const size: [number, number, number] = [0.4, 0.4, 0.4];
    robot.grip({ kind: 'take', id: 'a', at: [0, 0.2, -0.44], size, by: 'both' });
    run(1.5);
    const held = robot.heldPoint('a')!;
    expect(held[0]).toBeCloseTo(0, 2);
    expect(held[1]).toBeGreaterThan(0.2);
    expect(held[2]).toBeLessThan(-0.35);
    if (mode === 'humanoid') {
      expect(lowest).toBeLessThan(rest - 0.1);
      expect(held[1]).toBeGreaterThan(0.45);
      robot.grip({ kind: 'put', id: 'a', at: [0, 0.8, -0.44], size, by: 'both' });
      run(1.2);
      expect(lowest).toBeGreaterThan(rest - 0.01);
    }
  } finally {
    performance.now = real;
    robot.dispose();
  }
});
