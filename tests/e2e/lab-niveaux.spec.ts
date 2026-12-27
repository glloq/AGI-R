// docs/200 : des gestes des niveaux 1 et 2, faits dans le Lab sans rien taper de coordonnées.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom, openTool } from './helpers';
import { hooks } from './ui';

test('un conduit finit le niveau : son bout fermé reçoit « Fin du niveau »', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 60_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'ducts');
  await page.locator('[data-duct-item="conduit-1"]').click();
  await page.locator('[data-duct-pick-end="1"]').click();
  await expect(page.locator('[data-duct-finish-level]')).toHaveCount(0);
  await page.locator('[data-duct-end-kind="cap"]').click();
  await page.locator('[data-duct-finish-level="1"]').click();
  // Le point est choisi : ses réglages prennent l'inspecteur.
  await expect(page.locator('[data-field="exit-note"]')).toBeVisible();
  await expect(page.locator('[data-edit-label]')).toHaveValue(/^Fin du niveau/);
});

test('Orchestrer : la phrase d’une IA prend toute la ligne, et une mémoire se crée depuis l’action', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 60_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  const room = fixtureRoom('salles/conduit');
  await openTestRoom(page, room, { atelier: 'automatiser', start: 'sandbox' });
  const pick = async (words: string) => {
    await page.locator('[data-rx-pick-search]').fill(words);
    await page.locator('[data-rx-picker] [role="menuitem"]').first().click();
  };
  await page.locator('[data-phrase-new], [data-rx-new-phrase], [data-new-phrase]').or(page.getByRole('button', { name: '+ Quand… faire…' })).first().click();
  await pick('début du niveau');
  const option = page.locator('[data-rx-option]').first();
  if (await option.isVisible()) await option.click();
  await pick('IA écrit');
  const words = page.locator('textarea[data-key="do.0.text"]');
  await expect(words).toBeFocused();
  const low = (await words.boundingBox())!.height;
  await words.fill('Test un : le tri. La machine vous confie une pièce, vous la poussez dans un trou de la même forme. Conseillé dès dix-huit mois, sous surveillance.');
  expect((await words.boundingBox())!.height).toBeGreaterThan(low);
  await words.press('Enter');
  await page.locator('[data-key="do.add"]').click();
  await page.locator('[data-rx-pick="memory"]').first().click();
  await expect(page.locator('[data-key="do.1.subject"]')).toHaveValue(/^m:/);
});
