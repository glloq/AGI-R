import { random } from './grid-games';

// One module reverses its specified output. Every downstream module then
// propagates the discrepancy, including those which normally invert a bit.
export function faultRound(level: number, seed: number) {
  const next = random(seed);
  const count = [4, 6, 8, 10, 12, 16][level + 1]!;
  const fault = Math.floor(next() * count);
  const source = level < 1 ? 1 : Math.floor(next() * 2);
  const inverted = Array.from({ length: count }, (_, i) => level >= 1 && (i === 1 || next() < 0.4));
  let value = source;
  const expected = inverted.map(invert => value ^= Number(invert));
  return { count, source, inverted, expected, fault, budget: Math.ceil(Math.log2(count)) + (level < 2 ? 1 : 0) };
}

export function measure(round: ReturnType<typeof faultRound>, index: number) {
  return round.expected[index]! ^ Number(index >= round.fault);
}
