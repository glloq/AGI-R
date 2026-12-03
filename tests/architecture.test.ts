import { execFileSync } from 'node:child_process';
import { expect, test } from 'vitest';

/**
 * Layers of the engine (docs/engine/01-audit-structurel.md § 9–10): core ← content ← runtime ← rendering ←
 * apps, three.js in rendering and apps only, no import cycle. The rules live in
 * tools/engine-audit/import-graph.mjs, which reads the real imports of `src/`.
 */
test('les couches du moteur ne se croisent pas et aucun cycle d’imports n’existe', () => {
  let output = '';
  let failed = false;
  try {
    output = execFileSync(process.execPath, ['tools/engine-audit/import-graph.mjs', '--check'], { encoding: 'utf8' });
  } catch (error) {
    failed = true;
    output = String((error as { stdout?: string }).stdout ?? error);
  }
  expect(failed, output).toBe(false);
});
