// Complexe, the music that grows with the player (MUSIQUE-5, docs/243): on the hall's east wall, the
// switch starts « Quart de nuit » with its bass alone. Each objective achieved (the red room's button,
// the dark room's, the code) brings one more track in.
import { piece } from '../../../demos/demo-kit';
import type { ComplexePart } from '../commun';
import { QUART_DE_NUIT } from '../quart-de-nuit';

export const LAYERS = { radio: 'musique-couches', button: 'musique-couches-interrupteur' } as const;

export default {
  entities: ({ structure, add, put }) => {
    put('kit:wall-switch', LAYERS.button, 'Interrupteur de la musique par couches', [8.905, 3.9], { position: [8.905, 0.35, 3.9] }, 1);
    add(piece(structure, 'speaker', LAYERS.radio, 'Musique par couches', [8.82, 3.9], {
      position: [8.82, 2.3, 3.9], soundPurpose: 'ambience', soundDecor: true, soundReach: 14,
      mechanism: { type: 'speaker', message: 'Musique par couches.', tones: '', seconds: 4, music: QUART_DE_NUIT },
    }, 3));
  },
  links: [{ from: LAYERS.button, to: LAYERS.radio }],
} satisfies ComplexePart;
