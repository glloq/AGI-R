// Un nouvel auteur refait un petit niveau (docs/190 § NOUVEL-AUTEUR) : l'outil ouvert reste ouvert.
import { expect, test } from '@playwright/test';
import { atelier, editMode, hooks } from './ui';

test('Outils : l’outil Pièces est encore là après l’arborescence, un autre atelier et un test', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./?page=studio&scene=vide&edit=1');
  const rooms = page.locator('[data-tool-tile="rooms"]');
  const opened = page.locator('[data-tools-open]');
  await expect(editMode(page)).toBeVisible({ timeout: 30_000 });
  // The suite starts on the catalogue (playwright.config.ts).
  await page.locator(hooks.leftTab.outils).click();
  await expect(rooms).toBeVisible({ timeout: 30_000 });
  await rooms.click();
  const kept = async () => {
    await expect(rooms).toHaveAttribute('aria-pressed', 'true');
    await expect(opened.getByRole('button', { name: 'Nouvelle pièce' })).toBeVisible();
    await expect(opened.getByRole('button', { name: 'Tracé libre' })).toBeHidden();
  };
  await kept();
  await page.locator(hooks.leftTab.arborescence).click();
  await expect(rooms).toBeHidden();
  await page.locator(hooks.leftTab.outils).click();
  await kept();
  await atelier(page, 'orchestrer').click();
  await expect(rooms).toBeHidden();
  await atelier(page, 'construire').click();
  await kept();
  await editMode(page).click();
  await expect(rooms).toBeHidden();
  await editMode(page).click();
  await kept();
});
