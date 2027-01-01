// Complexe, lots ROBOTS-3 and 4 (docs/229, docs/232): in the tall hall, a carrier robot takes its orders
// from a button of the north wall. Pressed in turn: it follows R-01 (to ZIA's storey too), brings the crate to
// the weight plate of that storey by the platform lift, puts it back down where it was, goes back to its
// place. Nothing but reactions: « Orchestrer » shows them all.
import { travelling } from '../../../mobile-robots';
import { createPiece } from '../../../pieces';
import type { Entity } from '../../../room';
import { UP, up, WALL, type ComplexePart } from '../commun';

export const CARRIER_TEST = { robot: 'porteur-hall', crate: 'porteur-caisse', plate: 'porteur-plaque', button: 'porteur-bouton', lift: 'porteur-plateforme', rail: 'porteur-garde-corps', gate: 'porteur-barriere' } as const;
const { robot, crate, plate, button, lift, rail, gate } = CARRIER_TEST;
const LIFT = { x: 2.37, z: 7.64, side: 1.1 } as const;
const says = (text: string) => ({ do: 'say', text, seconds: 3 }) as const;

export default {
  entities: ({ add }) => {
    add({ ...travelling(createPiece({ entities: [] }, 'kit:agv', 6.55, 8.5)), id: robot, label: 'Robot porteur (suit R-01, livre la caisse à l’étage)', yaw: 3,
      courier: { gap: 0.8, speed: 0.8, load: crate, to: plate } } as Entity);
    add({ ...createPiece({ entities: [] }, 'push-block', 4.6, 7.6), id: crate, label: 'Caisse du robot porteur' });
    add({ ...up(createPiece({ entities: [] }, 'weight-plate', 1.2, 4.9)), id: plate, label: 'Plaque du robot porteur (étage de ZIA)' });
    const call = createPiece({ entities: [] }, 'timed-button', 5.4, 7);
    add({ ...call, id: button, label: 'Bouton du robot porteur', position: [5.4, 0.45, 7 + WALL / 2 + call.size[2] / 2 + 0.001], mechanism: { type: 'timed-button', seconds: 1 } });
    // Along the balcony of ZIA's storey: it goes where its panel, or a robot, sends it, and comes back down.
    add({ ...createPiece({ entities: [] }, 'lift', LIFT.x, LIFT.z), id: lift, label: 'Plateforme du robot porteur', size: [LIFT.side, 0.06, LIFT.side],
      mechanism: { type: 'elevator', mode: 'auto', travel: UP - 0.06, speed: 0.6, dwell: 3, labels: ['Grand hall', 'Étage de ZIA'], calls: ['', ''], landings: [[], [gate]] } } as Entity);
    // The bar before it on that storey: a landing door of the lift (Arrêts), up only while the platform waits there.
    add({ id: gate, label: 'Barrière de la plateforme (étage de ZIA)', solid: true, color: '#e0b62a', surface: { material: 'hazard' },
      position: [LIFT.x + 0.01, UP + 0.27, 7], size: [1.12, 0.14, 0.08], mechanism: { type: 'door', travel: [0, 1, 0], swing: { hinge: '-x', toward: '+y' }, seconds: 0.8 } } as unknown as Entity);
    add({ id: rail, label: 'Garde-corps · Balcon de ZIA', solid: true, castShadow: false, color: '#c9a227', surface: { material: 'plaster', tint: '#c9a227' },
      position: [1.17, UP + 0.5, 7 + WALL / 2 + 0.025], size: [1.24, 1, 0.05], colliders: [
        ...[0.08, 0.31, 0.54, 0.77, 0.96].map(at => ({ min: [0, at, 0], max: [1, at + 0.04, 1] })), ...[0, 0.48, 0.96].map(at => ({ min: [at, 0, 0], max: [at + 0.04, 1, 1] }))] } as unknown as Entity);
  },
  reactions: [
    { id: 'porteur-ordre', label: 'Robot porteur : l’ordre suivant', group: 'Robot porteur', when: [{ on: 'turns-on', entity: button }], rerun: 'restart', do: [
      { do: 'choose', by: 'turn', cases: [
        { steps: [{ do: 'courier', entity: robot, order: 'follow' }, says('Robot porteur : il vous suit, même à l’étage.')] },
        { steps: [{ do: 'courier', entity: robot, order: 'carry' }, says('Robot porteur : il monte la caisse à l’étage de ZIA.')] },
        { steps: [{ do: 'courier', entity: robot, order: 'carry', to: crate }, says('Robot porteur : il redescend la caisse.')] },
        { steps: [{ do: 'courier', entity: robot, order: 'return' }, says('Robot porteur : il retourne à sa place.')] },
      ] },
    ] },
    { id: 'porteur-livre', label: 'Robot porteur : la caisse est livrée', group: 'Robot porteur', when: [{ on: 'turns-on', entity: plate }], rerun: 'restart', do: [says('Étage de ZIA : la caisse est livrée.')] },
  ],
} satisfies ComplexePart;
