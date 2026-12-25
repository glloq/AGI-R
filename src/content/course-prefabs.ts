/*
 * Lot P-5 (docs/73): courses in one click. Each card of « Plateformes » places a group already set
 * (parametric platforms of lot P-0, a moving one of P-2, a pit and a checkpoint of P-3, a
 * springboard of P-4), every part still changed in its own sheet afterwards.
 */
import { createFormPiece, withFormChange } from './forms';
import type { Entity } from './room';
import type { Jacks } from './jacks';
import type { Prefab } from './prefabs';
import { pathParts } from './platform-path';

/** A platform of the P-0 sheet: `style` 0 concrete … 4 industrial, `edge` 0 none, 1 rail, 2 band. */
function deck(id: string, label: string, at: [number, number], params: { w: number; d: number; h: number; style: number; edge: number }, extra: Partial<Entity> = {}): Entity {
  let entity = createFormPiece({ entities: [] }, 'platform', at[0], at[1]);
  for (const [key, value] of Object.entries(params)) entity = withFormChange(entity, { param: [key, value] });
  return { ...entity, id, label, ...extra } as Entity;
}

/** A deck on `count` jacks; `mount` 1: nothing else holds it. */
const jackDeck = (count: Jacks['count'], motion: Jacks['motion']): Entity => ({
  ...withFormChange(deck('plateforme', `Plateforme à ${count} vérins`, [0, 0], { w: 1.4, d: 1.4, h: 0.6, style: 4, edge: 2 }), { param: ['mount', 1] }),
  jacks: { count, motion, angle: 15, period: 5, mode: 'auto' },
});

const pit = (id: string, at: [number, number], size: [number, number]): Entity => ({
  id, label: 'Trou noir', position: [at[0], 0.05, at[1]], size: [size[0], 0.1, size[1]], color: '#000000', solid: false, mechanism: { type: 'zone', pit: true },
} as Entity);
const checkpoint = (id: string, at: [number, number]): Entity => ({
  id, label: 'Point de reprise', position: [at[0], 0.25, at[1]], size: [0.8, 0.5, 0.8], color: '#35c9b0', solid: false, mechanism: { type: 'zone', checkpoint: true },
} as Entity);

export const coursePrefabs: Record<string, Prefab> = {
  // Lot PLATEFORMES-2 (note 41): a path of three parts at 60 cm on legs; its sheet makes it go on.
  'platform-path': {
    label: 'Chemin de plateformes',
    entities: pathParts({ entities: [] }, [[-1.5, 0.6, 0], [0.5, 0.6, 0], [0.5, 0.6, -1.5], [2, 0.6, -1.5]], { width: 0.6, style: 4, edge: 2 }, { ids: ['p1', 'p2', 'p3'] }),
  },
  // Lot VERINS-1 (docs/195): a deck on three or six jacks, low and flat until R-01 is on it.
  'platform-jacks-3': { label: 'Plateforme à 3 vérins', entities: [jackDeck(3, 'waves')] },
  'platform-jacks-6': { label: 'Plateforme à 6 vérins', entities: [jackDeck(6, 'all')] },
  // Four decks climbing 12 cm each (small hops), 20 cm apart, towards −z.
  'course-steps': {
    label: 'Escalier de plateformes',
    entities: [0.12, 0.24, 0.36, 0.48].map((h, index) =>
      deck(`marche-${index + 1}`, `Plateforme ${Math.round(h * 100)} cm`, [0, -index * 0.8], { w: 0.6, d: 0.6, h, style: index === 3 ? 4 : 0, edge: index === 3 ? 2 : 0 })),
  },
  // A hole into the dark between two landings; a moving deck goes back and forth over it.
  'course-bridge': {
    label: 'Pont mobile au-dessus d’un trou',
    entities: [
      checkpoint('reprise', [-1.6, 0]),
      deck('depart', 'Quai de départ', [-1.05, 0], { w: 0.7, d: 1, h: 0.07, style: 4, edge: 2 }),
      pit('trou', [0.3, 0], [2, 1.4]),
      deck('pont', 'Pont mobile', [-0.3, 0], { w: 0.7, d: 0.8, h: 0.07, style: 1, edge: 2 }, { route: { points: [[1.2, 0, 0]], mode: 'cycle', speed: 0.5, dwell: 1.5 } }),
      deck('arrivee', 'Quai d’arrivée', [1.65, 0], { w: 0.7, d: 1, h: 0.07, style: 4, edge: 2 }),
    ],
  },
  // What R-01 can reach: a step (small hop), a crate (charged jump), a landing at the limit, and
  // a springboard to a high ledge out of any jump.
  'course-jumps': {
    label: 'Salle de sauts',
    entities: [
      deck('marche', 'Marche (12 cm)', [-1.2, 0], { w: 0.6, d: 0.6, h: 0.12, style: 0, edge: 0 }),
      deck('caisse', 'Caisse (30 cm)', [-0.4, 0], { w: 0.6, d: 0.6, h: 0.3, style: 3, edge: 0 }),
      deck('palier', 'Palier (48 cm)', [0.4, 0], { w: 0.6, d: 0.6, h: 0.48, style: 4, edge: 2 }),
      deck('tremplin', 'Tremplin', [1.2, 0.9], { w: 0.6, d: 0.6, h: 0.07, style: 4, edge: 2 }, { spring: { height: 1 } }),
      deck('corniche', 'Corniche (90 cm)', [1.2, 0], { w: 0.6, d: 0.6, h: 0.9, style: 0, edge: 0 }),
    ],
  },
};
