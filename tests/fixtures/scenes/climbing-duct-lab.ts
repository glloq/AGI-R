import { board, content, demoRoom } from '../../../src/content/demos/demo-kit';
import { ROOM_THEMES } from '../../../src/content/floor-plan-data';
import type { FloorPlanInput, Room } from '../../../src/content/room';

/**
 * « Plan : conduit d'aération en pente » (PL-14a, docs/57 § 2.3d): three rooms in a row with no
 * door; one lit duct crosses them, climbing by stairs to 50 cm in the first, and going down again
 * by stairs in the last. The low passages open to its height where it crosses the walls.
 */
export function climbingDuctPlan(): FloorPlanInput {
  const look = ROOM_THEMES.technical;
  const room = (id: string, label: string, x: number, width: number) => ({ id, label, x, z: 0, width, depth: 5, theme: 'technical' as const, floor: look.floor, ceiling: look.ceiling, walls: look.walls, lights: true });
  return {
    version: 1, height: 2.6, wall: 0.15,
    rooms: [room('atelier', 'Atelier', -3, 6), room('local', 'Local technique', 3, 4), room('reserve', 'Réserve', 7, 5)],
    doors: [
      { id: 'trou-local', x: 3, z: 1.5, kind: 'crawl', width: 0.6, height: 0.84 },
      { id: 'trou-reserve', x: 7, z: 1.5, kind: 'crawl', width: 0.6, height: 0.84 },
    ],
    ducts: [{ id: 'aeration', points: [[-2, 1.5], [5, 1.5], [11.4, 1.5]], levels: [0, 0.5, 0], look: 'galva', light: true }],
  };
}

export function climbingDuctLabRoom(): Room {
  return demoRoom(climbingDuctPlan(), 'climbing-duct-lab', 'Plan : conduit en pente', {
    spawn: [-2.6, 0, 3.5],
    settings: { robotModes: { allowed: ['compact', 'tall'], start: 'tall' } },
    entities: room => {
      const { entities, put, add } = content(room);
      put('switch', 'interrupteur-reserve', 'Interrupteur de la réserve', [11.4, 4]);
      put('lamp', 'voyant-reserve', 'Voyant de la réserve', [11.4, 4.6]);
      add(board('panneau-pente', 'Conduit en pente', ['Trois pièces, aucune porte.', 'Repliez R-01 (M) :', 'le conduit monte puis redescend.'], [-1.5, 1.3, 0.08], '+z', 1.6));
      return entities;
    },
    links: [{ from: 'interrupteur-reserve', to: 'voyant-reserve' }],
  });
}
