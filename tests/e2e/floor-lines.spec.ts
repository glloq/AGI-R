// Lignes au sol (docs/53, lot L0) : un seul appel de dessin pour toutes les lignes du niveau, et
// une salle qui s'ouvre quand même si leur module ne se télécharge pas.
import { expect, test, type Page } from '@playwright/test';

/** Opens the qualification scene and returns its view once a frame is drawn. */
async function open(page: Page) {
  await page.goto('./?page=studio&scene=lignes-au-sol');
  const view = page.locator('canvas[data-robot-model]');
  await expect(view).toHaveAttribute('data-robot-position', /,/);
  await expect(view).toHaveAttribute('data-draw-calls', /\d+/);
  return view;
}

test('lignes au sol : toutes les lignes en un appel de dessin, la salle tient sans leur module', async ({ page, browser }) => {
  test.setTimeout(process.env.CI ? 180_000 : 60_000);
  const view = await open(page);
  // 7 lines on a ramp, a landing and stairs: the triangles of the generator (tests/floor-lines.test.ts).
  await expect(view).toHaveAttribute('data-floor-lines', '179');
  await page.waitForTimeout(500);
  const withLines = Number(await view.getAttribute('data-draw-calls'));
  if (process.env.AGI_R_SAVE_PHOTOS) await view.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/floor-lines.png` });

  // Same scene, same first frame, the module refused: no line, one draw call less, nothing broken.
  const context = await browser.newContext();
  const bare = await context.newPage();
  await bare.route(/\/floor-lines-(?!loader|lab)[^/]*\.js$/, route => route.abort());
  const without = await open(bare);
  await expect(without).not.toHaveAttribute('data-floor-lines', /./);
  await bare.waitForTimeout(500);
  expect(Number(await without.getAttribute('data-draw-calls'))).toBe(withLines - 1);
  await context.close();

  // Edit view: the lines are drawn too (every entity is its own object there).
  await page.getByRole('button', { name: 'Éditer' }).click();
  await expect(view).toHaveAttribute('data-floor-lines', '179');
});
