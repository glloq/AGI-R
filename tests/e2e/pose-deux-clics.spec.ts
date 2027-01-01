// POSE-1 (greg, 2027-01-01) : une tuile cliquée met l'objet au bout de la souris, la molette le
// tourne, un clic le pose, plusieurs à la suite ; Échap arrête (docs/250, ADR 0327).
import { expect, test, type Locator, type Page } from '@playwright/test';
import { openTool } from './helpers';
import { hooks } from './ui';

test.use({ viewport: { width: 1680, height: 960 } });

const view = (page: Page) => page.locator('canvas[data-robot-model]');
const stage = (page: Page) => page.locator('[data-placing-bar]').locator('..');
const shot = (page: Page, name: string) => page.screenshot({ path: test.info().outputPath(`${name}.png`) });

async function open(page: Page) {
  await page.goto('./?page=studio&scene=vide&edit=1&atelier=construire');
  await expect(view(page)).toHaveAttribute('data-edit-selection', '');
  return page.locator('[data-panel="left"]');
}

/** The tile of one model, found in the catalogue. */
async function catalogue(page: Page, words: string, key: string) {
  await page.getByLabel('Rechercher', { exact: true }).fill(words);
  return page.locator(`[data-catalog-item="${key}"]`);
}

async function screen(canvas: Locator, points: readonly (readonly [number, number, number])[]) {
  await canvas.evaluate((element, value) => {
    delete (element as HTMLCanvasElement).dataset.tubeProbeScreen;
    element.parentElement!.dataset.tubeProbe = value;
  }, points.map(point => point.join(',')).join(';'));
  await expect(canvas).toHaveAttribute('data-tube-probe-screen', /,/);
  return (await canvas.getAttribute('data-tube-probe-screen'))!.split(';').map(pair => pair.split(',').map(Number) as [number, number]);
}

const selected = (page: Page) => view(page).getAttribute('data-edit-selection');
const place = (page: Page) => page.locator('[data-edit-position]').evaluateAll(fields => fields.map(field => Number((field as HTMLInputElement).value)));

test('une tuile cliquée : l’objet suit la souris, la molette le tourne, deux clics en posent deux, Échap arrête', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await open(page);
  const canvas = view(page), bar = page.locator('[data-placing-bar]');
  const [a, b] = await screen(canvas, [[2, 0, 2], [6, 0, 3]]) as [[number, number], [number, number]];
  const chairs = () => page.locator('[data-tree-item]').evaluateAll(items => items.filter(item => (item as HTMLElement).dataset.treeItem!.startsWith('chair-')).length);
  const tile = await catalogue(page, 'chaise', 'kit:chair');
  await tile.click();
  await expect(tile).toHaveAttribute('aria-pressed', 'true');
  await expect(bar).toBeVisible();
  await page.mouse.move(a[0], a[1]);
  // The wheel: the « Rotation » step (10°); with Maj, the next quarter turn; with Ctrl, the zoom.
  await page.mouse.wheel(0, 100);
  await page.mouse.wheel(0, 100);
  await expect(stage(page)).toHaveAttribute('data-placing-turn', '20');
  await page.keyboard.down('Control');
  await page.mouse.wheel(0, 100);
  await page.keyboard.up('Control');
  await expect(stage(page)).toHaveAttribute('data-placing-turn', '20');
  await page.keyboard.down('Shift');
  await page.mouse.wheel(0, 100);
  await page.keyboard.up('Shift');
  await expect(stage(page)).toHaveAttribute('data-placing-turn', '90');
  await page.mouse.wheel(0, -100);
  await expect(stage(page)).toHaveAttribute('data-placing-turn', '80');
  await shot(page, 'suit');
  // Nothing is placed yet; a drag turns the camera and places nothing either.
  await page.mouse.down();
  await page.mouse.move(a[0] + 40, a[1], { steps: 4 });
  await page.mouse.up();
  expect(await selected(page)).toBe('');
  const [c, d] = await screen(canvas, [[2, 0, 2], [6, 0, 3]]) as [[number, number], [number, number]];
  await page.mouse.click(c[0], c[1]);
  await expect(canvas).not.toHaveAttribute('data-edit-selection', '');
  const first = (await selected(page))!;
  const [x, , z] = await place(page) as [number, number, number];
  expect(Math.abs(x - 2)).toBeLessThan(0.3);
  expect(Math.abs(z - 2)).toBeLessThan(0.3);
  // The next one keeps the turn.
  await page.mouse.move(d[0], d[1]);
  await expect(stage(page)).toHaveAttribute('data-placing-turn', '80');
  await shot(page, 'deuxieme');
  await page.mouse.click(d[0], d[1]);
  await expect(canvas).not.toHaveAttribute('data-edit-selection', first);
  const second = (await selected(page))!;
  expect([first, second].some(id => id.startsWith('placing:'))).toBe(false);
  expect(Math.abs((await place(page))[0]! - 6)).toBeLessThan(0.3);
  await page.keyboard.press('Escape');
  await expect(bar).toBeHidden();
  await expect(tile).not.toHaveAttribute('aria-pressed', 'true');
  // Empty hands: a click in the view places nothing more, and one undo takes one chair away.
  await page.mouse.click(b[0], b[1] + 60);
  await shot(page, 'fin');
  await expect.poll(chairs).toBe(2);
  await page.locator('[data-edit-undo]').click();
  await expect.poll(chairs).toBe(1);
});

test('un assemblage tourne par quarts ; au mur la molette reste le zoom ; un autre outil ou la même tuile arrête', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const left = await open(page);
  await left.locator(hooks.leftTab.outils).click();
  const canvas = view(page), bar = page.locator('[data-placing-bar]');
  const [floor, wall] = await screen(canvas, [[3, 0, 2], [4.6, 1.4, 0.1]]) as [[number, number], [number, number]];
  await openTool(left, 'furnishing');
  const desk = left.locator('[data-equipment-model="prefab:dressed-desk"]');
  await desk.click();
  await page.mouse.move(floor[0], floor[1]);
  await page.mouse.wheel(0, 100);
  await expect(stage(page)).toHaveAttribute('data-placing-turn', '90');
  await shot(page, 'bureau');
  await page.mouse.click(floor[0], floor[1]);
  await expect(page.locator('[data-edit-label]')).toHaveValue(/Bureau/);
  await shot(page, 'bureau-pose');
  await desk.click();
  await expect(bar).toBeHidden();
  await openTool(left, 'speaker');
  const speaker = left.locator('[data-equipment-model="speaker"]');
  await speaker.click();
  await page.mouse.move(wall[0], wall[1]);
  await expect(page.locator('[data-placing-turn]:is(button)')).toBeHidden();
  await page.mouse.wheel(0, 100);
  await expect(stage(page)).toHaveAttribute('data-placing-turn', '0');
  const [again] = await screen(canvas, [[4.6, 1.4, 0.1]]) as [[number, number]];
  await shot(page, 'mur');
  await page.mouse.click(again[0], again[1]);
  await expect(page.locator('[data-edit-label]')).toHaveValue(/Haut-parleur/);
  expect((await place(page))[1]).toBeGreaterThan(1);
  await expect(bar).toBeVisible();
  await openTool(left, 'furnishing');
  await expect(bar).toBeHidden();
});

test('le plan 2D pose et tourne pareil', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await open(page);
  await page.locator('[data-aid="plan"]').click();
  const plan = page.locator('[data-build-plan-canvas]');
  await expect(plan).toBeVisible();
  const box = (await plan.boundingBox())!;
  const count = Number(await plan.getAttribute('data-plan-marks'));
  await (await catalogue(page, 'chaise', 'kit:chair')).click();
  const at = [box.x + box.width * 0.45, box.y + box.height * 0.45] as const;
  await page.mouse.move(...at);
  await page.mouse.wheel(0, 100);
  await expect(stage(page)).toHaveAttribute('data-placing-turn', '10');
  await shot(page, 'plan');
  await expect(plan).toHaveAttribute('data-plan-marks', String(count));
  await page.mouse.click(...at);
  await expect(plan).toHaveAttribute('data-plan-marks', String(count + 1));
  await page.mouse.click(at[0] + 90, at[1]);
  await expect(plan).toHaveAttribute('data-plan-marks', String(count + 2));
  await shot(page, 'plan-pose');
  await page.keyboard.press('Escape');
  await page.mouse.click(at[0] + 180, at[1]);
  await expect(plan).toHaveAttribute('data-plan-marks', String(count + 2));
});

test.describe('au doigt', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  test('on touche la tuile, « Tourner », puis la place ; « Terminer » arrête', async ({ page }) => {
    test.setTimeout(process.env.CI ? 180_000 : 90_000);
    await open(page);
    const canvas = view(page), bar = page.locator('[data-placing-bar]');
    await (await catalogue(page, 'chaise', 'kit:chair')).tap();
    await expect(bar).toBeInViewport();
    await expect(bar).not.toContainText('molette');
    await bar.locator('[data-placing-turn]').tap();
    await expect(stage(page)).toHaveAttribute('data-placing-turn', '90');
    await shot(page, 'doigt');
    const box = (await canvas.boundingBox())!;
    await page.touchscreen.tap(box.x + box.width * 0.42, box.y + box.height * 0.42);
    await expect(canvas).not.toHaveAttribute('data-edit-selection', '');
    await bar.locator('[data-placing-stop]').tap();
    await expect(bar).toBeHidden();
  });
});
