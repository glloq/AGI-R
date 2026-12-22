import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
// @ts-expect-error tool script without types
import { fingerprint, isProof, markerName } from '../tools/e2e-done.mjs';
// @ts-expect-error tool script without types
import { RUNNERS, SLOTS, slotOf } from '../tools/e2e-plan.mjs';
// @ts-expect-error tool script without types
import { ASSEMBLE_STEP } from '../tools/apercus.mjs';

/** Browser tests of the CI: shared slots and shards already green (docs/159). */
describe('suites navigateur de la CI', () => {
  it('donne des places distinctes aux runners d’une suite et les répartit d’une suite à l’autre', () => {
    const load = new Array<number>(SLOTS).fill(0);
    for (let run = 0; run < SLOTS; run++) {
      const slots = Array.from({ length: RUNNERS }, (_, i) => slotOf(i, run) as number);
      expect(new Set(slots).size).toBe(RUNNERS);
      for (const slot of slots) load[slot]!++;
    }
    expect(new Set(load).size).toBe(1);
  });

  it('reconnaît le même code malgré un changement de documentation, pas un autre code', () => {
    const tree = (code: string, doc: string, other = 'o') => `100644 blob ${code}\tsrc/main.ts\n100644 blob ${doc}\tdocs/a.md\n100644 blob ${doc}\tREADME.md\n`
      + `100644 blob s\ttests/e2e/a.spec.ts\n100644 blob ${other}\ttests/e2e/b.spec.ts\n`;
    const ids = ['tests/e2e/a.spec.ts:5', 'tests/e2e/a.spec.ts:9'];
    expect(markerName(tree('a', 'b'), ids)).toBe(markerName(tree('a', 'c'), [...ids].reverse()));
    expect(markerName(tree('a', 'b'), ids)).not.toBe(markerName(tree('d', 'b'), ids));
    expect(markerName(tree('a', 'b'), ids)).not.toBe(markerName(tree('a', 'b'), ids.slice(1)));
    // A correction in a test file replays only the shards that play it.
    expect(fingerprint(tree('a', 'b', 'x'), ids)).toBe(fingerprint(tree('a', 'b', 'y'), ids));
    expect(fingerprint(tree('a', 'b', 'x'), ['tests/e2e/b.spec.ts:1'])).not.toBe(fingerprint(tree('a', 'b', 'y'), ['tests/e2e/b.spec.ts:1']));
  });

  it('n’accepte ni une preuve expirée ni celle d’un dépôt dérivé', () => {
    const proof = (head: number, expired = false) => [{ expired, workflow_run: { repository_id: 1, head_repository_id: head } }];
    expect(isProof(proof(1))).toBe(true);
    expect(isProof(proof(2))).toBe(false);
    expect(isProof(proof(1, true))).toBe(false);
    expect(isProof([])).toBe(false);
  });

  it('garde le nom de l’étape que la publication cherche', () => {
    expect(readFileSync('.github/workflows/pages.yml', 'utf8')).toContain(`- name: ${ASSEMBLE_STEP}\n`);
  });
});
