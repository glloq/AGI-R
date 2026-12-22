import { factoryRound, simulate, type Factory } from '../../content/factory-flow';
import { arcade, arcadePreview, type ArcadeGame, type ArcadeState } from './arcade';

interface State extends ArcadeState {
  line: Factory;
  routes: number[];
  waits: number[];
  row: number;
  moves: number;
  errors: number;
  feedback: string;
}
const top = (i: number) => 79 + 47 * i;
const cost = (s: State) => s.waits.reduce((a, b) => a + b, 0);
export const factoryGame: ArcadeGame<State> = {
  width: 480, height: 360, eventDriven: true,
  init(level, seed) {
    const { round: line } = factoryRound(level, seed);
    return { phase: 'ready', line, routes: line.docks.map((_, i) => i), waits: line.docks.map(() => 0),
      row: 0, moves: 0, errors: 0, feedback: 'Un colis par colonne.' };
  },
  step(s, { pressed, taps }) {
    const tap = taps[0], n = s.routes.length;
    if (pressed.has('enter') || (tap && tap.y >= 300 && tap.y < 349 && tap.x >= 306 && tap.x < 468)) {
      const result = simulate(s.line, s.routes, s.waits);
      s.feedback = result.error + ' · ' + result.delivered + '/' + n * s.line.lots;
      if (!result.error) s.phase = 'won';
      else if (++s.errors === 3) s.phase = 'lost';
      return true;
    }
    const row = tap ? Math.floor((tap.y - 79) / 47) : s.row + Number(pressed.has('arrowdown')) - Number(pressed.has('arrowup'));
    if (row < 0 || row >= n || (tap && (tap.y >= top(row) + 43 || tap.x < 12 || tap.x >= 468))) return false;
    const dock = tap ? tap.x >= 64 && tap.x < 138 : pressed.has('q');
    const wait = tap ? tap.x >= 145 && tap.x < 219 : pressed.has('d');
    if (!dock && !wait && row === s.row) return false;
    s.row = row;
    if (dock || wait) {
      const values = dock ? s.routes : s.waits;
      values[row] = (values[row]! + 1) % n;
      s.moves++;
    }
    s.feedback = 'Ligne ' + 'ABCD'[row] + ' · coût ' + cost(s) + '/' + s.line.budget;
    return true;
  },
  draw(g, s) {
    const n = s.routes.length, dark = '#101f28', ink = '#f3fbff', gold = '#ffcc68', mint = '#72fbd0';
    function rect(x: number, y: number, w: number, h: number, c: string) {
      g.fillStyle = c; g.fillRect(x, y, w, h);
    }
    function text(t: string, x: number, y: number, c = ink, size = 15) {
      g.fillStyle = c; g.font = 'bold ' + size + 'px monospace';
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y);
    }
    rect(0, 0, 480, 360, dark);
    text('FACTORY FLOW', 82, 18, mint, 18);
    text(s.line.lots + ' × ' + n + ' colis', 231, 18);
    text('Coût ' + cost(s) + '/' + s.line.budget, 396, 18, cost(s) > s.line.budget ? '#ff9682' : gold);
    text('Livrer   ' + s.line.docks.map((d, i) => 'ABCD'[i] + ' → ' + (d + 1)).join('   '), 240, 43, gold, 17);
    text('QUAI Q', 101, 67); text('DÉLAI D', 182, 67);
    const slots = s.line.arrivals.map((a, i) => (a + s.waits[i]!) % n);
    const w = 240 / n;
    for (let j = 0; j < n; j++) text('T' + (j + 1), 228 + w * (j + .5), 67);
    slots.forEach((slot, i) => {
      const y = top(i), active = s.row === i;
      rect(12, y, 456, 43, active ? '#365261' : '#203645');
      if (active) rect(12, y, 4, 43, gold);
      text('ABCD'[i]!, 38, y + 22, active ? gold : ink, 20);
      for (const x of [64, 145]) {
        rect(x, y, 74, 43, '#476073'); rect(x, y, 74, 3, '#899fac');
        text((x === 64 ? s.routes[i]! + 1 : s.waits[i]!) + ' +', x + 37, y + 22, ink, 18);
      }
      for (let j = 0; j < n; j++) {
        const x = 228 + w * j;
        rect(x, y + 4, w - 3, 35, dark);
        if (j !== slot) text('›', x + w / 2, y + 21, '#8cafbe', 22);
        else {
          const jam = slots.indexOf(j) !== slots.lastIndexOf(j);
          rect(x + w / 2 - 21, y + 7, 40, 29, jam ? '#ff9682' : mint);
          text('ABCD'[i]! + (jam ? '!' : ''), x + w / 2, y + 22, dark, 18);
        }
      }
    });
    text('! = bouchon   ·   D décale le colis vers la droite', 240, 281, gold, 14);
    text(s.feedback, 153, 324, ink, 13);
    rect(306, 300, 162, 49, mint); text('LANCER ↵  ' + (3 - s.errors), 387, 325, dark, 17);
  },
  status: s => s.feedback + ' · ' + (3 - s.errors) + ' essais',
  tally: s => ({ score: 0, hurt: s.errors, moves: s.moves }),
};
export const mount = arcade('factory-flow', factoryGame);
export const preview = arcadePreview(factoryGame);
