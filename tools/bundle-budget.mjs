#!/usr/bin/env node
// Weight of each built page before its first frame (lot G2, ADR 0101 DP8): the module script of
// the page and every chunk it imports statically, plus the page's CSS, gzip-compressed. Chunks
// reached only through `import()` are listed apart (loaded on demand). Reads `dist/` (run
// `npm run build` first). `--check` fails when the game exceeds its recorded ceiling.
//
//   node tools/bundle-budget.mjs [--json] [--check] [--write <file>] [--base <file>]
//
// `--write` saves the game's measure (main's CI keeps it in the Actions cache); `--base` compares
// with such a measure: above `step`, `--check` fails unless BUDGET_NOTE is set (the CI sets it when
// the branch adds or changes a file in tools/budget-notes/).
import { readFileSync, existsSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { join, dirname, posix } from 'node:path';

const DIST = 'dist';
/**
 * Ceilings of the game page, in kB gzip (greg, 2026-12-11, docs/80 MD-3): `ceiling` is a hard limit
 * set by greg, not raised by a lot; `target` is where the game should stay (above it, look for what
 * can load on demand first). `step` is the growth a branch may add over main's last measure without
 * a note in tools/budget-notes/<lot>.md (what, how much, why not on demand). The ceiling's history
 * before MD-3 is in tools/budget-notes/historique-avant-md3.md; the state of each part of the game in
 * docs/couts/.
 */
export const GAME_BUDGET = { target: 450, ceiling: 500, step: 1.5 };

/**
 * The Neural Boot is counted apart (greg, 2026-12-13, ADR 0157): the game's target and ceiling
 * apply to the game without its boot screen; what the page downloads before the boot's first frame
 * (entry, boot engine, Vite's helper) has a ceiling of its own.
 */
export const BOOT_BUDGET = { ceiling: 30 };

const gz = path => gzipSync(readFileSync(path), { level: 9 }).byteLength;
const kb = bytes => Math.round(bytes / 102.4) / 10;

/** Chunk file of an asset URL written in a page or a chunk (`/AGI-R/assets/x.js` → dist/assets/x.js). */
function fileOf(url, from) {
  // A branch is built as its preview (docs/90): its base is AGI_R_BASE.
  const clean = url.startsWith(process.env.AGI_R_BASE || '/AGI-R/') ? url.slice((process.env.AGI_R_BASE || '/AGI-R/').length - 1) : url;
  return clean.startsWith('/') ? join(DIST, clean) : join(dirname(from), clean);
}

/** Files reached from `files` through static imports; `lazy` collects the `import()` targets met. */
function closure(files, lazy = new Set()) {
  const reached = new Set();
  const queue = [...files];
  while (queue.length) {
    const file = queue.shift();
    if (reached.has(file) || !existsSync(file)) continue;
    reached.add(file);
    const code = readFileSync(file, 'utf8');
    for (const match of code.matchAll(/(?:^|[;}\n])\s*import\s*(?:[\w*{}\s,$]+from\s*)?["'`]([^"'`]+\.js)["'`]/g)) queue.push(fileOf(match[1], file));
    for (const match of code.matchAll(/import\(\s*["'`]([^"'`]+\.js)["'`]\s*\)/g)) lazy.add(fileOf(match[1], file));
  }
  return reached;
}

/**
 * Lot NB (Neural Boot): the game's page draws its boot screen from a small entry, then imports the
 * engine (`import('./game-runtime')`) at once. That engine is part of every start: the game's
 * budget counts the entry and the static closure of the imports written in the entry itself
 * (`startup`), never less than before; `initial` is what comes before the boot's first frame.
 */
function measure(page, { startup = false } = {}) {
  const html = readFileSync(join(DIST, page), 'utf8');
  const htmlPath = join(DIST, page);
  const entries = [...html.matchAll(/<script type="module"[^>]*src="([^"]+)"/g), ...html.matchAll(/<link rel="modulepreload"[^>]*href="([^"]+)"/g)]
    .map(match => fileOf(match[1], htmlPath));
  const css = [...html.matchAll(/<link rel="stylesheet"[^>]*href="([^"]+)"/g)].map(match => fileOf(match[1], htmlPath));
  const initial = new Set();
  const lazy = new Set();
  const queue = [...entries];
  while (queue.length) {
    const file = queue.shift();
    if (initial.has(file) || !existsSync(file)) continue;
    initial.add(file);
    const code = readFileSync(file, 'utf8');
    for (const match of code.matchAll(/(?:^|[;}\n])\s*import\s*(?:[\w*{}\s,$]+from\s*)?["'`]([^"'`]+\.js)["'`]/g)) queue.push(fileOf(match[1], file));
    for (const match of code.matchAll(/import\(\s*["'`]([^"'`]+\.js)["'`]\s*\)/g)) lazy.add(fileOf(match[1], file));
  }
  // Vite's preload helper lists dependencies of dynamic imports as plain strings: count only the
  // chunks never reached statically.
  for (const file of [...lazy]) if (initial.has(file)) lazy.delete(file);
  const sum = files => [...files].reduce((total, file) => total + gz(file), 0);
  const scripts = entries.filter(file => existsSync(file));
  const first = new Set();
  for (const file of scripts) for (const match of readFileSync(file, 'utf8').matchAll(/import\(\s*["'`]([^"'`]+\.js)["'`]\s*\)/g)) first.add(fileOf(match[1], file));
  const started = startup ? closure([...initial, ...first], lazy) : initial;
  // The styles of the engine come with it (listed by the preload helper of the entry).
  // (written from the page's folder, or from the entry's own: the game is built with relative addresses).
  if (startup) for (const file of scripts) for (const match of readFileSync(file, 'utf8').matchAll(/["'`](?:\.\/)?(?:assets\/)?([^"'`\/]+\.css)["'`]/g)) css.push(join(DIST, 'assets', match[1]));
  for (const file of started) lazy.delete(file);
  const boot = startup ? sum(initial) : 0;
  return {
    page,
    // The game without its boot screen (BOOT_BUDGET); `total` is everything downloaded at a start.
    js: kb(sum(started) - boot),
    total: kb(sum(started)),
    boot: kb(boot),
    css: kb(sum(css)),
    html: kb(gz(htmlPath)),
    initialChunks: [...started].map(file => ({ file: posix.basename(file), kb: kb(gz(file)) })).sort((a, b) => b.kb - a.kb),
    lazyChunks: lazy.size,
  };
}

if (!existsSync(join(DIST, 'studio/index.html'))) {
  console.error('dist/studio/index.html absent : lancer « npm run build » d’abord.');
  process.exit(1);
}
// The game at the root of the site, the Studio under studio/ (ADR 0101 DP10).
const results = [measure('index.html', { startup: true }), measure('studio/index.html')];
if (process.argv.includes('--json')) console.log(JSON.stringify(results, null, 2));
else {
  for (const result of results) {
    if (result.boot) {
      console.log(`${result.page} : JavaScript initial ${result.js} ko gz sans l’écran de démarrage, + ${result.boot} ko gz de Neural Boot avant sa première image (total ${result.total} ko, ${result.initialChunks.length} fichiers), CSS ${result.css} ko gz, HTML ${result.html} ko gz ; ${result.lazyChunks} module(s) à la demande`);
    } else console.log(`${result.page} : JavaScript initial ${result.js} ko gz (${result.initialChunks.length} fichiers), CSS ${result.css} ko gz, HTML ${result.html} ko gz ; ${result.lazyChunks} module(s) à la demande`);
    for (const chunk of result.initialChunks.slice(0, 8)) console.log(`  ${String(chunk.kb).padStart(7)} ko  ${chunk.file}`);
  }
  console.log(`Budget du jeu (sans le boot) : cible ${GAME_BUDGET.target} ko, limite ${GAME_BUDGET.ceiling} ko ; Neural Boot : limite ${BOOT_BUDGET.ceiling} ko (docs/couts/README.md, ADR 0157).`);
}
const option = name => {
  const at = process.argv.indexOf(name);
  return at > 0 ? process.argv[at + 1] : undefined;
};
const game = results[0];
const write = option('--write');
if (write) writeFileSync(write, JSON.stringify({ js: game.js, boot: game.boot, commit: process.env.GITHUB_SHA ?? null }) + '\n');
const baseFile = option('--base');
const base = baseFile && existsSync(baseFile) ? JSON.parse(readFileSync(baseFile, 'utf8')) : null;
const delta = base ? Math.round((game.js - base.js) * 10) / 10 : null;
if (base) console.log(`Écart avec main (${String(base.commit ?? '?').slice(0, 7)}) : ${delta >= 0 ? '+' : ''}${delta} ko (au-delà de +${GAME_BUDGET.step} ko : une note dans tools/budget-notes/).`);
if (process.env.GITHUB_STEP_SUMMARY) {
  writeFileSync(process.env.GITHUB_STEP_SUMMARY, `Jeu ${game.js} ko gz sans le boot, boot ${game.boot} ko${base ? ` (${delta >= 0 ? '+' : ''}${delta} ko sur main)` : ''}, cible ${GAME_BUDGET.target} ko, limite ${GAME_BUDGET.ceiling} ko.\n`, { flag: 'a' });
}
if (process.argv.includes('--check')) {
  if (game.boot > BOOT_BUDGET.ceiling) {
    console.error(`Le Neural Boot dépasse sa limite : ${game.boot} ko > ${BOOT_BUDGET.ceiling} ko avant sa première image (ADR 0157).`);
    process.exit(1);
  }
  if (game.js > GAME_BUDGET.ceiling) {
    console.error(`Le jeu dépasse sa limite : ${game.js} ko > ${GAME_BUDGET.ceiling} ko de JavaScript initial (palier fixé par greg, docs/couts/README.md).`);
    process.exit(1);
  }
  if (delta !== null && delta > GAME_BUDGET.step && !process.env.BUDGET_NOTE) {
    console.error(`La branche ajoute ${delta} ko au jeu (plus de ${GAME_BUDGET.step} ko) : ajouter tools/budget-notes/<lot>.md (quoi, combien, pourquoi pas à la demande), ou charger à la demande.`);
    process.exit(1);
  }
  if (game.js > GAME_BUDGET.target) console.log(`Le jeu dépasse sa cible de ${GAME_BUDGET.target} ko : chercher d'abord ce qui peut passer à la demande (docs/couts/).`);
}
