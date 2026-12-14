// Complexe, the red room (emergency light): the crate to push onto the plate, its pipes and its alert poster.
import { cue, say } from '../../../demos/demo-kit';
import { HEIGHT, on, type ComplexePart } from '../commun';
import type { Entity } from '../../../room';

export default {
  entities: ({ add, put }) => {
    // Red room (emergency light): the crate and its plate.
    put('push-block', 'caisse', 'Caisse à pousser', [10, 1.4]);
    put('weight-plate', 'plaque-rouge', 'Plaque de la salle rouge', [12.2, 2.2]);
    add({ id: 'alerte-rouge', label: 'Affiche d’alerte', position: [11, 1.5, 3.419], size: [0.42, 0.3, 0.005], color: '#1f2328', solid: false,
      mechanism: { type: 'decal', facing: '-z', content: 'document', document: { title: 'ATTENTION', lines: ['Plaque de charge', 'Caisse seulement'], style: 'alert' }, frame: 'none', clue: false, reveal: 'always' } } as Entity);
  },
  reactions: [
    { id: 'rouge', label: 'Plaque de la salle rouge', once: true, when: [{ on: 'turns-on', entity: 'plaque-rouge' }], do: [cue('success'), say('Plaque chargée : le terminal de l’étage attend le code.')] },
  ],
  routes: [
    // The hazard line in front of the plate.
    { id: 'ligne-rouge', profile: 'floor-line', color: 'yellow', style: 'hazard', width: 0.12, points: [[11.2, 0.4], [11.2, 3.1]] },
    // Pipes of the red room along its north wall with clamps; one solid on the floor (12 cm): R-01 and the crate go round it.
    { id: 'rouge-1', profile: 'pipe', color: 'red', radius: 0.04, clamps: true, points: [on.north(9.4, 0.7, 0, 0.04), on.north(12.6, 0.7, 0, 0.04), on.north(12.6, HEIGHT - 0.3, 0, 0.04)] },
    { id: 'tuyau-sol', profile: 'pipe', color: 'yellow', radius: 0.06, clamps: true, solid: true, points: [on.floor(12.85 - 0.06, 3, 0.06), on.floor(10, 3, 0.06)] },
  ],
} satisfies ComplexePart;
