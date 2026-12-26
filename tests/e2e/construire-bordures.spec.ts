// Lot TR-2 (docs/60 § 6) : bordures posées depuis « Tracés » du catalogue — rambarde, cordon,
// plinthe, main courante — dans le maillage des tubes ; une rambarde solide arrête le robot.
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
const path = async (view: Locator) => (await view.getAttribute('data-tube-path'))!.split(';').map(point => point.split(',').map(Number));

test('bordures : rambarde et cordon posés depuis le catalogue, dans le maillage des tubes', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/cables-et-tuyaux'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  await expect(view).toHaveAttribute('data-tubes', '828');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  // OUTILS-2: the family « Déco et construction » on the left shows its tools on top.
  await left.locator('[data-tool-family="deco"]').click();
  await expect(left.getByRole('button', { name: 'Rambardes et cordons' })).toBeVisible();
  const tubes = async () => Number(await view.getAttribute('data-tubes'));

  // A railing across the room: its points are on the floor (no radius off it), it is solid.
  await openTool(left, 'barrier');
  await left.locator('[data-catalog-route="barrier:rambarde"]').click();
  for (const [x, y] of await screen(view, [[-1.8, 0, 0.2], [0, 0, 0.2]])) await page.mouse.click(x, y);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-tube-selected', 'bordure-1');
  const railing = await path(view);
  expect(railing.map(point => point[1])).toEqual([0, 0]);
  const window = page.locator('[data-route-panel]');
  await expect(window.getByLabel('Sorte de bordure')).toHaveValue('railing');
  await expect(window.locator('[data-tube-solid]')).toBeChecked();
  await expect.poll(tubes).toBeGreaterThan(828);
  const withRailing = await tubes();

  // Higher: the same railing, taller (same points, same triangles); one step of undo.
  await window.getByLabel('Hauteur de la bordure').selectOption('1.2');
  await expect(window.getByLabel('Hauteur de la bordure')).toHaveValue('1.2');
  expect(await path(view)).toEqual(railing);
  // Another kind: a handrail takes its usual height and stays solid (every barrier blocks, 2026-12-09);
  // plinths are no longer offered here (they belong to the room in the floor plan).
  await expect(window.getByLabel('Sorte de bordure').locator('option[value="plinth"]')).toBeHidden();
  await window.getByLabel('Sorte de bordure').selectOption('handrail');
  await expect(window.getByLabel('Hauteur de la bordure')).toHaveValue('0.9');
  await expect(window.locator('[data-tube-solid]')).toBeChecked();
  await page.keyboard.press('Control+z');
  await expect(window.getByLabel('Sorte de bordure')).toHaveValue('railing');
  // A rope barrier.
  await page.keyboard.press('Escape');
  await openTool(page.locator('[data-panel="left"]'), 'barrier');
  await left.locator('[data-catalog-route="barrier:cordon"]').click();
  for (const [x, y] of await screen(view, [[-1.8, 0, -0.8], [-0.9, 0, -0.8], [0, 0, -0.8]])) await page.mouse.click(x, y);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-tube-selected', 'bordure-2');
  await expect.poll(tubes).toBeGreaterThan(withRailing);
  // MURET-1: a low wall drawn in two clicks, 1 m high; taller and thicker from its window.
  await page.keyboard.press('Escape');
  await openTool(page.locator('[data-panel="left"]'), 'low-wall');
  await expect(left.locator('[data-tool-family="architecture"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(left.locator('[data-tool-tile="low-wall"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(left.locator('[data-catalog-route]')).toHaveCount(6);
  await left.locator('[data-catalog-route="barrier:muret"]').click();
  for (const [x, y] of await screen(view, [[0.4, 0, -0.8], [1.2, 0, 0.2]])) await page.mouse.click(x, y);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-tube-selected', 'bordure-3');
  await expect(window.getByLabel('Sorte de bordure')).toBeHidden();
  await expect(window.getByLabel('Hauteur de la bordure')).toHaveValue('1');
  await window.getByLabel('Hauteur de la bordure').selectOption('1.5');
  await window.getByLabel('Épaisseur du muret').selectOption('0.1');
  await expect(window.locator('[data-tube-solid]')).toBeChecked();
  // MURET-2: brick, one of the walls' materials; its colours give way to « Régler… », and come back.
  const finish = window.locator('[data-tube-finish]');
  await expect(finish.locator('[data-surface-tune]')).toHaveCount(0);
  await finish.locator('[data-surface-preset="brick"]').click();
  await expect(finish.locator('[data-surface-preset="brick"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(finish.locator('[data-surface-tune]')).toBeVisible();
  await expect(window.locator('[data-tube-colors]')).toBeHidden();
  await expect(window.getByLabel('Épaisseur du muret')).toHaveValue('0.1');
  await finish.locator('[data-tube-plain]').click();
  await expect(window.locator('[data-tube-colors]')).toBeVisible();
  await page.keyboard.press('Control+z');
  await expect(finish.locator('[data-surface-preset="brick"]')).toHaveAttribute('aria-pressed', 'true');
  // The list of the room names them.
  await expect(left.locator('[data-route-list-group="same"]')).toHaveText('Murets (1)');
  await expect(left.locator('[data-route-item="bordure-3"]')).toContainText('Muret 3');
  await left.locator('[data-route-others]').click();
  await expect(left.locator('[data-route-item="bordure-1"]')).toContainText('Rambarde 1');
  await expect(left.locator('[data-route-item="bordure-2"]')).toContainText('Cordon 2');
  await page.screenshot({ path: test.info().outputPath('bordures.png') });
});

test('balisage lumineux : veilleuses au sol et bandeau, un seul maillage non éclairé (lot TR-3)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/cables-et-tuyaux'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  await expect(view).toHaveAttribute('data-tubes', '828');
  await expect(view).toHaveAttribute('data-glow', '0');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  // OUTILS-2: the glowing lines are reached from « Lampes », which stays lit in its row.
  await openTool(left, 'Lampes');
  await left.locator('[data-equipment-glow="veilleuses"]').click();
  await expect(left.locator('[data-tool-tile="light"]')).toHaveAttribute('aria-pressed', 'true');
  await left.locator('[data-catalog-route="glow:veilleuses"]').click();
  for (const [x, y] of await screen(view, [[-1.8, 0, 0.2], [0, 0, 0.2]])) await page.mouse.click(x, y);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-tube-selected', 'balisage-1');
  await expect(view).not.toHaveAttribute('data-glow', '0');
  const dots = Number(await view.getAttribute('data-glow'));
  // Every 25 cm: more lights, the same mesh.
  const window = page.locator('[data-route-panel]');
  await window.getByLabel('Espacement des veilleuses').selectOption('0.25');
  await expect.poll(async () => Number(await view.getAttribute('data-glow'))).toBeGreaterThan(dots);
  // A strip instead: a flat band, a few triangles; the tubes are untouched.
  await window.getByLabel('Sorte de balisage').selectOption('strip');
  await expect(window.getByLabel('Espacement des veilleuses')).toBeHidden();
  await expect.poll(async () => Number(await view.getAttribute('data-glow'))).toBeLessThan(dots);
  await expect(view).toHaveAttribute('data-tubes', '828');
  await expect(left.locator('[data-route-item="balisage-1"]')).toContainText('Bandeau LED 1');
});

test('balisage de signal : un bandeau s’allume avec l’interrupteur, éteint il reste lisible (lot TR-4)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 60_000);
  const { readFileSync } = await import('node:fs');
  const fixture = JSON.parse(readFileSync('tests/e2e/fixtures/veilleuse.json', 'utf8'));
  // A green strip on the north wall, at the robot's eye level, in front of it.
  const room = {
    ...fixture, spawn: [-0.5, 0, 1.15], lighting: undefined,
    routes: [{ id: 'bandeau-signal', profile: 'glow', kind: 'strip', color: 'green', radius: 0.03, signal: 'interrupteur', points: [[-1.4, 0.5, -3, 5], [0.6, 0.5, -3, 5]] }],
  };
  const canvas = page.locator('canvas[data-robot-model]');
  // The lighter example map first, as `openTestRoom` does (the default one is Complexe, the crash test map).
  await page.goto('./?page=studio&scene=noir');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await page.locator(hooks.open.charger).click();
  await page.locator('[data-room-file]').setInputFiles({ name: 'signal.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(room)) });
  await expect(canvas).toHaveAttribute('data-glow', /^[1-9]/);
  await page.locator(hooks.tester).click();
  await expect(page.locator('[data-sandbox-editor]')).toBeHidden();
  await canvas.focus();
  await expect(page.locator('[data-status]')).toContainText('Interrupteur');
  await page.waitForTimeout(400);
  const green = async () => {
    const shot = await canvas.screenshot();
    return page.evaluate(async bytes => {
      const image = await createImageBitmap(new Blob([new Uint8Array(bytes)], { type: 'image/png' }));
      const context = new OffscreenCanvas(image.width, image.height).getContext('2d')!;
      context.drawImage(image, 0, 0);
      const data = context.getImageData(0, 0, image.width, image.height).data;
      let count = 0;
      for (let i = 0; i < data.length; i += 4) if (data[i + 1]! > data[i]! + 60 && data[i + 1]! > 120) count++;
      return count;
    }, [...shot]);
  };
  const off = await green();
  await expect(canvas).not.toHaveAttribute('data-signal-cables', /./);
  await page.keyboard.press('e');
  await expect(canvas).toHaveAttribute('data-signal-cables', 'bandeau-signal');
  await page.waitForTimeout(400);
  const on = await green();
  console.log(`balisage de signal ${JSON.stringify({ off, on })}`);
  expect(on).toBeGreaterThan(off + 100);
  await page.keyboard.press('e');
  await expect(canvas).toHaveAttribute('data-signal-cables', '');
});
