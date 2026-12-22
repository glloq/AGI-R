import { expect, test } from 'vitest';
import { checkFloorPlan, floorPlanRoom, singleRoomPlan } from '../src/content/floor-plan';
import { storeyPlan, withStorey } from '../src/content/floor-plan-storeys';
import { roomsOutOfReach } from '../src/content/level-play-checks';
import { levelReview } from '../src/content/level-review';
import type { FloorPlan } from '../src/content/room';
import { roomBeside } from '../src/content/rooms-in-view';
import { addCore, coreNeeds, coreRectAt, overlapsRooms, type CoreKind } from '../src/content/stair-cores';

const base = () => singleRoomPlan(8, 6, 2.6);
const cored = (kind: CoreKind) => {
  const plan = base();
  const room = plan.rooms[0]!;
  const need = coreNeeds(kind, 'robot');
  // A click inside the room, 30 cm from its east wall.
  const rect = coreRectAt(plan, [room.x + room.width - 0.3, room.z + room.depth / 2], need, '+x');
  const made = addCore(plan, { kind, climber: 'robot', from: 0, to: 1, rect, link: 'passage' });
  if ('reason' in made) throw new Error(made.reason);
  return { plan: made.plan, rect, room };
};
const lifts = (plan: FloorPlan) => new Set((plan.lifts ?? []).flatMap(item => (item.core ? [item.core] : [])));

test('LIENS-12 : un clic dans la pièce pose l’ascenseur de l’autre côté du mur le plus proche', () => {
  const { rect, room } = cored('lift');
  expect(rect.x).toBeCloseTo(room.x + room.width);
  // Anywhere in the room: never refused.
  const need = coreNeeds('lift', 'robot');
  for (const [x, z] of [[0.5, 0.5], [0.1, 0.9], [0.95, 0.05]] as const)
    expect(overlapsRooms(base(), coreRectAt(base(), [room.x + room.width * x, room.z + room.depth * z], need, '+z'))).toBe(false);
});

for (const kind of ['lift', 'landing'] as const) test(`LIENS-12 : une pièce tracée à l’étage contre ${kind === 'lift' ? 'un ascenseur' : 'une cage'} s’ouvre dessus, murs pleins ou non`, () => {
  const { plan, rect } = cored(kind);
  const text = (now: FloorPlan) => levelReview(floorPlanRoom(now, 'essai', 'Essai'));
  // The storey added has nothing yet: to do, not a problem.
  expect(text(plan).filter(item => item.text.includes('Étage 1')).map(item => item.severity)).toEqual(['todo']);
  const made = roomBeside(storeyPlan(plan, 1), [rect.x - 4, rect.z - 1], [rect.x, rect.z + rect.depth + 1], 0.5, 'none', lifts(plan));
  if (!made || 'reason' in made) throw new Error(made?.reason ?? 'no room');
  expect(made.linked).toEqual([]);
  expect(made.cores).toHaveLength(1);
  const whole = withStorey(plan, 1, made.plan);
  expect(checkFloorPlan(whole)).toEqual([]);
  const door = whole.doors.find(item => item.storey === 1);
  // Removing the lift must not take the room with it.
  expect(whole.rooms.find(item => item.id !== plan.rooms[0]!.id && !plan.rooms.some(other => other.id === item.id))?.core).toBeUndefined();
  expect(levelReview(floorPlanRoom(whole, 'essai', 'Essai')).some(item => item.text.includes('Étage 1'))).toBe(false);
  expect(door?.look === 'elevator').toBe(kind === 'lift');
  expect(roomsOutOfReach(floorPlanRoom(whole, 'essai', 'Essai'))).toEqual([]);
});
