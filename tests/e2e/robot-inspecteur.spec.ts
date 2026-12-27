// Réglages du robot dans l'inspecteur (greg 2026-12-11) : la ligne « Robot R-01 » de l'arborescence
// ouvre le départ (direct ou depuis la capsule), les modes, les capacités, la batterie et
// l'inactivité ; l'onglet « Robot » de « Réglages niveau » n'existe plus.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { fixtureRoom, openRobotSettings, openTestRoom, selectEntity } from './helpers';
import { hooks } from './ui';

async function downloadRoom(page: Page) {
  const pending = page.waitForEvent('download');
  await page.locator(hooks.open.exporter).click();
  const dialog = page.locator(hooks.dialog.exporter);
  await dialog.locator(hooks.exportNiveau).click();
  await dialog.locator(hooks.fermer).click();
  const { readFileSync } = await import('node:fs');
  return JSON.parse(readFileSync((await (await pending).path())!, 'utf8'));
}

test('départ du robot : de la capsule au départ direct et retour, l’essai suit le choix', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/capsule'), { edit: true });
  const status = page.locator('[data-status]');
  const robot = await openRobotSettings(page);
  const tree = page.locator('[data-tree-item="robot"]');
  await expect(tree).toContainText('Capsule');
  await expect(robot.locator('[data-robot-start="capsule"]')).toBeChecked();
  // Two capsules in the level: which one, and how it opens.
  await expect(robot.locator('[data-robot-capsule]')).toHaveValue('capsule-depart');
  await expect(robot.locator('[data-robot-capsule-opening]')).toHaveValue('full');
  if (process.env.AGI_R_SHOTS) await page.screenshot({ path: `${process.env.AGI_R_SHOTS}/robot-inspecteur-capsule.png` });

  // Straight in robot mode: the capsule stays (a recharge station), R-01 starts in front of it.
  await robot.locator('[data-robot-start="direct"]').check();
  await expect(robot.locator('[data-robot-place]')).toBeVisible();
  await expect(tree).toContainText('Départ');
  let room = await downloadRoom(page);
  expect(room.entities.find((entity: { id: string }) => entity.id === 'capsule-depart').mechanism.start).toBe(false);
  expect(room.spawn[2]).toBeGreaterThan(1);
  if (process.env.AGI_R_SHOTS) await page.screenshot({ path: `${process.env.AGI_R_SHOTS}/robot-inspecteur-direct.png` });
  await page.locator(hooks.tester).click();
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await expect(status).not.toHaveText(/Cliquez pour commencer/);

  // Back to the capsule, the station this time: R-01 starts closed in it.
  await page.locator(hooks.editer).click();
  const again = await openRobotSettings(page);
  await again.locator('[data-robot-start="capsule"]').check();
  await again.locator('[data-robot-capsule]').selectOption('capsule-station');
  room = await downloadRoom(page);
  expect(room.entities.filter((entity: { mechanism?: { type: string; start?: boolean } }) => entity.mechanism?.type === 'capsule' && entity.mechanism.start).map((entity: { id: string }) => entity.id)).toEqual(['capsule-station']);
  // R-01 and the capsule it starts in are one object (greg 2026-12-22): chosen together, whichever is clicked.
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-edit-selection', 'capsule-station');
  await selectEntity(page, 'capsule-depart');
  await expect(page.locator('[data-robot-settings]')).toHaveCount(0);
  await expect(tree).toHaveAttribute('aria-selected', 'false');
  await selectEntity(page, 'capsule-station');
  await expect(page.locator('[data-robot-settings]')).toBeVisible();
  await expect(tree).toHaveAttribute('aria-selected', 'true');
  await selectEntity(page, '');
  await page.locator(hooks.tester).click();
  // R-01 starts closed in it, and it opens by itself (lot BUGS-1).
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-capsule-auto-open', 'true');
});

test('départ depuis la capsule sans capsule dans le niveau : une capsule est posée au départ', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/switch'), { edit: true });
  const robot = await openRobotSettings(page);
  await expect(robot.locator('[data-robot-start="direct"]')).toBeChecked();
  const before = await downloadRoom(page);
  await robot.locator('[data-robot-start="capsule"]').check();
  await expect(robot.locator('[data-robot-capsule-opening]')).toBeVisible();
  const room = await downloadRoom(page);
  const capsule = room.entities.find((entity: { mechanism?: { type: string } }) => entity.mechanism?.type === 'capsule');
  expect(capsule.mechanism.start).toBe(true);
  expect(capsule.position[0]).toBeCloseTo(before.spawn[0], 2);
  expect(capsule.position[2]).toBeCloseTo(before.spawn[2], 2);
  // A first capsule brings R-01 a battery to recharge (ADR 0148), shown in the robot's settings.
  expect(room.battery).toBeTruthy();
  await expect(robot.locator('[data-robot-group="battery"] > summary')).toHaveText('Batterie (limitée)');
  // Ctrl+Z gives the level back as it was, in one step.
  await page.getByRole('button', { name: 'Annuler' }).click();
  await expect(robot.locator('[data-robot-start="direct"]')).toBeChecked();
});

/** Screen points (page coordinates) of ground points, through the line tool's probe. */
async function screen(view: Locator, points: readonly (readonly [number, number])[]) {
  await view.evaluate((canvas, value) => {
    delete (canvas as HTMLCanvasElement).dataset.lineProbeScreen;
    canvas.parentElement!.dataset.lineProbe = value;
  }, points.map(([x, z]) => `${x},${z}`).join(';'));
  await expect(view).toHaveAttribute('data-line-probe-screen', /;|,/);
  return (await view.getAttribute('data-line-probe-screen'))!.split(';').map(pair => pair.split(',').map(Number) as [number, number]);
}

async function drag(page: Page, from: readonly [number, number], to: readonly [number, number]) {
  await page.mouse.move(from[0], from[1]);
  await page.mouse.down();
  for (let step = 1; step <= 6; step++) await page.mouse.move(from[0] + (to[0] - from[0]) * step / 6, from[1] + (to[1] - from[1]) * step / 6);
  await page.mouse.up();
}

test('dans la vue : un clic sur R-01 ouvre ses réglages, le glisser déplace le départ ; la capsule de départ se glisse aussi', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/capsule'), { edit: true });
  const view = page.locator('canvas[data-robot-model]');
  await page.locator('[data-view="plan"]').click();
  // Direct start first: R-01 stands in front of the capsule.
  const robot = await openRobotSettings(page);
  await robot.locator('[data-robot-start="direct"]').check();
  let room = await downloadRoom(page);
  const [sx, , sz] = room.spawn as number[];
  await page.locator('[data-robot-back]').click();
  await expect(page.locator('[data-robot-settings]')).toHaveCount(0);
  // A click on R-01: its settings.
  let [at] = await screen(view, [[sx!, sz!]]);
  await page.mouse.click(at![0], at![1]);
  await expect(page.locator('[data-robot-settings]')).toBeVisible();
  // A drag: the start goes where R-01 is let go, one step of undo.
  [at] = await screen(view, [[sx!, sz!]]);
  const [target] = await screen(view, [[1.5, -1.5]]);
  await drag(page, at!, target!);
  room = await downloadRoom(page);
  expect(room.spawn[0]).toBeCloseTo(1.5, 0);
  expect(room.spawn[2]).toBeCloseTo(-1.5, 0);
  await page.getByRole('button', { name: 'Annuler' }).click();
  expect((await downloadRoom(page)).spawn[0]).toBeCloseTo(sx!, 2);

  // From the capsule again: dragging the capsule moves where R-01 starts.
  await openRobotSettings(page);
  await page.locator('[data-robot-start="capsule"]').check();
  room = await downloadRoom(page);
  const capsule = room.entities.find((entity: { id: string }) => entity.id === 'capsule-depart');
  const [from, to] = await screen(view, [[capsule.position[0], capsule.position[2]], [-1.5, -1]]);
  await drag(page, from!, to!);
  room = await downloadRoom(page);
  const moved = room.entities.find((entity: { id: string }) => entity.id === 'capsule-depart');
  expect(moved.position[0]).toBeCloseTo(-1.5, 0);
  expect(moved.position[2]).toBeCloseTo(-1, 0);
  expect(moved.position[1]).toBeCloseTo(capsule.position[1], 3);
  expect(moved.mechanism.start).toBe(true);
});

test('stations de recharge et animations du robot dans ses réglages', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/switch'), { edit: true });
  const robot = await openRobotSettings(page);
  await robot.locator('[data-robot-group="stations"] > summary').click();
  await robot.locator('[data-robot-add-station]').click();
  // The new station is chosen in the view; the robot's settings list it.
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-edit-selection', /capsule-station/);
  let room = await downloadRoom(page);
  const station = room.entities.find((entity: { mechanism?: { type: string } }) => entity.mechanism?.type === 'capsule');
  expect(station.mechanism.start).toBe(false);
  expect(room.battery).toBeTruthy();
  const again = await openRobotSettings(page);
  await expect(again.locator('[data-robot-group="stations"] > summary')).toHaveText('Stations de recharge (1)');
  // Animations: none yet; the button opens « Animer » on the robot's animations.
  await again.locator('[data-robot-group="animations"] > summary').click();
  await again.locator('[data-robot-animation-new]').click();
  await expect(page.locator('[data-anim-tab="robot"]')).toHaveAttribute('aria-selected', 'true', { timeout: 20_000 });
  room = await downloadRoom(page);
  expect(room.animations?.clips ?? []).toHaveLength(0);
});

test('batterie (greg, 2026-12-25) : 1200 par défaut, conso repliée et charge au départ réglées dans l’inspecteur du robot', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/switch'), { edit: true });
  const robot = await openRobotSettings(page);
  await robot.locator('[data-robot-group="battery"] > summary').click();
  await robot.locator('[data-robot-battery]').check();
  let room = await downloadRoom(page);
  expect(room.battery.capacity).toBe(1200);
  // How long it lasts in play, form by form (greg, 2026-12-25).
  await expect(page.locator('[data-robot-group="battery"]')).toContainText('min en humanoïde bras sortis');
  // Defaults are written as nothing: half folded, full at the start.
  expect(room.battery.compactFactor).toBeUndefined();
  expect(room.battery.startPercent).toBeUndefined();
  const compact = page.locator('[data-robot-battery-field="compactFactor"]');
  await expect(compact).toHaveValue('50');
  await compact.fill('25');
  await compact.dispatchEvent('change');
  const start = page.locator('[data-robot-battery-field="startPercent"]');
  await start.fill('3');
  await start.dispatchEvent('change');
  // The other postures (greg, 2026-12-22).
  const humanoid = page.locator('[data-robot-battery-field="humanoidFactor"]');
  await expect(humanoid).toHaveValue('180');
  await humanoid.fill('250');
  await humanoid.dispatchEvent('change');
  room = await downloadRoom(page);
  expect(room.battery.humanoidFactor).toBeCloseTo(2.5, 6);
  expect(room.battery.armsShare).toBeUndefined();
  expect(room.battery.compactFactor).toBeCloseTo(0.25, 6);
  expect(room.battery.startPercent).toBe(3);
});

test('capsule ouverte en façade : « Se relever à la sortie » se décoche et s’enregistre (CX-2, réponse 500)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/capsule'), { edit: true });
  let robot = await openRobotSettings(page);
  await expect(robot.locator('[data-robot-capsule-stand-up]')).toBeHidden();
  await robot.locator('[data-robot-capsule-opening]').selectOption('facade');
  robot = page.locator('[data-robot-settings]');
  const standUp = robot.locator('[data-robot-capsule-stand-up]');
  await expect(standUp).toBeVisible();
  await expect(standUp).toBeChecked();
  await standUp.uncheck();
  const raiseHead = page.locator('[data-robot-settings] [data-robot-capsule-raise-head]');
  await expect(raiseHead).not.toBeChecked();
  await raiseHead.check();
  const capsule = (await downloadRoom(page)).entities.find((entity: { id: string }) => entity.id === 'capsule-depart').mechanism;
  expect(capsule).toMatchObject({ opening: 'facade', standUp: false, raiseHead: true });
});
