/**
 * The marks of the furniture « Meubler » drew (docs/241), kept by the browser so that « Autre tirage »
 * and « Retirer ces meubles » still know it after the Lab is opened again. By room of the plan; a
 * mark holds the exact state of a piece of furniture, so the room of another level never matches.
 * Never in the level nor in the game. Read defensively, the latest kept.
 */
const KEY = 'agi-r-meubler';
const MOST_MARKS = 1000;
const MOST_ROOMS = 60;
type Store = Pick<Storage, 'getItem' | 'setItem'>;

let known: Map<string, Set<string>> | undefined;
const browser = (): Store | undefined => {
  try { return localStorage; } catch { return undefined; }
};

function read(storage: Store | undefined): Map<string, Set<string>> {
  const found = new Map<string, Set<string>>();
  try {
    const raw: unknown = JSON.parse(storage?.getItem(KEY) ?? 'null');
    if (Array.isArray(raw)) for (const entry of raw.slice(-MOST_ROOMS) as unknown[]) {
      if (!Array.isArray(entry) || typeof entry[0] !== 'string' || !Array.isArray(entry[1])) continue;
      found.set(entry[0], new Set((entry[1] as unknown[]).filter(mark => typeof mark === 'string').slice(-MOST_MARKS)));
    }
  } catch { /* a damaged record: nothing known */ }
  return found;
}

export const keptMarks = (room: string, storage = browser()): ReadonlySet<string> => (known ??= read(storage)).get(room) ?? new Set();

export function keepMarks(room: string, marks: readonly string[], storage = browser()): void {
  // Another tab of the Lab may have drawn meanwhile: its marks are kept too.
  const all = read(storage);
  const before = [...all.get(room) ?? [], ...keptMarks(room, storage)];
  all.delete(room);
  all.set(room, new Set([...before, ...marks].slice(-MOST_MARKS)));
  known = all;
  try { storage?.setItem(KEY, JSON.stringify([...all].slice(-MOST_ROOMS).map(([id, list]) => [id, [...list]]))); } catch { /* this visit only */ }
}

/** Forgets what was read, as a new visit does (tests). */
export const forgetMarks = () => { known = undefined; };
