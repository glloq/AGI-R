// Lots ROBOT-3 et ROBOT-3b (greg) : un R-01 stagiaire, les bras pris dans une camisole TRAINEE
// (bras non dessinés, camisole chargée seulement pour un stagiaire), la pince refusée ; réglé dans les réglages du robot, vu à l'essai.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openRobotSettings, openTestRoom } from './helpers';

test('robot stagiaire : la case des réglages du robot met la camisole, l’essai la montre', async ({ page }) => {
  test.setTimeout(process.env.CI ? 150_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/capacites'));
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await expect(canvas).toHaveAttribute('data-robot-trainee', 'false');
  await page.getByRole('button', { name: 'Éditer' }).click();
  const dialog = await openRobotSettings(page);
  const box = dialog.locator('[data-robot-trainee]');
  await expect(box).not.toBeChecked();
  await box.check();
  await expect(box).toBeChecked();
  await page.getByRole('button', { name: 'Tester', exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(canvas).toHaveAttribute('data-robot-trainee', 'true');
  await expect(canvas).toHaveAttribute('data-robot-skin', 'beta', { timeout: 20_000 });
  await expect(canvas).toHaveAttribute('data-robot-vest', 'true', { timeout: 20_000 });
  if (process.env.AGI_R_SAVE_PHOTOS) {
    await page.waitForTimeout(300);
    await canvas.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/robot-stagiaire.png` });
  }
});
