/**
 * Storage of a branch preview (docs/90, ADR 0160): the previews of the branches are published on the
 * same site as the game (`/AGI-R/apercu/<branche>/`), so they share its localStorage and IndexedDB.
 * A branch that converts a Lab draft or opens a database at a newer version would break the drafts of
 * the published game. A preview build (`AGI_R_STORE_PREFIX` set, vite.config.ts) gives each of its
 * keys and databases its own prefix; the published game is built without it. Imported first by both
 * entries (src/game.ts, src/main.ts).
 *
 * An exported game (docs/184) is recognised by the mark the Lab writes in its page: two games in two
 * folders of the same site each keep their own saves. The folder names them, not the game's id: a
 * new version put in the same folder finds the saves of the one before.
 */
declare const __AGI_R_STORE_PREFIX__: string;

/** Name of the mark (`<meta>`) in the page of an exported game (`apps/hosted-game.ts` writes it). */
export const EXPORTED_MARK = 'agi-r-exported';
const exported = typeof document !== 'undefined' && document.querySelector(`meta[name="${EXPORTED_MARK}"]`) ? `jeu:${new URL('./', location.href).pathname}:` : '';
const prefix = __AGI_R_STORE_PREFIX__ + exported;
if (prefix) isolateStorage(prefix);

export function isolateStorage(prefix: string) {
  const proto = Storage.prototype;
  const { getItem, setItem, removeItem } = proto;
  proto.getItem = function (this: Storage, key: string) { return getItem.call(this, prefix + key); };
  proto.setItem = function (this: Storage, key: string, value: string) { setItem.call(this, prefix + key, value); };
  proto.removeItem = function (this: Storage, key: string) { removeItem.call(this, prefix + key); };
  if (typeof indexedDB === 'undefined') return;
  const open = indexedDB.open.bind(indexedDB);
  const remove = indexedDB.deleteDatabase.bind(indexedDB);
  indexedDB.open = (name: string, version?: number) => version === undefined ? open(prefix + name) : open(prefix + name, version);
  indexedDB.deleteDatabase = (name: string) => remove(prefix + name);
}
