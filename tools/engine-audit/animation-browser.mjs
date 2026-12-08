// Cost of the animations in the real page (docs/39 § Performances): the load bench ANIM-06 of the
// Lab, played as a player would. R-01 drives to the step button and presses it: 0, 10, 50, 100,
// 250 then 500 animated values. For each count, over N seconds: pictures per second, script time
// of the page (CPU profile), draw calls, triangles, WebGL objects alive, JavaScript heap, and
// whether the picture is still drawn on demand.
//
//   npm run build && node tools/engine-audit/animation-browser.mjs [label] [--profiles eco,normal] [--seconds 10] [--scene anim-charge] [--no-studio]
//
// It first measures the Studio itself: mode « Animer » at rest, then while the preview plays.
//
// Headless Chromium rasterises on the CPU (SwiftShader): frame rates say what this container can
// draw, not what a graphics card does. The figures compare counts and revisions on one machine;
// they qualify no hardware (docs/03 : « NON QUALIFIÉ »).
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
const profiles = option('profiles', 'eco,normal').split(',');
const seconds = Number(option('seconds', 10));
const scene = option('scene', 'anim-charge');
const port = Number(option('port', 4189));
const base = `http://127.0.0.1:${port}/AGI-R/`;
const levels = [0, 10, 50, 100, 250, 500];

const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], { stdio: 'ignore' });
const stop = () => { try { server.kill(); } catch { /* already gone */ } };
process.on('exit', stop);
for (let attempt = 0; ; attempt++) {
  try {
    if ((await fetch(base)).ok) break;
  } catch { /* not listening yet */ }
  if (attempt > 200) throw new Error('Le serveur de prévisualisation ne répond pas (npm run build d’abord).');
  await new Promise(resolve => setTimeout(resolve, 100));
}

const browser = await chromium.launch({
  executablePath: process.env.AGI_R_CHROMIUM || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-precise-memory-info'],
});
fixedResolution(browser);
const rows = [];
const studio = [];

/**
 * Counts, in the page, the turns of the frame loop (`__frames`) and those during which WebGL drew
 * something (`__drawn`): the pictures really drawn, whatever the page says of itself.
 */
function countPictures() {
  window.__frames = 0;
  window.__drawn = 0;
  let drew = false;
  for (const name of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
    const original = WebGL2RenderingContext.prototype[name];
    WebGL2RenderingContext.prototype[name] = function (...values) { drew = true; return original.apply(this, values); };
  }
  const request = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = callback => request(time => {
    window.__frames++;
    drew = false;
    callback(time);
    if (drew) window.__drawn++;
  });
}

/** Script, collector and native milliseconds per second of a CPU profile. */
function shares(cpu) {
  const nodes = new Map(cpu.nodes.map(node => [node.id, node]));
  let script = 0, native = 0, gc = 0;
  cpu.samples.forEach((id, sample) => {
    const name = nodes.get(id).callFrame.functionName;
    const ms = cpu.timeDeltas[sample] / 1000;
    if (name === '(idle)') return;
    if (name === '(program)') native += ms;
    else if (name === '(garbage collector)') gc += ms;
    else script += ms;
  });
  const span = (cpu.endTime - cpu.startTime) / 1e6;
  return { span, script: Number((script / span).toFixed(1)), gc: Number((gc / span).toFixed(2)), native: Number((native / span).toFixed(1)) };
}

/**
 * The Studio, mode « Animer », on ANIM-03: what the dock costs at rest, then while the preview
 * plays the 8 s cycle of the arm (preview engine, visual bindings, timeline redrawn at each move
 * of the playhead).
 */
async function measureStudio() {
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  try {
    const page = await context.newPage();
    await page.addInitScript(countPictures);
    await page.goto(`${base}?page=sandbox&scene=anim-cellule`);
    await page.waitForFunction(() => {
      const element = document.querySelector('canvas[data-robot-model]');
      return element?.dataset.shaderWarmup === 'done' && element.dataset.robotModel !== 'loading';
    }, null, { timeout: 600_000 });
    await page.locator('[data-animate-mode]').click();
    await page.locator('[data-anim-dock]').waitFor({ state: 'visible', timeout: 60_000 });
    await page.locator('[data-anim-clip]').selectOption('cycle');
    await page.locator('[data-anim-tab="timeline"]').click();
    // The catalogue paints its thumbnails and the view settles.
    await page.waitForTimeout(6000);
    const cdp = await context.newCDPSession(page);
    await cdp.send('Profiler.enable');
    await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
    const measure = async (what, duration) => {
      await page.evaluate(() => { window.__frames = 0; window.__drawn = 0; });
      await cdp.send('Profiler.start');
      await page.waitForTimeout(duration * 1000);
      const { profile: cpu } = await cdp.send('Profiler.stop');
      const { frames, drawn } = await page.evaluate(() => ({ frames: window.__frames, drawn: window.__drawn }));
      const state = await page.evaluate(() => ({ render: document.querySelector('canvas[data-robot-model]').dataset.renderState, time: Number(document.querySelector('[data-anim-time]').value) }));
      const { span, script, gc, native } = shares(cpu);
      const row = { what, seconds: Number(span.toFixed(1)), renderState: state.render, playhead: state.time, frameCallbacksPerSecond: Number((frames / span).toFixed(1)), picturesPerSecond: Number((drawn / span).toFixed(1)), scriptMsPerSecond: script, gcMsPerSecond: gc, nativeMsPerSecond: native };
      studio.push(row);
      console.log(`Studio · ${what.padEnd(28)} · ${row.renderState} · tête ${row.playhead} s · ${row.picturesPerSecond} images/s · ${row.frameCallbacksPerSecond} passes/s · script ${script} ms/s · ramasse-miettes ${gc} ms/s · natif ${native} ms/s`);
    };
    await measure('mode Animer au repos', 6);
    await page.locator('[data-anim-go="play"]').click();
    await page.waitForTimeout(300);
    await measure('aperçu en lecture (cycle)', 6);
    await page.locator('[data-anim-go="stop"]').click();
    await page.waitForTimeout(1500);
    await measure('après « Arrêter »', 4);
  } finally {
    await context.close();
  }
}

try {
  if (!args.includes('--no-studio')) await measureStudio();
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
      await page.addInitScript(countPictures);
      await page.goto(`${base}?page=sandbox&scene=${scene}`);
      const canvas = page.locator('canvas[data-robot-model]');
      await page.waitForFunction(() => {
        const element = document.querySelector('canvas[data-robot-model]');
        return element?.dataset.shaderWarmup === 'done' && element.dataset.robotModel !== 'loading';
      }, null, { timeout: 600_000 });
      await canvas.focus();
      // The step button is straight ahead of the starting point.
      const offered = async () => (await page.locator('[data-status]').textContent() ?? '').includes('E · ');
      await page.keyboard.down('w');
      for (const deadline = Date.now() + 20_000; !await offered() && Date.now() < deadline;) await page.waitForTimeout(20);
      await page.keyboard.up('w');
      if (!await offered()) throw new Error('R-01 n’a pas atteint le bouton de charge.');
      const cdp = await context.newCDPSession(page);
      await cdp.send('Profiler.enable');
      await cdp.send('Profiler.setSamplingInterval', { interval: 200 });
      for (const [index, level] of levels.entries()) {
        if (index > 0) {
          await page.keyboard.press('e');
          await page.waitForFunction(count => (document.querySelector('canvas[data-robot-model]').dataset.animationClips ?? '').split(' ').filter(item => item.endsWith(':playing')).length === count, index, { timeout: 20_000 });
        }
        // Let the robot's reaction to the press end and the material copies be made.
        await page.waitForTimeout(3000);
        const read = () => page.evaluate(() => {
          const data = document.querySelector('canvas[data-robot-model]').dataset;
          return {
            render: data.renderState, ticks: Number(data.simulationTicks), calls: Number(data.drawCalls), triangles: Number(data.triangles),
            gpu: data.gpuMemory, textureBytes: Number(data.textureBytes), hud: document.querySelector('[data-hud]')?.textContent ?? '',
            heap: performance.memory?.usedJSHeapSize ?? 0,
          };
        });
        const before = await read();
        await page.evaluate(() => { window.__drawn = 0; });
        await cdp.send('Profiler.start');
        const fps = [];
        for (let second = 0; second < seconds; second++) {
          await page.waitForTimeout(1000);
          const match = /^([\d.]+) FPS/.exec((await read()).hud);
          if (match) fps.push(Number(match[1]));
        }
        const { profile: cpu } = await cdp.send('Profiler.stop');
        const after = await read();
        const drawn = await page.evaluate(() => window.__drawn);
        const { span, script, gc, native } = shares(cpu);
        const [geometries, textures] = (after.gpu ?? ',').split(',').map(Number);
        const row = {
          profile, animations: level, seconds: Number(span.toFixed(1)), renderState: after.render,
          fps: fps.length ? Number((fps.reduce((sum, value) => sum + value, 0) / fps.length).toFixed(1)) : 0,
          picturesPerSecond: Number((drawn / span).toFixed(1)),
          ticksPerSecond: Number(((after.ticks - before.ticks) / span).toFixed(1)),
          scriptMsPerSecond: script, gcMsPerSecond: gc, nativeMsPerSecond: native,
          drawCalls: after.calls, triangles: after.triangles, geometries, textures, textureMegabytes: Number((after.textureBytes / 1048576).toFixed(1)),
          heapMegabytes: Number((after.heap / 1048576).toFixed(1)),
        };
        rows.push(row);
        console.log(`${profile.padEnd(6)} ${String(level).padStart(3)} animations · ${row.renderState} · ${row.picturesPerSecond} images/s (affiché : ${row.fps}) · ${row.ticksPerSecond} ticks/s · script ${row.scriptMsPerSecond} ms/s · ramasse-miettes ${row.gcMsPerSecond} ms/s · natif ${row.nativeMsPerSecond} ms/s · ${row.drawCalls} appels · ${row.triangles} triangles · ${geometries} géométries · ${textures} textures · tas ${row.heapMegabytes} Mio`);
      }
    } finally {
      await context.close();
    }
  }
} finally {
  await browser.close();
  stop();
}
const commit = (() => { try { return execSync('git rev-parse --short HEAD').toString().trim(); } catch { return 'inconnu'; } })();
mkdirSync('docs/engine/data', { recursive: true });
const file = `docs/engine/data/animation-browser${label === 'courant' ? '' : `-${label}`}.json`;
writeFileSync(file, `${JSON.stringify({
  label, commit, scene, viewport: [1280, 720], seconds,
  note: 'Chromium sans écran, rendu logiciel (SwiftShader), machine de développement. Ne qualifie aucun matériel.',
  rows, studio,
}, null, 1)}\n`);
console.log(`→ ${file}`);
