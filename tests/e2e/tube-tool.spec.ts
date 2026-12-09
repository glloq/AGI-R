// Outil « Tracé », profils Câble et Tuyau (docs/55 § 5, lot T1) : poser un câble au sol puis sur un
// mur, un tuyau à angle droit du sol au mur, déplacer un point, changer le diamètre, annuler.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { fixtureRoom, openTestRoom, selectEntity } from './helpers';

// The « Tracés » window sits over the left of the view: a wider page keeps the clicked points clear of it.
test.use({ viewport: { width: 1680, height: 960 } });

async function open(page: Page) {
  await openTestRoom(page, fixtureRoom('salles/cables-et-tuyaux'));
  const view = page.locator('canvas[data-robot-model]');
  await expect(view).toHaveAttribute('data-tubes', '828');
  await page.getByRole('button', { name: 'Éditer' }).click();
  await expect(page.locator('.editor-tools')).toBeVisible();
  return view;
}

/** The room as it is, from « Exporter » in the header. */
async function downloadRoom(page: Page) {
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Exporter la scène' });
  await dialog.getByRole('button', { name: 'Exporter le niveau' }).click();
  await dialog.getByRole('button', { name: 'Fermer' }).click();
  const { readFileSync } = await import('node:fs');
  return JSON.parse(readFileSync((await (await pending).path())!, 'utf8'));
}

/** Screen points (page coordinates) of 3D points, through the tool's diagnostic. */
async function screen(view: Locator, points: readonly (readonly [number, number, number])[]) {
  await view.evaluate((canvas, value) => {
    delete (canvas as HTMLCanvasElement).dataset.tubeProbeScreen;
    canvas.parentElement!.dataset.tubeProbe = value;
  }, points.map(point => point.join(',')).join(';'));
  await expect(view).toHaveAttribute('data-tube-probe-screen', /,/);
  return (await view.getAttribute('data-tube-probe-screen'))!.split(';').map(pair => pair.split(',').map(Number) as [number, number]);
}

const path = async (view: Locator) => (await view.getAttribute('data-tube-path'))!.split(';').map(point => point.split(',').map(Number));
const tubes = async (view: Locator) => Number(await view.getAttribute('data-tubes'));
/** North wall's inner face (z), and points on it and on the floor, clear of the scene's own tubes. */
const NORTH = -2.925;
/** A point as stored (rounded to 0.1 mm). */
const at = (x: number, y: number, z: number, face: number) => [x, y, Math.round(z * 1e4) / 1e4, face];

test('tracé : câble et tuyau à angle droit, point déplacé, diamètre, annulation', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const view = await open(page);
  await view.focus();
  await page.keyboard.press('t');
  await expect(view).toHaveAttribute('data-edit-tool', 'line');
  await page.locator('[data-window="routes"] [data-route-profile="cable"]').click();
  await expect(view).toHaveAttribute('data-route-profile', 'cable');
  const bar = page.locator('.line-bar[aria-label="Câble ou tuyau"]');
  await expect(bar).toBeVisible();

  // A red cable: two points on the floor, one on the north wall, Entrée.
  await bar.locator('[data-tube-color="red"]').click();
  for (const [x, y] of await screen(view, [[0, 0, -0.5], [2.5, 0, -0.5], [2.5, 1, NORTH]])) await page.mouse.click(x, y);
  await expect(view).toHaveAttribute('data-tube-draft', '3');
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-tube-selected', 'cable-1');
  const cable = await path(view);
  // A radius (12 mm) off the floor and off the wall, with their faces (+y, +z).
  expect(cable[0]).toEqual([0, 0.012, -0.5, 3]);
  expect(cable[2]).toEqual(at(2.5, 1, NORTH + 0.012, 5));
  await expect.poll(() => tubes(view)).toBeGreaterThan(828);
  await expect(bar.locator('[data-tube-color="red"]')).toHaveAttribute('aria-pressed', 'true');

  // A pipe from the floor to the north wall: at right angles, along the floor then up the wall.
  await page.keyboard.press('Escape');
  await page.locator('[data-window="routes"] [data-route-profile="pipe"]').click();
  await expect(view).toHaveAttribute('data-route-profile', 'pipe');
  for (const [x, y] of await screen(view, [[-0.5, 0, 0.5], [2.2, 1.2, NORTH]])) await page.mouse.click(x, y);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-tube-selected', 'tuyau-1');
  const pipe = await path(view);
  expect(pipe).toHaveLength(4);
  for (let i = 1; i < pipe.length; i++) expect([0, 1, 2].filter(axis => Math.abs(pipe[i]![axis]! - pipe[i - 1]![axis]!) > 1e-6)).toHaveLength(1);
  expect(pipe.at(-1)).toEqual(at(2.2, 1.2, NORTH + 0.04, 5));
  if (process.env.AGI_R_SAVE_PHOTOS) await view.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/tube-tool.png` });

  // Drag the pipe's last point higher on the wall and aside: one step of undo, the pipe still at
  // right angles (corners added where the part went askew, docs/55 § 5.4).
  const [[fromX, fromY], [toX, toY]] = await screen(view, [[2.2, 1.2, NORTH + 0.04], [2.6, 1.8, NORTH]]) as [[number, number], [number, number]];
  await page.mouse.move(fromX, fromY);
  await page.mouse.down();
  await page.mouse.move((fromX + toX) / 2, (fromY + toY) / 2, { steps: 3 });
  await page.mouse.move(toX, toY, { steps: 3 });
  await page.mouse.up();
  await expect.poll(async () => (await path(view)).at(-1)).toEqual(at(2.6, 1.8, NORTH + 0.04, 5));
  const dragged = await path(view);
  for (let i = 1; i < dragged.length; i++) expect([0, 1, 2].filter(axis => Math.abs(dragged[i]![axis]! - dragged[i - 1]![axis]!) > 1e-6)).toHaveLength(1);

  // A larger diameter keeps the pipe against its surfaces; Ctrl+Z undoes it, then the drag.
  await bar.locator('[data-tube-radius]').selectOption('0.06');
  await expect.poll(async () => (await path(view)).at(-1)).toEqual(at(2.6, 1.8, NORTH + 0.06, 5));
  await view.focus();
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await path(view)).at(-1)).toEqual(at(2.6, 1.8, NORTH + 0.04, 5));
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await path(view)).at(-1)).toEqual(at(2.2, 1.2, NORTH + 0.04, 5));

  // « Supprimer le tracé » of the window's edit bar (lot TR-6): the pipe is gone; then the cable is chosen by a click on it.
  await page.locator('[data-window="routes"] [data-route-delete]').click();
  await expect(view).not.toHaveAttribute('data-tube-selected', /./);
  const [[cx, cy]] = await screen(view, [[1.25, 0.012, -0.5]]) as [[number, number]];
  await page.keyboard.press('Escape');
  await page.mouse.click(cx, cy);
  await expect(view).toHaveAttribute('data-tube-selected', 'cable-1');
});

test('tracé : canalisation à angle droit, plan 2D avec les tracés de la salle (lot T2)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const view = await open(page);
  await view.focus();
  await page.keyboard.press('t');
  await page.locator('[data-window="routes"] [data-route-profile="cable"]').click();
  const bar = page.locator('.line-bar[aria-label="Câble ou tuyau"]');
  // A busbar trunk: its look, its section; from the floor to the north wall at right angles.
  await bar.locator('[data-tube-look]').selectOption('busbar');
  await expect(bar.locator('[data-tube-radius]')).toHaveValue('0.025');
  await expect(bar.locator('[data-tube-radius] option:checked')).toHaveText('10 × 5 cm');
  await expect(bar.locator('[data-tube-sag]')).toBeHidden();
  for (const [x, y] of await screen(view, [[-0.5, 0, 0.5], [2.2, 1.2, NORTH]])) await page.mouse.click(x, y);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-tube-selected', 'cable-1');
  await expect(bar.locator('[data-tube-title]')).toHaveText('Canalisation « cable-1 »');
  const busbar = await path(view);
  expect(busbar).toHaveLength(4);
  expect(busbar.at(-1)).toEqual(at(2.2, 1.2, NORTH + 0.025, 5));
  await expect.poll(() => tubes(view)).toBeGreaterThan(828);
  if (process.env.AGI_R_SAVE_PHOTOS) await view.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/busbar-tool.png` });

  // The floor plan shows the room's 25 routes (17 cables, 7 pipes, the new busbar).
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Plan', exact: true }).click();
  await expect(page.locator('[data-plan-canvas]')).toHaveAttribute('data-plan-routes', '25');
  if (process.env.AGI_R_SAVE_PHOTOS) await page.locator('[data-plan-canvas]').screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/plan-routes.png` });
});

test('tracé : un câble posé sur la cuve la suit quand elle bouge, dans le même pas d’annulation (lot T3)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const view = await open(page);
  await view.focus();
  await page.keyboard.press('t');
  await page.locator('[data-window="routes"] [data-route-profile="cable"]').click();
  // From the floor to the top of the tank (x 2.5–3.5, top at 1.6 m, z 1.8–2.8).
  for (const [x, y] of await screen(view, [[1.5, 0, -0.5], [2.8, 1.6, 2]])) await page.mouse.click(x, y);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-tube-selected', 'cable-1');
  expect((await path(view)).at(-1)).toEqual([2.8, 1.612, 2, 3]);

  // The tank moves 1 m west (« Place et taille »): the cable's end goes with it, the floor end stays.
  await page.locator('[data-tool-mode="select"]').click();
  await selectEntity(page, 'cuve');
  const panel = page.locator('[data-sandbox-editor]');
  await panel.locator('[data-transform] > summary').click();
  await panel.getByLabel('X (m)').fill('2');
  await panel.getByLabel('X (m)').press('Tab');
  await expect(panel.getByLabel('X (m)')).toHaveValue('2');
  const cable = async () => ((await downloadRoom(page)).routes as { id: string; points: number[][]; attach?: unknown }[]).find(route => route.id === 'cable-1')!;
  const moved = await cable();
  expect(moved.points[0]).toEqual([1.5, 0.012, -0.5, 3]);
  expect(moved.points.at(-1)).toEqual([1.8, 1.612, 2, 3]);
  expect(moved.attach).toEqual([{ point: 1, to: 'cuve' }]);

  // One Ctrl+Z: the tank and the cable's end are back.
  await view.focus();
  await page.keyboard.press('Control+z');
  await expect(panel.getByLabel('X (m)')).toHaveValue('3');
  expect((await cable()).points.at(-1)).toEqual([2.8, 1.612, 2, 3]);
});

test('tracé : un tuyau rendu solide garde ses boîtes de collision, au fil des modifications (lot T3c)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const view = await open(page);
  await view.focus();
  await page.keyboard.press('t');
  await page.locator('[data-window="routes"] [data-route-profile="pipe"]').click();
  const bar = page.locator('.line-bar[aria-label="Câble ou tuyau"]');
  await expect(bar.locator('[data-tube-solid]')).toBeVisible();
  // A pipe on the floor, 2 m along x (r = 4 cm).
  for (const [x, y] of await screen(view, [[-0.5, 0, -0.5], [1.5, 0, -0.5]])) await page.mouse.click(x, y);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-tube-selected', 'tuyau-1');
  type Stored = { id: string; solid?: boolean; bodies?: { position: number[]; size: number[] }[] };
  const stored = async (id: string) => ((await downloadRoom(page)).routes as Stored[]).find(route => route.id === id)!;
  expect((await stored('tuyau-1')).bodies).toBeUndefined();

  // Solide: one box, a radius around the part.
  await bar.locator('[data-tube-solid]').check();
  const solid = await stored('tuyau-1');
  expect(solid.solid).toBe(true);
  expect(solid.bodies).toEqual([{ position: [0.5, 0.04, -0.5], size: [2.08, 0.08, 0.08] }]);
  // A larger diameter: the box follows.
  await bar.locator('[data-tube-radius]').selectOption('0.06');
  expect((await stored('tuyau-1')).bodies).toEqual([{ position: [0.5, 0.06, -0.5], size: [2.12, 0.12, 0.12] }]);
  // No longer solid: no box.
  await bar.locator('[data-tube-solid]').uncheck();
  const plain = await stored('tuyau-1');
  expect(plain.solid).toBeUndefined();
  expect(plain.bodies).toBeUndefined();
  // The scene's own solid pipe is exported with its box.
  expect((await stored('solide')).bodies).toHaveLength(1);
});

test('tracé : le premier tube d’une salle qui n’en avait pas est dessiné aussitôt', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/reveil'));
  const view = page.locator('canvas[data-robot-model]');
  await expect(view).not.toHaveAttribute('data-tubes', /./);
  await page.getByRole('button', { name: 'Éditer' }).click();
  await expect(page.locator('.editor-tools')).toBeVisible();
  await view.focus();
  await page.keyboard.press('t');
  await page.locator('[data-window="routes"] [data-route-profile="pipe"]').click();
  // Two points on the floor of the workshop (x −5 to 1), on its east half: clear of the window.
  for (const [x, y] of await screen(view, [[-1.5, 0, -1], [-0.5, 0, -1]])) await page.mouse.click(x, y);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-tube-selected', 'tuyau-1');
  await expect.poll(() => tubes(view)).toBeGreaterThan(0);
});

test('fenêtre « Tracés » : modèles, relier deux objets, fenêtre déplacée (docs/55 § 5.6)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const view = await open(page);
  await view.focus();
  await page.keyboard.press('t');
  const win = page.locator('[data-window="routes"]');
  await expect(win).toBeVisible();
  await expect(page.locator('[data-route-side] [data-route-list-title]')).toHaveText('Tracés de la salle (24)');

  // A fire pipe from the tank to the desk: two clicks, laid at 1.2 m (within the desk: 0.75 m), at right angles.
  await win.locator('[data-route-profile="pipe"]').click();
  await page.locator('[data-route-side] [data-route-preset="incendie"]').click();
  await expect(page.locator('[data-route-side] [data-route-preset="incendie"]')).toHaveAttribute('aria-pressed', 'true');
  await win.locator('[data-route-method="connect"]').click();
  const [[tx, ty], [dx, dy]] = await screen(view, [[3, 1, 1.8], [1.9, 0.6, 0.6]]) as [[number, number], [number, number]];
  await page.mouse.click(tx, ty);
  await expect(view).toHaveAttribute('data-route-first', 'cuve');
  await expect(win.locator('[data-route-steps] li').first()).toHaveText('Départ : « Cuve ».');
  await page.mouse.click(dx, dy);
  await expect(view).toHaveAttribute('data-tube-selected', 'tuyau-1');
  const pipe = await path(view);
  // From the tank's south side (face −z) to the desk's north side (face +z), every part along one axis.
  expect(pipe[0]![3]).toBe(6);
  expect(pipe.at(-1)![3]).toBe(5);
  for (let i = 1; i < pipe.length; i++) expect([0, 1, 2].filter(axis => Math.abs(pipe[i]![axis]! - pipe[i - 1]![axis]!) > 1e-6)).toHaveLength(1);
  await expect(page.locator('[data-route-side] [data-route-list-title]')).toHaveText('Tracés de la salle (25)');
  await expect.poll(() => tubes(view)).toBeGreaterThan(828);

  // A floor marking between the same two: the floor-line tool lays it.
  await win.locator('[data-route-profile="floor-line"]').click();
  await page.locator('[data-route-side] [data-route-preset="sortie"]').click();
  await page.mouse.click(tx, ty);
  await page.mouse.click(dx, dy);
  await expect(view).toHaveAttribute('data-line-selected', 'ligne-1');
  await expect(page.locator('[data-route-side] [data-route-list-title]')).toHaveText('Tracés de la salle (26)');

  // Removed from the list: one step of undo brings it back.
  await page.locator('[data-route-side] [data-route-remove="ligne-1"]').click();
  await expect(page.locator('[data-route-side] [data-route-list-title]')).toHaveText('Tracés de la salle (25)');

  // The window moves by its title bar and stays where it was put.
  const before = (await win.boundingBox())!;
  const head = win.locator('.floating-window-head');
  const grip = (await head.boundingBox())!;
  await page.mouse.move(grip.x + 60, grip.y + grip.height / 2);
  await page.mouse.down();
  await page.mouse.move(grip.x + 360, grip.y + 120, { steps: 5 });
  await page.mouse.up();
  const after = (await win.boundingBox())!;
  expect(after.x - before.x).toBeGreaterThan(250);
  expect(after.y - before.y).toBeGreaterThan(80);
  expect(await page.evaluate(() => localStorage.getItem('agi-r.window.routes'))).toContain('"x"');
});

test('fenêtre « Tracés » : eau le long des murs, liaisons enchaînées (docs/55 § 5.6)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const view = await open(page);
  await view.focus();
  await page.keyboard.press('t');
  const win = page.locator('[data-window="routes"]');
  await win.locator('[data-route-profile="pipe"]').click();
  await page.locator('[data-route-side] [data-route-preset="eau"]').click();
  await win.locator('[data-route-method="connect"]').click();
  const [[tx, ty], [dx, dy], [bx, by]] = await screen(view, [[3, 1, 1.8], [1.9, 0.6, 0.6], [-1.65, 0.8, -1.9]]) as [[number, number], [number, number], [number, number]];
  await page.mouse.click(tx, ty);
  await page.mouse.click(dx, dy);
  await expect(view).toHaveAttribute('data-tube-selected', 'tuyau-1');
  // Chained: the desk is now the start, a third click links it on.
  await expect(view).toHaveAttribute('data-route-first', 'bureau');
  await expect(win.locator('[data-route-message]')).toContainText('« Bureau »');
  await page.mouse.click(bx, by);
  await expect(view).toHaveAttribute('data-tube-selected', 'tuyau-2');
  const pipe = await path(view);
  // Along the east wall, round the corner, along the north wall, all at 0.6 m.
  expect(pipe.some(point => Math.abs(point[0]! - 3.895) < 1e-3 && Math.abs(point[2]! + 2.895) < 1e-3)).toBe(true);
  for (const point of pipe) expect(point[1]).toBeCloseTo(0.6, 3);
  await expect(page.locator('[data-route-side] [data-route-list-title]')).toHaveText('Tracés de la salle (26)');
  // Escape ends the chain.
  await page.keyboard.press('Escape');
  await expect(view).not.toHaveAttribute('data-route-first', /./);

  // The tank (south wall) to the first rack (north wall): two facing walls, joined by the west one.
  const [[cx, cy], [rx, ry]] = await screen(view, [[3, 1, 1.8], [-3.2, 1, -1.9]]) as [[number, number], [number, number]];
  await page.mouse.click(cx, cy);
  await page.mouse.click(rx, ry);
  await expect(view).toHaveAttribute('data-tube-selected', 'tuyau-3');
  const across = await path(view);
  expect(across).toContainEqual([-3.895, 0.6, 2.895, 6]);
  expect(across).toContainEqual([-3.895, 0.6, -2.895, 1]);
});

test('tracé : la souris qui bouge sans changer le brouillon ne reconstruit pas les tracés (docs/55 § 11)', async ({ page }) => {
  const view = await open(page);
  await view.focus();
  await page.keyboard.press('t');
  const win = page.locator('[data-window="routes"]');
  await win.locator('[data-route-profile="pipe"]').click();
  await expect(view).toHaveAttribute('data-route-builds', /\d/);
  const builds = async () => Number(await view.getAttribute('data-route-builds'));
  const before = await builds();
  // Nothing drawn yet: the pointer moves over the room, the routes stay as built.
  const [[ax, ay], [bx, by]] = await screen(view, [[-1.5, 0, -1], [-0.5, 0, -1]]) as [[number, number], [number, number]];
  for (let i = 0; i <= 10; i++) await page.mouse.move(ax + (bx - ax) * i / 10, ay + (by - ay) * i / 10);
  await page.waitForTimeout(300);
  expect(await builds()).toBe(before);
  // A first point: the draft follows the pointer, built again as it changes.
  await page.mouse.click(ax, ay);
  await page.mouse.move(bx, by, { steps: 4 });
  await expect.poll(builds).toBeGreaterThan(before);
});
