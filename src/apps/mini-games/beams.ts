import { mirrors, trace } from '../../content/optical-board';
import { arcade, arcadePreview, type ArcadeGame, type ArcadeState } from './arcade';
import { boardInput } from './board-input';

interface State extends ArcadeState {
  cursor: number; tiles: Map<number, boolean>; exit: number; moves: number;
}

export const beamsGame: ArcadeGame<State> = {
  width: 480, height: 360, eventDriven: true,
  init(level, seed) {
    const { tiles, exit } = mirrors(level + 2, seed);
    return { phase: 'ready', cursor: 12, tiles, exit, moves: 0 };
  },
  step(s, input) {
    const choice = boardInput(s.cursor, input);
    if (!choice) return false;
    s.cursor = choice.cell;
    if (choice.act && s.tiles.has(s.cursor)) {
      s.tiles.set(s.cursor, !s.tiles.get(s.cursor));
      s.moves++;
      if (trace(s.tiles, s.exit).won) s.phase = 'won';
    }
    return true;
  },
  draw(g, s, { accent, background, ink, dim }) {
    g.fillStyle = background;
    g.fillRect(0, 0, 480, 360);
    for (let i = 0; i < 30; i++) {
      const x = 80 + i % 6 * 64, y = 52 + Math.floor(i / 6) * 64;
      g.fillStyle = i === s.cursor ? ink : dim;
      g.fillRect(x - 30, y - 30, 60, 60);
      g.fillStyle = background;
      g.fillRect(x - 26, y - 26, 52, 52);
      const mirror = s.tiles.get(i);
      g.fillStyle = mirror === undefined ? dim : ink;
      if (mirror === undefined) g.fillRect(x - 2, y - 2, 4, 4);
      else for (let k = -5; k <= 5; k++) g.fillRect(x + k * 4 - 4, y + (mirror ? k : -k) * 4 - 4, 8, 8);
    }
    const ray = trace(s.tiles, s.exit);
    g.fillStyle = accent;
    g.fillRect(16, 172, 24, 16);
    g.fillRect(440, 36 + s.exit * 64, 24, 32);
    if (!ray.won) {
      g.fillStyle = background;
      g.fillRect(440, 44 + s.exit * 64, 16, 16);
    }
    g.beginPath();
    for (const p of ray.points) g.lineTo(80 + p[0]! * 64, 52 + p[1]! * 64);
    g.strokeStyle = accent;
    g.lineWidth = 4;
    g.stroke();
  },
  status: s => (s.tiles.has(s.cursor) ? 'Miroir' : 'Case vide') + ' · Rotations ' + s.moves,
  tally: s => ({ score: 0, hurt: 0, moves: s.moves }),
};
export const mount = arcade('beams', beamsGame);
export const preview = arcadePreview(beamsGame);
