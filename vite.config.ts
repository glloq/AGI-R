import { defineConfig } from 'vitest/config';

export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? '/AGI-R/' : '/',
  build: {
    rollupOptions: {
      output: {
        // Name the shared renderer chunk so bundle budgets stay readable across builds.
        manualChunks: (id: string) => /node_modules[\\/]three[\\/]build[\\/]/.test(id) ? 'three' : undefined,
      },
    },
  },
  test: { include: ['tests/*.test.ts'] },
}));
