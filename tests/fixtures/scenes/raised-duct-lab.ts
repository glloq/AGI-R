import { board, content, demoRoom } from '../../../src/content/demos/demo-kit';
import { ROOM_THEMES } from '../../../src/content/floor-plan-data';
import type { FloorPlanInput, Room } from '../../../src/content/room';

/**
 * « Plan : conduits surélevés » (PL-10b-2, docs/57 § 2.3b): a workshop and a store with no door
 * between them, joined by two ducts laid above the floor. One at 50 cm, 34 cm high inside, with
 * stairs at its mouths (R-01 folds up); one at 25 cm, 45 cm high, with ramps (R-01 passes
 * standing). A switch in the store lights its lamp.
 */
export function raisedDuctPlan(): FloorPlanInput {
  const look = ROOM_THEMES.technical;
  return {
    version: 1, height: 2.6, wall: 0.15,
    rooms: [
      { id: 'atelier', label: 'Atelier', x: -4, z: 0, width: 5, depth: 5, theme: 'technical', floor: look.floor, ceiling: look.ceiling, walls: look.walls, lights: true },
      { id: 'reserve', label: 'Réserve', x: 1, z: 0, width: 4, depth: 5, theme: 'technical', floor: look.floor, ceiling: look.ceiling, walls: look.walls, lights: true },
    ],
    doors: [
      { id: 'passage-marches', x: 1, z: 1.5, kind: 'crawl', width: 0.6, height: 0.84 },
      { id: 'passage-rampe', x: 1, z: 3.5, kind: 'crawl', width: 0.6, height: 0.7 },
    ],
    ducts: [
      { id: 'conduit-marches', points: [[-1.5, 1.5], [3, 1.5]], elevation: 0.5, look: 'galva', light: true },
      { id: 'conduit-rampe', points: [[-1.5, 3.5], [3, 3.5]], height: 0.45, elevation: 0.25, look: 'painted' },
    ],
  };
}

export function raisedDuctLabRoom(): Room {
  return demoRoom(raisedDuctPlan(), 'raised-duct-lab', 'Plan : conduits surélevés', {
    spawn: [-3, 0, 2.5],
    settings: { robotModes: { allowed: ['compact', 'tall'], start: 'tall' } },
    entities: room => {
      const { entities, put, add } = content(room);
      put('switch', 'interrupteur-reserve', 'Interrupteur de la réserve', [4.4, 0.6]);
      put('lamp', 'voyant-reserve', 'Voyant de la réserve', [4.4, 4.4]);
      add(board('panneau-sureleves', 'Conduits surélevés', ['La réserve n’a pas de porte.', 'Marches : repliez R-01 (M).', 'Rampe : il passe debout.'], [-1.5, 1.3, 0.08], '+z', 1.6));
      return entities;
    },
    links: [{ from: 'interrupteur-reserve', to: 'voyant-reserve' }],
  });
}
