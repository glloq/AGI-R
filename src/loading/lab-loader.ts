import { nextPaint, type BootUpdate } from './browser';

/**
 * The one loading window of the Studio and the Lab (docs/154, greg 2026-12-22): greg's AGI-R / LAB
 * cube, what is loading in the words of the Neural Boot's terminal, and a bar. Its markup and styles
 * are inline in studio/index.html, so it is painted before any script; only `transform` moves (cube,
 * bar): the browser's compositor keeps them moving while a scene being built freezes the page.
 *
 * It shows for a wait the author can feel only. How long each load took is kept in this browser: one
 * that was short last time stays silent, a long one says about how long it takes. A load never seen
 * before shows it at once, as the page may freeze before a timer could.
 */

/** Under this, a load that is known to be short shows nothing (ms). */
export const SHORT_LOAD_MS = 500;
/** From this, the window says about how long the load takes (ms). */
export const LONG_LOAD_MS = 2000;
/** An atelier or a load believed short shows the window only once it lasts this long (ms). */
const PATIENCE_MS = 600;
const LOG_LINES = 4;
const STORE = 'agi-r-lab-load-times';
const STORE_ENTRIES = 60;

/** Words of the session's states, shared with the game, shortened for the log; and how far each is. */
const STEPS: Record<string, [line: string, progress: number]> = {
  'Validation de la salle et préparation WebGL…': ['Salle et contexte WebGL', 0.6],
  'Préparation des shaders…': ['Compilation des shaders', 0.7],
  'Préparation des lumières…': ['Lumières et effets de la salle', 0.75],
};

/** « environ 4 s » for a load worth announcing, undefined otherwise. Pure. */
export const announcedTime = (expected: number | undefined) =>
  (expected !== undefined && expected >= LONG_LOAD_MS ? `environ ${Math.round(expected / 1000)} s` : undefined);

/** Whether a load shows the window at once, from how long it took last time. Pure. */
export const showsAtOnce = (expected: number | undefined) => expected === undefined || expected >= SHORT_LOAD_MS;

function readTimes(): Record<string, number> {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(STORE) ?? '{}');
    return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, number> : {};
  } catch {
    return {};
  }
}
function expectedTime(key: string | undefined) {
  const value = key === undefined ? undefined : readTimes()[key];
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}
function keepTime(key: string, ms: number) {
  // The latest last: the oldest entries go first.
  const kept = Object.entries(readTimes()).filter(([name]) => name !== key).slice(1 - STORE_ENTRIES);
  try { localStorage.setItem(STORE, JSON.stringify(Object.fromEntries([...kept, [key, Math.round(ms)]]))); } catch { /* private browsing */ }
}

interface Line { text: string; done: boolean }

function createLoader(root: HTMLElement) {
  const log = root.querySelector<HTMLElement>('[data-load-log]')!;
  const message = root.querySelector<HTMLElement>('[data-boot-message]')!;
  const time = root.querySelector<HTMLElement>('[data-load-time]')!;
  const fill = root.querySelector<HTMLElement>('[data-load-fill]')!;
  const actions = root.querySelector<HTMLElement>('[data-load-actions]')!;
  root.querySelector<HTMLButtonElement>('[data-boot-retry]')!.onclick = () => location.reload();

  let lines: Line[] = [];
  /** The line of the scene's current step (the others belong to files being fetched). */
  let current: Line | undefined;
  let progress = 0;
  /** A scene (or the page) loading: from its first step to its first image. */
  let scene: { key: string | undefined; since: number } | undefined;
  /** Ateliers and other parts being fetched. */
  let parts = 0;
  let failed = false;
  /** Key of the scene about to load, told just before its session starts. */
  let nextKey: string | undefined;
  let patience: ReturnType<typeof setTimeout> | undefined;

  root.querySelector<HTMLButtonElement>('[data-load-close]')!.onclick = () => {
    failed = false;
    if (!scene && !parts) hide();
  };

  function draw() {
    const shown = lines.slice(-LOG_LINES);
    log.textContent = shown.map(line => `[${line.done ? 'OK' : '>>'}] ${line.text}`).join('\n');
    if (!failed) message.textContent = lines.filter(line => !line.done).at(-1)?.text ?? '';
    fill.style.transform = `scaleX(${progress})`;
  }
  function show() {
    clearTimeout(patience);
    patience = undefined;
    root.hidden = false;
  }
  function hide() {
    clearTimeout(patience);
    patience = undefined;
    root.hidden = true;
    lines = [];
    progress = 0;
    time.textContent = '';
  }
  function showSoon(atOnce: boolean) {
    if (!root.hidden) return;
    if (atOnce) show();
    else patience ??= setTimeout(show, PATIENCE_MS);
  }
  function clearError() {
    if (!failed) return;
    failed = false;
    lines = [];
    progress = 0;
  }
  function setError(text: string) {
    failed = true;
    scene = undefined;
    message.textContent = text;
    show();
  }
  /** Role, buttons and message follow the error. */
  function drawState() {
    message.setAttribute('role', failed ? 'alert' : 'status');
    root.classList.toggle('lab-loader--error', failed);
    actions.hidden = !failed;
  }

  function begin(key: string | undefined, since = performance.now()) {
    clearError();
    if (scene) {
      // Another scene asked for before the first one is on screen: its time would mean nothing.
      if (key !== scene.key) scene.key = undefined;
      return;
    }
    scene = { key, since };
    const expected = expectedTime(key);
    time.textContent = announcedTime(expected) ?? '';
    showSoon(showsAtOnce(expected));
  }
  function step(text: string, value: number) {
    if (current?.text !== text || !lines.includes(current)) {
      if (current) current.done = true;
      lines.push(current = { text, done: false });
    }
    progress = Math.max(progress, value);
    draw();
  }
  function endScene() {
    if (scene?.key) keepTime(scene.key, performance.now() - scene.since);
    if (current) current.done = true;
    scene = undefined;
    root.classList.remove('lab-loader--start');
    if (!parts && !failed) hide();
  }

  return {
    begin(key: string | undefined, text: string, value: number, since?: number) {
      begin(key, since);
      step(text, value);
      drawState();
    },
    expect(key: string) { nextKey = key; },
    update(update: BootUpdate) {
      if (update.state === 'ready') endScene();
      else if (update.state === 'error') setError(update.text);
      else {
        const [text, value] = STEPS[update.text] ?? [update.text.replace(/…/g, ''), 0.5];
        if (scene) {
          if (nextKey && scene.key !== nextKey && !scene.key?.startsWith('page')) scene.key = undefined;
        } else begin(nextKey);
        nextKey = undefined;
        step(text, value + (1 - value) * (update.progress ?? 0));
      }
      drawState();
    },
    /** Lines of the start of the page, done one by one as their files arrive. */
    async tasks<T extends readonly unknown[]>(list: { readonly [K in keyof T]: readonly [string, Promise<T[K]>] }, upTo: number): Promise<T> {
      const share = (upTo - progress) / list.length;
      if (current) current.done = true;
      const waits = list.map(([text, promise]) => {
        const line: Line = { text, done: false };
        lines.push(line);
        return promise.then(value => {
          line.done = true;
          progress += share;
          if (scene) draw();
          return value;
        });
      });
      draw();
      return await Promise.all(waits) as unknown as T;
    },
    /** A part of the Lab fetched on its first use (an atelier): shown only if the network is slow. */
    async part<T>(text: string, promise: Promise<T>): Promise<T> {
      clearError();
      drawState();
      const line: Line = { text, done: false };
      parts++;
      lines.push(line);
      if (!scene) progress = Math.max(progress, 0.3);
      draw();
      showSoon(false);
      try {
        return await promise;
      } finally {
        parts--;
        line.done = true;
        if (!parts && !scene && !failed) hide();
        else draw();
      }
    },
    get shown() { return !root.hidden; },
  };
}

export type LabLoader = ReturnType<typeof createLoader>;
let loader: LabLoader | undefined;

/** The page's window (`#boot` of studio/index.html), following the `agi-boot` states of `app`. */
export function mountLabLoader(app: HTMLElement): LabLoader {
  const shown = loader = createLoader(document.querySelector<HTMLElement>('#boot')!);
  app.addEventListener('agi-boot', event => shown.update((event as CustomEvent<BootUpdate>).detail));
  return shown;
}

/** Tells which scene the next session builds: its loading time is kept under this key. */
export const expectLabLoad = (key: string) => loader?.expect(key);

/**
 * Before a long synchronous step (freeing a scene, building the next one): resolves once the window,
 * if this load is worth it, is on screen (docs/32 § 6, C1).
 */
export async function beginLabLoad(key: string, text: string) {
  if (!loader) return;
  loader.begin(key, text, 0.2);
  if (loader.shown) await nextPaint();
}

/** A module of the Lab fetched on demand, named in the window when it is slow to come. */
export const labPart = <T>(text: string, promise: Promise<T>): Promise<T> => (loader ? loader.part(text, promise) : promise);
