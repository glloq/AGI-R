// Taille de R-01 dans un niveau (`robotScale`, greg 2026-12-22) : proportions gardées, vraie en jeu
// (corps, yeux, pince, vitesse, passage sous une poutre), capsule de départ qui suit.
import { expect, test } from 'vitest';
import { roomSchema } from '../src/content/room-migrations';
import type { Entity, Room } from '../src/content/room';
import { createPiece } from '../src/content/pieces';
import { resizeRobot, robotFactor, withRobotScale } from '../src/content/robot-scale';
import { robotObject } from '../src/apps/robot-object';
import { withRobotStart } from '../src/apps/robot-settings';
import { World } from '../src/runtime/world';
import { robotDimensions, robotSize } from '../src/runtime/robot';
import { robotSight } from '../src/runtime/photo-sight';
import { suspensionPose } from '../src/runtime/suspension';
import { ROBOT_MODES } from '../src/runtime/robot-body';
import { animatedRoom } from './animation-helpers';

const plain = (extra: Entity[] = []): Room => {
  const room = roomSchema.parse(animatedRoom({ animations: { clips: [], cameras: [] } }));
  return roomSchema.parse({ ...room, spawn: [0, 0, 0], links: [], entities: extra });
};
const solid = (id: string, position: Entity['position'], size: Entity['size']) => ({ id, label: id, position, size, color: '#888888', solid: true }) as Entity;
const forward = (world: World, seconds: number) => { for (let i = 0; i < seconds * 60; i++) world.drive(1, 0, 1 / 60); };

test('sans champ, ou à 1, rien ne change', () => {
  const room = plain();
  expect(robotSize()).toEqual({ scale: 1, ...robotDimensions });
  expect('robotScale' in room).toBe(false);
  expect('robotScale' in withRobotScale({ ...room, robotScale: 1.4 }, 1)).toBe(false);
  expect(withRobotScale(room, 9).robotScale).toBe(2);
  expect(robotFactor({ robotScale: 1.5 }, 3)).toBeCloseTo(4 / 3);
  expect(robotFactor({}, 0.1)).toBe(0.5);
  expect(roomSchema.safeParse({ ...room, robotScale: 3 }).success).toBe(false);
});

test('la doublure et le corps gardent leurs proportions', () => {
  const room = plain();
  const [w, h, d] = robotObject(room)!.size;
  const big = robotObject({ ...room, robotScale: 1.5 })!.size;
  expect(big[0]).toBeCloseTo(w * 1.5, 2);
  expect(big[1]).toBeCloseTo(h * 1.5, 2);
  expect(big[2]).toBeCloseTo(d * 1.5, 2);
  for (const mode of ['tall', 'compact', 'humanoid'] as const) {
    const at = (robotScale?: number) => {
      const world = new World(roomSchema.parse({ ...room, robotScale, settings: { robotModes: { allowed: [mode], start: mode } } }));
      const look = { height: world.body.head, yaw: 0, pitch: 0, roll: 0 } as Parameters<typeof robotSight>[1];
      return { height: world.body.height, eye: robotSight(world, look).eye[1] };
    };
    expect(at(2).height).toBeCloseTo(at().height * 2, 6);
    expect(at(2).eye).toBeCloseTo(at().eye * 2, 6);
    expect(at().height).toBeCloseTo(robotDimensions.height + ROBOT_MODES[mode].neck.rest, 6);
  }
});

test('en jeu : la vitesse suit, un petit R-01 passe sous une poutre et entre deux murs qui arrêtent un grand', () => {
  const beam = solid('beam', [0, 0.45, -1], [3, 0.3, 0.2]);
  const walls = [solid('left', [-1.25, 0.5, -1], [2, 1, 0.2]), solid('right', [1.25, 0.5, -1], [2, 1, 0.2])];
  const z = (room: Room, robotScale: number | undefined, seconds = 4) => {
    const world = new World(roomSchema.parse({ ...room, robotScale }));
    forward(world, seconds);
    return world.player[2];
  };
  expect(z(plain([beam]), undefined)).toBeGreaterThan(-1);
  expect(z(plain([beam]), 0.5)).toBeLessThan(-1.2);
  expect(z(plain(walls), undefined)).toBeLessThan(-1.2);
  expect(z(plain(walls), 1.5)).toBeGreaterThan(-1);
  const pace = (robotScale?: number) => {
    const world = new World(roomSchema.parse({ ...plain(), robotScale }));
    forward(world, 2);
    return Math.abs(world.motion.wheel);
  };
  expect(pace()).toBeCloseTo(robotDimensions.speed, 5);
  expect(pace(2)).toBeCloseTo(robotDimensions.speed * 2, 5);
  expect(pace(0.5)).toBeCloseTo(robotDimensions.speed / 2, 5);
});

test('la pince porte l’objet à la mesure de R-01', () => {
  const item = { ...solid('cube', [0, 0.05, -0.4], [0.08, 0.08, 0.08]), solid: false, grippable: true } as Entity;
  const world = new World(roomSchema.parse({ ...plain([{ ...item, position: [0, 0.05, -0.75] }]), robotScale: 2 }));
  expect(world.toggleGrip()).toBe('picked');
  const held = world.position(world.heldObject!);
  expect(held[2]).toBeCloseTo(-0.8, 5);
  expect(held[1]).toBeCloseTo(0.22, 5);
  expect(new World(plain([{ ...item, position: [0, 0.05, -0.75] }])).toggleGrip()).toBe('empty');
});

test('les chenilles dans le repère du modèle : à plat rien ne penche, un creux deux fois plus profond pour un robot deux fois plus grand', () => {
  const track = (front: number, rear: number) => ({ front, rear });
  const flat = suspensionPose({ left: track(1, 1), right: track(1, 1) }, 1, false, 2);
  expect(flat.chassis).toEqual({ lift: 0, roll: 0, pitch: 0 });
  const one = suspensionPose({ left: track(-0.02, -0.04), right: track(0, 0) }, 0);
  const two = suspensionPose({ left: track(-0.04, -0.08), right: track(0, 0) }, 0, false, 2);
  expect(two.left.lift).toBeCloseTo(one.left.lift);
  expect(two.left.pitch).toBeCloseTo(one.left.pitch);
});

test('la capsule de départ grandit avec R-01, depuis le sol, et le contient toujours', () => {
  const room = plain();
  const docked = roomSchema.parse({ ...room, entities: [createPiece(room, 'capsule', 0, 0)] });
  const grown = resizeRobot(docked, 1.5);
  expect(grown.robotScale).toBe(1.5);
  const [before, after] = [docked.entities[0]!, grown.entities[0]!];
  after.size.forEach((value, axis) => expect(value).toBeCloseTo(before.size[axis]! * 1.5, 3));
  expect(after.position[1] - after.size[1] / 2).toBeCloseTo(before.position[1] - before.size[1] / 2, 4);
  for (const scale of [0.5, 1, 1.5, 2]) {
    const world = new World(roomSchema.parse(resizeRobot(docked, scale)));
    expect(world.body.mode, `taille ${scale}`).toBe(new World(docked).body.mode);
  }
  // A capsule put for a bigger R-01, or a small station it starts in, fits it too.
  const placed = withRobotStart({ ...room, robotScale: 2 }, 'capsule').entities[0]!;
  expect(placed.size[1]).toBeCloseTo(0.96);
  expect(placed.position[1]).toBeCloseTo(0.48);
  const station = { ...room, entities: [createPiece(room, 'capsule-station', 0, 0)], robotScale: 2 } as Room;
  expect(withRobotStart(station, 'capsule').entities[0]!.size[1]).toBeCloseTo(0.96);
});

test('éditeur : la taille changée s’applique au monde affiché', () => {
  const room = plain();
  const world = new World(room);
  world.editRobot({ ...room, robotScale: 1.5 });
  expect(world.size.radius).toBeCloseTo(0.3);
  expect(world.body.height).toBeCloseTo(new World({ ...room, robotScale: 1.5 }).body.height);
  world.editRobot(room);
  expect(world.size.scale).toBe(1);
});
