import { bits, blackBoxRound, output } from '../../content/black-box';
import { arcade, arcadePreview, type ArcadeGame, type ArcadeState } from './arcade';

interface State extends ArcadeState {
  round: ReturnType<typeof blackBoxRound>;
  input: number;
  selected: number;
  log: number[];
  notice: string;
}

const result = (s: State, value: number) => output(s.round.rules[s.round.target]!, value);
const remaining = (s: State) => s.round.budget + 1 - s.log.length;
const row = (i: number) => 132 + i * 32;

export const blackBoxGame: ArcadeGame<State> = {
  width: 480, height: 360, eventDriven: true,
  init(level, seed) {
    const round = blackBoxRound(level, seed);
    return { phase: 'ready', round, input: 0, selected: 0, log: [round.first], notice: 'Compare les règles au relevé.' };
  },
  step(s, { pressed, taps }) {
    const { count, rules, target } = s.round;
    const tap = taps[0];
    const hit = (x: number, y: number, w: number, h: number) => tap && tap.x >= x && tap.x < x + w && tap.y >= y && tap.y < y + h;
    for (let i = 0; i < count; i++) {
      if (pressed.has(String(i + 1)) || pressed.has('abcde'[i]!) || hit(12 + i * 57, 41, 52, 52)) {
        s.input ^= 1 << (count - i - 1);
        s.notice = 'Entrée ' + bits(s.input, count);
        return true;
      }
    }
    if (pressed.has('enter') || hit(310, 41, 158, 52)) {
      if (s.log.includes(s.input)) s.notice = 'Déjà dans le relevé.';
      else if (!remaining(s)) s.notice = 'Sondes épuisées. Choisis une règle.';
      else {
        s.log.push(s.input);
        s.notice = bits(s.input, count) + ' → ' + result(s, s.input);
      }
      return true;
    }
    if (pressed.has(' ') || hit(310, 283, 158, 42)) {
      s.phase = s.selected === target ? 'won' : 'lost';
      return true;
    }
    const delta = pressed.has('arrowdown') ? 1 : pressed.has('arrowup') ? -1 : 0;
    const index = delta ? (s.selected + delta + rules.length) % rules.length : rules.findIndex((_, i) => hit(12, row(i), 286, 30));
    if (index < 0 || index === s.selected) return false;
    s.selected = index;
    s.notice = rules[index]!.label;
    return true;
  },
  draw(g, s, palette) {
    const { count, rules } = s.round;
    const ink = palette.accent, bg = palette.background;
    g.fillStyle = bg; g.fillRect(0, 0, 480, 360);
    g.textBaseline = 'middle';
    g.textAlign = 'left';
    function text(label: string, x: number, y: number, size = 15, inverse = false, max = 455) {
      g.fillStyle = inverse ? bg : ink;
      g.font = 'bold ' + size + 'px monospace';
      g.fillText(label, x, y, max);
    }
    function box(x: number, y: number, w: number, h: number, active: boolean) {
      g.fillStyle = ink;
      g.fillRect(x, y, w, h);
      if (!active) { g.fillStyle = bg; g.fillRect(x + 2, y + 2, w - 4, h - 4); }
    }
    text('[ ? ] BLACK BOX', 12, 20, 19);
    text('SONDES : ' + remaining(s), 325, 20);
    for (let i = 0; i < count; i++) {
      const x = 12 + i * 57;
      const on = !!(s.input & (1 << (count - i - 1)));
      box(x, 41, 52, 52, on);
      text('ABCDE'[i]!, x + 5, 53, 13, on);
      text(on ? '1' : '0', x + 20, 72, 24, on);
    }
    box(310, 41, 158, 52, false);
    text('SONDER ↵', 341, 67, 19);
    text('↑ ↓  RÈGLE SUPPOSÉE', 12, 113);
    text('RELEVÉ   →  Q', 311, 113);
    rules.forEach((rule, i) => {
      const on = s.selected === i;
      box(12, row(i), 286, 30, on);
      text((on ? '> ' : '  ') + rule.label, 16, row(i) + 15, 16, on, 277);
    });
    s.log.forEach((value, i) => text(bits(value, count).padEnd(5) + '  →  ' + result(s, value), 315, 146 + i * 28, 19));
    box(310, 283, 158, 42, true);
    text('VALIDER ␣', 338, 305, 18, true);
    text('NON inverse · XOR = un seul des deux à 1', 12, 343, 14);
  },
  status: s => s.phase === 'lost' ? 'Règle : ' + s.round.rules[s.round.target]!.label
    : s.notice + ' · ' + remaining(s) + ' sondes · Espace valide',
  tally: s => ({ score: 0, hurt: 0, moves: s.log.length }),
};
export const mount = arcade('black-box', blackBoxGame);
export const preview = arcadePreview(blackBoxGame);
