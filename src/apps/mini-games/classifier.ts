import { accepts, cardLabel, cards, classifierRound, operators } from '../../content/classifier';
import { arcade, arcadePreview, roundRect, type ArcadeGame, type ArcadeState } from './arcade';

interface State extends ArcadeState {
  level: number;
  round: ReturnType<typeof classifierRound>;
  index: number;
  hits: number;
  answer?: boolean;
}

function draw(g: CanvasRenderingContext2D, state: State) {
  const { round, level, index, answer } = state;
  const mint = '#62f6cf', amber = '#ffc575', ink = '#eefaff', muted = '#adc6df';
  const panel = (x: number, y: number, w: number, h: number, fill: string) => {
    roundRect(g, x, y, w, h, 8);
    g.fillStyle = fill; g.fill();
  };
  const text = (s: string, x: number, y: number, color: string, size = 14, width = 460) => {
    g.font = `bold ${size}px sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color;
    g.fillText(s, x, y, width);
  };
  // Every colour has a letter and every pattern has a distinct mark, even in monochrome.
  function symbol(i: number, x: number, y: number, scale: number) {
    const [shape, large, orange, striped] = cards[i]!;
    const r = (large ? 16 : 10) * scale;
    g.beginPath();
    if (shape === 0) g.arc(x, y, r, 0, Math.PI * 2);
    else if (shape === 1) g.rect(x - r, y - r, 2 * r, 2 * r);
    else { g.moveTo(x, y - r); g.lineTo(x + r, y + r); g.lineTo(x - r, y + r); g.closePath(); }
    g.fillStyle = orange ? amber : mint; g.fill();
    if (striped) {
      g.save(); g.clip(); g.fillStyle = '#17283e';
      for (let dy = -6; dy <= 6; dy += 6) g.fillRect(x - r, y + dy * scale, r * 2, 2 * scale);
      g.restore();
    }
  }
  g.fillStyle = '#081728'; g.fillRect(0, 0, 480, 360);
  text('G3   /   CLASSIFIER', 91, 17, mint, 15);
  text(`SÉRIE  ${index + 1} / 6`, 401, 17, ink);
  text(operators.slice(0, level + 2).join('   ·   '), 240, 40, muted, 13);
  function examples(group: number[], y: number, label: string, color: string) {
    panel(10, y, 460, 61, '#142d45');
    text(label, 63, y + 30, color, 14);
    group.forEach((i, n) => {
      const x = 116 + (n + 0.5) * 348 / group.length;
      symbol(i, x, y + 21, 1);
      const [, large, orange, striped] = cards[i]!;
      text(`${large ? 'G' : 'P'} · ${orange ? 'A' : 'M'} · ${striped ? '≡' : '●'}`, x, y + 49, ink, 13);
    });
  }
  examples(round.yes, 56, '✓ ACCEPTÉ', mint);
  examples(round.no, 122, '× REFUSÉ', amber);
  text('P / G   petit / grand      M / A   menthe / ambre      ● / ≡   plein / rayé', 240, 198, muted, 13);
  const current = round.trials[index]!;
  symbol(current, 60, 252, 1.65);
  text(cardLabel(current), 280, 233, ink, 18, 355);
  if (answer === undefined) {
    text('Quelle classe pour cette pièce inédite ?', 280, 265, muted, 15);
    panel(10, 294, 224, 56, mint); panel(246, 294, 224, 56, amber);
    text('A   /   Accepter', 122, 322, '#081728', 18);
    text('R   /   Refuser', 358, 322, '#081728', 18);
  } else {
    const expected = accepts(round.rule, current);
    const verdict = expected === answer ? 'Correct' : 'Erreur';
    text(`${verdict} · pièce ${expected ? 'acceptée' : 'refusée'}`, 280, 259, expected ? mint : amber, 16);
    if (index === 5) text('Règle : ' + round.rule.label, 240, 284, ink, 16);
    panel(10, 302, 460, 48, '#244968');
    text(index === 5 ? 'Entrée   /   Bilan' : 'Entrée   /   Pièce suivante', 240, 326, ink, 16);
  }
}

export const classifierGame: ArcadeGame<State> = {
  eventDriven: true,
  width: 480, height: 360,
  init: (level, seed) => ({ phase: 'ready', level, round: classifierRound(level, seed), index: 0, hits: 0 }),
  step(s, input) {
    const tap = input.taps[0];
    if (s.answer !== undefined) {
      if (!input.pressed.has('enter') && !input.pressed.has(' ') && !(tap && tap.y >= 302 && tap.y <= 350 && tap.x >= 10 && tap.x <= 470)) return false;
      if (s.index === 5) s.phase = s.hits === 6 ? 'won' : 'lost';
      else { s.index++; s.answer = undefined; }
      return true;
    }
    const button = tap && tap.y >= 294 && tap.y <= 350 ? tap.x : -1;
    const yes = input.pressed.has('a') || (button >= 10 && button <= 234);
    const no = input.pressed.has('r') || (button >= 246 && button <= 470);
    if (yes === no) return false;
    s.answer = yes;
    if (yes === accepts(s.round.rule, s.round.trials[s.index]!)) s.hits++;
    return true;
  },
  draw,
  status: s => {
    const total = s.index + Number(s.answer !== undefined);
    return total ? `${s.index + 1}/6 · ${s.answer === undefined ? 'À trier' : 'Bilan'} · Précision : ${Math.round(100 * s.hits / total)} % · Erreurs : ${total - s.hits}` : '6 pièces à trier · Objectif 100 %';
  },
  tally: s => ({ score: s.hits, hurt: s.index + Number(s.answer !== undefined) - s.hits }),
};
export const mount = arcade('classifier', classifierGame);
export const preview = arcadePreview(classifierGame);
