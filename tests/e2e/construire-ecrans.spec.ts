// Lot EC-1 (greg 2026-12-12) : l’outil « Écrans » ne pose que des écrans plats ; chacun montre ZIA,
// une image fixe, une petite vidéo (images qui défilent) ou rien, réglé dans l’inspecteur.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

test.use({ viewport: { width: 1680, height: 960 } });

test('écran plat : visage de ZIA, puis image fixe, puis petite vidéo de deux images (EC-1)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/haut-parleurs'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.getByRole('tab', { name: 'Outils' }).click();
  await left.getByRole('button', { name: 'Écrans', exact: true }).click();
  const side = left.locator('[data-equipment-side]');
  await side.locator('[data-equipment-model="zia:video-conference-screen"]').click();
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
