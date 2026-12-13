/*
 * MJ-4 (docs/86): the player's best result per game and level, kept in this browser (time for an
 * arcade game won, moves for a grid). Nothing is sent anywhere; private browsing keeps nothing.
 */
const KEY = 'agi-r.mini-records';

function read(): Record<string, number> {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, number>; } catch { return {}; }
}

export const recordOf = (key: string): number | undefined => read()[key];

/** Keeps `value` when lower than the record; true when it is a new record. */
export function keepRecord(key: string, value: number): boolean {
  const all = read();
  if (all[key] !== undefined && all[key]! <= value) return false;
  all[key] = value;
  try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* full or private: no record */ }
  return true;
}

export const secondsWords = (seconds: number) => seconds < 60 ? `${seconds.toFixed(1).replace('.', ',')} s` : `${Math.floor(seconds / 60)} min ${String(Math.round(seconds % 60)).padStart(2, '0')}`;
