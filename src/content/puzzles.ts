/*
 * Lots E-1 to E-6 (docs/73): the puzzles of « Énigmes » in the « Outils » tab. Each card places a
 * puzzle already wired to its door (prefabs of the Lab); its parts keep their own sheets.
 */
import type { Entity, Room } from './room';

/**
 * E-1 (greg answer 136: the clue stands by the keypad): when the code of a keypad changes, the
 * notes of its group that show the old code show the new one.
 */
export function clueUpdates(room: Pick<Room, 'entities'>, keypad: Entity, before: string, after: string): { id: string; text: string }[] {
  if (!keypad.assembly || !before || before === after) return [];
  return room.entities.flatMap(entity => {
    const mechanism = entity.mechanism;
    if (entity.assembly !== keypad.assembly || mechanism?.type !== 'decal' || mechanism.content !== 'text' || !mechanism.text?.includes(before)) return [];
    return [{ id: entity.id, text: mechanism.text.split(before).join(after) }];
  });
}

/** What a part of a puzzle asks, on one line of the list. */
export function puzzleWords(entity: Pick<Entity, 'mechanism'>): string | undefined {
  const mechanism = entity.mechanism;
  if (mechanism?.type === 'terminal') return `Code ${mechanism.answers[0] ?? ''}`.trim();
  if (mechanism?.type === 'sequence') return `Ordre ${mechanism.steps.map(step => step.toUpperCase()).join(' · ')}`;
  if (mechanism?.type === 'weight-plate') return `Poids ${String(mechanism.threshold).replace('.', ',')} kg ou plus`;
  if (mechanism?.type === 'light-sensor') return mechanism.robotLamp ? 'S’allume à la lampe de R-01' : 'S’allume à la lumière';
  if (mechanism?.type === 'gear') return 'Engrenage';
  const gates: Record<string, string> = { and: 'Porte ET : toutes les entrées', or: 'Porte OU : une entrée suffit', xor: 'Porte OU exclusif : une seule entrée', not: 'Porte NON : inverse le signal' };
  if (mechanism && mechanism.type in gates) return gates[mechanism.type];
  return undefined;
}
