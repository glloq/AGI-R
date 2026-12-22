import { random } from './grid-games';

export interface Factory {
  docks: number[];
  arrivals: number[];
  lots: number;
  budget: number;
}

export function simulate(f: Factory, routes: number[], waits: number[]) {
  const n = f.docks.length;
  const cost = waits.reduce((sum, delay) => sum + delay, 0);
  const slots = f.arrivals.map((start, i) => (start + waits[i]!) % n);
  let delivered = 0;
  // The scanner accepts one part per tick. Each belt emits once per lot.
  for (let tick = 0; tick < n * f.lots; tick++) {
    const batch = slots.flatMap((slot, i) => slot === tick % n ? [i] : []);
    if (batch.length > 1) return { delivered, error: 'Bouchon au temps ' + (tick + 1) };
    for (const i of batch) {
      if (routes[i] !== f.docks[i]) return { delivered, error: 'Quai incorrect pour ' + 'ABCD'[i] };
      delivered++;
    }
  }
  return { delivered, error: cost > f.budget ? 'Coût excessif' : '' };
}

export function factoryRound(level: number, seed: number) {
  const next = random(seed);
  const n = 2 + Math.floor((level + 1) / 2);
  const arrivals = Array.from({ length: n }, () => Math.floor(next() * n));
  arrivals[1] = arrivals[0]!;
  const docks = arrivals.map((_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [docks[i], docks[j]] = [docks[j]!, docks[i]!];
  }
  if (docks.every((d, i) => d === i)) docks.push(docks.shift()!);
  // At most 4^4 assignments. Minimise waiting cost over distinct scan slots.
  let min = Infinity, witness: number[] = [];
  for (let k = 0; k < n ** n; k++) {
    const waits = arrivals.map((_, i) => Math.floor(k / n ** i) % n);
    const cost = waits.reduce((a, b) => a + b, 0);
    if (cost < min && new Set(arrivals.map((a, i) => (a + waits[i]!) % n)).size === n) {
      min = cost;
      witness = waits;
    }
  }
  const round = { arrivals, docks, lots: level + 2, budget: min + (level % 2 === 0 ? 0 : n) };
  return { round, witness };
}
