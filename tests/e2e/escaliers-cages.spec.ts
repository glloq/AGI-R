// Lot ESC-1 et CONSTRUIRE-4 (greg 2026-12-18 : « prévoir une pièce spécifique en hauteur qui permet de relier
// facilement les étages […] dans la partie escalier des outils ») ; PIECES-17 et 18 (« afficher les points des
// angles déjà dessinés », « on ne voit pas l'emplacement final du mur avant de relâcher »).
import { expect, test, type Locator, type Page } from '@playwright/test';
import { fixtureRoom, openFold, openTestRoom, openTool, openMeasures } from './helpers';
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

async function drag(page: Page, [ax, ay]: readonly [number, number], [bx, by]: readonly [number, number], release = true) {
  await page.mouse.move(ax, ay);
  await page.mouse.down();
  await page.mouse.move((ax + bx) / 2, (ay + by) / 2, { steps: 4 });
  await page.mouse.move(bx, by, { steps: 4 });
  if (release) await page.mouse.up();
}

test('Escaliers et ascenseurs : cages sur plusieurs étages, humain ou robot, retirées', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 120_000);
  // Hall (x −3..3, z 0..6) and Local technique (x −3..3, z −4..0), 2,6 m high.
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'stairs');
  const side = page.locator('[data-room-side], [data-room-inspector]');
  await expect(side).toBeVisible();
  // Only the ways between storeys: no room drawing here, the catalogue's ramps and lifts below.
  await expect(side.locator('[data-room-mode="room"]')).toBeHidden();
  await expect(side.locator('[data-room-mode="core"]:not([data-room-core-preset])')).toBeVisible();
  await expect(left.locator('[data-equipment-model="lift"]')).toBeVisible();

  // A human lift from the ground floor to « Étage 2 » (storeys added), beside the technical room.
  // Its own button (ESC-5): « Ascenseur à étages », the stairwell types hidden.
  await side.locator('[data-room-core-preset="lift"]').click();
  await expect(side.locator('[data-room-core-preset="lift"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(side.locator('[data-room-core-kind-box]')).toBeHidden();
  await side.locator('[data-room-core-climber]').selectOption('human');
  await side.locator('[data-room-core-to]').selectOption('2');
  await expect(side.locator('[data-room-core-need]')).toContainText('2,24 × 2,24 m');
  const [a, b] = await screen(view, [[3.1, 0, -3.6], [5.6, 0, -1]]) as [[number, number], [number, number]];
  await drag(page, a, b);
  await expect(view).toHaveAttribute('data-room-cores', /^cage-1 lift human 0 2$/);
  await expect(side.locator('[data-room-storey-pick]')).toHaveCount(3);
  await expect(side.locator('[data-room-message]')).toContainText('Ascenseur (humain) créé');

  // A robot stairwell round a square core, ground floor to « Étage 1 », beside the hall.
  await side.locator('[data-room-mode="core"]:not([data-room-core-preset])').click();
  await side.locator('[data-room-core-kind]').selectOption('around');
  await side.locator('[data-room-core-climber]').selectOption('robot');
  await side.locator('[data-room-core-to]').selectOption('1');
  const [c, d] = await screen(view, [[3.1, 0, 0.5], [6.4, 0, 5.2]]) as [[number, number], [number, number]];
  await drag(page, c, d);
  await expect(view).toHaveAttribute('data-room-cores', /cage-2 around robot 0 1/);
  await expect(view).toHaveAttribute('data-room-stairs', /escalier-\d+ 0/);

  // Too small: refused, and why.
  await side.locator('[data-room-core-kind]').selectOption('landing');
  const [e, f] = await screen(view, [[-6, 0, 1], [-4, 0, 2]]) as [[number, number], [number, number]];
  await drag(page, e, f);
  await expect(side.locator('[data-room-message]')).toContainText('il faut au moins');

  // The lift's core removed with its rooms.
  await side.locator('[data-room-core-remove="cage-1"]').click();
  await expect(view).toHaveAttribute('data-room-cores', /^cage-2 around robot 0 1$/);
  await page.screenshot({ path: test.info().outputPath('cages-escalier.png') });
});

test('Pièces : angles et lignes au sol de l’étage, accroche, mur fantôme pendant le glissé (PIECES-17, 18)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 120_000);
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'rooms');
  const side = page.locator('[data-room-side], [data-room-inspector]');
  await side.locator('[data-room-mode="room"]').click();
  // The two rooms' corners: 6 points at the floor.
  await expect(view).toHaveAttribute('data-room-corners', '6');
  // The pointer near the hall's north-east corner (3, 6): it snaps there.
  const [[hx, hy]] = await screen(view, [[3.15, 0, 5.9]]) as [[number, number]];
  await page.mouse.move(hx, hy);
  await expect(view).toHaveAttribute('data-room-snap', '3 6');
  await page.mouse.move(hx + 200, hy);
  await expect(view).toHaveAttribute('data-room-snap', '');

  // A wall dragged in « Choisir »: before release, where it goes (accepted), then gone on release.
  await side.locator('[data-room-mode="pick"]').click();
  const [w, x] = await screen(view, [[3, 1.2, 3], [4, 1.2, 3]]) as [[number, number], [number, number]];
  await drag(page, w, x, false);
  await expect(view).toHaveAttribute('data-room-wall-preview', /^(3\.[6-9]\d*|4(\.[0-4]\d*)?) ok$/);
  await expect(view).toHaveAttribute('data-room-corners', '6');
  await page.screenshot({ path: test.info().outputPath('mur-fantome.png') });
  await page.mouse.up();
  await expect(view).toHaveAttribute('data-room-wall-preview', '');
  await expect(view).toHaveAttribute('data-room-boxes', /hall -3 0 (6\.[6-9]\d*|7(\.[0-4]\d*)?) 6/);
});

test('Pièces : hauteur d’étage fixe, une grande pièce traverse l’étage du dessus (PIECES-19)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 120_000);
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'rooms');
  const side = page.locator('[data-room-side], [data-room-inspector]');
  // A storey over the technical room only.
  await side.locator('[data-room-item="local"]').click();
  await side.locator('[data-room-storey-add]').click();
  await side.locator('[data-room-storey-pick="0"]').click();
  await openFold(page, 'data-room-display');
  const field = side.locator('[data-room-storey-height]');
  await expect(field).toHaveAttribute('placeholder', 'auto (2,6)');
  await field.fill('2.6');
  await field.press('Enter');
  await expect(side.locator('[data-room-message]')).toContainText('Hauteur de l’étage : 2,6 m');
  // The hall at 5 m: it goes up through « Étage 1 », nothing over it.
  await side.locator('[data-room-item="hall"]').click();
  await openMeasures(page);
  await side.locator('[data-room-height-value]').fill('5');
  await side.locator('[data-room-height-value]').press('Enter');
  await expect(view).toHaveAttribute('data-room-heights', /hall 5 0/);
  await expect(side.locator('[data-room-size]')).toContainText('monte jusqu’à « Étage 1 »');
  // The technical room has a room over it: refused, and why.
  await side.locator('[data-room-item="local"]').click();
  await side.locator('[data-room-height-value]').fill('5');
  await side.locator('[data-room-height-value]').press('Enter');
  await expect(side.locator('[data-room-message]')).toContainText('traverse');
  await expect(view).toHaveAttribute('data-room-heights', /local 2\.6 0/);
  await page.screenshot({ path: test.info().outputPath('hauteur-etage.png') });
});

test('Escaliers : aperçu avant le clic, molette pour tourner, cage posée d’un clic contre un mur (ESC-2)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 120_000);
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'rooms');
  const side = page.locator('[data-room-side], [data-room-inspector]');
  await side.locator('[data-room-item="hall"]').click();
  await side.locator('[data-room-storey-add]').click();
  await openTool(left, 'stairs');
  await side.locator('[data-room-storey-pick="0"]').click();

  // Simple stairs: seen under the pointer, turned with the wheel, laid the way shown.
  await side.locator('[data-room-mode="stairs"]').click();
  const [[sx, sy]] = await screen(view, [[-2.5, 0, 1.5]]) as [[number, number]];
  await page.mouse.move(sx - 20, sy);
  await page.mouse.move(sx, sy, { steps: 3 });
  await expect(view).toHaveAttribute('data-room-preview', '+x ok');
  await page.mouse.wheel(0, 100);
  await expect(view).toHaveAttribute('data-room-preview', /^\+z /);
  await page.mouse.wheel(0, -100);
  await expect(view).toHaveAttribute('data-room-preview', '+x ok');
  await page.mouse.click(sx, sy);
  await expect(view).toHaveAttribute('data-room-chosen-stairs', /^escalier-\d+ \+x human /);

  // A stair core laid with one click east of the technical room, against its wall.
  await side.locator('[data-room-mode="core"]:not([data-room-core-preset])').click();
  await side.locator('[data-room-core-kind]').selectOption('around');
  await side.locator('[data-room-core-climber]').selectOption('robot');
  await side.locator('[data-room-core-to]').selectOption('1');
  const [[cx, cy]] = await screen(view, [[5.2, 0, -2]]) as [[number, number]];
  await page.mouse.move(cx - 20, cy);
  await page.mouse.move(cx, cy, { steps: 3 });
  // Turned by itself: its way in on the wall of the technical room (docs/252), the only wall near.
  await expect(view).toHaveAttribute('data-room-preview', '+x ok entrée');
  await page.mouse.wheel(0, 100);
  await expect(view).toHaveAttribute('data-room-preview', '+x ok entrée');
  await page.mouse.click(cx, cy);
  await expect(view).toHaveAttribute('data-room-cores', /^cage-1 around robot 0 1$/);
  await page.screenshot({ path: test.info().outputPath('apercu-escaliers.png') });
});

test('un clic dans la pièce pose l’ascenseur derrière le mur ; la pièce tracée à l’étage s’ouvre dessus (LIENS-12)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 120_000);
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'stairs');
  const side = page.locator('[data-room-side], [data-room-inspector]');
  await side.locator('[data-room-core-preset="lift"]').click();
  const [inside] = await screen(view, [[2.6, 0, 3]]) as [[number, number]];
  await page.mouse.click(...inside);
  await expect(view).toHaveAttribute('data-room-cores', /^cage-1 lift robot 0 1$/);

  // Upstairs, against the shaft (x 3..4,24): joined to it, solid walls chosen.
  await openTool(left, 'rooms');
  await side.locator('[data-room-storey-pick="1"]').click();
  await side.locator('[data-room-mode="room"]').click();
  const elevation = 2.76;
  const [a, b] = await screen(view, [[-0.5, elevation, 1.5], [2.95, elevation, 4.5]]) as [[number, number], [number, number]];
  await drag(page, a, b);
  await expect(side.locator('[data-room-message]')).toContainText('ouverte sur « Ascenseur (étage 1) »');
});

test('cage à tapis roulant collée au mur, comme l’ascenseur : aperçu, entrée du même côté, deux sens (docs/252)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 120_000);
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'stairs');
  const side = page.locator('[data-room-side], [data-room-inspector]');
  await side.locator('[data-room-core-preset="belt"]').click();
  await expect(side.locator('[data-room-core-preset="belt"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(side.locator('[data-room-core-climber-box]')).toBeHidden();
  // Inside the hall, near its east wall: shown on the other side of it, its way in on that wall.
  const [[x, y]] = await screen(view, [[2.6, 0, 3]]) as [[number, number]];
  await page.mouse.move(x - 20, y);
  await page.mouse.move(x, y, { steps: 3 });
  await expect(view).toHaveAttribute('data-room-preview', '+x ok entrée');
  await page.screenshot({ path: test.info().outputPath('zone-2d.png') });
  await page.mouse.click(x, y);
  await expect(view).toHaveAttribute('data-room-cores', /^cage-1 belt robot 0 1$/);
  await expect(side.locator('[data-room-message]')).toContainText('Pas encore d’entrée');
  const both = side.locator('[data-room-core-two-way="cage-1"]');
  await expect(both).toBeChecked();
  await both.uncheck();
  await expect(side.locator('[data-room-message]')).toContainText('vers le haut seulement');
  await both.check();
  // How high it climbs, changed once laid: in the list, then on the stairwell clicked.
  await side.locator('[data-room-core-list-top="cage-1"]').selectOption('3');
  await expect(view).toHaveAttribute('data-room-cores', /^cage-1 belt robot 0 3$/);
  await expect(side.locator('[data-room-storey-pick]')).toHaveCount(4);
  await side.locator('[data-room-storey-pick="0"]').click();
  await side.locator('[data-room-mode="pick"]').click();
  const [[sx, sy]] = await screen(view, [[3.6, 0.02, 3]]) as [[number, number]];
  await page.mouse.click(sx, sy);
  const top = side.locator('[data-room-core-top]');
  await expect(top).toHaveValue('3');
  await page.screenshot({ path: test.info().outputPath('cage-etages.png') });
  await top.selectOption('1');
  await expect(view).toHaveAttribute('data-room-cores', /^cage-1 belt robot 0 1$/);
  await expect(side.locator('[data-room-storey-pick]')).toHaveCount(2);
  // Upstairs, a room drawn against it opens in front of its way in, solid walls chosen.
  await openTool(left, 'rooms');
  await side.locator('[data-room-storey-pick="1"]').click();
  await side.locator('[data-room-mode="room"]').click();
  const [a, b] = await screen(view, [[-0.5, 2.76, 0.5], [2.95, 2.76, 5.5]]) as [[number, number], [number, number]];
  await drag(page, a, b);
  await expect(side.locator('[data-room-message]')).toContainText('ouverte sur « Cage d’escalier (étage 1) »');
  await page.screenshot({ path: test.info().outputPath('cage-tapis.png') });
});

test('la hauteur d’une pièce change : la cage posée contre elle suit, puis revient', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 120_000);
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'stairs');
  const side = page.locator('[data-room-side], [data-room-inspector]');
  await side.locator('[data-room-core-preset="belt"]').click();
  const [[x, y]] = await screen(view, [[2.6, 0, 3]]) as [[number, number]];
  await page.mouse.move(x - 20, y);
  await page.mouse.move(x, y, { steps: 3 });
  await expect(view).toHaveAttribute('data-room-preview', '+x ok entrée');
  await page.mouse.click(x, y);
  await expect(view).toHaveAttribute('data-room-cores', /^cage-1 belt robot 0 1$/);
  const boxes = await view.getAttribute('data-room-boxes');
  await openTool(left, 'rooms');
  await side.locator('[data-room-storey-pick="0"]').click();
  await side.locator('[data-room-item="hall"]').click();
  await openMeasures(page);
  const height = side.locator('[data-room-height-value]');
  await height.fill('4');
  await height.press('Enter');
  await expect(view).toHaveAttribute('data-room-heights', /hall 4 0/);
  await expect(view).not.toHaveAttribute('data-room-boxes', boxes!);
  await page.screenshot({ path: test.info().outputPath('cage-haute.png') });
  await height.fill('2.6');
  await height.press('Enter');
  await expect(view).toHaveAttribute('data-room-boxes', boxes!);
});
