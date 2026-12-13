/**
 * Settings of an atelier kept by the browser from one visit to the next, under one storage key per
 * atelier: the amounts of the Meshs top bar and « Palette du niveau seulement » (docs/53 § 7.8), the
 * preview pace of the gestures in Animer (docs/36 § 12.7). Never a document, never a mode that
 * changes what an edit does without being seen (Symétrie X, Rayons X stay off at each visit).
 * Versioned, read defensively: a value that is not a finite number or a boolean is dropped, a
 * number is kept within its field's bounds.
 */
export const KEPT_PREFS_VERSION = 1;
export const MESH_PREFS_KEY = 'agi-r-meshs-prefs';
export const GESTURE_PREFS_KEY = 'agi-r-animer-prefs';
/** Atelier « Sons »: the tab of its left panel (sources or library). */
export const SOUND_PREFS_KEY = 'agi-r-sons-prefs';
/** Most settings kept (a damaged or foreign record cannot grow without bound). */
const MOST = 64;

type Store = Pick<Storage, 'getItem' | 'setItem'>;
type Value = number | boolean;

export class KeptPrefs {
  private readonly values = new Map<string, Value>();

  constructor(private readonly key: string, private readonly storage: Store | undefined = browserStorage()) {
    let raw: unknown;
    try {
      raw = JSON.parse(storage?.getItem(key) ?? 'null');
    } catch {
      return;
    }
    const record = raw as { v?: unknown; values?: unknown } | null;
    if (!record || record.v !== KEPT_PREFS_VERSION || !record.values || typeof record.values !== 'object') return;
    for (const [key, value] of Object.entries(record.values as Record<string, unknown>).slice(0, MOST)) {
      if (key.length > 40) continue;
      if (typeof value === 'boolean' || (typeof value === 'number' && Number.isFinite(value))) this.values.set(key, value);
    }
  }

  /** A kept number, within [min, max] when given; `fallback` when none (or not a number). */
  number(key: string, fallback: number, min = -Infinity, max = Infinity) {
    const value = this.values.get(key);
    return typeof value === 'number' ? Math.min(max, Math.max(min, value)) : fallback;
  }

  flag(key: string, fallback: boolean) {
    const value = this.values.get(key);
    return typeof value === 'boolean' ? value : fallback;
  }

  /** Keeps a setting (a value that is not finite is not kept). Storage refused: kept for this visit. */
  set(key: string, value: Value) {
    if (typeof value === 'number' && !Number.isFinite(value)) return;
    if (this.values.get(key) === value) return;
    if (!this.values.has(key) && this.values.size >= MOST) return;
    this.values.set(key, value);
    try {
      this.storage?.setItem(this.key, JSON.stringify({ v: KEPT_PREFS_VERSION, values: Object.fromEntries(this.values) }));
    } catch {
      // Private or full storage: the setting lasts this visit only.
    }
  }
}

function browserStorage(): Store | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage;
  } catch {
    return undefined;
  }
}
