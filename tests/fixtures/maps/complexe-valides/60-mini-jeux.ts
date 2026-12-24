// Complexe, the mini-games (MJ, docs/86; BORNES-3, greg 2026-12-23): only on arcade cabinets, one per
// generation, each with one game. G0, G2 and G3 stand against the hall's north wall, in front of R-01
// as it leaves its capsule; the G1 cabinet against the south wall, by the capsule.
import type { Room } from '../../../../src/content/room';
import { insertPrefab, prefabLibrary } from '../../../../src/content/prefabs';
import { turnedPrefab } from '../../../../src/content/door-prefabs';
import { withSuccessNote } from '../../../../src/content/puzzle-rewards';
import type { ComplexePart } from '../../../../src/content/maps/complexe/commun';

export default {
  finish: (built: Room): Room => {
    // Each lights its green lamp once won; the first also notes its success in the Logic (E-8).
    const compact = ([['arcade-cabinet-g0', 5.6, 0.34], ['arcade-cabinet-g2', 6.5, 0.27], ['arcade-cabinet-g3', 7.4, 0.22]] as const).reduce(
      (level, [prefab, x, z]) => insertPrefab(level, prefab, [x, 0, z], prefabLibrary[prefab]!), built);
    const placed = insertPrefab(compact, 'arcade-cabinet', [1.4, 0, 6.45], turnedPrefab(prefabLibrary['arcade-cabinet']!));
    // ZIA cheers the first game won on the G1 cabinet (answer 564).
    const cheer = { id: 'zia-borne', label: 'ZIA : borne d’arcade réussie', group: 'ZIA', once: true, when: [{ on: 'turns-on', entity: 'arcade-cabinet-1-cabinet' }],
      do: [{ do: 'zia', text: 'Tu as gagné à la borne ! Je savais que tu avais des réflexes cachés.', mood: 'happy' }] } as unknown as NonNullable<Room['reactions']>[number];
    return withSuccessNote({ ...placed,
      // No light (a light map): the G1 cabinet's lamp stays out.
      entities: placed.entities.filter(entity => entity.id !== 'arcade-cabinet-1-lamp'),
      links: placed.links.filter(link => link.to !== 'arcade-cabinet-1-lamp'),
      reactions: [...(placed.reactions ?? []), cheer] }, 'arcade-cabinet-g0-1-cabinet', true);
  },
} satisfies ComplexePart;
