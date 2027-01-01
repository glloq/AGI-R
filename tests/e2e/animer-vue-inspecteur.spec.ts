// ANIMER-11 (docs/127) : à la première visite d'Animer, la vue 3D est en haut de l'inspecteur et la timeline prend tout
// le centre ; le bouton de l'en-tête la remet au centre, au-dessus des animations, et ce choix est retenu.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';
import { hooks } from './ui';

// The suite starts with the view in the centre (playwright.config.ts): this test is the first launch.
test.use({ storageState: { cookies: [], origins: [{ origin: 'http://127.0.0.1:4173', localStorage: [{ name: 'agi-r-adaptive-resolution', value: 'off' }, { name: 'agi-r-lab-robot-boot', value: 'off' }, { name: 'agi-r-keyboard', value: 'azerty' }] }] } });

test('Animer : vue 3D dans l’inspecteur, au centre à la demande', async ({ page }, testInfo) => {
  test.setTimeout(process.env.CI ? 150_000 : 90_000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewportSize({ width: 1366, height: 768 });
  await openTestRoom(page, fixtureRoom('salles/bras-anime'), { atelier: 'animer' });
  const canvas = page.locator('canvas[data-robot-model]');
  const side = page.locator('.studio-right .anim-preview .stage');
  const dock = page.locator('[data-anim-dock]');
  const place = page.locator('[data-anim-place]');
  const box = async (selector: string) => (await page.locator(selector).first().boundingBox())!;
  await expect(side).toBeVisible();
  // By steps at the first visit (docs/248): the timeline is behind its button.
  await page.locator('[data-steps-detail]').click();
  await expect(place).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('[data-anim-collapse]')).toBeHidden();

  // The dock has the whole centre, from the top of the panels to their foot.
  const [left, wide] = [await box('.studio-left'), await box('[data-anim-dock]')];
  expect(Math.abs(left.y - wide.y)).toBeLessThanOrEqual(2);
  expect(Math.abs(left.height - wide.height)).toBeLessThanOrEqual(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1);

  // An object chosen from its track: the view goes to it, and stays in sight above the scrolled settings.
  await page.locator('[data-anim-clip]').selectOption('bras-salue');
  await page.locator('[data-anim-tab="timeline"]').click();
  await expect(page.locator('[data-anim-view]')).toHaveValue('selection');
  await page.locator('[data-anim-track="bras-anime-coude"] .anim-head-name').click();
  await expect(canvas).toHaveAttribute('data-edit-selection', 'bras-anime');
  await expect.poll(async () => Number(await canvas.getAttribute('data-orbit-distance'))).toBeLessThan(6);
  await page.screenshot({ path: testInfo.outputPath('inspecteur.png') });
  await page.locator('.studio-right').evaluate(panel => { panel.scrollTop = panel.scrollHeight; });
  await expect(canvas).toBeInViewport({ ratio: 0.95 });
  await page.locator('.studio-right').evaluate(panel => { panel.scrollTop = 0; });

  // « Agrandir » in place.
  const orbit = await canvas.getAttribute('data-orbit-distance');
  const small = await box('.anim-preview .stage');
  await page.locator('[data-anim-preview-big]').click();
  expect((await box('.anim-preview .stage')).height).toBeGreaterThan(small.height + 80);
  await page.screenshot({ path: testInfo.outputPath('agrandie.png') });
  await page.locator('[data-anim-preview-big]').click();

  await expect(canvas).toHaveAttribute('data-orbit-distance', orbit!);

  // A click in the view (here, off the object) changes the choice without moving the camera.
  const view = (await canvas.boundingBox())!;
  await page.mouse.click(view.x + 12, view.y + view.height - 12);
  await expect(canvas).not.toHaveAttribute('data-edit-selection', 'bras-anime');
  await expect(canvas).toHaveAttribute('data-orbit-distance', orbit!);

  // The header's button: the view over the animations, which are never folded; kept for the next visit.
  await place.click();
  await expect(page.locator('.studio-center .stage')).toBeVisible();
  await expect(place).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-anim-timeline]')).toBeVisible();
  const centre = [await box('.studio-center .stage'), await box('[data-anim-dock]')] as const;
  expect(centre[1].y).toBeGreaterThanOrEqual(centre[0].y + centre[0].height);
  await page.screenshot({ path: testInfo.outputPath('centre.png') });
  await page.locator('[data-animate-mode]').click();
  await expect(dock).toBeHidden();
  await page.locator('[data-animate-mode]').click();
  await expect(place).toHaveAttribute('aria-pressed', 'true');
  await place.click();
  await expect(side).toBeVisible();

  // While the level plays, the game has the centre; « Éditer » brings the view back to the inspector.
  await page.locator(hooks.tester).click();
  await expect(page.locator('.studio-shell')).toHaveAttribute('data-animate', 'test');
  await expect(page.locator('.studio-center .stage')).toBeVisible();
  await expect(place).toBeHidden();
  await page.locator(hooks.editer).click();
  await expect(side).toBeVisible();

  // « Orchestrer » and « Construire » find the view where they expect it.
  await page.locator('[data-automate-mode]').click();
  await expect(page.locator('.studio-right .auto-preview .stage')).toBeVisible();
  await page.locator('[data-animate-mode]').click();
  await expect(side).toBeVisible();
  await page.locator(hooks.atelier.construire).click();
  await expect(page.locator('.studio-center .stage')).toBeVisible();
  await expect(page.locator('.anim-preview')).toHaveCount(0);
  await expect(page.locator('.stage .anim-view')).toBeHidden();
  expect(errors).toEqual([]);
});
