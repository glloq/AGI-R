// Render benchmark campaign (docs/engine/11-benchmarks.md): plays B01–B06 of the Benchmark page
// in headless Chromium for each graphics profile and gathers one comparable table: images per
// second, intervals, CPU work, draw calls (all passes), shader programs linked, WebGL contexts,
// long tasks, draw calls spent in off-screen passes (shadow maps), textures and heap.
//
//   npm run build && node tools/engine-audit/render-bench.mjs [label] [--profiles eco,normal] [--scenarios B01,B06] [--protocol short|full] [--adaptive] [--programs] [--bd 0|1] [--dist dir] [--port n]
//
// `--adaptive` measures the adaptive resolution (`?adaptive=1`); without it the resolution is fixed.
// `--bd 0` plays without the comic look (ink outline, flat tones), `--bd 1` with it (default: the game's own).
// `--dist dir` serves another build than `dist` (a copy of the previous one, to alternate passes of two revisions).
// `--programs` adds a census of the shader programs linked (light counts, sources linked twice).
//
// Headless Chromium rasterises on the CPU (SwiftShader): the figures compare two revisions on one
// machine and give ratios, they never qualify hardware (docs/03 : « NON QUALIFIÉ »).
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const index = args.indexOf(`--${name}`);
  return index >= 0 ? args[index + 1] : fallback;
};
const label = args[0] && !args[0].startsWith('--') ? args[0] : 'courant';
const profiles = option('profiles', 'eco,normal,fluid').split(',');
const scenarios = option('scenarios', 'B01,B02,B03,B04,B05,B06').split(',');
const protocol = option('protocol', 'short');
const port = Number(option('port', 4179));
const adaptive = args.includes('--adaptive');
const census = args.includes('--programs');
const comic = option('bd');
// `--query a=b` adds address parameters (a variant under study).
const query = [adaptive ? 'adaptive=1' : '', comic ? `bd=${comic}` : '', option('query', '')].filter(Boolean).join('&');
const base = `http://127.0.0.1:${port}/AGI-R/`;

const dist = option('dist');
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', ...(dist ? ['--outDir', dist] : []), '--host', '127.0.0.1', '--port', String(port), '--strictPort'], { stdio: 'ignore' });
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
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--enable-precise-memory-info'],
});
const rows = [];
const censusRows = [];
let environment;
try {
  for (const profile of profiles) {
    for (const scenario of scenarios) {
      const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, acceptDownloads: true });
      try {
        const page = await context.newPage();
        await page.addInitScript(() => {
          const stats = { programs: 0, contexts: 0, longTasks: 0, longTaskMs: 0, longestTask: 0, draws: 0, offscreenDraws: 0, offscreenPasses: 0, textureUploads: 0 };
          Object.defineProperty(window, '__renderBench', { value: stats });
          const gl = WebGL2RenderingContext.prototype;
          const link = gl.linkProgram;
          // Census of the linked programs (`--programs`): material type, light counts and a hash of
          // the sources, to tell a new variant (other light counts) from the same shader linked again.
          const census = [];
          Object.defineProperty(window, '__programCensus', { value: census });
          const hash = text => { let h = 2166136261; for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619); return (h >>> 0).toString(16); };
          gl.linkProgram = function (...rest) {
            stats.programs++;
            try {
              const sources = (this.getAttachedShaders(rest[0]) ?? []).map(shader => this.getShaderSource(shader) ?? '');
              const all = sources.join('\n');
              const count = pattern => Number(pattern.exec(all)?.[1] ?? 0);
              census.push({
                ms: Math.round(performance.now()),
                type: /#define SHADER_TYPE (\w+)/.exec(all)?.[1] ?? '?', name: /#define SHADER_NAME (\S*)/.exec(all)?.[1] ?? '',
                lights: [count(/pointLights\[ (\d+) \]/), count(/spotLights\[ (\d+) \]/), count(/directionalLights\[ (\d+) \]/), count(/sunLights\[ (\d+) \]/)].join('/'),
                shadows: [count(/pointShadowMap\[ (\d+) \]/), count(/spotShadowMap\[ (\d+) \]/), count(/directionalShadowMap\[ (\d+) \]/), count(/sunShadowMap\[ (\d+) \]/)].join('/'),
                hash: hash(all),
              });
            } catch { /* census only */ }
            return link.apply(this, rest);
          };
          // Draw calls while a framebuffer other than the canvas is bound: shadow maps, PMREM.
          let offscreen = false;
          const bind = gl.bindFramebuffer;
          gl.bindFramebuffer = function (target, framebuffer) {
            const next = framebuffer !== null;
            if (next && !offscreen) stats.offscreenPasses++;
            offscreen = next;
            return bind.call(this, target, framebuffer);
          };
          for (const name of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
            const draw = gl[name];
            gl[name] = function (...rest) {
              stats.draws++;
              if (offscreen) stats.offscreenDraws++;
              return draw.apply(this, rest);
            };
          }
          for (const name of ['texImage2D', 'texSubImage2D', 'texStorage2D']) {
            const upload = gl[name];
            gl[name] = function (...rest) { stats.textureUploads++; return upload.apply(this, rest); };
          }
          const getContext = HTMLCanvasElement.prototype.getContext;
          HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
            if (/webgl/.test(type)) stats.contexts++;
            return getContext.call(this, type, ...rest);
          };
          // The view's diagnostic attributes, kept while a session runs: the canvas is gone when a
          // scenario ends.
          Object.defineProperty(window, '__canvasData', { value: {}, writable: true });
          setInterval(() => {
            const canvas = document.querySelector('canvas[data-robot-model]');
            if (canvas?.dataset.shadowFilter) window.__canvasData = { ...canvas.dataset };
          }, 500);
          try {
            new PerformanceObserver(list => {
              for (const entry of list.getEntries()) {
                stats.longTasks++;
                stats.longTaskMs += entry.duration;
                stats.longestTask = Math.max(stats.longestTask, entry.duration);
              }
            }).observe({ type: 'longtask', buffered: true });
          } catch { /* longtask not supported */ }
        });
        await page.goto(`${base}${query ? `?${query}` : ''}#/benchmark`);
        await page.waitForFunction(() => document.querySelector('#boot')?.hidden === true, null, { timeout: 180_000 });
        // The page's controls may sit in a folded menu: set them as a change of their value.
        await page.evaluate(values => {
          for (const [selector, value] of Object.entries(values)) {
            const select = document.querySelector(selector);
            select.value = value;
            select.dispatchEvent(new Event('change', { bubbles: true }));
          }
        }, { '[data-profile]': profile, '[data-bench-scenario]': scenario, '[data-bench-protocol]': protocol });
        const before = await page.evaluate(() => ({ ...window.__renderBench }));
        const started = Date.now();
        await page.evaluate(() => document.querySelector('[data-bench-run]').click());
        await page.waitForFunction(() => /terminé|arrêté|inconnue|Error/.test(document.querySelector('[data-bench-status]')?.textContent ?? ''), null, { timeout: 900_000 });
        const seconds = (Date.now() - started) / 1000;
        const after = await page.evaluate(() => ({ ...window.__renderBench }));
        const [download] = await Promise.all([page.waitForEvent('download'), page.evaluate(() => document.querySelector('[data-bench-json]').click())]);
        const report = JSON.parse(readFileSync(await download.path(), 'utf8'));
        const canvas = await page.evaluate(() => ({ ...window.__canvasData }));
        if (census) {
          const list = await page.evaluate(() => [...window.__programCensus]);
          const groups = new Map();
          for (const item of list) {
            const key = `lumières ${item.lights} · ombres ${item.shadows}`;
            const group = groups.get(key) ?? { programs: 0, first: item.ms, last: item.ms, types: new Map() };
            group.programs++;
            group.last = item.ms;
            group.types.set(item.type, (group.types.get(item.type) ?? 0) + 1);
            groups.set(key, group);
          }
          const distinct = new Set(list.map(item => item.hash)).size;
          console.log(`${scenario} ${profile} : ${list.length} programmes liés depuis l'ouverture de la page, ${distinct} sources distinctes (point/spot/dir/soleil)`);
          for (const [key, group] of groups) console.log(`  ${key} : ${group.programs} (de ${group.first} à ${group.last} ms) · ${[...group.types].map(([type, n]) => `${type} ${n}`).join(', ')}`);
          censusRows.push({ scenario, profile, linked: list.length, distinct, groups: [...groups].map(([key, group]) => ({ key, programs: group.programs, firstMs: group.first, lastMs: group.last, types: Object.fromEntries(group.types) })) });
        }
        const delta = Object.fromEntries(Object.keys(after).map(key => [key, key === 'longestTask' ? after[key] : after[key] - before[key]]));
        for (const run of report.runs) {
          rows.push({
            scenario, profile, run: run.run, scenes: report.scenes.join(' '), width: report.width, height: report.height,
            fps: run.fps, intervalP50: run.intervalP50, intervalP95: run.intervalP95, intervalMax: run.intervalMax, pauses: run.pauses,
            cpuP50: run.cpuP50, cpuP95: run.cpuP95, gpuP50: run.gpuP50, gpuP95: run.gpuP95,
            callsMax: run.callsMax, trianglesMax: run.trianglesMax, lostTicks: run.lostTicks,
            textureBytes: run.textureBytes, heapStartBytes: run.heapStartBytes, heapEndBytes: run.heapEndBytes,
            loadMsP50: run.loadMsP50, transitions: run.transitions,
            // Whole scenario (load, warm-up and measurement), per second of wall clock where it is a rate.
            programsLinked: delta.programs, contexts: after.contexts, longTasks: delta.longTasks, longTaskMs: Math.round(delta.longTaskMs),
            longestTaskMs: Math.round(delta.longestTask), offscreenDrawsPerSecond: Number((delta.offscreenDraws / seconds).toFixed(1)),
            offscreenPassesPerSecond: Number((delta.offscreenPasses / seconds).toFixed(1)), textureUploads: delta.textureUploads,
            adaptiveResolution: report.adaptiveResolution ?? false, renderScaleEnd: report.renderScaleEnd ?? 1, shadowFilter: canvas.shadowFilter ?? null,
            environmentMs: canvas.environmentMs === undefined ? null : canvas.environmentMs === 'shared' ? 'shared' : Number(canvas.environmentMs), shadowLights: canvas.shadowLights ?? null, lightsCulled: canvas.lightsCulled ?? null, gpuMemory: canvas.gpuMemory ?? null,
          });
          console.log(`${scenario} ${profile.padEnd(6)} ${String(run.fps).padStart(6)} img/s · p95 ${run.intervalP95} ms · CPU p50 ${run.cpuP50} ms · ${run.callsMax} appels · ${delta.programs} programmes · passes hors écran ${rows.at(-1).offscreenPassesPerSecond}/s`);
        }
        environment = { browser: report.browser, gpu: report.gpu, software: report.software, cores: report.cores, memoryGiB: report.memoryGiB, devicePixelRatio: report.devicePixelRatio };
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
const file = `docs/engine/data/render-bench${label === 'courant' ? '' : `-${label}`}.json`;
writeFileSync(file, JSON.stringify({
  label, date: new Date().toISOString(), commit, protocol, adaptive, bd: comic ?? 'réglage du jeu', viewport: '1280x720', qualification: 'NON QUALIFIÉ (rendu logiciel, sans tête)',
  environment, rows, ...(census ? { programCensus: censusRows } : {}),
}, null, 1) + '\n');
console.log(`→ ${file}`);
