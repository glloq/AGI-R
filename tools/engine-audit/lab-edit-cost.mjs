// Cost of the Lab's everyday gestures (docs/couts/lab.md): selecting an object from the scene tree
// and moving it one grid step with an arrow key, for ten objects of a level in the editor. For each
// gesture: script time per action (CPU profile) and wall time to the next painted frame, with the
// functions that cost most.
//
//   npm run build && node tools/engine-audit/lab-edit-cost.mjs [--url "?page=studio&scene=complexe&edit=1&atelier=sons"] [--top 8]
//
// Headless Chromium renders in software: NON QUALIFIÉ, compare two revisions on the same machine.
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const index = args.indexOf(`--${name}`);
  return index >= 0 ? args[index + 1] : fallback;
};
const query = option('url', '?page=studio&scene=complexe&edit=1');
const top = Number(option('top', 8));
const port = Number(option('port', 4195));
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

const browser = await chromium.launch({ executablePath: process.env.AGI_R_CHROMIUM || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
try {
  const page = await (await browser.newContext({ viewport: { width: 1366, height: 768 } })).newPage();
  await page.goto(`${base}${query}`, { timeout: 180_000 });
  await page.waitForSelector('canvas[data-robot-model]', { timeout: 180_000 });
  // The warm-up, the thumbnails and the first refreshes are over.
  await page.waitForTimeout(15_000);
  const ids = await page.locator('[data-tree-item]').evaluateAll(rows => rows.map(row => row.dataset.treeItem).filter(id => id && id !== 'robot'));
  const picked = ids.filter((_, index) => index % Math.max(1, Math.ceil(ids.length / 12)) === 1).slice(0, 10);
  console.log(`${query} : ${ids.length} lignes dans l’arbre, ${picked.length} objets mesurés`);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval', { interval: 100 });
  const measure = async (label, act) => {
    await cdp.send('Profiler.start');
    const walls = [];
    for (const id of picked) {
      const started = Date.now();
      await act(id);
      await page.evaluate(() => new Promise(done => requestAnimationFrame(() => setTimeout(done, 0))));
      walls.push(Date.now() - started);
    }
    const { profile } = await cdp.send('Profiler.stop');
    const nodes = new Map(profile.nodes.map(node => [node.id, node]));
    const self = new Map();
    let script = 0;
    profile.samples.forEach((id, index) => {
      const frame = nodes.get(id).callFrame;
      const ms = profile.timeDeltas[index] / 1000;
      if (['(idle)', '(program)', '(garbage collector)'].includes(frame.functionName)) return;
      script += ms;
      const key = `${frame.functionName || '(anonyme)'} ${frame.url.split('/').pop()}:${frame.lineNumber + 1}`;
      self.set(key, (self.get(key) ?? 0) + ms);
    });
    walls.sort((a, b) => a - b);
    console.log(`${label} : script ${(script / picked.length).toFixed(1)} ms par geste, ${walls[walls.length >> 1]} ms jusqu’à l’image suivante (médiane)`);
    for (const [name, ms] of [...self].sort((a, b) => b[1] - a[1]).slice(0, top)) console.log(`   ${(ms / picked.length).toFixed(2).padStart(6)} ms  ${name}`);
  };
  const select = id => page.locator(`[data-tree-item="${id}"] > .scene-tree-row`).first().evaluate(row => row.click());
  await measure('sélection', select);
  await measure('déplacement (flèche)', async id => {
    await select(id);
    await page.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.blur() : undefined));
    await page.keyboard.press('ArrowRight');
  });
} finally {
  await browser.close();
  stop();
}
