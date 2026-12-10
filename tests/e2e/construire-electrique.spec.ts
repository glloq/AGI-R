// Lot TR-10 (docs/67) : « Électrique » propose le chemin de câbles (gouttière ouverte) et le
// passe-câble au sol (rampe basse que le robot franchit), posés comme les autres câbles.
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

test('Électrique : passe-câble au sol posé, changé en chemin de câbles, une étape d’annulation (TR-10)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/cables-et-tuyaux'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  await expect(view).toHaveAttribute('data-tubes', '828');
  const left = page.locator('[data-panel="left"]');
  await left.getByRole('button', { name: 'Tracés' }).click();
  await left.locator('[data-route-tool="cable"]').click();
  for (const id of ['chemin-de-cables', 'chemin-mural', 'passe-cable']) await expect(left.locator(`[data-catalog-route="cable:${id}"]`)).toBeVisible();
  const tubes = async () => Number(await view.getAttribute('data-tubes'));

  // A protector across the floor.
  await left.locator('[data-catalog-route="cable:passe-cable"]').click();
  for (const [x, y] of await screen(view, [[-1.8, 0, 0.6], [0, 0, 0.6]])) await page.mouse.click(x, y);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-tube-selected', /.+/);
  const window = page.locator('[data-window="routes"]');
  const look = window.locator('[data-tube-look]');
  await expect(look).toHaveValue('protector');
  await expect(window.locator('[data-tube-radius]')).toHaveValue('0.015');
  await expect(window.locator('[data-tube-radius] option:checked')).toHaveText('12 cm de large');
  await expect.poll(tubes).toBeGreaterThan(828);
  const protector = await tubes();

  // As a cable tray instead: another shape, one step of undo back.
  await look.selectOption('tray');
  await expect(look).toHaveValue('tray');
  await expect.poll(tubes).not.toBe(protector);
  await view.focus();
  await page.keyboard.press('Control+z');
  await expect(look).toHaveValue('protector');
  await expect.poll(tubes).toBe(protector);
});
