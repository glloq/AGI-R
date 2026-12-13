import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

test('HUD joueur (HJ-2) : batterie et engrenage en haut à droite, qualité en 3 boutons, luminosité, aide en grille', async ({ page }) => {
  test.setTimeout(120_000);
  const room = { ...fixtureRoom('salles/lighting'), battery: { capacity: 100, perMetre: 0.3, perRadian: 0.05, lampPerSecond: 0.1, perAction: 0.5, idlePerSecond: 0 } };
  await openTestRoom(page, room, { start: 'sandbox' });
  const battery = page.locator('[data-battery-button]');
  await expect(battery).toBeVisible();
  await expect(battery).toHaveAttribute('aria-label', /100 %/);
  // As small as can be (greg 2026-12-12): no percent written on it.
  await expect(battery).not.toHaveText(/%/);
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
  // No brightness for the player (greg, 2026-12-11): it is in the Lab's settings. Full screen is here.
  await expect(panel.locator('input[type="range"]')).toHaveCount(0);
  await expect(panel.locator('[data-fullscreen]')).toHaveText('Plein écran');
  await panel.locator('[data-commands-help]').click();
  const help = page.locator('[data-commands-dialog]');
  await expect(help).toBeVisible();
  await expect(help.locator('h3')).toHaveText(['Se déplacer', 'Agir', 'Tête et vue']);
  await expect(help).toContainText('Boost 8 m');
  await expect(help).toContainText('Carnet');
  await help.getByRole('button', { name: 'Fermer' }).click();
  await expect(panel).toBeHidden();
  await page.getByRole('button', { name: 'Réglages du Lab' }).click();
  await page.locator('[data-brightness-pref]').fill('1.4');
  await expect.poll(() => page.evaluate(() => localStorage.getItem('agi-r-brightness'))).toBe('1.4');
  await page.getByRole('dialog', { name: 'Réglages du Lab' }).getByRole('button', { name: 'Fermer' }).click();
  // The robot's bar: capabilities in a row first, the modes (if any) under them.
  const capabilities = await page.locator('.robot-hud > .capability-hud').boundingBox();
  const corner = await page.locator('[data-player-corner]').boundingBox();
  expect(capabilities!.y).toBeLessThan(40 + (await page.locator('.stage').boundingBox())!.y);
  expect(corner!.x).toBeGreaterThan(capabilities!.x + capabilities!.width);
});

test('Game over (greg, 2026-12-12) : batterie à 0 %, écran noir « LOW BATTERY » et bouton qui relance le niveau depuis zéro', async ({ page }) => {
  test.setTimeout(180_000);
  // Empty in about 5 s standing still (the robot starts at 20 %, folding halves the last 5 %).
  const room = { ...fixtureRoom('salles/lighting'), battery: { capacity: 10, perMetre: 0, perRadian: 0, lampPerSecond: 0, perAction: 0, idlePerSecond: 0.5, startPercent: 20 } };
  await openTestRoom(page, room, { start: 'sandbox' });
  // Under 5 % (greg, 2026-12-12): the worst artefacts, zones of the view frozen now and then.
  await expect(page.locator('[data-battery-critical]')).toHaveCount(1, { timeout: 60_000 });
  await expect(page.locator('.player-lag')).toHaveCSS('display', 'block', { timeout: 10_000 });
  const over = page.locator('[data-game-over]');
  // The charge, as the session publishes it, down to 0 (said with its history if it stalls).
  const seen: string[] = [];
  await expect.poll(async () => {
    if (seen.length > 40) seen.splice(1, 1);
    const value = await page.evaluate(() => `${document.querySelector('canvas[data-battery]')?.getAttribute('data-battery')}/${document.querySelector('canvas[data-render-state]')?.getAttribute('data-render-state')}/${document.querySelectorAll('canvas[data-battery]').length}`);
    if (seen.at(-1) !== value) seen.push(value);
    return value.startsWith('0.000/');
  }, { timeout: 60_000 }).toBe(true).catch(error => { throw new Error(`charge vue : ${seen.join(' ')}\n${error}`); });
  await expect(over).toBeVisible({ timeout: 20_000 });
  await expect(over).toContainText('LOW BATTERY');
  const go = over.locator('[data-game-over-restart]');
  await expect(go).toHaveText('GO TO NEURAL BOOT');
  await go.click();
  // The level again from zero: the screen is gone, the battery is back to its start charge.
  await expect(over).toBeHidden();
  await expect(page.locator('[data-battery-button]')).toHaveAttribute('aria-label', /(19|20) %/);
});
