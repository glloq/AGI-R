import { labCatalog } from '../src/content/lab-catalog';
import { stationSource } from '../src/content/presentation-maps';

/**
 * Test helper: every Sandbox scene with its room document, loaded through the real catalogue,
 * plus each station of the presentation rooms as its tested standalone setup (same key as the
 * former scene). tests/presentation.test.ts checks that the stations behave the same in the rooms.
 */
export async function loadLabScenes() {
  const scenes = await Promise.all(labCatalog.map(async scene => ({ key: scene.key, label: scene.label, room: await scene.load() })));
  const stations = await Promise.all(labCatalog.flatMap(scene => scene.stations ?? []).map(async station => ({
    key: station.key, label: station.label, room: await stationSource(station.key),
  })));
  return [...scenes, ...stations];
}
