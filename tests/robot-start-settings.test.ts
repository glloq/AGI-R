// Départ de R-01 réglé dans l'inspecteur (greg 2026-12-11) : directement en mode robot, ou depuis
// la capsule de départ ; le passage de l'un à l'autre garde un document valide et jouable.
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { roomSchema } from '../src/content/room-migrations';
import type { Room } from '../src/content/room';
import { robotStart, startCapsule, withRobotStart } from '../src/apps/robot-settings';
import { World } from '../src/runtime/world';
import { insideCapsule } from '../src/content/capsule';

const fixture = (name: string): Room => roomSchema.parse(JSON.parse(readFileSync(new URL(`./e2e/fixtures/salles/${name}.json`, import.meta.url), 'utf8')));

test('capsule → direct : la capsule devient une station, R-01 part devant sa sortie, hors de la capsule', () => {
  const room = fixture('capsule');
  expect(robotStart(room)).toBe('capsule');
  const direct = roomSchema.parse(withRobotStart(room, 'direct'));
  expect(robotStart(direct)).toBe('direct');
  expect(direct.entities.find(entity => entity.id === 'capsule-depart')?.mechanism).toMatchObject({ type: 'capsule', start: false });
  // Exit towards +Z: the start is in front of it, on the floor.
  expect(direct.spawn[2]).toBeGreaterThan(0.6 + 0.45);
  expect(direct.spawn[0]).toBeCloseTo(0, 2);
  const world = new World(direct);
  expect(world.capsules.start).toBeUndefined();
  expect(insideCapsule(direct.entities.find(entity => entity.id === 'capsule-depart')!, world.player)).toBe(false);
  expect(world.player[2]).toBeCloseTo(direct.spawn[2], 1);
});

test('direct → capsule : une station du niveau devient la capsule de départ, ou une capsule est posée au départ', () => {
  const room = roomSchema.parse(withRobotStart(fixture('capsule'), 'direct'));
  // A capsule of the level is taken again (the first one, or the one asked for).
  const again = roomSchema.parse(withRobotStart(room, 'capsule'));
  expect(startCapsule(again)?.id).toBe('capsule-depart');
  const station = roomSchema.parse(withRobotStart(room, 'capsule', 'capsule-station'));
  expect(startCapsule(station)?.id).toBe('capsule-station');
  expect(station.entities.filter(entity => entity.mechanism?.type === 'capsule' && entity.mechanism.start)).toHaveLength(1);
  // No capsule at all: a new one, where R-01 started, and R-01 starts docked in it.
  const bare: Room = { ...room, spawn: [1.2, 0, -0.8], entities: room.entities.filter(entity => entity.mechanism?.type !== 'capsule') };
  const made = roomSchema.parse(withRobotStart(bare, 'capsule'));
  const capsule = startCapsule(made)!;
  expect(capsule.position[0]).toBeCloseTo(1.2, 3);
  expect(capsule.position[2]).toBeCloseTo(-0.8, 3);
  expect(capsule.position[1]).toBeCloseTo(0.3375, 3);
  const world = new World(made);
  expect(world.capsules.start?.id).toBe(capsule.id);
  expect(world.capsules.starting).toBe('closed');
  // Already from the capsule: nothing changes.
  expect(withRobotStart(made, 'capsule')).toBe(made);
  expect(withRobotStart(bare, 'direct')).toBe(bare);
});
