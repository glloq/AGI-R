// Écrit la page d'écoute, sans réduction, et pèse le moteur seul :
//   node prototypes/moteur-musical/build.mjs <dossier>
import { copyFile, mkdir } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { build } from 'rolldown';

const here = dirname(fileURLToPath(import.meta.url));
const out = resolve(process.argv[2] ?? join(here, 'dist'));
await mkdir(out, { recursive: true });
await build({ input: join(here, 'page.ts'), output: { file: join(out, 'page.js'), format: 'esm' }, logLevel: 'warn' });
await copyFile(join(here, 'index.html'), join(out, 'index.html'));

const weigh = async external => {
  const { output } = await build({ input: join(here, 'engine.ts'), external, write: false, output: { format: 'esm', minify: true }, logLevel: 'warn' });
  return gzipSync(output[0].code, { level: 9 }).length;
};
console.log(`moteur seul : ${await weigh([])} octets gzip ; sans ZzFX, déjà dans le jeu : ${await weigh([/zzfx/])}`);
