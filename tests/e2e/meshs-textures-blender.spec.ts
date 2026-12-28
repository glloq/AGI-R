// Un GLB de Blender ouvert pour être modifié garde ses images (docs/225) : elles rejoignent les
// images du Lab, se voient dans Meshs, partent dans le modèle publié et dans l'export Blender, et
// se retrouvent en rouvrant ce modèle dans un navigateur qui ne les a pas.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, test, type FileChooser, type Page } from '@playwright/test';

const box = fileURLToPath(new URL('../fixtures/models/caisse-blender.glb', import.meta.url));

interface GlbJson { materials: { name: string; alphaMode?: string; pbrMetallicRoughness: { baseColorTexture?: { index: number } } }[]; textures: { sampler: number }[]; samplers: { wrapS: number }[]; images?: { mimeType: string }[] }
const jsonOf = (bytes: Uint8Array) => {
  const view = new DataView(bytes.buffer, bytes.byteOffset);
  return JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + view.getUint32(12, true)))) as GlbJson;
};
const wrapOf = (json: GlbJson, name: string) => json.samplers[json.textures[json.materials.find(material => material.name === name)!.pbrMetallicRoughness.baseColorTexture!.index]!.sampler]!.wrapS;

const records = <T>(page: Page, store: string) => page.evaluate(name => new Promise<T[]>((resolve, reject) => {
  const request = indexedDB.open('agi-r-assets');
  request.onerror = () => reject(request.error);
  request.onsuccess = () => {
    const all = request.result.transaction(name).objectStore(name).getAll();
    all.onsuccess = async () => resolve(await Promise.all((all.result as { id: string; label: string; bytes: Blob }[]).map(async record => ({ id: record.id, label: record.label, bytes: [...new Uint8Array(await record.bytes.arrayBuffer())] }))) as T[]);
  };
}), store);

test('Meshs : un modèle de Blender garde ses images, jusque dans le modèle publié', async ({ page }) => {
  test.slow();
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?page=studio&scene=noir&edit=1&atelier=meshs');
  await page.locator('[data-mesh-welcome-close]').click();
  const message = page.locator('[data-mesh-message]');
  const open = async (file: Parameters<FileChooser['setFiles']>[0]) => {
    const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.locator('[data-mesh-import]').click()]);
    await chooser.setFiles(file);
  };
  await open(box);
  await expect(message).toContainText('3 zone(s) avec leur image');

  await page.locator('[data-mesh-mode="paint"]').click();
  const panels = page.locator('[data-mesh-material] [data-mesh-panel]');
  await expect(panels).toHaveCount(3);
  // 1 m par face à 512 px/m, jamais plus que l'image d'origine.
  await expect(panels.nth(0).locator('[data-mesh-panel-size]')).toHaveAttribute('data-mesh-panel-size', '256x256');
  await page.locator('[data-mesh-view]').focus();
  await page.keyboard.press('Home');
  await expect(page.locator('[data-mesh-material="0"] summary').first()).toContainText('▣');
  await page.screenshot({ path: test.info().outputPath('meshs-textures-blender.png') });

  const images = await records<{ id: string; label: string }>(page, 'textures');
  expect(images.map(image => image.label).sort()).toEqual(['carrelage', 'etiquette', 'grille']);

  // L'export pour Blender les emporte entières.
  const [download] = await Promise.all([page.waitForEvent('download'), page.locator('[data-mesh-export]').click()]);
  const exported = jsonOf(readFileSync(await download.path()));
  expect(exported.images).toHaveLength(3);
  expect(wrapOf(exported, 'Carrelage')).toBe(10497);

  await page.locator('[data-mesh-publish]').click();
  await expect(message).toContainText('3 image(s) de panneau', { timeout: 30_000 });
  const published = Uint8Array.from((await records<{ bytes: number[] }>(page, 'models')).at(-1)!.bytes);
  const json = jsonOf(published);
  expect(json.images!.map(image => image.mimeType)).toEqual(['image/webp', 'image/webp', 'image/webp']);
  expect(wrapOf(json, 'Etiquette')).toBe(33071);
  expect(wrapOf(json, 'Carrelage')).toBe(10497);
  expect(json.materials.find(material => material.name === 'Grille')!.alphaMode).toBe('MASK');

  // Les images perdues, le modèle publié les rend sous le même nom.
  await page.evaluate(() => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open('agi-r-assets');
    request.onsuccess = () => {
      const change = request.result.transaction('textures', 'readwrite');
      change.objectStore('textures').clear();
      change.oncomplete = () => resolve();
      change.onerror = () => reject(change.error);
    };
  }));
  await open({ name: 'publie.glb', mimeType: 'model/gltf-binary', buffer: Buffer.from(published) });
  await expect(message).toContainText('Image reprise du modèle, à sa taille en jeu : Etiquette, Carrelage, Grille.');
  const back = await records<{ id: string }>(page, 'textures');
  expect(back.map(image => image.id).sort()).toEqual(images.map(image => image.id).sort());
});
