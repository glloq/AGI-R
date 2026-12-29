/**
 * Complexe, lot NOTES-1 (docs/234): two notes of the authors in the hall, to see the tool on a real
 * level. One goes along with the toy, one stays where it was put. The game gets neither.
 */
import type { ComplexePart } from '../commun';
import { Z_PET_AT, Z_PET_TEST } from './99-z-pet';

export const NOTES_TEST = { pet: 'note-exemple-jouet', hall: 'note-exemple-accueil' } as const;

export default {
  finish: room => ({ ...room, authorNotes: [
    { id: NOTES_TEST.pet, text: 'Exemple de note posée sur un objet : déplacez le jouet, elle le suit.', at: [Z_PET_AT[0], 0.5, Z_PET_AT[1]], on: Z_PET_TEST.pet, author: 'Exemple' },
    { id: NOTES_TEST.hall, text: 'Exemple de note posée au sol. Pendant un test, J en écrit une sous le pointeur de la souris.', at: [1.2, 0.05, 3] },
  ] }),
} satisfies ComplexePart;
