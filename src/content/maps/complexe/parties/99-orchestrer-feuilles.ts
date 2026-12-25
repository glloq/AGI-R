// Complexe, the sheets of Orchestrer (lots ORCH-G, docs/131): R-01 coming into the red room sends a message that
// Bleu answers, so the sheet « Salle rouge » draws a wire from one chain to the other; and an
// author's sheet « Salle rouge et Bleu » gathers the chains of the red room.
// In Orchestrer: Sommaire › Pièces › « Salle rouge », or Sommaire › Feuilles › « Salle rouge et Bleu ».
import type { Room } from '../../../room';
import type { ComplexePart } from '../commun';

export default {
  reactions: [
    { id: 'feuille-rouge-message', label: 'La salle rouge prévient Bleu', group: 'Portes', once: true,
      when: [{ on: 'turns-on', entity: 'rouge-presence' }],
      do: [{ do: 'wait', seconds: 3 }, { do: 'send', message: 'rouge-visitee' }] },
    { id: 'feuille-bleu-repond', label: 'Bleu salue la visite', group: 'Portes', once: true,
      when: [{ on: 'message', message: 'rouge-visitee' }],
      do: [{ do: 'zia', who: 'bleu', text: 'Salle rouge visitée. Pas mal, R-01.', mood: 'proud' }] },
  ],
  finish: (room: Room) => ({
    ...room,
    logicSheets: [...(room.logicSheets ?? []), { id: 'f-salle-rouge', label: 'Salle rouge et Bleu', refs: [
      { at: 'reaction', id: 'bouton-rouge' }, { at: 'reaction', id: 'rouge' },
      { at: 'reaction', id: 'feuille-rouge-message' }, { at: 'reaction', id: 'feuille-bleu-repond' },
    ] }],
  }),
} satisfies ComplexePart;
