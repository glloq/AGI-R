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
  complexe: { steps: [['interrupteur-couloir', true], ['disjoncteur', true], ['plaque-sas', true], ['terminal', true]], order: 'any', manual: 'Vérifier les cinq éclairages (chaud, néons froids au couloir et au sas, pénombre, secours rouge clignotant, noir complet), le passage d’une pièce à l’autre aux portes, le câble rouge qui s’allume avec le disjoncteur, le néon défectueux du couloir, le conduit de l’accueil qui mène à la réserve noire sans rien laisser voir, et le code au sol qui n’apparaît que sous la lampe du robot.' },
  noir: { steps: [['interrupteur-quai', true], ['capteur', true], ['terminal', true]], order: 'sequence', manual: 'Vérifier que rien n’est éclairé sans la lampe du robot, que les commandes gardent leur lueur, que le câble jaune s’allume et guide jusqu’à la salle des pompes, et que le code au mur n’apparaît que sous la lampe.' },
};
