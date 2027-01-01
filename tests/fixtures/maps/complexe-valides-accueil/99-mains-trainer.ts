// Complexe, lot MAINS-5 (greg 2026-12-24): what is too large for the hands is dragged as well as pushed:
// arms out (R), G in front of the suitcases holds them; R-01 pulls them, turns them, G lets go. (The cones,
// dragged before, are carried since MAINS-9: 99-mains-porter.ts.)
import type { ComplexePart } from '../../../../src/content/maps/complexe/commun';
import { pushPreset } from '../../../../src/content/push-presets';

export const DRAGGED = 'trainer-valises';

export default {
  entities: ({ put }) => {
    put('kit:suitcases', DRAGGED, 'Valises à traîner', [6.8, 2.4], { solid: true, mechanism: { type: 'push-block', weight: 12 }, physics: pushPreset('suitcases'), hold: { how: 'drag' } });
  },
} satisfies ComplexePart;
