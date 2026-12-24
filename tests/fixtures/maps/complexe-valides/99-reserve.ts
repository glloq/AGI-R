// Complexe, the sealed store (lot PORTEE-1, docs/157): beside the lift, a fire door whose button asks
// for the maintenance authorisation. Nothing in this level ever gives it: R-01 only gets « Accès
// refusé ». « Exporter pour le jeu » therefore leaves out the room and all it holds, and the export
// window of the Lab says why. The door, its button and the refusal stay: the player sees and uses them.
// To see it change: give the authorisation in any reaction (« mémoriser »), or tick « Garder ».
import { cue, say, turnOn } from '../../../../src/content/demos/demo-kit';
import type { ComplexePart } from '../../../../src/content/maps/complexe/commun';
import { RESERVE } from '../complexe-valides-plan';

export const RESERVE_BUTTON = 'bouton-reserve';
export const RESERVE_PASS = 'autorisation-maintenance';

export default {
  entities({ put }) {
    put('kit:wall-switch', RESERVE_BUTTON, 'Bouton de la réserve', [3.62, 6.905], { position: [3.62, 0.35, 6.905] }, 2);
    // What only this room uses: these models are drawn nowhere else in the level.
    put('kit:ibc-tank', 'reserve-cuve', 'Cuve de la réserve', [1.6, 8.6]);
    put('kit:rain-barrel', 'reserve-fut', 'Fût de la réserve', [2.6, 8.9]);
    put('kit:seed-cabinet', 'reserve-armoire', 'Armoire à graines', [3.2, 8.8]);
  },
  memories: [{ id: RESERVE_PASS, label: 'Autorisation maintenance', kind: 'flag', initial: false }],
  reactions: [
    { id: 'reserve-ouvre', label: 'Réserve : ouvrir avec l’autorisation', group: 'Portes', when: [{ on: 'activated', entity: RESERVE_BUTTON }],
      if: { mode: 'all', terms: [{ memory: RESERVE_PASS, is: true }] }, do: [turnOn(`plan-door-${RESERVE.door}`), say('Réserve ouverte.')] },
    { id: 'reserve-refus', label: 'Réserve : accès refusé', group: 'Portes', when: [{ on: 'activated', entity: RESERVE_BUTTON }],
      if: { mode: 'all', terms: [{ memory: RESERVE_PASS, is: false }] }, do: [cue('error'), say('Accès refusé : autorisation maintenance requise.')] },
  ],
} satisfies ComplexePart;
