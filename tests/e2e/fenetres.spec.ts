// Lot FENETRES-1 (docs/259) : l'outil « Fenêtres » dans la vue 3D, du mur extérieur à la pièce d'à côté.
import { expect, test, type Locator } from '@playwright/test';
import { fixtureRoom, openTestRoom, openTool } from './helpers';
import { hooks } from './ui';

async function screen(view: Locator, points: readonly (readonly [number, number, number])[]) {
  await view.evaluate((canvas, value) => {
    delete (canvas as HTMLCanvasElement).dataset.tubeProbeScreen;
    canvas.parentElement!.dataset.tubeProbe = value;
  }, points.map(point => point.join(',')).join(';'));
  await expect(view).toHaveAttribute('data-tube-probe-screen', /,/);
  return (await view.getAttribute('data-tube-probe-screen'))!.split(';').map(pair => pair.split(',').map(Number) as [number, number]);
}

test('une fenêtre posée d’un clic, changée, montée à la souris, puis retirée et rendue', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 60_000);
  const errors: string[] = [];
  page.on('console', message => { if (message.type() === 'error' && !/404/.test(message.text())) errors.push(message.text()); });
  // The room stands at x 0 to 8, z 0 to 6: its north and west walls are seen from inside.
  await openTestRoom(page, fixtureRoom('salles/piece-vide'), { edit: true, atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'windows');
  const side = page.locator('[data-window-side]');
  const items = side.locator('[data-door-tool-item]');
  await expect(items).toHaveCount(0);
  await expect(side.locator('[data-window-look]')).toHaveCount(8);

  // The model and the view chosen first, then a click on an outer wall.
  await side.locator('[data-window-look="panes"]').click();
  await side.locator('[data-window-view="night"]').click();
  const [low, high] = await screen(view, [[3, 1.5, 0.08], [5, 1.9, 0.08]]) as [[number, number], [number, number]];
  await page.mouse.move(...low);
  await page.mouse.click(...low);
  await expect(items).toHaveCount(1);
  await expect(items.first()).toContainText('Atelier · vue : nuit');
  const section = page.locator('[data-inspector-window]');
  const field = (key: string) => section.locator(`[data-inspector-door-field="${key}"]`);
  await expect(field('sill')).toHaveValue('0.9');
  await expect(view).toHaveAttribute('data-window-tool', 'on');

  // Held, and taken along the wall and up.
  await page.mouse.move(...low);
  await page.mouse.down();
  await page.mouse.move((low[0] + high[0]) / 2, (low[1] + high[1]) / 2, { steps: 4 });
  await page.mouse.move(...high, { steps: 4 });
  await expect(side.locator('[data-door-tool-message]')).toContainText('Lâchez pour poser la fenêtre');
  await page.mouse.up();
  await expect(side.locator('[data-door-tool-message]')).toContainText('Fenêtre déplacée');
  await expect.poll(async () => Number(await field('sill').inputValue())).toBeGreaterThan(1.1);

  // Another model and glass in the inspector; a height the wall cannot hold is refused, the window stays.
  await section.locator('[data-window-look="porthole"]').click();
  await expect(items.first()).toContainText('Hublot');
  await section.locator('[data-window-tint="#3a8fd8"]').click();
  await expect(section.locator('[data-window-tint="#3a8fd8"]')).toHaveAttribute('aria-pressed', 'true');
  const sill = await field('sill').inputValue();
  await field('sill').fill('6');
  await field('sill').press('Enter');
  await expect(field('sill')).toHaveValue(sill);

  // Taken out: the wall is full again; undone: it is back.
  await side.locator('[data-door-tool-remove]').click();
  await expect(items).toHaveCount(0);
  await view.focus();
  await page.keyboard.press('Control+z');
  await expect(items).toHaveCount(1);
  expect(errors).toEqual([]);
});
