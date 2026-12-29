// « Contrôles du test » (lot TEST-1, docs/203) : ce que l'auteur a sous la main en testant un niveau.
import { expect, test, type Page } from '@playwright/test';
import { hooks } from './ui';

const open = async (page: Page) => {
  await page.goto('./?page=sandbox&scene=niveau-2');
  await expect(page.locator('canvas[data-robot-position*=","]')).toBeVisible({ timeout: 30_000 });
  await page.locator(hooks.open.controlesTest).click();
  const panel = page.locator('[data-test-panel]');
  await expect(panel.locator('[data-test-steps] li')).toHaveCount(5, { timeout: 20_000 });
  return panel;
};

test('contrôles du test : passer une étape, commencer plus loin, revenir au repère, le jeu continue à côté', async ({ page }) => {
  test.slow();
  const panel = await open(page);
  const steps = panel.locator('[data-test-steps] li');
  await expect(steps.first()).toHaveAttribute('data-state', 'next');
  await panel.locator('[data-test="mark"]').click();
  await panel.locator('[data-test="pass"]').click();
  await expect(steps.first()).toHaveAttribute('data-state', 'done', { timeout: 30_000 });
  await expect(panel.locator('[data-test-said]')).toContainText('qui s’ouvre');
  // Everything before the third step is passed in one click.
  await steps.nth(3).locator('button').click();
  await expect(steps.nth(3)).toHaveAttribute('data-state', 'next', { timeout: 60_000 });
  await panel.locator('[data-test="to-mark"]').click();
  await expect(steps.first()).toHaveAttribute('data-state', 'next', { timeout: 30_000 });
  await expect(panel.locator('[data-test-said]')).toHaveText('Retour au repère.');
  // A memory of the level, read as it plays and written by hand.
  await panel.locator('[data-test-section="logic"] summary').click();
  const memory = panel.locator('[data-test-memories] input[type="checkbox"]').first();
  await memory.click();
  await page.waitForTimeout(600);
  await expect(memory).toBeChecked();
  // The keys still drive R-01 after a click on the panel.
  await expect(page.locator('.stage canvas[data-robot-model]')).toBeFocused();
});

test('contrôles du test : vitesse, pause, volumes et luminosité, gardés et accordés avec « Réglages du Lab »', async ({ page }) => {
  test.slow();
  const panel = await open(page);
  const canvas = page.locator('.stage canvas[data-robot-model]');
  await panel.locator('[data-test="speed-2"]').click();
  await expect(canvas).toHaveAttribute('data-time-scale', '2');
  await panel.locator('[data-test="pause"]').click();
  await expect(panel.locator('[data-test="step"]')).toBeEnabled();
  // Folded parts say what matters of them; they open on their title and stay as they were left.
  const sound = panel.locator('[data-test-section="sound"]');
  await expect(sound).not.toHaveAttribute('open');
  await expect(sound.locator('summary')).toContainText('100 %');
  await sound.locator('summary').click();
  await panel.locator('[data-test-section="picture"] summary').click();
  await panel.locator('[data-music-volume]').fill('30');
  // Motors, rolling and shocks each have their own volume.
  await panel.locator('[data-robot-volume]').fill('0');
  await expect(panel.locator('[data-rolling-volume]')).toHaveValue('100');
  await panel.locator('[data-shocks-volume]').fill('40');
  await panel.locator('[data-test="brightness"]').fill('1.4');
  expect(await page.evaluate(() => [localStorage.getItem('agi-r-volume-music'), localStorage.getItem('agi-r-volume')])).toEqual(['0.3', null]);
  await panel.locator('[data-test="settings"]').click();
  const settings = page.locator(hooks.dialog.reglagesLab);
  await expect(settings.locator('[data-music-volume]')).toHaveValue('30');
  await expect(settings.locator('[data-shocks-volume]')).toHaveValue('40');
  await expect(settings.locator('[data-brightness-pref]')).toHaveValue('1.4');
  await settings.locator('[data-effects-volume]').fill('50');
  await settings.locator(hooks.fermer).click();
  await expect(panel.locator('[data-effects-volume]')).toHaveValue('50');
  // The columns of the editor come back without it, the next test finds it open.
  await page.locator('[data-edit-mode]').click();
  await expect(page.locator('[data-studio]')).toHaveAttribute('data-mode', 'edit', { timeout: 30_000 });
  await expect(panel).toBeHidden();
  expect(await page.evaluate(() => localStorage.getItem('agi-r-test-sections'))).toContain('"sound":true');
});
