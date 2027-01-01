// Complexe, lots ACT-1 and ACT-2 (greg 2026-12-21): the actuators of « Actionneurs » drawn again, on
// the hall's west wall between the poster and the capsule, low enough for R-01. The lever, the
// crank and the selector turn their handle alone (the plate stays on the wall); the card reader
// came with its card, which lies on the floor in front of it: take the card (E), bring it to the
// slot (E), the reader lights. A foot pedal (ACT-4) lies on the floor before the lever. The switch of ZIA's storey, the red room's weight plate and the
// lift's call buttons already wear their new look.
import { createPiece } from '../../../../src/content/pieces';
import { rotateEntity } from '../../../../src/content/room-edit';
import type { Entity } from '../../../../src/content/room';
import { WALL, type ComplexePart } from '../../../../src/content/maps/complexe/commun';

export const ACTUATOR_WALL = { lever: 'act-levier', crank: 'act-manivelle', selector: 'act-selecteur', reader: 'act-lecteur', card: 'act-carte', pedal: 'act-pedale' } as const;

/** A control on the west wall, its front to the hall, its centre `y` above the floor at `z`. */
export function onWestWall(choice: string, id: string, label: string, z: number, y: number): Entity {
  const turned = rotateEntity(createPiece({ entities: [] }, choice, 0, z), 1);
  const x = WALL / 2 + turned.size[0] / 2 + 0.001;
  return { ...turned, id, label, position: [x, y, z] };
}

export default {
  entities: ({ add }) => {
    add(onWestWall('lever', ACTUATOR_WALL.lever, 'Levier mural (ACT-2)', 2.45, 0.42));
    add(onWestWall('crank', ACTUATOR_WALL.crank, 'Manivelle murale (ACT-2)', 2.8, 0.4));
    add(onWestWall('selector', ACTUATOR_WALL.selector, 'Sélecteur rotatif (ACT-2)', 3.12, 0.4));
    const reader = onWestWall('kit:card-reader', ACTUATOR_WALL.reader, 'Lecteur de carte à fente (ACT-1)', 3.4, 0.4);
    add({ ...reader, mechanism: { type: 'socket', item: ACTUATOR_WALL.card } });
    const card = createPiece({ entities: [] }, 'kit:access-card', 0.75, 3.4);
    add({ ...card, id: ACTUATOR_WALL.card, label: 'Carte d’accès du lecteur (ACT-1)' });
    // Lot ACT-4: a foot pedal on the floor before the lever, pressed while R-01 stands on it.
    const pedal = createPiece({ entities: [] }, 'kit:foot-pedal', 1.1, 2.6);
    add({ ...pedal, id: ACTUATOR_WALL.pedal, label: 'Pédale au sol (ACT-4)' });
  },
  // LIENS-5 (docs/140): each control does something one can see, so « À vérifier » has nothing to say of them.
  reactions: [
    { id: 'essai-levier', label: 'Levier mural essayé', group: 'Commandes d’essai', when: [{ on: 'changes', entity: ACTUATOR_WALL.lever }], do: [{ do: 'say', text: 'Levier : un autre cran.', seconds: 2 }], rerun: 'restart' },
    { id: 'essai-manivelle', label: 'Manivelle murale essayée', group: 'Commandes d’essai', when: [{ on: 'changes', entity: ACTUATOR_WALL.crank }], do: [{ do: 'say', text: 'Manivelle : un tour de plus.', seconds: 2 }], rerun: 'restart' },
    { id: 'essai-selecteur', label: 'Sélecteur rotatif essayé', group: 'Commandes d’essai', when: [{ on: 'changes', entity: ACTUATOR_WALL.selector }], do: [{ do: 'say', text: 'Sélecteur : une autre position.', seconds: 2 }], rerun: 'restart' },
    { id: 'essai-pedale', label: 'Pédale au sol essayée', group: 'Commandes d’essai', when: [{ on: 'turns-on', entity: ACTUATOR_WALL.pedal }], do: [{ do: 'say', text: 'Pédale : R-01 appuie dessus.', seconds: 2 }], rerun: 'restart' },
  ],
} satisfies ComplexePart;
