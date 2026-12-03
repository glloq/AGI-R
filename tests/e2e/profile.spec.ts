// Profil graphique d'un premier lancement du Player (docs/engine/21).
import { expect, test } from '@playwright/test';
import type { Locator } from '@playwright/test';
import { setProfile, untilPlayable } from './helpers';

/** Drawn pixels per displayed pixel, per device pixel: 0.65 in « Économique », 1 otherwise. */
function drawnScale(canvas: Locator) {
  return canvas.evaluate((element: HTMLCanvasElement) => Math.round(element.width / element.clientWidth / devicePixelRatio * 100) / 100);
}

test('Player, rendu logiciel : premier lancement en Économique, annoncé ; le choix du joueur est gardé', async ({ page }) => {
  await page.goto('./#/play');
  const canvas = page.locator('canvas[data-robot-model]');
  await untilPlayable(page);
  const source = page.locator('[data-profile-source]');
  // The headless browser draws in software: the visit starts in the economy profile, and says so.
  await expect(source).toHaveAttribute('data-profile-source', 'auto-software');
  await expect(page.locator('[data-profile]')).toHaveValue('eco');
  await expect(page.locator('[data-profile-note]')).toContainText('Profil Économique choisi pour cette machine');
  await expect.poll(() => drawnScale(canvas)).toBeCloseTo(0.65, 1);
  // The player's own choice wins, at once and at the next visit.
  await setProfile(page, 'normal');
  await expect(source).toHaveAttribute('data-profile-source', 'manual');
  await expect(page.locator('[data-profile-note]')).toBeHidden();
  await expect.poll(() => drawnScale(canvas)).toBeCloseTo(1, 1);
  await page.reload();
  await untilPlayable(page);
  await expect(page.locator('[data-profile-source]')).toHaveAttribute('data-profile-source', 'manual');
  await expect(page.locator('[data-profile]')).toHaveValue('normal');
  await expect(page.locator('[data-profile-note]')).toBeHidden();
  // The Lab keeps the same choice and never chooses by itself.
  await page.goto('./?page=studio&scene=switch');
  await expect(page.locator('canvas[data-robot-model]')).toBeVisible();
  await expect(page.locator('[data-profile]')).toHaveValue('normal');
});

test('Player, carte graphique annoncée : Normal d’abord, Économique après quelques secondes sous la cadence, gardé pour cette taille de vue', async ({ page }) => {
  test.setTimeout(process.env.CI ? 240_000 : 120_000);
  // The renderer name of a real integrated card: the software rule does not apply, the measure does.
  await page.addInitScript(() => {
    const read = WebGL2RenderingContext.prototype.getParameter;
    WebGL2RenderingContext.prototype.getParameter = function (name: number) {
      return name === 0x9246 ? 'ANGLE (Intel, Intel(R) HD Graphics 4400 Direct3D11 vs_5_0 ps_5_0)' : read.call(this, name) as unknown;
    };
  });
  // A full HD view: software rendering stays well under 20 images per second in « Normal ».
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto('./#/play');
  const canvas = page.locator('canvas[data-robot-model]');
  await untilPlayable(page);
  const source = page.locator('[data-profile-source]');
  await expect(source).toHaveAttribute('data-profile-source', 'default');
  await expect(page.locator('[data-profile]')).toHaveValue('normal');
  await expect(page.locator('[data-profile-note]')).toBeHidden();
  // Nothing is judged at rest: the verdict needs images, so the robot turns on the spot.
  await canvas.focus();
  await page.keyboard.down('d');
  try {
    await expect(source).toHaveAttribute('data-profile-source', 'auto-measured', { timeout: 60_000 });
  } finally {
    await page.keyboard.up('d');
  }
  await expect(page.locator('[data-profile]')).toHaveValue('eco');
  await expect(page.locator('[data-profile-note]')).toContainText('Profil Économique choisi pour cette machine');
  await expect.poll(() => drawnScale(canvas)).toBeCloseTo(0.65, 1);
  // The measured choice is kept: the next visit starts with it, without measuring again.
  await page.reload();
  await untilPlayable(page);
  await expect(page.locator('[data-profile-source]')).toHaveAttribute('data-profile-source', 'auto-measured');
  await expect(page.locator('[data-profile]')).toHaveValue('eco');
  // It was measured on a full HD view: a notably smaller one starts in « Normal » again.
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.reload();
  await untilPlayable(page);
  await expect(page.locator('[data-profile-source]')).toHaveAttribute('data-profile-source', 'default');
  await expect(page.locator('[data-profile]')).toHaveValue('normal');
});
