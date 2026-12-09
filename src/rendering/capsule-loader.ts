import type { Room } from '../content/room';

type CapsuleModule = typeof import('./capsule-visual');

let module: CapsuleModule | undefined;
let loading: Promise<CapsuleModule> | undefined;

/**
 * The capsule's drawing, on demand (ADR 0148): the game loads it before the first room of a visit
 * that has a capsule, a view as soon as it meets one. Until then the capsule is an empty group:
 * its collisions and its logic do not wait for its picture.
 */
export function loadCapsuleVisual(): Promise<CapsuleModule> {
  loading ??= import('./capsule-visual').then(loaded => (module = loaded));
  // A failed download can be tried again.
  loading.catch(() => { loading = undefined; });
  return loading;
}

/** The module when loaded, for a view built synchronously. */
export const capsuleVisual = () => module;

/** Whether a room document has a capsule to draw (read before validation). */
export function hasCapsule(room: unknown) {
  const entities = room && typeof room === 'object' ? (room as Partial<Room>).entities : undefined;
  return Array.isArray(entities) && entities.some(entity => entity?.mechanism?.type === 'capsule');
}
