// Complexe, lots CONVOYEURS-1 and 2 (docs/132, greg 2026-12-21 « une usine qui déplace des cubes »):
// a conveyor line laid by points in the hall, along the wall of its mini-games. It starts on the floor (R-01
// can ride it), climbs a slope to 80 cm, turns along the wall of the red and dark doors, then back towards the middle, and drops what
// it carries at its end. Guide bars along its edges. A crate starts on it: watch it go up the slope,
// round both corners, and fall off the end. In the Lab: Outils › Plateformes › Tapis › « convoyeur-hall »,
// (TAPIS-4: the switch on the north wall beside its start runs and stops the whole line, by one wire.)
// drag its points, Page↑ Page↓ on a chosen point, change its dressing (Nu, Grilles, Rebords).
import type { Entity } from '../../../../src/content/room';
import { withConveyorLine, type ConveyorLine } from '../../../../src/content/conveyor-line';
import type { ComplexePart } from '../../../../src/content/maps/complexe/commun';

// Its turn stays a metre off that wall: its legs stop R-01, and must leave the door buttons free.
export const HALL_LINE: ConveyorLine = {
  id: 'convoyeur-hall',
  points: [[4.4, 0.06, 1.5], [5.6, 0.06, 1.5], [7.2, 0.8, 1.5], [7.6, 0.8, 1.5], [7.6, 0.8, 4.4], [6.4, 0.8, 4.4]],
  width: 0.6,
  speed: 0.6,
  sides: 'guide',
};
export const LINE_CRATE = 'caisse-ligne';
export const LINE_SWITCH = 'bouton-convoyeur';

export default {
  entities: ({ add, put }) => {
    put('kit:wall-switch', LINE_SWITCH, 'Marche du convoyeur', [5.2, 0.095], { position: [5.2, 0.35, 0.095], mechanism: { type: 'switch', initial: true } }, 0);
    add({
      id: LINE_CRATE, label: 'Carton de la ligne', position: [4.7, 0.21, 1.5], size: [0.3, 0.3, 0.3], color: '#b58a55', solid: true, model: 'cardboard-box',
      mechanism: { type: 'push-block', weight: 10 },
    } as Entity);
  },
  finish: room => {
    const made = withConveyorLine(room, HALL_LINE);
    if ('reason' in made) throw new Error(`Complexe : ${made.reason}`);
    return { ...made.room, links: [...made.room.links, { from: LINE_SWITCH, to: `${HALL_LINE.id}-1`, input: 'in' }] };
  },
} satisfies ComplexePart;
