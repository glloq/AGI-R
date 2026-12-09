import { board, content, demoRoom } from '../../../src/content/demos/demo-kit';
import { ROOM_THEMES } from '../../../src/content/floor-plan-data';
import type { FloorPlanInput, Room } from '../../../src/content/room';

/**
 * « Plan : conduits par dehors » (PL-10d, docs/57 § 2.3d): a workshop and a store 2 m apart, with
 * no door, joined by two ducts that run outside the rooms. One straight across the gap, lit; one
 * out through the workshop's north wall, along it outside, and back in through the store's. Each
 * wall they cross has only a hole of the duct's size (a low passage, no flap: the duct is behind).
 */
export function outsideDuctPlan(): FloorPlanInput {
  const look = ROOM_THEMES.technical;
  return {
    version: 1, height: 2.6, wall: 0.15,
    rooms: [
      { id: 'atelier', label: 'Atelier', x: -5, z: 0, width: 5, depth: 5, theme: 'technical', floor: look.floor, ceiling: look.ceiling, walls: look.walls, lights: true },
      { id: 'reserve', label: 'Réserve', x: 2, z: 0, width: 4, depth: 5, theme: 'technical', floor: look.floor, ceiling: look.ceiling, walls: look.walls, lights: true },
    ],
    doors: [
      { id: 'trou-est', x: 0, z: 3.5, kind: 'crawl', width: 0.6, height: 0.34 },
      { id: 'trou-ouest', x: 2, z: 3.5, kind: 'crawl', width: 0.6, height: 0.34 },
      { id: 'trou-nord-atelier', x: -2, z: 0, kind: 'crawl', width: 0.6, height: 0.34 },
      { id: 'trou-nord-reserve', x: 4, z: 0, kind: 'crawl', width: 0.6, height: 0.34 },
    ],
    ducts: [
      { id: 'conduit-droit', points: [[-1.5, 3.5], [3.5, 3.5]], look: 'galva', light: true },
      { id: 'conduit-dehors', points: [[-2, 1.5], [-2, -1.5], [4, -1.5], [4, 1.5]] },
    ],
  };
}

export function outsideDuctLabRoom(): Room {
  return demoRoom(outsideDuctPlan(), 'outside-duct-lab', 'Plan : conduits par dehors', {
    spawn: [-3.5, 0, 2.5],
    settings: { robotModes: { allowed: ['compact', 'tall'], start: 'tall' } },
    entities: room => {
      const { entities, put, add } = content(room);
      put('switch', 'interrupteur-reserve', 'Interrupteur de la réserve', [5.4, 2.5]);
      put('lamp', 'voyant-reserve', 'Voyant de la réserve', [5.4, 4.4]);
      add(board('panneau-dehors', 'Conduits par dehors', ['La réserve n’a pas de porte.', 'Repliez R-01 (M) :', 'un conduit droit, un par le nord.'], [-3.5, 1.3, 0.08], '+z', 1.6));
      return entities;
    },
    links: [{ from: 'interrupteur-reserve', to: 'voyant-reserve' }],
  });
}
