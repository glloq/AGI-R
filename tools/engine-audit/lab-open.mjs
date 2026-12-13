// Opening of the Lab (docs/couts/lab.md): what the Studio downloads, compiles and blocks before
// a level can be edited, for the light Complexe map in the editor.
//
//   npm run build && node tools/engine-audit/lab-open.mjs [label] [--url "?page=studio&scene=complexe&edit=1"] [--runs 2]
//
// For each run: JavaScript and CSS files and bytes (as sent, compressed by the server when it
// does), shader programs linked until the warm-up ends, long tasks (> 50 ms) and their total,
// JS heap. Headless Chromium renders in software: times are NON QUALIFIÉ, counts are not.
// The first run starts from an empty cache (first visit), the next ones reuse the same browser
// context (second visit: IndexedDB thumbnails, HTTP cache).
import { chromium } from '@playwright/test';
import { execSync, spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const index = args.indexOf(`--${name}`);
  return index >= 0 ? args[index + 1] : fallback;
};
const label = args[0] && !args[0].startsWith('--') ? args[0] : 'courant';
const query = option('url', '?page=studio&scene=complexe&edit=1');
const runs = Number(option('runs', 2));
const port = Number(option('port', 4196));
const base = `http://127.0.0.1:${port}/AGI-R/`;

const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort', '--bypass-lock'], { stdio: 'ignore' });
const stop = () => { try { server.kill(); } catch { /* already gone */ } };
process.on('exit', stop);
for (let attempt = 0; ; attempt++) {
  try {
    if ((await fetch(base)).ok) break;
  } catch { /* not listening yet */ }
  if (attempt > 200) throw new Error('Le serveur ne répond pas (npm run build d’abord).');
  await new Promise(resolve => setTimeout(resolve, 100));
}

const executablePath = process.env.AGI_R_CHROMIUM || undefined;
const browser = await chromium.launch({ executablePath, args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--enable-precise-memory-info'] });
const rows = [];
try {
  const context = await browser.newContext({ viewport: { width: 1366, height: 768 } });
  await context.addInitScript(() => {
    const programs = [];
    const longTasks = [];
    Object.defineProperty(window, '__labOpen', { value: { programs, longTasks } });
    const gl = WebGL2RenderingContext.prototype;
    const link = gl.linkProgram;
    gl.linkProgram = function (...rest) {
      programs.push(Math.round(performance.now()));
      return link.apply(this, rest);
    };
    try {
      new PerformanceObserver(list => {
        for (const entry of list.getEntries()) longTasks.push([Math.round(entry.startTime), Math.round(entry.duration)]);
      }).observe({ type: 'longtask', buffered: true });
    } catch { /* no long task timing */ }
  });
  for (let run = 0; run < runs; run++) {
    const page = await context.newPage();
    const files = [];
    page.on('response', async response => {
      const url = response.url();
      if (!/\.(js|css)(\?|$)/.test(url)) return;
      try {
        const sizes = await response.request().sizes();
        files.push({ name: url.replace(/^.*\/assets\//, '').replace(/-[\w-]{8}\.(js|css)$/, '.$1'), type: url.endsWith('.css') ? 'css' : 'js', bytes: sizes.responseBodySize, cached: response.fromServiceWorker() || sizes.responseBodySize === 0 });
      } catch { /* closed */ }
    });
    await page.goto(`${base}${query}`);
    await page.waitForSelector('canvas[data-robot-model]', { timeout: 180_000 });
    const editable = await page.evaluate(() => Math.round(performance.now()));
    // Settled: warm-up done, or no program linked and no long task for 6 s (the editor may keep
    // its warm-up running while nothing new is drawn).
    await page.waitForFunction(() => {
      if (document.querySelector('canvas[data-robot-model]')?.dataset.shaderWarmup === 'done') return true;
      const last = Math.max(window.__labOpen.programs.at(-1) ?? 0, ...window.__labOpen.longTasks.map(([start, ms]) => start + ms));
      return performance.now() - last > 6000;
    }, null, { timeout: 600_000, polling: 500 });
    const data = await page.evaluate(() => ({
      now: Math.round(performance.now()),
      programs: window.__labOpen.programs.length,
      lastProgram: window.__labOpen.programs.at(-1) ?? null,
      longTasks: window.__labOpen.longTasks.length,
      longTotal: window.__labOpen.longTasks.reduce((sum, [, ms]) => sum + ms, 0),
      longest: Math.max(0, ...window.__labOpen.longTasks.map(([, ms]) => ms)),
      heapMb: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null,
      domNodes: document.getElementsByTagName('*').length,
    }));
    const js = files.filter(file => file.type === 'js');
    const css = files.filter(file => file.type === 'css');
    const kb = list => Number((list.reduce((sum, file) => sum + file.bytes, 0) / 1024).toFixed(1));
    const row = { run: run + 1, editableAfterMs: editable, ...data, jsFiles: js.length, jsKb: kb(js), cssFiles: css.length, cssKb: kb(css), files: js.map(file => file.name), heaviest: [...js].sort((a, b) => b.bytes - a.bytes).slice(0, 12).map(file => `${file.name} ${(file.bytes / 1024).toFixed(1)}`) };
    rows.push(row);
    console.log(`visite ${row.run} : ${row.jsFiles} JS (${row.jsKb} ko), ${row.cssFiles} CSS (${row.cssKb} ko), ${row.programs} programmes (dernier à ${row.lastProgram} ms), ${row.longTasks} tâches longues = ${row.longTotal} ms (plus longue ${row.longest}), tas ${row.heapMb} Mo, ${row.domNodes} nœuds DOM`);
    for (const line of row.heaviest) console.log(`   ${line} ko`);
    await page.close();
  }
  await context.close();
} finally {
  await browser.close();
  stop();
}
const commit = (() => { try { return execSync('git rev-parse --short HEAD').toString().trim(); } catch { return 'inconnu'; } })();
mkdirSync('docs/engine/data', { recursive: true });
const file = `docs/engine/data/lab-open${label === 'courant' ? '' : `-${label}`}.json`;
writeFileSync(file, JSON.stringify({ label, query, date: new Date().toISOString(), commit, qualification: 'NON QUALIFIÉ pour les temps (rendu logiciel, sans tête)', rows }, null, 1) + '\n');
console.log(`→ ${file}`);
