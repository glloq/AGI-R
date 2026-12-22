import { execute, microRound, symbols, type MicroRound, type Op } from '../../content/microcode';
import { arcade, arcadePreview, roundRect, type ArcadeGame, type ArcadeState } from './arcade';

interface State extends ArcadeState {
  round: MicroRound;
  program: Op[];
  trace: ReturnType<typeof execute>;
  cursor: number;
  errors: number;
  message: string;
}

const actions = [
  ['ArrowUp', 'Avancer', 'F'], ['ArrowLeft', 'Gauche', 'L'], ['ArrowRight', 'Droite', 'R'], ['b', 'Au mur', 'B'],
  ['Backspace', 'Retirer'], ['s', 'Un pas'], ['Enter', 'Exécuter'],
] as const;
function rect(i: number) {
  return { x: 264 + i % 2 * 104, y: 88 + Math.floor(i / 2) * 52, w: i === 6 ? 202 : 98, h: 46 };
}

export const microcodeGame: ArcadeGame<State> = {
  width: 480, height: 360, eventDriven: true,
  init(level, seed) {
    const { round } = microRound(level, seed);
    return { phase: 'ready', round, program: [], trace: execute(round, []), cursor: 0, errors: 0, message: 'Programme le trajet vers le losange.' };
  },
  step(s, { pressed, taps }) {
    const tap = taps[0];
    const i = actions.findIndex(([key], index) => {
      const { x, y, w, h } = rect(index);
      return pressed.has(key.toLowerCase()) || (tap && tap.x >= x && tap.x < x + w && tap.y >= y && tap.y < y + h);
    });
    if (i < 0 || (i === 3 && !s.round.burst)) return false;
    if (i <= 4) {
      if (i === 4) {
        if (!s.program.pop()) return false;
      } else {
        if (s.program.length >= s.round.limit) return false;
        s.program.push(actions[i]![2]!);
      }
      s.cursor = 0;
      s.trace = execute(s.round, []);
      s.message = s.program.map(op => symbols[op]).join(' ') || 'Mémoire vide';
      return true;
    }
    if (!s.program.length) return false;
    const count = i === 5 ? s.cursor + 1 : s.program.length;
    s.trace = execute(s.round, s.program.slice(0, count));
    s.cursor = count;
    if (s.trace.won) s.phase = 'won';
    else if (s.trace.error || count === s.program.length) {
      s.message = s.trace.error || 'Cible manquée';
      if (++s.errors === 3) s.phase = 'lost';
      s.cursor = 0;
    } else s.message = 'Pas ' + count + ' sur ' + s.program.length;
    return true;
  },
  draw(g, s, p) {
    const { size, walls, goal, limit, burst } = s.round;
    const cell = 240 / size;
    const ink = '#e6f6ff', mint = p.accent, dark = p.background, gold = '#ffca78';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    function panel(x: number, y: number, w: number, h: number, color: string) {
      roundRect(g, x, y, w, h, 6); g.fillStyle = color; g.fill();
    }
    function text(label: string, x: number, y: number, color: string, font = 15) {
      g.fillStyle = color; g.font = 'bold ' + font + 'px sans-serif'; g.fillText(label, x, y);
    }
    g.fillStyle = dark; g.fillRect(0, 0, 480, 360);
    text('G3    /    MICROCODE', 130, 21, mint, 18);
    text('MÉMOIRE   ' + s.program.length + ' / ' + limit, 365, 21, ink);
    walls.forEach((wall, i) => {
      const x = 12 + i % size * cell, y = 44 + Math.floor(i / size) * cell;
      panel(x + 1, y + 1, cell - 3, cell - 3, wall ? '#415976' : '#132d46');
      const cx = x + cell / 2, cy = y + cell / 2;
      if (wall) text('×', cx, cy, '#a9bfd1', 20);
      else if (i === s.trace.pose.cell) {
        g.save(); g.translate(cx, cy); g.rotate(s.trace.pose.direction * Math.PI / 2);
        g.fillStyle = mint; g.beginPath(); g.moveTo(13, 0); g.lineTo(-10, -10); g.lineTo(-5, 0); g.lineTo(-10, 10); g.fill(); g.restore();
      } else if (i === goal) text('◆', cx, cy, gold, 26);
      else if (s.trace.trail.includes(i)) text('•', cx, cy, mint, 24);
    });
    panel(264, 44, 202, 35, '#18344c');
    for (let j = 0; j < limit; j++) {
      const op = s.program[j];
      text(op ? symbols[op] : '·', 264 + (j + 0.5) * 202 / limit, 61, j === s.cursor - 1 ? gold : ink, 19);
    }
    actions.forEach(([, label, op], i) => {
      const { x, y, w, h } = rect(i);
      if (i === 3 && !burst) { text('◆ Cible', x + 49, y + 23, gold); return; }
      panel(x, y, w, h, i === 6 ? mint : '#244661');
      text((op ? symbols[op] : ['⌫', 'S', '↵'][i - 4]) + ' ' + label, x + w / 2, y + 23, i === 6 ? dark : ink, 14);
    });
    text('Essais ' + (3 - s.errors) + '     ·     ' + s.message, 240, 309, gold);
    text(burst ? 'B avance jusqu’au mur.  S lit une instruction.' : 'Tourne sur place.  S lit une instruction.', 240, 337, ink);
  },
  status: s => s.message + ' · ' + (3 - s.errors) + ' essais',
  tally: s => ({ score: 0, hurt: s.errors, moves: s.program.length + s.cursor }),
};
export const mount = arcade('microcode', microcodeGame);
export const preview = arcadePreview(microcodeGame);
