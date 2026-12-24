import type { Music, MusicInstrument } from '../../content/music';

export const MUSIC_INSTRUMENT_LABELS: Readonly<Record<MusicInstrument, string>> = {
  batterie: 'Batterie', basse: 'Basse ronde', 'basse-synthe': 'Basse synthé', nappe: 'Nappe chaude', cordes: 'Cordes synthé', orgue: 'Orgue',
  'clarinette-basse': 'Clarinette basse', 'piano-prepare': 'Piano préparé',
  piano: 'Piano électrique', violoncelle: 'Violoncelle', cloche: 'Cloche', marimba: 'Marimba', meneur: 'Synthé meneur', flute: 'Flûte douce', console: 'Console 8 bits', triangle: 'Triangle 8 bits',
};

/** What a track does in a piece, read from its instrument: a style gives one instrument to each role. */
type Role = 'melody' | 'chords' | 'bass' | 'drums';
const roleOf = (instrument: MusicInstrument): Role => instrument === 'batterie' ? 'drums'
  : instrument === 'basse' || instrument === 'basse-synthe' || instrument === 'triangle' ? 'bass'
    : instrument === 'nappe' || instrument === 'cordes' || instrument === 'orgue' ? 'chords' : 'melody';

/** The three styles of the listening page greg kept (2026-12-22): an instrument and a loudness per role. */
export const MUSIC_STYLES = {
  atelier: { label: 'Atelier', melody: ['cloche', 1], chords: ['nappe', 0.8], bass: ['basse', 0.85], drums: ['batterie', 0.75] },
  console: { label: 'Console rétro', melody: ['console', 0.95], chords: ['orgue', 0.45], bass: ['triangle', 1], drums: ['batterie', 0.6] },
  salon: { label: 'Salon', melody: ['piano', 0.95], chords: ['cordes', 0.75], bass: ['basse', 0.8], drums: ['batterie', 0.5] },
} as const satisfies Record<string, { readonly label: string } & Readonly<Record<Role, readonly [MusicInstrument, number]>>>;
export type MusicStyle = keyof typeof MUSIC_STYLES;
export const MUSIC_STYLE_IDS = Object.keys(MUSIC_STYLES) as MusicStyle[];

/** The same music in a style: instruments and loudness change, the notes and what is muted stay. */
export function styled(music: Music, style: MusicStyle): Music {
  return { ...music, tracks: music.tracks.map(track => {
    const [instrument, gain] = MUSIC_STYLES[style][roleOf(track.instrument)];
    return { ...track, instrument, gain };
  }) };
}

/** The style whose instruments the music has, whatever its loudnesses; undefined for a mix of one's own. */
export function styleOf(music: Music): MusicStyle | undefined {
  return MUSIC_STYLE_IDS.find(id => styled(music, id).tracks.every((track, index) => track.instrument === music.tracks[index]!.instrument));
}
