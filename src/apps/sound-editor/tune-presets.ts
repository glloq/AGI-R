import type { SoundLoopKind } from '../../content/sound-loops';
import { digitSemitones, type Tune, type TuneHarmony, type TuneInstrument, type TuneScale } from '../../content/tune';

/** What the Lab's tune composer shows (SO-M2): names, lengths and ready-made tunes, kept out of the game. */
export const TUNE_INSTRUMENT_LABELS: Record<TuneInstrument, string> = {
  bip: 'Bip (d’origine)', doux: 'Doux', carillon: 'Carillon', marimba: 'Marimba', flute: 'Flûte', orgue: 'Orgue',
};

export const TUNE_SCALE_LABELS: Record<TuneScale, string> = {
  majeur: 'Majeure', pentatonique: 'Pentatonique (toujours juste)', mineur: 'Mineure', blues: 'Blues',
};

export const TUNE_HARMONY_LABELS: Record<TuneHarmony, string> = { aucune: 'Aucun', basse: 'Basse tenue', tierces: 'Tierces' };

/** Lengths of a note offered by the Lab, in beats (croche, noire, noire pointée, blanche). */
export const TUNE_BEATS = [0.5, 1, 1.5, 2] as const;

/** Name of a digit's note in its scale and key (do, ré…), for the Lab's keyboard. */
const NOTE_NAMES = ['do', 'do♯', 'ré', 'mi♭', 'mi', 'fa', 'fa♯', 'sol', 'sol♯', 'la', 'si♭', 'si'];
export function digitName(digit: number, scale: TuneScale = 'majeur', key = 0) {
  const semitones = digitSemitones(digit, scale, key);
  return NOTE_NAMES[((semitones % 12) + 12) % 12]!;
}

/**
 * Ready-made tunes of the Lab (SO-M2): digits and setting together, each pleasant as it is and a
 * start to change. Their digits make keypad codes too.
 */
export const TUNE_PRESETS: readonly { readonly id: string; readonly label: string; readonly tones: string; readonly tune: Tune }[] = [
  { id: 'accueil', label: 'Carillon d’accueil', tones: '4247', tune: { instrument: 'carillon', scale: 'majeur', tempo: 110, beats: [1, 1, 1, 2], echo: 0.35 } },
  { id: 'victoire', label: 'Victoire', tones: '02457', tune: { instrument: 'marimba', scale: 'majeur', tempo: 170, beats: [0.5, 0.5, 0.5, 1, 2], harmony: 'tierces', echo: 0.2 } },
  { id: 'mystere', label: 'Mystère', tones: '05432', tune: { instrument: 'flute', scale: 'mineur', key: -3, tempo: 80, beats: [1, 1.5, 0.5, 1, 2], harmony: 'basse', echo: 0.4 } },
  { id: 'alerte', label: 'Alerte douce', tones: '7474', tune: { instrument: 'doux', scale: 'majeur', tempo: 160, beats: [0.5, 0.5, 0.5, 1.5], echo: 0.1 } },
  { id: 'berceuse', label: 'Berceuse', tones: '4342123', tune: { instrument: 'carillon', scale: 'pentatonique', tempo: 90, beats: [1, 0.5, 0.5, 1, 1, 1, 2], harmony: 'basse', echo: 0.45 } },
  // A background music for an ambience speaker (SO-M5): 24 notes, too long for a keypad code.
  { id: 'boite', label: 'Boîte à musique (ambiance)', tones: '245754201242101245787545', tune: {
    instrument: 'carillon', scale: 'pentatonique', key: 12, tempo: 100, harmony: 'basse', echo: 0.3,
    beats: [1, 1, 1, 1, 1, 1, 1, 2, 1, 1, 1, 1, 1, 1, 1, 2, 1, 1, 1, 1, 1, 1, 1, 3] } },
  { id: 'robot', label: 'Bonjour robot', tones: '3535', tune: { instrument: 'orgue', scale: 'blues', tempo: 140, beats: [0.5, 0.5, 0.5, 1.5], echo: 0.15 } },
];

/** Names of the continuous sounds (SO-U6). */
export const SOUND_LOOP_LABELS: Record<SoundLoopKind, string> = {
  ventilation: 'Ventilation', machine: 'Machine', eau: 'Eau qui coule', vent: 'Vent', bourdon: 'Bourdon grave', serveurs: 'Salle de serveurs', tapis: 'Tapis roulant',
};
