import { describe, expect, it } from 'vitest';
import { floorPlanSchema, type FloorPlan } from '../src/content/room';
import { checkFloorPlan, wallAt } from '../src/content/floor-plan';
import { movePileWall } from '../src/content/room-pile';
import { removeWall } from '../src/content/rooms-in-view';
import { openingSpot, openPan, panAt, panKind, panRooms, setPan, wallPans } from '../src/content/wall-pans';

/** Three offices of 4 × 4 m over a corridor of 12 × 3 m, one door in the first. */
const room = (id: string, x: number, z: number, width: number, depth: number) => ({ id, label: id, x, z, width, depth, floor: { material: 'concrete' }, walls: { material: 'plaster' }, ceiling: { material: 'plaster' } });
const plan = (doors: FloorPlan['doors'] = [{ id: 'porte-1', x: 2, z: 4, kind: 'door', width: 0.9, height: 2.1 }] as never): FloorPlan =>
  floorPlanSchema.parse({ version: 1, rooms: [room('a', 0, 0, 4, 4), room('b', 4, 0, 4, 4), room('c', 8, 0, 4, 4), room('couloir', 0, 4, 12, 3)], doors });
const line = (own: FloorPlan) => wallAt(own, 6, 4)!;
const made = <T extends object>(result: T | { reason: string }) => {
  if ('reason' in result) throw new Error(result.reason as string);
  return result as Exclude<T, { reason: string }>;
};

describe('wall pans (PIECES-27)', () => {
  it('cuts the line of a corridor into the wall of each office, its doors with it', () => {
    const own = plan();
    expect(line(own)).toMatchObject({ from: 0, to: 12 });
    expect(wallPans(own, line(own)).map(pan => [pan.from, pan.to, panRooms(pan).map(item => item.id).join('/'), panKind(pan)])).toEqual([
      [0, 4, 'a/couloir', 'door'], [4, 8, 'b/couloir', 'none'], [8, 12, 'c/couloir', 'none']]);
  });
  it('opens a pan where it is clicked, then beside, and says when it is full', () => {
    let own = plan();
    const pan = () => panAt(own, line(own), 7)!;
    expect(openingSpot(pan(), 5, 0.9)).toBe(5);
    expect(openingSpot(pan(), 6.3, 0.9)).toBe(6);
    own = made(openPan(own, pan(), 5, 'passage')).plan;
    expect(panKind(pan())).toBe('passage');
    const more = openingSpot(pan(), 5, 0.9)!;
    expect(more).toBeCloseTo(5.95, 2);
    for (let count = 0; count < 2; count++) own = made(openPan(own, pan(), 5, 'passage')).plan;
    expect(pan().doors).toHaveLength(3);
    expect(openPan(own, pan(), 5, 'passage')).toHaveProperty('reason');
  });
  it('changes every opening of a pan at once, and makes it whole again', () => {
    let own = plan();
    const first = () => panAt(own, line(own), 1)!;
    own = made(setPan(own, first(), 'passage', 2)).plan;
    expect(panKind(first())).toBe('passage');
    expect(own.doors).toHaveLength(1);
    own = made(setPan(own, first(), 'none', 2)).plan;
    expect(own.doors).toHaveLength(0);
    const outside = panAt(own, wallAt(own, 2, 0)!, 2)!;
    expect(made(setPan(own, outside, 'door', 2))).toHaveProperty('plan.doors.length', 1);
    const shut = made(setPan(own, outside, 'door', 2)).plan;
    expect(setPan(shut, panAt(shut, wallAt(shut, 2, 0)!, 2)!, 'passage', 2)).toHaveProperty('reason');
  });
  it('moves one pan: its office grows into the corridor, the others stay', () => {
    const own = plan();
    const moved = made(movePileWall(own, 0, panAt(own, line(own), 6)!, 5)).plan;
    expect(checkFloorPlan(moved)).toEqual([]);
    expect(moved.rooms.find(item => item.id === 'b')).toMatchObject({ depth: 5 });
    expect(moved.rooms.find(item => item.id === 'a')).toMatchObject({ depth: 4 });
    expect(moved.rooms.find(item => item.id === 'couloir')!.parts?.length).toBeGreaterThan(0);
    expect(moved.doors[0]).toMatchObject({ x: 2, z: 4 });
    // Across the whole corridor: it would be cut in two.
    expect(movePileWall(own, 0, panAt(own, line(own), 6)!, 7)).toHaveProperty('reason');
  });
  it('takes one pan away: that office joins the corridor', () => {
    const own = plan();
    expect(removeWall(own, line(own))).toHaveProperty('reason');
    expect(made(removeWall(own, panAt(own, line(own), 6)!)).plan.rooms.map(item => item.id).sort()).toEqual(['a', 'b', 'c']);
  });
});
