// Neural Boot V77 (lot NB, docs/neural-boot-v77-integration.md § 7): the mini-world before the engine,
// the cube closed until the room is really ready, the room held until the hand-over, everything freed.
import { expect, test, type Page } from '@playwright/test';
import { enterThroughBoot, untilPlayable } from './helpers';

/** The engine's metrics, read in the boot's shadow root through its canvas (the handle is not global). */
const bootState = (page: Page) => page.evaluate(() => {
  const root = document.querySelector('#neural-boot')?.shadowRoot;
  const canvas = root?.querySelector<HTMLCanvasElement>('#scene');
  return canvas ? { width: canvas.width, height: canvas.height, host: canvas.dataset.hostPhase ?? null, locked: root!.querySelector('.nb-body')!.classList.contains('boot-locked') } : null;
});

test('le mini-monde est dessiné avant que Three.js soit demandé, le cube reste fermé tant que la salle n’est pas prête', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(String(error)));
  // The engine's chunk is held back: the boot alone runs meanwhile.
  let release = () => {};
  const held = new Promise<void>(resolve => { release = resolve; });
  let threeRequested = false;
  await page.route(/\/assets\/three-[^/]+\.js$/, async route => {
    threeRequested = true;
    await held;
    await route.continue();
  });
  await page.goto('./');
  await expect.poll(() => page.evaluate(() => Number(document.documentElement.dataset.neuralFirstFrame ?? 0))).toBeGreaterThan(0);
  const first = await bootState(page);
  expect(first).not.toBeNull();
  expect(first!.width).toBeGreaterThan(100);
  // The ball flies to the cube: closed, it pushes back (no hand-over without a ready room).
  await page.keyboard.down('KeyW');
  await page.waitForTimeout(5000);
  expect(await page.locator('#neural-boot').count()).toBe(1);
  expect(await page.evaluate(() => document.documentElement.dataset.neuralReadyAt)).toBeUndefined();
  expect(threeRequested).toBe(true);
  release();
  // Ready, then entered: the room was drawn and held under the boot until then.
  await expect(page.locator('#neural-boot')).toHaveCount(0, { timeout: 60_000 });
  await page.keyboard.up('KeyW');
  const marks = await page.evaluate(() => ({ ...document.documentElement.dataset }));
  expect(Number(marks.neuralReadyAt)).toBeLessThanOrEqual(Number(marks.neuralTransferAt));
  await untilPlayable(page);
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-held', 'false');
  // Everything of the boot is gone: its host, its canvases; the game's view has the focus.
  expect(await page.evaluate(() => document.querySelectorAll('canvas').length)).toBe(await page.locator('.stage canvas').count());
  await expect(page.locator('canvas[data-robot-model]')).toBeFocused();
  expect(errors).toEqual([]);
});

test('la salle ne joue pas avant le transfert : le robot attend sous le mini-monde', async ({ page }) => {
  await page.goto('./');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-held', 'true', { timeout: 60_000 });
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.neuralReadyAt ?? null), { timeout: 30_000 }).not.toBeNull();
  // Two seconds later, the room is still held (no simulation, no input): the boot still covers it.
  await page.waitForTimeout(2000);
  await expect(canvas).toHaveAttribute('data-held', 'true');
  await expect(page.locator('#neural-boot')).toBeVisible();
  await enterThroughBoot(page);
});

test('une partie sauvegardée : l’accueil passe par-dessus le mini-monde, qui attend le choix', async ({ page }) => {
  await page.goto('./');
  await enterThroughBoot(page);
  await expect(page.locator('[data-checkpoint]')).toHaveText('Progression sauvegardée.');
  await page.reload();
  const home = page.locator('#neural-boot [data-game-home]');
  await expect(home).toBeVisible({ timeout: 30_000 });
  // The ball and the camera wait: the boot's controls are greyed while the choice is open.
  await expect.poll(async () => (await bootState(page))?.locked).toBe(true);
  expect(await page.evaluate(() => document.documentElement.dataset.neuralReadyAt)).toBeUndefined();
  await home.getByRole('button', { name: 'Continuer' }).click();
  await expect(page.locator('[data-game-home]')).toBeHidden();
  // The screen went back to the game's stage, the ball flies again.
  await expect(page.locator('.stage [data-game-home]')).toHaveCount(1);
  await expect.poll(async () => (await bootState(page))?.locked).toBe(false);
  await enterThroughBoot(page);
  await expect(page.locator('[data-checkpoint]')).toHaveText('Progression restaurée.');
});

test('?boot=classique garde l’ancien écran de démarrage et son accueil', async ({ page }) => {
  await page.goto('./?boot=classique');
  await expect(page.locator('#neural-boot')).toHaveCount(0);
  const home = page.locator('[data-game-home]');
  await expect(home).toBeVisible({ timeout: 30_000 });
  await home.getByRole('button', { name: 'Nouvelle partie' }).click();
  await untilPlayable(page);
  await expect(page.locator('canvas[data-robot-model]')).not.toHaveAttribute('data-held', 'true');
  await expect(page.locator('#boot')).toBeHidden();
});
