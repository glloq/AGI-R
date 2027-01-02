// Le tir laser de R-01 (docs/165) : trappe, viseur au centre, bouton de tir, en 3e et en 1re personne.
import { expect, test, type Page } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

const canvas = 'canvas[data-robot-model]';
const sight = '[data-laser-sight]';

const hit = (page: Page) => expect(page.getByText('Caisse touchée').first()).toBeVisible({ timeout: 20_000 });

test('X maintenu sort le laser et montre le viseur, lâché il tire au centre de l’image', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/tir-laser'));
  await page.locator(canvas).focus();
  await expect(page.locator(sight)).toBeHidden();
  await page.keyboard.down('KeyX');
  await expect(page.locator(sight)).toHaveAttribute('data-laser-sight', 'aiming', { timeout: 20_000 });
  await expect(page.getByText('Caisse touchée')).toHaveCount(0);
  await page.keyboard.up('KeyX');
  await hit(page);
});

test('en vue robot, un clic suffit', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/tir-laser'));
  const view = page.locator(canvas);
  await view.focus();
  await page.keyboard.press('KeyQ');
  await expect(view).toHaveAttribute('data-view-mode', 'robot');
  const box = (await view.boundingBox())!;
  await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.6);
  await hit(page);
});

test.describe('téléphone', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 844, height: 390 } });
  test('le bouton « Tir » n’est là que si le niveau donne le laser', async ({ page }) => {
    await page.goto('./?page=jouer&scene=vide');
    await expect(page.locator('[data-touch-controls]')).toBeVisible({ timeout: 25_000 });
    await expect(page.locator('[data-touch-button="laser"]')).toBeHidden();
    await openTestRoom(page, fixtureRoom('salles/tir-laser'));
    await expect(page.locator('[data-touch-button="laser"]')).toBeVisible({ timeout: 40_000 });
  });
});

test('un ennemi touché perd de sa barre de vie (docs/238 § 7)', async ({ page }) => {
  const room = fixtureRoom('salles/tir-laser') as ReturnType<typeof fixtureRoom> & { entities: { id: string }[] };
  await openTestRoom(page, { ...room, entities: room.entities.map(entity => (entity.id === 'caisse' ? { ...entity, armor: { hits: 3 } } : entity)) });
  const view = page.locator(canvas);
  await expect(view).toHaveAttribute('data-lives', '[["caisse",1]]', { timeout: 20_000 });
  await view.focus();
  await page.keyboard.down('KeyX');
  await expect(page.locator(sight)).toHaveAttribute('data-laser-sight', 'aiming', { timeout: 20_000 });
  await page.keyboard.up('KeyX');
  await expect(view).toHaveAttribute('data-lives', /^\[\["caisse",0\.66/, { timeout: 20_000 });
});

test('le premier tir et sa marque ne demandent aucun programme de plus (docs/257)', async ({ page }) => {
  await page.addInitScript(() => {
    const seen = { linked: 0 };
    Object.defineProperty(window, '__linked', { value: seen });
    const gl = WebGL2RenderingContext.prototype;
    const { linkProgram } = gl;
    gl.linkProgram = function (program) { if ((this.canvas as HTMLCanvasElement).isConnected) seen.linked++; return linkProgram.call(this, program); };
  });
  const linked = () => page.evaluate(() => (window as unknown as { __linked: { linked: number } }).__linked.linked);
  await openTestRoom(page, fixtureRoom('salles/tir-laser'), { start: 'sandbox' });
  const view = page.locator(canvas);
  await expect(view).toHaveAttribute('data-shader-warmup', 'done', { timeout: 60_000 });
  const before = await linked();
  await view.focus();
  await page.keyboard.down('KeyX');
  await expect(page.locator(sight)).toHaveAttribute('data-laser-sight', 'aiming', { timeout: 20_000 });
  await page.keyboard.up('KeyX');
  await hit(page);
  // The shot has faded, its mark is still drawn.
  await page.waitForTimeout(1500);
  expect(await linked()).toBe(before);
});
