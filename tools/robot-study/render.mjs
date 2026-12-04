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
const only = process.argv.slice(2);

const server = await createServer({ root, configFile: false, server: { port: 5199, strictPort: true }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ executablePath: process.env.AGI_R_CHROMIUM ?? undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
page.on('pageerror', error => { console.error(String(error)); process.exitCode = 1; });
await mkdir(out, { recursive: true });
for (const [sheet, design] of jobs) {
  const name = design ? `${sheet}-${design}` : sheet;
  if (only.length && !only.some(o => name.startsWith(o))) continue;
  await page.goto(`http://localhost:5199/tools/robot-study/index.html?sheet=${sheet}&design=${design}`);
  await page.waitForFunction(() => document.title === 'prêt', null, { timeout: 180000 });
  const data = await page.evaluate(() => document.getElementById('out').toDataURL('image/png'));
  await writeFile(`${out}${name}.png`, Buffer.from(data.split(',')[1], 'base64'));
  console.log(name);
}
await browser.close();
await server.close();
