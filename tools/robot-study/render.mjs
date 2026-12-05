// Génère les planches PNG de l'étude dans docs/assets/robot-study/.
// Usage : node tools/robot-study/render.mjs [planche…]   (Chromium de Playwright, rendu logiciel accepté)
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const root = fileURLToPath(new URL('../..', import.meta.url));
const out = `${root}docs/assets/robot-study/`;
const jobs = [];
for (const design of ['A', 'B', 'C']) for (const sheet of ['evolution', 'planche', 'bras', 'jambes']) jobs.push([sheet, design]);
jobs.push(['comparatif', ''], ['lisibilite', '']);
// Mélanges A × B (2026-12-04).
for (const design of ['AB1', 'AB2', 'AB3']) for (const sheet of ['evolution', 'planche', 'bras', 'jambes']) jobs.push([sheet, design]);
jobs.push(['comparatif', '', 'mix'], ['lisibilite', '', 'mix']);
// Rig R2 (2e retour du 2026-12-04).
for (const design of ['R2', 'R2o']) for (const sheet of ['evolution', 'planche', 'bras', 'jambes']) jobs.push([sheet, design]);
jobs.push(['epaule', 'R2'], ['coude', 'R2']);
jobs.push(['comparatif', '', 'r2'], ['lisibilite', '', 'r2']);
const only = process.argv.slice(2);

const server = await createServer({ root, configFile: false, server: { port: 5199, strictPort: true }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ executablePath: process.env.AGI_R_CHROMIUM ?? undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
page.on('console', message => { if (message.type() === 'error' && !message.text().includes('404')) console.error(message.text()); });
page.on('pageerror', error => { console.error(String(error)); process.exitCode = 1; });
await mkdir(out, { recursive: true });
for (const [sheet, design, set] of jobs) {
  const name = design ? `${sheet}-${design}` : set ? `${sheet}-${set}` : sheet;
  if (only.length && !only.some(o => name.includes(o))) continue;
  await page.goto(`http://localhost:5199/tools/robot-study/index.html?sheet=${sheet}&design=${design}${set ? `&set=${set}` : ''}`);
  await page.waitForFunction(() => document.title === 'prêt', null, { timeout: Number(process.env.SHEET_TIMEOUT ?? 180000) });
  const data = await page.evaluate(() => document.getElementById('out').toDataURL('image/png'));
  await writeFile(`${out}${name}.png`, Buffer.from(data.split(',')[1], 'base64'));
  console.log(name);
}
// Bases pour Blender (docs/41 § Blender) : même hiérarchie, deux poses.
if (!only.length || only.includes('glb')) {
  await page.goto('http://localhost:5199/tools/robot-study/index.html');
  await page.waitForFunction(() => typeof window.exportGlb === 'function');
  for (const [file, pose] of [['r2-char', { head: 'up' }], ['r2-humanoide', { legs: 'stand', arms: 'down' }]]) {
    const base64 = await page.evaluate(([design, p]) => window.exportGlb(design, p), ['R2', pose]);
    await writeFile(`${out}${file}.glb`, Buffer.from(base64, 'base64'));
    console.log(`${file}.glb`);
  }
}
await browser.close();
await server.close();
