/*
 * Lots E-1 to E-6 (docs/73): the puzzles of « Énigmes » in the « Outils » tab. Each card places a
 * puzzle already wired to its door (prefabs of the Lab); its parts keep their own sheets.
 */
import { compactCabinets } from './arcade-variants';
import { cabinetKey, GENERATIONS, type Generation } from './mini-game-generations';
import { LEVEL_WORDS, CABINET_COLORS, defaultGame, MINI_GAMES, sizeWords, type MiniGameId } from './mini-games';
import type { Entity, Room } from './room';
import { TABLE_KINDS, type TableKind } from './tables/kinds';
import { TABLE_WORDS } from './tables/words';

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
  if (mechanism?.type === 'terminal' && mechanism.grid) return `${MINI_GAMES[mechanism.grid.game].label} ${sizeWords(mechanism.grid.game, mechanism.grid.size).toLowerCase()}`;
  if (mechanism?.type === 'terminal' && mechanism.circuit) return `Circuit à câbler, ${mechanism.circuit.own ? `${Math.log2(mechanism.circuit.own.result.length)} entrées` : LEVEL_WORDS[mechanism.circuit.level]!.toLowerCase()}`;
  if (mechanism?.type === 'terminal' && mechanism.table) return `${TABLE_WORDS[mechanism.table.kind].label}, ${LEVEL_WORDS[mechanism.table.level]!.toLowerCase()}`;
  if (mechanism?.type === 'terminal') return `Code ${mechanism.answers[0] ?? ''}`.trim();
  if (mechanism?.type === 'sequence') return `Ordre ${mechanism.steps.map(step => step.toUpperCase()).join(' · ')}`;
  if (mechanism?.type === 'weight-plate') return `Poids ${String(mechanism.threshold).replace('.', ',')} kg ou plus`;
  if (mechanism?.type === 'light-sensor') return mechanism.robotLamp ? 'S’allume à la lampe de R-01' : 'S’allume à la lumière';
  if (mechanism?.type === 'gear') return 'Engrenage';
  const gates: Record<string, string> = { and: 'Porte ET : toutes les entrées', or: 'Porte OU : une entrée suffit', xor: 'Porte OU exclusif : une seule entrée', not: 'Porte NON : inverse le signal' };
  if (mechanism && mechanism.type in gates) return gates[mechanism.type];
  return undefined;
}

type MiniGamePrefab = { label: string; entities: Entity[]; links: { from: string; to: string }[] };

/**
 * E-7a, E-7b, MJ-2 (docs/86): a screen with a mini-game and the light it turns on once solved
 * (greg answers 420–422). Grid games are drawn from `seed` (always solvable); arcade games take
 * `size` as their level. The sheet changes game, size, draw and window.
 */
function miniGamePrefab(game: MiniGameId, lamp: string, size: number, seed: number): MiniGamePrefab {
  const about = MINI_GAMES[game];
  return {
    label: `Mini-jeu : ${about.label.toLowerCase()}`,
    entities: [
      { id: 'screen', label: 'Écran du mini-jeu', position: [0, 0.19, 0], size: [0.4, 0.38, 0.22], color: '#3b4a55', solid: false, model: 'terminal',
        mechanism: { type: 'terminal', prompt: about.prompt, answers: [about.label.toLowerCase()], grid: { game, size, seed } } } as Entity,
      { id: 'lamp', label: lamp, position: [0.45, 0.5, -0.1], size: [0.12, 0.12, 0.12], color: '#6fdc8c', solid: false, mechanism: { type: 'lamp' } } as Entity,
    ],
    links: [{ from: 'screen', to: 'lamp' }],
  };
}

export const pipesPrefab = miniGamePrefab('pipes', 'Voyant du circuit', 4, 4127);
export const slidingPrefab = miniGamePrefab('sliding', 'Voyant des fusibles', 3, 2718);
export const lightsPrefab = miniGamePrefab('lights', 'Voyant du tableau', 3, 1618);

/**
 * MJ-12, then BORNES-1 (greg 2026-12-22): one arcade cabinet per generation, each with its own body
 * and its own games. The generation comes with the cabinet and never changes; its one game is
 * chosen in the inspector. Solved, it gives its signal to whatever is linked to it.
 */
export function cabinetPrefab(generation: Generation): MiniGamePrefab {
  const game = defaultGame(generation), about = MINI_GAMES[game];
  const [w, h, d] = generation === 'g1' ? [0.62, 1.5, 0.6] as const : compactCabinets[generation].size;
  const label = `Borne d’arcade ${generation.toUpperCase()}`;
  return {
    label,
    entities: [
      { id: 'cabinet', label, position: [0, h / 2, 0], size: [w, h, d], color: CABINET_COLORS[game], solid: true, model: 'arcade-cabinet',
        mechanism: { type: 'terminal', prompt: about.prompt, answers: [about.label.toLowerCase()], grid: { generation, game, size: 4, seed: 3001 } } } as Entity,
      // Its reward by default, as the screens before it: a light that turns on once won.
      { id: 'lamp', label: 'Voyant de la borne', position: [w / 2 + 0.14, h - 0.2, 0], size: [0.1, 0.1, 0.1], color: '#6fdc8c', solid: false, mechanism: { type: 'lamp' } } as Entity,
    ],
    links: [{ from: 'cabinet', to: 'lamp' }],
  };
}

/**
 * LOGIQUE-1 (docs/164, greg 2026-12-23): the components table, an object of its own beside the
 * arcade cabinets. Its circuit found, it gives its signal to whatever is linked to it.
 */
export const logicTablePrefab: MiniGamePrefab = {
  label: 'Table à composants',
  entities: [
    { id: 'table', label: 'Table à composants', position: [0, 0.25, 0], size: [0.8, 0.5, 0.56], color: '#4a6472', solid: true, model: 'logic-table',
      mechanism: { type: 'terminal', prompt: 'Câbler le circuit', answers: ['circuit'], circuit: { level: 1, seed: 1 } } } as Entity,
    { id: 'lamp', label: 'Voyant de la table', position: [0.54, 0.05, 0.2], size: [0.1, 0.1, 0.1], color: '#6fdc8c', solid: false, mechanism: { type: 'lamp' } } as Entity,
  ],
  links: [{ from: 'table', to: 'lamp' }],
};

/**
 * TABLES-1 (docs/194): the other puzzle tables, on the same bench as the components
 * table. One card each in the tools (greg 2026-12-25: « une table = un jeu logique »). Solved, it
 * gives its signal to whatever is linked to it.
 */
export const puzzleTablePrefab = (kind: TableKind = 'optics'): MiniGamePrefab => ({
  label: TABLE_WORDS[kind].label,
  entities: [
    { id: 'table', label: TABLE_WORDS[kind].label, position: [0, 0.25, 0], size: [0.8, 0.5, 0.56], color: '#4a6472', solid: true, model: 'logic-table',
      mechanism: { type: 'terminal', prompt: TABLE_WORDS[kind].prompt, answers: ['table'], table: { kind, level: 1, seed: 1 } } } as Entity,
    { id: 'lamp', label: 'Voyant de la table', position: [0.54, 0.05, 0.2], size: [0.1, 0.1, 0.1], color: '#6fdc8c', solid: false, mechanism: { type: 'lamp' } } as Entity,
  ],
  links: [{ from: 'table', to: 'lamp' }],
});

/** The prefab of each puzzle table (lot TABLES-3). */
export const tableKey = (kind: TableKind) => `table-${kind}`;
export const tablePrefabs = Object.fromEntries(TABLE_KINDS.map(kind => [tableKey(kind), puzzleTablePrefab(kind)]));

/** `arcade-cabinet` stays the G1 one: levels and tools already name it. */
export const cabinetPrefabs = Object.fromEntries(GENERATIONS.map(id => [cabinetKey(id), cabinetPrefab(id)]));
