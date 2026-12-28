// CONSTRUIRE-2 (notes 77 et 78 de greg) : « Nouveau niveau » compacte, styles en boutons, plan dessous.
import { expect, test } from '@playwright/test';
import { hooks } from './ui';

test('« Nouveau niveau » : un style choisi montre son plan, se crée, puis ses pièces se modifient dans la vue 3D', async ({ page }) => {
  await page.goto('./?page=studio&scene=noir');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await page.locator(hooks.open.nouvelleScene).click();
  const dialog = page.locator(hooks.dialog.nouvelleScene);
  // Compact: the room models stay folded; the first style is drawn.
  await expect(dialog.getByLabel(/^Modèle de niveau/)).toBeHidden();
  await expect(dialog.locator('[data-plan-preview-rooms]')).toHaveAttribute('data-plan-preview-rooms', '1');
  await expect(dialog.locator('[data-new-style="small"]')).toHaveAttribute('aria-pressed', 'true');

  await dialog.getByRole('button', { name: 'Deux étages' }).click();
  await expect(dialog.locator('[data-plan-preview-rooms]')).toHaveAttribute('data-plan-preview-rooms', '2');
  await expect(dialog.locator('.plan-preview-stairs')).toHaveCount(1);
  await dialog.getByRole('button', { name: 'Avec un conduit' }).click();
  await expect(dialog.locator('.plan-preview-duct')).toHaveCount(1);
  await expect(dialog.locator('[data-new-summary]')).toContainText('conduit');
  await dialog.getByRole('button', { name: 'Créer ce niveau' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Avec un conduit');
  await expect(page.locator('[data-sandbox-editor]')).toBeVisible();

  // « Créer et modifier les pièces » : the chosen style built, the tool « Pièces » open in the 3D view (FINITION-10).
  await page.locator(hooks.open.nouvelleScene).click();
  await dialog.getByRole('button', { name: 'Deux pièces et une porte' }).click();
  await dialog.locator('[data-new-rooms]').click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Deux pièces et une porte');
  await expect(page.locator(hooks.dialog.plan)).toBeHidden();
  await expect(page.locator('[data-room-tool]')).toBeVisible();
});
