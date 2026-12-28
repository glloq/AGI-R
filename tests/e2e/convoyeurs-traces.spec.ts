// CONVOYEURS-1 (docs/132, greg 2026-12-21): a conveyor line laid by 3D points in « Outils ›
// Plateformes › Tapis »: clicks at the chosen height, a corner added on its own, Page↑ for a slope, Entrée.
import { expect, test, type Locator } from '@playwright/test';
import { fixtureRoom, openTestRoom, openTool, selectEntity } from './helpers';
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

test('Plateformes › Tapis : convoyeur tracé par points, coin à angle droit et pente (CONVOYEURS-1)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'platform');
  await left.locator('[data-platform-tab="belt"]').click();
  const tool = left.locator('[data-conveyor-tool]');
  await expect(tool).toBeVisible();
  await tool.locator('[data-conveyor-settings] > summary').click();
  await tool.locator('[data-conveyor-dress="grid"]').click();
  await tool.locator('[data-conveyor-draw]').click();
  const [a, b] = await screen(view, [[-1.5, 0.4, 0.5], [0.5, 0.4, 2]]);
  await page.mouse.click(a![0], a![1]);
  // The second click is off the axes: a corner at right angles comes with it.
  await page.mouse.click(b![0], b![1]);
  await expect(tool.locator('[data-conveyor-hint]')).toContainText('40 cm');
  await page.keyboard.press('PageUp');
  await page.keyboard.press('PageUp');
  await page.keyboard.press('PageUp');
  await page.keyboard.press('PageUp');
  await expect(tool.locator('[data-conveyor-hint]')).toContainText('60 cm');
  const [c] = await screen(view, [[1.5, 0.6, 2]]);
  await page.mouse.click(c![0], c![1]);
  await page.keyboard.press('Enter');
  // TAPIS-3: the whole belt is one line of the room's list.
  const listed = left.locator('[data-equipment-side] [data-conveyor-line="convoyeur-1"]');
  await expect(listed).toHaveCount(1);
  await expect(listed).toContainText('3 tronçons, 2 virages');
  await expect(view).toHaveAttribute('data-conveyor-points', /;.*;.*;/);
  // Close up for the report (lot CONVOYEURS-1): legs, grids and the slope.
  const [mid] = await screen(view, [[0, 0.5, 1.2]]);
  await page.mouse.move(mid![0], mid![1]);
  for (let i = 0; i < 6; i++) await page.mouse.wheel(0, -240);
  await page.waitForTimeout(500);
  await page.screenshot({ path: test.info().outputPath('convoyeur-trace.png') });
  // INSPECTEUR-5: way and speed are the line's, asked once; its rare inputs wait in one line.
  await selectEntity(page, 'convoyeur-1-1');
  const right = page.locator('[data-panel="right"]');
  await expect(right.locator('[data-conveyor-line-speed]')).toBeVisible();
  await expect(right.locator('[data-field="on"]')).toBeVisible();
  await expect(right.locator('[data-field="axis"], [data-field="speed"]')).toHaveCount(0);
  const spare = right.locator('[data-spare-inputs]');
  await expect(spare).not.toHaveAttribute('open');
  await expect(spare.locator('[data-connection-input="reverse"]')).toContainText('« inverser »');
  // TAPIS-4: one command for the whole line; another piece says who commands it, until set apart.
  await selectEntity(page, 'convoyeur-1-2');
  await expect(right.locator('[data-connection-lead="convoyeur-1-1"]')).toBeVisible();
  await expect(right.locator('[data-connection-input], [data-field="on"]')).toHaveCount(0);
  await right.locator('[data-belt-command="piece"]').click();
  await expect(right.locator('[data-belt-command="piece"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(right.locator('[data-connection-lead]')).toHaveCount(0);
  await expect(right.locator('[data-connection-input="in"]')).toBeVisible();
  await right.locator('[data-belt-command="line"]').click();
  await expect(right.locator('[data-belt-command="line"]')).toHaveAttribute('aria-pressed', 'true');
  await right.locator('[data-connection-lead] button').click();
  await expect(right.locator('[data-field="on"]')).toBeVisible();
  // TAPIS-3: from its sheet, back to its points, whatever the left column shows.
  await openTool(left, 'industry');
  await expect(left.locator('[data-equipment-model="conveyor"]')).toHaveCount(0);
  await right.locator('[data-conveyor-line-edit]').click();
  await expect(left.locator('[data-platform-tab="belt"]')).toHaveAttribute('aria-selected', 'true');
  await expect(tool.locator('[data-conveyor-chosen="convoyeur-1"]')).toBeVisible();
  // A point chosen by its ball: raised by a button, another added after it, then taken off.
  const ball = (await view.getAttribute('data-conveyor-points'))!.split(';')[0]!.split(',').map(Number);
  const box = (await view.boundingBox())!;
  await page.mouse.click(ball[0]! < box.x ? box.x + ball[0]! : ball[0]!, ball[1]!);
  await tool.locator('[data-conveyor-raise="1"]').click();
  await expect(tool.locator('[data-conveyor-chosen]')).toContainText('45 cm');
  await tool.locator('[data-conveyor-add]').click();
  await expect(listed).toContainText('4 tronçons');
  await tool.locator('[data-conveyor-drop]').click();
  await expect(listed).toContainText('3 tronçons');
});
