import { defineConfig } from 'vitest/config';

/** Measurement runs (`npm run bench:sim`), kept out of `npm test`: one process, a quiet heap. */
export default defineConfig({
  define: { __AGI_R_COMMIT__: JSON.stringify('bench') },
  test: {
    include: ['tools/engine-audit/*.test.ts'],
    pool: 'forks',
    fileParallelism: false,
    // A large young generation: a short run finishes before its first collection, so the heap
    // growth read around it is what the run allocated.
    execArgv: ['--expose-gc', '--max-semi-space-size=256'],
  },
});
