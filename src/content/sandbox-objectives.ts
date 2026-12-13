import type { ExpectedSignal } from '../core/sandbox-check';
import type { Room } from './room';

export interface SandboxObjective {
  readonly steps: readonly ExpectedSignal[];
  /** `any`: the steps in any order (a demo whose objectives say so); in sequence otherwise. */
  readonly order?: 'sequence' | 'any';
  readonly manual?: string;
}

/**
 * The objectives of a Lab entry in the form a room document carries them (`room.objectives`,
 * docs/engine/19): the scenes of the Lab are given theirs when they are loaded, so that the Lab
 * follows them and an export keeps them.
 */
export function labObjectives(key: string): NonNullable<Room['objectives']> | undefined {
  const objective = sandboxObjectives[key];
  return objective && {
    order: objective.order ?? 'sequence',
    steps: objective.steps.map(([signal, expected], index) => ({ id: `etape-${index + 1}`, signal, expected })),
    ...(objective.manual ? { note: objective.manual } : {}),
  };
}

/** `room` with the objectives of the Lab entry `key`, when it has some and the room none of its own. */
export function withLabObjectives(key: string, room: unknown): unknown {
  const objectives = labObjectives(key);
  if (!objectives || !room || typeof room !== 'object' || 'objectives' in room) return room;
  return { ...room, objectives };
}

export const sandboxObjectives: Readonly<Record<string, SandboxObjective>> = {
  complexe: { steps: [['bouton-rouge', true], ['plaque-rouge', true], ['bouton-sombre', true], ['terminal', true]], order: 'any', manual: 'Vérifier le départ dans la capsule ouverte devant (démarrage de R-01 : écran noir, point lumineux, lignes d’amorçage, coins verts, icônes une à une, robot bloqué moins de 4 s ; puis sortie, tête relevée), les trois éclairages du rez-de-chaussée (chaud, secours rouge clignotant, noir complet), les deux portes ouvertes à la main (E sur leur bouton), le câble rouge qui s’allume avec le bouton, la caisse sur la plaque, le code au sol sous la lampe, la cage à tapis vers l’étage de ZIA, ses sauts, pièges et tremplin, puis le terminal et la sortie.' },
  noir: { steps: [['interrupteur-quai', true], ['capteur', true], ['terminal', true]], order: 'sequence', manual: 'Vérifier que rien n’est éclairé sans la lampe du robot, que les commandes gardent leur lueur, que le câble jaune s’allume et guide jusqu’à la salle des pompes, et que le code au mur n’apparaît que sous la lampe.' },
};
