// Lignes au sol (docs/54, lot L0) : un seul appel de dessin pour toutes les lignes du niveau, et
// une salle qui s'ouvre quand même si leur module ne se télécharge pas.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { faceTowards, fixtureRoom, goTo, openTestRoom, untilPlayable } from './helpers';
import { hooks } from './ui';

/** Opens the qualification scene and returns its view once a frame is drawn. */
async function open(page: Page) {
  await openTestRoom(page, fixtureRoom('salles/lignes-au-sol'));
  const view = page.locator('canvas[data-robot-model]');
  await expect(view).toHaveAttribute('data-robot-position', /,/);
  await expect(view).toHaveAttribute('data-draw-calls', /\d+/);
  return view;
}

/**
 * The draws of a view at rest. The count is written twice a second and the frames that follow the
 * loading draw more (4 here): it is read once it has not changed for 2 s, not after a fixed wait.
 */
async function settledCalls(view: Locator) {
  let last = '';
  let since = 0;
  await expect.poll(async () => {
    const calls = await view.getAttribute('data-draw-calls') ?? '';
    if (calls !== last) [last, since] = [calls, Date.now()];
    return Date.now() - since;
  }, { timeout: 30_000, intervals: [100] }).toBeGreaterThan(2000);
  return Number(last);
}

test('lignes au sol : toutes les lignes en un appel de dessin, la salle tient sans leur module', async ({ page, browser }) => {
  test.setTimeout(process.env.CI ? 180_000 : 60_000);
  const view = await open(page);
  // 7 lines on a ramp, a landing and stairs, one across a floor hatch: the triangles of the
  // generator (tests/floor-lines.test.ts), 178 for the level and 5 on the hatch's lid.
  await expect(view).toHaveAttribute('data-floor-lines', '183');
  const withLines = await settledCalls(view);
  if (process.env.AGI_R_SAVE_PHOTOS) await view.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/floor-lines.png` });

  // Same scene, same first frame, the module refused: no line, one draw call less, nothing broken.
  const context = await browser.newContext();
  const bare = await context.newPage();
  await bare.route(/\/floor-lines-(?!loader|lab)[^/]*\.js$/, route => route.abort());
  const without = await open(bare);
  await expect(without).not.toHaveAttribute('data-floor-lines', /./);
  // One draw for the level's lines, one for the piece on the hatch.
  expect(await settledCalls(without)).toBe(withLines - 2);
  await context.close();

  // Edit view: the lines are drawn too (every entity is its own object there).
  await page.locator(hooks.editer).click();
  await expect(view).toHaveAttribute('data-floor-lines', '183');
});

test('lignes au sol : le morceau peint sur la trappe s’ouvre avec elle', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await page.clock.install({ time: new Date('2026-12-05T12:00:00Z') });
  await openTestRoom(page, fixtureRoom('salles/lignes-au-sol'));
  await untilPlayable(page);
  const view = page.locator('canvas[data-robot-model]');
  await view.focus();
  // The simulated clock draws only when it runs: each try runs it a little.
  const attribute = (name: string) => expect.poll(async () => {
    await page.clock.runFor(100);
    return view.getAttribute(name);
  }, { timeout: 30_000 });
  await attribute('data-floor-lines').toBe('183');
  // Closed: the piece lies flat on the lid.
  await attribute('data-floor-line-movers').toBe('trappe:0');
  // The robot rolls onto the plate beside the start: the hatch opens, the piece stands up with it.
  await goTo(page, -5.2, 0);
  await attribute('data-floor-line-movers').toBe('trappe:90');
  if (process.env.AGI_R_SAVE_PHOTOS) {
    await faceTowards(page, -4, -2);
    await page.clock.runFor(500);
    await view.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/floor-line-hatch.png` });
  }
});
