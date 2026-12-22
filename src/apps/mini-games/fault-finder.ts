import { faultRound, measure } from '../../content/fault-finder';
import { arcade, arcadePreview, type ArcadeGame, type ArcadeState } from './arcade';

interface State extends ArcadeState {
  round: ReturnType<typeof faultRound>;
  selected: number;
  probes: number[];
  message: string;
}

const name = (index: number) => 'M' + String(index + 1).padStart(2, '0');
const position = (i: number) => {
  const row = Math.floor(i / 4);
  return { x: 16 + (row % 2 ? 3 - i % 4 : i % 4) * 115, y: 58 + row * 53 };
};
const left = (s: State) => s.round.budget - s.probes.length;

export const faultFinderGame: ArcadeGame<State> = {
  width: 480, height: 360, eventDriven: true,
  init: (level, seed) => ({ phase: 'ready', round: faultRound(level, seed), selected: 0, probes: [], message: 'Sélectionne une sortie à mesurer.' }),
  step(s, { pressed, taps }) {
    const tap = taps[0];
    const hit = (x: number, y: number, w: number, h: number) => tap && tap.x >= x && tap.x < x + w && tap.y >= y && tap.y < y + h;
    const { round, selected } = s;
    if (pressed.has('enter') || hit(14, 299, 219, 49)) {
      if (s.probes.includes(selected)) s.message = 'Sortie déjà mesurée.';
      else if (left(s) === 0) s.message = 'Plus de mesures. Désigne le défaut.';
      else {
        s.probes.push(selected);
        s.message = name(selected) + ' · attendu ' + round.expected[selected] + ' · lu ' + measure(round, selected);
      }
      return true;
    }
    if (pressed.has(' ') || hit(247, 299, 219, 49)) {
      s.phase = selected === round.fault ? 'won' : 'lost';
      return true;
    }
    const origin = position(selected);
    const dx = Number(pressed.has('arrowright')) - Number(pressed.has('arrowleft'));
    const dy = Number(pressed.has('arrowdown')) - Number(pressed.has('arrowup'));
    const index = round.expected.findIndex((_, i) => {
      const { x, y } = position(i);
      return hit(x, y, 101, 42) || (!tap && x === origin.x + dx * 115 && y === origin.y + dy * 53);
    });
    if (index < 0 || index === selected) return false;
    s.selected = index;
    s.message = name(index) + ' · attendu ' + round.expected[index] + (s.probes.includes(index) ? ' · lu ' + measure(round, index) : '');
    return true;
  },
  draw(g, s, palette) {
    const { round } = s;
    const cyan = palette.accent, orange = '#ffbf63', ink = '#edf7ff', dark = '#0a1721';
    g.textBaseline = 'middle'; g.textAlign = 'left';
    function text(label: string, x: number, y: number, color = ink, size = 15) {
      g.fillStyle = color; g.font = 'bold ' + size + 'px monospace';
      g.fillText(label, x, y);
    }
    function plate(x: number, y: number, w: number, h: number, color: string) {
      g.fillStyle = '#050e13'; g.fillRect(x, y + 3, w, h);
      g.fillStyle = color; g.fillRect(x, y, w, h);
      g.fillStyle = '#ffffff40'; g.fillRect(x, y, w, 3);
    }
    g.fillStyle = dark; g.fillRect(0, 0, 480, 360);
    text('FAULT FINDER  /  IN ' + round.source, 14, 17, cyan, 17);
    text('MESURES ' + left(s) + '/' + round.budget, 333, 17, orange, 16);
    text('Du M01 au premier écart : trouve le module fautif.', 14, 39, ink, 14);
    g.beginPath();
    for (let i = 0; i < round.count; i++) {
      const p = position(i);
      g.lineTo(p.x + 50, p.y + 21);
    }
    g.lineWidth = 5; g.strokeStyle = '#81a2b0'; g.stroke();
    round.expected.forEach((value, i) => {
      const { x, y } = position(i);
      const seen = s.probes.includes(i);
      const actual = seen ? measure(round, i) : null;
      plate(x, y, 101, 42, '#284354');
      text(name(i), x + 6, y + 13);
      text(round.inverted[i] ? 'NON' : '→', x + 62, y + 13, '#c2dbe8', 13);
      text(value + ' / ' + (actual ?? '?'), x + 6, y + 31, ink, 16);
      if (seen) text(actual === value ? 'OK' : '!!', x + 69, y + 31, actual === value ? cyan : orange);
      if (i === s.selected) {
        g.strokeStyle = orange; g.lineWidth = 3; g.strokeRect(x - 2, y - 2, 105, 46);
      }
    });
    if (round.count <= 12) {
      text('OK  Signal conforme. Cherche plus loin.', 19, 234, cyan);
      text('!!  Défaut ici ou avant cette sortie.', 19, 254, orange);
    }
    text('Attendu / lu    → transmet    NON inverse', 15, 280);
    plate(14, 299, 219, 49, cyan); plate(247, 299, 219, 49, orange);
    text('MESURER  ↵', 68, 324, dark, 18);
    text('ACCUSER ' + name(s.selected) + ' ␣', 275, 324, dark, 18);
  },
  status: s => s.phase === 'lost' ? 'Défaut en ' + name(s.round.fault) : s.message + ' · ' + left(s) + ' mesures',
  tally: s => ({ score: 0, hurt: 0, moves: s.probes.length }),
};
export const mount = arcade('fault-finder', faultFinderGame);
export const preview = arcadePreview(faultFinderGame);
