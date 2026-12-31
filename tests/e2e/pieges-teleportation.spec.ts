// Lot TELEPORT-1 (note 73 de greg) : un piège de téléportation invisible posé dans une porte du plan,
// depuis l'outil « Pièges de téléportation » d'Outils › Interactions.
import { expect, test, type Locator } from '@playwright/test';
import { fixtureRoom, openTestRoom, openTool } from './helpers';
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

test('Pièges de téléportation : posé dans le passage, arrivée cliquée, tourné, inversé, retiré', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  // Hall (z 0..6) and Local technique (z −4..0); the low passage « passage-conduit » at x 0, z 0.
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'teleport');
  const side = left.locator('[data-teleport-side]');
  const sheet = page.locator('[data-teleport-inspector]');
  await expect(side).toBeVisible();
  await expect(left.locator('[data-route-family]')).toHaveText('Pièges de téléportation');

  // A click on the wall beside the passage puts the trap in it.
  const [[dx, dy]] = await screen(view, [[0.2, 0.3, 0]]) as [[number, number]];
  await page.mouse.click(dx, dy);
  await expect(view).toHaveAttribute('data-teleport-traps', /^piege-1 z[+-] 0,0,0 0$/);
  await expect(view).toHaveAttribute('data-teleport-tool', 'target');

  // Its arrival: a click on the hall's floor.
  const [[tx, ty]] = await screen(view, [[2, 0, 3]]) as [[number, number]];
  await page.mouse.click(tx, ty);
  await expect(view).toHaveAttribute('data-teleport-traps', /^piege-1 z[+-] 2(\.\d+)?,0,3(\.\d+)? 0$/);
  await expect(sheet.locator('[data-teleport-target]')).toContainText('Arrivée');

  const before = (await view.getAttribute('data-teleport-traps'))!.split(' ')[1];
  await sheet.locator('[data-teleport-turn]').selectOption('2');
  await expect(view).toHaveAttribute('data-teleport-traps', / 2$/);
  await sheet.locator('[data-teleport-flip]').click();
  await expect(view).not.toHaveAttribute('data-teleport-traps', new RegExp(` ${before!.replace('+', '\\+')} `));
  await sheet.locator('[data-teleport-remove]').click();
  await expect(view).toHaveAttribute('data-teleport-traps', '');
});
