// Complexe, lots CONVOYEURS-1 and 2 (docs/132, greg 2026-12-21 « une usine qui déplace des cubes »):
// a conveyor line laid by points in the hall, along the wall of its mini-games. It starts on the floor (R-01
// can ride it), climbs a slope to 80 cm, turns along the wall of the red and dark doors, then back towards the middle, and drops what
// it carries at its end. Guide bars along its edges. A crate starts on it: watch it go up the slope,
// round both corners, and fall off the end. In the Lab: Outils › Plateformes › Tapis roulants › « convoyeur-hall »,
// drag its points, Page↑ Page↓ on a chosen point, change its dressing (Nu, Grilles, Rebords).
import type { Entity } from '../../../room';
import { withConveyorLine, type ConveyorLine } from '../../../conveyor-line';
import type { ComplexePart } from '../commun';

export const HALL_LINE: ConveyorLine = {
  id: 'convoyeur-hall',
  points: [[4.4, 0.06, 1.5], [5.6, 0.06, 1.5], [7.2, 0.8, 1.5], [8.4, 0.8, 1.5], [8.4, 0.8, 4.4], [6.4, 0.8, 4.4]],
  width: 0.6,
  speed: 0.6,
  sides: 'guide',
};
export const LINE_CRATE = 'caisse-ligne';

export default {
  entities: ({ add }) => {
    add({
      id: LINE_CRATE, label: 'Carton de la ligne', position: [4.7, 0.21, 1.5], size: [0.3, 0.3, 0.3], color: '#b58a55', solid: true, model: 'cardboard-box',
      mechanism: { type: 'push-block', weight: 10 },
    } as Entity);
  },
  finish: room => {
    const made = withConveyorLine(room, HALL_LINE);
    if ('reason' in made) throw new Error(`Complexe : ${made.reason}`);
    return made.room;
  },
} satisfies ComplexePart;
