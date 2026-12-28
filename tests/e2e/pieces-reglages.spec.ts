// Lots PIECES-9 et PIECES-10 (greg 2026-12-18 : « il reste encore beaucoup de contrôles de création
// dans le modal plan ») : la pièce choisie se règle entièrement dans l'outil Pièces de la vue 3D
// (style en images, revêtements, lumière, plinthes, réseau) ; les piliers se posent avec leur forme
// et leur côté, un pilier ou un mur choisi dans la vue se règle et se supprime.
import { expect, test, type Locator } from '@playwright/test';
import { fixtureRoom, openTestRoom, openTool, openMeasures } from './helpers';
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

test('Pièces : style en images, plinthes et réseau, pilier rond posé et réglé, mur entre deux pièces supprimé', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  // Hall (x −3..3, z 0..6) and Local technique (x −3..3, z −4..0).
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'rooms');
  const side = page.locator('[data-room-side], [data-room-inspector]');

  // The hall chosen: its card shows the style in pictures; a style given, the skirting and network set.
  await side.locator('[data-room-item="hall"]').click();
  const card = side.locator('[data-room-card]');
  await expect(card.locator('[data-room-theme-card]').first()).toBeVisible();
  await card.locator('[data-room-theme-card="corridor"]').click();
  await expect(card.locator('[data-room-theme-card="corridor"]')).toHaveAttribute('aria-pressed', 'true');
  // PLINTHES-1: their own line, which says what the room has; then their height, colour and material.
  const skirting = card.locator('[data-room-card-part="skirting"]');
  await expect(skirting.locator('> summary')).toHaveText('Plinthes : aucune');
  await skirting.locator('> summary').click();
  await expect(skirting.locator('[data-skirting-height]')).toHaveCount(0);
  await skirting.locator('[data-skirting]').selectOption('wood');
  await expect(skirting.locator('> summary')).toHaveText('Plinthes : en bois, 12 cm');
  await skirting.locator('[data-skirting-height]').selectOption('0.2');
  await expect(skirting.locator('> summary')).toHaveText('Plinthes : en bois, 20 cm');
  await skirting.locator('[data-surface-preset="tiles"]').click();
  await expect(skirting.locator('[data-surface-preset="tiles"]')).toHaveAttribute('aria-pressed', 'true');
  await skirting.locator('[data-skirting-color]').fill('#2f6f8f');
  await expect(skirting.locator('[data-skirting-color]')).toHaveValue('#2f6f8f');
  await expect(skirting.locator('[data-surface-preset="tiles"]')).toHaveAttribute('aria-pressed', 'true');
  await skirting.locator('[data-skirting-reset]').click();
  await expect(skirting.locator('> summary')).toHaveText('Plinthes : en bois, 12 cm');
  await skirting.locator('[data-skirting-height]').selectOption('0.2');
  await card.locator('[data-room-card-part="more"] > summary').click();
  await card.locator('[data-room-network]').selectOption('1');
  await expect(card.locator('[data-room-network]')).toHaveValue('1');
  await card.locator('[data-room-card-part="surfaces"] > summary').click();
  await expect(card.locator('[data-room-surface="floor"]')).toBeVisible();
  await card.locator('[data-room-card-part="light"] > summary').click();
  await expect(card.locator('[data-room-light]')).toBeVisible();

  // A round pillar of 50 cm laid, then made 40 cm, then removed.
  await side.locator('[data-room-mode="pillar"]').click();
  await side.locator('[data-room-pillar-new-shape]').selectOption('round');
  await side.locator('[data-room-pillar-new-size]').fill('0.5');
  await side.locator('[data-room-pillar-new-size]').press('Enter');
  const [[px, py]] = await screen(view, [[1, 0, 3]]) as [[number, number]];
  await page.mouse.click(px, py);
  await expect(view).toHaveAttribute('data-room-pillars', /pilier-1 1 3/);
  const pillar = side.locator('[data-room-pillar-box]');
  await expect(pillar).toBeVisible();
  await expect(pillar.locator('[data-room-pillar-shape]')).toHaveValue('round');
  await expect(pillar.locator('[data-room-pillar-size]')).toHaveValue('0.5');
  await pillar.locator('[data-room-pillar-size]').fill('0.4');
  await pillar.locator('[data-room-pillar-size]').press('Enter');
  await expect(pillar.locator('[data-room-pillar-size]')).toHaveValue('0.4');
  await pillar.locator('[data-room-pillar-remove]').click();
  await expect(view).toHaveAttribute('data-room-pillars', '');

  // The wall between the hall and the technical room chosen in the view, then removed: one room left.
  await side.locator('[data-room-mode="pick"]').click();
  const [[wx, wy]] = await screen(view, [[1.5, 1.2, 0]]) as [[number, number]];
  await page.mouse.click(wx, wy);
  const wall = side.locator('[data-room-wall-box]');
  await expect(wall).toBeVisible();
  await expect(wall.locator('[data-room-wall-line]')).toHaveValue('0');
  await expect(wall.locator('[data-room-wall-remove]')).toBeEnabled();
  await wall.locator('[data-room-wall-remove]').click();
  await expect(side.locator('[data-room-item]')).toHaveCount(1);
});

test('Pièces : une pièce en L tracée angle par angle dans la vue (PIECES-11)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'rooms');
  const side = page.locator('[data-room-side], [data-room-inspector]');
  await expect(side.locator('[data-room-item]')).toHaveCount(2);
  await side.locator('[data-room-mode="shape"]').click();
  const corners = [[4, 0, 0], [6.5, 0, 0], [6.5, 0, 2], [5.5, 0, 2], [5.5, 0, 4], [4, 0, 4]] as const;
  const points = await screen(view, [...corners, corners[0]]);
  // Backspace takes the last corner back: one extra corner clicked, then removed.
  for (const [x, y] of points.slice(0, 3)) await page.mouse.click(x, y);
  await expect(view).toHaveAttribute('data-room-path', '4 0;6.5 0;6.5 2');
  await page.keyboard.press('Backspace');
  await expect(view).toHaveAttribute('data-room-path', '4 0;6.5 0');
  await page.mouse.move(points[2]![0] + 30, points[2]![1] + 30);
  await page.mouse.click(points[2]![0], points[2]![1]);
  await expect(view).toHaveAttribute('data-room-path', '4 0;6.5 0;6.5 2');
  for (const [x, y] of points.slice(3, 6)) await page.mouse.click(x, y);
  await expect(view).toHaveAttribute('data-room-path', '4 0;6.5 0;6.5 2;5.5 2;5.5 4;4 4');
  await page.mouse.click(points[6]![0], points[6]![1]);
  await expect(side.locator('[data-room-item]')).toHaveCount(3);
  const made = await view.getAttribute('data-room-selected');
  expect(made).toBeTruthy();
  await expect(side.locator('[data-room-size]')).toContainText('partie');
});

test('Pièces : tout le niveau, un style pour toutes les pièces, murs plus épais, puis un modèle de plan (PIECES-12)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'rooms');
  const side = page.locator('[data-room-side], [data-room-inspector]');
  const level = side.locator('[data-room-level]');
  await level.locator('summary').click();
  await level.locator('[data-room-level-theme="corridor"]').click();
  for (const id of ['hall', 'local']) {
    const item = side.locator(`[data-room-item="${id}"]`);
    await item.click();
    await expect(side.locator('[data-room-theme-card="corridor"]')).toHaveAttribute('aria-pressed', 'true');
  }
  await level.locator('[data-room-level-wall]').fill('0.2');
  await level.locator('[data-room-level-wall]').press('Enter');
  await expect(level.locator('[data-room-level-wall]')).toHaveValue('0.2');
  await level.locator('[data-room-level-shadows]').check();
  await expect(level.locator('[data-room-level-shadows]')).toBeChecked();
  await level.locator('[data-room-level-preset="single"]').click();
  // LIENS-16: the new plan takes away a hatch that a wire opens; the Lab says so first.
  await expect(page.locator('[data-removal]')).toContainText('Ouvre la trappe du conduit');
  await page.locator('[data-removal-confirm]').click();
  await expect(side.locator('[data-room-item]')).toHaveCount(1);
});

test('Pièces : largeur en chiffres, étage ouvert sur le dessous, trémie avec garde-corps (PIECES-13 à 15)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'rooms');
  const side = page.locator('[data-room-side], [data-room-inspector]');
  // The hall 7 m wide: only its side moves (the technical room keeps 6 m).
  await side.locator('[data-room-item="hall"]').click();
  await openMeasures(page);
  await side.locator('[data-room-width]').fill('7');
  await side.locator('[data-room-width]').press('Enter');
  await expect(view).toHaveAttribute('data-room-boxes', /hall -3 0 7 6/);
  await expect(view).toHaveAttribute('data-room-boxes', /local -3 -4 6 4/);
  // A storey over the hall: its room opened onto the hall, then closed again.
  await openMeasures(page);
  await expect(side.locator('[data-room-open-box]')).toBeHidden();
  await side.locator('[data-room-storey-add]').click();
  await expect(view).toHaveAttribute('data-room-storey', '1');
  const open = side.locator('[data-room-open]');
  await expect(open).toBeVisible();
  await open.check();
  await expect(open).toBeChecked();
  await expect(side.locator('[data-room-message]')).toContainText('ouverte');
  await open.uncheck();
  await expect(open).not.toBeChecked();
  // A hole in that storey's floor, over the hall, with its guard rail; then 3 m wide, then removed.
  await side.locator('[data-room-mode="well"]').click();
  const [[x, y]] = await screen(view, [[0.5, 2.76, 3]]) as [[number, number]];
  await page.mouse.click(x, y);
  await expect(view).toHaveAttribute('data-room-wells', /^tremie-1 1 [\d.-]+ [\d.-]+ 2 2 rail$/);
  const width = side.locator('[data-room-well-width="tremie-1"]');
  await width.fill('3');
  await width.press('Enter');
  await expect(view).toHaveAttribute('data-room-wells', / 3 2 rail$/);
  await side.locator('[data-room-well-remove="tremie-1"]').click();
  await expect(view).toHaveAttribute('data-room-wells', '');
});
