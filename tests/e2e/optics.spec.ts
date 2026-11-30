// Optique, photo et projection.
import { expect, test } from '@playwright/test';
import { east, west, face, approachPrompt } from './helpers';

test('vise le détecteur avec un miroir même en profil économique', async ({ page }) => {
  await page.goto('./#/lab');
  await page.getByLabel('Scène', { exact: true }).selectOption('optics');
  await page.locator('[data-profile]').selectOption('eco');
  await expect(page.locator('[data-status]')).toContainText('Manivelle');
  await page.locator('canvas[data-robot-model]').focus();
  await page.keyboard.press('e');
  await expect(page.locator('[data-trace]')).toContainText('receiver · actif');
  await expect(page.locator('[data-trace]')).toContainText('indicator · actif');
  await page.keyboard.press('e');
  await expect(page.locator('[data-trace]')).toContainText('receiver · inactif');
});

test('lève l’obturateur pour activer le détecteur', async ({ page }) => {
  await page.goto('./#/lab?scene=shutter');
  const trace = page.locator('[data-trace]');
  await page.locator('canvas[data-robot-model]').focus();
  await approachPrompt(page, west, 'Alimentation du projecteur');
  await page.keyboard.press('e');
  await expect(trace).toContainText('power · actif');
  await expect(trace).not.toContainText('receiver · actif');
  await approachPrompt(page, east, 'Manivelle de l’obturateur');
  await page.keyboard.press('e');
  await expect(trace).toContainText('receiver · actif');
});

test('insère et retire un filtre coloré, même en profil économique', async ({ page }) => {
  await page.goto('./#/lab?scene=filter');
  await page.locator('[data-profile]').selectOption('eco');
  const canvas = page.locator('canvas[data-robot-model]');
  const status = page.locator('[data-status]');
  const trace = page.locator('[data-trace]');
  await expect(status).toContainText('Filtre rouge');
  await canvas.focus();
  await page.keyboard.press('e');
  await page.keyboard.down('w');
  await expect(status).toContainText('Support du filtre');
  await page.keyboard.up('w');
  await page.keyboard.press('e');
  await expect(trace).toContainText('filter-1-indicator · actif');
  await page.keyboard.press('e');
  await expect(trace).toContainText('filter-1-indicator · inactif');
});

test('règle le spectre d’un détecteur du banc optique depuis Studio', async ({ page }) => {
  await page.goto('./?page=atelier');
  await page.getByText('Fichiers, JSON et catalogue', { exact: true }).click();
  await page.getByRole('button', { name: 'Créer la salle fermée' }).click();
  await page.getByLabel('Prefab', { exact: true }).selectOption('filter');
  await page.getByRole('button', { name: 'Insérer le prefab câblé ou décoratif' }).click();
  await page.getByLabel('Entité', { exact: true }).selectOption('filter-1-receiver');
  const spectrum = page.getByLabel('Spectre lumineux', { exact: true });
  await expect(spectrum).toHaveValue('red');
  await spectrum.selectOption('blue');
  await page.getByRole('button', { name: 'Appliquer les paramètres' }).click();
  await expect(page.getByLabel('Salle JSON v4')).toHaveValue(/"spectrum": "blue"/);
  await page.getByRole('button', { name: 'Annuler', exact: true }).click();
  await expect(spectrum).toHaveValue('red');
});

test('incline le miroir et éclaire le détecteur en hauteur en profil économique', async ({ page }) => {
  await page.goto('./#/lab?scene=vertical-light');
  await page.locator('[data-profile]').selectOption('eco');
  await expect(page.locator('[data-status]')).toContainText('Manivelle d’inclinaison');
  await page.locator('canvas[data-robot-model]').focus();
  await page.keyboard.press('e');
  const trace = page.locator('[data-trace]');
  await expect(trace).toContainText('receiver · actif');
  await page.keyboard.press('e');
  await expect(trace).toContainText('receiver · inactif');
});

test('cadre depuis le R-01, prend une vraie photo et la projette sur une surface', async ({ page }) => {
  const gpuErrors: string[] = [];
  page.on('console', message => {
    if (message.type() === 'error' && /WebGLProgram|shader/i.test(message.text())) gpuErrors.push(message.text());
  });
  await page.addInitScript(() => {
    const draw = CanvasRenderingContext2D.prototype.putImageData;
    Object.defineProperty(CanvasRenderingContext2D.prototype, 'putImageData', {
      value: function (this: CanvasRenderingContext2D, image: ImageData, ...args: unknown[]) {
        Reflect.apply(draw, this, [image, ...args]);
        const pixels = image.data;
        const distinct = new Set<number>();
        for (let i = 0; i < pixels.length; i += 256) {
          distinct.add(pixels[i]! * 65536 + pixels[i + 1]! * 256 + pixels[i + 2]!);
        }
        document.documentElement.dataset.photoPixels = String(distinct.size > 8);
      },
    });
  });
  await page.goto('./#/lab');
  const canvas = page.locator('canvas[data-robot-model]');
  await canvas.focus();
  await page.keyboard.press('KeyQ');
  await expect(canvas).toHaveAttribute('data-view-mode', 'robot');
  await page.keyboard.press('+');
  await expect(canvas).toHaveAttribute('data-view-zoom', '49');
  await canvas.dispatchEvent('keydown', { key: '&' });
  await expect(canvas).toHaveAttribute('data-head-height', '0.02');
  await canvas.dispatchEvent('keydown', { key: 'é' });
  await expect(canvas).toHaveAttribute('data-head-height', '0.00');
  await canvas.dispatchEvent('keydown', { key: '"' });
  await expect(canvas).toHaveAttribute('data-head-yaw', '-0.12');
  await canvas.dispatchEvent('keydown', { key: "'" });
  await expect(canvas).toHaveAttribute('data-head-yaw', '0.00');
  await page.keyboard.press('e');
  await expect(canvas).toHaveAttribute('data-photos', '1');
  await expect(page.locator('html')).toHaveAttribute('data-photo-pixels', 'true');
  await expect(page.getByRole('img', { name: 'Dernière photo du robot' })).toBeVisible();
  // Text overlays (HUD cadence, status) change between frames and are not part of the projection.
  const overlays = { mask: [page.locator('[data-hud]'), page.locator('[data-status]')] };
  const baseline = await canvas.screenshot(overlays);
  await page.keyboard.press('p');
  await expect(canvas).toHaveAttribute('data-projection', 'visible');
  const lit = await canvas.screenshot(overlays);
  const pixels = await page.evaluate(async ([before, after]) => {
    async function decode(base64: string) {
      const response = await fetch(`data:image/png;base64,${base64}`);
      const image = await createImageBitmap(await response.blob());
      const buffer = new OffscreenCanvas(image.width, image.height);
      const context = buffer.getContext('2d')!;
      context.drawImage(image, 0, 0);
      image.close();
      return context.getImageData(0, 0, buffer.width, buffer.height).data;
    }
    const [unlit, projected] = await Promise.all([decode(before!), decode(after!)]);
    let brighter = 0;
    let darker = 0;
    for (let i = 0; i < unlit.length; i += 4) {
      const delta = projected[i]! + projected[i + 1]! + projected[i + 2]!
        - unlit[i]! - unlit[i + 1]! - unlit[i + 2]!;
      if (delta > 12) brighter++;
      if (delta < -12) darker++;
    }
    return { brighter, darker };
  }, [baseline.toString('base64'), lit.toString('base64')]);
  expect(pixels.brighter).toBeGreaterThan(100);
  expect(pixels.darker).toBeLessThan(pixels.brighter / 10);
  await page.keyboard.press('KeyQ');
  await expect(canvas).toHaveAttribute('data-view-mode', 'orbit');
  await expect(canvas).toHaveAttribute('data-projection', 'visible');
  // Fixed throw ratio: backing away from the surface enlarges the picture, never clipped to it.
  const near = Number(await canvas.getAttribute('data-projection-width'));
  expect(near).toBeGreaterThan(0.3);
  await page.keyboard.down('s');
  await expect.poll(async () => Number(await canvas.getAttribute('data-projection-width'))).toBeGreaterThan(near + 0.2);
  await page.keyboard.up('s');
  await page.keyboard.press('p');
  await expect(canvas).toHaveAttribute('data-projection', 'off');
  expect(gpuErrors).toEqual([]);
});

test('ouvre la porte avec une photo de l’indice projetée sur le lecteur', async ({ page }) => {
  await page.goto('./#/lab?scene=photo-lock');
  await page.locator('[data-profile]').selectOption('eco');
  const canvas = page.locator('canvas[data-robot-model]');
  await canvas.focus();
  await page.keyboard.press('KeyQ');
  await expect(canvas).toHaveAttribute('data-view-mode', 'robot');
  await page.keyboard.press('e');
  await expect(canvas).toHaveAttribute('data-photos', '1');
  await page.keyboard.press('KeyQ');
  await expect(canvas).toHaveAttribute('data-view-mode', 'orbit');
  await face(page, east);
  await page.keyboard.press('p');
  await expect(page.locator('[data-trace]')).toContainText('photo-lock-1-door · actif');
  await expect(canvas).toHaveAttribute('data-projection', 'visible');
  await page.keyboard.press('p');
  await expect(page.locator('[data-trace]')).not.toContainText('photo-lock-1-door · inactif');
});

test('compose deux grilles sur la photo et conserve le cap en reculant', async ({ page }) => {
  await page.goto('./#/lab?scene=moire');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(page.locator('[data-status]')).toContainText('Molette de grille');
  await canvas.focus();
  await page.keyboard.press('e');
  await expect(page.locator('[data-trace]')).toContainText('moire-1-crank · 0.39 rad');
  await page.keyboard.press('KeyQ');
  await expect(canvas).toHaveAttribute('data-view-mode', 'robot');
  await page.keyboard.press('e');
  await expect(canvas).toHaveAttribute('data-photos', '1');
  await page.keyboard.press('KeyQ');
  await expect(canvas).toHaveAttribute('data-view-mode', 'orbit');
  await face(page, east);
  const headingBeforeReverse = await canvas.getAttribute('data-robot-heading');
  await page.keyboard.down('s');
  await page.waitForTimeout(130);
  await page.keyboard.up('s');
  await expect(canvas).toHaveAttribute('data-robot-heading', headingBeforeReverse!);
  await page.keyboard.press('p');
  await expect(canvas).toHaveAttribute('data-projection-mode', 'moire');
  await expect(page.locator('[data-trace]')).toContainText('moire-1-door · actif');
});

test('superpose la photo et la trame du lecteur puis saisit le chiffre au terminal', async ({ page }) => {
  await page.goto('./#/lab?scene=cipher');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(page.locator('[data-status]')).toContainText('Molette des trames');
  await canvas.focus();
  await page.keyboard.press('e');
  await page.keyboard.press('KeyQ');
  await expect(canvas).toHaveAttribute('data-view-mode', 'robot');
  await page.keyboard.press('e');
  await expect(canvas).toHaveAttribute('data-photos', '1');
  await page.keyboard.press('KeyQ');
  await expect(canvas).toHaveAttribute('data-view-mode', 'orbit');
  await face(page, east);
  await page.keyboard.press('p');
  await expect(canvas).toHaveAttribute('data-projection-mode', 'cipher');
  const trace = page.locator('[data-trace]');
  await expect(trace).toContainText('cipher-1-reader · actif');
  await expect(trace).not.toContainText('cipher-1-door · actif');
  await page.keyboard.press('p');
  await approachPrompt(page, Math.PI / 5, 'Terminal du chiffre');
  await page.keyboard.press('e');
  const dialog = page.getByRole('dialog', { name: 'Terminal du chiffre' });
  await dialog.getByLabel('Réponse').fill('4');
  await dialog.getByRole('button', { name: 'Valider' }).click();
  await expect(dialog.getByRole('status')).toHaveText('Réponse acceptée.');
  await page.keyboard.press('Escape');
  await expect(trace).toContainText('cipher-1-door · actif');
});

test('saisit, oriente et pose un miroir avec la pince du R-01', async ({ page }) => {
  await page.goto('./#/lab?scene=grip');
  const canvas = page.locator('canvas[data-robot-model]');
  const status = page.locator('[data-status]');
  const trace = page.locator('[data-trace]');
  await canvas.focus();
  await page.keyboard.press('g');
  await expect(status).toContainText('Pince : Miroir mobile (0°)');
  for (let step = 0; step < 3; step++) await page.keyboard.press('t');
  await expect(status).toContainText('Miroir mobile (45°)');
  await expect(trace).not.toContainText('grip-receiver · actif');
  await page.keyboard.press('g');
  await expect(status).toContainText('Objet posé');
  await expect(trace).toContainText('grip-receiver · actif');
});
