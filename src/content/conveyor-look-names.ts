/** Names of the belt designs in the Lab (lot TAPIS-2), apart so that the game does not carry them. */
import type { BeltDesign } from './conveyor-look';

export const BELT_LOOKS: readonly (readonly [BeltDesign, string, string])[] = [
  ['chevron', 'Chevrons', 'Caoutchouc à chevrons : le sens se lit d’un coup d’œil'],
  ['ribs', 'Nervuré', 'Caoutchouc à nervures, deux filets de couleur sur les bords'],
  ['slats', 'Lattes', 'Lattes d’acier rivetées, bords de sécurité'],
  ['rollers', 'Rouleaux', 'Rouleaux d’acier qui tournent vraiment'],
  ['links', 'Maille', 'Maillons de plastique ajourés, comme en agroalimentaire'],
  ['arrows', 'Flèches', 'Flèches lumineuses, visibles dans le noir'],
];
