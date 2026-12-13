import { execSync } from 'node:child_process';
import { defineConfig } from 'vitest/config';

/** Commit of the build, written in benchmark exports (docs/03: versions and commit of every run). */
function commit() {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA.slice(0, 7);
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return 'inconnu';
  }
}

export default defineConfig(({ command, isPreview }) => ({
  // A branch preview is published under /AGI-R/apercu/<branche>/ with its own storage (docs/90).
  base: process.env.AGI_R_BASE || (command === 'build' || isPreview ? '/AGI-R/' : '/'),
  define: {
    __AGI_R_COMMIT__: JSON.stringify(commit()),
    __AGI_R_STORE_PREFIX__: JSON.stringify(process.env.AGI_R_STORE_PREFIX ?? ''),
  },
  // The WebP encoder finds its wasm next to its module (`new URL(…, import.meta.url)`): no pre-bundling.
  optimizeDeps: { exclude: ['@jsquash/webp'] },
  // Module worker: the encoder loads its codec with a dynamic import (ADR 0099).
  worker: { format: 'es' },
  build: {
    rollupOptions: {
      // Two products, two entries (ADR 0101 DP1, DP10): the game at the root (index.html), the Studio
      // and the Lab under studio/ (studio/index.html).
      input: { game: 'index.html', studio: 'studio/index.html' },
      output: {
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
