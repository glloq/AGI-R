// Lot TR-2 (docs/60 § 6) : bordures posées depuis « Tracés » du catalogue — rambarde, cordon,
// plinthe, main courante — dans le maillage des tubes ; une rambarde solide arrête le robot.
import { expect, test, type Locator } from '@playwright/test';

test.use({ viewport: { width: 1680, height: 960 } });

async function screen(view: Locator, points: readonly (readonly [number, number, number])[]) {
  await view.evaluate((canvas, value) => {
    delete (canvas as HTMLCanvasElement).dataset.tubeProbeScreen;
    canvas.parentElement!.dataset.tubeProbe = value;
  }, points.map(point => point.join(',')).join(';'));
  await expect(view).toHaveAttribute('data-tube-probe-screen', /,/);
  return (await view.getAttribute('data-tube-probe-screen'))!.split(';').map(pair => pair.split(',').map(Number) as [number, number]);
}
const path = async (view: Locator) => (await view.getAttribute('data-tube-path'))!.split(';').map(point => point.split(',').map(Number));

test('bordures : rambarde et cordon posés depuis le catalogue, dans le maillage des tubes', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await page.goto('./?page=studio&scene=cables-et-tuyaux&edit=1&atelier=construire');
  const view = page.locator('canvas[data-robot-model]');
  await expect(view).toHaveAttribute('data-tubes', '828');
  const left = page.locator('[data-panel="left"]');
  await left.getByRole('button', { name: 'Tracés' }).click();
  await expect(left.getByText('Bordures et rambardes')).toBeVisible();
  const tubes = async () => Number(await view.getAttribute('data-tubes'));

  // A railing across the room: its points are on the floor (no radius off it), it is solid.
  await left.locator('[data-catalog-route="barrier:rambarde"]').click();
  for (const [x, y] of await screen(view, [[-1.8, 0, 0.2], [0, 0, 0.2]])) await page.mouse.click(x, y);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-tube-selected', 'bordure-1');
  const railing = await path(view);
  expect(railing.map(point => point[1])).toEqual([0, 0]);
  const window = page.locator('[data-window="routes"]');
  await expect(window.getByLabel('Sorte de bordure')).toHaveValue('railing');
  await expect(window.locator('[data-tube-solid]')).toBeChecked();
  await expect.poll(tubes).toBeGreaterThan(828);
  const withRailing = await tubes();

  // Higher: the same railing, taller (same points, same triangles); one step of undo.
  await window.getByLabel('Hauteur de la bordure').selectOption('1.2');
  await expect(window.getByLabel('Hauteur de la bordure')).toHaveValue('1.2');
  expect(await path(view)).toEqual(railing);
  // Another kind: a plinth takes its usual height and is no longer solid.
  await window.getByLabel('Sorte de bordure').selectOption('plinth');
  await expect(window.getByLabel('Hauteur de la bordure')).toHaveValue('0.08');
  await expect(window.locator('[data-tube-solid]')).not.toBeChecked();
  await page.keyboard.press('Control+z');
  await expect(window.getByLabel('Sorte de bordure')).toHaveValue('railing');
  // A rope barrier, then a plinth.
  await page.keyboard.press('Escape');
  await left.locator('[data-catalog-route="barrier:cordon"]').click();
  for (const [x, y] of await screen(view, [[-1.8, 0, -0.8], [-0.9, 0, -0.8], [0, 0, -0.8]])) await page.mouse.click(x, y);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-tube-selected', 'bordure-2');
  await expect.poll(tubes).toBeGreaterThan(withRailing);
  // The list of the room names them.
  await expect(window.getByRole('button', { name: /Rambarde « bordure-1 »/ })).toBeVisible();
  await expect(window.getByRole('button', { name: /Cordon « bordure-2 »/ })).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('bordures.png') });
});

test('balisage lumineux : veilleuses au sol et bandeau, un seul maillage non éclairé (lot TR-3)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await page.goto('./?page=studio&scene=cables-et-tuyaux&edit=1&atelier=construire');
  const view = page.locator('canvas[data-robot-model]');
  await expect(view).toHaveAttribute('data-tubes', '828');
  await expect(view).toHaveAttribute('data-glow', '0');
  const left = page.locator('[data-panel="left"]');
  await left.getByRole('button', { name: 'Tracés' }).click();
  await left.locator('[data-catalog-route="glow:veilleuses"]').click();
  for (const [x, y] of await screen(view, [[-1.8, 0, 0.2], [0, 0, 0.2]])) await page.mouse.click(x, y);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-tube-selected', 'balisage-1');
  await expect(view).not.toHaveAttribute('data-glow', '0');
  const dots = Number(await view.getAttribute('data-glow'));
  // Every 25 cm: more lights, the same mesh.
  const window = page.locator('[data-window="routes"]');
  await window.getByLabel('Espacement des veilleuses').selectOption('0.25');
  await expect.poll(async () => Number(await view.getAttribute('data-glow'))).toBeGreaterThan(dots);
  // A strip instead: a flat band, a few triangles; the tubes are untouched.
  await window.getByLabel('Sorte de balisage').selectOption('strip');
  await expect(window.getByLabel('Espacement des veilleuses')).toBeHidden();
  await expect.poll(async () => Number(await view.getAttribute('data-glow'))).toBeLessThan(dots);
  await expect(view).toHaveAttribute('data-tubes', '828');
  await expect(window.getByRole('button', { name: /Bandeau LED « balisage-1 »/ })).toBeVisible();
});
