import { runAssets } from './asset-db';
import { keepGesture, readGestureRecords, type GestureRecord } from '../content/animation/gesture-library';
import type { RobotGesture } from '../content/animation/gesture';

/**
 * « Mes gestes » (store `gestures` of `agi-r-assets`, docs/36 § 12.10): R-01's gestures kept in
 * this browser, keyed by their id. Every record is validated when read; a damaged one is counted,
 * never used. A browser without IndexedDB has an empty library and says so when asked to keep.
 */
const run = <T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>) => runAssets('gestures', mode, action);

export async function listKeptGestures(): Promise<{ records: GestureRecord[]; broken: number }> {
  if (typeof indexedDB === 'undefined') return { records: [], broken: 0 };
  try {
    return readGestureRecords(await run('readonly', store => store.getAll()));
  } catch {
    return { records: [], broken: 0 };
  }
}

/** Keeps a gesture (a gesture of the same id is replaced); returns whether it replaced one. */
export async function storeGesture(gesture: RobotGesture, savedAt = new Date().toISOString()): Promise<{ replaced: boolean }> {
  if (typeof indexedDB === 'undefined') throw new Error('Ce navigateur ne garde rien : pas de stockage local.');
  const kept = keepGesture((await listKeptGestures()).records, gesture, savedAt);
  if (typeof kept === 'string') throw new Error(kept);
  await run('readwrite', store => store.put(kept.record, kept.record.gesture.id));
  return { replaced: kept.replaced };
}

export async function deleteKeptGesture(id: string) {
  await run('readwrite', store => store.delete(id));
}
