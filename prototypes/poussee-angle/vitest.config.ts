import { defineConfig } from 'vitest/config';

/** Banc du prototype de poussée en biais (hors de `npm test`). */
export default defineConfig({
  define: { __AGI_R_COMMIT__: JSON.stringify('bench') },
  test: { include: ['prototypes/poussee-angle/*.test.ts'], pool: 'forks', execArgv: ['--expose-gc', '--max-semi-space-size=256'], testTimeout: 120_000 },
});
