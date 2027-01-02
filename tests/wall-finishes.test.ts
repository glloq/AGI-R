import { describe, expect, it } from 'vitest';
import { floorPlanEntities, moveWall, wallRuns } from '../src/content/floor-plan';
import { splitRoom } from '../src/content/floor-plan-ops';
import { removeWall } from '../src/content/rooms-in-view';
import { copyRoom } from '../src/content/room-copy';
import { floorPlanSchema, type FloorPlan } from '../src/content/room';
import { ownFinish, ownWalls, roomWallAt, roomWalls, withoutWallFinishes, withWallFinish } from '../src/content/wall-finishes';

const finish = (material: string) => ({ material });
const room = (id: string, x: number, z: number, width: number, depth: number, walls = 'plaster', more = {}) =>
  ({ id, label: id, x, z, width, depth, floor: finish('concrete'), ceiling: finish('panels'), walls: finish(walls), ...more });
const plan = (rooms: unknown[], more = {}) => floorPlanSchema.parse({ version: 1, rooms, doors: [], ...more });
const BRICK = finish('brick') as FloorPlan['rooms'][number]['walls'];
const by = (whole: FloorPlan, id: string) => whole.rooms.find(item => item.id === id)!;
const give = (whole: FloorPlan, id: string, side: 'north' | 'south' | 'west' | 'east', rank = 0) =>
  ({ ...whole, rooms: whole.rooms.map(item => item.id === id ? withWallFinish(item, { side, rank }, BRICK) : item) });
/** The materials a wall, lintel included, shows on one face. */
const seen = (whole: FloorPlan, label: string, face: string) => [...new Set(floorPlanEntities(whole).filter(item => item.label === label).map(item => (item.surface as { faces?: Record<string, { material: string }> }).faces?.[face]?.material))];

describe('covering of one wall (PIECES-32)', () => {
  const two = plan([room('a', 0, 0, 4, 4), room('b', 4, 0, 4, 4, 'tiles')], { doors: [{ id: 'd', x: 4, z: 2, width: 1, height: 2, kind: 'passage' }] });

  it('is on one side of the wall only, over its opening too', () => {
    const made = give(two, 'a', 'east');
    for (const label of ['Mur · a / b', 'Linteau · a / b']) {
      expect(seen(made, label, 'west')).toEqual(['brick']);
      expect(seen(made, label, 'east')).toEqual(['tiles']);
    }
    expect(new Set([...seen(made, 'Mur · a', 'east'), ...seen(made, 'Mur · a', 'south'), ...seen(made, 'Mur · a', 'north')])).not.toContain('brick');
    // Each side keeps its own.
    const both = { ...made, rooms: made.rooms.map(item => item.id === 'b' ? withWallFinish(item, { side: 'west', rank: 0 }, finish('wood') as never) : item) };
    expect(seen(both, 'Mur · a / b', 'west')).toEqual(['brick']);
    expect(seen(both, 'Mur · a / b', 'east')).toEqual(['wood']);
  });

  it('changes nothing of a plan without any, and goes back to the room’s', () => {
    const back = give(two, 'a', 'east').rooms.map(withoutWallFinishes);
    expect(back).toEqual(two.rooms);
    expect(withWallFinish(by(give(two, 'a', 'east'), 'a'), { side: 'east', rank: 0 }, undefined)).toEqual(by(two, 'a'));
  });

  it('follows its wall moved, and its room copied', () => {
    const made = give(two, 'a', 'east');
    const run = wallRuns(made).find(item => item.axis === 'z' && item.line === 4)!;
    const moved = moveWall(made, run, 5);
    expect(by(moved, 'a').width).toBe(5);
    expect(seen(moved, 'Mur · a / b', 'west')).toEqual(['brick']);
    const copied = copyRoom(made, 'a');
    expect('plan' in copied && copied.plan.rooms.filter(item => ownWalls(item) === 1)).toHaveLength(2);
  });

  it('names the walls of an L one by one', () => {
    const l = plan([room('l', 0, 0, 4, 4, 'plaster', { parts: [{ x: 4, z: 2, width: 3, depth: 2 }] })]);
    expect(roomWalls(by(l, 'l'), 'north').map(item => item.line)).toEqual([0, 2]);
    expect(roomWalls(by(l, 'l'), 'east').map(item => item.line)).toEqual([4, 7]);
    expect(roomWalls(by(l, 'l'), 'south')).toHaveLength(1);
    expect(roomWallAt(by(l, 'l'), 'east', 4)?.rank).toBe(0);
    const brick = floorPlanEntities(give(l, 'l', 'east', 1)).filter(item => JSON.stringify(item.surface ?? '').includes('"west":{"material":"brick"'));
    expect(brick.map(item => item.position[0])).toEqual([7]);
  });

  it('a piece of the wall pulled out keeps it', () => {
    const made = give(plan([room('a', 0, 0, 8, 4), room('b', 0, -4, 4, 4), room('c', 4, -4, 4, 4)]), 'a', 'north');
    const moved = moveWall(made, { axis: 'x', line: 0, from: 4, to: 8 }, -1);
    expect(roomWalls(by(moved, 'a'), 'north').map(wall => ownFinish(by(moved, 'a'), wall)?.material)).toEqual(['brick', 'brick']);
  });

  it('a room divided keeps it on the old wall, the new wall takes the room’s', () => {
    const cut = splitRoom(give(plan([room('a', 0, 0, 8, 4)]), 'a', 'east'), 'a', 'x', 4);
    expect(cut.rooms.map(item => [item.x, ownWalls(item)])).toEqual([[0, 0], [4, 1]]);
    const north = splitRoom(give(plan([room('a', 0, 0, 8, 4)]), 'a', 'north'), 'a', 'x', 4);
    expect(north.rooms.map(ownWalls)).toEqual([1, 1]);
    const joined = removeWall(north, wallRuns(north).find(item => item.axis === 'z' && item.line === 4)!);
    expect('plan' in joined && joined.plan.rooms.map(ownWalls)).toEqual([1]);
  });

  it('goes up a tall room', () => {
    const tall = give(plan([room('h', 0, 0, 4, 4, 'plaster', { height: 5.6 })], { storeys: [{ label: 'Bas', height: 2.6 }, { label: 'Haut', height: 2.6 }] }), 'h', 'east');
    const east = floorPlanEntities(tall).filter(item => item.structure === 'wall' && item.position[0] === 4);
    expect(Math.max(...east.map(item => item.position[1] + item.size[1] / 2))).toBeGreaterThan(5);
    expect(east.every(item => JSON.stringify(item.surface).includes('"west":{"material":"brick"'))).toBe(true);
  });
});
