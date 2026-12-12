// Lot CD-1 (docs/81 ; greg 2026-12-12) : les conduits du plan réglés dans la vue 3D, depuis l'outil
// « Conduits » de l'onglet Outils. Même donnée que le plan 2D : un conduit tracé ici y apparaît.
import { expect, test, type Locator } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

test.use({ viewport: { width: 1680, height: 960 } });

async function screen(view: Locator, points: readonly (readonly [number, number, number])[]) {
  await view.evaluate((canvas, value) => {
    delete (canvas as HTMLCanvasElement).dataset.tubeProbeScreen;
    canvas.parentElement!.dataset.tubeProbe = value;
  }, points.map(point => point.join(',')).join(';'));
  await expect(view).toHaveAttribute('data-tube-probe-screen', /,/);
  return (await view.getAttribute('data-tube-probe-screen'))!.split(';').map(pair => pair.split(',').map(Number) as [number, number]);
}

test('Conduits : tracé dans la vue à angle droit, point glissé, monté au clavier, remis au sol (CD-1)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  // Two rooms (x −3..3, z −4..0 and 0..6) and their duct « conduit-1 » along x = 0.
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.getByRole('tab', { name: 'Outils' }).click();
  await left.locator('[data-tool-tile="ducts"]').click();
  const side = left.locator('[data-duct-side]');
  await expect(side).toBeVisible();
  await expect(left.locator('[data-route-family]')).toHaveText('Conduits');
  // The kinds not ready yet stay greyed (« bientôt »); « Conduit simple » is the first chosen.
  await expect(side.locator('[data-duct-preset][disabled]')).toHaveCount(4);
  await expect(side.locator('[data-duct-preset="simple"]')).toHaveAttribute('aria-pressed', 'true');

  // Laid by clicks on the floor: the second click off both axes adds the corner.
  await side.locator('[data-duct-draw]').click();
  for (const [x, y] of await screen(view, [[-1.2, 0, -0.6], [-2.6, 0, -3.4]])) await page.mouse.click(x, y);
  await expect(view).toHaveAttribute('data-duct-draft', '3');
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-2');
  await expect(view).toHaveAttribute('data-duct-points', '-1.2 -0.6,-1.2 -3.4,-2.6 -3.4');
  await expect(side.locator('[data-duct-item="conduit-2"]')).toBeVisible();

  // The corner dragged west: the long side follows it.
  const [[cx, cy], [tx, ty]] = await screen(view, [[-1.2, 0.51, -3.4], [-1.6, 0.51, -3.4]]) as [[number, number], [number, number]];
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move((cx + tx) / 2, (cy + ty) / 2, { steps: 3 });
  await page.mouse.move(tx, ty, { steps: 3 });
  await page.mouse.up();
  await expect(view).toHaveAttribute('data-duct-points', '-1.6 -0.6,-1.6 -3.4,-2.6 -3.4');

  // The first end chosen by a click on its cross, then Page↑ (the view is seen from above, where
  // Maj cannot lift): 10 cm up, the long side climbs.
  const [[ex, ey]] = await screen(view, [[-1.6, 0.51, -0.6]]) as [[number, number]];
  await page.mouse.click(ex, ey);
  await page.keyboard.press('PageUp');
  await page.keyboard.press('PageUp');
  await expect(view).toHaveAttribute('data-duct-levels', '0.1,0,0');
  await expect(side.locator('[data-duct-chosen]')).toContainText('point 1 à 0,1 m du sol');
  // « Point au sol » brings it back.
  await side.locator('[data-duct-floor-point]').click();
  await expect(view).toHaveAttribute('data-duct-levels', '0,0,0');

  // One step of undo puts back the raised end: the plan's data, recorded by the editor.
  await page.keyboard.press('Control+z');
  await expect(view).toHaveAttribute('data-duct-levels', '0.1,0,0');
  await page.screenshot({ path: test.info().outputPath('conduits-3d.png') });
  await page.keyboard.press('Escape');
  await expect(view).not.toHaveAttribute('data-duct-selected', /./);

  // A duct of the plan chosen from the list, then « ← Tous les outils »: its crosses leave the view.
  await side.locator('[data-duct-item="conduit-1"]').click();
  await expect(view).toHaveAttribute('data-duct-points', '0 3,0 -2');
  await left.locator('[data-tools-back]').click();
  await expect(view).not.toHaveAttribute('data-duct-points', /./);
  // The same ducts in the plan 2D.
  await page.getByRole('button', { name: 'Plan', exact: true }).click();
  await expect(page.getByRole('dialog', { name: 'Plan d’étage' }).locator('canvas[data-plan-canvas]')).toHaveAttribute('data-plan-ducts', '2');
});

test('Conduits : types cul-de-sac et trappe, bouts réglés, plan 2D masqué puis « Éditer en 3D » (CD-2)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.getByRole('tab', { name: 'Outils' }).click();
  await left.locator('[data-tool-tile="ducts"]').click();
  const side = left.locator('[data-duct-side]');
  // Ready since CD-2 (réponse 383): simple, trappe, croisement, montée, cul-de-sac.
  await expect(side.locator('[data-duct-preset]:not([disabled])')).toHaveCount(5);

  // A dead end: its arrival closed.
  await side.locator('[data-duct-preset="dead-end"]').click();
  await expect(side.locator('[data-duct-preset="dead-end"]')).toHaveAttribute('aria-pressed', 'true');
  await side.locator('[data-duct-draw]').click();
  for (const [x, y] of await screen(view, [[-1.2, 0, -0.6], [-2.6, 0, -3.4]])) await page.mouse.click(x, y);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-2');
  await expect(view).toHaveAttribute('data-duct-ends', 'open,cap');

  // Its start shut by a hatch: ⚡ to command it.
  await side.locator('[data-duct-end="0"]').selectOption('hatch');
  await expect(view).toHaveAttribute('data-duct-ends', 'hatch,cap');
  await expect(side.locator('[data-duct-automate="0"]')).toBeVisible();

  // The plan 2D with its ducts hidden, then the duct asked for: shown again, chosen.
  await page.getByRole('button', { name: 'Plan', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Plan d’étage' });
  const plan = dialog.locator('canvas[data-plan-canvas]');
  await dialog.locator('[data-plan-show-ducts]').uncheck();
  await expect(plan).toHaveAttribute('data-plan-ducts-shown', 'false');
  await dialog.locator('[data-plan-close]').click();
  await expect(dialog).toBeHidden();
  await side.locator('[data-duct-open-plan]').click();
  await expect(plan).toHaveAttribute('data-plan-ducts-shown', 'true');
  await expect(plan).toHaveAttribute('data-plan-selection', 'duct:conduit-2');
  // « Éditer en 3D »: the plan closed, the duct chosen in the view's tool.
  await dialog.locator('[data-plan-duct-3d]').click();
  await expect(dialog).toBeHidden();
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-2');
  await expect(side).toBeVisible();

  // A climb: the arrival 25 cm higher, by a ramp on its last side.
  await side.locator('[data-duct-preset="climb"]').click();
  await side.locator('[data-duct-rise]').selectOption('0.25');
  await side.locator('[data-duct-draw]').click();
  for (const [x, y] of await screen(view, [[2.2, 0, 0.8], [2.2, 0, 4.2]])) await page.mouse.click(x, y);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-3');
  await expect(view).toHaveAttribute('data-duct-levels', '0,0.25');
});
