// Planche de contrôle d'un GLB (modèle Blender) : node tools/robot-study/view-glb.mjs <fichier.glb> <sortie.png> [pieces|humanoide|tank|tank-bras]
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const [input, output, mode] = process.argv.slice(2);
const root = fileURLToPath(new URL('../..', import.meta.url));
const server = await createServer({ root, configFile: false, server: { port: 5198, strictPort: true }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ executablePath: process.env.AGI_R_CHROMIUM ?? undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
page.on('pageerror', error => { console.error(String(error)); process.exitCode = 1; });
await page.goto('http://localhost:5198/tools/robot-study/index.html');
await page.waitForFunction(() => typeof window.renderGlb === 'function');
const result = await page.evaluate(([base64, colourise, pose]) => window.renderGlb(base64, colourise, pose), [(await readFile(input)).toString('base64'), mode === 'pieces', ['humanoide', 'tank', 'tank-bras'].includes(mode) ? mode : null]);
await writeFile(output, Buffer.from(result.png.split(',')[1], 'base64'));
console.log(`taille (glTF x, y, z) : ${result.size.map(v => v.toFixed(2)).join(' × ')} ; ${result.triangles} triangles`);
if (result.glb) {
  await writeFile(output.replace(/\.png$/, '.glb'), Buffer.from(result.glb, 'base64'));
  console.log(JSON.stringify(result.report));
}
if (mode === 'pieces') for (const part of result.parts) console.log(part.colour, part.name, part.min.join(','), '→', part.max.join(','));
await browser.close();
await server.close();
