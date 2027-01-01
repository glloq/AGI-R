// Complexe, lot TETE-1 (greg 2026-12-28): a button high on the hall's west wall, over the selector.
// A box in each hand (G, G), in the tall tank (2), E: R-01's hands being full, its head goes and
// presses it, its neck leaning and its telescopic ram coming out.
import type { ComplexePart } from '../../../../src/content/maps/complexe/commun';
import { onWestWall } from './99-actionneurs';

export const HEAD_BUTTON = 'tete-bouton';

export default {
  entities: ({ add }) => {
    add({ ...onWestWall('timed-button', HEAD_BUTTON, 'Bouton haut, à la tête (TETE-1)', 3.26, 0.6), mechanism: { type: 'timed-button', seconds: 2 } });
  },
  reactions: [
    { id: 'essai-tete', label: 'Bouton haut essayé', group: 'Commandes d’essai', when: [{ on: 'turns-on', entity: HEAD_BUTTON }], do: [{ do: 'say', text: 'Bouton haut : touché.', seconds: 2 }], rerun: 'restart' },
  ],
} satisfies ComplexePart;
