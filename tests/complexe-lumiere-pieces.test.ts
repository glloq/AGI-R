// Lot LUMIERE-PIECE: a room copies the level's light unless it has its own colour or strength.
import { expect, test } from 'vitest';
import { complexeRoom } from '../src/content/maps/complexe';
import { applyFloorPlan, checkFloorPlan, roomLights } from '../src/content/floor-plan';
import { roomTint, ROOM_LIGHT_TINTS } from '../src/content/room-rects';
import { darkTints } from '../src/rendering/room-mask';
import { roomSchema } from '../src/content/room-migrations';
import { gameLevel } from '../src/content/game-export';

test('Complexe : la salle rouge à 130 %, les lampes et l’ambiance suivent, le jeu garde le réglage', () => {
  const room = complexeRoom();
  const plan = room.floorPlan!;
  expect(checkFloorPlan(plan)).toEqual([]);
  const red = plan.rooms.find(item => item.id === 'rouge')!;
  expect(red.lightLevel).toBe(1.3);
  const [r, g, b] = ROOM_LIGHT_TINTS.emergency;
  expect(roomTint(red)).toEqual([r * 1.3, g * 1.3, b * 1.3]);
  const exported = roomSchema.parse(gameLevel(room).room);
  expect(exported.floorPlan?.rooms.find(item => item.id === 'rouge')?.lightLevel).toBe(1.3);
  expect(room.entities.length).toBeLessThanOrEqual(250);
});

test('une pièce sans réglage copie la lumière du niveau ; la force seule la change', () => {
  expect(roomTint({})).toBeUndefined();
  expect(roomTint({ lightLevel: 0.5 })).toEqual([0.5, 0.5, 0.5]);
  // A dark room keeps its dark ambience whatever its strength.
  expect(roomTint({ light: 'dark', lightLevel: 2 })).toEqual([0, 0, 0]);
  const room = complexeRoom();
  const plan = room.floorPlan!;
  const before = roomLights(plan).filter(lamp => lamp.label.includes('Salle rouge'));
  const dimmed = { ...plan, rooms: plan.rooms.map(item => (item.id === 'rouge' ? { ...item, lightLevel: 0.65 } : item)) };
  const after = roomLights(dimmed).filter(lamp => lamp.label.includes('Salle rouge'));
  for (const [index, lamp] of after.entries()) {
    const was = before[index]!.mechanism!;
    const now = lamp.mechanism!;
    if (was.type === 'light' && now.type === 'light') expect(now.intensity).toBeCloseTo(was.intensity / 1.3 * 0.65, 2);
  }
  // A room given only a strength is now tinted (its rectangle joins the mask).
  const plain = { ...plan, rooms: plan.rooms.map(item => (item.id === 'zia' ? { ...item, light: undefined, lightLevel: 0.5 } : item)) };
  expect(darkTints(plain).length).toBeGreaterThan(darkTints({ ...plain, rooms: plain.rooms.map(item => (item.id === 'zia' ? { ...item, lightLevel: undefined } : item)) }).length);
  expect(() => applyFloorPlan(room, dimmed)).not.toThrow();
});
