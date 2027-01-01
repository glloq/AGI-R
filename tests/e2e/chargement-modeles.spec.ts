// Une partie n'est jamais jouée avec les remplaçants de ses modèles (CHARGEMENT-1).
import { expect, test } from '@playwright/test';

test('« Tester » attend R-01, sa camisole et le bras, même lents ou perdus une première fois', async ({ page }) => {
  let lost = 0;
  for (const file of ['r01-beta', 'r01-vest', 'agi-r-bras-pince']) {
    let first = true;
    await page.route(`**/${file}.glb`, async route => {
      if (first) {
        first = false;
        lost++;
        await route.abort();
        return;
      }
      await new Promise(resolve => setTimeout(resolve, 1200));
      await route.continue();
    });
  }
  await page.goto('./studio/?page=sandbox&scene=camisole');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-model', /./, { timeout: 45_000 });
  // At the first image: the real robot with its straitjacket, every object in its own shape.
  const first = await canvas.evaluate(element => ({ ...(element as HTMLCanvasElement).dataset }));
  expect(first.robotSkin).toBe('beta');
  expect(first.robotVest).toBe('true');
  expect(Number(first.importedModels)).toBeGreaterThanOrEqual(5);
  expect(lost).toBe(3);
});

test('R-01 introuvable : la partie s’ouvre quand même, avec le robot de secours', async ({ page }) => {
  await page.route('**/r01-beta.glb', route => route.fulfill({ status: 404 }));
  await page.goto('./studio/?page=sandbox&scene=camisole');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-model', 'lowpoly', { timeout: 45_000 });
  await expect(canvas).toHaveAttribute('data-robot-skin', 'lowpoly');
});
