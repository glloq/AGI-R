// Render cost of a fixed photo projection (docs/engine/20): the Lab scene « Projecteur à
// disquette », the robot turning on the spot next to the projector so that every pass draws,
// with the floppy out (no projection) then in (one projection), twice each, alternated. Images
// drawn per second, script time per image drawn, draw calls of the page.
//
//   npm run build && node tools/engine-audit/fixed-projector.mjs [label] [--profiles eco,normal,fluid] [--seconds 8]
//
// Headless Chromium rasterises on the CPU (SwiftShader): the figures compare two states on one
// machine, they never qualify hardware (docs/03 : « NON QUALIFIÉ »).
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
const profiles = option('profiles', 'eco,normal,fluid').split(',');
const seconds = Number(option('seconds', 8));
const port = Number(option('port', 4191));
const base = `http://127.0.0.1:${port}/AGI-R/`;

const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], { stdio: 'ignore' });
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
        // Images drawn: turns of the frame loop during which the page issued a draw call.
        const stats = { drawn: 0, scriptMs: 0, draws: 0 };
        Object.defineProperty(window, '__projectorBench', { value: stats });
        let drew = false;
        const gl = WebGL2RenderingContext.prototype;
        for (const name of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
          const draw = gl[name];
          gl[name] = function (...rest) {
            drew = true;
            stats.draws++;
            return draw.apply(this, rest);
          };
        }
        const request = window.requestAnimationFrame.bind(window);
        window.requestAnimationFrame = callback => request(time => {
          drew = false;
          const start = performance.now();
          callback(time);
          if (drew) {
            stats.drawn++;
            stats.scriptMs += performance.now() - start;
          }
        });
      }, profile);
      await page.goto(`${base}?page=studio&scene=photo-projector`);
      await page.waitForFunction(() => {
        const canvas = document.querySelector('canvas[data-robot-model]');
        return canvas?.dataset.shaderWarmup === 'done' && canvas.dataset.robotModel !== 'loading';
      }, null, { timeout: 600_000 });
      await page.locator('canvas[data-robot-model]').focus();
      const data = () => page.evaluate(() => ({ ...document.querySelector('canvas[data-robot-model]').dataset, status: document.querySelector('[data-status]')?.textContent ?? '' }));
      const position = async () => (await data()).robotPosition.split(',').map(Number);
      // The station is only translated in its room: its own coordinates from where the robot starts.
      const [startX, , startZ] = await position();
      const at = (x, z) => [x + startX, z + startZ - 1.2];
      const turnTo = async (x, z) => {
        const deadline = Date.now() + 30_000;
        let key;
        while (Date.now() < deadline) {
          const state = await data();
          const [px, , pz] = state.robotPosition.split(',').map(Number);
          const wanted = Math.atan2(-(x - px), -(z - pz));
          const off = Number(state.robotHeading) - wanted;
          const error = Math.atan2(Math.sin(off), Math.cos(off));
          const next = Math.abs(error) < 0.12 ? undefined : error > 0 ? 'd' : 'KeyA';
          if (next !== key) {
            if (key) await page.keyboard.up(key);
            if (next) await page.keyboard.down(next);
            key = next;
          }
          if (!key) return;
          await page.waitForTimeout(20);
        }
        if (key) await page.keyboard.up(key);
        throw new Error('Le robot ne s’est pas tourné vers sa cible.');
      };
      const approach = async (x, z, text) => {
        await turnTo(x, z);
        await page.keyboard.down('w');
        try {
          const deadline = Date.now() + 30_000;
          while (!(await data()).status.includes(text)) {
            if (Date.now() > deadline) throw new Error(`« ${text} » jamais proposé.`);
            await page.waitForTimeout(20);
          }
        } finally {
          await page.keyboard.up('w');
        }
        await page.waitForTimeout(600);
      };
      await approach(...at(0.6, 0.9), 'Disquette ARCHIVE');
      await page.keyboard.press('e');
      await approach(...at(0, -0.2), 'insérer la disquette');
      const measure = async state => {
        await page.waitForTimeout(800);
        const before = await page.evaluate(() => ({ ...window.__projectorBench, at: performance.now() }));
        await page.keyboard.down('d');
        await page.waitForTimeout(seconds * 1000);
        await page.keyboard.up('d');
        const after = await page.evaluate(() => ({ ...window.__projectorBench, at: performance.now() }));
        const span = (after.at - before.at) / 1000;
        const drawn = after.drawn - before.drawn;
        const shown = await data();
        const row = {
          profile, state, projection: shown.projection, projections: shown.projections ?? '',
          imagesPerSecond: Number((drawn / span).toFixed(2)),
          scriptMsPerImage: Number(((after.scriptMs - before.scriptMs) / Math.max(1, drawn)).toFixed(3)),
          drawCallsPerImage: Number(((after.draws - before.draws) / Math.max(1, drawn)).toFixed(1)),
        };
        rows.push(row);
        console.log(`${profile.padEnd(6)} ${state.padEnd(16)} · ${row.projection.padEnd(7)} · ${row.imagesPerSecond} images/s · script ${row.scriptMsPerImage} ms/image · ${row.drawCallsPerImage} appels de dessin/image`);
        await page.waitForTimeout(800);
      };
      const toggle = async wanted => {
        await page.keyboard.press('e');
        await page.waitForFunction(value => document.querySelector('canvas[data-robot-model]')?.dataset.projection === value, wanted, { timeout: 30_000 });
      };
      await measure('disquette dehors');
      await toggle('visible');
      await measure('disquette dedans');
      await toggle('off');
      await measure('disquette dehors');
      await toggle('visible');
      await measure('disquette dedans');
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
  stop();
}

const commit = execSync('git rev-parse --short HEAD').toString().trim();
mkdirSync('docs/engine/data', { recursive: true });
const file = `docs/engine/data/fixed-projector-${label}.json`;
writeFileSync(file, `${JSON.stringify({ label, commit, date: new Date().toISOString(), viewport: '1280×720', renderer: 'Chromium sans tête, SwiftShader (NON QUALIFIÉ)', seconds, rows }, null, 2)}\n`);
console.log(`→ ${file}`);
