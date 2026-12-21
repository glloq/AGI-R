// Complexe, lot POUSSE-1 (greg 2026-12-21: « si on ajoute un cône de signalisation il devrait pouvoir
// être poussé »): three traffic cones of the kit in the hall, ticked « Poussable par R-01 » with
// their preset (plastic, 2 kg, falls off a ledge). R-01 pushes them on leaving the capsule; they
// turn when pushed off-centre, they never roll (the engine pushes them as boxes).
import { pushPreset } from '../../../push-presets';
import type { ComplexePart } from '../commun';

export const CONES = ['accueil-cone-1', 'accueil-cone-2', 'accueil-cone-3'] as const;

export default {
  entities: ({ put }) => {
    CONES.forEach((id, index) => put('kit:traffic-cone', id, 'Cône de balisage', [2.4 + index * 0.6, 2.2], {
      solid: true, mechanism: { type: 'push-block', weight: 2 }, physics: pushPreset('traffic-cone'),
    }));
  },
} satisfies ComplexePart;
