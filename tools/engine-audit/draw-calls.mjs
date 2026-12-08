// Draw calls of a scene in play (docs/engine/06 § 2.3, docs/03 : 50 / 100 / 200 main draw calls by
// profile). The robot turns on the spot so that every pass draws; each WebGL draw call of the
// page is counted, per image drawn: least, most and mean over a full turn (the camera follows the
// robot, so the count changes with what is in view; an image that redraws shadow maps counts them).
//
//   npm run build && node tools/engine-audit/draw-calls.mjs [label] [--scenes showcase,logique] [--profiles eco,normal] [--seconds 6] [--passes 2] [--dist dist] [--lamp]
//
// `--lamp` lights the robot's head lamp first (F): in a dark room its shadow map is redrawn at
// every image while the robot turns, the heaviest case of the shadow passes.
//
// `--dist` serves another build (a copy of `dist/` made before a change): two labels, alternated
// by the caller, compare two revisions on one machine. Draw calls and triangles are exact; images
// per second come from software rendering (SwiftShader) and never qualify hardware (« NON QUALIFIÉ »).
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
const scenes = option('scenes', 'showcase,logique,optique,portes,kit,hauteurs').split(',');
const profiles = option('profiles', 'eco,normal').split(',');
const seconds = Number(option('seconds', 6));
const passes = Number(option('passes', 2));
const dist = option('dist', 'dist');
const lamp = args.includes('--lamp');
const port = Number(option('port', 4193));
const base = `http://127.0.0.1:${port}/AGI-R/`;

const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--outDir', dist, '--host', '127.0.0.1', '--port', String(port), '--strictPort'], { stdio: 'ignore' });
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
          const stats = { drawn: 0, draws: 0, least: Infinity, most: 0, scriptMs: 0 };
          Object.defineProperty(window, '__drawBench', { value: stats });
          let inFrame = 0;
          const gl = WebGL2RenderingContext.prototype;
          for (const name of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
            const draw = gl[name];
            gl[name] = function (...rest) {
              inFrame++;
              return draw.apply(this, rest);
            };
          }
          const request = window.requestAnimationFrame.bind(window);
          window.requestAnimationFrame = callback => request(time => {
            inFrame = 0;
            const start = performance.now();
            callback(time);
            if (!inFrame) return;
            stats.drawn++;
            stats.draws += inFrame;
            stats.least = Math.min(stats.least, inFrame);
            stats.most = Math.max(stats.most, inFrame);
            stats.scriptMs += performance.now() - start;
          });
        }, profile);
        await page.goto(`${base}?page=studio&scene=${scene}`);
        await page.waitForFunction(() => {
          const canvas = document.querySelector('canvas[data-robot-model]');
          return canvas?.dataset.shaderWarmup === 'done' && canvas.dataset.robotModel !== 'loading';
        }, null, { timeout: 600_000 });
        await page.locator('canvas[data-robot-model]').focus();
        if (lamp) await page.keyboard.press('f');
        await page.waitForTimeout(1500);
        for (let pass = 1; pass <= passes; pass++) {
          await page.evaluate(() => { window.__drawBench.least = Infinity; window.__drawBench.most = 0; });
          const before = await page.evaluate(() => ({ ...window.__drawBench, at: performance.now() }));
          await page.keyboard.down('d');
          await page.waitForTimeout(seconds * 1000);
          await page.keyboard.up('d');
          const after = await page.evaluate(() => ({ ...window.__drawBench, at: performance.now() }));
          const data = await page.evaluate(() => ({ ...document.querySelector('canvas[data-robot-model]').dataset }));
          const drawn = after.drawn - before.drawn;
          const row = {
            scene, profile, pass, ...(lamp ? { lamp: true, shadowLights: data.shadowLights } : {}),
            leastCalls: after.least, mostCalls: after.most,
            callsPerImage: Number(((after.draws - before.draws) / Math.max(1, drawn)).toFixed(1)),
            reportedCalls: Number(data.drawCalls), triangles: Number(data.triangles),
            imagesPerSecond: Number((drawn / ((after.at - before.at) / 1000)).toFixed(2)),
            scriptMsPerImage: Number(((after.scriptMs - before.scriptMs) / Math.max(1, drawn)).toFixed(3)),
          };
          rows.push(row);
          console.log(`${scene.padEnd(10)} ${profile.padEnd(6)} passe ${pass} · appels par image : ${row.leastCalls} à ${row.mostCalls}, moyenne ${row.callsPerImage} · ${row.triangles} triangles · ${row.imagesPerSecond} images/s · script ${row.scriptMsPerImage} ms/image`);
          await page.waitForTimeout(600);
        }
      } finally {
        await context.close();
      }
    }
  }
} finally {
  await browser.close();
  stop();
}

const commit = execSync('git rev-parse --short HEAD').toString().trim();
mkdirSync('docs/engine/data', { recursive: true });
const file = `docs/engine/data/draw-calls-${label}.json`;
writeFileSync(file, `${JSON.stringify({ label, commit, dist, date: new Date().toISOString(), viewport: '1280×720', renderer: 'Chromium sans tête, SwiftShader (NON QUALIFIÉ pour les images par seconde)', seconds, rows }, null, 2)}\n`);
console.log(`→ ${file}`);
