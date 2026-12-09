import { board, content, demoRoom } from '../../../src/content/demos/demo-kit';
import { ROOM_THEMES } from '../../../src/content/floor-plan-data';
import type { FloorPlanInput, Room } from '../../../src/content/room';

/**
 * « Plan : conduit de ventilation » (PL-10, docs/57 § 2.2): a hall and a closed local room, joined
 * only by a duct on the floor through a low passage. The duct's mouth in the hall is shut by a
 * hatch that a switch opens. The duct is too low for R-01 standing: the player folds it up
 * (compact mode, M) to get in. Inside, the view is R-01's own; out in the local room, the view
 * of before comes back, and R-01 stays folded until the player stands it up.
 */
export function ductPlan(): FloorPlanInput {
  const hall = ROOM_THEMES.lab;
  const local = ROOM_THEMES.technical;
  return {
    version: 1, height: 2.6, wall: 0.15,
    rooms: [
      { id: 'hall', label: 'Hall', x: -3, z: 0, width: 6, depth: 6, theme: 'lab', floor: hall.floor, ceiling: hall.ceiling, walls: hall.walls, lights: true },
      { id: 'local', label: 'Local technique', x: -3, z: -4, width: 6, depth: 4, theme: 'technical', floor: local.floor, ceiling: local.ceiling, walls: local.walls, lights: true },
    ],
    doors: [{ id: 'passage-conduit', x: 0, z: 0, kind: 'crawl', width: 0.6, height: 0.5 }],
    ducts: [{ id: 'conduit-1', points: [[0, 3], [0, -2]], hatch: [true, false] }],
  };
}

export function ductPlanLabRoom(): Room {
  return demoRoom(ductPlan(), 'duct-plan-lab', 'Plan : conduit de ventilation', {
    spawn: [0, 0, 4.6],
    settings: { robotModes: { allowed: ['compact', 'tall'], start: 'tall' } },
    entities: room => {
      const { entities, put, add } = content(room);
      put('switch', 'interrupteur-trappe', 'Ouvre la trappe du conduit', [1.5, 4]);
      put('switch', 'interrupteur-local', 'Interrupteur du local', [1.8, -3.2]);
      put('lamp', 'voyant-local', 'Voyant du local', [2.4, -3.2]);
      add(board('panneau-conduit', 'Conduit de ventilation', ['L’interrupteur ouvre la trappe.', 'M : R-01 se replie pour entrer ;', 'dedans, il regarde par ses yeux.'], [-1.5, 1.3, 5.92], '-z', 1.6));
      return entities;
    },
    links: [{ from: 'interrupteur-trappe', to: 'plan-duct-conduit-1-hatch-1' }, { from: 'interrupteur-local', to: 'voyant-local' }],
  });
}
