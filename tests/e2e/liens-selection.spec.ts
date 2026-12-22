// LIENS-2 (docs/140) : l'objet choisi suit l'auteur d'un atelier à l'autre.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom, selectEntity } from './helpers';
import { hooks } from './ui';

test('l’objet choisi : proposé en premier dans Meshs, retrouvé en revenant ; ZIA le fait parler en un clic', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTestRoom(page, fixtureRoom('salles/reactions'), { edit: true });
  await selectEntity(page, 'hall-switch');
  const chosen = page.locator('[data-tree-item="hall-switch"]');
  await expect(chosen).toHaveAttribute('aria-selected', 'true');

  await page.locator(hooks.atelier.meshs).click();
  const first = page.locator('[data-mesh-welcome-objects] button').first();
  await expect(first).toHaveAttribute('data-mesh-welcome-entity', 'hall-switch', { timeout: 15_000 });
  await expect(first).toContainText('choisi');
  await page.locator(hooks.atelier.construire).click();
  await expect(chosen).toHaveAttribute('aria-selected', 'true');

  await page.locator(hooks.atelier.zia).click();
  const box = page.locator('[data-dlg-object="hall-switch"]');
  await expect(box).toContainText('Interrupteur du sas');
  await box.locator('[data-dlg-object-add]').click();
  await expect(box.locator('[data-dlg-object-open]')).toHaveCount(1);
  await expect(page.locator('[data-dlg-reaction]')).toContainText('Lancer Dialogue Interrupteur du sas');
});
