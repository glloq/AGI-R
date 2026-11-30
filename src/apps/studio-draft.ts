export interface StudioDraft {
  json: string;
  model?: Blob;
  /** Optional low-poly kit pack edited in Blender (GLB with agirAsset roots). */
  kit?: Blob;
}

const store = 'draft';
const sessionKey = 'agi-r-studio-slot';

function draftSlot() {
  let slot = sessionStorage.getItem(sessionKey);
  if (!slot) {
    slot = crypto.randomUUID();
    sessionStorage.setItem(sessionKey, slot);
  }
  return slot;
}

async function useStore<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const database = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('agi-r-studio', 1);
    request.onupgradeneeded = () => request.result.createObjectStore(store);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction(store, mode);
      const request = run(transaction.objectStore(store));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error ?? new Error('Le brouillon Studio est indisponible.'));
    });
  } finally {
    database.close();
  }
}

export function readStudioDraft(): Promise<StudioDraft | undefined> {
  return useStore('readonly', objectStore => objectStore.get(draftSlot()));
}

export async function writeStudioDraft(draft: StudioDraft) {
  await useStore('readwrite', objectStore => objectStore.put(draft, draftSlot()));
}
