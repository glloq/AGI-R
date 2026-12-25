// Complexe, the music of the hall (MUSIQUE-1, docs/136): a speaker high between the two doors plays
// « La ronde de nuit » in a loop while the switch under it is on; muffled behind the walls.
import { piece } from '../../../../src/content/demos/demo-kit';
import { RONDE_DE_NUIT } from '../../../../src/content/ronde-de-nuit';
import type { ComplexePart } from '../../../../src/content/maps/complexe/commun';

export default {
  entities: ({ structure, add, put }) => {
    put('kit:wall-switch', 'musique-interrupteur', 'Interrupteur de la musique', [8.905, 3.5], { position: [8.905, 0.35, 3.5] }, 1);
    add(piece(structure, 'speaker', 'musique-accueil', 'Musique de l’accueil', [8.82, 3.5], {
      position: [8.82, 2.3, 3.5], soundPurpose: 'ambience', soundDecor: true, soundReach: 9,
      mechanism: { type: 'speaker', message: 'Musique de l’accueil.', tones: '', seconds: 4, music: RONDE_DE_NUIT },
    }, 3));
  },
  links: [{ from: 'musique-interrupteur', to: 'musique-accueil' }],
} satisfies ComplexePart;
