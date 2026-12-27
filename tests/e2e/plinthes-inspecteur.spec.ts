// PLINTHES-1 (greg 2026-12-26 : « je ne trouve pas où paramétrer les plinthes ») : un mur choisi dans
// la vue montre les plinthes de sa pièce dans l'inspecteur ; mises, hautes de 20 cm, puis retirées.
import { expect, test, type Locator } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

test.use({ viewport: { width: 1680, height: 960 } });

async function screen(view: Locator, point: readonly [number, number, number]) {
  await view.evaluate((canvas, value) => { canvas.parentElement!.dataset.tubeProbe = value; }, point.join(','));
  await expect(view).toHaveAttribute('data-tube-probe-screen', /,/);
  return (await view.getAttribute('data-tube-probe-screen'))!.split(',').map(Number) as [number, number];
}

test('inspecteur : les plinthes de la pièce, depuis un de ses murs', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  // Hall (x −3..3, z 0..6), its north wall at z 0 shared with the technical room.
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const [x, y] = await screen(view, [1.5, 1.2, 0.05]);
  await page.mouse.click(x, y);
  const box = page.locator('[data-plan-room-skirtings]:visible').first();
  await expect(box.locator('> summary')).toHaveText('Plinthes aucune');
  // Opened and changed at once, before the browser says « toggle »: it stays open all the same.
  await box.evaluate(node => {
    node.querySelector('summary')!.click();
    const style = node.querySelector<HTMLSelectElement>('[data-skirting]')!;
    style.value = 'painted';
    style.dispatchEvent(new Event('change'));
  });
  await expect(box.locator('> summary')).toHaveText('Plinthes peintes, 8 cm');
  await box.locator('[data-skirting-height]').selectOption('0.2');
  await expect(box.locator('> summary')).toHaveText('Plinthes peintes, 20 cm');
  await box.locator('[data-surface-preset="brick"]').click();
  await expect(box.locator('[data-surface-preset="brick"]')).toHaveAttribute('aria-pressed', 'true');
  await page.screenshot({ path: test.info().outputPath('plinthes.png') });
  await box.locator('[data-skirting]').selectOption('');
  await expect(box.locator('> summary')).toHaveText('Plinthes aucune');
});
