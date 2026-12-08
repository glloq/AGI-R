// Night glow of the controls (docs/engine/24): the fixture « Veilleuse » (dark room, a switch and
// a timed button 1.5 m ahead of the robot, no lamp lit) played in the Studio with the glow at 0,
// at its default, at its maximum, then with the switch on, and the same room lit (ambience and
// sun of a default room) with the switch off then on. For each, the luminance and the colour of
// the pixels the glow changes on the switch (found by difference with the image at 0), the
// luminance of those of the timed button, and of the rest of the image.
//
//   npm run build && node tools/engine-audit/night-glow.mjs [label] [--profiles eco,normal,fluid]
//
// Headless Chromium rasterises on the CPU (SwiftShader): luminances compare states on one
// machine, they never qualify a display or hardware (docs/03 : « NON QUALIFIÉ »).
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fixedResolution } from './fixed-resolution.mjs';

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const index = args.indexOf(`--${name}`);
  return index >= 0 ? args[index + 1] : fallback;
};
const label = args[0] && !args[0].startsWith('--') ? args[0] : 'courant';
const profiles = option('profiles', 'eco,normal,fluid').split(',');
const port = Number(option('port', 4193));
const shots = option('shots');
const base = `http://127.0.0.1:${port}/AGI-R/`;
const fixture = JSON.parse(readFileSync('tests/e2e/fixtures/veilleuse.json', 'utf8'));

const active = room => ({
  ...room,
  entities: room.entities.map(entity => entity.id === 'interrupteur' ? { ...entity, mechanism: { ...entity.mechanism, initial: true } } : entity),
});
const variants = {
  'sans veilleuse': room => ({ ...room, settings: { lightLanguage: { nightGlow: 0 } } }),
  'veilleuse 0,12 (défaut)': room => room,
  'veilleuse 0,30 (maximum)': room => ({ ...room, settings: { lightLanguage: { nightGlow: 0.3 } } }),
  'interrupteur actif': room => active(room),
  'salle éclairée, sans veilleuse': room => ({ ...room, lighting: undefined, settings: { lightLanguage: { nightGlow: 0 } } }),
  'salle éclairée': room => ({ ...room, lighting: undefined }),
  'salle éclairée, interrupteur actif': room => active({ ...room, lighting: undefined }),
};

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
  return { width: canvas.width, values, rgba: Array.from(pixels) };
}, png.toString('base64'));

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
      }, profile);
      const images = {};
      const calls = {};
      for (const [name, change] of Object.entries(variants)) {
        await page.goto(`${base}?page=studio`);
        await page.locator('canvas[data-robot-position]').waitFor();
        await page.getByRole('button', { name: 'Charger' }).click();
        await page.locator('[data-room-file]').setInputFiles({ name: 'veilleuse.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(change(fixture))) });
        await page.getByRole('heading', { level: 1, name: 'Veilleuse' }).waitFor();
        await page.getByRole('button', { name: 'Tester', exact: true }).click();
        await page.locator('[data-sandbox-editor]').waitFor({ state: 'hidden' });
        await page.waitForTimeout(2000);
        const canvas = page.locator('canvas[data-robot-model]');
        const png = await canvas.screenshot();
        if (shots) {
          mkdirSync(shots, { recursive: true });
          writeFileSync(`${shots}/${label}-${profile}-${name.replace(/[^a-z0-9]+/gi, '-')}.png`, png);
        }
        images[name] = await luminances(page, png);
        calls[name] = Number(await canvas.getAttribute('data-draw-calls') ?? NaN);
      }
      // The pixels the glow changes: brighter at the maximum than without, by more than the noise.
      const none = images['sans veilleuse'].values;
      const most = images['veilleuse 0,30 (maximum)'].values;
      const changed = [];
      for (let i = 0; i < none.length; i++) if (most[i] - none[i] > 0.02) changed.push(i);
      const width = images['sans veilleuse'].width;
      const columns = changed.map(i => i % width);
      const lines = changed.map(i => Math.floor(i / width));
      const box = changed.length ? { x0: Math.min(...columns), x1: Math.max(...columns), y0: Math.min(...lines), y1: Math.max(...lines) } : null;
      const mean = (values, indices) => indices.length ? indices.reduce((sum, i) => sum + values[i], 0) / indices.length : NaN;
      const inside = new Set(changed);
      const rest = none.map((_, i) => i).filter(i => !inside.has(i));
      // The switch stands left of the robot's axis, the timed button right of it.
      const onSwitch = changed.filter(i => i % width < width / 2);
      const onButton = changed.filter(i => i % width >= width / 2);
      for (const name of Object.keys(variants)) {
        const { values, rgba } = images[name];
        const colour = [0, 1, 2].map(channel => Math.round(mean(rgba, onSwitch.map(i => i * 4 + channel))));
        const row = {
          profile, variant: name, pixels: { switch: onSwitch.length, button: onButton.length }, box,
          switch: Number(mean(values, onSwitch).toFixed(4)),
          switchColour: colour,
          switchSaturation: Number(((Math.max(...colour) - Math.min(...colour)) / Math.max(1, Math.max(...colour))).toFixed(3)),
          button: Number(mean(values, onButton).toFixed(4)),
          rest: Number(mean(values, rest).toFixed(4)),
          drawCalls: calls[name],
        };
        row.contrast = Number((row.switch / Math.max(row.rest, 1e-4)).toFixed(2));
        rows.push(row);
        console.log(JSON.stringify(row));
      }
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
  stop();
}
mkdirSync('docs/engine/data', { recursive: true });
writeFileSync(`docs/engine/data/night-glow-${label}.json`, JSON.stringify({ label, viewport: [1280, 720], renderer: 'SwiftShader (NON QUALIFIÉ)', rows }, null, 1) + '\n');
