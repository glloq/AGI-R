// Complexe, lot POUSSE-1 (greg 2026-12-21: « si on ajoute un cône de signalisation il devrait pouvoir
// être poussé »): three traffic cones of the kit in the hall, ticked « Poussable par R-01 » with
// their preset (plastic, 2 kg, falls off a ledge). R-01 pushes them on leaving the capsule; they
// turn when pushed off-centre, they never roll (the engine pushes them as boxes). The first and the
// third stand side by side (PORTER-3, greg 2026-12-25): R-01 pushes both at once.
import { carried } from '../../../../src/content/maps/complexe/parties/99-mains-porter';
import { pushPreset } from '../../../../src/content/push-presets';
import type { ComplexePart } from '../../../../src/content/maps/complexe/commun';

export const CONES = ['accueil-cone-1', 'accueil-cone-2', 'accueil-cone-3'] as const;

/** Where each stands along the hall (m). */
const PLACES = [3.27, 2.6, 3.6];

export default {
  entities: ({ put }) => {
    CONES.forEach((id, index) => put('kit:traffic-cone', id, 'Cône de balisage', [PLACES[index]!, 2.2], {
      solid: true, mechanism: { type: 'push-block', weight: 2 }, physics: pushPreset('traffic-cone'),
    }));
  },
  // MAINS-9: carried with both hands too.
  finish: room => ({ ...room, entities: room.entities.map(entity => ((CONES as readonly string[]).includes(entity.id) ? carried(entity, 2) : entity)) }),
} satisfies ComplexePart;
