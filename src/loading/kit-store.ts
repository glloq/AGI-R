import { runAssets } from './asset-db';

/**
 * The low-poly kit pack activated for the whole game (Sandbox and Player). One local slot,
 * stored as the original GLB bytes so it is validated again every time it is used.
 */
export interface StoredKitPack {
  readonly name: string;
  readonly bytes: Blob;
  readonly activatedAt: string;
}

const STORE = 'kit-packs';
const SLOT = 'active';

const run = <T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>) => runAssets(STORE, mode, action);

export async function readActiveKitPack(): Promise<StoredKitPack | undefined> {
  if (typeof indexedDB === 'undefined') return undefined;
  try {
    const value: unknown = await run('readonly', store => store.get(SLOT));
    const stored = value as Partial<StoredKitPack> | undefined;
    return stored?.bytes instanceof Blob && typeof stored.name === 'string' ? stored as StoredKitPack : undefined;
  } catch {
    return undefined;
  }
}

export function writeActiveKitPack(name: string, bytes: Blob) {
  return run('readwrite', store => store.put({ name, bytes, activatedAt: new Date().toISOString() } satisfies StoredKitPack, SLOT));
}

export function clearActiveKitPack() {
  return run('readwrite', store => store.delete(SLOT));
}
