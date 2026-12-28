// docs/228: the noise of a pushed object follows the floor, in the game and in Sons › Robot.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom, untilPlayable } from './helpers';
import { hooks } from './ui';

test('Sons › Robot : l’objet poussé a son bruit par sol, à écouter, remplacer ou couper', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 90_000);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./studio/?page=studio&scene=noir&atelier=sons');
  await expect(page.locator(hooks.sons.dock)).toBeVisible({ timeout: 25_000 });
  const left = page.locator('[data-panel="left"] .sound-left');
  const slot = page.locator('.sound-right [data-sound-slot]');
  await left.locator(hooks.sons.tab.robot).click();
  const group = left.locator('[data-material-robot="push"]');
  await expect(group.locator('[data-robot-slot]')).toHaveCount(7);
  await group.locator('[data-slot-listen="family:metal:push"]').click();
  await expect(page.locator('.sound-playback output')).toContainText('Objet poussé : métal');
  await group.locator('[data-robot-slot="family:metal:push"]').click();
  await expect(slot).toHaveAttribute('data-sound-slot', 'family:metal:push');
  await slot.locator('[data-slot-silent]').click();
  await expect(group.locator('.changed')).toHaveCount(1);
  await expect(group.locator('[data-slot-listen="family:metal:push"]')).toBeDisabled();
  await slot.locator('[data-library-pick]').first().click();
  await expect(slot.locator('[data-slot-silent]')).toHaveAttribute('aria-pressed', 'false');
  await expect(group.locator('.changed')).toHaveCount(1);
  await slot.locator('[data-slot-origin]').click();
  await expect(group.locator('.changed')).toHaveCount(0);
});

test('Jeu : la caisse que R-01 pousse frotte sur le sol, et se tait quand il s’arrête', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/poussee'), { start: 'sandbox' });
  await untilPlayable(page);
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-scraping', 'none');
  await canvas.focus();
  await page.keyboard.down('w');
  try {
    await expect(canvas).toHaveAttribute('data-scraping', /^(concrete|metal|grate|tile|wood|carpet|rubber)$/, { timeout: 15_000 });
  } finally {
    await page.keyboard.up('w');
  }
  await expect(canvas).toHaveAttribute('data-scraping', 'none');
});
