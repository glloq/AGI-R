import { labCatalog } from './fixtures/scenes/catalog';
import { stationSource } from './fixtures/scenes/presentation-maps';

/**
 * Test helper: every Sandbox scene with its room document, loaded through the real catalogue,
 * plus each station of the presentation rooms as its tested standalone setup (same key as the
 * former scene). tests/presentation.test.ts checks that the stations behave the same in the rooms.
 * A wing of a merged asset gallery (ADR 0080) is the gallery opened at that wing.
 */
export async function loadLabScenes() {
  const scenes = await Promise.all(labCatalog.map(async scene => ({ key: scene.key, label: scene.label, room: await scene.load() })));
  // A station without a standalone setup (a wing of a merged gallery) is its room opened there.
  const stations = await Promise.all(labCatalog.flatMap(scene => (scene.stations ?? []).map(station => ({ scene, station }))).map(async ({ scene, station }) => ({
    key: station.key, label: station.label, room: await stationSource(station.key) ?? await scene.load(station.key),
  })));
  return [...scenes, ...stations];
}
