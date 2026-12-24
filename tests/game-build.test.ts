// Lot OPTIM-7 (docs/153) : ce que le build du jeu retire. Un fichier par objet du kit, qui dessine
// exactement l'objet du lot ; des styles sans ceux du Lab, mais avec tous ceux du jeu.
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import typescript from 'typescript';
import { build } from 'vite';
import { expect, it } from 'vitest';
import { type KitAssetId, kitAssetIds } from '../src/content/asset-kit';
import { kitAssets } from '../src/content/kit-catalog';
import { kitBuilders } from '../src/rendering/kit/assets';
import { loadAllKitAssets } from '../src/rendering/kit/decor-lots';
import { Mesher } from '../src/rendering/kit/mesher';
import type { Builder } from '../src/rendering/kit/parts';
import { kitRigs } from '../src/rendering/kit/rigs';
import { cssForGame, gameSources } from '../tools/game-css';
import { kitObjects, kitObjectsPlugin } from '../tools/kit-objects';

const folder = 'src/rendering/kit';
const objects = kitObjects(typescript, folder);

it('chaque objet du kit a son fichier', () => {
  expect([...objects.keys(), 'block'].sort()).toEqual([...kitAssetIds].sort());
});

it('le fichier d’un objet le dessine comme son lot, avec ses pièces mobiles', async () => {
  const outDir = mkdtempSync(join(tmpdir(), 'agi-r-kit-'));
  try {
    await build({
      configFile: false, logLevel: 'error', plugins: [kitObjectsPlugin(process.cwd())],
      build: { ssr: true, outDir, emptyOutDir: true, minify: false, rollupOptions: { input: `${folder}/mesher.ts` } },
      ssr: { noExternal: true },
    });
    const kit = join(outDir, 'assets', readdirSync(join(outDir, 'assets')).find(name => name.startsWith('kit-'))!);
    await loadAllKitAssets();
    const drawn = (builder: Builder, id: KitAssetId) => {
      const parts = { body: new Mesher(), light: new Mesher(), turn: new Mesher() };
      builder(parts, { size: [...kitAssets[id].size], color: '#808080' });
      return Object.values(parts).map(({ positions, colors }) => [[...positions], [...colors]]);
    };
    for (const id of objects.keys() as Iterable<KitAssetId>) {
      const alone = await import(/* @vite-ignore */ pathToFileURL(join(kit, `${id}.js`)).href) as { builder: Builder; rig?: unknown };
      expect(drawn(alone.builder, id), id).toEqual(drawn(kitBuilders[id], id));
      expect(typeof alone.rig, id).toBe(typeof kitRigs[id]);
    }
  } finally {
    rmSync(outDir, { recursive: true, force: true });
  }
}, 120_000);

it('retire une règle du Lab, garde ce que le jeu écrit, même par morceaux', () => {
  const css = '.a,.lab-only{color:red}.lab-only{x:y}@media (width<9px){.lab-only b{x:y}.row-3{x:y}}:not(.lab-only)>i{x:y}[data-some-thing]{x:y}@keyframes k{to{x:y}}';
  const kept = cssForGame(css, 'a `row-${n}` dataset.someThing').replace(/\n/g, '');
  expect(kept).toBe('.a{color:red}@media (width<9px){.row-3{x:y}}:not(.lab-only)>i{x:y}[data-some-thing]{x:y}@keyframes k{to{x:y}}');
});

it('le jeu garde les styles de ses écrans et perd ceux du Studio', () => {
  const css = cssForGame(readFileSync('src/style.css', 'utf8'), gameSources('.'));
  expect(css).toMatch(/\.focus-panel/);
  expect(css).not.toMatch(/\.studio-body|\.floor-plan-grid|\.scene-tree-row/);
});
