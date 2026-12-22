import { blackBoxRound, output, split } from '../src/content/black-box';
import { faultRound, measure } from '../src/content/fault-finder';

// Strategy uses only candidate truth tables and the answers returned by the oracle.
export function blackPath(round: ReturnType<typeof blackBoxRound>) {
  const { rules, count, first } = round;
  const keys: string[] = [];
  const read = (value: number) => output(rules[round.target]!, value);
  let candidates = rules.filter(rule => output(rule, first) === read(first));
  let previous = 0;
  for (let i = 0; candidates.length > 1 && i < round.budget; i++) {
    const probe = split(candidates, count);
    if (probe < 0) throw new Error('Règles équivalentes');
    for (let j = 0; j < count; j++) if ((probe ^ previous) & (1 << (count - j - 1))) keys.push('abcde'[j]!);
    keys.push('Enter');
    candidates = candidates.filter(rule => output(rule, probe) === read(probe));
    previous = probe;
  }
  if (candidates.length !== 1) throw new Error('Diagnostic ambigu');
  for (let i = 0; i < rules.indexOf(candidates[0]!); i++) keys.push('ArrowDown');
  return [...keys, 'Space'];
}

export function faultPath(round: ReturnType<typeof faultRound>) {
  let low = 0, high = round.count - 1, x = 0, y = 0;
  const keys: string[] = [];
  function go(index: number) {
    const row = Math.floor(index / 4), col = row % 2 ? 3 - index % 4 : index % 4;
    // Leave a short final row before moving horizontally.
    if (row < y) keys.push(...Array<string>(y - row).fill('ArrowUp'));
    keys.push(...Array<string>(Math.abs(x - col)).fill(x < col ? 'ArrowRight' : 'ArrowLeft'));
    if (row > y) keys.push(...Array<string>(row - y).fill('ArrowDown'));
    x = col; y = row;
  }
  for (let i = 0; low < high && i < round.budget; i++) {
    const mid = Math.floor((low + high) / 2);
    go(mid);
    keys.push('Enter');
    if (measure(round, mid) === round.expected[mid]) low = mid + 1;
    else high = mid;
  }
  if (low !== high) throw new Error('Panne ambiguë');
  go(low);
  return [...keys, 'Space'];
}
