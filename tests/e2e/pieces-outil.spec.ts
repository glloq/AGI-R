// Lot PIECES-1 (note 19 de greg) : les pièces, murs et piliers du plan créés et déplacés dans la vue 3D,
// depuis l'outil « Pièces » d'Outils › Architecture. Même donnée que le plan 2D.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { fixtureRoom, openFold, openTestRoom, openTool } from './helpers';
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

async function dragBetween(page: Page, view: Locator, from: readonly [number, number, number], to: readonly [number, number, number]) {
  const [[ax, ay], [bx, by]] = await screen(view, [from, to]) as [[number, number], [number, number]];
  await page.mouse.move(ax, ay);
  await page.mouse.down();
  await page.mouse.move((ax + bx) / 2, (ay + by) / 2, { steps: 4 });
  await page.mouse.move(bx, by, { steps: 4 });
  await page.mouse.up();
}

test('Pièces : une pièce tracée dans la vue, déplacée, un pilier posé, renommée puis supprimée', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  // Hall (x −3..3, z 0..6) and Local technique (x −3..3, z −4..0).
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'rooms');
  const side = page.locator('[data-room-side], [data-room-inspector]');
  await expect(side).toBeVisible();
  await expect(left.locator('[data-route-family]')).toHaveText('Pièces');
  await expect(side.locator('[data-room-item]')).toHaveCount(2);

  // A click on the hall's floor chooses it.
  const [[hx, hy]] = await screen(view, [[0, 0, 3]]) as [[number, number]];
  await page.mouse.click(hx, hy);
  await expect(view).toHaveAttribute('data-room-selected', 'hall');
  await expect(side.locator('[data-room-name]')).toHaveValue('Hall');

  // « Nouvelle pièce »: a rectangle dragged on the ground beside the hall.
  await side.locator('[data-room-mode="room"]').click();
  await dragBetween(page, view, [4, 0, 1], [6, 0, 4]);
  await expect(side.locator('[data-room-item]')).toHaveCount(3);
  const made = await view.getAttribute('data-room-selected');
  expect(made).toBeTruthy();
  await expect(view).toHaveAttribute('data-room-boxes', new RegExp(`${made} 4 1 2 3`));

  // « Choisir »: the new room stays chosen.
  await side.locator('[data-room-mode="pick"]').click();
  // Its handle (a ball over its middle, seen over the walls) dragged 1 m further east.
  await dragBetween(page, view, [5, 0.4, 2.5], [6, 0.4, 2.5]);
  await expect(view).toHaveAttribute('data-room-boxes', new RegExp(`${made} 5 1 2 3`));

  // A pillar in it.
  await side.locator('[data-room-mode="pillar"]').click();
  const [[px, py]] = await screen(view, [[6, 0, 2.5]]) as [[number, number]];
  await page.mouse.click(px, py);
  await expect(view).toHaveAttribute('data-room-pillars', /pilier-1 6 2\.5/);

  // Renamed, then removed with its pillar.
  await side.locator('[data-room-mode="pick"]').click();
  await side.locator(`[data-room-item="${made}"]`).click();
  await side.locator('[data-room-name]').fill('Atelier');
  await side.locator('[data-room-name]').press('Enter');
  await expect(side.locator(`[data-room-item="${made}"]`)).toContainText('Atelier');
  await side.locator('[data-room-remove]').click();
  await expect(side.locator('[data-room-item]')).toHaveCount(2);
  await expect(view).toHaveAttribute('data-room-pillars', '');
});

test('Pièces : une cloison glissée dans une pièce ; l’escalier amène son étage (note 22)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'rooms');
  const side = page.locator('[data-room-side], [data-room-inspector]');
  await expect(view).toHaveAttribute('data-room-partitions', '');
  // A wall dragged inside the hall (x −3..3, z 0..6), away from its walls: a partition.
  await side.locator('[data-room-mode="partition"]').click();
  await dragBetween(page, view, [-1, 0, 2], [-1, 0, 4.5]);
  await expect(view).toHaveAttribute('data-room-partitions', /^mur-\d+$/);
  await expect(side.locator('[data-room-message]')).toContainText('Cloison posée');
  // Stairs: one storey only, the one above is added with them (CONTROLE-1; in « Escaliers et ascenseurs »).
  await expect(side.locator('[data-room-mode="stairs"]')).toBeHidden();
  await openTool(left, 'stairs');
  await side.locator('[data-room-mode="stairs"]').click();
  const [[sx, sy]] = await screen(view, [[1, 0, 3]]) as [[number, number]];
  await page.mouse.click(sx, sy);
  await expect(side.locator('[data-room-message]')).toContainText('Escalier posé');
  await expect(view).toHaveAttribute('data-room-stairs', /^escalier-\d+ 0$/);
  await expect(side.locator('[data-room-storey-pick="1"]')).toBeVisible();
  // One sheet at a time in the inspector: the stairs, no more the partition.
  await expect(side.locator('[data-room-stairs-box]')).toBeVisible();
  await expect(side.locator('[data-room-partition-box]')).toBeHidden();
});

test('Pièces : grille du tracé, objets cachés, mur en ligne brisée angle par angle (contrôles du plan 2D)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'rooms');
  const side = page.locator('[data-room-side], [data-room-inspector]');
  // The plan's grid, chosen here; the objects hidden while drawing, then shown again.
  await side.locator('[data-room-mode="partition"]').click();
  await side.locator('[data-room-grid]').selectOption('0.5');
  await expect(side.locator('[data-room-message]')).toContainText('50 cm');
  await openFold(page, 'data-room-display');
  await side.locator('[data-room-layer="objects"]').check();
  await expect(side).not.toHaveAttribute('data-room-hidden', '0');
  await side.locator('[data-room-layer="objects"]').uncheck();
  await expect(side).toHaveAttribute('data-room-hidden', '0');
  // A wall in an L inside the hall (x −3..3, z 0..6), west of the duct (x 0): three clicks, then Entrée.
  await side.locator('[data-room-mode="partition"]').click();
  const corners = await screen(view, [[-2, 0, 2], [-1, 0, 2], [-1, 0, 4.5]]);
  for (const [x, y] of corners) await page.mouse.click(x, y);
  await expect(view).toHaveAttribute('data-room-path', '-2 2;-1 2;-1 4.5');
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-room-partitions', /^mur-\d+$/);
  await expect(side.locator('[data-room-message]')).toContainText('Mur intérieur posé');
});
