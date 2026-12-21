import { random } from './grid-games';

export interface Formula { label: string; table: number }
export const output = (rule: Formula, input: number) => (rule.table >>> input) & 1;
export const bits = (value: number, count: number) => value.toString(2).padStart(count, '0');

// Each bit of a 32-bit word describes one possible setting of up to five switches.
function formulas(level: number, count: number, next: () => number) {
  const rows = 1 << count;
  const mask = 0xffffffff >>> (32 - rows);
  const variables = Array.from({ length: count }, (_, index) => {
    let table = 0;
    for (let i = 0; i < rows; i++) if (i & (1 << (count - index - 1))) table |= 1 << i;
    return { label: 'ABCDE'[index]!, table };
  });
  const unique = new Map<number, Formula>();
  const add = (label: string, table: number) => {
    table &= mask;
    if (!unique.has(table)) unique.set(table, { label, table });
  };
  for (const a of variables) for (const b of variables) {
    if (a === b) continue;
    const x = a.label, y = b.label;
    if (level === -1) {
      add(x, a.table);
      add(x + ' ET ' + y, a.table & b.table);
      add(x + ' OU ' + y, a.table | b.table);
    } else if (level === 0) {
      add(x + ' ET NON ' + y, a.table & ~b.table);
      add(x + ' OU NON ' + y, a.table | ~b.table);
      add('NON ' + x, ~a.table);
    } else for (const c of variables) {
      if (c === a || c === b) continue;
      const z = c.label;
      if (level === 1) {
        add('(' + x + ' ET ' + y + ') OU ' + z, (a.table & b.table) | c.table);
        add('(' + x + ' OU ' + y + ') ET ' + z, (a.table | b.table) & c.table);
      } else if (level === 2) {
        add('(' + x + ' ET ' + y + ') XOR ' + z, (a.table & b.table) ^ c.table);
        add('(' + x + ' OU ' + y + ') XOR ' + z, (a.table | b.table) ^ c.table);
      } else for (const d of variables) {
        if (d === a || d === b || d === c) continue;
        const right = c.table ^ d.table;
        const name = '(' + z + ' XOR ' + d.label + ')';
        if (level === 3) {
          add('(' + x + ' ET ' + y + ') OU ' + name, (a.table & b.table) | right);
          add('(' + x + ' OU ' + y + ') ET ' + name, (a.table | b.table) & right);
        } else {
          const e = variables.find(v => v !== a && v !== b && v !== c && v !== d)!;
          add('(' + x + ' ET ' + y + ') XOR (' + name + ' OU ' + e.label + ')', (a.table & b.table) ^ (right | e.table));
        }
      }
    }
  }
  const pool = [...unique.values()];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }
  return pool.slice(0, Math.min(6, 5 + level));
}

// Choose a setting that splits the remaining candidates as evenly as possible.
// Distinct tables guarantee a strict reduction whenever two or more remain.
export function split(rules: Formula[], count: number) {
  let best = -1, score = 0;
  for (let i = 0; i < 1 << count; i++) {
    const ones = rules.reduce((sum, rule) => sum + output(rule, i), 0);
    const gain = Math.min(ones, rules.length - ones);
    if (gain > score) { score = gain; best = i; }
  }
  return best;
}

export function blackBoxRound(level: number, seed: number) {
  const next = random(seed);
  const count = [2, 2, 3, 3, 4, 5][level + 1]!;
  const rules = formulas(level, count, next);
  const target = Math.floor(next() * rules.length);
  const first = split(rules, count);
  return { count, rules, target, budget: rules.length - 2, first };
}
