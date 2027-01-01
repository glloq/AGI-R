// Lot EC-1 (greg 2026-12-12) : l’outil « Écrans » ne pose que des écrans plats ; chacun montre ZIA,
// une image fixe, une petite vidéo (images qui défilent) ou rien, réglé dans l’inspecteur.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom, openTool } from './helpers';
import { hooks, openChoice } from './ui';

test.use({ viewport: { width: 1680, height: 960 } });

test('écran plat : visage de ZIA, puis image fixe, puis petite vidéo de deux images (EC-1)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/haut-parleurs'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'Écrans');
  const side = left.locator('[data-equipment-side]');
  await side.locator('[data-equipment-model="zia:video-conference-screen"]').press('Enter');
  const id = (await view.getAttribute('data-edit-selection'))!;
  expect(id).not.toBe('');
  const section = page.locator('[data-screen-section]');
  await expect(section.locator('[data-screen-show]')).toHaveValue('zia');
  await expect(section.locator('[data-zia-tint]')).toHaveCount(3);

  // A still image: the first one by default, another chosen in pictures.
  await section.locator('[data-screen-show]').selectOption('image');
  await expect(page.locator('[data-screen-section] [data-screen-image="landscape"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('[data-screen-section] [data-screen-image="map"]').click();
  await expect(page.locator('[data-screen-section] [data-screen-image="map"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-screen-section] [data-screen-image="landscape"]')).toHaveAttribute('aria-pressed', 'false');
  // ZIA may still come on it: her switch stays below.
  await expect(page.locator('[data-screen-section]').getByLabel('ZIA peut s’afficher sur cet écran')).toBeChecked();

  // A short video: a second image added after the first; the list says so.
  await page.locator('[data-screen-section] [data-screen-show]').selectOption('slides');
  await page.locator('[data-screen-section] [data-screen-image="city"]').click();
  await expect(page.locator('[data-screen-section] [data-screen-image="city"]')).toContainText('2.');
  await expect(side.locator(`[data-equipment-item="${id}"] [data-equipment-tags]`)).toContainText('Vidéo : 2 images');
  // The view draws its images on the glass, in turn.
  await expect(view).toHaveAttribute('data-zia-screens', new RegExp(`${id}:(map|city)`));
  await page.screenshot({ path: test.info().outputPath('ecran-video.png') });

  // Off: a dark glass, no image to choose.
  await page.locator('[data-screen-section] [data-screen-show]').selectOption('off');
  await expect(page.locator('[data-screen-section] [data-screen-image]')).toHaveCount(0);
});

test('plan lumineux : posé depuis « Écrans » pour une IA ; le tableau des scores reste réglable dans l’inspecteur (ZIA-NOEUDS-9, Z-13)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/haut-parleurs'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'Écrans');
  const side = left.locator('[data-equipment-side]');
  // The wall of screens and the score board are no longer offered to the AIs (greg, 2026-12-19).
  await expect(side.locator('[data-equipment-model="zia:monitor-wall"]')).toHaveCount(0);
  await expect(side.locator('[data-equipment-model="scores:video-conference-screen"]')).toHaveCount(0);
  await side.locator('[data-equipment-model="zia:screen-plane"]').press('Enter');
  const id = (await view.getAttribute('data-edit-selection'))!;
  expect(id).not.toBe('');
  await expect(page.locator('[data-screen-section] [data-screen-show]')).toHaveValue('zia');
  // Its glass still takes a score board, set in the inspector.
  await page.locator('[data-screen-section] [data-screen-show]').selectOption('scores');
  const settings = page.locator('[data-screen-section] [data-score-settings]');
  await expect(page.locator('[data-screen-section] [data-screen-show]')).toHaveValue('scores');
  // greg's lines by default, in their order; a click adds one at the end.
  await expect(settings.locator('[data-score-line="time"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(settings.locator('[data-score-line="battery-left"]')).toContainText('5.');
  await openChoice(settings, 'score-lines');
  await settings.locator('[data-score-line="jumps"]').click();
  await expect(page.locator('[data-score-lines-now]')).toContainText('6. Sauts');
  await expect(page.locator('[data-screen-section] [data-score-line="jumps"]')).toContainText('6.');
  await page.locator('[data-screen-section] [data-score-when]').selectOption('logic');
  await expect(page.locator('[data-screen-section] [data-score-when]')).toHaveValue('logic');
  await page.locator('[data-screen-section] [data-score-title]').fill('Bravo');
  await page.locator('[data-screen-section] [data-score-title]').blur();
  // Dark in the editor: nothing has lit it.
  await expect(view).toHaveAttribute('data-zia-screens', new RegExp(`${id}:off`));
  await page.screenshot({ path: test.info().outputPath('tableau-scores-inspecteur.png') });
});
