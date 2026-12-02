/**
 * Local asset database shared by the kit pack slot, imported textures and imported models.
 * Version 2 adds the texture store, version 3 the model store (P3); every opener uses this
 * module so versions never conflict.
 */
const DATABASE = 'agi-r-assets';
const VERSION = 3;
export type AssetStore = 'kit-packs' | 'textures' | 'models';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, VERSION);
    request.onupgradeneeded = () => {
      for (const name of ['kit-packs', 'textures', 'models'] satisfies AssetStore[]) {
        if (!request.result.objectStoreNames.contains(name)) request.result.createObjectStore(name);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function runAssets<T>(store: AssetStore, mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const database = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction(store, mode);
      const request = action(transaction.objectStore(store));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error ?? new Error('Stockage local indisponible.'));
    });
  } finally {
    database.close();
  }
}
