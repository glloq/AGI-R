// The same view in the three graphics profiles (docs/engine/11-benchmarks.md § 19): for each Lab
// scene, the image the robot sees at its start, in « Économique », « Normal » and « Qualité ».
// A profile may cost less; it must not show another room (AGENTS.md: no clue removed by a
// profile). Per image: mean luminance; against « Normal »: the correlation of the luminances
// (1 = same picture, whatever its brightness), the mean gap and the share of pixels that differ
// by more than 0.1.
//
//   npm run build && node tools/engine-audit/profile-shots.mjs [label] [--scenes lumieres,lampe] [--shots <dir>] [--dist dist]
//
// `--shots` also writes the PNG files, to look at them: numbers find a difference, only an eye
// says whether a clue is still readable. Headless Chromium rasterises on the CPU (SwiftShader):
// the images compare profiles on one machine and never qualify a display (« NON QUALIFIÉ »).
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
const scenes = option('scenes', 'lumieres,lampe,photo-masques,miroirs-courbes,separateur-prisme,demo,hauteurs').split(',');
const profiles = ['normal', 'eco', 'fluid'];
const shots = option('shots');
const dist = option('dist', 'dist');
const port = Number(option('port', 4194));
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

/** Luminance (0..1) of every pixel of a PNG, decoded by the page. */
const luminances = (page, png) => page.evaluate(async data => {
  const image = new Image();
  image.src = `data:image/png;base64,${data}`;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const context = canvas.getContext('2d');
  context.drawImage(image, 0, 0);
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
  const values = new Array(pixels.length / 4);
  for (let i = 0; i < values.length; i++) values[i] = (0.2126 * pixels[i * 4] + 0.7152 * pixels[i * 4 + 1] + 0.0722 * pixels[i * 4 + 2]) / 255;
  return values;
}, png.toString('base64'));

const mean = values => values.reduce((sum, value) => sum + value, 0) / values.length;
function compare(values, reference) {
  const [a, b] = [mean(values), mean(reference)];
  let [cross, own, other, gap, far] = [0, 0, 0, 0, 0];
  for (let i = 0; i < values.length; i++) {
    const [x, y] = [values[i] - a, reference[i] - b];
    cross += x * y;
    own += x * x;
    other += y * y;
    const difference = Math.abs(values[i] - reference[i]);
    gap += difference;
    if (difference > 0.1) far++;
  }
  return {
    correlation: Number((cross / Math.sqrt(own * other || 1)).toFixed(4)),
    meanGap: Number((gap / values.length).toFixed(4)),
    farPixels: Number((far / values.length).toFixed(4)),
  };
}

const browser = await chromium.launch({ executablePath: process.env.AGI_R_CHROMIUM || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
fixedResolution(browser);
const rows = [];
try {
  for (const scene of scenes) {
    const images = {};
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
        }, profile);
        await page.goto(`${base}?page=studio&scene=${scene}`);
        const canvas = page.locator('canvas[data-robot-model]');
        await page.waitForFunction(() => {
          const view = document.querySelector('canvas[data-robot-model]');
          return view?.dataset.shaderWarmup === 'done' && view.dataset.robotModel !== 'loading';
        }, null, { timeout: 600_000 });
        // The robot at rest, its first idle pose settled.
        await page.waitForTimeout(1500);
        const png = await canvas.screenshot();
        if (shots) {
          mkdirSync(shots, { recursive: true });
          writeFileSync(`${shots}/${label}-${scene}-${profile}.png`, png);
        }
        images[profile] = await luminances(page, png);
      } finally {
        await context.close();
      }
    }
    for (const profile of profiles) {
      const row = { scene, profile, luminance: Number(mean(images[profile]).toFixed(4)), ...(profile === 'normal' ? {} : compare(images[profile], images.normal)) };
      rows.push(row);
      console.log(`${scene.padEnd(18)} ${profile.padEnd(6)} luminance ${row.luminance.toFixed(3)}${profile === 'normal' ? '' : ` · corrélation avec Normal ${row.correlation.toFixed(3)} · écart moyen ${row.meanGap.toFixed(3)} · pixels à plus de 0,1 : ${(row.farPixels * 100).toFixed(1)} %`}`);
    }
  }
} finally {
  await browser.close();
  stop();
}

const commit = execSync('git rev-parse --short HEAD').toString().trim();
mkdirSync('docs/engine/data', { recursive: true });
const file = `docs/engine/data/profile-shots${label === 'courant' ? '' : `-${label}`}.json`;
writeFileSync(file, `${JSON.stringify({ label, commit, date: new Date().toISOString(), viewport: '1280×720', renderer: 'Chromium sans tête, SwiftShader (NON QUALIFIÉ)', view: 'robot au départ de la scène, au repos', rows }, null, 1)}\n`);
console.log(`→ ${file}`);
