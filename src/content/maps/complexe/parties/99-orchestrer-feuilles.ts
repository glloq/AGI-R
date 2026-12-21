// Complexe, the sheets of Orchestrer (lots ORCH-G, docs/131): the red plate sends a message that
// Rouge answers, so the sheet « Salle rouge » draws a wire from one chain to the other; and an
// author's sheet « Salle rouge et Rouge » gathers the chains of the red room's puzzle.
// In Orchestrer: Sommaire › Pièces › « Salle rouge », or Sommaire › Feuilles › « Salle rouge et Rouge ».
import type { Room } from '../../../room';
import type { ComplexePart } from '../commun';

export default {
  reactions: [
    { id: 'feuille-plaque-message', label: 'La plaque prévient Rouge', group: 'Portes', once: true,
      when: [{ on: 'turns-on', entity: 'plaque-rouge' }],
      do: [{ do: 'wait', seconds: 3 }, { do: 'send', message: 'plaque-chargee' }] },
    { id: 'feuille-rouge-repond', label: 'Rouge salue la plaque', group: 'Portes', once: true,
      when: [{ on: 'message', message: 'plaque-chargee' }],
      do: [{ do: 'zia', who: 'noir', text: 'Plaque chargée. Pas mal, R-01.', mood: 'proud' }] },
  ],
  finish: (room: Room) => ({
    ...room,
    logicSheets: [...(room.logicSheets ?? []), { id: 'f-salle-rouge', label: 'Salle rouge et Rouge', refs: [
      { at: 'reaction', id: 'bouton-rouge' }, { at: 'reaction', id: 'rouge' },
      { at: 'reaction', id: 'feuille-plaque-message' }, { at: 'reaction', id: 'feuille-rouge-repond' },
    ] }],
  }),
} satisfies ComplexePart;
