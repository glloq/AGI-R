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
  if (mechanism?.type === 'terminal' && mechanism.grid) return `Tuyaux ${mechanism.grid.size} × ${mechanism.grid.size}`;
  if (mechanism?.type === 'terminal') return `Code ${mechanism.answers[0] ?? ''}`.trim();
  if (mechanism?.type === 'sequence') return `Ordre ${mechanism.steps.map(step => step.toUpperCase()).join(' · ')}`;
  if (mechanism?.type === 'weight-plate') return `Poids ${String(mechanism.threshold).replace('.', ',')} kg ou plus`;
  if (mechanism?.type === 'light-sensor') return mechanism.robotLamp ? 'S’allume à la lampe de R-01' : 'S’allume à la lumière';
  if (mechanism?.type === 'gear') return 'Engrenage';
  const gates: Record<string, string> = { and: 'Porte ET : toutes les entrées', or: 'Porte OU : une entrée suffit', xor: 'Porte OU exclusif : une seule entrée', not: 'Porte NON : inverse le signal' };
  if (mechanism && mechanism.type in gates) return gates[mechanism.type];
  return undefined;
}

/**
 * E-7a: a screen with a mini-game « Tuyaux » and the light it turns on once solved (greg answers
 * 420–422). The grid is drawn from `seed` (always solvable); the sheet changes size and draw.
 */
export const pipesPrefab: { label: string; entities: Entity[]; links: { from: string; to: string }[] } = {
  label: 'Mini-jeu : tuyaux',
  entities: [
    { id: 'screen', label: 'Écran du mini-jeu', position: [0, 0.19, 0], size: [0.4, 0.38, 0.22], color: '#3b4a55', solid: false, model: 'terminal',
      mechanism: { type: 'terminal', prompt: 'Rétablir le circuit de refroidissement', answers: ['tuyaux'], grid: { game: 'pipes', size: 4, seed: 4127 } } } as Entity,
    { id: 'lamp', label: 'Voyant du circuit', position: [0.45, 0.5, -0.1], size: [0.12, 0.12, 0.12], color: '#6fdc8c', solid: false, mechanism: { type: 'lamp' } } as Entity,
  ],
  links: [{ from: 'screen', to: 'lamp' }],
};
