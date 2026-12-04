import type { RobotAction } from './schema';

/**
 * Names of what an animation does, as both workshops of the Studio say them (« Animer » in its
 * panes, « Automatiser » in the state of a controller while the level plays).
 */
export const robotActionLabels: Readonly<Record<RobotAction['do'], string>> = {
  goto: 'Aller à un point', turn: 'S’orienter', look: 'Tourner la tête', head: 'Monter ou baisser la tête', jump: 'Sauter', lamp: 'Lampe', interact: 'Actionner un objet',
  grip: 'Pince (saisir ou poser)', react: 'Réaction',
};
