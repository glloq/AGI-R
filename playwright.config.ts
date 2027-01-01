import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  workers: 1,
  // Tests are independent: CI shards split them one by one (balanced), not file by file.
  fullyParallel: true,
  // GitHub runners render WebGL in software, several times slower than a workstation: the tests
  // that drive R-01 in real time occasionally miss their window there. Two retries in CI only;
  // the report still lists such tests as « flaky ». Locally a test must pass on its first run.
  retries: process.env.CI ? 2 : 0,
  // In CI, a JSON report next to the dots: its durations rebalance the runners (tools/e2e-durations.mjs).
  // GitHub annotations identify the failing test even when the artifact store is unavailable.
  reporter: process.env.CI ? (process.env.GITHUB_ACTIONS ? [['dot'], ['json'], ['github']] : [['dot'], ['json']]) : 'list',
  // Same reason: real-time scenarios take several times longer there than on a workstation. And the
  // runners are not alike: on one CI run, the same tests took from 0.65 to 1.33 times their usual
  // time depending on the machine (docs/68). At 60 s, the scenarios of about 55 s (maintenance
  // console, speaker, duct arrow) failed on the slow machines; 120 s leaves them room. Locally a
  // test still has 30 s.
  timeout: process.env.CI ? 120_000 : 30_000,
  // A scene reload (chunk, session, first frame) takes several seconds there: assertions wait 10 s.
  expect: { timeout: process.env.CI ? 10_000 : 5_000 },
  use: {
    baseURL: 'http://127.0.0.1:4173/AGI-R/',
    // A screenshot of each failed test (uploaded by the CI with the page snapshot).
    screenshot: 'only-on-failure',
    // The adaptive resolution is on by default (ADR 0130) and software rendering is slow: left
    // on, the size of every image would depend on the runner. The suite draws at the resolution
    // of the profile (docs/03: never in the normal test); tests/e2e/adaptive-default.spec.ts and
    // the first-launch test of profile.spec.ts start from an empty storage instead.
    // R-01's boot in the Lab (q. 613) is on for an author, off for the suite (tests/e2e/maps.spec.ts
    // checks it with the Lab's own setting).
    // The left panel opens on « Outils » at the first launch (lot OU-1): the suite starts on the
    // catalogue, as before; tests/e2e/outils-onglet.spec.ts checks the first launch.
    // The keys are written for an AZERTY keyboard, whatever the browser's language;
    // tests/e2e/clavier.spec.ts starts without it.
    // « Animer » opens with the 3D view in the inspector; the suite, which drags objects in the view, starts
    // with it in the centre (the author's other layout) and the detailed timeline open; tests/e2e/animer-vue-inspecteur.spec.ts
    // and tests/e2e/animer-etapes.spec.ts check the first launch, by steps.
    storageState: { cookies: [], origins: [{ origin: 'http://127.0.0.1:4173', localStorage: [{ name: 'agi-r-adaptive-resolution', value: 'off' }, { name: 'agi-r-studio-left-tab', value: 'catalog' }, { name: 'agi-r-lab-robot-boot', value: 'off' }, { name: 'agi-r-keyboard', value: 'azerty' }, { name: 'agi-r.animation-editor.v2', value: '{"place":"centre","view":"subject","detail":true}' }] }] },
    launchOptions: {
      executablePath: process.env.AGI_R_CHROMIUM || undefined,
      args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
    },
  },
  webServer: {
    command: 'npm run build && exec node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 4173 --strictPort --bypass-lock',
    url: 'http://127.0.0.1:4173/AGI-R/',
    // The build checks the types first: about a minute on a slow runner, past Playwright's default of 60 s.
    timeout: 180_000,
  },
});
