import type { animationCues, RobotAction } from './schema';

/**
 * Names of what an animation does, as both workshops of the Studio say them (« Animer » in its
 * panes, « Orchestrer » in the state of a controller while the level plays).
 */
export const robotActionLabels: Readonly<Record<RobotAction['do'], string>> = {
  goto: 'Aller à un point', turn: 'S’orienter', look: 'Tourner la tête', head: 'Monter ou baisser la tête', jump: 'Sauter', lamp: 'Lampe', interact: 'Actionner un objet',
  grip: 'Pince (saisir ou poser)', react: 'Réaction', gesture: 'Geste', straitjacket: 'Camisole du stagiaire', 'jacket-tug': 'Camisole tirée sans succès', 'jacket-take': 'Camisole prise par une pièce', 'jacket-drop': 'Camisole lâchée', arms: 'Bras (sortir ou ranger)', carried: 'Porté : tourner',
};

/** Sound cues, as an author hears them (the names of `animationCues` are those of the audio files). */
export const cueLabels: Readonly<Record<(typeof animationCues)[number], string>> = {
  click: 'clic', 'door-open': 'porte qui s’ouvre', 'door-close': 'porte qui se ferme', unlock: 'déverrouillage', success: 'réussite', error: 'erreur', thud: 'choc sourd',
  insert: 'insertion', lift: 'levage', detect: 'détection', shutter: 'obturateur', lamp: 'lampe', hop: 'saut',
};
