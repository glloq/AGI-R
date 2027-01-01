// Un modèle à squelette et à relief sorti de Blender s'ouvre dans Meshs, se retouche, se règle et se
// republie avec ses os, ses animations et son relief (docs/225, ADR 0321).
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';

const arm = fileURLToPath(new URL('../fixtures/models/bras-blender.glb', import.meta.url));
interface GlbJson { skins?: { joints: number[] }[]; animations?: { name: string }[]; materials: { name: string; normalTexture?: { scale?: number } }[]; images?: { mimeType: string }[] }

/** Colours of the stored relief at nine places, whatever its size. */
const reliefAt = (page: Page) => page.evaluate(() => new Promise<number[]>((resolve, reject) => {
  const request = indexedDB.open('agi-r-assets');
  request.onerror = () => reject(request.error);
  request.onsuccess = () => {
    const all = request.result.transaction('textures').objectStore('textures').getAll();
    all.onsuccess = async () => {
      const record = (all.result as { label: string; bytes: Blob }[]).find(item => /rivets|relief/.test(item.label))!;
      const image = await createImageBitmap(record.bytes);
      const canvas = new OffscreenCanvas(image.width, image.height);
      const context = canvas.getContext('2d')!;
      context.drawImage(image, 0, 0);
      // The upper and the lower slope of a rivet: they swap if the image or its green is turned.
      resolve([0.0625, 0.1875].flatMap(v => [...context.getImageData(Math.floor(0.125 * image.width), Math.floor(v * image.height), 1, 1).data.slice(0, 3)]));
    };
  };
}));

test('Meshs : un modèle à squelette de Blender se modifie et garde ses os et son relief', async ({ page }) => {
  test.slow();
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?page=studio&scene=vide&edit=1&atelier=meshs');
  await page.locator('[data-mesh-welcome-close]').click();
  const message = page.locator('[data-mesh-message]');
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.locator('[data-mesh-import]').click()]);
  await chooser.setFiles(arm);
  await expect(message).toContainText('Squelette gardé (2 os, 2 animation(s))');
  await expect(message).toContainText('2 zone(s) avec leur relief');

  await page.locator('[data-mesh-mode="paint"]').click();
  await page.locator('[data-mesh-view]').focus();
  await page.keyboard.press('Home');
  const relief = page.locator('[data-mesh-material] [data-mesh-relief]');
  await expect(relief).toHaveCount(2);
  await relief.first().scrollIntoViewIfNeeded();
  await page.screenshot({ path: test.info().outputPath('relief.png') });
  await relief.first().locator('input[type="number"]').fill('2');
  await relief.first().locator('input[type="number"]').press('Enter');

  await page.locator('[data-mesh-mode="configure"]').click();
  const skin = page.locator('[data-mesh-skin]');
  await expect(skin).toContainText('Squelette (2 os)');
  const inputs = skin.locator('[data-mesh-skin-input]');
  await expect(inputs).toHaveCount(2);
  await inputs.first().selectOption('loop');
  await expect(inputs.first()).toHaveValue('loop');
  await page.screenshot({ path: test.info().outputPath('squelette.png') });

  await page.locator('[data-mesh-publish]').click();
  await expect(message).toContainText('image(s) de panneau', { timeout: 30_000 });
  const model = await page.evaluate(() => new Promise<{ manifest: { role: string; clips: { input: string }[] }; bytes: number[] }>((resolve, reject) => {
    const request = indexedDB.open('agi-r-assets');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const all = request.result.transaction('models').objectStore('models').getAll();
      all.onsuccess = async () => {
        const record = all.result.at(-1) as { manifest: never; bytes: Blob };
        resolve({ manifest: record.manifest, bytes: [...new Uint8Array(await record.bytes.arrayBuffer())] });
      };
    };
  }));
  const bytes = Uint8Array.from(model.bytes);
  const json = JSON.parse(new TextDecoder().decode(bytes.subarray(20, 20 + new DataView(bytes.buffer).getUint32(12, true)))) as GlbJson;
  expect(json.skins![0]!.joints).toHaveLength(2);
  expect(json.animations).toHaveLength(2);
  expect(json.materials.find(material => material.name === 'Bandes')!.normalTexture!.scale).toBeCloseTo(2);
  expect(json.images!.every(image => image.mimeType === 'image/webp')).toBe(true);
  expect(model.manifest.role).toBe('articulated');
  expect(model.manifest.clips.map(clip => clip.input)).toEqual(['loop', 'in']);

  // Les images perdues, le modèle publié rend son relief dans le bon sens.
  const before = await reliefAt(page);
  expect(before[1]! - before[4]!).toBeGreaterThan(60);
  await page.evaluate(() => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open('agi-r-assets');
    request.onsuccess = () => {
      const change = request.result.transaction('textures', 'readwrite');
      change.objectStore('textures').clear();
      change.oncomplete = () => resolve();
      change.onerror = () => reject(change.error);
    };
  }));
  const [again] = await Promise.all([page.waitForEvent('filechooser'), page.locator('[data-mesh-import]').click()]);
  await again.setFiles({ name: 'publie.glb', mimeType: 'model/gltf-binary', buffer: Buffer.from(bytes) });
  await expect(message).toContainText('Bandes (relief)');
  const after = await reliefAt(page);
  expect(after[1]! - after[4]!).toBeGreaterThan(40);
  expect(after[2]).toBeGreaterThan(150);

  // Posé, le modèle attend une commande comme tout modèle articulé.
  await page.locator('[data-mesh-place]').click();
  await expect(page.locator('[data-panel="right"], .inspector').filter({ hasText: 'Modèle articulé' }).first()).toBeVisible({ timeout: 20_000 });
});
