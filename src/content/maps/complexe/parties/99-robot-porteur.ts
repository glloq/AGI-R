// Complexe, lot ROBOTS-3 (docs/229, ADR 0301): in the tall hall, a carrier robot takes its orders from a
// button of the north wall. Pressed in turn: it follows R-01, brings the crate to the weight plate, puts it
// back where it was, goes back to its place. Nothing but reactions: « Orchestrer » shows them all.
import { travelling } from '../../../mobile-robots';
import { createPiece } from '../../../pieces';
import type { Entity } from '../../../room';
import { WALL, type ComplexePart } from '../commun';

export const CARRIER_TEST = { robot: 'porteur-hall', crate: 'porteur-caisse', plate: 'porteur-plaque', button: 'porteur-bouton' } as const;
const { robot, crate, plate, button } = CARRIER_TEST;
const says = (text: string) => ({ do: 'say', text, seconds: 3 }) as const;

export default {
  entities: ({ add }) => {
    add({ ...travelling(createPiece({ entities: [] }, 'kit:agv', 2.2, 8.2)), id: robot, label: 'Robot porteur (suit R-01, livre la caisse)', yaw: 1,
      courier: { gap: 0.8, speed: 0.8, load: crate, to: plate } } as Entity);
    add({ ...createPiece({ entities: [] }, 'push-block', 3.4, 7.6), id: crate, label: 'Caisse du robot porteur' });
    add({ ...createPiece({ entities: [] }, 'weight-plate', 4.5, 7.6), id: plate, label: 'Plaque du robot porteur' });
    const call = createPiece({ entities: [] }, 'timed-button', 5.4, 7);
    add({ ...call, id: button, label: 'Bouton du robot porteur', position: [5.4, 0.45, 7 + WALL / 2 + call.size[2] / 2 + 0.001], mechanism: { type: 'timed-button', seconds: 1 } });
  },
  reactions: [
    { id: 'porteur-ordre', label: 'Robot porteur : l’ordre suivant', group: 'Robot porteur', when: [{ on: 'turns-on', entity: button }], rerun: 'restart', do: [
      { do: 'choose', by: 'turn', cases: [
        { steps: [{ do: 'courier', entity: robot, order: 'follow' }, says('Robot porteur : il vous suit.')] },
        { steps: [{ do: 'courier', entity: robot, order: 'carry' }, says('Robot porteur : il livre la caisse sur la plaque.')] },
        { steps: [{ do: 'courier', entity: robot, order: 'carry', to: crate }, says('Robot porteur : il range la caisse.')] },
        { steps: [{ do: 'courier', entity: robot, order: 'return' }, says('Robot porteur : il retourne à sa place.')] },
      ] },
    ] },
    { id: 'porteur-livre', label: 'Robot porteur : la caisse est livrée', group: 'Robot porteur', when: [{ on: 'turns-on', entity: plate }], rerun: 'restart', do: [says('Plaque : la caisse est livrée.')] },
  ],
} satisfies ComplexePart;
