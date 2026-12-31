// Lot TAPIS-37 (note 37 de greg, docs/122) : un conduit à tapis roulant, choisi dans la fiche du
// conduit (Outils › Architecture › Conduits) ; ses virages sont relevés.
import { expect, test, type Locator } from '@playwright/test';
import { entityCount, fixtureRoom, openTestRoom, openTool, selectEntity } from './helpers';
import { hooks } from './ui';

test.use({ viewport: { width: 1680, height: 960 } });

async function screen(view: Locator, points: readonly (readonly [number, number, number])[]) {
  await view.evaluate((canvas, value) => {
    delete (canvas as HTMLCanvasElement).dataset.tubeProbeScreen;
    canvas.parentElement!.dataset.tubeProbe = value;
  }, points.map(point => point.join(',')).join(';'));
  await expect(view).toHaveAttribute('data-tube-probe-screen', /,/);
  return (await view.getAttribute('data-tube-probe-screen'))!.split(';').map(pair => pair.split(',').map(Number) as [number, number]);
}

test('Conduits : un tapis roulant au fond, virage relevé (TAPIS-37)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'ducts');
  const side = page.locator('[data-duct-side], [data-duct-inspector]');
  // A duct with a corner in the south room.
  for (const [x, y] of await screen(view, [[2.5, 0, -3.4], [-1.5, 0, -3.4], [-1.5, 0, -1.4]])) await page.mouse.click(x, y);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-2');
  const belt = side.locator('[data-duct-belt-card]');
  await expect(belt.locator('[data-duct-belt-now]')).toHaveAttribute('data-duct-belt-now', '0');
  await belt.locator('[data-duct-belt-way="1"]').click();
  await expect(belt.locator('[data-duct-belt-now]')).toHaveAttribute('data-duct-belt-now', '0.8');
  // Its belts go round the corner in a curve (docs/223); this duct is too low for it to lean.
  const turns = side.locator('[data-duct-belt-turns]');
  await expect(turns).toHaveValue('curve');
  await expect(side.locator('[data-duct-belt-low]')).toContainText('60 cm');
  await expect.poll(() => entityCount(page, 'plan-duct-conduit-2-curve-1')).toBe(1);
  await turns.selectOption('square');
  await expect.poll(() => entityCount(page, 'plan-duct-conduit-2-curve-1')).toBe(0);
  // Square: its belts and the two strips of its banked turn are in the level.
  await expect.poll(() => entityCount(page, 'plan-duct-conduit-2-belt-1')).toBe(1);
  await expect.poll(() => entityCount(page, 'plan-duct-conduit-2-bank-2')).toBe(1);
  if (process.env.TAPIS_CAPTURE) await page.screenshot({ path: `${process.env.TAPIS_CAPTURE}-coin.png` });
  // Lot CONDUITS-9: its first side faster, an acceleration before the turn.
  const [spot] = await screen(view, [[1.6, 0.39, -3.4]]);
  await page.mouse.click(spot![0], spot![1]);
  await side.locator('[data-duct-side-belt="0"]').selectOption('2.2');
  await expect(view).toHaveAttribute('data-duct-belt-sides', '2.2');
  await side.locator('[data-duct-side-belt="0"]').selectOption('0');
  await expect(view).toHaveAttribute('data-duct-belt-sides', '0');
  await expect.poll(() => entityCount(page, 'plan-duct-conduit-2-bank-1')).toBe(0);
  // Back to none: no belt left.
  await belt.locator('[data-duct-belt-way="0"]').click();
  await expect.poll(() => entityCount(page, 'plan-duct-conduit-2-belt-1')).toBe(0);
  // One command for the whole belt (docs/223): its first piece has it, the others say which one.
  await belt.locator('[data-duct-belt-way="1"]').click();
  await side.locator('[data-duct-side-belt="0"]').selectOption('2.2');
  await expect.poll(() => entityCount(page, 'plan-duct-conduit-2-belt-2')).toBe(1);
  const right = page.locator('[data-panel="right"]');
  await selectEntity(page, 'plan-duct-conduit-2-belt-1');
  await expect(right.locator('[data-connection-input="in"]')).toBeVisible();
  await selectEntity(page, 'plan-duct-conduit-2-belt-2');
  await expect(right.locator('[data-connection-lead="plan-duct-conduit-2-belt-1"]')).toBeVisible();
  await expect(right.locator('[data-connection-input]')).toHaveCount(0);
});
