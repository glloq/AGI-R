/*
 * Lot MJ-2 (docs/86): the loop shared by the arcade mini-games. Each game is a pure state
 * (`init`, `step`) and a drawing; this module reads the keys and the pointer, steps the game at
 * most 30 times a second (docs/03: no extra frame), and draws the start, lost and won screens.
 */
import { LEVEL_WORDS, MINI_GAMES, levelOf, type MiniGameId } from '../../content/mini-games';
import { MINI_GAME_RULES } from '../../content/mini-game-rules';
import { keepRecord, recordOf, secondsWords } from './records';
import { beep, note, stepBeep, type Tally } from './beeps';
import { soundEnabled } from '../layout';
import { canvasPoint, mix, sharpen, stageCanvas, type MiniGameContext, type MountMiniGame, type Palette } from './stage';

export type Phase = 'ready' | 'play' | 'won' | 'lost';

export interface ArcadeInput {
  readonly left: boolean;
  readonly right: boolean;
  readonly up: boolean;
  readonly down: boolean;
  /** Keys pressed since the last step (lower case: ' ', '1', 'arrowleft'…). */
  readonly pressed: ReadonlySet<string>;
  /** The pointer over the canvas, in canvas units (mouse or finger). */
  readonly pointer?: { readonly x: number; readonly y: number };
  /** Clicks and taps since the last step; `alt`: right click (MJ-3, to mark). */
  readonly taps: readonly { readonly x: number; readonly y: number; readonly alt?: boolean }[];
}

export interface ArcadeState { phase: Phase }

/** MJ-3 (answer 566): lives and score set by the author; absent = the level's. */
export interface Tune { readonly lives?: number | undefined; readonly goal?: number | undefined; readonly from?: number | undefined }

export interface ArcadeGame<S extends ArcadeState> {
  readonly width: number;
  readonly height: number;
  /** `level` -1 (discovery), 0 (easy) … 3 (expert), 4 (master) (JEUX-3); the same seed always gives the same game; `tune`: the author's lives and goal (MJ-3). */
  init(level: number, seed: number, tune?: Tune): S;
  /** Only step on a fresh press or tap. Return false for an input with no visible effect. */
  readonly eventDriven?: true;
  /** An event-driven board may need the normal clock while a direction is held. */
  readonly repeatDirections?: true;
  /** Run only until a pending reveal or flash ends. */
  needsTime?(state: S): boolean;
  /** Advances `seconds` (at most 0.05); sets `phase` to won or lost. */
  step(state: S, input: ArcadeInput, seconds: number): void | boolean;
  draw(g: CanvasRenderingContext2D, state: S, palette: Palette): void;
  /** The line at the bottom of the window. */
  status(state: S): string;
  /** MJ-7: the counters its sounds follow (a point, a hit, a move). */
  tally(state: S): Tally;
  /** MJ-12: a note (Hz) the game sounds while it is > 0, played once each time it changes (Séquence). */
  voice?(state: S): number;
  /** Games played by clicks only start at the first click on the board (default: any key or click). */
  readonly startsOnTap?: boolean;
  readonly alternateTap?: true;
}

export const NO_INPUT: ArcadeInput = { left: false, right: false, up: false, down: false, pressed: new Set(), taps: [] };

const LEFT = new Set(['arrowleft', 'q', 'a']), RIGHT = new Set(['arrowright', 'd']);
const UP = new Set(['arrowup', 'z', 'w']), DOWN = new Set(['arrowdown', 's']);

/** Steps a state for `seconds` with the same input, in small steps (tests and the loop). */
export function run<S extends ArcadeState>(game: ArcadeGame<S>, state: S, input: ArcadeInput | ((state: S) => ArcadeInput), seconds: number) {
  for (let left = seconds; left > 1e-9 && state.phase === 'play'; left -= 0.05) game.step(state, typeof input === 'function' ? input(state) : input, Math.min(0.05, left));
}

/** The window's part of an arcade game: canvas, inputs, loop, overlays. */
export function arcade<S extends ArcadeState>(id: MiniGameId, game: ArcadeGame<S>): MountMiniGame {
  return (context: MiniGameContext) => {
    const about = MINI_GAMES[id], rules = MINI_GAME_RULES[id];
    // MJ-6: two losses in a row offer « Plus facile » (one level down, while the window is open).
    let level = levelOf(context.settings.size);
    let losses = 0;
    const canvas = stageCanvas(game.width, game.height, id);
    canvas.setAttribute('aria-label', `Mini-jeu « ${about.label} » : ${rules.rule.toLowerCase()}. ${rules.hint}`);
    const g = canvas.getContext('2d');
    const tune: Tune = { lives: context.settings.lives, goal: context.settings.goal, from: context.settings.from };
    const fresh = () => game.init(level, context.settings.seed, tune);
    let state = fresh();
    let won = context.solved;
    const held = new Set<string>();
    const pressed = new Set<string>();
    let taps: { x: number; y: number; alt?: boolean }[] = [];
    let pointer: { x: number; y: number } | undefined;
    let frame = 0, last = 0, decision = 0;
    const release = () => {
      held.clear();
      if (game.repeatDirections || game.needsTime) { cancelAnimationFrame(frame); frame = 0; }
    };
    // MJ-4: the time of the game, for the record of this game and level in this browser.
    const recordKey = () => `${id}:${level}:${tune.lives ?? ''}:${tune.goal ?? ''}${tune.from ? `:${tune.from}` : ''}`;
    let played = 0, newRecord = false, ended = 0;
    // MJ-5: P (or leaving the board) pauses a game being played; a click or P again goes on.
    let pausedGame = false;
    const record = () => { const best = recordOf(recordKey()); return best === undefined ? '' : ` · Record : ${secondsWords(best)}`; };

    const show = () => {
      canvas.dataset.miniPhase = state.phase;
      canvas.dataset.miniStatus = game.status(state);
      context.status(state.phase === 'won' ? `${rules.done} En ${secondsWords(played)}${newRecord ? ' : nouveau record !' : record()}` : state.phase === 'lost' ? `Perdu. ${game.status(state)}` : `${game.status(state)}${state.phase === 'ready' ? record() : ''}`);
      if (g) game.draw(g, state, context.palette);
      if (context.card) {
        // JEUX-4: the window lays a real card over the board; the text of a loss is the game's line.
        const playing = state.phase === 'play' && !pausedGame;
        const best = recordOf(recordKey());
        context.card(playing ? undefined : {
          kind: pausedGame ? 'pause' : state.phase as Exclude<Phase, 'play'>,
          level: LEVEL_WORDS[level + 1]!,
          ...(pausedGame || state.phase === 'ready' ? {} : { text: state.phase === 'won' ? `${resultOf(rules.done)} En ${secondsWords(played)}.` : game.status(state) }),
          ...(newRecord && state.phase === 'won' ? { record: 'Nouveau record !' } : best === undefined ? {} : { record: `Record : ${secondsWords(best)}` }),
          go: () => { if (pausedGame) pause(false); else start(); canvas.focus(); },
        });
        return;
      }
      if (!g || (state.phase === 'play' && !pausedGame)) return;
      // Start, lost and won screens: a card over the dimmed board (MJ-11).
      const tint = state.phase === 'won' && !pausedGame ? context.palette.good : state.phase === 'lost' && !pausedGame ? context.palette.bad : context.palette.accent;
      g.fillStyle = 'rgba(0, 0, 0, 0.45)';
      g.fillRect(0, 0, game.width, game.height);
      const cw = Math.min(game.width - 40, 400), ch = 150, cx = (game.width - cw) / 2, cy = game.height / 2 - 82;
      roundRect(g, cx, cy, cw, ch, 14);
      g.fillStyle = 'rgba(12, 16, 20, 0.88)';
      g.fill();
      g.lineWidth = 2;
      g.strokeStyle = tint;
      g.stroke();
      g.fillStyle = tint;
      g.fillRect(cx + 24, cy + 64, cw - 48, 2);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const lines = pausedGame ? ['Pause', game.status(state), 'Clic ou P pour reprendre'] : state.phase === 'ready' ? [about.label, rules.rule, game.startsOnTap ? 'Clic pour commencer · P : pause' : 'Clic ou Espace pour commencer · P : pause']
        : state.phase === 'lost' ? ['Perdu', game.status(state), 'Clic ou Espace pour rejouer'] : ['Réussi', rules.done, context.solved ? 'Déjà réussi avant' : ''];
      g.fillStyle = tint;
      g.font = 'bold 30px sans-serif';
      g.fillText(lines[0]!, game.width / 2, game.height / 2 - 36);
      g.fillStyle = '#e8eef1';
      g.font = '15px sans-serif';
      wrap(g, lines[1]!, game.width / 2, game.height / 2 + 4, cw - 36);
      g.font = '13px sans-serif';
      g.fillText(lines[2]!, game.width / 2, game.height / 2 + 52);
    };

    const wake = () => {
      if (!frame && state.phase === 'play' && game.needsTime?.(state)) {
        last = performance.now();
        frame = requestAnimationFrame(tick);
      }
    };
    const tick = (time: number) => {
      frame = 0;
      // JEUX-2: a game taken out of the page (the Lab sheet drawn again) stops at once.
      if (state.phase !== 'play' || pausedGame || !canvas.isConnected) return;
      // 30 frames a second at most: the 3D view behind keeps its own cadence.
      const seconds = last ? Math.min(0.1, (time - last) / 1000) : 1 / 30;
      if (seconds < 1 / 31) { frame = requestAnimationFrame(tick); return; }
      last = time;
      const input: ArcadeInput = { left: [...LEFT].some(key => held.has(key)), right: [...RIGHT].some(key => held.has(key)),
        up: [...UP].some(key => held.has(key)), down: [...DOWN].some(key => held.has(key)), pressed: new Set(pressed), taps, ...(pointer ? { pointer } : {}) };
      pressed.clear();
      taps = [];
      advance(input, seconds);
      if (state.phase === 'play' && (!game.eventDriven || held.size || game.needsTime?.(state))) frame = requestAnimationFrame(tick);
    };

    // An event-driven game has no frames between decisions. Count all the time
    // spent thinking, including the final confirmation, without the physics cap.
    const countThinking = () => {
      const now = performance.now();
      played += (now - decision) / 1000;
      decision = now;
    };
    const advance = (input: ArcadeInput, seconds: number) => {
      const before = game.tally(state);
      const heard = game.voice?.(state) ?? 0;
      if (game.eventDriven) {
        if (!canvas.isConnected) return;
        let changed = false;
        // Repeats use the same bounded substeps as the real-time loop.
        let left = seconds;
        do {
          if (game.step(state, input, Math.min(0.05, left)) !== false) changed = true;
          left -= 0.05;
        } while (left > 1e-9 && state.phase === 'play');
        if (!changed) return;
        if (state.phase !== 'play') release();
        countThinking();
      } else {
        // Keys and taps count once, in the first small step.
        let first = true;
        for (let left = seconds; left > 1e-9 && state.phase === 'play'; left -= 0.05) {
          game.step(state, first ? input : { ...input, pressed: new Set(), taps: [] }, Math.min(0.05, left));
          first = false;
        }
        played += seconds;
      }
      const sound = (state.phase as Phase) === 'won' ? 'win' : (state.phase as Phase) === 'lost' ? 'lose' : stepBeep(before, game.tally(state));
      if (sound) beep(sound, soundEnabled());
      const voice = game.voice?.(state) ?? 0;
      if (voice > 0 && voice !== heard) note(voice, soundEnabled());
      if (context.session && (state.phase as Phase) === 'won') newRecord = keepRecord(recordKey(), Math.round(played * 10) / 10);
      if ((state.phase as Phase) !== 'play') ended = performance.now();
      if ((state.phase as Phase) === 'won' && !won) { won = true; context.win(); }
      if ((state.phase as Phase) === 'lost') {
        losses++;
        if (losses >= 2 && level > -1 && !context.settings.strict) context.easier?.(() => { level--; losses = 0; context.easier?.(undefined); state = fresh(); show(); });
      }
      show();
      if (seconds === 0) wake();
    };
    const pause = (on: boolean) => {
      if (pausedGame === on) return;
      pausedGame = on;
      canvas.dataset.miniPaused = String(on);
      release();
      if (game.eventDriven) {
        if (on) countThinking();
        else { decision = performance.now(); wake(); }
      } else if (on) { cancelAnimationFrame(frame); frame = 0; } else { last = 0; if (!frame) frame = requestAnimationFrame(tick); }
      show();
    };
    const start = () => {
      if (state.phase === 'lost' || state.phase === 'won') state = fresh();
      state.phase = 'play';
      played = 0;
      newRecord = false;
      last = 0;
      pressed.clear();
      taps = [];
      if (game.eventDriven) { decision = performance.now(); wake(); }
      else if (!frame) frame = requestAnimationFrame(tick);
      show();
    };

    const events = new AbortController();
    const listen = <K extends keyof HTMLElementEventMap>(type: K, handler: (event: HTMLElementEventMap[K]) => void) =>
      canvas.addEventListener(type, handler, { signal: events.signal });
    if (game.eventDriven) document.addEventListener('visibilitychange', () => {
      if (document.hidden && state.phase === 'play') pause(true);
    }, { signal: events.signal });
    listen('keydown', event => {
      const key = event.key.toLowerCase();
      if (key === 'escape' || key === 'tab' || event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      event.stopPropagation();
      if (game.eventDriven && (event.repeat || document.hidden)) return;
      if (key === 'p' && state.phase === 'play' && !event.repeat) { pause(!pausedGame); return; }
      if (pausedGame) return;
      if (state.phase !== 'play') {
        // JEUX-4: keys still hit in the heat of a game that just ended do not skip its result.
        if (context.card ? performance.now() - ended < 500 || event.repeat : game.startsOnTap) return;
        if (key === ' ' || key === 'enter') start();
        return;
      }
      if (game.eventDriven) {
        advance({ ...NO_INPUT, pressed: new Set([key]) }, 0);
        if (game.repeatDirections && state.phase === 'play' && (LEFT.has(key) || RIGHT.has(key) || UP.has(key) || DOWN.has(key))) {
          held.add(key);
          last = performance.now();
          if (!frame) frame = requestAnimationFrame(tick);
        }
        return;
      }
      held.add(key);
      if (!event.repeat) pressed.add(key);
    });
    listen('contextmenu', event => event.preventDefault());
    listen('keyup', event => {
      if (held.delete(event.key.toLowerCase()) && !held.size && game.repeatDirections) release();
    });
    listen('blur', () => { held.clear(); if (state.phase === 'play') pause(true); });
    if (!game.eventDriven) listen('pointermove', event => { pointer = canvasPoint(canvas, event); });
    listen('pointerdown', event => {
      if (game.eventDriven && (document.hidden || (event.button !== 0 && !(game.alternateTap && event.button === 2)))) return;
      canvas.focus();
      const point = canvasPoint(canvas, event);
      pointer = point;
      if (pausedGame) { pause(false); return; }
      if (state.phase !== 'play') {
        // JEUX-4: once over, only « Rejouer » starts again: the result stays readable.
        if (!context.card || state.phase === 'ready') start();
        return;
      }
      if (game.eventDriven) {
        advance({ ...NO_INPUT, taps: [event.button === 2 ? { ...point, alt: true } : point] }, 0);
        return;
      }
      taps.push(event.button === 2 ? { ...point, alt: true } : point);
    });
    const settle = sharpen(canvas, show);
    show();
    return {
      element: canvas,
      focus: () => canvas.focus(),
      pause: () => { if (state.phase === 'play') pause(!pausedGame); },
      restart: () => {
        pausedGame = false;
        if (game.eventDriven) { release(); delete canvas.dataset.miniPaused; }
        state = fresh();
        show();
      },
      dispose: () => { events.abort(); settle(); cancelAnimationFrame(frame); frame = 0; },
    };
  };
}

/** « Réussi : viseur calibré. » under a title that already says « Réussi ». */
export const resultOf = (done: string) => done.replace(/^Réussi : (.)/, (_, first: string) => first.toUpperCase());

/** Text on two lines at most, centred. */
function wrap(g: CanvasRenderingContext2D, text: string, x: number, y: number, width: number) {
  const words = text.split(' ');
  let line = '';
  const lines: string[] = [];
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (g.measureText(next).width > width && line) { lines.push(line); line = word; } else line = next;
  }
  lines.push(line);
  lines.forEach((value, index) => g.fillText(value, x, y + (index - (lines.length - 1) / 2) * 20));
}

/** A circle filled. */
export function disc(g: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string) {
  g.beginPath();
  g.arc(x, y, radius, 0, Math.PI * 2);
  g.fillStyle = color;
  g.fill();
}

/** MJ-11: the boards' backgrounds, drawn once per size and colours, then copied each frame. */
const backdrops = new Map<string, HTMLCanvasElement>();

/**
 * The board's background (MJ-11): a soft light from the top, a faint dot grid and darker corners,
 * from a cached picture (one copy per frame). `color` alone gives a plain fill.
 */
export function clear(g: CanvasRenderingContext2D, width: number, height: number, palette: Palette, color?: string) {
  if (color || typeof document === 'undefined') {
    g.fillStyle = color ?? palette.background;
    g.fillRect(0, 0, width, height);
    return;
  }
  const key = `${width}x${height}:${palette.background}:${palette.ink}`;
  let picture = backdrops.get(key);
  if (!picture) {
    picture = document.createElement('canvas');
    picture.width = width;
    picture.height = height;
    const b = picture.getContext('2d');
    if (b) {
      const light = b.createLinearGradient(0, 0, 0, height);
      light.addColorStop(0, mix(palette.background, palette.ink, 0.07));
      light.addColorStop(1, palette.background);
      b.fillStyle = light;
      b.fillRect(0, 0, width, height);
      b.fillStyle = mix(palette.background, palette.ink, 0.1);
      for (let y = 12; y < height; y += 24) for (let x = 12; x < width; x += 24) b.fillRect(x, y, 1.5, 1.5);
      const shade = b.createRadialGradient(width / 2, height / 2, Math.min(width, height) * 0.35, width / 2, height / 2, Math.max(width, height) * 0.75);
      shade.addColorStop(0, 'rgba(0, 0, 0, 0)');
      shade.addColorStop(1, 'rgba(0, 0, 0, 0.28)');
      b.fillStyle = shade;
      b.fillRect(0, 0, width, height);
    }
    // Bound retained RGBA pixels across sizes and palettes (oldest first).
    const bytes = (canvas: HTMLCanvasElement) => canvas.width * canvas.height * 4;
    const limit = 4 * 1024 * 1024;
    if (bytes(picture) <= limit) {
      let total = bytes(picture);
      for (const cached of backdrops.values()) total += bytes(cached);
      for (const [oldest, cached] of backdrops) {
        if (total <= limit) break;
        total -= bytes(cached);
        backdrops.delete(oldest);
      }
      backdrops.set(key, picture);
    }
  }
  g.drawImage(picture, 0, 0);
}

/** A rounded rectangle path (a plain one where the browser has no roundRect). */
export function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath();
  if (typeof g.roundRect === 'function') g.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2)));
  else g.rect(x, y, w, h);
}

/** MJ-11: a raised block: rounded, lit on top, shaded below (paddles, bricks, cards, carts…). */
export function block(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string, r = Math.min(6, w / 4, h / 4)) {
  roundRect(g, x, y, w, h, r);
  g.fillStyle = color;
  g.fill();
  g.fillStyle = 'rgba(255, 255, 255, 0.2)';
  g.fillRect(x + r / 2, y + 1, w - r, Math.max(1.5, Math.min(4, h * 0.2)));
  g.fillStyle = 'rgba(0, 0, 0, 0.22)';
  g.fillRect(x + r / 2, y + h - Math.max(1.5, Math.min(3, h * 0.15)), w - r, Math.max(1.5, Math.min(3, h * 0.15)));
}

/** MJ-11: a ball or a probe: a disc with a small light spot and, when `glow`, a halo. */
export function orb(g: CanvasRenderingContext2D, x: number, y: number, radius: number, color: string, glow = false) {
  if (glow) {
    g.globalAlpha = 0.22;
    disc(g, x, y, radius * 1.7, color);
    g.globalAlpha = 1;
  }
  disc(g, x, y, radius, color);
  g.globalAlpha = 0.55;
  disc(g, x - radius * 0.32, y - radius * 0.32, radius * 0.32, '#ffffff');
  g.globalAlpha = 1;
}

/**
 * MJ-4: the board of a game a moment after it starts, for the Studio sheet (no loop, no input).
 */
export function arcadePreview<S extends ArcadeState>(game: ArcadeGame<S>) {
  return (canvas: HTMLCanvasElement, settings: MiniGameContext['settings'], palette: Palette) => {
    canvas.width = game.width;
    canvas.height = game.height;
    const g = canvas.getContext('2d');
    if (!g) return;
    const state = game.init(levelOf(settings.size), settings.seed, { lives: settings.lives, goal: settings.goal, from: settings.from });
    // JEUX-1: what the level asks, read before the game moves (« Cibles : 0 / 8 · Manquées : 0 / 3 »).
    const start = game.status(state);
    state.phase = 'play';
    run(game, state, NO_INPUT, 1.5);
    game.draw(g, state, palette);
    return start;
  };
}
