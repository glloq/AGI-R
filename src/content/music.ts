import * as z from 'zod/mini';

/**
 * The music of a speaker (MUSIQUE-1, docs/136): a score of up to four tracks, made in the Lab from
 * a MIDI file. The game never reads MIDI: it plays these notes on instruments it makes itself.
 */
export const MUSIC_INSTRUMENTS = ['batterie', 'basse', 'basse-synthe', 'nappe', 'cordes', 'orgue', 'piano', 'violoncelle', 'clarinette-basse', 'piano-prepare', 'cloche', 'marimba', 'meneur', 'flute', 'console', 'triangle'] as const;
export type MusicInstrument = (typeof MUSIC_INSTRUMENTS)[number];

export const MAX_MUSIC_TRACKS = 4;
/** Characters of one track: about 4 000 notes. */
export const MAX_TRACK_TEXT = 20000;
/** 16 minutes at 120 beats a minute. */
export const MAX_MUSIC_BEATS = 2000;

export const musicSchema = z.strictObject({
  title: z.optional(z.string().check(z.minLength(1), z.maxLength(80))),
  /** Beats a minute. */
  tempo: z.number().check(z.gte(20), z.lte(300)),
  /** Length of the piece, in beats. */
  beats: z.number().check(z.gte(1), z.lte(MAX_MUSIC_BEATS)),
  /** Beats of one measure, 4 by default: a track enters and leaves at the start of one (MUSIQUE-6). */
  bar: z.optional(z.number().check(z.gte(0.5), z.lte(16))),
  /** Plays round and round while the speaker's input is on (always without a link); absent: once at each announcement. */
  loop: z.optional(z.literal(true)),
  /** Share of the common echo, 1 by default. */
  echo: z.optional(z.number().check(z.gte(0), z.lte(1))),
  /**
   * MUSIQUE-5 (docs/243): the counter of the level that says how far the player is; absent: the
   * number of objectives achieved. Read only when a track enters or leaves on the way.
   */
  follow: z.optional(z.string().check(z.regex(/^[a-z][a-z0-9-]{0,63}$/))),
  /** Without a counter: the objectives achieved in the other levels of the game count too (MUSIQUE-6). */
  whole: z.optional(z.literal(true)),
  tracks: z.array(z.strictObject({
    name: z.optional(z.string().check(z.minLength(1), z.maxLength(40))),
    instrument: z.enum(MUSIC_INSTRUMENTS),
    /** Loudness of the track, 1 by default. */
    gain: z.optional(z.number().check(z.gte(0), z.lte(1.5))),
    muted: z.optional(z.literal(true)),
    /** It enters once the player is this far (absent: from the start), and leaves from there on (absent: never). */
    from: z.optional(z.int().check(z.gte(-9999), z.lte(9999))),
    until: z.optional(z.int().check(z.gte(-9999), z.lte(9999))),
    /** MUSIQUE-7: a yes/no memory of the level; the track is heard while it is yes (a button turns it over). */
    flag: z.optional(z.string().check(z.regex(/^[a-z][a-z0-9-]{0,63}$/))),
    /** The notes, written by `content/music-notes.ts`. */
    notes: z.string().check(z.regex(/^[\w-]*$/), z.maxLength(MAX_TRACK_TEXT)),
  })).check(z.minLength(1), z.maxLength(MAX_MUSIC_TRACKS)),
});
export type Music = z.infer<typeof musicSchema>;
export type MusicTrack = Music['tracks'][number];

/** Whether a track is heard when the player is at `stage`; without one (heard from the Lab's list), every track is. */
export const trackHeard = ({ muted, from, until }: Pick<MusicTrack, 'muted' | 'from' | 'until'>, stage?: number) => !muted
  && (stage === undefined || ((from === undefined || stage >= from) && (until === undefined || stage < until)));
/** Whether the music changes with the player's progress. */
export const evolves = (music: Pick<Music, 'tracks'>) => music.tracks.some(track => track.from !== undefined || track.until !== undefined);

/** How long the piece lasts, once (s). */
export const musicSeconds = (music: Pick<Music, 'beats' | 'tempo'>) => music.beats * 60 / music.tempo;
