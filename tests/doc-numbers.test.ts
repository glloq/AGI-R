import { readdirSync } from 'node:fs';
import { expect, test } from 'vitest';

/**
 * Numbered documents are shared by every thread working in parallel (docs/80 R8): two threads that
 * pick the same number collide at merge. The coordinator reserves numbers per thread; this test
 * catches a pair that slipped through. The pairs already on main before the rule stay as they are.
 */
const KNOWN_PAIRS: Record<string, readonly string[]> = {
  docs: ['38', '61'],
  'docs/adr': [],
  'docs/engine': [],
};

for (const [folder, known] of Object.entries(KNOWN_PAIRS)) {
  test(`aucun numéro en double dans ${folder}/`, () => {
    const seen = new Map<string, string[]>();
    for (const name of readdirSync(folder)) {
      const number = /^(\d+)-.*\.md$/.exec(name)?.[1];
      if (number) seen.set(number, [...(seen.get(number) ?? []), name]);
    }
    const doubles = [...seen].filter(([number, names]) => names.length > 1 && !known.includes(number)).map(([, names]) => names.join(' + '));
    expect(doubles, 'Demander au coordinateur une plage de numéros (docs/80 R8)').toEqual([]);
  });
}
