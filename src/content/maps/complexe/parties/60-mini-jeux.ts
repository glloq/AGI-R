// Complexe, the mini-games (E-7, E-8, MJ, docs/86): three puzzle screens against the hall's north wall and
// an arcade cabinet by the capsule, added as prefabs once the level is built.
import type { Room } from '../../../room';
import { insertPrefab, prefabLibrary } from '../../../prefabs';
import { turnedPrefab } from '../../../door-prefabs';
import { MINI_GAME_IDS, type MiniGameWindow } from '../../../mini-games';
import { withSuccessNote } from '../../../puzzle-rewards';
import type { ComplexePart } from '../commun';

export default {
  finish: (built: Room): Room => {
    // Mini-games seen from above (E-7a, E-7b, E-8): three screens against the hall's north wall,
    // in front of R-01 as it leaves its capsule; each lights its green lamp once solved.
    const games = [['puzzle-sliding', 5.6], ['puzzle-lights', 6.5], ['puzzle-pipes', 7.4]].reduce(
      (level, [prefab, x]) => insertPrefab(level, prefab as string, [x as number, 0, 0.3], prefabLibrary[prefab as string]!), built);
    // Lots MJ-1 to MJ-3, MJ-12 (docs/86): one arcade cabinet against the hall's south wall, by the
    // capsule: the player chooses among all the games. A cabinet costs about three objects to draw
    // and the hall (94 % of « PC modeste ») has room for one. ZIA cheers the first game won (answer 564).
    const placed = insertPrefab(games, 'arcade-cabinet', [1.4, 0, 6.45], turnedPrefab(prefabLibrary['arcade-cabinet']!));
    const borne = 'arcade-cabinet-1-cabinet';
    const window: MiniGameWindow = { frame: 'arcade', size: 'large', background: '#05070a', frameColor: '#1a1030', accent: '#ff8800' };
    const cheer = { id: 'zia-borne', label: 'ZIA : borne d’arcade réussie', group: 'ZIA', once: true, when: [{ on: 'turns-on', entity: borne }],
      do: [{ do: 'zia', text: 'Tu as gagné à la borne ! Je savais que tu avais des réflexes cachés.', mood: 'happy' }] } as unknown as NonNullable<Room['reactions']>[number];
    const names: Record<string, string> = { 'puzzle-pipes-1-screen': 'Écran Tuyaux', 'puzzle-lights-1-screen': 'Écran Interrupteurs', 'puzzle-sliding-1-screen': 'Écran Taquin', [borne]: 'Borne d’arcade' };
    const named = withSuccessNote({ ...placed,
      // No light (a light map): the cabinet's lamp stays out.
      entities: placed.entities.filter(entity => entity.id !== 'arcade-cabinet-1-lamp').map(entity => {
        const labelled = names[entity.id] ? { ...entity, label: names[entity.id]! } : entity;
        if (entity.id !== borne || labelled.mechanism?.type !== 'terminal' || !labelled.mechanism.grid) return labelled;
        // This existing installation keeps the original mixed catalogue.
        const grid = { ...labelled.mechanism.grid, window, choice: [...MINI_GAME_IDS] };
        delete grid.generation;
        return { ...labelled, mechanism: { ...labelled.mechanism, grid } };
      }),
      links: placed.links.filter(link => link.to !== 'arcade-cabinet-1-lamp'),
      reactions: [...(placed.reactions ?? []), cheer] }, 'puzzle-sliding-1-screen', true);
    return named;
  },
} satisfies ComplexePart;
