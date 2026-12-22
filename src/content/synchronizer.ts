import { random } from './grid-games';

const trains = [[2, 3], [3, 4], [2, 3, 5], [3, 4, 6], [2, 3, 4, 5], [3, 4, 5, 6]];
export const mod = (n: number, period: number) => ((n % period) + period) % period;
function gcd(a: number, b: number): number {
  return b ? gcd(b, a % b) : a;
}

export function syncRound(level: number, seed: number) {
  const next = random(seed);
  const periods = trains[level + 1]!;
  const cycle = periods.reduce((a, b) => a * b / gcd(a, b), 1);
  const target = Math.floor(next() * cycle);
  const linked = level >= 2;
  const phases = periods.map(period => mod(target + 1 + Math.floor(next() * (period - 1)), period));
  return { periods, cycle, target, linked, phases };
}

export type Train = ReturnType<typeof syncRound>;
export const pulse = (s: Train, i: number, tick: number) => mod(tick, s.periods[i]!) === s.phases[i];
export function shift(s: Train, i: number, delta: number) {
  s.phases[i] = mod(s.phases[i]! + delta, s.periods[i]!);
  if (s.linked && i + 1 < s.periods.length) s.phases[i + 1] = mod(s.phases[i + 1]! + delta, s.periods[i + 1]!);
}
