import type { DesignProfile } from './resources/profile';

/**
 * What the sound engine may hold at once, per design profile (chantier audio v2, A1): the same
 * figures for the Lab's budget line (« Sons ») and for the player's caps, so what the author is
 * told is what the game applies. Targets of the brief, to be qualified on old machines (docs/03).
 *
 * - `effects`: triggered sounds sounding at once (each up to 6 layers; 32 layers at most in all);
 * - `loops`: continuous sounds (SO-U6) sounding at once, fades included;
 * - `lightMusic`: a music plays on lighter instruments and 8 voices (MUSIQUE-1), its 16 otherwise;
 * - `pcmBytes`: decoded or generated samples kept in the shared cache (A2).
 */
export interface AudioProfile {
  readonly effects: number;
  readonly loops: number;
  readonly pcmBytes: number;
  readonly lightMusic?: true;
}

const MIB = 1024 * 1024;

export const AUDIO_PROFILES: Readonly<Record<Exclude<DesignProfile, 'free'>, AudioProfile>> = {
  'ultra-low': { effects: 8, loops: 2, pcmBytes: 2 * MIB, lightMusic: true },
  'low-spec': { effects: 16, loops: 4, pcmBytes: 4 * MIB },
  balanced: { effects: 24, loops: 6, pcmBytes: 8 * MIB },
  standard: { effects: 32, loops: 8, pcmBytes: 16 * MIB },
};

/** The caps of a level's profile; « Libre » plays with the largest ones. */
export function audioProfileOf(profile: DesignProfile): AudioProfile {
  return AUDIO_PROFILES[profile === 'free' ? 'standard' : profile];
}

/**
 * Priority of a sound (A2), 0 the most important: 0 a clue the puzzle needs, 1 an important
 * confirmation, 2 the player's robot, 3 a machine nearby, 4 a machine far away, 5 a decorative
 * ambience. Caps, simplified and virtual states and stealing take from the highest numbers first;
 * 0 is never dropped. (The labels live in the Lab: `apps/sound-editor/priorities.ts`.)
 */
export type SoundPriority = 0 | 1 | 2 | 3 | 4 | 5;
