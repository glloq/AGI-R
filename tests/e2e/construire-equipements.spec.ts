// Lots CO-7 et CO-8 (docs/67 ; greg 2026-12-10 : même rail) : haut-parleurs et caméras dans le rail
// de « Tracés » — modèles ajoutés comme au catalogue, liste de la salle avec leurs liens, « ⚡ »
// ouvre « Automatiser » sur ce qui déclenche le haut-parleur.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

test.use({ viewport: { width: 1680, height: 960 } });

test('rail : haut-parleurs et caméras de la salle, ajout d’un modèle, « Automatiser » en un clic (CO-7, CO-8)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/haut-parleurs'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.getByRole('button', { name: 'Tracés' }).click();
  await left.getByRole('button', { name: 'Haut-parleurs', exact: true }).click();
  await expect(left.locator('[data-route-family]')).toHaveText('Haut-parleurs');
  await expect(left.locator('.route-free')).toBeHidden();
  const side = left.locator('[data-equipment-side]');
  await expect(side.locator('[data-equipment-model]')).toHaveCount(4);
  const items = side.locator('[data-equipment-item]');
  const count = await items.count();
  expect(count).toBeGreaterThanOrEqual(4);
  await expect(side.locator('[data-equipment-title]')).toHaveText(`Haut-parleurs de la salle (${count})`);
  await expect(side.locator('[data-equipment-item="welcome"]')).toContainText('Bienvenue');

  // A model: one more speaker in the room, in the list.
  await side.locator('[data-equipment-model="kit:ceiling-speaker"]').click();
  await expect(side.locator('[data-equipment-title]')).toHaveText(`Haut-parleurs de la salle (${count + 1})`);
  await expect(side.locator('[data-equipment-tie][data-warn]').last()).toHaveText('Seulement quand R-01 appuie sur E');

  await page.screenshot({ path: test.info().outputPath('equipements.png') });
  // An item: chosen in the view.
  await side.locator('[data-equipment-item="welcome"]').click();
  await expect(view).toHaveAttribute('data-edit-selection', 'welcome');

  // Cameras: their ties to the logic.
  await left.getByRole('button', { name: 'Caméras', exact: true }).click();
  await expect(left.locator('[data-route-family]')).toHaveText('Caméras');
  await expect(side.locator('[data-equipment-item="camera-corridor-1-camera"]')).toContainText('Relié : 2 fils');

  // Back to a route tool: the routes again.
  await left.locator('[data-route-tool="pipe"]').click();
  await expect(side).toBeHidden();
  await expect(left.locator('[data-route-free]').first()).toBeVisible();

  // ⚡ on a speaker: « Automatiser », a new reaction that commands it.
  await left.getByRole('button', { name: 'Haut-parleurs', exact: true }).click();
  await side.locator('[data-equipment-automate="welcome"]').click();
  await expect(page.locator('[data-rx-card] [data-key="label"]')).toHaveValue(/Commander/);
});
