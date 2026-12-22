/*
 * MJ-3 (docs/86) « Rythme »: notes fall in three columns; play each one when it touches the line.
 * A note let through or a press with no note near counts as a miss.
 */
import { plate } from './industrial';
import { random } from '../../content/grid-games';
import { arcade, arcadePreview, clear, block, roundRect, type ArcadeGame, type ArcadeState } from './arcade';

interface Note { lane: number; y: number }
export interface RhythmState extends ArcadeState { level: number; notes: Note[]; hits: number; misses: number; lives: number; goal: number; wait: number; glow: number[]; next: () => number }

const W = 480, H = 360, LINE = 300, LANES = 3, LANE_W = 110, LEFT = (W - LANES * LANE_W) / 2;
const speedOf = (state: RhythmState) => 150 + 40 * state.level;
const KEYS: Record<string, number> = { '1': 0, '2': 1, '3': 2, j: 0, k: 1, l: 2 };

/** A press on a lane: the nearest note within reach is played, else a miss. */
export function press(state: RhythmState, lane: number) {
  const reach = speedOf(state) * 0.17;
  const note = state.notes.filter(item => item.lane === lane && Math.abs(item.y - LINE) <= reach).sort((a, b) => Math.abs(a.y - LINE) - Math.abs(b.y - LINE))[0];
  state.glow[lane] = 0.15;
  if (note) { state.notes.splice(state.notes.indexOf(note), 1); state.hits++; } else state.misses++;
}

export const rhythmGame: ArcadeGame<RhythmState> = {
  width: W, height: H,
  init: (level, seed, tune) => ({ phase: 'ready', level, notes: [], hits: 0, misses: 0, lives: tune?.lives ?? 5, goal: tune?.goal ?? 16 + 4 * level, wait: 0.6, glow: [0, 0, 0], next: random(seed) }),
  step(state, input, seconds) {
    for (const key of input.pressed) if (KEYS[key] !== undefined) press(state, KEYS[key]);
    for (const tap of input.taps) {
      const lane = Math.floor((tap.x - LEFT) / LANE_W);
      if (lane >= 0 && lane < LANES) press(state, lane);
    }
    state.glow = state.glow.map(value => value - seconds);
    state.wait -= seconds;
    if (state.wait <= 0) {
      state.notes.push({ lane: Math.floor(state.next() * LANES), y: -10 });
      // On the beat: half or whole beats, quicker with the level.
      state.wait = (0.85 - 0.12 * state.level) * (state.next() < 0.3 ? 0.5 : 1);
    }
    const speed = speedOf(state);
    for (const note of state.notes) note.y += speed * seconds;
    const before = state.notes.length;
    state.notes = state.notes.filter(note => note.y < LINE + speed * 0.17);
    state.misses += before - state.notes.length;
    if (state.misses >= state.lives) state.phase = 'lost';
    else if (state.hits >= state.goal) state.phase = 'won';
  },
  draw(g, state, palette) {
    if (palette.generation === 'g2') {
      g.fillStyle = palette.background; g.fillRect(0, 0, W, H);
      const reach = speedOf(state) * 0.17;
      g.textAlign = 'center'; g.font = 'bold 20px monospace';
      for (let lane = 0; lane < LANES; lane++) {
        const x = LEFT + lane * LANE_W;
        plate(g, x + 3, 0, LANE_W - 6, H, '#263d4b');
        g.fillStyle = state.glow[lane]! > 0 ? palette.accent : '#36695f';
        g.fillRect(x + 6, LINE - reach, LANE_W - 12, reach * 2);
        g.fillStyle = '#ffffff'; g.fillRect(x + 4, LINE - 2, LANE_W - 8, 4);
        g.fillStyle = palette.background; g.fillRect(x + 23, 326, 64, 29);
        g.fillStyle = palette.ink; g.fillText((lane + 1) + ' ' + 'JKL'[lane], x + LANE_W / 2, 347);
      }
      for (const note of state.notes) {
        const x = LEFT + note.lane * LANE_W;
        plate(g, x + 14, Math.round(note.y) - 9, LANE_W - 28, 18, '#ffbe58');
        g.fillStyle = palette.background; g.fillRect(x + 20, Math.round(note.y) - 2, LANE_W - 40, 4);
      }
      return;
    }
    clear(g, W, H, palette);
    for (let lane = 0; lane < LANES; lane++) {
      g.fillStyle = state.glow[lane]! > 0 ? palette.accent : palette.dim;
      g.globalAlpha = state.glow[lane]! > 0 ? 0.35 : 1;
      roundRect(g, LEFT + lane * LANE_W + 4, -8, LANE_W - 8, H, 8);
      g.fill();
      g.globalAlpha = 1;
      g.fillStyle = palette.ink;
      g.font = 'bold 16px sans-serif';
      g.textAlign = 'center';
      g.fillText(String(lane + 1), LEFT + lane * LANE_W + LANE_W / 2, H - 22);
    }
    g.fillStyle = palette.ink;
    g.fillRect(LEFT, LINE - 2, LANES * LANE_W, 4);
    g.fillStyle = palette.accent;
    for (const note of state.notes) block(g, LEFT + note.lane * LANE_W + 14, note.y - 9, LANE_W - 28, 18, palette.accent, 9);
  },
  status: state => `Notes : ${state.hits} / ${state.goal} · Manquées : ${state.misses} / ${state.lives}`,
  tally: state => ({ score: state.hits, hurt: state.misses }),
};

export const mount = arcade('rhythm', rhythmGame);
export const preview = arcadePreview(rhythmGame);
