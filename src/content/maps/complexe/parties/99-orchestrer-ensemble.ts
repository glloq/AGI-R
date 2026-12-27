// Complexe, the overview of Orchestrer (ORCH-G6, docs/131): when R-01 comes into the red room, its message
// also reaches the floor of ZIA, where a line tells R-01. The overview draws an arrow
// from « Salle rouge » to « Étage de ZIA » (✉ rouge-visitee). Only while the exit terminal upstairs
// waits for its code: the condition names it, so the chain stands on ZIA's floor.
// In Orchestrer: Sommaire › « Vue d'ensemble ».
import type { ComplexePart } from '../commun';

export default {
  reactions: [
    { id: 'ensemble-zia-ecoute', label: 'L’étage de ZIA entend la salle rouge', once: true,
      when: [{ on: 'message', message: 'rouge-visitee' }],
      if: { terms: [{ entity: 'terminal', is: false }] },
      do: [{ do: 'say', text: 'Là-haut, l’étage de ZIA t’a entendu entrer.', seconds: 3 }] },
  ],
} satisfies ComplexePart;
