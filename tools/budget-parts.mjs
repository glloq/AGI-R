#!/usr/bin/env node
// Where the game's initial JavaScript goes, by part (docs/80 MD-3, docs/couts/): builds the site
// with source maps in a scratch folder, follows the game page's static imports as
// tools/bundle-budget.mjs does, and shares each chunk's gzip weight among its source files by the
// bytes of code they produced. Shares are estimates (gzip does not split by file), good to ±0.5 kB
// per part: enough to know which part to look at, not to settle a budget (bundle-budget does that).
//
//   node tools/budget-parts.mjs [--files N] [--no-build]
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { gzipSync } from 'node:zlib';

const OUT = 'dist-parts';
const args = process.argv.slice(2);
const topFiles = Number(args[args.indexOf('--files') + 1]) || 15;

/** Parts of docs/couts/ (one report file each, named here), first match wins. */
export const PARTS = [
  [/node_modules\/three\//, 'three'],
  [/node_modules\//, 'contenu'],
  [/src\/rendering\/kit\/|src\/rendering\/surfaces\//, 'rendu-kit'],
  [/src\/rendering\/(outline|ink-feet|bd-tones|room-mask|room-lights|fixed-lights|fill-light|contact-shadows|shadow-|pushed-shadows|reflection|lit-material|shader-|casts-shadow)/, 'rendu-lumiere'],
  [/src\/rendering\/(robot|capsule|suspension|console)|src\/runtime\/(robot|tracked-drive|drive-feel|suspension|push-|terrain|jump-reach|gripper|physics|elevators|placement|capsules|head-sight|face-)/, 'robot'],
  [/src\/rendering\//, 'rendu-vue'],
  [/src\/runtime\//, 'moteur-monde'],
  [/src\/content\/|src\/core\/|src\/geometry\//, 'contenu'],
  [/src\/(apps|loading|audio)\/|src\/game(-runtime)?\.ts/, 'jeu-interface'],
];
const partOf = path => PARTS.find(([pattern]) => pattern.test(path))?.[1] ?? 'contenu';

if (!args.includes('--no-build')) {
  // The game is built alone, as `npm run build` does (lot OPTIM-2, ADR 0191).
  execFileSync('npx', ['vite', 'build', '--mode', 'game', '--sourcemap', '--outDir', OUT, '--emptyOutDir', '--logLevel', 'error'], { stdio: 'inherit' });
}
if (!existsSync(join(OUT, 'index.html'))) throw new Error(`${OUT}/index.html absent : lancer sans --no-build.`);

const fileOf = (url, from) => {
  // A branch is built as its preview (docs/90): its base is AGI_R_BASE.
  const clean = url.startsWith(process.env.AGI_R_BASE || '/AGI-R/') ? url.slice((process.env.AGI_R_BASE || '/AGI-R/').length - 1) : url;
  return clean.startsWith('/') ? join(OUT, clean) : join(dirname(from), clean);
};
const html = join(OUT, 'index.html');
const queue = [...readFileSync(html, 'utf8').matchAll(/<script type="module"[^>]*src="([^"]+)"|<link rel="modulepreload"[^>]*href="([^"]+)"/g)].map(match => fileOf(match[1] ?? match[2], html));
// Lot NB: the engine imported by the entry right after the Neural Boot's first frame is part of
// every start, as in tools/bundle-budget.mjs.
for (const entry of [...queue]) if (existsSync(entry)) for (const match of readFileSync(entry, 'utf8').matchAll(/import\(\s*["'`]([^"'`]+\.js)["'`]\s*\)/g)) queue.push(fileOf(match[1], entry));
const initial = new Set();
while (queue.length) {
  const file = queue.shift();
  if (initial.has(file) || !existsSync(file)) continue;
  initial.add(file);
  for (const match of readFileSync(file, 'utf8').matchAll(/(?:^|[;}\n])\s*import\s*(?:[\w*{}\s,$]+from\s*)?["'`]([^"'`]+\.js)["'`]/g)) queue.push(fileOf(match[1], file));
}

const BASE64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
/** Decodes one VLQ segment of a source map into its numbers. */
function segment(text) {
  const values = [];
  let value = 0;
  let shift = 0;
  for (const char of text) {
    const digit = BASE64.indexOf(char);
    value += (digit & 31) << shift;
    if (digit & 32) shift += 5;
    else {
      values.push(value & 1 ? -(value >>> 1) : value >>> 1);
      value = 0;
      shift = 0;
    }
  }
  return values;
}

const bySource = new Map();
let total = 0;
for (const file of initial) {
  const code = readFileSync(file, 'utf8');
  const gz = gzipSync(code, { level: 9 }).byteLength;
  total += gz;
  const ratio = gz / Math.max(1, code.length);
  const mapFile = `${file}.map`;
  if (!existsSync(mapFile)) {
    bySource.set('(sans carte)', (bySource.get('(sans carte)') ?? 0) + gz);
    continue;
  }
  const map = JSON.parse(readFileSync(mapFile, 'utf8'));
  const sources = map.sources.map(source => join(dirname(file), source).replace(/^.*?(node_modules|src)\//, '$1/'));
  const lines = code.split('\n');
  let source = 0;
  map.mappings.split(';').forEach((line, index) => {
    const length = lines[index]?.length ?? 0;
    let column = 0;
    const marks = [];
    for (const part of line ? line.split(',') : []) {
      const values = segment(part);
      column += values[0];
      if (values.length >= 4) source += values[1];
      marks.push([column, values.length >= 4 ? source : -1]);
    }
    marks.forEach(([start, from], at) => {
      if (from < 0) return;
      const bytes = (marks[at + 1]?.[0] ?? length) - start;
      const name = sources[from];
      bySource.set(name, (bySource.get(name) ?? 0) + bytes * ratio);
    });
  });
}

const kb = bytes => (bytes / 1024).toFixed(1).padStart(6);
const parts = new Map();
for (const [source, bytes] of bySource) parts.set(partOf(source), (parts.get(partOf(source)) ?? 0) + bytes);
console.log(`Jeu, JavaScript initial ≈ ${kb(total).trim()} ko gz (${initial.size} fichiers), par rapport de docs/couts/ :`);
for (const [part, bytes] of [...parts].sort((a, b) => b[1] - a[1])) console.log(`  ${kb(bytes)} ko  docs/couts/${part}.md`);
console.log(`\nLes ${topFiles} fichiers les plus lourds :`);
for (const [source, bytes] of [...bySource].sort((a, b) => b[1] - a[1]).slice(0, topFiles)) console.log(`  ${kb(bytes)} ko  ${source}`);
