// Complexe, level 1's lot (docs/183, ADR 0255): a button of the red room puts the crate back where it
// started (« Remettre à sa place »), even stuck in a corner, with the message « en fête » and its
// paper confetti in front of the camera.
import { cue } from '../../../../src/content/demos/demo-kit';
import type { ComplexePart } from '../../../../src/content/maps/complexe/commun';

export default {
  entities: ({ put }) => {
    put('timed-button', 'caisse-rappel', 'Bouton « Ranger la caisse »', [9.3, 3.38], { position: [9.3, 0.35, 3.38], mechanism: { type: 'timed-button', seconds: 1 } }, 2);
  },
  reactions: [
    { id: 'caisse-rangee', label: 'Ranger la caisse', group: 'Salle rouge', when: [{ on: 'activated', entity: 'caisse-rappel' }],
      do: [{ do: 'place-block', entity: 'caisse' }, cue('success'), { do: 'say', text: 'Caisse rangée', seconds: 3, style: 'party' }] },
  ],
} satisfies ComplexePart;
