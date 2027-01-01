import { ROOM_THEMES } from '../floor-plan-data';
import type { FloorPlanInput, Room } from '../room';
import { demoRoom } from '../demos/demo-kit';
import { asNewLevel } from '../new-level';

const HEIGHT = 2.8;
const WALL = 0.15;
/** The one room: 8 m by 6 m, its west wall at x 0. */
const WIDTH = 8;
export const DEPTH = 6;

/** The plan of a level of one room only (a lit office, ceiling as a LED panel). */
export function onePlan(id: string, label: string): FloorPlanInput {
  return {
    version: 1, height: HEIGHT, wall: WALL,
    ambience: { level: 0.8, shadows: false },
    rooms: [{
      id, label, x: 0, z: 0, width: WIDTH, depth: DEPTH, theme: 'office', light: 'warm', fixtures: { kind: 'glow' },
      floor: ROOM_THEMES.office.floor, ceiling: ROOM_THEMES.office.ceiling, walls: ROOM_THEMES.office.walls,
    }],
    doors: [],
  };
}

/**
 * « Pièce vide », what the Lab opens on (greg, 2026-12-14): one empty room, R-01 in the middle,
 * ready to build a level from nothing. Not listed in « Charger » (greg, 2027-01-01).
 */
export function videRoom(): Room {
  return asNewLevel(demoRoom(onePlan('piece', 'Pièce'), 'piece-vide', 'Pièce vide', {
    spawn: [WIDTH / 2, 0, DEPTH / 2],
    entities: () => [],
  }));
}
