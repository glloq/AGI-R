import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import type { Connect } from 'vite';
import { defineConfig } from 'vitest/config';
import { gameCssPlugin } from './tools/game-css.ts';
import { gameChunks, headsetPlugin } from './tools/game-chunks.ts';
import { engineFilesPlugin } from './tools/engine-files.ts';
import { labOnlyPlugin } from './tools/lab-only.ts';
import { kitObjectsPlugin } from './tools/kit-objects.ts';
import { levelFolders, levelPagesPlugin } from './tools/level-pages.ts';

/** Commit of the build, written in benchmark exports (docs/03: versions and commit of every run). */
function commit() {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA.slice(0, 7);
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return 'inconnu';
  }
}

/** Build stamp shown in the corner of the game and the Lab (src/loading/build-stamp.ts, docs/90). */
function stamp() {
  const git = (args: string) => execSync(`git ${args}`, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  let number: number | null = null;
  try { if (git('rev-parse --is-shallow-repository') === 'false') number = Number(git('rev-list --count --first-parent HEAD')); } catch { /* no git */ }
  let branch = process.env.GITHUB_HEAD_REF || process.env.GITHUB_REF_NAME || '';
  if (!branch) try { branch = git('rev-parse --abbrev-ref HEAD'); } catch { /* no git */ }
  const date = new Date().toLocaleString('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'short', timeStyle: 'short' });
  return { number, commit: commit(), branch, date };
}

/**
 * Short addresses of the Lab (/AGI-R/Lab, /AGI-R/Lab/<nom>): GitHub Pages answers them with
 * public/404.html, whose script opens the Lab. The dev server and `vite preview` (the e2e tests) would
 * serve the game instead (single-page fallback): they answer them with the same page.
 */
const labAddresses: Connect.NextHandleFunction = (request, response, next) => {
  const path = (request.url ?? '').split(/[?#]/)[0]!;
  if (!/\/lab(\/[^/]*)?\/?$/i.test(path) || /\/studio\//.test(path)) return next();
  response.setHeader('Content-Type', 'text/html; charset=utf-8');
  response.end(readFileSync('public/404.html'));
};

/**
 * Two products, two builds (ADR 0101 DP1, DP10; lot OPTIM-2, ADR 0191): `npm run build` builds the
 * game (`--mode game`, the root index.html) then the Studio and the Lab (`--mode studio`,
 * studio/index.html) into the same folder. Built together, the chunks the two share carried the
 * Lab's exports of every shared module into the game's download (about 25 kB gz). Any other mode
 * builds both at once, as before.
 */
const PRODUCTS: Readonly<Record<string, Record<string, string>>> = {
  game: { game: 'index.html' },
  studio: { studio: 'studio/index.html' },
};

export default defineConfig(({ command, isPreview, mode }) => ({
  // A branch preview is published under /AGI-R/apercu/<branche>/ with its own storage (docs/90).
  // The game alone is built with relative addresses (docs/184, ADR 0256): the same files work in any folder of any site.
  base: command === 'build' && mode === 'game' ? './' : process.env.AGI_R_BASE || (command === 'build' || isPreview ? '/AGI-R/' : '/'),
  define: {
    __AGI_R_COMMIT__: JSON.stringify(commit()),
    __AGI_R_STAMP__: JSON.stringify(stamp()),
    __AGI_R_STORE_PREFIX__: JSON.stringify(process.env.AGI_R_STORE_PREFIX ?? ''),
  },
  // The G.H.O.S.T. notice to AIs (AI_README.md, greg) at the root of every build and in its game/
  // folder (like the ZIP the Studio exports): files beside the pages, never imported by the game
  // (nothing added to its bundle).
  plugins: [...(mode === 'game' ? [headsetPlugin, labOnlyPlugin(import.meta.dirname), gameCssPlugin(import.meta.dirname), kitObjectsPlugin(import.meta.dirname), engineFilesPlugin(import.meta.dirname), levelPagesPlugin()] : []), {
    name: 'agi-r-lab-addresses',
    configureServer: server => { server.middlewares.use(labAddresses); },
    configurePreviewServer: server => { server.middlewares.use(labAddresses); },
  }, {
    name: 'agi-r-ai-readme',
    apply: 'build',
    generateBundle() {
      const source = readFileSync('AI_README.md', 'utf8');
      for (const fileName of ['AI_README.md', 'game/AI_README.md', ...levelFolders.map(folder => `${folder}game/AI_README.md`)]) this.emitFile({ type: 'asset', fileName, source });
    },
  }],
  // The WebP encoder finds its wasm next to its module (`new URL(…, import.meta.url)`): no pre-bundling.
  optimizeDeps: { exclude: ['@jsquash/webp'] },
  // Module worker: the encoder loads its codec with a dynamic import (ADR 0099).
  worker: { format: 'es' },
  build: {
    // The Studio's pass adds its pages beside the game's.
    emptyOutDir: mode !== 'studio',
    rollupOptions: {
      // Two products, two entries (ADR 0101 DP1, DP10): the game at the root (index.html), the Studio
      // and the Lab under studio/ (studio/index.html).
      input: PRODUCTS[mode] ?? { game: 'index.html', studio: 'studio/index.html' },
      // The game alone: its start in four files (lot OPTIM-3, tools/game-chunks.ts).
      output: mode === 'game' ? { codeSplitting: { groups: gameChunks(import.meta.dirname) } } : {
        // Name the shared renderer chunk so bundle budgets stay readable across builds. The game's
        // reactions get their own name too: left to the bundler, their chunk was named after
        // `core/sandbox-check.ts`, a name that reads as the Lab's (game-entry.spec.ts). The terminals'
        // engine is left to the bundler: a family loaded on demand (lot OP-1, docs/61), never initial
        // (a manual chunk would draw in the content modules it shares with the game).
        manualChunks: (id: string) => /node_modules[\\/]three[\\/]build[\\/]/.test(id) ? 'three'
          : /src[\\/](runtime[\\/]reactions|core[\\/]sandbox-check)\.ts$/.test(id) ? 'reactions' : undefined,
      },
    },
  },
  test: { include: ['tests/*.test.ts'], setupFiles: ['tests/setup-families.ts'] },
}));
