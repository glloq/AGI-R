import { relayBench } from '../src/content/relay-bench';

// Independent truth table, without using the runtime's bitwise evaluation.
export function solutions(board: ReturnType<typeof relayBench>) {
  return Array.from({ length: 2 ** board.n }, (_, mask) => mask).filter(mask =>
    board.rows.every(({ input, target }) => {
      const passes = (i: number) => (input & 2 ** i) !== (mask & 2 ** i);
      return target.every((wanted, i) => Boolean(wanted) ===
        (board.parallel[i] ? passes(i) || passes(i + 1) : passes(i) && passes(i + 1)));
    }));
}

export function relayPath(level: number, seed: number) {
  const board = relayBench(level, seed);
  const mask = solutions(board)[0]!;
  const keys: string[] = [];
  for (let i = 0; i < board.n; i++) {
    if (i) keys.push('ArrowRight');
    if (mask & 2 ** i) keys.push('Space');
  }
  return [...keys, 'Enter'];
}
