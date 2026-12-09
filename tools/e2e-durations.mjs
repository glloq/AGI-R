#!/usr/bin/env node
// Rewrites tests/e2e/durations.json from Playwright JSON reports (docs/67): the CI uploads one per
// runner (artefacts « e2e-report-* »). A test keeps the duration of its first try (a retried test
// would otherwise weigh its retries); a test absent from the reports keeps its old duration, and a
// test that no longer exists drops out. Only the balance of the CI runners depends on this file.
//
//   node tools/e2e-durations.mjs report-1.json report-2.json …
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const DURATIONS = join('tests/e2e', 'durations.json');
const reports = process.argv.slice(2);
if (!reports.length) {
  console.error('usage : node tools/e2e-durations.mjs <rapport.json>…');
  process.exit(2);
}

// Same key as tools/e2e-shard.mjs.
const testKey = (file, titles) => [file, ...titles].join(' › ');

const measured = {};
const listed = new Set();
for (const path of reports) {
  const report = JSON.parse(readFileSync(path, 'utf8'));
  const walk = (suite, titles) => {
    for (const spec of suite.specs ?? []) {
      const key = testKey(spec.file, [...titles, spec.title]);
      listed.add(key);
      const seconds = (spec.tests ?? []).reduce((sum, t) => sum + (t.results?.[0]?.duration ?? 0), 0) / 1000;
      if (seconds > 0) measured[key] = (measured[key] ?? 0) + seconds;
    }
    for (const child of suite.suites ?? []) walk(child, [...titles, child.title]);
  };
  for (const suite of report.suites) walk(suite, []);
}

const previous = existsSync(DURATIONS) ? JSON.parse(readFileSync(DURATIONS, 'utf8')) : {};
const next = { ...previous, ...Object.fromEntries(Object.entries(measured).map(([k, s]) => [k, Math.round(s * 10) / 10])) };
// A file the reports cover lists all its tests: a test of that file they do not name was removed.
const fileOf = key => key.split(' › ')[0];
const coveredFiles = new Set([...listed].map(fileOf));
for (const key of Object.keys(next)) {
  const file = fileOf(key);
  if (!existsSync(join('tests/e2e', file)) || (coveredFiles.has(file) && !listed.has(key))) delete next[key];
}
const sorted = Object.fromEntries(Object.entries(next).sort(([a], [b]) => (a < b ? -1 : 1)));
writeFileSync(DURATIONS, `${JSON.stringify(sorted, null, 1)}\n`);
const total = Object.values(sorted).reduce((a, b) => a + b, 0);
console.log(`${Object.keys(sorted).length} tests, ${(total / 60).toFixed(0)} min au total (${Object.keys(measured).length} mesurés ici)`);
