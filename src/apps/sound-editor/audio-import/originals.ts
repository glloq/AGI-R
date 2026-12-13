/**
 * The original files of the imported sounds (chantier audio v2, A4), kept on the author's side in
 * this browser (IndexedDB), never in the level: an encoding can be redone from the original.
 */
const DB = 'agi-r-sons-originaux';
const STORE = 'originals';

function open(): Promise<IDBDatabase | undefined> {
  const indexed = (globalThis as { indexedDB?: IDBFactory }).indexedDB;
  if (!indexed) return Promise.resolve(undefined);
  return new Promise(resolve => {
    const request = indexed.open(DB, 1);
    request.onupgradeneeded = () => { request.result.createObjectStore(STORE); };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(undefined);
  });
}

/** Keeps the original `bytes` under its hash; false when the browser refuses. */
export async function keepOriginal(hash: string, name: string, bytes: Uint8Array): Promise<boolean> {
  const db = await open();
  if (!db) return false;
  return new Promise(resolve => {
    const write = db.transaction(STORE, 'readwrite');
    write.objectStore(STORE).put({ name, bytes: new Blob([bytes as Uint8Array<ArrayBuffer>]) }, hash);
    write.oncomplete = () => { db.close(); resolve(true); };
    write.onerror = () => { db.close(); resolve(false); };
  });
}

/** The original kept under `hash`, if this browser has it. */
export async function readOriginal(hash: string): Promise<{ name: string; bytes: Uint8Array } | undefined> {
  const db = await open();
  if (!db) return undefined;
  const found = await new Promise<{ name: string; bytes: Blob } | undefined>(resolve => {
    const read = db.transaction(STORE).objectStore(STORE).get(hash);
    read.onsuccess = () => resolve(read.result as { name: string; bytes: Blob } | undefined);
    read.onerror = () => resolve(undefined);
  });
  db.close();
  return found ? { name: found.name, bytes: new Uint8Array(await found.bytes.arrayBuffer()) } : undefined;
}
