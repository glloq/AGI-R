// Lot CD-1 (docs/81 ; greg 2026-12-12) : les conduits du plan réglés dans la vue 3D, depuis l'outil
// « Conduits » de l'onglet Outils. Même donnée que le plan 2D : un conduit tracé ici y apparaît.
import { expect, test, type Locator } from '@playwright/test';
import { fixtureRoom, openTestRoom, openTool } from './helpers';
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

test('Conduits : tracé dans la vue à angle droit, point glissé, monté au clavier, remis au sol (CD-1)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  // Two rooms (x −3..3, z −4..0 and 0..6) and their duct « conduit-1 » along x = 0.
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'ducts');
  const side = page.locator('[data-duct-side], [data-duct-inspector]');
  await expect(side).toBeVisible();
  await expect(left.locator('[data-route-family]')).toHaveText('Conduits');
  // Lot CONDUITS-3: no kinds to choose first, one « Style » card for the next duct.
  await expect(side.locator('[data-duct-style="next"]')).toBeVisible();

  // Laid by clicks on the floor: the second click off both axes adds the corner.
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
  await expect(side.locator('[data-duct-part="end-0"]')).toContainText('0,1 m du sol');
  // « Point au sol » brings it back.
  await side.locator('[data-duct-floor-point]').click();
  await expect(view).toHaveAttribute('data-duct-levels', '0,0,0');

  // One step of undo puts back the raised end: the plan's data, recorded by the editor.
  await page.keyboard.press('Control+z');
  await expect(view).toHaveAttribute('data-duct-levels', '0.1,0,0');
  await page.screenshot({ path: test.info().outputPath('conduits-3d.png') });
  // Échap lets the point go first, then the duct (CONDUITS-3).
  await page.keyboard.press('Escape');
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-2');
  await page.keyboard.press('Escape');
  await expect(view).not.toHaveAttribute('data-duct-selected', /./);

  // A duct of the plan chosen from the list, then another family not opened yet (OUTILS-2): its
  // crosses leave the view with the panel.
  await side.locator('[data-duct-item="conduit-1"]').click();
  await expect(view).toHaveAttribute('data-duct-points', '0 3,0 -2');
  await left.locator('[data-tool-family="deco"]').click();
  await expect(left.locator('[data-tools-open]')).toBeHidden();
  await expect(view).not.toHaveAttribute('data-duct-points', /./);
  // The same ducts in the plan 2D.
  await page.locator(hooks.open.plan).click();
  await expect(page.locator(hooks.dialog.plan).locator('canvas[data-plan-canvas]')).toHaveAttribute('data-plan-ducts', '2');
});

test('Conduits : types cul-de-sac et trappe, bouts réglés, plan 2D masqué puis « Éditer en 3D » (CD-2)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'ducts');
  const side = page.locator('[data-duct-side], [data-duct-inspector]');
  // Lot CONDUITS-3: a plain duct laid, then its ends set where they are, no kind chosen before.
  for (const [x, y] of await screen(view, [[-1.2, 0, -0.6], [-2.6, 0, -3.4]])) await page.mouse.click(x, y);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-2');
  await expect(view).toHaveAttribute('data-duct-ends', 'open,open');
  // Its arrival chosen by a click on its yellow ball, then closed (a dead end).
  const [[ax, ay]] = await screen(view, [[-2.6, 0.51, -3.4]]) as [[number, number]];
  await page.mouse.click(ax, ay);
  await expect(side.locator('[data-duct-part="end-1"]')).toBeVisible();
  await side.locator('[data-duct-end-kind="cap"]').click();
  await expect(view).toHaveAttribute('data-duct-ends', 'open,cap');

  // Its start, from the panel: shut by a hatch, ⚡ to command it.
  await side.locator('[data-duct-pick-end="0"]').click();
  await side.locator('[data-duct-end-kind="hatch"]').click();
  await expect(view).toHaveAttribute('data-duct-ends', 'hatch,cap');
  await expect(side.locator('[data-duct-automate="0"]')).toBeVisible();
  // Self-opening (CD-3): nothing to wire, so no ⚡; then back to a commanded hatch.
  await side.locator('[data-duct-end-kind="auto"]').click();
  await expect(view).toHaveAttribute('data-duct-ends', 'auto,cap');
  await expect(side.locator('[data-duct-automate="0"]')).toHaveCount(0);
  await side.locator('[data-duct-end-kind="hatch"]').click();
  await expect(view).toHaveAttribute('data-duct-ends', 'hatch,cap');

  // The plan 2D with its ducts hidden, then the duct asked for: shown again, chosen.
  await page.locator(hooks.open.plan).click();
  const dialog = page.locator(hooks.dialog.plan);
  const plan = dialog.locator('canvas[data-plan-canvas]');
  await dialog.locator('[data-plan-layers] [data-layer="ducts"]').click();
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
  await expect(side.first()).toBeVisible();

  // Its points are balls drawn over everything (lot CD-6), whatever « Traits » says.
  await expect(view).toHaveAttribute('data-edit-handles', /^[1-9]/);
  // The key or floppy, set aside (greg, 2026-12-12): not offered at an end.
  await side.locator('[data-duct-pick-end="1"]').click();
  await expect(side.locator('[data-duct-end-kind="open"]')).toBeVisible();
  await expect(side.locator('[data-duct-end-kind="key"]')).toHaveCount(0);

  // The whole duct taken out (lot CD-6): its button, then Ctrl+Z brings it back; Suppr with no point chosen too.
  await side.locator('[data-duct-remove]').click();
  await expect(side.locator('[data-duct-item="conduit-2"]')).toHaveCount(0);
  await expect(view).not.toHaveAttribute('data-duct-selected', /./);
  await page.keyboard.press('Control+z');
  await expect(side.locator('[data-duct-item="conduit-2"]')).toHaveCount(1);
  await side.locator('[data-duct-item="conduit-2"]').click();
  await view.focus();
  await page.keyboard.press('Delete');
  await expect(side.locator('[data-duct-item="conduit-2"]')).toHaveCount(0);
});

test('Conduits : téléportation au point cliqué d’un autre conduit, trou au fond qui y mène (CD-2b)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'ducts');
  const side = page.locator('[data-duct-side], [data-duct-inspector]');

  // The same look as « conduit-1 » (no light): a jump between two looks would show.
  await side.locator('[data-duct-light]').uncheck();
  for (const [x, y] of await screen(view, [[-1.2, 0, -0.6], [-2.6, 0, -3.4]])) await page.mouse.click(x, y);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-2');
  // Its arrival made a teleporter (a click on its ball, then « Téléporteur » closes it) and a click on « conduit-1 ».
  const [[ax, ay]] = await screen(view, [[-2.6, 0.51, -3.4]]) as [[number, number]];
  await page.mouse.click(ax, ay);
  await side.locator('[data-duct-end-jump="1"]').click();
  await expect(view).toHaveAttribute('data-duct-ends', 'open,cap');
  await expect(side.locator('[data-duct-jump-hint]')).toBeVisible();
  const [[jx, jy]] = await screen(view, [[0, 0.39, 1.5]]) as [[number, number]];
  await page.mouse.click(jx, jy);
  await expect(view).toHaveAttribute('data-duct-jumps', '1>conduit-1');

  // A hole in its floor where it is clicked (CONDUITS-3), on its first side; into the dark, then to « conduit-1 ».
  const [[fx, fy]] = await screen(view, [[-1.2, 0.39, -1.4]]) as [[number, number]];
  await page.mouse.click(fx, fy);
  await expect(side.locator('[data-duct-part="side-0"]')).toBeVisible();
  await side.locator('[data-duct-here="fall"]').click();
  await expect(view).toHaveAttribute('data-duct-falls', '0:0.8');
  await side.locator('[data-duct-fall-to="0"]').selectOption('conduit-1');
  await expect(view).toHaveAttribute('data-duct-falls', '0:0.8>conduit-1');
  // Taken off again, one by one.
  await side.locator('[data-duct-fall-remove="0"]').click();
  await expect(view).toHaveAttribute('data-duct-falls', '');
  await side.locator('[data-duct-jump-remove="1"]').click();
  await expect(view).toHaveAttribute('data-duct-jumps', '');
  await expect(view).toHaveAttribute('data-duct-ends', 'open,cap');
});

test('Conduits : le conduit entier glissé par sa poignée centrale, habillage et lumière changés (CD-5)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'ducts');
  const side = page.locator('[data-duct-side], [data-duct-inspector]');
  await side.locator('[data-duct-item="conduit-1"]').click();
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-1');
  const before = (await view.getAttribute('data-duct-points'))!;
  await expect(view).toHaveAttribute('data-duct-centre', /,/);
  const centre = (await view.getAttribute('data-duct-centre'))!.split(',').map(Number) as [number, number, number];
  const [from, to] = await screen(view, [centre, [centre[0] - 1, centre[1], centre[2]]]);
  const [cx, cy] = from!;
  const [tx, ty] = to!;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move((cx + tx) / 2, (cy + ty) / 2, { steps: 3 });
  await page.mouse.move(tx, ty, { steps: 3 });
  await page.mouse.up();
  const shifted = before.split(',').map(pair => pair.split(' ').map(Number)).map(([x, z]) => `${Math.round((x! - 1) * 1000) / 1000} ${z}`).join(',');
  await expect(view).toHaveAttribute('data-duct-points', shifted);
  // Ctrl+Z puts it back.
  await page.keyboard.press('Control+z');
  await expect(view).toHaveAttribute('data-duct-points', before);

  // Its dress, from the tool.
  // Lot CONDUITS-3: the same « Style » card as for the next duct, on the chosen one.
  await expect(side.locator('[data-duct-style="chosen"]')).toBeVisible();
  // INSPECTEUR-9: one line until it is opened, then open through every change.
  await expect(side.locator('[data-duct-look="galva"]')).toBeHidden();
  await side.locator('[data-duct-fold="style"] > summary').click();
  await side.locator('[data-duct-look="galva"]').click();
  await expect(side.locator('[data-duct-look="galva"]')).toHaveAttribute('aria-pressed', 'true');
  const light = side.locator('[data-duct-light]');
  const lit = await light.isChecked();
  await light.setChecked(!lit);
  await expect(side.locator('[data-duct-light]')).toBeChecked({ checked: !lit });
  await side.locator('[data-duct-height]').selectOption({ index: 0 });
  await expect(side.locator('[data-duct-look="galva"]')).toHaveAttribute('aria-pressed', 'true');
});

test('Conduits : grille dans le toit et ventilateur réglés dans la vue 3D, plus dans le plan 2D (greg 2026-12-12)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'ducts');
  const side = page.locator('[data-duct-side], [data-duct-inspector]');
  // A straight duct in the middle of the south room (x −3..3, z −4..0), clear of its walls.
  for (const [x, y] of await screen(view, [[2.5, 0, -3.4], [-2.5, 0, -3.4]])) await page.mouse.click(x, y);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-2');
  await expect(view).toHaveAttribute('data-duct-grates', '');
  // Lot CONDUITS-3: the duct clicked where to put things. Near its start (the fan sits in the middle
  // of its side), on its roof (the centre handle floats 12 + 25 cm over it).
  await expect(view).toHaveAttribute('data-duct-centre', /,/);
  const centre = (await view.getAttribute('data-duct-centre'))!.split(',').map(Number);
  const [spot] = await screen(view, [[1.3, centre[1]! - 0.37, -3.4]]);
  await page.mouse.click(spot![0], spot![1]);
  await expect(side.locator('[data-duct-part="side-0"]')).toBeVisible();
  // A fan across that side.
  await side.locator('[data-duct-here="fan"]').click();
  await expect(view).toHaveAttribute('data-duct-fans', '0');
  // An opening in its roof there: a grate at first, then left open.
  await side.locator('[data-duct-here="grate"]').click();
  await expect(view).toHaveAttribute('data-duct-grates', /^0:[\d.]+#$/);
  await side.locator('[data-duct-grate]').first().uncheck();
  await expect(view).toHaveAttribute('data-duct-grates', /^0:[\d.]+$/);
  // The plan 2D shows the duct; a click on it only offers the 3D view.
  await page.locator(hooks.open.plan).click();
  const dialog = page.locator(hooks.dialog.plan);
  await expect(dialog.locator('[data-plan-mode="duct"]')).toHaveCount(0);
  await expect(dialog.locator('canvas[data-plan-canvas]')).toHaveAttribute('data-plan-ducts', /[1-9]/);
  await dialog.locator('[data-plan-close]').click();
});
