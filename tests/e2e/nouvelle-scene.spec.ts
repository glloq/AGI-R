// CONSTRUIRE-2 (notes 77 et 78 de greg) : « Nouvelle scène » compacte, styles en boutons, plan dessous.
import { expect, test } from '@playwright/test';

test('« Nouvelle scène » : un style choisi montre son plan, se crée ou s’ouvre dans le plan 2D', async ({ page }) => {
  await page.goto('./?page=studio&scene=noir');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('button', { name: 'Nouvelle scène' }).click();
  const dialog = page.getByRole('dialog', { name: 'Nouvelle scène' });
  // Compact: the room models stay folded; the first style is drawn.
  await expect(dialog.getByLabel(/^Modèle de salle/)).toBeHidden();
  await expect(dialog.locator('[data-plan-preview-rooms]')).toHaveAttribute('data-plan-preview-rooms', '1');
  await expect(dialog.locator('[data-new-style="small"]')).toHaveAttribute('aria-pressed', 'true');

  await dialog.getByRole('button', { name: 'Deux étages' }).click();
  await expect(dialog.locator('[data-plan-preview-rooms]')).toHaveAttribute('data-plan-preview-rooms', '2');
  await expect(dialog.locator('.plan-preview-stairs')).toHaveCount(1);
  await dialog.getByRole('button', { name: 'Avec un conduit' }).click();
  await expect(dialog.locator('.plan-preview-duct')).toHaveCount(1);
  await expect(dialog.locator('[data-new-summary]')).toContainText('conduit');
  await dialog.getByRole('button', { name: 'Créer ce plan' }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Avec un conduit');
  await expect(page.locator('[data-sandbox-editor]')).toBeVisible();

  // « Modifier ce plan… » : the chosen style opened in the 2D plan, named after it.
  await page.getByRole('button', { name: 'Nouvelle scène' }).click();
  await dialog.getByRole('button', { name: 'Deux pièces et une porte' }).click();
  await dialog.getByRole('button', { name: 'Modifier ce plan…' }).click();
  const plan = page.getByRole('dialog', { name: 'Plan d’étage' });
  await expect(plan).toBeVisible();
  await expect(plan.locator('[data-plan-title]')).toHaveValue('Deux pièces et une porte');
  await plan.getByRole('button', { name: 'Créer la salle' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Deux pièces et une porte');
});
