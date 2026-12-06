export interface StudioDraft {
  json: string;
  model?: Blob;
  /** Optional low-poly kit pack edited in Blender (GLB with agirAsset roots). */
  kit?: Blob;
}

const store = 'draft';
/** Recovery drafts of the rooms edited in the Lab (version 2, docs/39 § 10.6): one per room id. */
const rooms = 'rooms';
const sessionKey = 'agi-r-studio-slot';

function draftSlot() {
  let slot = sessionStorage.getItem(sessionKey);
  if (!slot) {
    slot = crypto.randomUUID();
    sessionStorage.setItem(sessionKey, slot);
  }
  return slot;
}

async function useStore<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>, name = store): Promise<T> {
  const database = await new Promise<IDBDatabase>((resolve, reject) => {
    // Version 2 adds the room drafts; an upgrade only adds stores.
    const request = indexedDB.open('agi-r-studio', 2);
    request.onupgradeneeded = () => {
      for (const created of [store, rooms]) if (!request.result.objectStoreNames.contains(created)) request.result.createObjectStore(created);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction(name, mode);
      const request = run(transaction.objectStore(name));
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

/**
 * A room edited in the Lab and not exported yet, as it was when the changes last paused. Read
 * back unvalidated (`room: unknown`): the Lab parses it with the room schema, which migrates it
 * or refuses it, before offering it.
 */
export interface RoomDraft {
  readonly room: unknown;
  /** When it was written (ISO). */
  readonly at: string;
}

export const ROOM_DRAFT_LIMIT = 8;

/** The room drafts kept, newest first (a record without a date is skipped). */
export async function listRoomDrafts(): Promise<RoomDraft[]> {
  if (typeof indexedDB === 'undefined') return [];
  try {
    const values: unknown[] = await useStore('readonly', objectStore => objectStore.getAll(), rooms);
    return values
      .filter((value): value is RoomDraft => typeof (value as Partial<RoomDraft> | undefined)?.at === 'string' && !Number.isNaN(Date.parse((value as RoomDraft).at)))
      .sort((a, b) => b.at.localeCompare(a.at));
  } catch {
    return [];
  }
}

/** Writes the draft of a room (replacing its earlier one); past the limit, the oldest go. */
export async function storeRoomDraft(id: string, room: unknown, at: string) {
  await useStore('readwrite', objectStore => objectStore.put({ room, at }, id), rooms);
  if (await useStore('readonly', objectStore => objectStore.count(), rooms) <= ROOM_DRAFT_LIMIT) return;
  const keys = await useStore('readonly', objectStore => objectStore.getAllKeys(), rooms);
  const values: unknown[] = await useStore('readonly', objectStore => objectStore.getAll(), rooms);
  const dated = keys.map((key, index) => ({ key, at: String((values[index] as Partial<RoomDraft> | undefined)?.at ?? '') })).sort((a, b) => b.at.localeCompare(a.at));
  for (const old of dated.slice(ROOM_DRAFT_LIMIT)) await clearRoomDraft(String(old.key));
}

export function clearRoomDraft(id: string) {
  return useStore('readwrite', objectStore => objectStore.delete(id), rooms);
}
