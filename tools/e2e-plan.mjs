#!/usr/bin/env node
// Chooses the browser tests of a CI run and their runners (docs/68), decided with greg:
//
// - full suite on a ready pull request, twice a day on `main` and on demand: every test, on 10 runners
//   balanced by duration;
// - light suite on `main` after a merge (docs/159) and on the other branches: the tests of the parts the branch touches, compared with
//   `main`, plus a short smoke set (and a set for the shared engine when it changes), without the tests of more than a minute (they run in
//   the full suite) unless the branch changes their own file. A change to the tooling the whole suite
//   depends on (dependencies, Playwright or Vite config, shared helpers, CI) runs the full suite.
//
//   node tools/e2e-plan.mjs full
//   node tools/e2e-plan.mjs light changed-files.txt
//   node tools/e2e-plan.mjs main changed-files.txt   (nothing if this very code passed the full suite, else light)
//
// With E2E_SKIP_DONE=1, the runners whose tests already passed on the same files are left out
// (tools/e2e-done.mjs).
//
// Prints the plan and, in GitHub Actions, writes `matrix` (the runners, each with its tests) to
// $GITHUB_OUTPUT. A part is « touched » when a significant word of a changed path (folder or file
// name, plural « s » dropped) is also a word of the test file's name: src/apps/mesh-editor/… selects
// meshs-*.spec.ts, src/runtime/optics/… selects optics and photo-optics. Picking too much is safe;
// what the words miss, the full suite catches.
import { readFileSync, appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { currentFingerprint, isDone, markerName } from './e2e-done.mjs';
import { listTests, loadDurations, split } from './e2e-shard.mjs';

export const RUNNERS = 10;
/**
 * Browser-test runners all the branches and pull requests share (docs/159): the account runs 20 jobs
 * at a time. A slot is a concurrency group of the CI: one job at a time in each, the others wait
 * their turn without holding a runner. With main's own three, four runners stay free for the builds,
 * the plans and the publication.
 */
export const SLOTS = 13;
/** Minutes of tests a runner of the light suite gets, at most (fewer runners for fewer tests). */
const LIGHT_MINUTES = 10;
/** A test longer than this (measured on the CI) runs in the full suite only. */
export const LONG_SECONDS = 60;
/** Always played on a branch: quick tests across the game and every workshop of the Lab. */
export const SMOKE = [
  'game-entry.spec.ts',
  'warmup.spec.ts',
  'interface.spec.ts',
  'campaign.spec.ts',
  'robot-start.spec.ts',
  'studio-header.spec.ts',
  'lab-ateliers-bar.spec.ts',
  'construire-niveau.spec.ts',
  'meshs-accueil.spec.ts',
];
/** Added when the shared engine changes (runtime, rendering, geometry, loading, core): movement, light, loading. */
export const ENGINE = [
  'physics.spec.ts',
  'contact-push.spec.ts',
  'rest.spec.ts',
  'robot-modes.spec.ts',
  'robot-route-blocked.spec.ts',
  'outline.spec.ts',
  'shadow-target.spec.ts',
  'loading.spec.ts',
  'maps.spec.ts',
  'objectives.spec.ts',
];
const ENGINE_DIRS = /^src\/(runtime|rendering|geometry|loading|core)\//;
/** A change here can break any test: the full suite runs. */
const FULL_TRIGGERS = [
  /^package(-lock)?\.json$/,
  /^\.nvmrc$/,
  /^playwright\.config\.ts$/,
  /^vite\.config\./,
  /^tsconfig\.json$/,
  /^index\.html$/,
  /^tests\/e2e\/helpers\.ts$/,
  /^\.github\/workflows\//,
  /^tools\/e2e-/,
];
/** Words that say nothing about the part of the game a file belongs to. */
const GENERIC = new Set([
  'src', 'app', 'runtime', 'rendering', 'content', 'core', 'geometry', 'loading', 'audio', 'asset',
  'test', 'tests', 'e2e', 'spec', 'ts', 'cs', 'json', 'index', 'editor', 'panel', 'dialog', 'tool',
  'type', 'helper', 'util', 'ui', 'markup', 'shell', 'image', 'resource', 'doc', 'md', 'png', 'webp',
]);

const stem = word => (word.length > 3 && word.endsWith('s') ? word.slice(0, -1) : word);
const words = path => path.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).map(stem).filter(w => w.length > 1 && !GENERIC.has(w));

/** The test files a list of changed paths selects, and whether the full suite must run. */
export function touched(changed, specFiles) {
  if (changed.some(path => FULL_TRIGGERS.some(re => re.test(path)))) return { full: true, files: new Set(specFiles), direct: new Set() };
  const direct = new Set(changed.filter(p => p.startsWith('tests/e2e/') && p.endsWith('.spec.ts')).map(p => p.slice('tests/e2e/'.length)));
  const changedWords = new Set(changed.filter(p => p.startsWith('src/') || (p.startsWith('tests/e2e/') && !p.startsWith('tests/e2e/fixtures/'))).flatMap(words));
  const files = new Set([...SMOKE, ...direct, ...(changed.some(p => ENGINE_DIRS.test(p)) ? ENGINE : [])]);
  // A frozen room of tests/e2e/fixtures/ selects the test files that name it (`fixtureRoom('salles/x')`).
  const fixtures = changed.filter(p => p.startsWith('tests/e2e/fixtures/')).map(p => p.slice('tests/e2e/fixtures/'.length).replace(/\.json$/, ''));
  for (const file of specFiles) {
    if (!fixtures.length) break;
    const source = readFileSync(`tests/e2e/${file}`, 'utf8');
    if (fixtures.some(name => source.includes(`'${name}'`) || source.includes(`"${name}"`) || source.includes(`/${name}.json`))) files.add(file);
  }
  for (const file of specFiles) if (words(file.replace(/\.spec\.ts$/, '')).some(w => changedWords.has(w))) files.add(file);
  return { full: false, files: new Set([...files].filter(f => specFiles.includes(f))), direct };
}

export function plan(mode, changed = []) {
  const tests = listTests();
  const durations = loadDurations();
  const specFiles = [...new Set(tests.map(t => t.file))];
  let chosen = tests;
  let label = 'suite complète';
  if (mode === 'light') {
    const pick = touched(changed, specFiles);
    if (pick.full) {
      label = 'suite complète (outillage partagé modifié)';
    } else {
      chosen = tests.filter(t => pick.files.has(t.file) && (pick.direct.has(t.file) || !((durations[t.key] ?? 0) > LONG_SECONDS)));
      label = `suite légère : ${pick.files.size} fichiers de test sur ${specFiles.length}`;
    }
  }
  const seconds = chosen.reduce((sum, t) => sum + (durations[t.key] ?? 30), 0);
  const runners = chosen.length === tests.length ? RUNNERS : Math.max(1, Math.min(RUNNERS, Math.ceil(seconds / (LIGHT_MINUTES * 60))));
  const shards = split(chosen, durations, runners).filter(s => s.ids.length);
  return { label, count: chosen.length, total: tests.length, seconds, shards };
}

/** Slot of each runner of a plan: distinct within a run, shifted from one run to the next to spread them. */
export const slotOf = (index, runNumber) => (index + runNumber * RUNNERS) % SLOTS;

function run(mode, changedPath) {
  const changed = changedPath ? readFileSync(changedPath, 'utf8').split('\n').map(s => s.trim()).filter(Boolean) : [];
  const print = currentFingerprint();
  const skip = process.env.E2E_SKIP_DONE === '1';
  const left = result => result.shards
    .map((s, i) => ({ ...s, name: `${i + 1}/${result.shards.length}`, marker: markerName(print, s.ids) }))
    .filter(s => {
      const done = skip && isDone(s.marker);
      console.log(`  runner ${s.name} : ${s.ids.length} groupes, ${(s.seconds / 60).toFixed(1)} min${done ? ', déjà vert sur ce code' : ''}`);
      return !done;
    });
  const show = result => console.log(`${result.label} : ${result.count} tests sur ${result.total}, ${(result.seconds / 60).toFixed(0)} min, ${result.shards.length} runner(s)`);
  let result = plan(mode === 'main' ? 'full' : mode, changed);
  show(result);
  let shards = left(result);
  if (mode === 'main' && shards.length) {
    result = plan('light', changed);
    show(result);
    shards = left(result);
  }
  const runNumber = Number(process.env.GITHUB_RUN_NUMBER ?? 0);
  const include = shards.map((s, i) => ({ shard: s.name, tests: s.ids.join(' '), marker: s.marker, slot: slotOf(i, runNumber) }));
  if (!include.length) console.log('Tout est déjà vert sur ce code : rien à rejouer.');
  // No runner left: an empty output, and the CI skips the job (an empty matrix is an error).
  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(process.env.GITHUB_OUTPUT, `matrix=${include.length ? JSON.stringify({ include }) : ''}\nlabel=${result.label}\n`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [mode, changedPath] = process.argv.slice(2);
  if (mode !== 'full' && ((mode !== 'light' && mode !== 'main') || !changedPath)) {
    console.error('usage : node tools/e2e-plan.mjs full | light <fichiers-modifiés.txt> | main <fichiers-modifiés.txt>');
    process.exit(2);
  }
  run(mode, mode === 'full' ? undefined : changedPath);
}
