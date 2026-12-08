// Shader programs linked by a Lab scene until its progressive warm-up ends (ADR 0035), per
// graphics profile: how many, when, and for which light counts (docs/engine/04 § 5).
//
//   npm run build && node tools/engine-audit/warmup-census.mjs [label] [--scene showcase] [--profiles eco,normal,fluid]
//
// A count read before the warm-up ends depends on the frame rate (one material is compiled per
// painted frame): only the totals at « done » compare two profiles. Headless Chromium renders in
// software: the times are NON QUALIFIÉ, the counts do not depend on the hardware.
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
const scene = option('scene', 'showcase');
const profiles = option('profiles', 'eco,normal,fluid').split(',');
const port = Number(option('port', 4182));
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

const browser = await chromium.launch({ executablePath: process.env.AGI_R_CHROMIUM || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
fixedResolution(browser);
const rows = [];
try {
  for (const profile of profiles) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
    try {
      const page = await context.newPage();
      await page.addInitScript(value => {
        // The profile is chosen as soon as its menu exists, before the scene is loaded and its
        // session created: the session starts in this profile, as it does in the Benchmark page.
        const watch = new MutationObserver(() => {
          const select = document.querySelector('[data-profile]');
          if (!select) return;
          select.value = value;
          watch.disconnect();
        });
        watch.observe(document, { childList: true, subtree: true });
        const census = [];
        Object.defineProperty(window, '__programCensus', { value: census });
        const hash = text => { let h = 2166136261; for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619); return (h >>> 0).toString(16); };
        const gl = WebGL2RenderingContext.prototype;
        const link = gl.linkProgram;
        gl.linkProgram = function (...rest) {
          try {
            const all = (this.getAttachedShaders(rest[0]) ?? []).map(shader => this.getShaderSource(shader) ?? '').join('\n');
            const count = pattern => Number(pattern.exec(all)?.[1] ?? 0);
            census.push({
              ms: Math.round(performance.now()),
              type: /#define SHADER_TYPE (\w+)/.exec(all)?.[1] ?? '?',
              lights: [count(/pointLights\[ (\d+) \]/), count(/spotLights\[ (\d+) \]/), count(/directionalLights\[ (\d+) \]/), count(/sunLights\[ (\d+) \]/)].join('/'),
              shadows: [count(/pointShadowMap\[ (\d+) \]/), count(/spotShadowMap\[ (\d+) \]/), count(/directionalShadowMap\[ (\d+) \]/), count(/sunShadowMap\[ (\d+) \]/)].join('/'),
              hash: hash(all),
            });
          } catch { /* census only */ }
          return link.apply(this, rest);
        };
      }, profile);
      await page.goto(`${base}?page=studio&scene=${scene}`);
      await page.waitForSelector('canvas[data-robot-model]', { timeout: 180_000 });
      const started = await page.evaluate(() => document.querySelector('[data-profile]').value);
      if (started !== profile) throw new Error(`Profil ${started} au lieu de ${profile}.`);
      await page.waitForFunction(() => document.querySelector('canvas[data-robot-model]')?.dataset.shaderWarmup === 'done', null, { timeout: 600_000 });
      const done = await page.evaluate(() => Math.round(performance.now()));
      const list = await page.evaluate(() => [...window.__programCensus]);
      const groups = new Map();
      // A source already linked once: the same shader under another cache key of Three.js.
      const seen = new Set();
      for (const item of list) {
        const key = `${item.lights} · ${item.shadows}`;
        const group = groups.get(key) ?? { programs: 0, repeated: 0, firstMs: item.ms, lastMs: item.ms, types: {} };
        group.programs++;
        if (seen.has(item.hash)) {
          group.repeated++;
          group.types[item.type] = (group.types[item.type] ?? 0) + 1;
        }
        seen.add(item.hash);
        group.lastMs = item.ms;
        groups.set(key, group);
      }
      const distinct = new Set(list.map(item => item.hash)).size;
      const row = { scene, profile, linked: list.length, distinctSources: distinct, lastLinkMs: list.at(-1)?.ms ?? null, readMs: done, groups: [...groups].map(([lights, group]) => ({ lights, ...group })) };
      rows.push(row);
      console.log(`${scene} ${profile.padEnd(6)} : ${row.linked} programmes liés, ${distinct} sources distinctes, dernier à ${row.lastLinkMs} ms`);
      for (const group of row.groups) console.log(`   lumières point/spot/dir/soleil ${group.lights} (ombres) : ${group.programs} programmes dont ${group.repeated} de source déjà liée ${JSON.stringify(group.types)}, de ${group.firstMs} à ${group.lastMs} ms`);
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
const file = `docs/engine/data/warmup-census${label === 'courant' ? '' : `-${label}`}.json`;
writeFileSync(file, JSON.stringify({ label, date: new Date().toISOString(), commit, qualification: 'NON QUALIFIÉ pour les temps (rendu logiciel, sans tête)', rows }, null, 1) + '\n');
console.log(`→ ${file}`);
