/*
 * JEUX-4 (docs/188): the controls of each mini-game, as the window's card shows them. `keys`: rows
 * of keyboard caps (separated by spaces) and what they do; `touch`: the same for a finger; `pad`:
 * the window draws arrow buttons for a finger, `extra` one more button (its key, its word).
 * Loaded with the window, never in the game's first download.
 */
import type { MiniGameId } from './mini-games';

export interface MiniGameControls {
  readonly keys: readonly (readonly [keys: string, words: string])[];
  readonly touch: string;
  readonly pad?: true;
  readonly extra?: readonly [key: string, words: string];
}

const BOARD = '← ↑ ↓ →';

export const MINI_GAME_CONTROLS: Readonly<Record<MiniGameId, MiniGameControls>> = {
  interlock: { keys: [['Clic', 'tourner une plaque'], ['Clic droit', 'sens inverse'], [BOARD, 'choisir un axe'], ['Espace', 'tourner'], ['R', 'inverser le sens'], ['U', 'annuler'], ['T', 'plan cible'], ['H', 'indice']], touch: 'Toucher une plaque ou un axe. Utiliser +90°, −90°, Plan, Annuler ou Indice sous le plateau.' },
  'black-box': { keys: [['A B C', 'changer les entrées'], ['Entrée', 'sonder'], ['↑ ↓', 'choisir une règle'], ['Espace', 'valider la règle']], touch: 'Toucher les entrées, « Sonder », puis une règle et « Valider ».' },
  'fault-finder': { keys: [[BOARD, 'choisir un module'], ['Entrée', 'mesurer'], ['Espace', 'accuser']], touch: 'Toucher un module, puis « Mesurer » ou « Accuser ».' },
  microcode: { keys: [['↑', 'avancer'], ['← →', 'tourner'], ['⌫', 'retirer'], ['S', 'lire un pas'], ['Entrée', 'exécuter']], touch: 'Toucher les ordres à droite, puis « Exécuter ».' },
  synchronizer: { keys: [['↑ ↓', 'choisir une ligne'], ['← →', 'la décaler'], ['Entrée', 'tester']], touch: 'Toucher − et + sur chaque ligne, puis « Tester ».' },
  beams: { keys: [['Clic', 'retourner un miroir'], [BOARD, 'choisir'], ['Entrée', 'retourner']], touch: 'Toucher un miroir pour le retourner.' },
  'relay-bench': { keys: [['Clic', 'changer un contact'], ['← →', 'choisir'], ['Espace', 'changer'], ['Entrée', 'valider']], touch: 'Toucher un contact pour le changer, puis « Valider ».' },
  'inspection-cms': { keys: [['Clic', 'réparer une puce'], [BOARD, 'choisir'], ['Entrée', 'réparer']], touch: 'Toucher chaque puce mal montée.' },
  'factory-flow': { keys: [['↑ ↓', 'choisir une ligne'], ['Q', 'changer le quai'], ['D', 'décaler le colis'], ['Entrée', 'lancer']], touch: 'Toucher un quai ou un délai pour le changer, puis « Lancer ».' },
  classifier: { keys: [['A', 'accepter'], ['R', 'refuser'], ['Entrée', 'pièce suivante']], touch: 'Toucher « Accepter » ou « Refuser ».' },
  target: { keys: [['Clic', 'toucher la cible'], ['1 … 9', 'viser une zone'], ['Espace', 'tirer']], touch: 'Toucher chaque cible allumée.' },
  pairs: { keys: [['Clic', 'retourner une carte'], [BOARD, 'choisir'], ['Espace', 'retourner']], touch: 'Toucher une carte pour la retourner.' },
  lights: { keys: [['Clic', 'basculer'], [BOARD, 'choisir'], ['Espace', 'basculer']], touch: 'Toucher un interrupteur pour le basculer.' },
  sliding: { keys: [['Clic', 'glisser une tuile'], [BOARD, 'choisir'], ['Espace', 'glisser']], touch: 'Toucher une tuile à côté de la case vide.' },
  pipes: { keys: [['Clic', 'tourner un tuyau'], [BOARD, 'choisir'], ['Espace', 'tourner']], touch: 'Toucher un tuyau pour le tourner.' },
  sequence: { keys: [['1 2 3 4', 'jouer un voyant'], ['Clic', 'jouer un voyant']], touch: 'Toucher les voyants dans le même ordre.' },
  crates: { keys: [[BOARD, 'avancer et pousser'], ['U', 'annuler un coup']], touch: 'Flèches à l’écran pour avancer et pousser.', pad: true, extra: ['u', 'Annuler'] },
  crossing: { keys: [[BOARD, 'avancer d’une case']], touch: 'Flèches à l’écran : une case par appui.', pad: true },
  maze: { keys: [[BOARD, 'avancer (rester appuyé)']], touch: 'Flèches à l’écran, rester appuyé pour continuer.', pad: true },
  snake: { keys: [[BOARD, 'tourner']], touch: 'Flèches à l’écran pour tourner.', pad: true },
  tunnel: { keys: [['Espace', 'remonter'], ['Clic', 'remonter']], touch: 'Toucher l’écran pour remonter.' },
  dodge: { keys: [['← →', 'se déplacer'], ['Souris', 'se déplacer']], touch: 'Glisser le doigt de gauche à droite.' },
  paddle: { keys: [['↑ ↓', 'bouger la raquette'], ['Souris', 'bouger la raquette']], touch: 'Glisser le doigt de haut en bas.' },
  bricks: { keys: [['← →', 'bouger la raquette'], ['Souris', 'bouger la raquette'], ['Espace', 'lancer la balle']], touch: 'Glisser le doigt, toucher pour lancer la balle.' },
  wheels: { keys: [['← →', 'choisir une molette'], ['↑ ↓', 'la tourner'], ['Entrée', 'valider']], touch: 'Toucher le haut ou le bas d’une molette, puis « Valider ».' },
  shooter: { keys: [['Clic', 'tirer sur un drone'], ['1 … 5', 'choisir une ligne'], ['Espace', 'tirer']], touch: 'Toucher un drone pour l’abattre.' },
  rhythm: { keys: [['1 2 3', 'jouer une note'], ['J K L', 'jouer une note']], touch: 'Toucher la colonne quand la note arrive sur la ligne.' },
  detector: { keys: [['Clic', 'ouvrir'], ['Clic droit', 'marquer une fuite'], [BOARD, 'choisir'], ['Espace', 'ouvrir'], ['F', 'marquer']], touch: 'Toucher une case pour l’ouvrir. Le bandeau du haut passe en mode « marquer ».' },
};
