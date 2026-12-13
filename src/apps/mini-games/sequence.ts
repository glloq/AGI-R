/*
 * MJ-2 (docs/86) « Séquence »: four lights flash a code, one more each round; the player plays it
 * back. Three mistakes lose (the round is shown again after a mistake). MJ-12 (greg): a round
 * console in four coloured quarters, each with its own note.
 */
import { random } from '../../content/grid-games';
import { arcade, arcadePreview, clear, disc, orb, type ArcadeGame, type ArcadeState } from './arcade';
import { mix } from './stage';

export interface SequenceState extends ArcadeState { code: number[]; length: number; showing: boolean; clock: number; index: number; errors: number; lives: number; lit: number; litFor: number; flash: number; wrong: number }

const W = 480, H = 360;
const PADS = ['#4fb3e8', '#6fdc8c', '#f2c94c', '#e5604f'];
/** The notes of the quarters (Hz), from the top left clockwise in reading order. */
export const SEQUENCE_NOTES = [330, 277, 440, 165];
const CX = W / 2, CY = H / 2, OUTER = 165, INNER = 48;
/** Quarters in reading order: 0 top left, 1 top right, 2 bottom left, 3 bottom right. */
const START = [Math.PI, -Math.PI / 2, Math.PI / 2, 0];
/** The quarter under a point of the board, or -1 (the hub and the outside play nothing). */
export function quarterAt(x: number, y: number) {
  const dx = x - CX, dy = y - CY, distance = Math.hypot(dx, dy);
  if (distance < INNER || distance > OUTER) return -1;
  return (dy < 0 ? 0 : 2) + (dx < 0 ? 0 : 1);
}

export const sequenceGame: ArcadeGame<SequenceState> = {
  width: W, height: H,
  init(level, seed, tune) {
    const next = random(seed);
    const code = Array.from({ length: Math.min(20, tune?.goal ?? 4 + 2 * level) }, () => Math.floor(next() * 4));
    return { phase: 'ready', code, length: 1, showing: true, clock: -0.6, index: 0, errors: 0, lives: tune?.lives ?? 3, lit: -1, litFor: 0, flash: 0.6 - 0.08 * level, wrong: 0 };
  },
  step(state, input, seconds) {
    state.litFor -= seconds;
    state.wrong -= seconds;
    if (state.litFor <= 0) state.lit = -1;
    if (state.showing) {
      // Each light: lit `flash` seconds, then a short gap.
      state.clock += seconds;
      const period = state.flash + 0.2;
      const at = Math.floor(state.clock / period);
      if (state.clock >= 0 && at < state.length) {
        if (state.clock - at * period < state.flash) { state.lit = state.code[at]!; state.litFor = 0.05; }
      } else if (at >= state.length) { state.showing = false; state.index = 0; }
      return;
    }
    const played = [...[...input.pressed].map(key => ['1', '2', '3', '4'].indexOf(key)).filter(index => index >= 0),
      ...input.taps.map(tap => quarterAt(tap.x, tap.y)).filter(index => index >= 0)];
    for (const choice of played) {
      if (state.showing || state.phase !== 'play') break;
      state.lit = choice;
      state.litFor = 0.25;
      if (choice !== state.code[state.index]) {
        state.errors++;
        state.wrong = 0.5;
        if (state.errors >= state.lives) { state.phase = 'lost'; return; }
        state.showing = true;
        state.clock = -0.8;
        continue;
      }
      state.index++;
      if (state.index < state.length) continue;
      if (state.length >= state.code.length) { state.phase = 'won'; return; }
      state.length++;
      state.showing = true;
      state.clock = -0.7;
    }
  },
  draw(g, state, palette) {
    clear(g, W, H, palette, state.wrong > 0 ? '#3a1612' : undefined);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    disc(g, CX, CY, OUTER + 8, mix(palette.background, '#000000', 0.45));
    for (let index = 0; index < 4; index++) {
      const from = START[index]! + 0.05, to = START[index]! + Math.PI / 2 - 0.05;
      const lit = state.lit === index;
      g.beginPath();
      g.arc(CX, CY, OUTER, from, to);
      g.arc(CX, CY, INNER + 8, to, from, true);
      g.closePath();
      g.fillStyle = lit ? PADS[index]! : mix(PADS[index]!, palette.background, 0.62);
      g.fill();
      if (lit) {
        g.globalAlpha = 0.35;
        g.lineWidth = 10;
        g.strokeStyle = PADS[index]!;
        g.stroke();
        g.globalAlpha = 1;
      }
      const middle = (from + to) / 2, reach = (OUTER + INNER) / 2 + 6;
      g.fillStyle = lit ? '#11181c' : mix(palette.ink, palette.background, 0.35);
      g.font = 'bold 18px sans-serif';
      g.fillText(String(index + 1), CX + Math.cos(middle) * reach, CY + Math.sin(middle) * reach);
    }
    orb(g, CX, CY, INNER, mix(palette.background, palette.ink, 0.12));
    g.fillStyle = palette.ink;
    g.font = 'bold 22px sans-serif';
    g.fillText(`${state.length}/${state.code.length}`, CX, CY + 1);
  },
  status: state => `${state.showing ? 'Regarder' : 'À vous'} · Code : ${state.length} / ${state.code.length} · Erreurs : ${state.errors} / ${state.lives}`,
  voice: state => (state.lit >= 0 ? SEQUENCE_NOTES[state.lit]! : 0),
  tally: state => ({ score: state.length * 100 + state.index, hurt: state.errors }),
};

export const mount = arcade('sequence', sequenceGame);
export const preview = arcadePreview(sequenceGame);
