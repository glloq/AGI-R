// Résolution adaptative activée par défaut (ADR 0135, docs/engine/13) : la netteté baisse quand
// la cadence ne tient pas, jamais autrement ; le joueur la coupe dans « Réglages ».
import { expect, test } from '@playwright/test';
import { FIRST_VISIT, fixtureRoom, installSlowDrawing, openTestRoom, settings, slowDrawing } from './helpers';
import { hooks } from './ui';

// The storage of a first visit: the rest of the suite switches the option off (playwright.config.ts).
test.use({ storageState: FIRST_VISIT });

test('résolution adaptative : cochée d’origine, elle retire des pixels sous la cadence et le joueur la coupe', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await installSlowDrawing(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await openTestRoom(page, fixtureRoom('salles/switch'));
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-shader-warmup', 'done', { timeout: 20_000 });
  await settings(page, dialog => expect(dialog.locator('[data-adaptive-resolution]')).toBeChecked());
  expect(await page.evaluate(() => localStorage.getItem('agi-r-adaptive-resolution'))).toBeNull();
  // Pixels drawn per displayed pixel, per axis: 1 at the resolution of the « Normal » profile. A
  // slow runner may already have given some away before the test slows the drawing itself.
  const drawn = () => canvas.evaluate((element: HTMLCanvasElement) => Math.round(element.width / element.clientWidth / devicePixelRatio * 100) / 100);
  // No image in less than 80 ms: under the 20 images per second of the profile on any runner.
  // Nothing is judged at rest, so the robot turns on the spot.
  await slowDrawing(page, 80);
  await canvas.focus();
  await page.keyboard.down('d');
  try {
    await expect(canvas).toHaveAttribute('data-render-scale', /^0\./, { timeout: 30_000 });
    // Never under half of the profile's resolution (per axis).
    await expect(canvas).toHaveAttribute('data-render-scale', '0.5', { timeout: 30_000 });
    await page.waitForTimeout(3000);
    await expect(canvas).toHaveAttribute('data-render-scale', '0.5');
    await expect.poll(drawn).toBeCloseTo(0.5, 1);
  } finally {
    await page.keyboard.up('d');
  }
  // Switched off by the player: the full resolution at once, and the choice is kept.
  await settings(page, dialog => dialog.locator('[data-adaptive-resolution]').uncheck());
  await canvas.focus();
  await page.keyboard.down('d');
  try {
    await expect(canvas).toHaveAttribute('data-render-scale', '1');
    await expect.poll(drawn).toBeCloseTo(1, 1);
  } finally {
    await page.keyboard.up('d');
  }
  expect(await page.evaluate(() => localStorage.getItem('agi-r-adaptive-resolution'))).toBe('off');
  await page.reload();
  await expect(canvas).toHaveAttribute('data-shader-warmup', 'done', { timeout: 20_000 });
  await settings(page, dialog => expect(dialog.locator('[data-adaptive-resolution]')).not.toBeChecked());
});

test('un niveau qui interdit la résolution adaptative garde tous ses pixels sous la cadence', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 60_000);
  await installSlowDrawing(page);
  await openTestRoom(page, fixtureRoom('salles/switch'));
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-shader-warmup', 'done', { timeout: 20_000 });
  await page.locator(hooks.editer).click();
  await page.locator(hooks.open.reglagesNiveau).click();
  const dialog = page.locator(hooks.dialog.reglagesNiveau);
  await dialog.locator(hooks.levelTab.moteur).click();
  await dialog.locator('[data-engine-setting="adaptiveResolution"]').selectOption('off');
  await dialog.locator(hooks.fermer).click();
  await page.locator(hooks.tester).click();
  // The switch comes a few frames after the click (loading window, docs/154): a key pressed before it is lost.
  await expect(page.locator(hooks.editer)).toBeVisible({ timeout: 20_000 });
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await slowDrawing(page, 80);
  await canvas.focus();
  await page.keyboard.down('d');
  try {
    await page.waitForTimeout(6000);
    await expect(canvas).toHaveAttribute('data-render-scale', '1');
  } finally {
    await page.keyboard.up('d');
  }
});
