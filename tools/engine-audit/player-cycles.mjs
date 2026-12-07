// Round trips between two rooms of the Player (docs/engine/11-benchmarks.md § 18): the workshop
// and its annex, through the door the campaign really uses. The WebGL objects alive and the
// estimated bytes of the textures after each return to the annex. A room that frees what it
// created gives flat series; a leak grows with the trips. The Lab's version is room-cycles.mjs.
//
// An object counts as alive until the page deletes it or the garbage collector takes it. Each
// sample is read twice: as the page left it (`waiting`, what stays in graphics memory until a
// collection the page does not control) and after a collection forced by the script (what is
// really held).
//
//   npm run build && node tools/engine-audit/player-cycles.mjs [label] [--trips 15] [--profiles eco,normal,fluid] [--dist dist]
//
// The clock of the page is driven by the script (the robot walks exactly as far per simulated
// second on any machine), so no duration is read here, and the heap is not either (the driven
// clock replaces `performance`). Counts are exact; bytes of graphics memory are not measurable
// from a page. Headless Chromium renders in software: NON QUALIFIÉ.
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
const trips = Number(option('trips', 15));
const profiles = option('profiles', 'eco,normal,fluid').split(',');
const dist = option('dist', 'dist');
const port = Number(option('port', 4182));
const base = `http://127.0.0.1:${port}/AGI-R/`;

const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--outDir', dist, '--host', '127.0.0.1', '--port', String(port), '--strictPort'], { stdio: 'ignore' });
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
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
fixedResolution(browser);
const runs = [];
try {
  for (const profile of profiles) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    const page = await context.newPage();
    await page.addInitScript(() => {
      const live = { textures: 0, buffers: 0, programs: 0, shaders: 0, shaderChars: 0, framebuffers: 0, renderbuffers: 0, vertexArrays: 0, contexts: 0 };
      Object.defineProperty(window, '__live', { value: live });
      const gl = WebGL2RenderingContext.prototype;
      // What an object weighs in the counts; `chars` is the source text a shader keeps.
      const records = new WeakMap();
      const forget = record => {
        live[record.key]--;
        live.shaderChars -= record.chars;
      };
      const collected = new FinalizationRegistry(forget);
      for (const [kind, key] of [['Texture', 'textures'], ['Buffer', 'buffers'], ['Program', 'programs'], ['Shader', 'shaders'], ['Framebuffer', 'framebuffers'], ['Renderbuffer', 'renderbuffers'], ['VertexArray', 'vertexArrays']]) {
        const create = gl[`create${kind}`];
        const remove = gl[`delete${kind}`];
        gl[`create${kind}`] = function (...rest) {
          const object = create.apply(this, rest);
          if (object) {
            const record = { key, chars: 0 };
            records.set(object, record);
            live[key]++;
            collected.register(object, record, object);
          }
          return object;
        };
        // Deleting null or the same object twice is legal and frees nothing: count real objects once.
        gl[`delete${kind}`] = function (object) {
          const record = object && records.get(object);
          if (record) {
            records.delete(object);
            collected.unregister(object);
            forget(record);
          }
          return remove.call(this, object);
        };
      }
      const shaderSource = gl.shaderSource;
      gl.shaderSource = function (shader, source) {
        const record = shader && records.get(shader);
        if (record) {
          live.shaderChars += source.length - record.chars;
          record.chars = source.length;
        }
        return shaderSource.call(this, shader, source);
      };
      const getContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
        if (/webgl/.test(type)) live.contexts++;
        return getContext.call(this, type, ...rest);
      };
    });
    await page.clock.install({ time: new Date('2026-11-29T12:00:00Z') });
    await page.clock.pauseAt(new Date('2026-11-29T12:00:01Z'));
    const canvas = page.locator('canvas[data-robot-model]');
    const status = page.locator('[data-status]');
    const title = page.getByRole('heading', { level: 1 });
    const run = ms => page.clock.runFor(ms);
    const until = async (test, what, budget = 60_000) => {
      for (let elapsed = 0; elapsed < budget; elapsed += 50) {
        if (await test()) return;
        await run(50);
      }
      throw new Error(`Attente dépassée : ${what}.`);
    };
    const playable = () => until(async () => (await canvas.count()) > 0, 'vue jouable');
    const heading = async () => Number(await canvas.getAttribute('data-robot-heading'));
    const face = async target => {
      const error = async () => {
        const angle = await heading() - target;
        return Math.atan2(Math.sin(angle), Math.cos(angle));
      };
      const first = await error();
      if (Math.abs(first) < 0.17) return;
      const direction = Math.sign(first);
      const key = direction > 0 ? 'd' : 'KeyA';
      await page.keyboard.down(key);
      for (let elapsed = 0; elapsed < 8000 && direction * await error() >= 0.16; elapsed += 33) await run(33);
      await page.keyboard.up(key);
    };
    const walkTo = async (text, budget = 4000) => {
      await page.keyboard.down('w');
      try {
        for (let elapsed = 0; elapsed < budget; elapsed += 40) {
          if ((await status.textContent())?.includes(text)) return;
          await run(40);
        }
        throw new Error(`« ${text} » jamais proposé (état : ${await status.textContent()}).`);
      } finally {
        await page.keyboard.up('w');
      }
    };
    /** The room is there, its shaders warmed, and nothing is created or freed any more. */
    const settled = async () => {
      await until(async () => await canvas.getAttribute('data-shader-warmup') === 'done', 'préchauffage des shaders', 120_000);
      let previous = '';
      await until(async () => {
        const now = JSON.stringify(await page.evaluate(() => ({ ...window.__live })));
        const same = now === previous;
        previous = now;
        if (!same) await run(500);
        return same;
      }, 'objets graphiques stables');
    };
    const devtools = await context.newCDPSession(page);
    const samples = [];
    const sample = async trip => {
      await settled();
      const waiting = await page.evaluate(() => ({ ...window.__live }));
      // Two collections: the finalisers of the first one run as tasks of the page.
      for (let pass = 0; pass < 2; pass++) {
        await devtools.send('HeapProfiler.collectGarbage');
        await page.waitForTimeout(60);
        await run(20);
      }
      const value = await page.evaluate(() => {
        const view = document.querySelector('canvas[data-robot-model]');
        return { ...window.__live, textureBytes: Number(view?.dataset.textureBytes ?? NaN), profile: document.querySelector('[data-profile]')?.value };
      });
      samples.push({ trip, ...value, waiting });
      if (trip % 5 === 0 || trip === 1) console.log(`${profile.padEnd(6)} aller-retour ${String(trip).padStart(3)} · textures ${value.textures} · tampons ${value.buffers} · programmes ${value.programs} · shaders ${value.shaders}, ${(value.shaderChars / 1024).toFixed(0)} Kio de source (${waiting.shaders} et ${(waiting.shaderChars / 1024).toFixed(0)} Kio avant ramasse-miettes) · cibles ${value.framebuffers} · VAO ${value.vertexArrays} · textures estimées ${(value.textureBytes / 1048576).toFixed(2)} Mio`);
    };

    await page.goto(`${base}#/play`);
    await playable();
    await page.evaluate(value => {
      const select = document.querySelector('[data-profile]');
      select.value = value;
      select.dispatchEvent(new Event('change', { bubbles: true }));
    }, profile);
    await canvas.focus();
    // The way of the campaign: the switch opens the door of the annex, the door leads there.
    await face(-Math.PI / 4);
    await walkTo('Interrupteur');
    await page.keyboard.press('e');
    await face(Math.PI / 2);
    await page.keyboard.down('w');
    await run(720);
    await page.keyboard.up('w');
    await face(0);
    await walkTo('Vers l’annexe');
    await page.keyboard.press('e');
    await until(async () => await title.textContent() === 'Annexe de liaison', 'annexe');
    await playable();
    await run(100);
    await sample(0);
    for (let trip = 1; trip <= trips; trip++) {
      await canvas.focus();
      await until(async () => (await status.textContent())?.includes('Retour vers l’atelier'), 'retour proposé');
      await page.keyboard.press('e');
      await until(async () => await title.textContent() === 'Atelier de référence', 'atelier');
      await playable();
      await canvas.focus();
      await walkTo('Vers l’annexe');
      await page.keyboard.press('e');
      await until(async () => await title.textContent() === 'Annexe de liaison', 'annexe');
      await playable();
      await run(100);
      await sample(trip);
    }
    // Growth per trip between the third return (caches filled) and the last one.
    const from = samples[Math.min(3, samples.length - 1)];
    const to = samples.at(-1);
    const span = Math.max(1, to.trip - from.trip);
    const growth = Object.fromEntries(Object.keys(to).filter(key => typeof to[key] === 'number' && key !== 'trip').map(key => [key, Number(((to[key] - from[key]) / span).toFixed(3))]));
    // What a round trip leaves for the garbage collector: read before the forced collection, the
    // previous sample having been collected.
    const left = Object.fromEntries(Object.keys(to.waiting).map(key => [key, to.waiting[key] - samples.at(-2)[key]]));
    console.log(`${profile.padEnd(6)} croissance par aller-retour (du 3ᵉ au dernier, après ramasse-miettes) : ${JSON.stringify(growth)}`);
    console.log(`${profile.padEnd(6)} laissé au ramasse-miettes par le dernier aller-retour : ${JSON.stringify(left)}`);
    runs.push({ profile, shown: to.profile, growth, leftToCollector: left, samples });
    await context.close();
  }
} finally {
  await browser.close();
  stop();
}

const commit = (() => { try { return execSync('git rev-parse --short HEAD').toString().trim(); } catch { return 'inconnu'; } })();
mkdirSync('docs/engine/data', { recursive: true });
const file = `docs/engine/data/player-cycles${label === 'courant' ? '' : `-${label}`}.json`;
writeFileSync(file, `${JSON.stringify({ label, commit, dist, date: new Date().toISOString(), viewport: '1280×720', renderer: 'Chromium sans tête, SwiftShader (NON QUALIFIÉ)', rooms: ['Atelier de référence', 'Annexe de liaison'], trips, runs }, null, 1)}\n`);
console.log(`→ ${file}`);
