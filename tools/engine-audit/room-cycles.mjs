// Round trips between two Lab scenes (docs/engine/11-benchmarks.md § 6): the WebGL objects alive
// and the JavaScript heap after each return to the first scene, and the long tasks of the main
// thread during the trip. A room that frees what it created gives flat series; a leak grows with
// the trips. Work redone for every room shows as long tasks that never shrink.
//
//   npm run build && node tools/engine-audit/room-cycles.mjs [label] [--trips 50] [--scenes demo,hauteurs] [--profile normal] [--edit]
//
// `--edit` puts each scene in edit mode before leaving it (gizmo, work light, editor panels).
//
// Counts are exact (every create and delete call of the page is counted); bytes of graphics memory
// are not measurable from a page. Headless Chromium renders in software: NON QUALIFIÉ.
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
const trips = Number(option('trips', 50));
const scenes = option('scenes', 'demo,hauteurs').split(',');
const profile = option('profile', 'normal');
const editing = args.includes('--edit');
const port = Number(option('port', 4181));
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

const browser = await chromium.launch({
  executablePath: process.env.AGI_R_CHROMIUM || undefined,
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-precise-memory-info', '--js-flags=--expose-gc'],
});
fixedResolution(browser);
const samples = [];
try {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  await page.addInitScript(() => {
    const live = { textures: 0, buffers: 0, programs: 0, shaders: 0, framebuffers: 0, renderbuffers: 0, vertexArrays: 0, contexts: 0 };
    Object.defineProperty(window, '__live', { value: live });
    const gl = WebGL2RenderingContext.prototype;
    for (const [kind, key] of [['Texture', 'textures'], ['Buffer', 'buffers'], ['Program', 'programs'], ['Shader', 'shaders'], ['Framebuffer', 'framebuffers'], ['Renderbuffer', 'renderbuffers'], ['VertexArray', 'vertexArrays']]) {
      const create = gl[`create${kind}`];
      const remove = gl[`delete${kind}`];
      gl[`create${kind}`] = function (...rest) { live[key]++; return create.apply(this, rest); };
      // Deleting null or the same object twice is legal and frees nothing: count real objects once.
      const gone = new WeakSet();
      gl[`delete${kind}`] = function (object) {
        if (object && !gone.has(object)) {
          gone.add(object);
          live[key]--;
        }
        return remove.call(this, object);
      };
    }
    // Long tasks since the last sample: what a room change freezes (shader links, uploads, and in
    // software rendering the wait for the graphics process).
    const tasks = { longTaskMs: 0, longestTaskMs: 0 };
    Object.defineProperty(window, '__tasks', { value: tasks });
    new PerformanceObserver(list => {
      for (const entry of list.getEntries()) {
        tasks.longTaskMs += entry.duration;
        tasks.longestTaskMs = Math.max(tasks.longestTaskMs, entry.duration);
      }
    }).observe({ entryTypes: ['longtask'] });
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
      if (/webgl/.test(type)) live.contexts++;
      return getContext.call(this, type, ...rest);
    };
  });
  const open = async key => {
    await page.evaluate(scene => {
      const select = document.querySelector('[data-scene]');
      select.value = scene;
      select.dispatchEvent(new Event('change', { bubbles: true }));
    }, key);
    await page.waitForFunction(scene => new URLSearchParams(location.search).get('scene') === scene, key, { timeout: 120_000 });
    // One second of simulation in the new session, shaders warmed: the room is fully there.
    await page.waitForFunction(() => {
      const canvas = document.querySelector('canvas[data-robot-model]');
      const edited = document.querySelector('[data-edit-mode]')?.getAttribute('aria-pressed') === 'true';
      // The edit view neither simulates nor warms shaders: it is there once its canvas is.
      return canvas && (edited || (Number(canvas.dataset.simulationTicks) >= 30 && canvas.dataset.shaderWarmup === 'done'));
    }, null, { timeout: 120_000 });
    if (editing) await edit();
  };
  /** Edit mode on, and nothing created or freed any more. */
  const edit = async () => {
    const button = page.locator('[data-edit-mode]');
    if (await button.getAttribute('aria-pressed') !== 'true') await button.click();
    await page.waitForFunction(() => document.querySelector('[data-studio]')?.dataset.mode === 'edit', null, { timeout: 120_000 });
    let previous = '';
    for (let attempt = 0; attempt < 120; attempt++) {
      await page.waitForTimeout(500);
      const now = JSON.stringify(await page.evaluate(() => ({ ...window.__live })));
      if (now === previous) return;
      previous = now;
    }
    throw new Error('La vue d’édition ne se stabilise pas.');
  };
  const sample = async trip => {
    const value = await page.evaluate(async () => {
      for (let i = 0; i < 3; i++) {
        globalThis.gc?.();
        await new Promise(resolve => setTimeout(resolve, 50));
      }
      const canvas = document.querySelector('canvas[data-robot-model]');
      const tasks = { longTaskMs: Math.round(window.__tasks.longTaskMs), longestTaskMs: Math.round(window.__tasks.longestTaskMs) };
      window.__tasks.longTaskMs = 0;
      window.__tasks.longestTaskMs = 0;
      return { ...window.__live, heapBytes: performance.memory?.usedJSHeapSize ?? null, textureBytes: Number(canvas?.dataset.textureBytes ?? NaN), ...tasks };
    });
    samples.push({ trip, ...value });
    if (trip % 5 === 0 || trip === 1 || trips <= 10) console.log(`aller-retour ${String(trip).padStart(3)} · textures ${value.textures} · tampons ${value.buffers} · programmes ${value.programs} · cibles ${value.framebuffers} · VAO ${value.vertexArrays} · tas ${(value.heapBytes / 1048576).toFixed(1)} Mio · tâches longues ${value.longTaskMs} ms (max ${value.longestTaskMs})`);
  };
  await page.goto(`${base}?page=studio&scene=${scenes[0]}`);
  await page.waitForFunction(() => document.querySelector('canvas[data-robot-model]')?.dataset.shaderWarmup === 'done', null, { timeout: 180_000 });
  await page.evaluate(value => {
    const select = document.querySelector('[data-profile]');
    select.value = value;
    select.dispatchEvent(new Event('change', { bubbles: true }));
  }, profile);
  if (editing) await edit();
  await sample(0);
  for (let trip = 1; trip <= trips; trip++) {
    for (const key of [...scenes.slice(1), scenes[0]]) await open(key);
    await sample(trip);
  }
} finally {
  await browser.close();
  stop();
}

// Growth per trip between the fifth return (caches filled) and the last one.
const from = samples[Math.min(5, samples.length - 1)];
const to = samples.at(-1);
const span = Math.max(1, to.trip - from.trip);
const growth = Object.fromEntries(Object.keys(to).filter(key => key !== 'trip' && !/TaskMs$/.test(key)).map(key => [key, Number(((to[key] - from[key]) / span).toFixed(3))]));
const commit = (() => { try { return execSync('git rev-parse --short HEAD').toString().trim(); } catch { return 'inconnu'; } })();
mkdirSync('docs/engine/data', { recursive: true });
const file = `docs/engine/data/room-cycles${label === 'courant' ? '' : `-${label}`}.json`;
writeFileSync(file, JSON.stringify({
  label, date: new Date().toISOString(), commit, scenes, profile, mode: editing ? 'édition' : 'essai', trips, qualification: 'NON QUALIFIÉ (rendu logiciel, sans tête)',
  growthPerTripAfterFifth: growth,
  // The first trip links the programs of the second scene: the later ones show the steady cost.
  longTaskMsPerTrip: samples.slice(2).map(sample => sample.longTaskMs), longestTaskMsPerTrip: samples.slice(2).map(sample => sample.longestTaskMs), first: samples[0], fifth: from, last: to, samples,
}, null, 1) + '\n');
console.log(`croissance par aller-retour (du ${from.trip}e au ${to.trip}e) : ${JSON.stringify(growth)}`);
console.log(`→ ${file}`);
