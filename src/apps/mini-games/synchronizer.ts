import { pulse, shift, syncRound, type Train } from '../../content/synchronizer';
import { arcade, arcadePreview, type ArcadeGame, type ArcadeState } from './arcade';

interface State extends ArcadeState {
  train: Train;
  selected: number;
  moves: number;
  errors: number;
  feedback: string;
}

const top = (i: number) => 60 + i * 55;
const lane = (i: number) => 'ABCD'[i]!;
export const synchronizerGame: ArcadeGame<State> = {
  width: 480, height: 360, eventDriven: true,
  init: (level, seed) => ({ phase: 'ready', train: syncRound(level, seed), selected: 0, moves: 0, errors: 0, feedback: 'Aligne les impulsions sous la barre.' }),
  step(s, { pressed, taps }) {
    const tap = taps[0], { train } = s;
    const n = train.periods.length;
    if (pressed.has('enter') || (tap && tap.y >= 301 && tap.y < 349 && tap.x >= 306 && tap.x < 468)) {
      const off = train.periods.findIndex((_, i) => !pulse(train, i, train.target));
      if (off < 0) s.phase = 'won';
      else {
        s.feedback = 'Ligne ' + lane(off) + ' décalée au top ' + train.target;
        if (++s.errors === 3) s.phase = 'lost';
      }
      return true;
    }
    const row = tap ? Math.floor((tap.y - 60) / 55) : s.selected + Number(pressed.has('arrowdown')) - Number(pressed.has('arrowup'));
    if (row < 0 || row >= n || (tap && (tap.y >= top(row) + 49 || tap.x < 12 || tap.x >= 468))) return false;
    const delta = tap ? (tap.x >= 421 ? 1 : tap.x >= 369 && tap.x < 416 ? -1 : 0)
      : Number(pressed.has('arrowright')) - Number(pressed.has('arrowleft'));
    if (row === s.selected && delta === 0) return false;
    s.selected = row;
    if (delta) { shift(train, row, delta); s.moves++; }
    s.feedback = lane(row) + ' · phase ' + train.phases[row] + ' / période ' + train.periods[row];
    return true;
  },
  draw(g, s, p) {
    const { train } = s;
    const cyan = p.accent, ink = '#f0faff', dark = '#0c1c26', amber = '#ffbf63';
    function fill(x: number, y: number, w: number, h: number, color: string) {
      g.fillStyle = color; g.fillRect(x, y, w, h);
    }
    function text(label: string, x: number, y: number, color = ink, size = 15) {
      g.font = 'bold ' + size + 'px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = color; g.fillText(label, x, y);
    }
    fill(0, 0, 480, 360, dark);
    text('SYNCHRONIZER', 86, 19, cyan, 18);
    text('CYCLE ' + train.cycle, 408, 19);
    text('TOP ' + train.target, 216, 19, amber, 17);
    for (let j = -6; j <= 6; j++) text(String(j), 216 + j * 21, 46, j ? ink : amber, 13);
    train.periods.forEach((period, i) => {
      const y = top(i), active = s.selected === i;
      fill(12, y, 456, 49, active ? '#304c5c' : '#1e3441');
      if (active) fill(12, y, 4, 49, amber);
      text(lane(i), 31, y + 24, active ? amber : ink, 20);
      text('P' + period, 59, y + 14);
      text('φ' + train.phases[i], 59, y + 35, cyan);
      for (let j = -6; j <= 6; j++) {
        const on = pulse(train, i, train.target + j);
        const x = 216 + j * 21;
        fill(x - 9, y + 6, 18, 37, j ? dark : '#654823');
        fill(x - 8, y + (on ? 10 : 36), 16, on ? 29 : 3, on ? cyan : '#809cab');
      }
      for (const x of [369, 421]) {
        fill(x, y, 47, 49, '#486172'); fill(x, y, 47, 3, '#7c99ab');
        text(x === 369 ? '−' : '+', x + 23, y + 24, ink, 25);
      }
    });
    g.lineWidth = 2; g.strokeStyle = amber; g.strokeRect(206, 57, 20, train.periods.length * 55);
    if (train.periods.length < 4) text('Bloc haut = impulsion. Vise la colonne 0.', 240, 251, ink);
    text(train.linked ? 'Chaque réglage décale aussi la ligne suivante.' : 'Chaque ligne se règle séparément.', 240, 287, amber, 14);
    text(s.feedback, 153, 325, ink, 13);
    fill(306, 301, 162, 48, cyan); text('TESTER ↵  ' + (3 - s.errors), 387, 325, dark, 17);
  },
  status: s => 'Top ' + s.train.target + ' · ' + s.feedback + ' · ' + (3 - s.errors) + ' essais',
  tally: s => ({ score: 0, hurt: s.errors, moves: s.moves }),
};
export const mount = arcade('synchronizer', synchronizerGame);
export const preview = arcadePreview(synchronizerGame);
