import type { Music } from '../../content/music';
import { readNotes } from '../../content/music-notes';
import { FULL, LIGHT, takeOf, takesBytes, type Take } from '../../audio/music/instruments';

const known = new WeakMap<Music, readonly [full: number, light: number]>();
/** Memory of the instruments a music needs in the game (bytes), worked out without making them. */
export function musicBytes(music: Music, light: boolean) {
  let bytes = known.get(music);
  if (!bytes) {
    const [full, small] = [FULL, LIGHT].map(grain => takesBytes(music.tracks.flatMap((track): Take[] => readNotes(track.notes).map(note => takeOf(track.instrument, note.pitch, grain))), grain));
    known.set(music, bytes = [full!, small!]);
  }
  return bytes[light ? 1 : 0];
}
