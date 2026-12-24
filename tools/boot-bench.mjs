#!/usr/bin/env node
// Banc de démarrage du jeu (lot NB, Neural Boot V77) : mesure un dist/ construit, servi sous /AGI-R/,
// dans Chromium avec un processeur bridé (CDP), cache froid ou chaud. Marche avec l'ancien écran de
// démarrage (accueil puis « Nouvelle partie ») et avec le Neural Boot (mini-monde, niveau prêt,
// entrée dans le cube en tenant Z). Rien n'est simulé : les temps viennent de la page.
//
//   node tools/boot-bench.mjs [--dist dist] [--runs 5] [--cpu 4] [--warm] [--json]
//
// Mesures (ms depuis la navigation) : première peinture, premier contrôle possible (accueil visible
// pour l'ancien, première image du mini-monde pour le Neural Boot), niveau prêt (première image de la
// salle dessinée), jouable (vue du jeu rendue au joueur), tâches longues (> 50 ms) avant « niveau prêt ».
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { chromium } from 'playwright';

const option = (name, fallback) => {
  const at = process.argv.indexOf(name);
  return at > 0 ? process.argv[at + 1] : fallback;
};
const DIST = option('--dist', 'dist');
const RUNS = Number(option('--runs', '5'));
const CPU = Number(option('--cpu', '4'));
const WARM = process.argv.includes('--warm');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.avif': 'image/avif' };

const server = createServer(async (request, response) => {
  const path = decodeURIComponent(new URL(request.url, 'http://x').pathname).replace(/^\/AGI-R\//, '/');
  let file = normalize(join(DIST, path));
  try {
    if ((await stat(file)).isDirectory()) file = join(file, 'index.html');
    const body = await readFile(file);
    response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'content-length': body.byteLength, 'cache-control': 'max-age=3600' });
    response.end(body);
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const url = `http://127.0.0.1:${server.address().port}/AGI-R/`;

const browser = await chromium.launch({ executablePath: process.env.AGI_R_CHROMIUM || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const results = [];
for (let run = 0; run < RUNS; run++) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const page = await context.newPage();
  const cdp = await context.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: CPU });
  await page.addInitScript(() => {
    const w = window;
    w.__bench = { long: [] };
    new PerformanceObserver(list => { for (const entry of list.getEntries()) w.__bench.long.push([entry.startTime, entry.duration]); }).observe({ type: 'longtask', buffered: true });
  });
  if (WARM) {
    await page.goto(url);
    await page.waitForTimeout(500);
  }
  await page.goto(url);
  const neural = await page.locator('#neural-boot').count() > 0;
  const sample = { run, neural };
  if (neural) {
    await page.waitForFunction(() => Number(document.documentElement.dataset.neuralFirstFrame) > 0, null, { timeout: 120_000 });
    // Le joueur avance vers la lumière dès la première image.
    await page.keyboard.down('KeyW');
    await page.waitForFunction(() => Number(document.documentElement.dataset.neuralReadyAt) > 0, null, { timeout: 120_000 });
    await page.waitForSelector('#neural-boot', { state: 'detached', timeout: 120_000 });
    await page.keyboard.up('KeyW');
    Object.assign(sample, await page.evaluate(() => {
      const host = document.documentElement.dataset;
      return { control: Number(host.neuralFirstFrame), ready: Number(host.neuralReadyAt), playable: Number(host.neuralTransferAt), bootFps: Number(host.neuralFps), bootCpuMs: host.neuralCpuMs, bootTier: Number(host.neuralTier) };
    }));
  } else {
    const home = page.locator('[data-game-home]');
    await home.waitFor({ state: 'visible', timeout: 120_000 });
    sample.control = await page.evaluate(() => performance.now());
    await home.getByRole('button', { name: 'Nouvelle partie' }).click();
    await page.waitForSelector('canvas[data-robot-model]', { timeout: 120_000 });
    sample.ready = await page.evaluate(() => performance.now());
    await page.waitForFunction(() => document.querySelector('#boot')?.hidden, null, { timeout: 120_000 });
    sample.playable = await page.evaluate(() => performance.now());
  }
  Object.assign(sample, await page.evaluate(end => {
    const paint = performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? null;
    // Until the level is ready: the time the player spends flying to the cube is not loading.
    const long = window.__bench.long.filter(([start]) => start < end);
    return { firstPaint: paint, longTasks: long.length, longMs: Math.round(long.reduce((sum, [, d]) => sum + d, 0)), longestMs: Math.round(Math.max(0, ...long.map(([, d]) => d))), heapMb: Math.round((performance.memory?.usedJSHeapSize ?? 0) / 1e5) / 10 };
  }, sample.ready));
  results.push(sample);
  await context.close();
}
await browser.close();
server.close();

const median = key => {
  const values = results.map(result => result[key]).filter(value => typeof value === 'number').sort((a, b) => a - b);
  return values.length ? Math.round(values[Math.floor(values.length / 2)]) : null;
};
const summary = Object.fromEntries(['firstPaint', 'control', 'ready', 'playable', 'longTasks', 'longMs', 'longestMs', 'heapMb', 'bootFps', 'bootTier'].map(key => [key, median(key)]));
if (process.argv.includes('--json')) console.log(JSON.stringify({ dist: DIST, cpu: CPU, warm: WARM, runs: results, median: summary }, null, 2));
else {
  console.log(`${DIST} · processeur ÷${CPU} · cache ${WARM ? 'chaud' : 'froid'} · ${RUNS} passes (médianes, ms depuis la navigation)`);
  console.log(`  première peinture ${summary.firstPaint} · premier contrôle ${summary.control} · niveau prêt ${summary.ready} · jouable ${summary.playable}`);
  if (summary.bootFps !== null) console.log(`  Neural Boot pendant le chargement : ${summary.bootFps} i/s, palier ${summary.bootTier}`);
  console.log(`  tâches longues ${summary.longTasks} (${summary.longMs} ms, la plus longue ${summary.longestMs} ms) · tas JS ${summary.heapMb} Mo`);
}
