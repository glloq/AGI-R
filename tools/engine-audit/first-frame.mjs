// How long before a level can be played, and what the frames that follow cost (docs/157 § 4): the
// time to the first playable frame, to the end of the background warm-up, the longest gap between
// two frames meanwhile, and the gap when R-01's lamp is lit after it.
//
//   npm run build && node tools/engine-audit/first-frame.mjs [label] [--dist dist] [--scene complexe] [--profile normal]
//
// Two builds are compared by calling it in turn on each. Headless Chromium renders in software:
// the figures compare two revisions on one machine and never qualify hardware (« NON QUALIFIÉ »).
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { fixedResolution } from './fixed-resolution.mjs';

const args = process.argv.slice(2);
const option = (name, fallback) => { const index = args.indexOf(`--${name}`); return index >= 0 ? args[index + 1] : fallback; };
const label = args[0] && !args[0].startsWith('--') ? args[0] : 'courant';
const port = Number(option('port', 4195));
const base = `http://127.0.0.1:${port}/AGI-R/`;
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--outDir', option('dist', 'dist'), '--host', '127.0.0.1', '--port', String(port), '--strictPort', '--bypass-lock'], { stdio: 'ignore' });
process.on('exit', () => server.kill());
for (let attempt = 0; ; attempt++) {
  try { if ((await fetch(base)).ok) break; } catch { /* not listening yet */ }
  if (attempt > 100) throw new Error('Le serveur ne répond pas (npm run build d’abord).');
  await new Promise(resolve => setTimeout(resolve, 100));
}
const browser = await chromium.launch({ executablePath: process.env.AGI_R_CHROMIUM || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
fixedResolution(browser);
try {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  await page.addInitScript(profile => {
    const marks = { playable: 0, warm: 0, longest: 0, programs: 0 };
    Object.defineProperty(window, '__first', { value: marks });
    const link = WebGL2RenderingContext.prototype.linkProgram;
    WebGL2RenderingContext.prototype.linkProgram = function (program) { marks.programs++; if (!marks.playable) marks.programsFirst = marks.programs; return link.call(this, program); };
    let before = 0;
    const look = time => {
      const select = document.querySelector('[data-profile]');
      if (select && !marks.set) { select.value = profile; marks.set = true; }
      const data = document.querySelector('canvas[data-robot-model]')?.dataset;
      if (marks.playable && !marks.warm) marks.longest = Math.max(marks.longest, time - before);
      if (data && !marks.playable) marks.playable = performance.now();
      if (data?.shaderWarmup === 'done' && !marks.warm) marks.warm = performance.now();
      marks.gap = Math.max(marks.gap ?? 0, time - before);
      before = time;
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  }, option('profile', 'normal'));
  await page.goto(`${base}?page=studio&scene=${option('scene', 'complexe')}`);
  await page.waitForFunction(() => window.__first.warm, null, { timeout: 120_000 });
  await page.waitForTimeout(1500);
  await page.locator('canvas[data-robot-model]').focus();
  await page.evaluate(() => { window.__first.gap = 0; });
  await page.keyboard.press('f');
  await page.waitForTimeout(1500);
  const marks = await page.evaluate(() => ({ ...window.__first }));
  const s = ms => (ms / 1000).toFixed(1);
  console.log(`${label.padEnd(10)} jouable ${s(marks.playable)} s · préparation finie ${s(marks.warm)} s · plus long trou entre deux images ${Math.round(marks.longest)} ms · lampe allumée ${Math.round(marks.gap)} ms · programmes ${marks.programsFirst} puis ${marks.programs}`);
} finally {
  await browser.close();
  server.kill();
}
