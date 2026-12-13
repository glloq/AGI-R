/**
 * Sound files imported by the author (chantier audio v2, A4; ADR 0158): encoded in the Lab (Opus in
 * Ogg, else WebM or WAV), carried in the level (`settings.soundFiles`, base64 in the JSON, the one
 * format every export path already carries), decoded by the browser in the game. No encoder, no
 * analysis in the player: it only decodes.
 */
export const SOUND_FILE_ID = /^snd-[0-9a-f]{16}$/;
export type SoundFileId = `snd-${string}`;
export const SOUND_FILE_MIMES = ['audio/ogg', 'audio/webm', 'audio/mpeg', 'audio/wav'] as const;
export type SoundFileMime = typeof SOUND_FILE_MIMES[number];

/** Imported files of one level at most, and their bytes in all (base64 characters in the JSON). */
export const MAX_SOUND_FILES = 32;
export const MAX_SOUND_FILE_CHARS = 700_000;

/**
 * The licence of a file: only `cc0` and `own` are free to use without credit; `cc-by*` must be
 * credited (kept in the game); `unknown` is never presented as free (A4).
 */
export const SOUND_LICENSES = ['cc0', 'cc-by-4.0', 'cc-by-sa-4.0', 'own', 'unknown'] as const;
export type SoundLicense = typeof SOUND_LICENSES[number];
export const creditRequired = (license: SoundLicense) => license === 'cc-by-4.0' || license === 'cc-by-sa-4.0';

/** Bytes of a base64 text (without decoding it). */
export function base64Bytes(data: string) {
  const padding = data.endsWith('==') ? 2 : data.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor(data.length * 3 / 4) - padding);
}
