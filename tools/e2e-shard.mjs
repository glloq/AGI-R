#!/usr/bin/env node
// Balanced split of the browser tests over the CI runners (docs/68).
//
// Playwright's own `--shard` cuts the ordered list of tests into equal counts: the runner that
// gets the long playthroughs of sandbox.spec.ts took 30 min while another took 18. This script
// weighs every test with its measured duration (tests/e2e/durations.json) and deals them out
// longest first, each to the least loaded runner, so that every runner ends at about the same time.
// Every runner computes the same split from the same list, so each test runs exactly once; a test
// absent from the durations file (a new one) still runs, weighed at the median duration.
//
//   node tools/e2e-shard.mjs 3/8      prints the `file:line` arguments of runner 3 of 8
//   node tools/e2e-shard.mjs --plan 8 prints the expected minutes of each runner
//   node tools/e2e-shard.mjs --check 8 fails unless the 8 runners cover every test exactly once
//
// Refresh the durations from the JSON reports of a CI run (artefacts « e2e-report-* »):
//   node tools/e2e-durations.mjs report-1.json report-2.json …
import { execFileSync } from 'node:child_process';
import { readFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const TEST_DIR = 'tests/e2e';
const DURATIONS = join(TEST_DIR, 'durations.json');

/** Lists the tests through Playwright itself (no browser, no server): `{ file, line, key }`. */
export function listTests(filters = []) {
  const dir = mkdtempSync(join(tmpdir(), 'agi-r-shard-'));
  const out = join(dir, 'list.json');
  try {
    execFileSync('npx', ['playwright', 'test', '--list', '--reporter=json', ...filters], {
      env: { ...process.env, PLAYWRIGHT_JSON_OUTPUT_FILE: out },
      stdio: ['ignore', 'ignore', 'inherit'],
    });
    const report = JSON.parse(readFileSync(out, 'utf8'));
    const tests = [];
    const walk = (suite, titles) => {
      for (const spec of suite.specs ?? []) {
        tests.push({ file: spec.file, line: spec.line, key: testKey(spec.file, [...titles, spec.title]) });
      }
      for (const child of suite.suites ?? []) walk(child, [...titles, child.title]);
    };
    for (const suite of report.suites) walk(suite, []);
    return tests;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/** Same key as tools/e2e-durations.mjs: the file and the titles, not the line (it moves). */
export const testKey = (file, titles) => [file, ...titles].join(' › ');

/**
 * Groups the tests by `file:line` (a loop declares several tests on one line, and Playwright
 * selects them together), weighs each group, then deals the groups out longest first.
 */
export function split(tests, durations, total) {
  const known = Object.values(durations).filter(d => d > 0).sort((a, b) => a - b);
  const fallback = known.length ? known[Math.floor(known.length / 2)] : 30;
  const groups = new Map();
  for (const t of tests) {
    const id = `${TEST_DIR}/${t.file}:${t.line}`;
    const group = groups.get(id) ?? { id, seconds: 0 };
    group.seconds += durations[t.key] ?? fallback;
    groups.set(id, group);
  }
  const ordered = [...groups.values()].sort((a, b) => b.seconds - a.seconds || (a.id < b.id ? -1 : 1));
  const shards = Array.from({ length: total }, () => ({ seconds: 0, ids: [] }));
  for (const group of ordered) {
    let target = shards[0];
    for (const s of shards) if (s.seconds < target.seconds) target = s;
    target.seconds += group.seconds;
    target.ids.push(group.id);
  }
  for (const s of shards) s.ids.sort();
  return shards;
}

function parseTotal(value) {
  const total = Number(value);
  if (!Number.isInteger(total) || total < 1) throw new Error(`nombre de runners invalide : ${value}`);
  return total;
}

export const loadDurations = () => (existsSync(DURATIONS) ? JSON.parse(readFileSync(DURATIONS, 'utf8')) : {});

const main = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
const durations = main ? loadDurations() : {};
const [mode, arg] = main ? process.argv.slice(2) : [];

if (!main) {
  // Imported by tools/e2e-plan.mjs.
} else if (mode === '--plan' || mode === '--check') {
  const total = parseTotal(arg);
  const tests = listTests();
  const shards = split(tests, durations, total);
  if (mode === '--plan') {
    shards.forEach((s, i) => console.log(`runner ${i + 1}/${total} : ${s.ids.length} groupes, ${(s.seconds / 60).toFixed(1)} min`));
    const unknown = tests.filter(t => durations[t.key] === undefined);
    if (unknown.length) console.log(`${unknown.length} test(s) sans durée mesurée (pesés à la médiane)`);
  } else {
    // Ask Playwright which tests each runner's arguments select: a `file:line` filter is a
    // pattern, so this catches a name that would also select a test of another file.
    const seen = new Map();
    shards.forEach((s, i) => {
      if (!s.ids.length) return;
      for (const t of listTests(s.ids)) seen.set(t.key, [...(seen.get(t.key) ?? []), i + 1]);
    });
    const missing = tests.filter(t => !seen.has(t.key));
    const twice = [...seen].filter(([, runners]) => runners.length > 1);
    for (const t of missing) console.error(`absent de tous les runners : ${t.key}`);
    for (const [key, runners] of twice) console.error(`joué par les runners ${runners.join(', ')} : ${key}`);
    if (missing.length || twice.length) process.exit(1);
    console.log(`${tests.length} tests, chacun sur un seul des ${total} runners`);
  }
} else {
  const match = /^(\d+)\/(\d+)$/.exec(mode ?? '');
  if (!match) {
    console.error('usage : node tools/e2e-shard.mjs <i>/<n> | --plan <n> | --check <n>');
    process.exit(2);
  }
  const [current, total] = [Number(match[1]), parseTotal(match[2])];
  if (current < 1 || current > total) throw new Error(`runner ${current} hors de 1…${total}`);
  console.log(split(listTests(), durations, total)[current - 1].ids.join('\n'));
}
