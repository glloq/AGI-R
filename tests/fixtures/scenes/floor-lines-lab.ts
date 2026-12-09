import { board, content, demoRoom } from '../../../src/content/demos/demo-kit';
import { ROOM_THEMES } from '../../../src/content/floor-plan-data';
import type { Entity, FloorPlanInput, Room } from '../../../src/content/room';

type Box = [number, number];

/** A box given by its extents on X, Y and Z. */
const box = (id: string, label: string, x: Box, y: Box, z: Box, color: string, extra: Partial<Entity> = {}): Entity => ({
  id, label, position: [(x[0] + x[1]) / 2, (y[0] + y[1]) / 2, (z[0] + z[1]) / 2], size: [x[1] - x[0], y[1] - y[0], z[1] - z[0]], color, solid: true, ...extra,
} as Entity);

/** Two rooms through a passage: a workshop with a ramp, a landing and stairs; a quay. */
function plan(): FloorPlanInput {
  const workshop = ROOM_THEMES.technical;
  const quay = ROOM_THEMES.storage;
  return {
    version: 1, height: 2.6, wall: 0.15,
    rooms: [
      { id: 'atelier', label: 'Atelier', x: -6, z: -3, width: 8, depth: 6, theme: 'technical', floor: workshop.floor, ceiling: workshop.ceiling, walls: workshop.walls, lights: true },
      { id: 'quai', label: 'Quai', x: 2, z: -3, width: 6, depth: 6, theme: 'storage', floor: quay.floor, ceiling: quay.ceiling, walls: quay.walls, lights: true },
    ],
    doors: [{ id: 'passage', x: 2, z: 0, kind: 'passage', width: 1.2 }],
  };
}

/**
 * « Lignes au sol » (docs/54, lot L0): the qualification scene of floor lines. Every colour and
 * style of the palette, arrows, a line that climbs a ramp, crosses a landing and goes down stairs
 * before passing through the doorway, one that goes round a bench (by hand until L2) and under a
 * chair (small furniture is never avoided), a hazard band round a machine. One draw for them all.
 * The yellow line leads to the switch of the quay, which lights its lamp: the objective of the scene.
 * On its way it crosses a floor hatch, opened by a plate beside the start: the piece of line on the
 * lid opens with it (lot L3, one more draw).
 */
export function floorLinesLabRoom(): Room {
  return demoRoom(plan(), 'floor-lines-lab', 'Lignes au sol', {
    spawn: [-5, 0, -0.6],
    entities: room => {
      const { entities, add, put } = content(room);
      // At the end of the yellow line, in the quay: the switch that lights the lamp beside it.
      put('switch', 'interrupteur-quai', 'Interrupteur au bout de la ligne jaune', [6.3, 0.4]);
      put('lamp', 'voyant-quai', 'Voyant', [6.3, -0.6]);
      // Beside the start, a plate that opens the floor hatch on the yellow line (lot L3).
      put('plate', 'plaque-trappe', 'Plaque : ouvre la trappe', [-5.2, 0]);
      add(
        // Ramp rising east onto a landing 30 cm high, then stairs down to the floor (risers of 6 cm).
        { id: 'rampe', label: 'Rampe', position: [-2, 0.15, -2], size: [2, 0.3, 1], color: '#8a9aa3', solid: false, shape: 'ramp', slope: '+x' } as Entity,
        box('palier', 'Palier', [-1, 0], [0, 0.3], [-2.5, -1.5], '#6f8794', { surface: { material: 'tread-plate', tint: '#8a979e' } }),
        { id: 'escalier', label: 'Escalier', position: [0.4, 0.15, -2], size: [0.8, 0.3, 1], color: '#8a9aa3', solid: false, shape: 'stairs', slope: '-x' } as Entity,
        box('etabli', 'Établi', [-3.8, -2.2], [0, 0.9], [1.15, 1.85], '#8b6a45'),
        box('armoire', 'Armoire', [0, 1], [0, 1.8], [2.2, 2.7], '#5d6b73'),
        box('chaise', 'Chaise', [-4.72, -4.28], [0, 0.85], [0.28, 0.72], '#2f4858'),
        box('machine', 'Machine', [3.6, 6.4], [0, 1.4], [1.5, 2.6], '#4b5a3a'),
        // A floor hatch on the yellow line: its piece of line is painted on the lid and opens with it.
        { id: 'trappe', label: 'Trappe de sol', position: [-4, 0.02, -2], size: [0.8, 0.04, 0.8], color: '#7d8790', solid: true, model: 'floor-hatch',
          mechanism: { type: 'door', travel: [0, 0, 0], swing: { hinge: '-z', toward: '+y' } } } as Entity,
        board('panneau-lignes', 'Lignes au sol', [
          'Suivez la ligne jaune : rampe, palier, escalier,',
          'porte, puis l’interrupteur du quai.',
          'Blanc : autour de l’établi, sous la chaise.',
          'Hachuré : autour de la machine.',
          'Plaque au départ : la trappe s’ouvre, sa ligne avec.',
        ], [-4, 1.3, -2.92], '+z', 1.8),
      );
      return entities;
    },
    links: [{ from: 'interrupteur-quai', to: 'voyant-quai' }, { from: 'plaque-trappe', to: 'trappe' }],
    routes: [
      { id: 'circulation', profile: 'floor-line', color: 'yellow', arrows: 'forward', points: [[-5, -2], [1.5, -2], [1.5, 0], [6, 0]] },
      { id: 'tour-etabli', profile: 'floor-line', color: 'white', style: 'dashed', points: [[-5.5, 0.5], [-1.8, 0.5], [-1.8, 2.7]] },
      { id: 'machine', profile: 'floor-line', color: 'yellow', style: 'hazard', width: 0.12, points: [[3.2, 2.9], [3.2, 1.1], [6.8, 1.1], [6.8, 2.9]] },
      { id: 'sortie', profile: 'floor-line', color: 'green', style: 'double', arrows: 'both', points: [[2.5, -2.4], [7.5, -2.4]] },
      { id: 'arret', profile: 'floor-line', color: 'red', width: 0.12, points: [[6.6, -1.2], [6.6, 0.8]] },
      { id: 'robot', profile: 'floor-line', color: 'blue', width: 0.05, points: [[-5.5, 2.6], [-4.2, 2.6]] },
      { id: 'danger', profile: 'floor-line', color: 'orange', arrows: 'forward', points: [[4, -1.6], [4, -0.6]] },
    ],
  });
}
