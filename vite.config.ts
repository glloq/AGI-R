import { defineConfig } from 'vitest/config';

export default defineConfig(({ command, isPreview }) => ({
  base: command === 'build' || isPreview ? '/AGI-R/' : '/',
  test: { include: ['tests/*.test.ts'] },
}));
