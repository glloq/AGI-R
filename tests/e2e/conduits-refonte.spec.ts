// Lot CONDUITS-3 (greg 2026-12-19 « création, édition et suppression beaucoup plus simples ») : un
// conduit prolongé depuis son bout, son style gardé pour les suivants, un conduit supprimé de la liste.
import { expect, test, type Locator } from '@playwright/test';
import { entityCount, fixtureRoom, fromAbove, openTestRoom, openTool } from './helpers';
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

test('Conduits : prolongé depuis son bout, style gardé pour le suivant, supprimé depuis la liste (CONDUITS-3)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  // Two rooms (x −3..3, z −4..0 and 0..6) and their duct « conduit-1 » along x = 0.
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'ducts');
  await fromAbove(page);
  const side = page.locator('[data-duct-side], [data-duct-inspector]');

  // A straight duct in the south room, then made longer from its arrival: straight on (one side),
  // then around a corner.
  for (const [x, y] of await screen(view, [[2.5, 0, -3.4], [0.5, 0, -3.4]])) await page.mouse.click(x, y);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-2');
  const [[ex, ey]] = await screen(view, [[0.5, 0.51, -3.4]]) as [[number, number]];
  await page.mouse.click(ex, ey);
  await expect(side.locator('[data-duct-extend-hint]')).toBeVisible();
  const [[nx, ny]] = await screen(view, [[-1.5, 0, -3.4]]) as [[number, number]];
  await page.mouse.click(nx, ny);
  await expect(side.locator('[data-duct-draw-level]')).toContainText('Prolonge le conduit 2');
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-duct-points', '2.5 -3.4,-1.5 -3.4');
  // Still on its arrival: one more click goes on, around a corner.
  const [[cx, cy]] = await screen(view, [[-1.5, 0, -0.8]]) as [[number, number]];
  await page.mouse.click(cx, cy);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-duct-points', '2.5 -3.4,-1.5 -3.4,-1.5 -0.8');
  await expect(side.locator('[data-duct-item]')).toHaveCount(2);

  // Its style changed, kept for the next ducts.
  await side.locator('[data-duct-fold="style"] > summary').click();
  await side.locator('[data-duct-look="rust"]').click();
  await expect(side.locator('[data-duct-look="rust"]')).toHaveAttribute('aria-pressed', 'true');
  await side.locator('[data-duct-style-keep]').click();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(view).not.toHaveAttribute('data-duct-selected', /./);
  await expect(side.locator('[data-duct-style="next"] [data-duct-look="rust"]')).toHaveAttribute('aria-pressed', 'true');

  // Taken out from the list, back with Ctrl+Z.
  await side.locator('[data-duct-item-remove="conduit-2"]').click();
  await expect(side.locator('[data-duct-item="conduit-2"]')).toHaveCount(0);
  await page.keyboard.press('Control+z');
  await expect(side.locator('[data-duct-item="conduit-2"]')).toHaveCount(1);
});

test('Conduits : un tracé fini d’un clic sur un autre conduit s’y raccorde (CONDUITS-4)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'ducts');
  await fromAbove(page);
  const side = page.locator('[data-duct-side], [data-duct-inspector]');
  // A first point in the south room, then a click on the roof of « conduit-1 » (x = 0): the duct
  // ends square on its middle line, finished at once.
  const [start, onDuct] = await screen(view, [[-2, 0, -1], [0, 0.39, -1.2]]);
  await page.mouse.click(start![0], start![1]);
  await expect(view).toHaveAttribute('data-duct-draft', '1');
  await page.mouse.click(onDuct![0], onDuct![1]);
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-2');
  await expect(view).toHaveAttribute('data-duct-points', '-2 -1,0 -1');
  await expect(side.locator('[data-duct-message]')).toContainText('Raccordé au conduit 1');
  // Its arrival says so, in place of the kinds of end.
  await side.locator('[data-duct-pick-end="1"]').click();
  await expect(side.locator('[data-duct-joined]')).toContainText('conduit 1');
});

test('Conduits : un côté mis en pente en degrés, tout le conduit monté puis redescendu (CONDUITS-5)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'ducts');
  await fromAbove(page);
  const side = page.locator('[data-duct-side], [data-duct-inspector]');
  // From the south room through its west wall into the void (its far end closed).
  const [a, b] = await screen(view, [[-1, 0, -2], [-5, 0, -2]]);
  await page.mouse.click(a![0], a![1]);
  await page.mouse.click(b![0], b![1]);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-2');
  await expect(view).toHaveAttribute('data-duct-ends', 'open,cap');
  // Its side clicked, sloping up 10°: 3,3 m of slope (4 m less a duct's width at each point) → 58 cm.
  // Clicked away from the three arrows on its handle (lot CONDUITS-6: they point to +X, +Y, +Z).
  const [spot] = await screen(view, [[-4.2, 0.39, -2]]);
  await page.mouse.click(spot![0], spot![1]);
  await side.locator('[data-duct-slope="0"]').selectOption('10');
  await expect(view).toHaveAttribute('data-duct-levels', '0,0.58');
  expect(await entityCount(page, 'plan-duct-conduit-2-climb-1')).toBe(1);
  // The whole duct up 5 cm, then down again with Page↓ (nothing chosen).
  await side.locator('[data-duct-raise="1"]').click();
  await expect(view).toHaveAttribute('data-duct-levels', '0.05,0.63');
  await view.focus();
  await page.keyboard.press('PageDown');
  await expect(view).toHaveAttribute('data-duct-levels', '0,0.58');
  // The green arrow over its handle drawn, to lift it in the view.
  await expect(view).toHaveAttribute('data-duct-lift', /,/);
});

test('Conduits : départ en hauteur, tout le conduit monté par la flèche Y, un point pris avec Maj descendu seul (CONDUITS-6)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'ducts');
  const side = page.locator('[data-duct-side], [data-duct-inspector]');
  // The next duct starts 30 cm above the floor.
  await side.locator('[data-duct-start]').selectOption('0.3');
  const [a, b] = await screen(view, [[2.5, 0, -3.4], [0.8, 0.3, -3.4]]);
  await page.mouse.click(a![0], a![1]);
  await page.mouse.click(b![0], b![1]);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-2');
  await expect(view).toHaveAttribute('data-duct-levels', '0.3,0.3');
  const arrow = async (axis: 'x' | 'y' | 'z') => {
    await expect(view).toHaveAttribute('data-duct-gizmo', /y:/);
    const found = (await view.getAttribute('data-duct-gizmo'))!.split(';').find(item => item.startsWith(`${axis}:`))!;
    return found.slice(2).split(',').map(Number) as [number, number];
  };
  const levels = async () => (await view.getAttribute('data-duct-levels'))!.split(',').map(Number);
  // The three arrows on the whole duct: Y dragged up, the whole duct goes up.
  let [x, y] = await arrow('y');
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y - 60, { steps: 6 });
  await page.mouse.up();
  await expect(view).not.toHaveAttribute('data-duct-levels', '0.3,0.3');
  const [up0, up1] = await levels();
  expect(up0).toBeGreaterThan(0.3);
  expect(up1).toBe(up0);
  // Its far end taken with Maj + clic, then Y dragged down: that point alone goes down.
  const handles = (await view.getAttribute('data-duct-handles'))!.split(';').map(item => item.split(',').map(Number));
  await page.keyboard.down('Shift');
  await page.mouse.click(handles[1]![0]!, handles[1]![1]!);
  await page.keyboard.up('Shift');
  await expect(view).toHaveAttribute('data-duct-picked', '1');
  [x, y] = await arrow('y');
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + 8, { steps: 4 });
  await page.mouse.up();
  await expect.poll(async () => (await levels())[1]).toBeLessThan(up1!);
  expect((await levels())[0]).toBe(up0);
  // Échap lets the point go: the arrows come back on the whole duct.
  await view.focus();
  await page.keyboard.press('Escape');
  await expect(view).not.toHaveAttribute('data-duct-picked', /./);
});

test('Conduits : une grille piège posée d’un clic sur le conduit, remise en simple trou (CONDUITS-8)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'ducts');
  await fromAbove(page);
  const side = page.locator('[data-duct-side], [data-duct-inspector]');
  const [a, b] = await screen(view, [[-1, 0, -2], [-5, 0, -2]]);
  await page.mouse.click(a![0], a![1]);
  await page.mouse.click(b![0], b![1]);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-2');
  // In the room, on its first side: a trap grate, 1 m long, that gives way under R-01.
  const [spot] = await screen(view, [[-2.1, 0.39, -2]]);
  await page.mouse.click(spot![0], spot![1]);
  await expect(side.locator('[data-duct-part="side-0"]')).toBeVisible();
  await side.locator('[data-duct-here="trap"]').click();
  await expect(view).toHaveAttribute('data-duct-falls', /^0:[\d.]+ piège$/);
  expect(await entityCount(page, 'plan-duct-conduit-2-opening-1-trap')).toBe(1);
  // One way only (CONDUITS-14): its pulse timer comes with it, and goes when both ways again.
  await side.locator('[data-duct-trap-way="0"]').selectOption('1');
  await expect(view).toHaveAttribute('data-duct-falls', /^0:[\d.]+ piège sens 1$/);
  expect(await entityCount(page, 'plan-duct-conduit-2-opening-1-timer')).toBe(1);
  await side.locator('[data-duct-trap-way="0"]').selectOption('0');
  await expect(view).toHaveAttribute('data-duct-falls', /^0:[\d.]+ piège$/);
  expect(await entityCount(page, 'plan-duct-conduit-2-opening-1-timer')).toBe(0);
  // A plain hole again.
  await side.locator('[data-duct-trap="0"]').uncheck();
  await expect(view).toHaveAttribute('data-duct-falls', /^0:[\d.]+$/);
  expect(await entityCount(page, 'plan-duct-conduit-2-opening-1-trap')).toBe(0);
});

test('Conduits : une pente glissante et un ventilateur au fond d’un cul-de-sac (CONDUITS-10)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'ducts');
  await fromAbove(page);
  const side = page.locator('[data-duct-side], [data-duct-inspector]');
  // In the technical room, clear of its walls: a dead end with a fan (on a flat side), then without.
  const [c, d] = await screen(view, [[2.2, 0, -0.8], [2.2, 0, -3.4]]);
  await page.mouse.click(c![0], c![1]);
  await page.mouse.click(d![0], d![1]);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-2');
  await side.locator('[data-duct-pick-end="1"]').click();
  await side.locator('[data-duct-end-kind="cap"]').click();
  await side.locator('[data-duct-end-fan="1"]').check();
  await expect(view).toHaveAttribute('data-duct-fans', '0');
  expect(await entityCount(page, 'plan-duct-conduit-2-fan-1')).toBe(1);
  await side.locator('[data-duct-end-fan="1"]').uncheck();
  await expect(view).toHaveAttribute('data-duct-fans', '');
  // Lot CONDUITS-11: this duct 80 cm wide.
  await page.locator('[data-duct-fold="style"] > summary').click();
  const width = page.locator('[data-duct-style="chosen"] [data-duct-width]');
  await width.selectOption('0.8');
  await expect(width).toHaveValue('0.8');
  await expect(view).toHaveAttribute('data-duct-width', '0.8');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(view).not.toHaveAttribute('data-duct-selected', /./);
  const [a, b] = await screen(view, [[-1, 0, -2], [-5, 0, -2]]);
  await page.mouse.click(a![0], a![1]);
  await page.mouse.click(b![0], b![1]);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-3');
  // Its side up by 25°, slippery: a smooth oily ramp instead of steps.
  const [spot] = await screen(view, [[-2.1, 0.39, -2]]);
  await page.mouse.click(spot![0], spot![1]);
  await side.locator('[data-duct-slope="0"]').selectOption('25');
  await side.locator('[data-duct-slick="0"]').check();
  await expect(view).toHaveAttribute('data-duct-slick', '0');
});

test('Conduits : un pli de pente adouci d’un clic (CONDUITS-7b)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'ducts');
  await fromAbove(page);
  const side = page.locator('[data-duct-side], [data-duct-inspector]');
  const [c, d] = await screen(view, [[2.2, 0, -0.8], [2.2, 0, -3.4]]);
  await page.mouse.click(c![0], c![1]);
  await page.mouse.click(d![0], d![1]);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-2');
  // A point off its middle (its handle stands there), then its second side up by 10°: a crease at the point.
  const [mid] = await screen(view, [[2.2, 0.39, -1.8]]);
  await page.mouse.click(mid![0], mid![1]);
  await side.locator('[data-duct-here="point"]').click();
  await expect(view).toHaveAttribute('data-duct-points', /^[^,]+,[^,]+,[^,]+$/);
  await side.locator('[data-duct-remove-point]').waitFor();
  const [second] = await screen(view, [[2.2, 0.39, -2.9]]);
  await page.mouse.click(second![0], second![1]);
  await side.locator('[data-duct-slope="1"]').selectOption('10');
  await expect(view).toHaveAttribute('data-duct-levels', /^0,0,0\.\d+$/);
  // The point again: « Adoucir » gives two gentler creases.
  const handles = (await view.getAttribute('data-duct-handles'))!.split(';').map(item => item.split(',').map(Number));
  await page.mouse.click(handles[1]![0]!, handles[1]![1]!);
  await expect(side.locator('[data-duct-part="point-1"]')).toBeVisible();
  await side.locator('[data-duct-soften]').click();
  await expect(view).toHaveAttribute('data-duct-points', /^[^,]+,[^,]+,[^,]+,[^,]+$/);
});

test('Conduits : une montée tracée dans la vue 3D, Maj + souris pour la hauteur (CONDUITS-12)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'ducts');
  const [a, b] = await screen(view, [[-2.4, 0, -2.9], [2.4, 0, -2.9]]);
  // First point on the floor, then the pointer on the second one.
  await page.mouse.click(a![0], a![1]);
  await page.mouse.move(b![0], b![1], { steps: 4 });
  // Maj held: the point stays there and rises with the pointer.
  await page.keyboard.down('Shift');
  for (let i = 1; i <= 8; i++) await page.mouse.move(b![0], b![1] - i * 15);
  const level = Number((await left.locator('[data-duct-draw-height]').inputValue()));
  expect(level).toBeGreaterThan(0.3);
  await expect(left.locator('[data-duct-draw-slope]')).toContainText('monte');
  await page.mouse.click(b![0], b![1] - 120);
  await page.keyboard.up('Shift');
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-2');
  const levels = (await view.getAttribute('data-duct-levels'))!.split(',').map(Number);
  expect(levels[0]).toBe(0);
  expect(levels.at(-1)).toBeCloseTo(level);
  const points = (await view.getAttribute('data-duct-points'))!.split(',');
  expect(points.at(-1)).toBe('2.4 -2.9');
});

test('Conduits : un conduit qui fait le tour de la pièce laisse tracer au milieu (greg 2026-12-20)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/conduit-autour'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'ducts');
  // Inside the U of conduit-1 (its shell is one entity whose box covers the room): a new duct.
  const [a, b] = await screen(view, [[-2, 0, 1], [2, 0, 1]]);
  await page.mouse.click(a![0], a![1]);
  await page.mouse.click(b![0], b![1]);
  await page.keyboard.press('Enter');
  await expect(view).toHaveAttribute('data-duct-selected', 'conduit-2');
  await expect(view).toHaveAttribute('data-duct-points', '-2 1,2 1');
});
