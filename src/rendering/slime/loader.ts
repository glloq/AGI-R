import type { Room } from '../../content/room';

type SlimeModule = typeof import('./lot');

let module: SlimeModule | undefined;
let loading: Promise<SlimeModule> | undefined;

/** The drawing of the slimes, on demand like the capsule's (capsule-loader.ts): a level without one never loads it. */
export function loadSlimeLot(): Promise<SlimeModule> {
  loading ??= import('./lot').then(loaded => (module = loaded));
  loading.catch(() => { loading = undefined; });
  return loading;
}

/** The module when loaded, for a view built synchronously. */
export const slimeLot = () => module;

/** Whether a room document has a slime to draw (read before validation). */
export function hasSlime(room: unknown) {
  const entities = room && typeof room === 'object' ? (room as Partial<Room>).entities : undefined;
  return Array.isArray(entities) && entities.some(entity => entity?.slime);
}
