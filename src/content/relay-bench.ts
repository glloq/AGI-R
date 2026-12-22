import { random } from './grid-games';

// Bit i is 1 for an NF contact. Adjacent contacts feed a shared output.
export function readings(input: number, nf: number, parallel: boolean[]) {
  const closed = input ^ nf;
  return parallel.map((either, i) => {
    const pair = (closed >> i) & 3;
    return Number(either ? pair !== 0 : pair === 3);
  });
}

export function relayBench(level: number, seed: number) {
  const n = level + 3;
  const next = random(seed);
  const mask = (1 << n) - 1;
  const solution = 1 + Math.floor(next() * mask);
  const parallel = Array.from({ length: n - 1 }, (_, i) => level >= 0 && (i + seed) % 2 === 0);
  // Every adjacent pair sees 00, 01, 10, 11 exactly once. The unique
  // high (ET) or low (OU) identifies both polarities, even at the ends.
  const base = Math.floor(next() * (mask + 1));
  const rows = [0, 1, 2, 3].map(k => {
    const input = base ^ (k * 0b01010101 & mask);
    return { input, target: readings(input, solution, parallel) };
  });
  return { n, parallel, rows };
}
