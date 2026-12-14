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
  await expect(side.locator('[data-duct-preset][disabled]')).toHaveCount(1);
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
  // Ready since CD-2 to CD-3 (réponse 383): all but the key or floppy, set aside by greg (2026-12-12).
  await expect(side.locator('[data-duct-preset]:not([disabled])')).toHaveCount(8);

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
  // Self-opening (CD-3): nothing to wire, so no ⚡; then back to a commanded hatch.
  await side.locator('[data-duct-end="0"]').selectOption('auto');
  await expect(view).toHaveAttribute('data-duct-ends', 'auto,cap');
  await expect(side.locator('[data-duct-automate="0"]')).toHaveCount(0);
  await side.locator('[data-duct-end="0"]').selectOption('hatch');
  await expect(view).toHaveAttribute('data-duct-ends', 'hatch,cap');

  // The plan 2D with its ducts hidden, then the duct asked for: shown again, chosen.
  await page.getByRole('button', { name: 'Plan', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Plan d’étage' });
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
  await expect(side).toBeVisible();

  // Its points are balls drawn over everything (lot CD-6), whatever « Traits » says.
  await expect(view).toHaveAttribute('data-edit-handles', /^[1-9]/);
  // A climb: the arrival 25 cm higher, by a ramp on its last side. « ＋ Nouveau conduit » leaves the
  // chosen duct and shows the types again (lot CD-6).
  await expect(side.locator('[data-duct-preset]')).toHaveCount(0);
  await side.locator('[data-duct-new]').click();
  await side.locator('[data-duct-preset="climb"]').click();
  await side.locator('[data-duct-rise]').selectOption('0.25');
  await side.locator('[data-duct-draw]').click();
  for (const [x, y] of await screen(view, [[2.2, 0, 0.8], [2.2, 0, 4.2]])) await page.mouse.click(x, y);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-3');
  await expect(view).toHaveAttribute('data-duct-levels', '0,0.25');

  // An automatic opening (CD-3): the hatch at its arrival opens as R-01 comes.
  await side.locator('[data-duct-new]').click();
  await side.locator('[data-duct-preset="auto"]').click();
  await side.locator('[data-duct-draw]').click();
  for (const [x, y] of await screen(view, [[-2.2, 0, 0.8], [-2.2, 0, 4.2]])) await page.mouse.click(x, y);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-4');
  await expect(view).toHaveAttribute('data-duct-ends', 'open,auto');

  // The key or floppy, set aside (greg, 2026-12-12): not offered at an end, and greyed.
  await expect(side.locator('[data-duct-end="1"] option[value="key"]')).toHaveCount(0);

  // The whole duct taken out (lot CD-6): its button, then Ctrl+Z brings it back; Suppr with no point chosen too.
  await side.locator('[data-duct-remove]').click();
  await expect(side.locator('[data-duct-item="conduit-4"]')).toHaveCount(0);
  await expect(view).not.toHaveAttribute('data-duct-selected', /./);
  await page.keyboard.press('Control+z');
  await expect(side.locator('[data-duct-item="conduit-4"]')).toHaveCount(1);
  await side.locator('[data-duct-item="conduit-4"]').click();
  await view.focus();
  await page.keyboard.press('Delete');
  await expect(side.locator('[data-duct-item="conduit-4"]')).toHaveCount(0);
  await expect(side.locator('[data-duct-preset="locked"]')).toBeDisabled();
});

test('Conduits : téléportation au point cliqué d’un autre conduit, trou au fond qui y mène (CD-2b)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.getByRole('tab', { name: 'Outils' }).click();
  await left.locator('[data-tool-tile="ducts"]').click();
  const side = left.locator('[data-duct-side]');

  // A teleport: the new duct's arrival closed, then a click on « conduit-1 » where R-01 comes out.
  await side.locator('[data-duct-preset="teleport"]').click();
  // The same look as « conduit-1 » (no light): a jump between two looks would show.
  await side.locator('[data-duct-light]').uncheck();
  await side.locator('[data-duct-draw]').click();
  for (const [x, y] of await screen(view, [[-1.2, 0, -0.6], [-2.6, 0, -3.4]])) await page.mouse.click(x, y);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-2');
  await expect(view).toHaveAttribute('data-duct-ends', 'open,cap');
  const [[jx, jy]] = await screen(view, [[0, 0.39, 1.5]]) as [[number, number]];
  await page.mouse.click(jx, jy);
  await expect(view).toHaveAttribute('data-duct-jumps', '1>conduit-1');

  // A hole in its floor, on its first side; into the dark, then to « conduit-1 ».
  await side.locator('[data-duct-add-fall]').click();
  const [[fx, fy]] = await screen(view, [[-1.2, 0.39, -2]]) as [[number, number]];
  await page.mouse.click(fx, fy);
  await expect(view).toHaveAttribute('data-duct-falls', '0:1.4');
  await side.locator('[data-duct-fall-to="0"]').selectOption('conduit-1');
  await expect(view).toHaveAttribute('data-duct-falls', '0:1.4>conduit-1');
  // Taken off again, one by one.
  await side.locator('[data-duct-fall-remove="0"]').click();
  await expect(view).toHaveAttribute('data-duct-falls', '');
  await side.locator('[data-duct-jump-remove="1"]').click();
  await expect(view).toHaveAttribute('data-duct-jumps', '');
});

test('Conduits : le conduit entier glissé par sa poignée centrale, habillage et lumière changés (CD-5)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.getByRole('tab', { name: 'Outils' }).click();
  await left.locator('[data-tool-tile="ducts"]').click();
  const side = left.locator('[data-duct-side]');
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
  await side.locator('[data-duct-chosen-look]').selectOption('galva');
  await expect(side.locator('[data-duct-chosen-look]')).toHaveValue('galva');
  const light = side.locator('[data-duct-chosen-light]');
  const lit = await light.isChecked();
  await light.setChecked(!lit);
  await expect(side.locator('[data-duct-chosen-light]')).toBeChecked({ checked: !lit });
  await side.locator('[data-duct-chosen-height]').selectOption({ index: 0 });
  await expect(side.locator('[data-duct-chosen-look]')).toHaveValue('galva');
});

test('Conduits : grille dans le toit et ventilateur réglés dans la vue 3D, plus dans le plan 2D (greg 2026-12-12)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.getByRole('tab', { name: 'Outils' }).click();
  await left.locator('[data-tool-tile="ducts"]').click();
  const side = left.locator('[data-duct-side]');
  // A straight duct in the middle of the south room (x −3..3, z −4..0), clear of its walls.
  await side.locator('[data-duct-draw]').click();
  for (const [x, y] of await screen(view, [[2.5, 0, -3.4], [-2.5, 0, -3.4]])) await page.mouse.click(x, y);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-2');
  await expect(view).toHaveAttribute('data-duct-grates', '');
  // A fan across its side.
  await side.locator('[data-duct-fan="0"]').check();
  await expect(view).toHaveAttribute('data-duct-fans', '0');
  // An opening in its roof, clicked on the duct: a grate at first, then left open.
  await expect(view).toHaveAttribute('data-duct-centre', /,/);
  const centre = (await view.getAttribute('data-duct-centre'))!.split(',').map(Number);
  await side.locator('[data-duct-add-grate]').click();
  // Near its start (the fan is in its middle), on its roof (the centre handle floats 12 + 25 cm over it).
  const [spot] = await screen(view, [[1.3, centre[1]! - 0.37, -3.5]]);
  await page.mouse.click(spot![0], spot![1]);
  await expect(view).toHaveAttribute('data-duct-grates', /^0:[\d.]+#$/);
  await side.locator('[data-duct-grate]').first().uncheck();
  await expect(view).toHaveAttribute('data-duct-grates', /^0:[\d.]+$/);
  // The plan 2D shows the duct; a click on it only offers the 3D view.
  await page.getByRole('button', { name: 'Plan', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Plan d’étage' });
  await expect(dialog.locator('[data-plan-mode="duct"]')).toHaveCount(0);
  await expect(dialog.locator('canvas[data-plan-canvas]')).toHaveAttribute('data-plan-ducts', /[1-9]/);
  await dialog.locator('[data-plan-close]').click();
});
