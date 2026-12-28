import { describe, expect, it } from 'vitest';
import { floorPlanRoom, isNumberedWall, moveRoom, rebuiltByPlan, singleRoomPlan } from '../src/content/floor-plan';
import { carryChildren } from '../src/content/hierarchy';
import type { FloorPlan, Room } from '../src/content/room';

const west = { ...singleRoomPlan(6, 5).rooms[0]!, id: 'ouest', label: 'Ouest', x: 0, z: 0 };
const base: FloorPlan = { ...singleRoomPlan(6, 5), rooms: [west] };
const north = { ...west, id: 'nord', label: 'Nord', x: 0, z: -3.5, depth: 3.5 };

/** A button on the inside of the north wall of « Ouest », hung on that wall as the Lab does. */
function withButton(plan: FloorPlan): Room {
  const room = floorPlanRoom(plan, 'mur', 'Mur');
  const wall = room.entities.find(item => isNumberedWall(item.id) && item.size[0] > item.size[2] && Math.abs(item.position[2]) < 0.2)!;
  const button = { id: 'bouton', label: 'Bouton', position: [2, 0.55, wall.position[2] + wall.size[2] / 2 + 0.025], size: [0.1, 0.1, 0.05], color: '#ffffff', solid: false, parent: wall.id };
  return { ...room, entities: [...room.entities, button as unknown as Room['entities'][number]] };
}
/** The same steps as the Lab's `commitPlan`. */
const redraw = (room: Room, plan: FloorPlan) => carryChildren(room, rebuiltByPlan(room, plan), isNumberedWall);
const buttonOf = (room: Room) => room.entities.find(item => item.id === 'bouton')!;
const wallOf = (room: Room) => room.entities.find(item => item.id === buttonOf(room).parent)!;

describe('an object hung on a wall of the plan', () => {
  const room = withButton(base);
  const at = buttonOf(room).position;

  it('stays on its wall when a room drawn behind it renumbers the walls', () => {
    for (const rooms of [[west, north], [north, west]]) {
      const after = redraw(room, { ...base, rooms });
      expect(buttonOf(after).position).toEqual(at);
      expect(Math.abs(wallOf(after).position[2])).toBeLessThan(0.2);
      expect(wallOf(after).label).toContain('Ouest');
    }
  });

  it('stays in place when its wall gets longer or higher', () => {
    expect(buttonOf(redraw(room, { ...base, rooms: [{ ...west, width: 8 }] })).position).toEqual(at);
    expect(buttonOf(redraw(room, { ...base, rooms: [{ ...west, height: 4 }] })).position).toEqual(at);
  });

  it('follows its room moved, and its wall pushed back', () => {
    const moved = redraw(room, moveRoom(base, 'ouest', 1, 2));
    expect(buttonOf(moved).position).toEqual([at[0] + 1, at[1], expect.closeTo(at[2] + 2, 4)]);
    const pushed = redraw(room, { ...base, rooms: [{ ...west, z: -1, depth: 6 }] });
    expect(buttonOf(pushed).position).toEqual([at[0], at[1], expect.closeTo(at[2] - 1, 4)]);
    expect(wallOf(pushed)).toBeDefined();
  });

  it('is let go when its wall is gone', () => {
    const away = redraw(room, { ...base, rooms: [{ ...west, id: 'loin', label: 'Loin', x: 20, z: 20 }] });
    expect(buttonOf(away).parent).toBeUndefined();
    expect(buttonOf(away).position).toEqual(at);
  });
});
