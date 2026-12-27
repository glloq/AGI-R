/**
 * The player's keyboard (lot CLAVIER-1, greg 2026-12-27). R-01's commands are read by the PLACE of the keys, so
 * the hands never move from one keyboard to the next; what changes is the letter printed there. A
 * command is named by its AZERTY letter (`z` drives forward, `a` switches view); `keyCap` gives the
 * letter to show. The kind is found alone, or chosen in the gear (« Clavier »). No DOM: the boot
 * screen reads it too.
 */
export type KeyboardKind = 'azerty' | 'qwerty' | 'qwertz' | 'bepo';
export type KeyboardChoice = 'auto' | KeyboardKind;

const CODES = [...'QWERTYUIOPASDFGHJKL'].map(letter => `Key${letter}`).concat('Semicolon', [...'ZXCVBNM'].map(letter => `Key${letter}`));
/** The caps at those places, row after row. */
const CAPS: Readonly<Record<KeyboardKind, string>> = {
  azerty: 'AZERTYUIOPQSDFGHJKLMWXCVBN,',
  qwerty: 'QWERTYUIOPASDFGHJKL;ZXCVBNM',
  qwertz: 'QWERTZUIOPASDFGHJKLÖYXCVBNM',
  bepo: 'BÉPOÈ^VDLJAUIE,CTSRNÀYX.K’Q',
};
export const KEYBOARD_LABELS: Readonly<Record<KeyboardKind, string>> = {
  azerty: 'AZERTY (France, Belgique)', qwerty: 'QWERTY (Québec, Canada)', qwertz: 'QWERTZ (Suisse)', bepo: 'BÉPO',
};

const storageKey = 'agi-r-keyboard';
const isKind = (value: unknown): value is KeyboardKind => typeof value === 'string' && Object.hasOwn(CAPS, value);
const listeners = new Set<() => void>();
let choice: KeyboardChoice | undefined;
let found: KeyboardKind | undefined;

/** The keyboard whose keys give these letters; undefined when they do not tell. */
export function identifyKeyboard(read: (code: string) => string | undefined, now?: KeyboardKind): KeyboardKind | undefined {
  const q = read('KeyQ'), w = read('KeyW'), y = read('KeyY');
  if (q === 'a' || w === 'z' || read('KeyA') === 'q') return 'azerty';
  if (q === 'b' || w === 'é') return 'bepo';
  if (y === 'z') return 'qwertz';
  if (y === 'y') return 'qwerty';
  // Q and W are at the same place on a QWERTZ: they do not rule it out.
  if (q === 'q' || w === 'w') return now === 'qwertz' ? now : 'qwerty';
  return undefined;
}

/** The likely keyboard of a browser language, until a key tells better. */
export function keyboardOfLanguage(language: string): KeyboardKind {
  if (/^(de|\w+-(CH|LI))\b/i.test(language)) return 'qwertz';
  return /^fr\b(?!-CA)/i.test(language) ? 'azerty' : 'qwerty';
}

function discover(kind: KeyboardKind | undefined) {
  if (!kind || kind === found) return;
  const before = keyboardKind();
  found = kind;
  if (keyboardKind() !== before) for (const listener of [...listeners]) listener();
}

let asked = false;
/** Chrome and Edge tell the letters of the keys; elsewhere the first keys pressed do. */
function ask() {
  asked = true;
  const { keyboard } = navigator as Navigator & { keyboard?: { getLayoutMap?: () => Promise<ReadonlyMap<string, string>> } };
  // Refused in a frame of another site: the language, then the keys.
  void keyboard?.getLayoutMap?.().then(map => discover(identifyKeyboard(code => map.get(code)))).catch(() => undefined);
}

/** What the player chose in the gear, « auto » unless they did; kept by the browser. */
export function keyboardChoice(next?: KeyboardChoice): KeyboardChoice {
  if (next !== undefined) {
    choice = next;
    try { localStorage.setItem(storageKey, next); } catch { /* this page only */ }
    for (const listener of [...listeners]) listener();
  } else if (choice === undefined) {
    let kept: string | null = null;
    try { kept = localStorage.getItem(storageKey); } catch { /* storage refused */ }
    choice = isKind(kept) ? kept : 'auto';
  }
  return choice;
}

/** The keyboard found alone. */
export function foundKeyboard(): KeyboardKind {
  if (!asked) ask();
  return found ??= keyboardOfLanguage(navigator.language);
}

/** The keyboard whose letters are shown. */
export function keyboardKind(): KeyboardKind {
  const chosen = keyboardChoice();
  return chosen === 'auto' ? foundKeyboard() : chosen;
}

/** Calls back when the letters to show change. */
export function onKeyboard(listener: () => void, signal?: AbortSignal) {
  listeners.add(listener);
  const stop = () => { listeners.delete(listener); };
  signal?.addEventListener('abort', stop, { once: true });
  return stop;
}

/** The letter printed on a key, from its place (`KeyW`). */
export const capAt = (code: string, kind = keyboardKind()) => CAPS[kind][CODES.indexOf(code)];

/** The letter printed on the key of a command named by its AZERTY letter; any other name is kept. */
export function keyCap(key: string, kind = keyboardKind()): string {
  const place = key.length === 1 ? CAPS.azerty.indexOf(key.toUpperCase()) : -1;
  return place < 0 ? key : CAPS[kind][place]!;
}

const LONE = /(?<![\p{L}\p{N}])[A-Z](?![\p{L}\p{N}-])/gu;
/** A text written for an AZERTY keyboard with the player's letters: « touche C », and the keys of a board or a message, `[Z]`. */
export function keyText(text: string, kind = keyboardKind()) {
  if (kind === 'azerty') return text;
  const fit = (keys: string) => keys.replace(LONE, key => keyCap(key, kind));
  return text.replace(/\[[^\]]{1,12}\]|\b[Tt]ouche [A-Z](?![\p{L}\p{N}-])/gu, fit);
}

/**
 * The command of a key event: the AZERTY letter of its place, else its own name in lower case. 1, 2
 * and 3 are read as digits without Maj; the other digits keep their sign (« - » is on the 6 of an AZERTY).
 */
export function controlKey(event: Pick<KeyboardEvent, 'code' | 'key'>): string {
  const place = CODES.indexOf(event.code);
  if (place >= 0) return CAPS.azerty[place]!.toLowerCase();
  return /^Digit[1-3]$/.test(event.code) ? event.code.slice(5) : event.key.toLowerCase();
}

/** A key pressed alone tells the keyboard too (Firefox, Safari). */
export function learnKeyboard(event: Pick<KeyboardEvent, 'code' | 'key' | 'ctrlKey' | 'metaKey' | 'altKey'>) {
  if (keyboardChoice() === 'auto' && !event.ctrlKey && !event.metaKey && !event.altKey) {
    discover(identifyKeyboard(code => code === event.code ? event.key.toLowerCase() : undefined, foundKeyboard()));
  }
}
