// Lot BUGS-1 (greg 2026-12-16) : déplacer le départ du robot dans le Lab ne recharge plus la vue 3D
// et ne déplace plus la caméra de travail (avant : nouvelle vue, caméra recentrée sur la salle).
import { expect, test } from '@playwright/test';

test('déplacer le départ du robot garde la même vue et la caméra', async ({ page }) => {
  await page.goto('./?page=studio&scene=noir');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('button', { name: 'Nouvelle scène' }).click();
  await page.locator('[data-new-template]').evaluate(details => { (details as HTMLDetailsElement).open = true; });
  await page.getByLabel(/^Modèle de salle/).selectOption('optics-lab');
  await page.getByRole('button', { name: 'Créer et éditer' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Laboratoire optique');
  // Plan view: the screen maps the floor.
  await page.locator('[data-view="plan"]').click();
  const box = (await canvas.boundingBox())!;
  await canvas.click({ position: { x: box.width * 0.5, y: box.height * 0.6 } });
  await canvas.evaluate(element => { (element as HTMLCanvasElement & { keptView?: boolean }).keptView = true; });
  const before = await canvas.getAttribute('data-robot-position');
  const orbit = await canvas.getAttribute('data-orbit-pitch');
  await page.getByRole('tab', { name: 'Arborescence' }).click();
  await page.locator('[data-tree-item="robot"] > .scene-tree-row').click();
  await page.locator('[data-robot-settings] [data-robot-place]').click();
  await expect(canvas).toHaveAttribute('data-studio-tool', 'spawn');
  await canvas.click({ position: { x: box.width * 0.35, y: box.height * 0.7 } });
  await expect.poll(() => canvas.getAttribute('data-robot-position')).not.toBe(before);
  // The same picture (no new view) and the camera where it was.
  expect(await page.locator('canvas[data-robot-model]').evaluate(element => (element as HTMLCanvasElement & { keptView?: boolean }).keptView === true)).toBe(true);
  expect(await canvas.getAttribute('data-orbit-pitch')).toBe(orbit);
});
