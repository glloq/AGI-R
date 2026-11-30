import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  workers: 1,
  // GitHub runners render WebGL in software, several times slower than a workstation: the tests
  // that drive R-01 in real time occasionally miss their window there. Two retries in CI only;
  // the report still lists such tests as « flaky ». Locally a test must pass on its first run.
  retries: process.env.CI ? 2 : 0,
  use: {
    baseURL: 'http://127.0.0.1:4173/AGI-R/',
    launchOptions: {
      executablePath: process.env.AGI_R_CHROMIUM || undefined,
      args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    },
  },
  webServer: {
    command: 'npm run build && exec node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 4173 --strictPort --bypass-lock',
    url: 'http://127.0.0.1:4173/AGI-R/',
  },
});
