#!/usr/bin/env node
// Rewrites tests/e2e/durations.json from Playwright JSON reports (docs/68): the CI uploads one per
// runner (artefacts « e2e-report-* »). A test keeps the duration of its first try (a retried test
// would otherwise weigh its retries); a test absent from the reports keeps its old duration, and a
// test that no longer exists drops out. Only the balance of the CI runners depends on this file.
//
//   node tools/e2e-durations.mjs report-1.json job-2.log …   rewrites the file
//   node tools/e2e-durations.mjs --print report.json         prints one « e2e-durée » line per test
//
// The CI prints those lines in each runner's log, which `gh api …/actions/jobs/<id>/logs` returns
// (the artefacts of a run are not reachable from every network): a `.log`/`.txt` argument is read
// for its « e2e-durée » lines, anything else as a JSON report.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const DURATIONS = join('tests/e2e', 'durations.json');
const args = process.argv.slice(2);
const print = args[0] === '--print';
const reports = print ? args.slice(1) : args;
if (!reports.length) {
  console.error('usage : node tools/e2e-durations.mjs [--print] <rapport.json | job.log>…');
  process.exit(2);
}
const MARK = 'e2e-durée';

// Same key as tools/e2e-shard.mjs.
const testKey = (file, titles) => [file, ...titles].join(' › ');

const measured = {};
const listed = new Set();
for (const path of reports) {
  if (/\.(log|txt)$/.test(path)) {
    for (const line of readFileSync(path, 'utf8').split('\n')) {
      const m = new RegExp(`${MARK}\\t([\\d.]+)\\t(.+?)\\s*$`).exec(line);
      if (!m) continue;
      listed.add(m[2]);
      if (Number(m[1]) > 0) measured[m[2]] = (measured[m[2]] ?? 0) + Number(m[1]);
    }
    continue;
  }
  if (!existsSync(path)) continue;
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

if (print) {
  for (const [key, seconds] of Object.entries(measured)) console.log(`${MARK}\t${seconds.toFixed(1)}\t${key}`);
  process.exit(0);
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
