// Complexe, the cast of AIs (lot IA-1, docs/96): on ZIA's storey, each screen shows one of the five
// personalities. The green monitor stays ZIA's; the big screen is Maintenance (bleu), the screen on
// its stand the red cat (roux), and two small monitors on her desk the Chef (noir) and the grey cat.
import { piece } from '../../../demos/demo-kit';
import { up, type ComplexePart } from '../commun';
import type { AiCastId } from '../../../ai-cast';
import type { Entity, Room } from '../../../room';

/** Screens already in the level and who they show now. */
const SHOWN: Readonly<Record<string, AiCastId>> = { 'zia-ecran-bleu': 'bleu', 'zia-ecran-ambre': 'roux' };

export default {
  entities: ({ structure, add }) => {
    for (const [id, label, x, who] of [['ia-ecran-chef', 'Écran du Chef (noir)', 5.5, 'noir'], ['ia-ecran-chat-gris', 'Écran du Chat gris', 6.5, 'gris']] as const) {
      add(up(piece(structure, 'zia:monitor', id, label, [x, 0.5], { size: [0.4, 0.32, 0.18], zia: { tint: 'green', gaze: true, react: true, who } } as Partial<Entity>), 0.75));
    }
  },
  finish: (room: Room) => ({
    ...room,
    entities: room.entities.map(entity => SHOWN[entity.id] && entity.zia ? { ...entity, zia: { ...entity.zia, who: SHOWN[entity.id] } } : entity),
  }),
} satisfies ComplexePart;
