export { hasRoomSight } from '../content/room-sight-rule';

type RoomSightModule = typeof import('../content/room-sight');

let module: RoomSightModule | undefined;
let loading: Promise<RoomSightModule> | undefined;

/** Its module, on demand: a small level never downloads it, and is drawn whole. */
export function loadRoomSight(): Promise<RoomSightModule> {
  loading ??= import('../content/room-sight').then(loaded => (module = loaded));
  // A failed download can be tried again (next start).
  loading.catch(() => { loading = undefined; });
  return loading;
}

/** The module when loaded, for a view built synchronously. */
export const roomSight = () => module;
