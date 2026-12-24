import catalogue from '../../../tools/music-midi/catalogue/catalogue.json';
import type { Music, MusicInstrument } from '../../content/music';
import { musicOf, readMidi } from './midi-file';
import type { MusicStyle } from './music-styles';

/** One of the ready tunes (docs/185): the score is its own MIDI file, its settings are here. */
export interface Tune {
  readonly id: string;
  readonly titre: string;
  readonly famille: string;
  /** The group it is listed in. */
  readonly ambiance: string;
  /** Its file, from the catalogue's folder. */
  readonly fichier: string;
  readonly bpm: number;
  /** Its exact length, in beats: a MIDI file read alone is rounded up to a bar. */
  readonly temps: number;
  readonly pistes: number;
  readonly lecture: 'boucle' | 'une-fois';
  readonly styleLab: MusicStyle;
  readonly echo: number;
  /** The instrument and the loudness of each track; absent, those of the style. */
  readonly arrangement?: readonly { readonly instrument: MusicInstrument; readonly volume: number }[];
}

export const TUNES = catalogue.morceaux as readonly Tune[];

// Addresses only: a file is fetched when its tune is heard or chosen, and none is written in the code.
const files = import.meta.glob<string>('../../../tools/music-midi/catalogue/**/*.mid', { query: '?url&no-inline', import: 'default', eager: true });

/** The music of a tune, as its author arranged it. */
export function tuneMusic(tune: Tune, bytes: Uint8Array): Music {
  const { loop, ...read } = musicOf(readMidi(bytes), undefined, tune.styleLab, tune.titre);
  return {
    ...read, beats: tune.temps, echo: tune.echo, ...(tune.lecture === 'boucle' ? { loop } : {}),
    tracks: read.tracks.map((track, index) => {
      const part = tune.arrangement?.[index];
      return part ? { ...track, instrument: part.instrument, gain: part.volume } : track;
    }),
  };
}

const kept = new Map<string, Music>();
export async function loadTune(tune: Tune): Promise<Music> {
  const known = kept.get(tune.id);
  if (known) return known;
  const answer = await fetch(files[`../../../tools/music-midi/catalogue/${tune.fichier}`]!);
  if (!answer.ok) throw new Error(`Musique introuvable : ${tune.titre}`);
  const music = tuneMusic(tune, new Uint8Array(await answer.arrayBuffer()));
  kept.set(tune.id, music);
  return music;
}
