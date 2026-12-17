// Lot ROBOT-3 (note 43 de greg) : un R-01 stagiaire, les bras rangés dans une boîte en carton
// (bras non dessinés), la pince refusée ; réglé dans les réglages du robot, vu à l'essai.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openRobotSettings, openTestRoom } from './helpers';

test('robot stagiaire : la case des réglages du robot range les bras dans une boîte, l’essai le montre', async ({ page }) => {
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
  if (process.env.AGI_R_SAVE_PHOTOS) {
    await page.waitForTimeout(300);
    await canvas.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/robot-stagiaire.png` });
  }
});
