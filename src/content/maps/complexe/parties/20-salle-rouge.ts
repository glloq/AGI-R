// Complexe, the red room (emergency light): emptied of what greg validated (docs/178: the crate and its
// plate, the components table, the waving arm), it keeps its light and its pipes, and holds the puzzle
// tables to judge (62-tables-enigme.ts). R-01 coming in is
// what ZIA, Bleu and Orchestrer's sheets listen to, a detection zone in place of the plate.
import { say } from '../../../demos/demo-kit';
import { HEIGHT, on, type ComplexePart } from '../commun';

export const RED_ROOM = 'rouge-presence';

export default {
  entities: ({ put }) => {
    put('zone', RED_ROOM, 'R-01 dans la salle rouge', [11, 1.75], { position: [11, 0.5, 1.75], size: [2.6, 1, 2.6] });
  },
  reactions: [
    { id: 'rouge', label: 'R-01 entre dans la salle rouge', once: true, when: [{ on: 'turns-on', entity: RED_ROOM }], do: [say('Des tables d’énigme : [E] pour en monter une. Le code de sortie est dans la pièce sombre, juste à côté.')] },
  ],
  routes: [
    // Pipes of the red room along its north wall with clamps; one solid on the floor (12 cm), along the south wall.
    { id: 'rouge-1', profile: 'pipe', color: 'red', radius: 0.04, clamps: true, points: [on.north(9.4, 0.7, 0, 0.04), on.north(12.6, 0.7, 0, 0.04), on.north(12.6, HEIGHT - 0.3, 0, 0.04)] },
    { id: 'tuyau-sol', profile: 'pipe', color: 'yellow', radius: 0.06, clamps: true, solid: true, points: [on.floor(12.85 - 0.06, 3.35, 0.06), on.floor(10, 3.35, 0.06)] },
  ],
} satisfies ComplexePart;
