// Câbles et tuyaux (docs/55, lot T0) : un seul appel de dessin pour tous les tubes du niveau, et
// une salle qui s'ouvre quand même si leur module ne se télécharge pas.
import { expect, test, type Page } from '@playwright/test';

/** Opens the qualification scene and returns its view once a frame is drawn. */
async function open(page: Page) {
  await page.goto('./?page=studio&scene=cables-et-tuyaux');
  const view = page.locator('canvas[data-robot-model]');
  await expect(view).toHaveAttribute('data-robot-position', /,/);
  await expect(view).toHaveAttribute('data-draw-calls', /\d+/);
  return view;
}

test('câbles et tuyaux : la salle chargée en un appel de dessin, la salle tient sans leur module', async ({ page, browser }) => {
  test.setTimeout(process.env.CI ? 180_000 : 60_000);
  const view = await open(page);
  // 17 cables (a busbar and a conduit among them) and 6 pipes: the triangles of the generator (tests/tubes.test.ts), no floor line.
  await expect(view).toHaveAttribute('data-tubes', '814');
  await expect(view).toHaveAttribute('data-floor-lines', '0');
  await page.waitForTimeout(500);
  const withTubes = Number(await view.getAttribute('data-draw-calls'));
  if (process.env.AGI_R_SAVE_PHOTOS) await view.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/tubes.png` });

  // Same scene, the module refused: no tube, one draw call less, nothing broken.
  const context = await browser.newContext();
  const bare = await context.newPage();
  await bare.route(/\/floor-lines-(?!loader|lab)[^/]*\.js$/, route => route.abort());
  const without = await open(bare);
  await expect(without).not.toHaveAttribute('data-tubes', /./);
  await bare.waitForTimeout(500);
  expect(Number(await without.getAttribute('data-draw-calls'))).toBe(withTubes - 1);
  await context.close();

  // Edit view: the tubes are drawn too.
  await page.getByRole('button', { name: 'Éditer' }).click();
  await expect(view).toHaveAttribute('data-tubes', '814');
});
