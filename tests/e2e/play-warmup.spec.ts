// « Tester » préparé pendant que l'éditeur est au repos (docs/154).
import { expect, test, type Page } from '@playwright/test';

/** Counts the programs linked by the page, and asks for the preparation (off in automated browsers). */
async function openEditor(page: Page) {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    localStorage.setItem('agi-r-play-warmup', 'on');
    const counted = window as typeof window & { links: number };
    counted.links = 0;
    const link = WebGL2RenderingContext.prototype.linkProgram;
    WebGL2RenderingContext.prototype.linkProgram = function (program) { counted.links++; link.call(this, program); };
  });
  await page.goto('./studio/?page=studio&scene=vide&edit=1');
  await expect(page.locator('[data-studio]')).toHaveAttribute('data-mode', 'edit', { timeout: 30_000 });
  await expect(page.locator('canvas[data-robot-model]')).toBeVisible({ timeout: 30_000 });
  return errors;
}
const links = (page: Page) => page.evaluate(() => (window as unknown as { links: number }).links);
const toggle = (page: Page) => page.locator('[data-edit-mode]').click();
const playing = (page: Page) => expect(page.locator('[data-studio]')).toHaveAttribute('data-mode', 'play', { timeout: 30_000 });
const ready = (page: Page) => expect(page.locator('canvas[data-robot-model="lowpoly"]')).toBeVisible({ timeout: 30_000 });

test('prépare les programmes de l’essai sans toucher à la vue d’édition', async ({ page }) => {
  const errors = await openEditor(page);
  await ready(page);
  const warmed = page.locator('[data-play-warmup]');
  await expect(warmed).toHaveAttribute('data-play-warmup', 'running', { timeout: 20_000 });
  // One canvas on the page, still the edit view's: the off-screen view leaves none of its diagnostics.
  const canvas = page.locator('canvas[data-robot-model]');
  const before = await canvas.getAttribute('data-shadow-lights');
  await expect(warmed).toHaveAttribute('data-play-warmup', /^[1-9]\d*$/, { timeout: 60_000 });
  await expect(canvas).toHaveCount(1);
  await expect(canvas).toHaveAttribute('data-shadow-lights', before!);
  await expect(canvas).toHaveAttribute('data-edit-light', 'work');
  const prepared = Number(await warmed.getAttribute('data-play-warmup'));
  const already = await links(page);
  await toggle(page);
  await playing(page);
  await ready(page);
  // The first test finds most of its programs linked.
  expect(await links(page) - already).toBeLessThan(prepared / 2);
  expect(errors).toEqual([]);
});

test('un essai lancé pendant la préparation l’arrête et part normalement', async ({ page }) => {
  const errors = await openEditor(page);
  await ready(page);
  await expect(page.locator('[data-play-warmup]')).toHaveAttribute('data-play-warmup', 'running', { timeout: 20_000 });
  await toggle(page);
  await playing(page);
  await ready(page);
  await expect(page.locator('[data-play-warmup]')).toHaveCount(0);
  await toggle(page);
  await expect(page.locator('[data-studio]')).toHaveAttribute('data-mode', 'edit', { timeout: 30_000 });
  await ready(page);
  expect(errors).toEqual([]);
});

test('R-01 n’ouvre les yeux qu’une fois les shaders finis, puis sa lampe n’en demande aucun', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    localStorage.setItem('agi-r-lab-robot-boot', 'on');
    const seen = window as typeof window & { links: number; atBoot?: string | undefined };
    seen.links = 0;
    const link = WebGL2RenderingContext.prototype.linkProgram;
    WebGL2RenderingContext.prototype.linkProgram = function (program) { seen.links++; link.call(this, program); };
    // State of the warm-up at the very moment the boot starts (docs/196).
    new MutationObserver(() => {
      const canvas = document.querySelector<HTMLElement>('canvas[data-robot-boot="on"]');
      if (canvas) seen.atBoot ??= canvas.dataset.shaderWarmup ?? 'none';
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-robot-boot'] });
  });
  await page.goto('./studio/?page=sandbox&scene=camisole');
  const canvas = page.locator('canvas[data-robot-boot]');
  await expect(canvas).toHaveAttribute('data-robot-boot', 'done', { timeout: 60_000 });
  expect(await page.evaluate(() => (window as unknown as { atBoot?: string }).atBoot)).toBe('done');
  const linked = await links(page);
  await page.keyboard.press('f');
  await expect(page.locator('canvas[data-lamp-beam="on"]')).toBeVisible({ timeout: 10_000 });
  expect(await links(page)).toBe(linked);
  expect(errors).toEqual([]);
});
