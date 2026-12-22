import { random } from './grid-games';

export const operators = ['UN CRITÈRE', 'NON', 'ET', 'OU', 'XOR', 'ET NON'] as const;
const attributes = [['Cercle', 'Carré', 'Triangle'], ['Petit', 'Grand'], ['Menthe', 'Ambre'], ['Plein', 'Rayé']];
export const cards = Array.from({ length: 24 }, (_, i) => [i % 3, Math.floor(i / 3) % 2, Math.floor(i / 6) % 2, Math.floor(i / 12)]);
export const cardLabel = (i: number) => cards[i]!.map((value, field) => attributes[field]![value]!).join(' · ');

export interface Rule { label: string; mask: number; positives: number; family: number }
const all = (1 << cards.length) - 1;
export const accepts = (rule: Rule, card: number) => !!(rule.mask & (1 << card));

/** A bit per card makes logically equivalent expressions share a single hypothesis. */
function buildRules() {
  const terms = attributes.flatMap((values, field) => values.map((name, value) => ({
    field, name, mask: cards.reduce((bits, card, i) => card[field] === value ? bits | (1 << i) : bits, 0),
  })));
  const unique = new Map<number, Rule>();
  function add(family: number, label: string, mask: number) {
    const positives = mask.toString(2).split('1').length - 1;
    if (positives < 3 || positives > 21 || unique.has(mask)) return;
    unique.set(mask, { family, label, mask, positives });
  }
  // Simpler forms take precedence, even when an equivalent negation appears first.
  for (const a of terms) add(0, a.name, a.mask);
  for (const a of terms) add(1, 'NON ' + a.name, all ^ a.mask);
  for (const family of [2, 3, 4, 5]) for (const a of terms) for (const b of terms) {
    if (a.field === b.field) continue;
    const mask = family === 2 ? a.mask & b.mask : family === 3 ? a.mask | b.mask
      : family === 4 ? a.mask ^ b.mask : a.mask & ~b.mask;
    add(family, `${a.name} ${operators[family]} ${b.name}`, mask);
  }
  return [...unique.values()];
}
const rules = buildRules();
export const hypotheses = (level: number) => rules.filter(rule => rule.family <= level + 1);

export function classifierRound(level: number, seed: number, target?: Rule) {
  const next = random(seed);
  let possible = hypotheses(level);
  const rule = target ?? possible[Math.floor(next() * possible.length)]!;
  const order = cards.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  const yes: number[] = [], no: number[] = [];
  // Greedy elimination with a hard reserve of three unseen examples on each side.
  while (possible.length > 1 || !yes.length || !no.length) {
    let best = -1, rank = -1;
    for (const i of order) {
      const positive = accepts(rule, i);
      const group = positive ? yes : no;
      if (group.length >= (positive ? rule.positives : cards.length - rule.positives) - 3) continue;
      let score = group.length ? 0 : 1;
      for (const candidate of possible) if (accepts(candidate, i) !== positive) score += 2;
      if (score > rank) { rank = score; best = i; }
    }
    if (rank <= 0) throw new Error('Exemples insuffisants pour distinguer la règle');
    const expected = accepts(rule, best);
    (expected ? yes : no).push(best);
    order.splice(order.indexOf(best), 1);
    possible = possible.filter(candidate => accepts(candidate, best) === expected);
  }
  let positives = 0, negatives = 0;
  const trials = order.filter(i => accepts(rule, i) ? ++positives <= 3 : ++negatives <= 3);
  return { rule, yes, no, trials };
}
