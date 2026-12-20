// Volume général : réglé dans « Réglages » du jeu, gardé par le navigateur.
import { expect, test } from '@playwright/test';

test('Réglages : le curseur « Volume général » part de 100 %, se règle et reste au rechargement', async ({ page }) => {
  await page.goto('./#/play');
  await page.locator('[data-open-settings]').click();
  const volume = page.locator('[data-settings] input[data-volume]');
  await expect(volume).toHaveValue('100');
  await expect(page.locator('[data-settings] [data-volume-value]')).toHaveText('100 %');
  await volume.fill('160');
  await expect(page.locator('[data-settings] [data-volume-value]')).toHaveText('160 %');
  expect(await page.evaluate(() => localStorage.getItem('agi-r-volume'))).toBe('1.6');
  await page.reload();
  await page.locator('[data-open-settings]').click();
  await expect(page.locator('[data-settings] input[data-volume]')).toHaveValue('160');
});

test('Réglages : le curseur « Voix des IA » (VOIX-3) part de 100 %, se règle à part et reste au rechargement', async ({ page }) => {
  await page.goto('./#/play');
  await page.locator('[data-open-settings]').click();
  const voices = page.locator('[data-settings] input[data-voice-volume]');
  await expect(voices).toHaveValue('100');
  await voices.fill('40');
  await expect(page.locator('[data-settings] [data-voice-volume-value]')).toHaveText('40 %');
  expect(await page.evaluate(() => [localStorage.getItem('agi-r-voice-volume'), localStorage.getItem('agi-r-volume')])).toEqual(['0.4', null]);
  await page.reload();
  await page.locator('[data-open-settings]').click();
  await expect(page.locator('[data-settings] input[data-voice-volume]')).toHaveValue('40');
});
