// docs/208 : les boîtes de collision d'un objet se dessinent sur lui, dans la vue de « Construire ».
import { expect, test, type Page } from '@playwright/test';
import { fixtureRoom, openTestRoom, pushUntil, robotPosition, selectEntity, switchMode } from './helpers';

test.use({ viewport: { width: 1440, height: 900 } });

const bar = (page: Page) => page.locator('[data-box-bar]');
/** The boxes shown, in cm from the low corner of the object: [x, y, z, x, y, z] each. */
const boxes = async (page: Page) => ((await bar(page).getAttribute('data-boxes')) ?? '').split(';').filter(Boolean).map(box => box.split(' ').map(value => Number(value.replace(',', '.'))));

async function drag(page: Page, from: readonly [number, number], to: readonly [number, number]) {
  await page.mouse.move(...from);
  await page.mouse.down();
  await page.mouse.move((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, { steps: 3 });
  await page.mouse.move(...to, { steps: 3 });
  await page.mouse.up();
}

test('dessiner une boîte sur un objet, la régler, la déplacer, l’annuler, puis revenir au modèle', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/config-mesh'), { atelier: 'construire' });
  const canvas = page.locator('canvas[data-robot-model]');
  await selectEntity(page, 'desk');
  await canvas.focus();
  await page.keyboard.press('f');
  const section = page.locator('[data-mesh-config]');
  await section.evaluate(details => { (details as HTMLDetailsElement).open = true; });
  const start = section.locator('[data-draw-boxes]');
  await start.click();
  await expect(bar(page)).toBeVisible();
  await expect(start).toHaveAttribute('aria-pressed', 'true');
  // The desk has the boxes of its model: they are shown, ready to change.
  const model = await boxes(page);
  expect(model.length).toBeGreaterThan(1);

  // A rectangle dragged on it: one box more, chosen, through the object.
  await bar(page).locator('[data-box="add"]').click();
  await canvas.dispatchEvent('diagnostic');
  const [x, y] = (await canvas.getAttribute('data-edit-anchor'))!.split(',').map(Number) as [number, number];
  await drag(page, [x - 30, y - 20], [x + 30, y + 20]);
  await expect.poll(async () => (await boxes(page)).length).toBe(model.length + 1);
  await expect(bar(page)).toHaveAttribute('data-chosen', String(model.length));
  await expect(section.locator('[data-mesh-setting="lod"]')).toHaveValue('drawn');

  // A white ball pulls its face, and only that one.
  const before = (await boxes(page)).at(-1)!;
  const faces = (await bar(page).getAttribute('data-faces'))!.split(';').map(at => at.split(',').map(Number) as [number, number]);
  expect(faces).toHaveLength(6);
  const [low, high] = [faces[0]!, faces[1]!];
  await drag(page, high, [high[0] + (low[0] - high[0]) * 0.4, high[1] + (low[1] - high[1]) * 0.4]);
  await expect.poll(async () => (await boxes(page)).at(-1)![3]).toBeLessThan(before[3]!);
  const pulled = (await boxes(page)).at(-1)!;
  expect(pulled.filter((value, k) => value !== before[k])).toHaveLength(1);

  // The keys move it whole; one undo step each.
  await page.keyboard.press('Alt+ArrowRight');
  await expect.poll(async () => (await boxes(page)).at(-1)![0]).toBeCloseTo(pulled[0]! + 1, 1);
  await page.keyboard.press('Control+z');
  await expect.poll(async () => (await boxes(page)).at(-1)).toEqual(pulled);

  // Suppr takes the box off, never the object.
  await bar(page).locator('[data-box="copy"]').click();
  await expect.poll(async () => (await boxes(page)).length).toBe(model.length + 2);
  await page.keyboard.press('Delete');
  await expect.poll(async () => (await boxes(page)).length).toBe(model.length + 1);
  await expect(canvas).toHaveAttribute('data-edit-selection', 'desk');

  await bar(page).locator('[data-box="reset"]').click();
  await expect.poll(() => boxes(page)).toEqual(model);
  await expect(section.locator('[data-mesh-setting="lod"]')).toHaveValue('auto');
  await page.keyboard.press('Escape');
  await expect(bar(page)).toBeHidden();
  await expect(start).toHaveAttribute('aria-pressed', 'false');
  await expect(canvas).toHaveAttribute('data-edit-selection', 'desk');
});

test('un objet qui n’arrêtait rien : la première boîte dessinée l’arrête ; la dernière retirée rend sa boîte entière', async ({ page }) => {
  test.setTimeout(process.env.CI ? 120_000 : 60_000);
  await openTestRoom(page, fixtureRoom('salles/config-mesh'), { atelier: 'construire' });
  const canvas = page.locator('canvas[data-robot-model]');
  await selectEntity(page, 'plant');
  await canvas.focus();
  await page.keyboard.press('f');
  const section = page.locator('[data-mesh-config]');
  await section.evaluate(details => { (details as HTMLDetailsElement).open = true; });
  await section.locator('[data-draw-boxes]').click();
  // Nothing drawn yet: the rectangle is asked for at once, and a press beside the object changes nothing.
  await expect(bar(page).locator('[data-box="add"]')).toHaveAttribute('aria-pressed', 'true');
  await canvas.dispatchEvent('diagnostic');
  const [x, y] = (await canvas.getAttribute('data-edit-anchor'))!.split(',').map(Number) as [number, number];
  await drag(page, [x - 330, y + 200], [x - 300, y + 230]);
  await expect(bar(page)).toBeVisible();
  expect(await boxes(page)).toHaveLength(0);
  await drag(page, [x - 20, y - 40], [x + 20, y + 40]);
  await expect.poll(async () => (await boxes(page)).length).toBe(1);
  await expect(section.locator('[data-mesh-setting="lod"]')).toHaveValue('drawn');
  await expect(section.locator('[data-mesh-setting="robot"]')).toBeChecked();
  await bar(page).locator('[data-box="remove"]').click();
  await expect.poll(async () => (await boxes(page)).length).toBe(0);
  await expect(section.locator('[data-mesh-setting="lod"]')).toHaveValue('auto');
  // Another object chosen: the drawing ends by itself.
  await selectEntity(page, 'crate');
  await expect(bar(page)).toBeHidden();
  // The locked table keeps its boxes.
  await selectEntity(page, 'table');
  await expect(section.locator('[data-draw-boxes]')).toBeDisabled();
});

test('un bureau que R-01 pousse : les boîtes de son modèle, puis R-01 passe dessous sans le bouger', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const base = fixtureRoom('salles/config-mesh') as { entities: { id: string }[] } & ReturnType<typeof fixtureRoom>;
  // Its free side, between the drawers and the end panel, in front of R-01. Too heavy to be pushed: as one box, it would stop R-01.
  const desk = { id: 'desk', label: 'Bureau', position: [0.217, 0.375, 0.9], size: [1.4, 0.75, 0.7], color: '#6c7a80', solid: true, model: 'desk', mechanism: { type: 'push-block', weight: 100 } };
  await openTestRoom(page, { ...base, spawnHeading: 0, settings: { robotModes: { allowed: ['compact'], start: 'compact' } }, links: [], objectives: undefined,
    entities: [...base.entities.filter(({ id }) => ['floor', 'ceiling', 'west', 'east', 'north', 'south'].includes(id)), desk] }, { atelier: 'construire' });
  await selectEntity(page, 'desk');
  const section = page.locator('[data-mesh-config]');
  await section.evaluate(details => { (details as HTMLDetailsElement).open = true; });
  await section.locator('[data-draw-boxes]').click();
  expect(await boxes(page)).toHaveLength(0);
  await bar(page).locator('[data-box="reset"]').click();
  await expect.poll(async () => (await boxes(page)).length).toBeGreaterThan(1);
  await expect(section.locator('[data-mesh-setting="lod"]')).toHaveValue('drawn');
  await page.keyboard.press('Escape');
  await page.clock.install();
  await switchMode(page);
  await page.locator('canvas[data-robot-model]').focus();
  await pushUntil(page, ({ z }) => z < 0.1);
  expect(Math.abs((await robotPosition(page)).x)).toBeLessThan(0.05);
});
