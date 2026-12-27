import { photoBlobKey, type Checkpoint } from '../runtime/checkpoint';

const STORE = 'checkpoints';
/** Pictures of the photo floppies (PNG Blobs), keyed by `photoBlobKey` (lot O1). */
const PHOTOS = 'photos';
const SLOT = 'player';

/** Version 2 adds the photo store; version 1 databases are upgraded in place. */
export function openCheckpointStore(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('agi-r', 2);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE)) database.createObjectStore(STORE);
      if (!database.objectStoreNames.contains(PHOTOS)) database.createObjectStore(PHOTOS);
    };
    request.onsuccess = () => {
      const database = request.result;
      database.onversionchange = () => database.close();
      resolve(database);
    };
    request.onerror = () => reject(request.error);
  });
}

export function readCheckpoint(database: IDBDatabase): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const request = database.transaction(STORE).objectStore(STORE).get(SLOT);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/** The saved picture of a floppy photo, if it is there. */
export function readPhotoBlob(database: IDBDatabase, key: string): Promise<Blob | undefined> {
  return new Promise((resolve, reject) => {
    const request = database.transaction(PHOTOS).objectStore(PHOTOS).get(key);
    request.onsuccess = () => resolve(request.result instanceof Blob ? request.result : undefined);
    request.onerror = () => reject(request.error);
  });
}

/** Erases the saved visit and its floppy pictures: the next one starts from the beginning. */
export function eraseCheckpoint(database: IDBDatabase): Promise<void> {
  return new Promise((resolve, reject) => {
    const transaction = database.transaction([STORE, PHOTOS], 'readwrite');
    transaction.objectStore(STORE).delete(SLOT);
    transaction.objectStore(PHOTOS).clear();
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error);
  });
}

/**
 * Writes the checkpoint and the new floppy pictures in one transaction (all or nothing), then
 * deletes the pictures the checkpoint no longer references: replaced photos never pile up.
 */
export function writeCheckpoint(database: IDBDatabase, checkpoint: Checkpoint, pictures: ReadonlyMap<string, Blob> = new Map()): Promise<void> {
  return new Promise((resolve, reject) => {
    const transaction = database.transaction([STORE, PHOTOS], 'readwrite');
    const photos = transaction.objectStore(PHOTOS);
    const referenced = new Set(checkpoint.photos.map(photoBlobKey));
    for (const [key, blob] of pictures) if (referenced.has(key)) photos.put(blob, key);
    transaction.objectStore(STORE).put(checkpoint, SLOT);
    const keys = photos.getAllKeys();
    keys.onsuccess = () => {
      for (const key of keys.result) if (typeof key !== 'string' || !referenced.has(key)) photos.delete(key);
    };
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error);
  });
}
