// Les vrais niveaux du site (greg, 2026-12-27) : chacun est le jeu exporté, Neural Boot au tout début.
import { expect, test } from '@playwright/test';
import { enterThroughBoot, untilPlayable } from './helpers';

test('niveau 2 : l’ancien lien de jeu mène au jeu exporté, qui commence par le Neural Boot, avec ses propres sauvegardes', async ({ page }) => {
  test.setTimeout(process.env.CI ? 240_000 : 120_000);
  const errors: string[] = [];
  const missing: string[] = [];
  const levels: string[] = [];
  page.on('pageerror', error => errors.push(String(error)));
  page.on('response', response => {
    const { pathname } = new URL(response.url());
    if (response.status() >= 400) missing.push(pathname);
    if (/\/levels\/|\.glb$/.test(pathname)) {
      levels.push(pathname);
      // A preview server answers a missing file with the page of the game.
      if (response.headers()['content-type']?.includes('text/html')) missing.push(pathname);
    }
  });
  await page.goto('./studio/?page=jouer&scene=niveau-2');
  await expect(page).toHaveURL(/\/AGI-R\/niveau-2\/$/);
  await expect(page.locator('#neural-boot')).toBeVisible();
  await enterThroughBoot(page);
  await untilPlayable(page);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Niveau 02 · Qualification');
  if (process.env.AGI_R_SAVE_PHOTOS) await page.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/niveau-2-en-ligne.png` });
  expect(levels).toContain('/AGI-R/niveau-2/game/levels/niveau-2-qualification.json');
  // The robot's model comes from the engine at the root.
  expect(levels).toContain('/AGI-R/robot/r01-beta.glb');
  const names = await page.evaluate(async () => (await indexedDB.databases()).map(database => database.name));
  expect(names).toContain('jeu:/AGI-R/niveau-2/:agi-r');
  expect(names).not.toContain('agi-r');
  expect(missing).toEqual([]);
  expect(errors).toEqual([]);
});

test('niveau 1 : l’ancien lien de jeu mène à la racine du site, Neural Boot au début', async ({ page }) => {
  await page.goto('./studio/?page=jouer&scene=niveau-1');
  await expect(page).toHaveURL(/\/AGI-R\/$/);
  await expect(page.locator('#neural-boot')).toBeVisible();
});
