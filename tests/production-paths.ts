import { mod, shift, syncRound } from '../src/content/synchronizer';
import { microRound } from '../src/content/microcode';

export function microPath(level: number, seed: number) {
  return [...microRound(level, seed).witness.map(op => ({ F: 'ArrowUp', L: 'ArrowLeft', R: 'ArrowRight', B: 'b' })[op]), 'Enter'];
}

// Corrections only affect later rows. Solve from the first to the last.
export function syncPath(level: number, seed: number) {
  const round = syncRound(level, seed);
  const path: string[] = [];
  round.periods.forEach((period, i) => {
    if (i) path.push('ArrowDown');
    const delta = mod(round.target - round.phases[i]!, period);
    const steps = delta > period / 2 ? delta - period : delta;
    for (let j = 0; j < Math.abs(steps); j++) path.push(steps > 0 ? 'ArrowRight' : 'ArrowLeft');
    shift(round, i, steps);
  });
  return [...path, 'Enter'];
}
