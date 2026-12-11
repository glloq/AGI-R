import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

test('HUD joueur (HJ-2) : batterie et engrenage en haut à droite, qualité en 3 boutons, luminosité, aide en grille', async ({ page }) => {
  test.setTimeout(120_000);
  const room = { ...fixtureRoom('salles/lighting'), battery: { capacity: 100, perMetre: 0.3, perRadian: 0.05, lampPerSecond: 0.1, perAction: 0.5, idlePerSecond: 0 } };
  await openTestRoom(page, room, { start: 'sandbox' });
  const battery = page.locator('[data-battery-button]');
  await expect(battery).toBeVisible();
  await expect(battery).toHaveText(/100 %/);
  await expect(battery).toHaveAttribute('data-level', 'ok');
  // The percent is no longer in the status line.
  await expect(page.locator('[data-status]')).not.toContainText('Batterie');
  await battery.click();
  await expect(page.locator('[data-battery-detail]')).toContainText('Lampe 4 m');
  // The gear: quality, brightness and help; the quality follows the page's profile.
  await page.locator('[data-game-settings-button]').click();
  const panel = page.locator('[data-game-settings]');
  await expect(page.locator('[data-battery-detail]')).toBeHidden();
  await expect(panel).toBeVisible();
  await expect(panel.getByRole('radio', { name: 'Normal' })).toHaveAttribute('aria-checked', 'true');
  await panel.getByRole('radio', { name: 'Qualité' }).click();
  await expect(page.locator('[data-profile]')).toHaveValue('fluid');
  await expect(panel.getByRole('radio', { name: 'Qualité' })).toHaveAttribute('aria-checked', 'true');
  await panel.locator('[data-brightness]').fill('1.4');
  await expect.poll(() => page.evaluate(() => localStorage.getItem('agi-r-brightness'))).toBe('1.4');
  await panel.locator('[data-commands-help]').click();
  const help = page.locator('[data-commands-dialog]');
  await expect(help).toBeVisible();
  await expect(help.locator('h3')).toHaveText(['Se déplacer', 'Agir', 'Tête et vue']);
  await expect(help).toContainText('Boost de la lampe');
  await help.getByRole('button', { name: 'Fermer' }).click();
  await expect(panel).toBeHidden();
  // The robot's bar: capabilities in a row first, the modes (if any) under them.
  const capabilities = await page.locator('.robot-hud > .capability-hud').boundingBox();
  const corner = await page.locator('[data-player-corner]').boundingBox();
  expect(capabilities!.y).toBeLessThan(40 + (await page.locator('.stage').boundingBox())!.y);
  expect(corner!.x).toBeGreaterThan(capabilities!.x + capabilities!.width);
});
