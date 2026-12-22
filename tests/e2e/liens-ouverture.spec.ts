// LIENS-16 (docs/140) : supprimer une porte du plan que quelque chose commande.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

test('une porte commandée dit ce qui s’en sert ; « Supprimer avec ces liens » retire tout, Ctrl+Z ramène tout', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/bureaux'), { edit: true });
  await page.locator('[data-left-tab="tree"]').click();
  const line = page.locator('[data-tree-item="plan-door-porte-reunion"]');
  await page.getByPlaceholder('Rechercher…').first().fill('Porte');
  await line.click();
  await page.locator('[data-inspector-door-remove]').click();
  const dialog = page.locator('[data-removal]');
  await expect(dialog).toContainText('La réaction « Ouvrir la salle de réunion » s’en sert');
  await dialog.getByRole('button', { name: 'Garder l’objet' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(line).toHaveCount(1);
  await page.locator('[data-inspector-door-remove]').click();
  await dialog.locator('[data-removal-confirm]').click();
  await expect(line).toHaveCount(0);
  await page.keyboard.press('Control+z');
  await expect(line).toHaveCount(1);
});
