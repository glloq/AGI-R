import { batch } from '../../content/optical-board';
import { arcade, arcadePreview, type ArcadeGame, type ArcadeState } from './arcade';
import { boardInput } from './board-input';

interface State extends ArcadeState {
  cursor: number; lot: ReturnType<typeof batch>; errors: number; lives: number;
  repaired: Set<number>; feedback: string;
}
export const inspectionGame: ArcadeGame<State> = {
  width: 480, height: 360, eventDriven: true,
  init(level, seed, tune) {
    return { phase: 'ready', cursor: 0, lot: batch(level + 2, seed), errors: 0, lives: tune?.lives ?? 3,
      repaired: new Set(), feedback: 'Repères alignés · 3 pattes de chaque côté' };
  },
  step(s, input) {
    const choice = boardInput(s.cursor, input);
    if (!choice) return false;
    s.cursor = choice.cell;
    if (!choice.act || s.repaired.has(s.cursor)) return true;
    const fault = s.lot.faults.get(s.cursor);
    if (!fault) {
      s.feedback = 'Puce conforme';
      if (++s.errors >= s.lives) s.phase = 'lost';
    } else {
      s.repaired.add(s.cursor);
      s.feedback = ['', 'Polarité corrigée', 'Patte restaurée', 'Pont retiré'][fault]!;
      if (s.repaired.size === s.lot.faults.size) s.phase = 'won';
    }
    return true;
  },
  draw(g, s, { background, accent }) {
    const rect = (x: number, y: number, w: number, h: number, color: string) => {
      g.fillStyle = color; g.fillRect(x, y, w, h);
    };
    rect(0, 0, 480, 360, background);
    for (let i = 0; i < 30; i++) {
      const x = 80 + i % 6 * 64, y = 52 + Math.floor(i / 6) * 64;
      const fixed = s.repaired.has(i);
      const fault = fixed ? undefined : s.lot.faults.get(i);
      const right = s.lot.right[i];
      if (i === s.cursor) rect(x - 31, y - 31, 62, 62, '#ffce6c');
      rect(x - 29, y - 29, 58, 58, '#164347');
      rect(x + (right ? 6 : -15), y - 26, 9, 5, '#fff');
      for (const side of [-1, 1]) for (const dy of [-12, 0, 12]) {
        if (fault !== 2 || dy !== 0 || side !== 1) rect(x + side * 20 - 6, y + dy - 3, 12, 6, '#ffd390');
      }
      rect(x - 16, y - 18, 32, 36, '#091722');
      rect(x + (right !== (fault === 1) ? 6 : -15), y - 14, 9, 7, '#fff');
      if (fault === 3) rect(x - 24, y - 12, 7, 12, '#ffd390');
      if (fixed) {
        g.strokeStyle = accent; g.lineWidth = 3;
        g.beginPath(); g.moveTo(x - 9, y + 4); g.lineTo(x - 3, y + 10); g.lineTo(x + 10, y - 3); g.stroke();
      }
    }
  },
  status: s => s.feedback + ' · Défauts ' + (s.lot.faults.size - s.repaired.size) + ' · Erreurs ' + s.errors + '/' + s.lives,
  tally: s => ({ score: s.repaired.size, hurt: s.errors, moves: s.repaired.size + s.errors }),
};
export const mount = arcade('inspection-cms', inspectionGame);
export const preview = arcadePreview(inspectionGame);
