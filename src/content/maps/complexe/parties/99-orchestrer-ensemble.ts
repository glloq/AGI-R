// Complexe, the overview of Orchestrer (ORCH-G6, docs/131): when the red plate is charged, its message
// also reaches the floor of ZIA, where a line tells R-01. The overview draws an arrow
// from « Salle rouge » to « Étage de ZIA » (✉ plaque-chargee). Only while the trap's switch upstairs
// is off: the condition names it, so the chain stands on ZIA's floor.
// In Orchestrer: Sommaire › « Vue d'ensemble ».
import type { ComplexePart } from '../commun';

export default {
  reactions: [
    { id: 'ensemble-zia-ecoute', label: 'L’étage de ZIA entend la plaque', once: true,
      when: [{ on: 'message', message: 'plaque-chargee' }],
      if: { terms: [{ entity: 'zia-interrupteur-piege', is: false }] },
      do: [{ do: 'say', text: 'Là-haut, l’étage de ZIA a entendu la plaque.', seconds: 3 }] },
  ],
} satisfies ComplexePart;
