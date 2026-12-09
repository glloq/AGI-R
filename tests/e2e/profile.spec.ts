// Profil graphique d'un premier lancement du Player (docs/engine/21).
import { expect, test } from '@playwright/test';
import type { Locator } from '@playwright/test';
import { FIRST_VISIT, fixtureRoom, installSlowDrawing, openTestRoom, setProfile, slowDrawing, untilPlayable } from './helpers';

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
  await openTestRoom(page, fixtureRoom('salles/switch'));
  await expect(page.locator('canvas[data-robot-model]')).toBeVisible();
  await expect(page.locator('[data-profile]')).toHaveValue('normal');
});

test.describe('premier lancement, réglages d’origine', () => {
// The storage of a first visit: the adaptive resolution is on, as for a new player (ADR 0135).
test.use({ storageState: FIRST_VISIT });

test('Player, carte graphique annoncée : Normal d’abord, la netteté baisse jusqu’à son plancher, puis Économique, gardé pour cette taille de vue', async ({ page }) => {
  test.setTimeout(process.env.CI ? 240_000 : 120_000);
  // The renderer name of a real integrated card: the software rule does not apply, the measure does.
  await page.addInitScript(() => {
    const read = WebGL2RenderingContext.prototype.getParameter;
    WebGL2RenderingContext.prototype.getParameter = function (name: number) {
      return name === 0x9246 ? 'ANGLE (Intel, Intel(R) HD Graphics 4400 Direct3D11 vs_5_0 ps_5_0)' : read.call(this, name) as unknown;
    };
  });
  await installSlowDrawing(page);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.goto('./#/play');
  const canvas = page.locator('canvas[data-robot-model]');
  await untilPlayable(page);
  const source = page.locator('[data-profile-source]');
  await expect(source).toHaveAttribute('data-profile-source', 'default');
  await expect(page.locator('[data-profile]')).toHaveValue('normal');
  await expect(page.locator('[data-profile-note]')).toBeHidden();
  // No image in less than 80 ms from now on: under the 20 images per second of « Normal »,
  // whatever the runner. Nothing is judged at rest: the verdict needs images, so the robot
  // turns on the spot.
  await slowDrawing(page, 80);
  await canvas.focus();
  await page.keyboard.down('d');
  try {
    // Fewer pixels first: the profile is judged only once the resolution has nothing left to give.
    await expect(canvas).toHaveAttribute('data-render-scale', '0.5', { timeout: 60_000 });
    await expect(source).toHaveAttribute('data-profile-source', 'default');
    await expect(source).toHaveAttribute('data-profile-source', 'auto-measured', { timeout: 60_000 });
  } finally {
    await page.keyboard.up('d');
  }
  await expect(page.locator('[data-profile]')).toHaveValue('eco');
  await expect(page.locator('[data-profile-note]')).toContainText('Profil Économique choisi pour cette machine');
  // « Économique » draws 0.65 of the pixels at most; the adaptive resolution may take more away.
  await expect.poll(() => drawnScale(canvas)).toBeLessThanOrEqual(0.66);
  // … but never under half of the pixels of the screen (per axis).
  expect(await drawnScale(canvas)).toBeGreaterThanOrEqual(0.49);
  // The measured choice is kept: the next visit starts with it, without measuring again.
  await page.reload();
  await untilPlayable(page);
  await expect(page.locator('[data-profile-source]')).toHaveAttribute('data-profile-source', 'auto-measured');
  await expect(page.locator('[data-profile]')).toHaveValue('eco');
  // It was measured on that view: a notably smaller one starts in « Normal » again.
  await page.setViewportSize({ width: 800, height: 450 });
  await page.reload();
  await untilPlayable(page);
  await expect(page.locator('[data-profile-source]')).toHaveAttribute('data-profile-source', 'default');
  await expect(page.locator('[data-profile]')).toHaveValue('normal');
});
});
