import { WorldEars } from '../src/apps/world-ears';
import { trackHeard } from '../src/content/music';
import type { World } from '../src/runtime/world';

/** The tracks of the music heard where R-01 is, in order of name; none below a faint loudness. */
export function heardTracks(world: World, atLeast = 0.2): string[] {
  const level = new WorldEars(world).music(false);
  if (!level || level.gain < atLeast) return [];
  return level.music.tracks.filter((track, index) => trackHeard(track, level.stage) && level.on?.[index] !== false).map(track => track.name!).sort();
}
