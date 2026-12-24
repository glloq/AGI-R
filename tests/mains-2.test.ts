// Lot MAINS-2 : un objet dans chaque main. G prend avec la main libre, sinon pose le dernier pris ;
// `grip.entity` dit quel objet prendre ou poser.
import { readFileSync } from 'node:fs';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { expect, test } from 'vitest';
import { createClosedRoom } from '../src/content/room-builder';
import { complexeRoom } from '../src/content/maps/complexe';
import { SECOND_BOX } from '../src/content/maps/complexe/parties/99-mains-deux-objets';
import { SMALL_AT, SMALL_BOX } from '../src/content/maps/complexe/parties/99-prise-objets';
import { roomSchema } from '../src/content/room-migrations';
import { BETA_ROBOT_FILE, BetaRobot } from '../src/rendering/robot-beta';
import { actionSpots } from '../src/runtime/action-spots';
import { handSide } from '../src/runtime/robot';
import { World } from '../src/runtime/world';
import type { WorldSnapshot } from '../src/runtime/world-snapshot';
import { at, direct, settle } from './complexe-kit';

type Thing = { id: string; position: [number, number, number]; size: [number, number, number]; mechanism?: unknown };
const small = (id: string, x: number, z = -0.4): Thing => ({ id, position: [x, 0.04, z], size: [0.08, 0.08, 0.08] });
const LEFT = small('gauche', -0.1), RIGHT = small('droite', 0.1);
const WIDE: Thing = { id: 'large', position: [0, 0.06, -0.4], size: [0.2, 0.12, 0.1] };

function room(things: readonly Thing[]) {
  const shell = createClosedRoom('mains', 'Mains', { width: 4, depth: 4, height: 2.6 });
  return {
    ...shell,
    settings: { capabilities: { camera: 'off', projector: 'off' } },
    entities: [...shell.entities, ...things.map(thing => ({ label: thing.id, color: '#d8a45f', solid: false, grippable: true, ...thing }))],
  };
}
const start = (things: readonly Thing[]) => {
  const world = new World(room(things));
  expect(world.apply({ type: 'arms' })).toBe(true);
  return world;
};
const grip = (world: World, entity?: string) => world.apply({ type: 'grip', ...(entity ? { entity } : {}) });
const held = (world: World) => world.heldObjects.map(entity => `${entity.id}:${world.handOf(entity)}`);
const where = (world: World, id: string) => world.position(world.room.entities.find(entity => entity.id === id)!);

test('G prend un objet, puis l’autre avec la main libre, puis pose le dernier pris et enfin le premier', () => {
  const world = start([LEFT, RIGHT]);
  // The nearest first (a tie: the first of the room), with the hand of its side.
  expect(grip(world)).toBe('picked');
  expect(grip(world)).toBe('picked');
  expect(held(world).sort()).toEqual(['droite:R', 'gauche:L']);
  // One on each side of the axis.
  expect(where(world, 'gauche')[0]).toBeCloseTo(-handSide, 6);
  expect(where(world, 'droite')[0]).toBeCloseTo(handSide, 6);
  const [first, last] = world.heldObjects;
  expect(world.heldObject).toBe(last);
  expect(world.gripTarget).toBeUndefined();
  world.step(0, 1, 0.5);
  expect(grip(world)).toBe('placed');
  expect(world.heldObjects).toEqual([first]);
  // The thing just put down is within reach again: G alone would take it back, its own button puts the other down.
  expect(grip(world, first!.id)).toBe('placed');
  expect(world.heldObjects).toEqual([]);
  expect(where(world, 'gauche')[1]).toBeCloseTo(0.04, 6);
});

test('la main libre prend, même du mauvais côté ; un objet large attend deux mains libres', () => {
  const world = start([small('un', 0.05), small('deux', 0.15), { ...WIDE, position: [0, 0.06, -0.55] }]);
  expect(grip(world, 'un')).toBe('picked');
  expect(grip(world, 'deux')).toBe('picked');
  expect(held(world)).toEqual(['un:R', 'deux:L']);
  // Both hands taken: nothing more, whatever the button asked.
  expect(grip(world, 'large')).toBe('empty');
  expect(held(world)).toHaveLength(2);

  const wide = start([WIDE, small('petit', 0, -0.5)]);
  expect(grip(wide, 'large')).toBe('picked');
  expect(held(wide)).toEqual(['large:both']);
  expect(wide.gripTarget).toBeUndefined();
  wide.player[2] = 1;
  expect(grip(wide)).toBe('placed');

  const one = start([small('petit', 0), { ...WIDE, position: [0, 0.06, -0.55] }]);
  expect(grip(one, 'petit')).toBe('picked');
  expect(one.gripTarget).toBeUndefined();
  one.player[2] = 1;
  expect(grip(one)).toBe('placed');
});

test('« Poser » sur chaque objet ; place prise devant, l’objet se pose du côté de sa main', () => {
  const world = start([LEFT, RIGHT]);
  grip(world, 'gauche');
  const spots = () => actionSpots(world, { targets: [], firstPerson: false }).buttons.map(spot => `${spot.act}:${spot.entity.id}`);
  expect(spots()).toEqual(['drop:gauche', 'throw:gauche', 'turn-left:gauche', 'turn-right:gauche', 'grip:droite']);
  grip(world, 'droite');
  expect(spots()).toEqual(['drop:droite', 'drop:gauche', 'throw:droite', 'turn-left:droite', 'turn-right:droite']);
  // The first one down by its own button, on its side; the other stays in hand.
  expect(grip(world, 'gauche')).toBe('placed');
  expect(held(world)).toEqual(['droite:R']);
  expect(where(world, 'gauche')[0]).toBeCloseTo(-handSide, 6);
  expect(grip(world, 'droite')).toBe('placed');

  // Alone in hand it goes straight ahead, unless something lies there that nothing stands on (a round thing of the kit): beside it then.
  const beside = start([small('tenu', 0), { ...small('obstacle', 0, -1), ...{ model: 'plant-cactus' } }]);
  grip(beside);
  beside.player[2] = -0.6;
  expect(grip(beside, 'tenu')).toBe('placed');
  expect(where(beside, 'tenu')[0]).toBeCloseTo(handSide, 6);
});

test('deux pièces optiques en main : R et T tournent la dernière prise, chacune garde son angle', () => {
  const mirror = (id: string, x: number): Thing => ({ ...small(id, x), mechanism: { type: 'mirror', axis: 'y' } });
  const world = start([mirror('m1', -0.1), mirror('m2', 0.1)]);
  grip(world, 'm1');
  grip(world, 'm2');
  expect(world.turning?.id).toBe('m2');
  const before = world.angle('m1');
  expect(world.apply({ type: 'rotate-grip', direction: 1 })).toBe(true);
  expect(world.angle('m2')).toBeCloseTo(Math.PI / 12, 6);
  expect(world.angle('m1')).toBeCloseTo(before, 9);
  // Both turn with the chassis; one put down keeps the angle it had.
  world.heading += 0.3;
  expect(world.angle('m1')).toBeCloseTo(before + 0.3, 6);
  expect(grip(world, 'm1')).toBe('placed');
  world.heading += 0.3;
  expect(world.angle('m1')).toBeCloseTo(before + 0.3, 6);
  expect(world.angle('m2')).toBeCloseTo(Math.PI / 12 + 0.6, 6);
});

test('les deux prises se sauvent et se reprennent ; une sauvegarde impossible est refusée', () => {
  const things = [LEFT, RIGHT];
  const world = start(things);
  grip(world, 'gauche');
  expect(world.snapshot().gripper).not.toHaveProperty('first');
  grip(world, 'droite');
  const saved: WorldSnapshot = JSON.parse(JSON.stringify(world.snapshot()));
  expect(saved.gripper).toMatchObject({ held: 'droite', by: 'R', first: { held: 'gauche', by: 'L' } });
  const again = World.restore(room(things), saved)!;
  expect(held(again)).toEqual(['gauche:L', 'droite:R']);
  expect(JSON.parse(JSON.stringify(again.snapshot()))).toEqual(saved);
  const wrong = (first: object) => World.restore(room(things), { ...saved, gripper: { ...saved.gripper, first: { ...saved.gripper.first!, ...first } } });
  expect(wrong({ by: 'R' })).toBeUndefined();
  expect(wrong({ by: 'both' })).toBeUndefined();
  expect(wrong({ held: 'droite' })).toBeUndefined();
  expect(wrong({ held: 'inconnu' })).toBeUndefined();
});

test('Complexe : les deux petites boîtes, une dans chaque main', () => {
  expect(complexeRoom().entities.length).toBeLessThanOrEqual(242);
  const { trainee: _trainee, ...settings } = direct().settings ?? {};
  void _trainee;
  const world = new World(roomSchema.parse({ ...direct(), settings }));
  world.apply({ type: 'arms' });
  at(world, SMALL_AT[0] + 0.08, SMALL_AT[1] + 0.35, 0);
  settle(world, 0.2);
  expect(grip(world)).toBe('picked');
  expect(grip(world)).toBe('picked');
  expect(held(world).sort()).toEqual([`${SECOND_BOX}:R`, `${SMALL_BOX}:L`].sort());
  for (let i = 0; i < 15; i++) world.step(0, 1, 1 / 30);
  expect(grip(world)).toBe('placed');
  expect(held(world)).toHaveLength(1);
});

test.each(['tall', 'humanoid'] as const)('le modèle tient un objet dans chaque main et en pose un sans lâcher l’autre, %s', async mode => {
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
    const run = (seconds: number) => {
      for (let t = 0; t < seconds; t += 0.05) {
        clock += 50;
        robot.update([0, 0, 0], 0, 0);
        robot.crouch(0);
        robot.holdObject(true);
      }
    };
    run(2);
    const size: [number, number, number] = [0.06, 0.06, 0.06];
    // The second hand starts before the first is back: both gestures go on together.
    robot.grip({ kind: 'take', id: 'a', at: [-0.12, 0.03, -0.35], size, by: 'L' });
    run(0.3);
    robot.grip({ kind: 'take', id: 'b', at: [0.12, 0.03, -0.35], size, by: 'R' });
    expect(robot.heldPoint('b')).toEqual([0.12, 0.03, -0.35]);
    run(1.5);
    const a = robot.heldPoint('a')!, b = robot.heldPoint('b')!;
    expect(a[0]).toBeLessThan(-0.03);
    expect(b[0]).toBeGreaterThan(0.03);
    expect(a[1]).toBeCloseTo(b[1], 2);
    robot.grip({ kind: 'put', id: 'a', at: [-0.15, 0.03, -0.4], size, by: 'L' });
    // Standing, the knees bend for it: the other thing stays ahead of the tracks and off the floor.
    for (let i = 0; i < 24; i++) {
      run(0.04);
      const carried = robot.heldPoint('b')!;
      expect(carried[1]).toBeGreaterThan(0.08);
      expect(carried[2]).toBeLessThan(b[2] + 0.005);
    }
    expect(robot.heldPoint('a')).toBeUndefined();
    const still = robot.heldPoint('b')!;
    for (const axis of [0, 1, 2] as const) expect(still[axis]).toBeCloseTo(b[axis], 3);
    // Folded and up again, the hand that carries holds again.
    robot.mode('compact');
    run(3);
    expect(robot.heldPoint('b')).toBeUndefined();
    robot.mode(mode);
    run(4);
    expect(robot.heldPoint('b')![0]).toBeGreaterThan(0.03);
  } finally {
    performance.now = real;
    robot.dispose();
  }
});
