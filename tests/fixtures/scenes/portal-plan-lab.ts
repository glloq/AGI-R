import { board, content, demoRoom } from '../../../src/content/demos/demo-kit';
import { ROOM_THEMES } from '../../../src/content/floor-plan-data';
import type { FloorPlanInput, Room } from '../../../src/content/room';

/**
 * « Plan : conduits jumeaux » (PL-11, docs/57 § 2.3): a hall and a vault with no way between
 * them. In each, a duct of the same shape: down, a bend, three metres across, a bend, down again.
 * Halfway across the hall's duct, R-01 is carried to the same place in the vault's duct without
 * seeing it; the way back works too. Both rooms are alike (style, size, lamps) and both ducts sit
 * at the same place in them: past a bend R-01 sees a little of the room, and a difference would
 * show.
 * A switch in the vault lights its lamp.
 */
export function portalPlan(): FloorPlanInput {
  const hall = ROOM_THEMES.lab;
  return {
    version: 1, height: 2.6, wall: 0.15,
    rooms: [
      { id: 'hall', label: 'Hall', x: -4, z: 0, width: 8, depth: 6, theme: 'lab', floor: hall.floor, ceiling: hall.ceiling, walls: hall.walls, lights: true },
      { id: 'coffre', label: 'Coffre', x: -4, z: -6, width: 8, depth: 6, theme: 'lab', floor: hall.floor, ceiling: hall.ceiling, walls: hall.walls, lights: true },
    ],
    doors: [],
    ducts: [
      { id: 'conduit-hall', points: [[-3.5, 4.5], [-3.5, 3], [-0.5, 3], [-0.5, 1]] },
      { id: 'conduit-coffre', points: [[-3.5, -1.5], [-3.5, -3], [-0.5, -3], [-0.5, -5]] },
    ],
    portals: [{ id: 'teleport-1', from: 'conduit-hall', to: 'conduit-coffre', both: true }],
  };
}

export function portalPlanLabRoom(): Room {
  return demoRoom(portalPlan(), 'portal-plan-lab', 'Plan : conduits jumeaux', {
    spawn: [2, 0, 4.6],
    settings: { robotModes: { allowed: ['compact', 'tall'], start: 'tall' } },
    entities: room => {
      const { entities, put, add } = content(room);
      put('switch', 'interrupteur-coffre', 'Interrupteur du coffre', [2.5, -5.2]);
      put('lamp', 'voyant-coffre', 'Voyant du coffre', [3.1, -5.2]);
      add(board('panneau-jumeaux', 'Conduits jumeaux', ['Le coffre n’a pas de porte.', 'M : R-01 se replie ;', 'le conduit mène plus loin qu’il ne semble.'], [1.5, 1.3, 5.92], '-z', 1.6));
      return entities;
    },
    links: [{ from: 'interrupteur-coffre', to: 'voyant-coffre' }],
  });
}
