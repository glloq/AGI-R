import { resolveLabScene } from '../content/lab-catalog';
import type { Room } from '../content/room';
import { loadRoomLots } from './room-lots';

/** A parameter of the Lab's address: `?scene=usine`, or `#/lab?scene=usine`. */
export const labParam = (name: string) => new URLSearchParams(location.search).get(name)
  ?? new URLSearchParams(location.hash.split('?')[1]).get(name);

let ahead: { readonly key: string; readonly station: string | undefined; readonly room: Promise<unknown> } | undefined;

/**
 * Asks for the scene of the address while the Lab itself is still downloading, with the drawing
 * modules it uses: asked for once the page is built, they would come two round trips later
 * (docs/162). A failure is told by the page, which asks again.
 */
export function openSceneAhead() {
  if (labParam('draft') !== null) return;
  const requested = resolveLabScene(labParam('scene'));
  if (!requested) return;
  const { scene, station = labParam('station') ?? undefined } = requested;
  const room = scene.load(station);
  ahead = { key: scene.key, station, room };
  // R-01 as well: every view draws it, and asks for it only once built.
  void import('../rendering/robot-beta').catch(() => undefined);
  room.then(loaded => loadRoomLots([loaded as Room])).catch(() => undefined);
}

/** The scene asked for ahead, given once; nothing when another one is opened, or when it failed. */
export function takeSceneAhead(key: string, station?: string): Promise<unknown> | undefined {
  const taken = ahead;
  ahead = undefined;
  return taken?.key === key && taken.station === station ? taken.room : undefined;
}
