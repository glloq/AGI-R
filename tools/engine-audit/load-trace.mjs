// What the longest main-thread tasks of a Lab scene load are made of, per graphics profile
// (docs/engine/11-benchmarks.md § 8): a browser trace, read task by task.
//
//   npm run build && node tools/engine-audit/load-trace.mjs [--scene showcase] [--profiles normal,fluid] [--tasks 3]
//
// A long task with no JavaScript in it is the page waiting for the graphics process: a timer
// around WebGL calls in the page does not see it (the calls only queue commands). Headless
// Chromium renders in software: durations are NON QUALIFIÉ, the structure of a task is not.
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { fixedResolution } from './fixed-resolution.mjs';

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const index = args.indexOf(`--${name}`);
  return index >= 0 ? args[index + 1] : fallback;
};
const scene = option('scene', 'showcase');
const profiles = option('profiles', 'normal,fluid').split(',');
const shown = Number(option('tasks', 3));
const port = Number(option('port', 4185));
const base = `http://127.0.0.1:${port}/AGI-R/`;

const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], { stdio: 'ignore' });
const stop = () => { try { server.kill(); } catch { /* already gone */ } };
process.on('exit', stop);
for (let attempt = 0; ; attempt++) {
  try {
    if ((await fetch(base)).ok) break;
  } catch { /* not listening yet */ }
  if (attempt > 100) throw new Error('Le serveur de prévisualisation ne répond pas (npm run build d’abord).');
  await new Promise(resolve => setTimeout(resolve, 100));
}

const browser = await chromium.launch({ executablePath: process.env.AGI_R_CHROMIUM || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
fixedResolution(browser);
try {
  for (const profile of profiles) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    try {
      const page = await context.newPage();
      await page.addInitScript(value => {
        // The profile is chosen as soon as its menu exists: the session starts in it.
        const watch = new MutationObserver(() => {
          const select = document.querySelector('[data-profile]');
          if (!select) return;
          select.value = value;
          watch.disconnect();
        });
        watch.observe(document, { childList: true, subtree: true });
      }, profile);
      const cdp = await context.newCDPSession(page);
      const events = [];
      cdp.on('Tracing.dataCollected', chunk => events.push(...chunk.value));
      await cdp.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['devtools.timeline', 'toplevel', 'gpu', 'blink', 'cc', 'v8'] } });
      await page.goto(`${base}?page=studio&scene=${scene}`);
      // One second of simulation: the first frames are behind.
      await page.waitForFunction(() => Number(document.querySelector('canvas[data-robot-model]')?.dataset.simulationTicks) >= 30, null, { timeout: 600_000 });
      const complete = new Promise(resolve => cdp.once('Tracing.tracingComplete', resolve));
      await cdp.send('Tracing.end');
      await complete;

      const thread = event => `${event.pid}:${event.tid}`;
      const names = new Map(events.filter(event => event.ph === 'M' && event.name === 'thread_name').map(event => [thread(event), event.args.name]));
      const isTask = event => event.ph === 'X' && (event.name === 'RunTask' || event.name === 'ThreadControllerImpl::RunTask');
      const long = events.filter(event => isTask(event) && event.dur > 50_000);
      const total = name => Math.round(long.filter(event => names.get(thread(event)) === name).reduce((sum, event) => sum + event.dur, 0) / 1000);
      console.log(`\n${scene} · ${profile} — tâches de plus de 50 ms : page ${total('CrRendererMain')} ms, processus graphique ${total('CrGpuMain')} ms`);
      const origin = Math.min(...events.filter(event => event.ts).map(event => event.ts));
      const main = long.filter(event => names.get(thread(event)) === 'CrRendererMain').sort((a, b) => b.dur - a.dur).slice(0, shown);
      for (const task of main) {
        console.log(`  tâche de ${Math.round(task.dur / 1000)} ms à ${Math.round((task.ts - origin) / 1000)} ms :`);
        const inside = events
          .filter(event => event.ph === 'X' && event !== task && thread(event) === thread(task) && event.ts >= task.ts && event.ts + event.dur <= task.ts + task.dur && event.dur > 20_000)
          .sort((a, b) => b.dur - a.dur).slice(0, 8);
        for (const event of inside) console.log(`    ${String(Math.round(event.dur / 1000)).padStart(5)} ms  ${event.name}`);
      }
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
  stop();
}
