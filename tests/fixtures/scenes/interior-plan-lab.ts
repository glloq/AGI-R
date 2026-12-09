import { board, content, demoRoom } from '../../../src/content/demos/demo-kit';
import { ROOM_THEMES } from '../../../src/content/floor-plan-data';
import type { FloorPlanInput, Room } from '../../../src/content/room';

/**
 * « Plan : murs intérieurs » (ADR 0083): what the floor plan builds inside a room without
 * splitting it, and on its outside walls. One hall, 10 × 7 m: an L-shaped interior wall hides a
 * switch, a straight one makes a chicane with it, the six pillar shapes run along the south side. East, a workshop through a passage. On the outside walls, a door and a
 * low passage lead nowhere: a door and a robot flap, shut. The doors show looks of the kit
 * (ADR 0084): a glass sliding door to the workshop, a bricked doorway and a vent outside. The
 * workshop's ceiling lamps are placed one by one, in kit looks (ADR 0085).
 */
export function interiorPlan(): FloorPlanInput {
  const hall = ROOM_THEMES.lab;
  const workshop = ROOM_THEMES.technical;
  return {
    version: 1, height: 2.6, wall: 0.15,
    rooms: [
      { id: 'hall', label: 'Hall', x: -6, z: -3.5, width: 10, depth: 7, theme: 'lab', floor: hall.floor, ceiling: hall.ceiling, walls: hall.walls, lights: true },
      { id: 'atelier', label: 'Atelier', x: 4, z: -3.5, width: 4, depth: 7, theme: 'technical', floor: workshop.floor, ceiling: workshop.ceiling, walls: workshop.walls },
    ],
    doors: [
      { id: 'passage-atelier', x: 4, z: 0, kind: 'passage', width: 1.2 },
      // Looks of the kit (ADR 0084): a glass sliding door that opens; outside, a bricked doorway
      // and a vent, shut; a plain robot flap.
      { id: 'porte-vitree', x: 4, z: -2.5, kind: 'sliding', look: 'glass' },
      { id: 'porte-condamnee', x: -6, z: 0, kind: 'door', look: 'bricked' },
      { id: 'chatiere', x: -3, z: -3.5, kind: 'crawl', width: 0.6, height: 0.55 },
      { id: 'grille', x: -6, z: 2.4, kind: 'crawl', width: 0.6, height: 0.55, look: 'vent' },
    ],
    // The workshop's lamps placed one by one (ADR 0085): two twin tubes along Z, a caged lamp and
    // an industrial pendant over the bench.
    lamps: [
      { id: 'lampe-1', x: 5.2, z: -1.5, look: 'tubes', turn: true },
      { id: 'lampe-2', x: 6.8, z: -1.5, look: 'tubes', turn: true },
      { id: 'lampe-3', x: 6, z: 1.5, look: 'cone' },
      { id: 'lampe-4', x: 6, z: 3, look: 'cage' },
    ],
    partitions: [
      // An L from the north wall: a recess with the switch behind it.
      { id: 'mur-1', points: [[0, -3.5], [0, -1], [2.5, -1]] },
      // A straight wall across the middle of the hall: R-01 goes round it.
      { id: 'mur-2', points: [[-4, 0.5], [-1, 0.5]] },
    ],
    pillars: (['square', 'round', 'base', 'octagon', 'steel', 'industrial'] as const)
      .map((shape, index) => ({ id: `pilier-${shape}`, x: Math.round((-5 + index * 1.4) * 10) / 10, z: 2.4, size: 0.4, shape })),
  };
}

export function interiorPlanLabRoom(): Room {
  return demoRoom(interiorPlan(), 'interior-plan-lab', 'Plan : murs intérieurs', {
    spawn: [-4.5, 0, -1.5],
    entities: room => {
      const { entities, put, add } = content(room);
      // Behind the L (north-east of the hall, x 0..4, z −3.5..−1): the switch to find.
      put('switch', 'switch-l', 'Interrupteur derrière le mur', [2, -2.8]);
      put('lamp', 'lamp-l', 'Voyant', [3, -2.8]);
      add(board('panneau-plan', 'Murs intérieurs', ['Le mur en L et le mur droit sont dessinés', 'dans la pièce : elle reste une seule pièce.', 'L’interrupteur est derrière le L.'], [-1.5, 1.3, -3.42], '+z', 1.6));
      return entities;
    },
    links: [{ from: 'switch-l', to: 'lamp-l' }],
  });
}
