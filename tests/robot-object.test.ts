// R-01 comme un objet du Lab (greg 2026-12-22) : sa doublure (place, cap, boîte), ce qu'elle devient
// dans le document (départ, `spawnHeading`), la capsule de départ à sa place, le cap au départ en jeu,
// et ses réglages appliqués à la vue d'édition sans nouveau monde.
import { expect, test } from 'vitest';
import { roomSchema } from '../src/content/room-migrations';
import type { Room } from '../src/content/room';
import { createPiece } from '../src/content/pieces';
import { turnEntity } from '../src/content/room-edit';
import { ROBOT_OBJECT, robotObject, robotObjectId, withRobotObject } from '../src/apps/robot-object';
import { tidyHeading } from '../src/apps/robot-settings';
import { World } from '../src/runtime/world';
import { ROBOT_MODES } from '../src/runtime/robot-body';
import { animatedRoom } from './animation-helpers';

const plain = () => roomSchema.parse(animatedRoom({ animations: { clips: [], cameras: [] } }));
const put = (room: Room, change: (item: NonNullable<ReturnType<typeof robotObject>>) => NonNullable<ReturnType<typeof robotObject>>) =>
  withRobotObject({ ...room, entities: [...room.entities, change(robotObject(room)!)] });

test('la doublure posée telle quelle ne change pas le niveau ; déplacée et tournée, elle devient le départ', () => {
  const room = plain();
  expect(robotObjectId(room)).toBe(ROBOT_OBJECT);
  expect(put(room, item => item)).toEqual(room);
  const moved = put(room, item => turnEntity({ ...item, position: [1.5, item.position[1] + 0.4, -2] }, 130));
  expect(moved.spawn).toEqual([1.5, room.spawn[1] + 0.4, -2]);
  expect(moved.spawnHeading).toBe(130);
  expect(moved.entities).toEqual(room.entities);
  // Again from there: the turns add up, back to 0 the field goes.
  expect(robotObject(moved)!.size[1]).toBe(robotObject(room)!.size[1]);
  expect(put(moved, item => turnEntity(item, 90)).spawnHeading).toBe(-140);
  expect('spawnHeading' in put(moved, item => turnEntity(item, -130))).toBe(false);
  expect([tidyHeading(-180), tidyHeading(180), tidyHeading(540), tidyHeading(-0.01), tidyHeading(359)]).toEqual([180, 180, 180, 0, -1]);
});

test('départ en capsule : la capsule est l’objet de R-01', () => {
  const room = plain();
  const capsule = createPiece(room, 'capsule', 0, 0);
  const docked = roomSchema.parse({ ...room, entities: [...room.entities, capsule] });
  expect(robotObject(docked)).toBeUndefined();
  expect(robotObjectId(docked)).toBe(capsule.id);
});

test('en jeu : R-01 part tourné comme dans le Lab, le schéma borne le cap, un ancien niveau part à 0°', () => {
  const room = plain();
  expect(new World(room).heading).toBe(0);
  expect(new World({ ...room, spawnHeading: 90 }).heading).toBeCloseTo(Math.PI / 2, 9);
  expect(roomSchema.safeParse({ ...room, spawnHeading: 200 }).success).toBe(false);
  const world = new World({ ...room, spawnHeading: 90 });
  for (let index = 0; index < 20; index++) world.drive(1, 0, 1 / 30);
  // 90°: towards −X.
  expect(world.player[0]).toBeLessThan(room.spawn[0] - 0.05);
  expect(world.player[2]).toBeCloseTo(room.spawn[2], 2);
});

test('réglages de R-01 dans le Lab : même monde, pose du nouveau mode et batterie tout de suite', () => {
  const room = plain();
  const world = new World({ ...room, spawnHeading: 30 });
  const next = roomSchema.parse({ ...room, spawnHeading: 30, settings: { trainee: true, robotModes: { allowed: ['tall', 'humanoid'], start: 'humanoid' } },
    battery: { capacity: 90, perMetre: 1, perRadian: 0, startPercent: 50 } });
  world.editRobot(next);
  expect(world.body.mode).toBe('humanoid');
  expect(world.body.head).toBe(ROBOT_MODES.humanoid.neck.rest);
  expect(world.body.level).toBeCloseTo(0.5, 9);
  expect(world.straitjacket).toBe(true);
  expect([world.player, world.heading]).toEqual([[...room.spawn], Math.PI / 6]);
  world.editStart([1, 0, 1], undefined, -90);
  expect(world.heading).toBeCloseTo(-Math.PI / 2, 9);
});
