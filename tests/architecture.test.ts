import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { expect, test } from 'vitest';
import { ROOM_SCHEMA_VERSION } from '../src/content/room';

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

/** Modules a file reaches through static value imports (`import type` and `import()` excluded). */
function staticClosure(entry: string) {
  const seen = new Set([resolve(entry)]);
  const queue = [...seen];
  const pattern = /^\s*(?:import|export)\s+(?!type\b)[^'"]*?from\s+['"](\.[^'"]+)['"]|^\s*import\s+['"](\.[^'"]+)['"]/gm;
  while (queue.length) {
    const file = queue.shift()!;
    for (const match of readFileSync(file, 'utf8').matchAll(pattern)) {
      const base = resolve(dirname(file), match[1] ?? match[2]!);
      const target = [base, `${base}.ts`, `${base}/index.ts`].find(path => /\.(ts|json)$/.test(path) && existsSync(path));
      if (!target || seen.has(target)) continue;
      seen.add(target);
      if (target.endsWith('.ts')) queue.push(target);
    }
  }
  return [...seen].map(path => relative('src', path).replaceAll('\\', '/'));
}

/**
 * ADR 0101 DP3 (lot G1): the game reads documents at the current version only. The migrations of
 * former versions stay with the Studio and the Lab; the signal comparator the runtime needs lives
 * apart from them (content/signal-compare.ts).
 */
test('le jeu n’atteint aucune migration de document', () => {
  const reached = staticClosure('src/apps/play.ts');
  expect(reached.length).toBeGreaterThan(50);
  expect(reached).toContain('content/signal-compare.ts');
  expect(reached.filter(path => /migration/.test(path))).toEqual([]);
});

test('le chargeur de niveau, que le jeu reprendra, n’atteint aucune migration (ADR 0102)', () => {
  const reached = staticClosure('src/content/level-loader.ts');
  expect(reached).toContain('content/level-container.ts');
  expect(reached.filter(path => /migration/.test(path))).toEqual([]);
});

test('aucune salle livrée dans src/ n’est en retard sur la version courante', () => {
  const late: string[] = [];
  const visit = (directory: string) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) visit(path);
      else if (entry.name.endsWith('.json')) {
        const document = JSON.parse(readFileSync(path, 'utf8')) as { schemaVersion?: unknown; entities?: unknown };
        // Fragments without a version (campaign parts, overlays) are assembled into a current room.
        if (Array.isArray(document.entities) && 'schemaVersion' in document && document.schemaVersion !== ROOM_SCHEMA_VERSION) late.push(`${path} (v${String(document.schemaVersion)})`);
      }
    }
  };
  visit('src');
  expect(late).toEqual([]);
});
