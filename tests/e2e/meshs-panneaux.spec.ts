// Panneaux image ou texte des assemblages (lot MR-6, docs/59 § 10) : un panneau texte et un
// panneau image ajoutés depuis la bibliothèque, réglés dans Apparence (texte, netteté), puis
// publiés : les images sont dessinées à leur taille en jeu et écrites dans le GLB (WebP, PNG).
import { expect, test } from '@playwright/test';
import { showMeshControl } from './helpers';
import { fileURLToPath } from 'node:url';

const poster = fileURLToPath(new URL('../fixtures/images/affiche.png', import.meta.url));

test('Meshs › Panneaux : texte et image à la taille en jeu, publiés dans le modèle', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?page=studio&scene=noir&edit=1&atelier=meshs');
  await expect(page.locator('[data-mesh-welcome]')).toBeVisible();
  await page.locator('[data-mesh-welcome-close]').click();
  await showMeshControl(page, page.locator('[data-mesh-search]'));
  await page.locator('[data-mesh-search]').fill('panneau');
  await expect(page.locator('[data-mesh-results] [data-mesh-panel="text"]')).toBeVisible();
  await showMeshControl(page, page.locator('[data-mesh-results] [data-mesh-panel="text"]'));
  await page.locator('[data-mesh-results] [data-mesh-panel="text"]').click();
  await expect(page.locator('[data-mesh-message]')).toContainText('Panneau texte');

  // Apparence: the panel's zone shows its text, its sharpness and its size in the game.
  await page.locator('[data-mesh-mode="paint"]').click();
  const panel = page.locator('[data-mesh-panel="1"]');
  await expect(panel).toBeVisible();
  await expect(panel.locator('[data-mesh-panel-size]')).toHaveAttribute('data-mesh-panel-size', '205x102');
  await panel.locator('[data-mesh-panel-text]').fill('SORTIE DE SECOURS');
  await panel.locator('[data-mesh-panel-text]').blur();
  await expect(page.locator('[data-mesh-panel-text="1"]')).toHaveValue('SORTIE DE SECOURS');
  await page.locator('[data-mesh-panel-density="1"]').selectOption('light');
  await expect(page.locator('[data-mesh-panel="1"] [data-mesh-panel-size]')).toHaveAttribute('data-mesh-panel-size', '102x51');
  await expect(page.locator('[data-mesh-fact="game-pictures"]')).toContainText('1 ·');

  // An image panel: imported into the Lab's images, placed at its proportions (one metre).
  await page.locator('[data-mesh-mode="assemble"]').click();
  await showMeshControl(page, page.locator('[data-mesh-search]'));
  await page.locator('[data-mesh-search]').fill('panneau image');
  await showMeshControl(page, page.locator('[data-mesh-results] [data-mesh-panel="image"]'));
  await page.locator('[data-mesh-results] [data-mesh-panel="image"]').click();
  await expect(page.locator('[data-mesh-pick-image]')).toBeVisible();
  await page.locator('[data-mesh-pick-file]').setInputFiles(poster);
  await expect(page.locator('[data-mesh-pick-image]')).toHaveCount(0);
  await expect(page.locator('[data-mesh-message]')).toContainText('Panneau affiche');
  await page.locator('[data-mesh-mode="paint"]').click();
  await expect(page.locator('[data-mesh-panel="2"] [data-mesh-panel-size]')).toHaveAttribute('data-mesh-panel-size', '256x256');
  await page.locator('[data-mesh-view]').focus();
  await page.keyboard.press('Home');
  await page.screenshot({ path: test.info().outputPath('meshs-panneaux.png') });

  // Published: both pictures drawn at their game size, the image in WebP inside the GLB.
  await page.locator('[data-mesh-save]').click();
  await expect(page.locator('[data-mesh-message]')).toContainText('révision 1');
  await page.locator('[data-mesh-publish]').click();
  await expect(page.locator('[data-mesh-message]')).toContainText('2 image(s) de panneau (102×51, 256×256 px)', { timeout: 30_000 });
  const extensions = await page.evaluate(() => new Promise<string[]>((resolve, reject) => {
    const request = indexedDB.open('agi-r-assets');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const all = request.result.transaction('models').objectStore('models').getAll();
      all.onsuccess = async () => {
        const record = (all.result as { bytes: Blob }[]).at(-1)!;
        const bytes = new Uint8Array(await record.bytes.arrayBuffer());
        const length = new DataView(bytes.buffer).getUint32(12, true);
        const json = JSON.parse(new TextDecoder().decode(bytes.slice(20, 20 + length))) as { extensionsUsed?: string[]; images?: { mimeType: string }[] };
        resolve([...(json.extensionsUsed ?? []), ...(json.images ?? []).map(image => image.mimeType)]);
      };
    };
  }));
  expect(extensions).toContain('EXT_texture_webp');
  expect(extensions).toContain('image/webp');
  expect(extensions).toContain('image/png');
});

test('Meshs › Panneaux : une affiche du jeu, sans import, à sa taille en jeu', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?page=studio&scene=noir&edit=1&atelier=meshs');
  await page.locator('[data-mesh-welcome-close]').click();
  await showMeshControl(page, page.locator('[data-mesh-search]'));
  await page.locator('[data-mesh-search]').fill('panneau image');
  await showMeshControl(page, page.locator('[data-mesh-results] [data-mesh-panel="image"]'));
  await page.locator('[data-mesh-results] [data-mesh-panel="image"]').click();
  const poster = page.locator('[data-mesh-pick-posters] [data-mesh-pick-texture="img-poster-agir-logique"]');
  await expect(poster).toBeVisible();
  // The thumbnail is the game's own file, loaded on demand.
  await expect(poster.locator('img')).toHaveJSProperty('complete', true);
  expect(await poster.locator('img').evaluate(image => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
  await poster.click();
  await expect(page.locator('[data-mesh-message]')).toContainText('Panneau logique');
  await page.locator('[data-mesh-mode="paint"]').click();
  // 1 m wide, 256 px/m, never beyond the poster's own pixels.
  await expect(page.locator('[data-mesh-panel="1"] [data-mesh-panel-size]')).toHaveAttribute('data-mesh-panel-size', /^25[0-6]x25[0-6]$/);
});
