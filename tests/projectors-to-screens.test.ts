import { expect, test } from 'vitest';
import convert from '../src/content/migrations/projectors-to-screens';
import { migrateRoom } from '../src/content/room-migrations';
import { ROOM_SCHEMA_VERSION } from '../src/content/room';

test('migration EC-1 (question 460) : un vidéoprojecteur posé devient un grand écran plat, le haut à la même hauteur', () => {
  const room = convert({
    entities: [
      { id: 'proj', model: 'ceiling-projector', position: [1, 2.2, -3], size: [0.4, 0.5, 0.35], yaw: 1, solid: true },
      { id: 'disque', type: 'photo-projector', position: [0, 1, 0], size: [0.3, 0.3, 0.3] },
      { id: 'retro', model: 'overhead-projector', position: [0, 1, 0], size: [0.4, 0.6, 0.4] },
    ],
  }) as { entities: { id: string; model?: string; position: number[]; size: number[]; yaw?: number }[] };
  const [screen, disk, overhead] = room.entities;
  expect(screen!.model).toBe('video-conference-screen');
  expect(screen!.size).toEqual([1.4, 0.95, 0.12]);
  expect(screen!.position[0]).toBe(1);
  expect(screen!.position[2]).toBe(-3);
  expect(screen!.position[1]! + 0.95 / 2).toBeCloseTo(2.2 + 0.25);
  expect(screen!.yaw).toBe(1);
  expect(disk).toEqual({ id: 'disque', type: 'photo-projector', position: [0, 1, 0], size: [0.3, 0.3, 0.3] });
  expect(overhead!.model).toBe('overhead-projector');
});

test('migration EC-1 : une salle v99 passe à la version courante avec son écran', () => {
  const room = migrateRoom({ schemaVersion: 99, entities: [{ id: 'proj', model: 'ceiling-projector', position: [0, 2.2, 0], size: [0.4, 0.5, 0.35] }] }) as { schemaVersion: number; entities: { model: string }[] };
  expect(room.schemaVersion).toBe(ROOM_SCHEMA_VERSION);
  expect(room.entities[0]!.model).toBe('video-conference-screen');
});
