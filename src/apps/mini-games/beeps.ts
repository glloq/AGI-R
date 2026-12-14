/*
 * Lot MJ-7 (docs/86): the small sounds of the mini-games. A few oscillator notes, no file to load:
 * a move, a point, a hit, a lost game, a won game. One audio context for every game, made on the
 * first sound (always after a click or a key: browsers refuse audio before one) and kept. Silent
 * when the player turned the game's sounds off, or when the browser has no audio.
 */
import { audioContext, holdAudioContext, wake } from '../../audio/context';
import { masterVolume } from '../../audio/volume';

export type Beep = 'move' | 'good' | 'bad' | 'lose' | 'win';

/** Notes of each sound: frequency (Hz), start and length (s); one wave and loudness per sound. */
const RECIPES: Record<Beep, { wave: OscillatorType; gain: number; notes: readonly (readonly [number, number, number])[] }> = {
  move: { wave: 'square', gain: 0.03, notes: [[660, 0, 0.04]] },
  good: { wave: 'square', gain: 0.05, notes: [[880, 0, 0.06], [1320, 0.06, 0.08]] },
  bad: { wave: 'sawtooth', gain: 0.05, notes: [[220, 0, 0.12], [165, 0.1, 0.14]] },
  lose: { wave: 'triangle', gain: 0.09, notes: [[392, 0, 0.16], [330, 0.16, 0.16], [262, 0.32, 0.3]] },
  win: { wave: 'triangle', gain: 0.09, notes: [[523, 0, 0.1], [659, 0.1, 0.1], [784, 0.2, 0.1], [1047, 0.3, 0.3]] },
};

let silent = false;
/** The mini-games hold the page's shared context once (audio v2, A1: one context per page). */
let held = false;

/** Plays `beep` unless `on` is false. Never throws: no audio means no sound. */
export function beep(kind: Beep, on: boolean) {
  const loudness = masterVolume();
  if (!on || silent || loudness <= 0) return;
  try {
    const audio = audioContext();
    if (!audio) { silent = true; return; }
    if (!held) { holdAudioContext(); held = true; }
    wake(audio);
    const recipe = RECIPES[kind];
    const start = audio.currentTime + 0.01;
    for (const [hz, at, seconds] of recipe.notes) {
      const tone = audio.createOscillator();
      const level = audio.createGain();
      tone.type = recipe.wave;
      tone.frequency.value = hz;
      level.gain.setValueAtTime(recipe.gain * loudness, start + at);
      level.gain.exponentialRampToValueAtTime(0.0001, start + at + seconds);
      tone.connect(level).connect(audio.destination);
      tone.start(start + at);
      tone.stop(start + at + seconds + 0.02);
    }
    document.body.dataset.miniBeep = kind;
  } catch {
    silent = true;
  }
}

/** MJ-12: one note of `hz` (the quarters of « Séquence »), a little longer than a beep. */
export function note(hz: number, on: boolean) {
  const loudness = masterVolume();
  if (!on || silent || loudness <= 0) return;
  try {
    const audio = audioContext();
    if (!audio) { silent = true; return; }
    if (!held) { holdAudioContext(); held = true; }
    wake(audio);
    const start = audio.currentTime + 0.01;
    const tone = audio.createOscillator();
    const level = audio.createGain();
    tone.type = 'triangle';
    tone.frequency.value = hz;
    level.gain.setValueAtTime(0.1 * loudness, start);
    level.gain.exponentialRampToValueAtTime(0.0001, start + 0.35);
    tone.connect(level).connect(audio.destination);
    tone.start(start);
    tone.stop(start + 0.37);
    document.body.dataset.miniNote = String(hz);
  } catch {
    silent = true;
  }
}

/**
 * A game's counters for its sounds: `score` grows on a point, `hurt` on a hit or a lost life,
 * `moves` changes on a move or a bounce.
 */
export interface Tally { readonly score: number; readonly hurt: number; readonly moves?: number }

/** What a step of an arcade game sounds like, from its counters before and after. */
export function stepBeep(before: Tally, after: Tally): Beep | undefined {
  if (after.hurt > before.hurt) return 'bad';
  if (after.score > before.score) return 'good';
  if (after.moves !== before.moves) return 'move';
  return undefined;
}
