/**
 * The name the author signs with (level sheet, author's notes): the one they typed themselves, kept
 * by this browser and offered again. Never filled from anything else: level files are public.
 */
const KEY = 'agi-r-author';
export const AUTHOR_NAME_MAX = 40;

export function readAuthorName(): string {
  try {
    return (localStorage.getItem(KEY) ?? '').trim().slice(0, AUTHOR_NAME_MAX);
  } catch {
    return '';
  }
}

/** Keeps the name typed; an empty one is forgotten. Storage refused: nothing is kept. */
export function keepAuthorName(name: string): void {
  const kept = name.trim().slice(0, AUTHOR_NAME_MAX);
  try {
    if (kept) localStorage.setItem(KEY, kept);
    else localStorage.removeItem(KEY);
  } catch {
    // Private or full storage: typed again next time.
  }
}
