import { labCatalog } from '../src/content/lab-catalog';

/** Test helper: every Sandbox scene with its room document, loaded through the real catalogue. */
export function loadLabScenes() {
  return Promise.all(labCatalog.map(async scene => ({ ...scene, room: await scene.load() })));
}
