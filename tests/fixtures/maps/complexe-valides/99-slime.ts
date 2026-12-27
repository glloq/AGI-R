// Complexe, lots SLIME-1 and SLIME-2 (docs/147): a curious slime asleep in the dark room. The door
// of the room, opened, wakes it, and it strolls between two points; closing the door sends it home,
// where it falls asleep again. It jumps, low or high, as the fancy takes it (SLIME-3),
// and its cannons stun R-01 (SLIME-4). Its sheet (Curieux, Chasseur, Patrouille) and Orchestrer show the rest.
import { createPiece } from '../../../../src/content/pieces';
import type { Entity } from '../../../../src/content/room';
import type { ComplexePart } from '../../../../src/content/maps/complexe/commun';

export const SLIME = 'slime-sombre';
const DOOR = 'plan-door-porte-sombre';
const group = 'Slime de la pièce sombre';

export default {
  entities: ({ add }) => {
    // Out of the way of the duct's mouth (z 6.3) and of the run-up on the oily floor (z 5.25).
    add({ ...createPiece({ entities: [] }, 'slime', 11.3, 4.2), id: SLIME, label: 'Slime curieux', soundReach: 6,
      slime: { temper: 'curious', sight: 3, speed: 0.8, asleep: true, jump: 'random', laser: 'stun', patrol: { points: [[-0.6, 0.5]] } } } as Entity);
  },
  reactions: [
    { id: 'slime-reveil', label: 'La porte sombre s’ouvre : le slime se réveille', group, when: [{ on: 'turns-on', entity: DOOR }], do: [{ do: 'slime', entity: SLIME, order: 'wake' }] },
    { id: 'slime-retour', label: 'La porte sombre se ferme : le slime rentre', group, when: [{ on: 'turns-off', entity: DOOR }], do: [{ do: 'slime', entity: SLIME, order: 'home' }] },
    { id: 'slime-sommeil', label: 'Porte fermée, de retour chez lui : il se rendort', group, when: [{ on: 'slime', entity: SLIME, event: 'home' }], if: { mode: 'all', terms: [{ entity: DOOR, is: false }] }, do: [{ do: 'slime', entity: SLIME, order: 'sleep' }] },
  ],
} satisfies ComplexePart;
