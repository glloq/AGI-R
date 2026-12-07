// Outil « Tracé », profils Câble et Tuyau (docs/55 § 5, lot T1) : poser un câble au sol puis sur un
// mur, un tuyau à angle droit du sol au mur, déplacer un point, changer le diamètre, annuler.
import { expect, test, type Locator, type Page } from '@playwright/test';

async function open(page: Page) {
  await page.goto('./?page=studio&scene=cables-et-tuyaux');
  const view = page.locator('canvas[data-robot-model]');
  await expect(view).toHaveAttribute('data-tubes', '814');
  await page.getByRole('button', { name: 'Éditer' }).click();
  await expect(page.locator('.editor-tools')).toBeVisible();
  return view;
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
  await page.locator('.line-bar[aria-label="Ligne au sol"] [data-route-profile="cable"]').click();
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
  await expect.poll(() => tubes(view)).toBeGreaterThan(814);
  await expect(bar.locator('[data-tube-color="red"]')).toHaveAttribute('aria-pressed', 'true');

  // A pipe from the floor to the north wall: at right angles, along the floor then up the wall.
  await page.keyboard.press('Escape');
  await bar.locator('[data-route-profile="pipe"]').click();
  await expect(view).toHaveAttribute('data-route-profile', 'pipe');
  for (const [x, y] of await screen(view, [[-0.5, 0, 0.5], [2.2, 1.2, NORTH]])) await page.mouse.click(x, y);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-tube-selected', 'tuyau-1');
  const pipe = await path(view);
  expect(pipe).toHaveLength(4);
  for (let i = 1; i < pipe.length; i++) expect([0, 1, 2].filter(axis => Math.abs(pipe[i]![axis]! - pipe[i - 1]![axis]!) > 1e-6)).toHaveLength(1);
  expect(pipe.at(-1)).toEqual(at(2.2, 1.2, NORTH + 0.04, 5));
  if (process.env.AGI_R_SAVE_PHOTOS) await view.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/tube-tool.png` });

  // Drag the pipe's last point higher on the wall: one step of undo.
  const [[fromX, fromY], [toX, toY]] = await screen(view, [[2.2, 1.2, NORTH + 0.04], [2.2, 1.8, NORTH]]) as [[number, number], [number, number]];
  await page.mouse.move(fromX, fromY);
  await page.mouse.down();
  await page.mouse.move((fromX + toX) / 2, (fromY + toY) / 2, { steps: 3 });
  await page.mouse.move(toX, toY, { steps: 3 });
  await page.mouse.up();
  await expect.poll(async () => (await path(view)).at(-1)).toEqual(at(2.2, 1.8, NORTH + 0.04, 5));

  // A larger diameter keeps the pipe against its surfaces; Ctrl+Z undoes it, then the drag.
  await bar.locator('[data-tube-radius]').selectOption('0.06');
  await expect.poll(async () => (await path(view)).at(-1)).toEqual(at(2.2, 1.8, NORTH + 0.06, 5));
  await view.focus();
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await path(view)).at(-1)).toEqual(at(2.2, 1.8, NORTH + 0.04, 5));
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await path(view)).at(-1)).toEqual(at(2.2, 1.2, NORTH + 0.04, 5));

  // Suppr on the bar's button: the pipe is gone; then the cable is chosen by a click on it.
  await bar.locator('[data-tube-delete]').click();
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
  await page.locator('.line-bar[aria-label="Ligne au sol"] [data-route-profile="cable"]').click();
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
  await expect.poll(() => tubes(view)).toBeGreaterThan(814);
  if (process.env.AGI_R_SAVE_PHOTOS) await view.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/busbar-tool.png` });

  // The floor plan shows the room's 24 routes (17 cables, 6 pipes, the new busbar).
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Plan', exact: true }).click();
  await expect(page.locator('[data-plan-canvas]')).toHaveAttribute('data-plan-routes', '24');
  if (process.env.AGI_R_SAVE_PHOTOS) await page.locator('[data-plan-canvas]').screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/plan-routes.png` });
});
