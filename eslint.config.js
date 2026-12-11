import tseslint from 'typescript-eslint';

export default [
  { ignores: ['dist/**', 'dist-parts/**', 'playwright-report/**', 'test-results/**'] },
  ...tseslint.configs.recommended,
  {
    files: ['src/core/**/*.ts'],
    rules: {
      'no-restricted-imports': ['error', { patterns: ['three', 'three/*', '../*'] }],
    },
  },
];
