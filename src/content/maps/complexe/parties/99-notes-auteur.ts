/**
 * Complexe, lot NOTES-1 (docs/234): two notes of the authors in the hall, to see the tool on a real
 * level. One goes along with the low table, one stays where it was put. The game gets neither.
 */
import type { ComplexePart } from '../commun';
import { TABLE } from './99-mains-hauteur';

export const NOTES_TEST = { table: 'note-exemple-table', hall: 'note-exemple-accueil' } as const;

export default {
  finish: room => ({ ...room, authorNotes: [
    { id: NOTES_TEST.table, text: 'Exemple de note posée sur un objet : déplacez la table basse, elle la suit.', at: [4.5, 0.6, 5.3], on: TABLE, author: 'Exemple' },
    { id: NOTES_TEST.hall, text: 'Exemple de note posée au sol. Pendant un test, J en écrit une sous le pointeur de la souris.', at: [1.2, 0.05, 3] },
  ] }),
} satisfies ComplexePart;
