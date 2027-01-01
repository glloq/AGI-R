// CONTROLE-1 (greg, 2026-12-31) : tout outil dit dans l'inspecteur à quoi il sert et comment il se
// manie, ce qu'il pose est choisi et réglé à droite, et un clic pose chaque chose à sa place.
import { expect, test, type Locator } from '@playwright/test';
import { openTool } from './helpers';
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

test('Outils : chaque outil ouvert se présente dans l’inspecteur ; un objet choisi prend sa place', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await page.goto('./?page=studio&scene=vide&edit=1&atelier=construire');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-edit-selection', '');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  const about = page.locator('[data-tool-about]');
  const keys = await left.locator('[data-tool-tile]').evaluateAll(tiles => tiles.map(tile => (tile as HTMLElement).dataset.toolTile!));
  expect(keys.length).toBeGreaterThan(20);
  for (const key of keys) {
    await openTool(left, key);
    await expect(about).toHaveAttribute('data-tool-about', key);
    await expect(about).toBeVisible();
    await expect(about.locator('dd')).toHaveCount(3);
  }
  // A speaker posed by a click: on a wall, at ear height, chosen; the tool's text gives way to its settings.
  await openTool(left, 'speaker');
  await left.locator('[data-equipment-model="speaker"]').press('Enter');
  await expect(page.locator('[data-edit-label]')).toHaveValue(/Haut-parleur/);
  await expect(about).toBeHidden();
  expect(Number(await page.locator('[data-edit-position]').nth(1).inputValue())).toBeGreaterThan(1.2);
});

test('Escaliers et trappes : l’étage manquant s’ajoute, chaque chose posée se règle à droite', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await page.goto('./?page=studio&scene=vide&edit=1&atelier=construire');
  const view = page.locator('canvas[data-robot-model]');
  await expect(view).toHaveAttribute('data-edit-selection', '');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'stairs');
  const tool = left.locator('[data-room-side]'), sheet = page.locator('[data-room-inspector]');
  // A lift in a one-storey level: the storey above comes with it, in one step of undo.
  await tool.locator('[data-room-mode="lift"]').click();
  const box = (await view.boundingBox())!;
  await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.55);
  await expect(view).toHaveAttribute('data-room-lifts', /^ascenseur-1 1 /);
  await expect(tool.locator('[data-room-storey-pick="1"]')).toBeVisible();
  await expect(sheet.locator('[data-room-lift-mode]')).toBeVisible();
  await tool.locator('[data-room-mode="pick"]').click();
  await page.keyboard.press('Escape');
  await expect(sheet).toHaveCount(0);
  // Chosen again from the tool's list, then from the view with no tool at all.
  await tool.locator('[data-room-part="lift ascenseur-1"]').click();
  await expect(sheet.locator('[data-room-lift-mode]')).toBeVisible();
  // A hatch in the floor of the new storey, in « Pièces »: its sheet alone.
  await openTool(left, 'rooms');
  await tool.locator('[data-room-storey-pick="1"]').click();
  await tool.locator('[data-room-mode="hatch"]').click();
  const floor = Number(await view.getAttribute('data-room-floor'));
  const [x, z] = (await view.getAttribute('data-room-lifts'))!.split(' ').slice(2, 4).map(Number) as [number, number];
  const [[hx, hy]] = await screen(view, [[x > 0 ? x - 2.5 : x + 2.5, floor, z]]) as [[number, number]];
  await page.mouse.click(hx, hy);
  await expect(view).toHaveAttribute('data-room-hatches', /^trappe-1 1 /);
  await expect(sheet.locator('[data-room-hatches-box]')).toBeVisible();
  await expect(sheet.locator('[data-room-lifts-box]')).toBeHidden();
  await sheet.locator('[data-room-hatch-remove]').click();
  await expect(view).toHaveAttribute('data-room-hatches', '');
});

test('Glisser une tuile à côté de son support : elle va au support le plus proche ; « Relier » part du sol', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await page.goto('./?page=studio&scene=vide&edit=1&atelier=construire');
  const view = page.locator('canvas[data-robot-model]');
  await expect(view).toHaveAttribute('data-edit-selection', '');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  const [wall, near, open, far] = await screen(view, [[4.6, 1.1, 0.1], [2.6, 0, 1], [2.2, 0, 2], [6, 0, 3.6]]) as [[number, number], [number, number], [number, number], [number, number]];
  const box = (await view.boundingBox())!;
  const drag = (tile: Locator, [x, y]: readonly [number, number]) => tile.dragTo(view, { targetPosition: { x: x - box.x, y: y - box.y } });
  const place = async () => (await page.locator('[data-edit-position]').evaluateAll(fields => fields.map(field => Number((field as HTMLInputElement).value)))) as [number, number, number];
  // A cupboard let go over a wall stands on the floor, against that wall.
  await openTool(left, 'furnishing');
  await drag(left.locator('[data-equipment-model="prefab:dressed-cabinet"]'), wall);
  await expect(page.locator('[data-edit-label]')).toHaveValue(/Armoire/);
  const [cx, cy, cz] = await place();
  expect(cy).toBeLessThan(1);
  expect(Math.abs(cx - 4.6)).toBeLessThan(0.1);
  expect(cz).toBeLessThan(0.6);
  await drag(left.locator('[data-equipment-model="prefab:dressed-desk"]'), open);
  await expect(page.locator('[data-edit-label]')).toHaveValue(/Bureau/);
  await drag(left.locator('[data-equipment-model="prefab:dressed-server-rack"]'), far);
  await expect(page.locator('[data-edit-label]')).toHaveValue(/Baie/);
  // A poster of the game let go on the floor in front of a wall hangs on it.
  await openTool(left, 'display');
  await left.locator('[data-equipment-posters] > summary').click();
  await drag(left.locator('[data-equipment-poster]').first(), near);
  await expect(page.locator('[data-edit-label]')).toHaveValue(/Affiche/);
  const [, py, pz] = await place();
  expect(py).toBeGreaterThan(1);
  expect(pz).toBeLessThan(0.2);
  // « Relier », from the keyboard of the desk: the cable lies on the floor, not at desk height.
  await openTool(left, 'cable');
  await left.locator('[data-route-preset="cable-sol"], [data-catalog-route="cable:cable-sol"]').first().click();
  await left.locator('[data-route-free="connect"]').click();
  for (const [x, y] of await screen(view, [[2.2, 0.76, 2], [6, 1.5, 3.6]])) await page.mouse.click(x, y);
  await expect(view).toHaveAttribute('data-tube-path', /;/);
  const heights = (await view.getAttribute('data-tube-path'))!.split(';').map(point => Number(point.split(',')[1]));
  expect(Math.max(...heights)).toBeLessThan(0.05);
});
