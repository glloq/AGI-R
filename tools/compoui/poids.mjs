// Run after two builds, passing their project roots (each containing dist/).
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const script = fileURLToPath(new URL('../bundle-budget.mjs', import.meta.url));
const stable = text => text
  .replace(/-[\w-]{8}(?=\.(?:js|css)\b)/g, '-HASH')
  .replace(/number:(?:null|\d+),commit:`[^`]*`,branch:`[^`]*`,date:`\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}`/g, 'BUILD_STAMP');
function snapshot(cwd) {
  const [game, studio] = JSON.parse(execFileSync(process.execPath, [script, '--json'], { cwd, encoding: 'utf8' }));
  const dir = join(cwd, 'dist/assets');
  const assets = readdirSync(dir);
  const read = name => readFileSync(join(dir, name), 'utf8');
  const select = pattern => {
    const names = assets.filter(name => pattern.test(name));
    if (names.length !== 1) throw Error(String(pattern));
    return names;
  };
  return {
    'Jeu avec démarrage': game.initialChunks.map(c => c.file).map(read),
    'Studio initial': studio.initialChunks.map(c => c.file).map(read),
    'Atelier JS': select(/^sound-editor-.*\.js$/).map(read),
    'Atelier CSS': select(/^sound-editor-.*\.css$/).map(read),
    'Recettes JS': select(/^recipes-.*\.js$/).map(read),
  };
}
const size = texts => texts.reduce((sum, source) => sum + gzipSync(source, { level: 9 }).length, 0);
const [before, after] = process.argv.slice(2).map(snapshot);
for (const key of Object.keys(before)) {
  const a = before[key], b = after[key];
  const x = a.map(stable).sort(), y = b.map(stable).sort();
  console.log(key, { avant: size(a), après: size(b), delta: size(b) - size(a),
    deltaNormalisé: size(y) - size(x), identiqueSansMétadonnées: JSON.stringify(x) === JSON.stringify(y) });
}
