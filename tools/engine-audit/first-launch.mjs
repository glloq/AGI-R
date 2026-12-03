// First launch of the Player (docs/engine/21) : which graphics profile a visitor without any
// stored choice gets, how long the measured choice takes, and the images per second before and
// after. The robot turns on the spot so that every pass draws. Three visits per view size:
//
//   normal    a stored « Normal » choice: what every first visit drew before this lot;
//   logiciel  no stored choice, software rendering announced: « Économique » at once;
//   mesuré    no stored choice, the name of a real integrated card announced instead (the
//             rendering stays software): « Normal », then « Économique » once the measure says so.
//
//   npm run build && node tools/engine-audit/first-launch.mjs [label] [--seconds 24] [--views 1280x720,1920x1080]
//
// Images per second come from software rendering (SwiftShader) and never qualify hardware
// (« NON QUALIFIÉ ») : the tool shows the mechanism and its delay, not a gain on a real machine.
import { chromium } from '@playwright/test';
import { execSync, spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const index = args.indexOf(`--${name}`);
  return index >= 0 ? args[index + 1] : fallback;
};
const label = args[0] && !args[0].startsWith('--') ? args[0] : 'courant';
const seconds = Number(option('seconds', 24));
const views = option('views', '1280x720,1920x1080').split(',').map(text => text.split('x').map(Number));
const port = Number(option('port', 4194));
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

const mean = values => values.length ? Number((values.reduce((sum, value) => sum + value, 0) / values.length).toFixed(2)) : null;
const browser = await chromium.launch({ executablePath: process.env.AGI_R_CHROMIUM || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const rows = [];
try {
  for (const [width, height] of views) {
    for (const visit of ['normal', 'logiciel', 'mesuré']) {
      const context = await browser.newContext({ viewport: { width, height } });
      try {
        const page = await context.newPage();
        await page.addInitScript(kind => {
          if (kind === 'normal') localStorage.setItem('agi-r-graphics-profile', JSON.stringify({ version: 1, profile: 'normal', source: 'manual', at: Date.now() }));
          if (kind === 'mesuré') {
            const read = WebGL2RenderingContext.prototype.getParameter;
            WebGL2RenderingContext.prototype.getParameter = function (name) {
              return name === 0x9246 ? 'ANGLE (Intel, Intel(R) HD Graphics 4400 Direct3D11 vs_5_0 ps_5_0)' : read.call(this, name);
            };
          }
          const stats = { drawn: 0 };
          Object.defineProperty(window, '__launchBench', { value: stats });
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
            callback(time);
            if (inFrame) stats.drawn++;
          });
        }, visit);
        await page.goto(`${base}#/play`);
        await page.waitForFunction(() => {
          const canvas = document.querySelector('canvas[data-robot-model]');
          return canvas?.dataset.shaderWarmup === 'done' && canvas.dataset.robotModel !== 'loading';
        }, null, { timeout: 600_000 });
        await page.locator('canvas[data-robot-model]').focus();
        const read = () => page.evaluate(() => ({
          drawn: window.__launchBench.drawn,
          at: performance.now(),
          source: document.querySelector('[data-profile-source]')?.dataset.profileSource,
          profile: document.querySelector('[data-profile]')?.value,
        }));
        const first = await read();
        await page.keyboard.down('d');
        const series = [];
        let previous = first;
        let switchedAt = null;
        for (let second = 1; second <= seconds; second++) {
          await page.waitForTimeout(1000);
          const now = await read();
          series.push({ profile: now.profile, imagesPerSecond: Number(((now.drawn - previous.drawn) / ((now.at - previous.at) / 1000)).toFixed(2)) });
          if (switchedAt === null && now.profile !== first.profile) switchedAt = Number(((now.at - first.at) / 1000).toFixed(1));
          previous = now;
        }
        await page.keyboard.up('d');
        const last = await read();
        // The second during which the profile changes mixes both: left out of both means.
        const steady = series.filter((entry, index) => index > 0 && series[index - 1].profile === entry.profile);
        const row = {
          view: `${width}×${height}`, visit,
          firstProfile: first.profile, firstSource: first.source,
          lastProfile: last.profile, lastSource: last.source,
          switchedAfterSeconds: switchedAt,
          imagesPerSecondFirstProfile: mean(steady.filter(entry => entry.profile === first.profile).map(entry => entry.imagesPerSecond)),
          imagesPerSecondLastProfile: mean(steady.filter(entry => entry.profile === last.profile).slice(-8).map(entry => entry.imagesPerSecond)),
          series: series.map(entry => entry.imagesPerSecond),
        };
        rows.push(row);
        console.log(`${row.view.padEnd(10)} ${visit.padEnd(9)} départ ${row.firstProfile} (${row.firstSource}) ${row.imagesPerSecondFirstProfile} images/s · fin ${row.lastProfile} (${row.lastSource}) ${row.imagesPerSecondLastProfile} images/s${switchedAt === null ? '' : ` · bascule après ${switchedAt} s`}`);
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
const file = `docs/engine/data/first-launch-${label}.json`;
writeFileSync(file, `${JSON.stringify({ label, commit, date: new Date().toISOString(), renderer: 'Chromium sans tête, SwiftShader (NON QUALIFIÉ pour les images par seconde)', seconds, rows }, null, 2)}\n`);
console.log(`→ ${file}`);
