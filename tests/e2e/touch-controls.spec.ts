// TACTILE-2 (docs/142, greg 2026-12-22) : le jeu au doigt, téléphone couché puis debout.
import { expect, test, type Page } from '@playwright/test';

test.use({ hasTouch: true, isMobile: true, viewport: { width: 844, height: 390 } });

const canvas = 'canvas[data-robot-model]';

async function play(page: Page) {
  await page.goto('./?page=jouer&scene=noir');
  await expect(page.locator('[data-touch-controls]')).toBeVisible({ timeout: 25_000 });
}

/** Pushes the stick and holds it until `done`. */
async function push(page: Page, dx: number, dy: number, done: () => Promise<void>) {
  const box = (await page.locator('[data-touch-stick]').boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + dx, y + dy);
  await done();
  await page.mouse.up();
}

test('téléphone couché : tout l’écran, le manche conduit, la vue du robot a un grand cadre', async ({ page }) => {
  await play(page);
  const view = page.locator(canvas);
  expect(await view.boundingBox()).toMatchObject({ x: 0, y: 0, width: 844, height: 390 });
  await expect(page.locator('.game-bar')).toBeHidden();
  await expect(page.locator('[data-touch-invite]')).toBeHidden();

  const start = await view.getAttribute('data-robot-position');
  await push(page, 0, -44, () => expect(view).not.toHaveAttribute('data-robot-position', start!));
  // Let go: R-01 stops.
  await expect.poll(async () => {
    const before = await view.getAttribute('data-robot-position');
    await page.waitForTimeout(300);
    return before === await view.getAttribute('data-robot-position');
  }).toBe(true);

  await page.locator('[data-touch-button="view"]').tap();
  await expect(view).toHaveAttribute('data-view-mode', 'robot');
  await expect(page.locator('[data-touch-button="jump"]')).toBeHidden();
  const frame = (await page.locator('.photo-frame').boundingBox())!;
  expect(frame.height / 390).toBeGreaterThan(0.9);
  await expect(page.locator('.key-hints:visible')).toHaveCount(0);
  await page.locator('[data-touch-button="view"]').tap();
  await expect(view).not.toHaveAttribute('data-view-mode', 'robot');

  // Notebook, help and settings stay one tap away.
  await page.locator('[data-touch-button="menu"]').tap();
  await expect(page.getByRole('button', { name: 'Recommencer' })).toBeVisible();
  await view.tap({ position: { x: 420, y: 330 } });
  await expect(page.locator('.game-bar')).toBeHidden();
});

test('téléphone debout : invité à le tourner, jouable quand même, commandes sous la 3D', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await play(page);
  const invite = page.locator('[data-touch-invite]');
  await expect(invite).toBeVisible();
  await page.locator('[data-touch-upright]').tap();
  await expect(invite).toHaveCount(0);
  const view = (await page.locator(canvas).boundingBox())!;
  const stick = (await page.locator('[data-touch-stick]').boundingBox())!;
  expect(view.height).toBeGreaterThan(500);
  expect(stick.y).toBeGreaterThanOrEqual(view.y + view.height);
});
