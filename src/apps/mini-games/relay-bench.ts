import { readings, relayBench } from '../../content/relay-bench';
import { arcade, arcadePreview, type ArcadeGame, type ArcadeState } from './arcade';

interface State extends ArcadeState {
  board: ReturnType<typeof relayBench>;
  nf: number; cursor: number; errors: number; lives: number; moves: number;
}
function results({ board, nf }: State) {
  return board.rows.map(row => readings(row.input, nf, board.parallel));
}
function errors(s: State) {
  return results(s).filter((out, i) => out.some((v, j) => v !== s.board.rows[i]!.target[j])).length;
}
const letters = 'ABCDEFG';
const slot = (n: number) => Math.floor(460 / n);
export const relayGame: ArcadeGame<State> = {
  width: 480, height: 360, eventDriven: true,
  init(level, seed, tune) {
    return { phase: 'ready', board: relayBench(level, seed), nf: 0, cursor: 0, errors: 0, lives: tune?.lives ?? 3, moves: 0 };
  },
  step(s, { pressed, taps }) {
    if (s.phase !== 'play') return false;
    const { n } = s.board;
    const tap = taps[0];
    if (pressed.has('enter') || (tap && tap.x >= 304 && tap.x < 470 && tap.y >= 302 && tap.y < 352)) {
      if (!errors(s)) s.phase = 'won';
      else if (++s.errors >= s.lives) s.phase = 'lost';
      return true;
    }
    if (tap) {
      const i = Math.floor((tap.x - 10) / slot(n));
      if (i < 0 || i >= n || tap.y < 34 || tap.y >= 100) return false;
      s.cursor = i;
    } else if (pressed.has('arrowright') || pressed.has('arrowleft')) {
      s.cursor = (s.cursor + (pressed.has('arrowright') ? 1 : n - 1)) % n;
      return true;
    } else if (!pressed.has(' ')) return false;
    s.nf ^= 1 << s.cursor;
    s.moves++;
    return true;
  },
  draw(g, s, { background }) {
    const { n, parallel, rows } = s.board;
    const text = (value: string, x: number, y: number, color = '#f2f8ff', size = 16) => {
      g.font = 'bold ' + size + 'px monospace';
      g.fillStyle = color; g.fillText(value, x, y);
    };
    const rect = (x: number, y: number, w: number, h: number, color: string) => {
      g.fillStyle = color; g.fillRect(x, y, w, h);
    };
    g.save();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const amber = '#ffcc74', mint = '#85f5ce';
    rect(0, 0, 480, 360, background);
    text('R-01  /  NO laisse passer 1   ·   NF passe sur 0', 240, 17, amber, 15);
    const w = slot(n);
    for (let i = 0; i < n; i++) {
      const x = 10 + i * w, mid = x + w / 2;
      const nf = s.nf & (1 << i);
      rect(x, 34, w - 4, 66, s.cursor === i ? amber : '#526879');
      rect(x + 3, 37, w - 10, 60, '#172c39');
      text(letters[i]!, mid, 49);
      rect(mid - 23, 65, 18, 2, mint); rect(mid + 4, 65, 18, 2, mint);
      for (const dx of [-6, 4]) rect(mid + dx, 59, 2, 14, mint);
      if (nf) {
        g.strokeStyle = mint; g.lineWidth = 2;
        g.beginPath(); g.moveTo(mid - 9, 74); g.lineTo(mid + 9, 58); g.stroke();
      }
      text(nf ? 'NF' : 'NO', mid, 86, amber);
    }
    text('ENTRÉES', 93, 117);
    text('SORTIES   •   réel / attendu', 325, 117);
    const dx = 164 / n, dy = 280 / parallel.length;
    for (let i = 0; i < n; i++) text(letters[i]!, 10 + (i + .5) * dx, 141, amber);
    const column = (i: number) => 188 + (i + .5) * dy;
    parallel.forEach((either, i) => {
      const x = column(i), gap = Math.min(23, dy / 2 - 6);
      text(letters[i]!, x - gap, 141);
      text(either ? 'OU' : 'ET', x, 141, amber, 13);
      text(letters[i + 1]!, x + gap, 141);
    });
    results(s).forEach((out, r) => {
      const row = rows[r]!, y = 169 + r * 35;
      rect(10, y - 15, 164, 31, '#233848');
      for (let i = 0; i < n; i++) text(String(row.input >> i & 1), 10 + (i + .5) * dx, y);
      out.forEach((v, i) => {
        const match = v === row.target[i];
        rect(189 + i * dy, y - 15, dy - 3, 31, match ? '#12463f' : '#572c33');
        text(v + '/' + row.target[i], column(i), y, match ? mint : '#ffccbc', 17);
      });
    });
    text('ET = les deux passent', 151, 315);
    text('OU = au moins un passe', 151, 338);
    rect(304, 302, 166, 50, amber);
    text('VALIDER  ↵', 387, 328, '#15242f', 19);
    g.restore();
  },
  status: s => 'Tests conformes ' + (4 - errors(s)) + '/4 · Essais restants ' + (s.lives - s.errors),
  tally: s => ({ score: 4 - errors(s), moves: s.moves, hurt: s.errors }),
};
export const mount = arcade('relay-bench', relayGame);
export const preview = arcadePreview(relayGame);
