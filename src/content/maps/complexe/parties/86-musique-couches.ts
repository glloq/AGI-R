// Complexe, a music whose tracks the player turns on and off (MUSIQUE-5 and 7, docs/243): on the hall's east
// wall, the switch starts « Quart de nuit »; beside it, one button, one light and one plate for each track.
// The clavinet plays from the start. A track enters and leaves at the start of a measure.
import { piece } from '../../../demos/demo-kit';
import type { Entity } from '../../../room';
import type { ComplexePart } from '../commun';
import { QUART_DE_NUIT } from '../quart-de-nuit';

/** From the switch towards the red room: the plate, the track's memory, on at the start. */
export const TRACKS = [
  { memory: 'musique-clavinet', label: 'Clavinet', z: 3.82, on: true },
  { memory: 'musique-basse', label: 'Basse', z: 3.54, on: false },
  { memory: 'musique-percussions', label: 'Batterie', z: 3.26, on: false },
  { memory: 'musique-cuivre', label: 'Cuivre', z: 2.98, on: false },
] as const;
export const LAYERS = { radio: 'musique-couches', button: 'musique-couches-interrupteur' } as const;
const GROUP = 'Musique par couches';
const plate = (id: string, label: string, z: number) => ({ id, label: `Plaque « ${label} »`, position: [8.919, 0.72, z], size: [0.012, 0.08, 0.25], color: '#1d2b33', solid: false,
  mechanism: { type: 'decal', facing: '-x', content: 'text', text: label.toUpperCase(), textStyle: { font: 'condensed', bold: true, align: 'center', background: '#e8ecef' }, support: 'plate', frame: 'none', clue: false, reveal: 'always' } }) as Entity;

export default {
  entities: ({ structure, add, put }) => {
    put('kit:wall-switch', LAYERS.button, 'Interrupteur de la musique par couches', [8.905, 4.1], { position: [8.905, 0.35, 4.1] }, 1);
    add(plate('musique-couches-plaque', 'Musique', 4.1));
    for (const { memory, label, z, on } of TRACKS) {
      put('kit:wall-switch', `${memory}-bouton`, `Bouton de la piste ${label}`, [8.905, z], { position: [8.905, 0.35, z], mechanism: { type: 'switch', initial: on } }, 1);
      put('kit:panel-lamp', `${memory}-voyant`, `Voyant de la piste ${label}`, [8.9, z], { position: [8.9, 0.58, z], mechanism: { type: 'lamp' } }, 1);
      add(plate(`${memory}-plaque`, label, z));
    }
    add(piece(structure, 'speaker', LAYERS.radio, 'Musique par couches', [8.82, 3.9], {
      position: [8.82, 2.3, 3.9], soundPurpose: 'ambience', soundDecor: true, soundReach: 20,
      mechanism: { type: 'speaker', message: 'Musique par couches.', tones: '', seconds: 4, music: QUART_DE_NUIT },
    }, 3));
  },
  links: [{ from: LAYERS.button, to: LAYERS.radio }, ...TRACKS.map(({ memory }) => ({ from: `${memory}-bouton`, to: `${memory}-voyant` }))],
  memories: TRACKS.map(({ memory, label, on }) => ({ id: memory, label: `Piste ${label}`, kind: 'flag' as const, initial: on })),
  reactions: TRACKS.map(({ memory, label }) => ({ id: `${memory}-bouton`, label: `Musique : piste ${label}`, group: GROUP,
    when: [{ on: 'activated' as const, entity: `${memory}-bouton` }], do: [{ do: 'toggle-memory' as const, memory }] })),
} satisfies ComplexePart;
