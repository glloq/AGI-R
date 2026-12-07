import type { Room } from '../content/room';

type FloorLines = typeof import('./floor-lines');

let module: FloorLines | undefined;
let loading: Promise<FloorLines> | undefined;

/**
 * The floor lines' module, on demand (docs/54 § 7): the game loads it before the first room of a
 * visit that has lines, the Studio when it starts. Until then a view draws no lines; nothing breaks.
 */
export function loadFloorLines(): Promise<FloorLines> {
  loading ??= import('./floor-lines').then(loaded => (module = loaded));
  // A failed download can be tried again (next start).
  loading.catch(() => { loading = undefined; });
  return loading;
}

/** The module when loaded, for a view built synchronously. */
export const floorLines = () => module;

/** Whether a room has floor lines to draw. */
export const hasFloorLines = (room: Pick<Room, 'routes'>) => (room.routes?.length ?? 0) > 0;
