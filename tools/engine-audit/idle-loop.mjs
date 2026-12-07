// Script time of the page while a Lab scene is at rest (docs/engine/10 § 14, « mesure de référence
// manquante ») : no input, no image drawn, the session loop still runs its passes. A CPU profile
// of N seconds, summed: milliseconds of script per second of rest, and where they go.
//
//   npm run build && node tools/engine-audit/idle-loop.mjs [label] [--scenes showcase,demo] [--profiles eco,normal] [--seconds 10] [--dev] [--top 12]
//
// `--dev` profiles the development server instead of the build: slower code, readable names (to
// find where the time goes, not to compare two revisions). At rest nothing is drawn, so software
// rendering hardly matters; the machine does: NON QUALIFIÉ, compare revisions on the same machine.
import { chromium } from '@playwright/test';
import { execSync, spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fixedResolution } from './fixed-resolution.mjs';

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const index = args.indexOf(`--${name}`);
  return index >= 0 ? args[index + 1] : fallback;
};
const label = args[0] && !args[0].startsWith('--') ? args[0] : 'courant';
const scenes = option('scenes', 'showcase,demo').split(',');
const profiles = option('profiles', 'eco,normal').split(',');
const seconds = Number(option('seconds', 10));
const dev = args.includes('--dev');
const top = Number(option('top', 12));
const port = Number(option('port', 4187));
const base = `http://127.0.0.1:${port}/AGI-R/`;

const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', ...(dev ? [] : ['preview']), '--host', '127.0.0.1', '--port', String(port), '--strictPort'], { stdio: 'ignore' });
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
fixedResolution(browser);
const rows = [];
try {
  for (const scene of scenes) {
    for (const profile of profiles) {
      const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      try {
        const page = await context.newPage();
        await page.addInitScript(value => {
          const watch = new MutationObserver(() => {
            const select = document.querySelector('[data-profile]');
            if (!select) return;
            select.value = value;
            watch.disconnect();
          });
          watch.observe(document, { childList: true, subtree: true });
          // Attribute writes on the canvas during the measure: each one is a DOM mutation.
          window.__mutations = 0;
          // Turns of the frame loop: every screen refresh while frames are watched.
          window.__frames = 0;
          const request = window.requestAnimationFrame.bind(window);
          window.requestAnimationFrame = callback => request(time => { window.__frames++; callback(time); });
          window.__watchCanvas = () => new MutationObserver(list => { window.__mutations += list.length; })
            .observe(document.querySelector('canvas[data-robot-model]'), { attributes: true });
        }, profile);
        await page.goto(`${base}?page=studio&scene=${scene}`);
        await page.waitForFunction(() => {
          const canvas = document.querySelector('canvas[data-robot-model]');
          return canvas?.dataset.shaderWarmup === 'done' && canvas.dataset.robotModel !== 'loading';
        }, null, { timeout: 600_000 });
        // The robot settles, the last frames are drawn, the model is in: then nothing moves.
        await page.waitForTimeout(3000);
        const state = () => page.evaluate(() => {
          const data = document.querySelector('canvas[data-robot-model]').dataset;
          return { render: data.renderState, ticks: Number(data.simulationTicks) };
        });
        const before = await state();
        const cdp = await context.newCDPSession(page);
        await cdp.send('Profiler.enable');
        await cdp.send('Profiler.setSamplingInterval', { interval: 100 });
        await page.evaluate(() => { window.__mutations = 0; window.__frames = 0; window.__watchCanvas(); });
        await cdp.send('Profiler.start');
        await page.waitForTimeout(seconds * 1000);
        const { profile: cpu } = await cdp.send('Profiler.stop');
        const after = await state();
        const { mutations, frames } = await page.evaluate(() => ({ mutations: window.__mutations, frames: window.__frames }));
        const nodes = new Map(cpu.nodes.map(node => [node.id, node]));
        const self = new Map();
        let script = 0, native = 0, gc = 0;
        cpu.samples.forEach((id, index) => {
          const frame = nodes.get(id).callFrame;
          const ms = cpu.timeDeltas[index] / 1000;
          if (frame.functionName === '(idle)') return;
          else if (frame.functionName === '(program)') native += ms;
          else if (frame.functionName === '(garbage collector)') gc += ms;
          else {
            script += ms;
            const key = `${frame.functionName || '(anonyme)'} ${frame.url.split('/').pop().split('?')[0]}:${frame.lineNumber + 1}`;
            self.set(key, (self.get(key) ?? 0) + ms);
          }
        });
        const span = (cpu.endTime - cpu.startTime) / 1e6;
        const passes = after.ticks - before.ticks;
        const row = {
          scene, profile, seconds: Number(span.toFixed(2)), renderState: [before.render, after.render], ticks: passes,
          scriptMsPerSecond: Number((script / span).toFixed(3)), gcMsPerSecond: Number((gc / span).toFixed(3)), nativeMsPerSecond: Number((native / span).toFixed(3)),
          canvasMutationsPerSecond: Number((mutations / span).toFixed(1)), frameCallbacksPerSecond: Number((frames / span).toFixed(1)),
          top: [...self].sort((a, b) => b[1] - a[1]).slice(0, top).map(([name, ms]) => ({ name, msPerSecond: Number((ms / span).toFixed(3)) })),
        };
        rows.push(row);
        console.log(`${scene} ${profile.padEnd(6)} · ${row.renderState.join('→')} · script ${row.scriptMsPerSecond} ms/s · ramasse-miettes ${row.gcMsPerSecond} ms/s · natif ${row.nativeMsPerSecond} ms/s · ${row.canvasMutationsPerSecond} écritures d’attribut/s · ${row.frameCallbacksPerSecond} réveils d’image/s`);
        if (dev) for (const item of row.top) console.log(`      ${String(item.msPerSecond).padStart(7)} ms/s  ${item.name}`);
      } finally {
        await context.close();
      }
    }
  }
} finally {
  await browser.close();
  stop();
}
const commit = (() => { try { return execSync('git rev-parse --short HEAD').toString().trim(); } catch { return 'inconnu'; } })();
mkdirSync('docs/engine/data', { recursive: true });
const file = `docs/engine/data/idle-loop${label === 'courant' ? '' : `-${label}`}.json`;
writeFileSync(file, JSON.stringify({ label, date: new Date().toISOString(), commit, build: dev ? 'développement' : 'production', qualification: 'NON QUALIFIÉ (conteneur, sans tête)', rows }, null, 1) + '\n');
console.log(`→ ${file}`);
