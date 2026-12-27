// Complexe, validated by greg (docs/178): the crate of the red room to push onto its plate, an
// objective of the level, with the hazard line in front of it and the alert poster.
import { cue, say } from '../../../../src/content/demos/demo-kit';
import type { ComplexePart } from '../../../../src/content/maps/complexe/commun';
import type { Entity } from '../../../../src/content/room';

export default {
  entities: ({ add, put }) => {
    put('push-block', 'caisse', 'Caisse à pousser', [10, 1.4]);
    put('weight-plate', 'plaque-rouge', 'Plaque de la salle rouge', [12.2, 2.2]);
    add({ id: 'alerte-rouge', label: 'Affiche d’alerte', position: [11, 1.5, 3.419], size: [0.42, 0.3, 0.005], color: '#1f2328', solid: false,
      mechanism: { type: 'decal', facing: '-z', content: 'document', document: { title: 'ATTENTION', lines: ['Plaque de charge', 'Caisse seulement'], style: 'alert' }, frame: 'none', clue: false, reveal: 'always' } } as Entity);
  },
  reactions: [
    { id: 'plaque-chargee', label: 'Plaque de la salle rouge', once: true, when: [{ on: 'turns-on', entity: 'plaque-rouge' }], do: [cue('success'), say('Plaque chargée : le terminal de l’étage attend le code.')] },
  ],
  routes: [
    { id: 'ligne-rouge', profile: 'floor-line', color: 'yellow', style: 'hazard', width: 0.12, points: [[11.2, 0.4], [11.2, 3.1]] },
  ],
  finish: room => {
    const steps = [...room.objectives!.steps];
    steps.splice(1, 0, { id: 'plaque', label: 'Charger la plaque de la salle rouge', signal: 'plaque-rouge', expected: true });
    return { ...room, objectives: { ...room.objectives!, steps } };
  },
} satisfies ComplexePart;
