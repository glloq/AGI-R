// Corrections of the interface audit (docs/engine/10 § 12.1): the Lab is laid out without
// `:has()` (older Firefox has none), its left tabs answer the keyboard, and the costliest
// profile is named for what it is.
import { expect, test } from '@playwright/test';
import { hooks } from './ui';

test('Lab : classes à la place de :has(), onglets de gauche au clavier, profil « Qualité »', async ({ page }) => {
  // As tests/e2e/warmup.spec.ts: the warm-up of Complexe lasts over a minute on a slow runner (LAMPE-1).
  test.setTimeout(process.env.CI ? 300_000 : 180_000);
  await page.goto('./?page=studio&scene=complexe');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-shader-warmup', 'done', { timeout: 150_000 });
  await expect(page.locator('[data-profile] option[value="fluid"]')).toHaveText('Qualité · 30 FPS');
  await expect(page.locator('main')).toHaveClass(/is-studio/);
  expect(await page.locator('main').evaluate(element => getComputedStyle(element).maxWidth)).toBe('none');

  // Every button holding an icon carries the class: none relies on `:has()` for its layout.
  const forgotten = () => page.evaluate(() => [...document.querySelectorAll('button')]
    .filter(button => button.matches(':has(> .icon)') !== button.classList.contains('has-icon'))
    .map(button => button.outerHTML.slice(0, 120)));
  expect(await forgotten()).toEqual([]);
  await page.locator(hooks.editer).click();
  await expect(page.locator(hooks.tester)).toBeVisible({ timeout: 30_000 });
  expect(await forgotten()).toEqual([]);

  // Tabs of the left panel: one stop in the Tab order, the arrows move between them.
  const catalogue = page.getByRole('tab', { name: 'Catalogue' });
  const tree = page.locator(hooks.leftTab.arborescence);
  await expect(catalogue).toHaveAttribute('tabindex', '0');
  await expect(tree).toHaveAttribute('tabindex', '-1');
  const yaw = await canvas.getAttribute('data-orbit-yaw');
  await catalogue.focus();
  // Order since PR 340: Arborescence | Catalogue | Outils.
  await page.keyboard.press('ArrowLeft');
  await expect(tree).toBeFocused();
  await expect(tree).toHaveAttribute('aria-selected', 'true');
  await expect(tree).toHaveAttribute('tabindex', '0');
  await expect(catalogue).toHaveAttribute('tabindex', '-1');
  await expect(page.locator('[data-scene-tree]')).toBeVisible();
  await expect(page.locator('[data-left-catalog]')).toBeHidden();
  // Buttons of the tree rows (lock, eye) are built on demand: they carry the class too.
  expect(await forgotten()).toEqual([]);
  // « Outils » comes after the catalogue (PR 340): two steps right, the arrow back to the catalogue.
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  const tools = page.getByRole('tab', { name: 'Outils' });
  await expect(tools).toBeFocused();
  await expect(page.locator('[data-left-tools]')).toBeVisible();
  await page.keyboard.press('ArrowLeft');
  await expect(catalogue).toBeFocused();
  await expect(catalogue).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('[data-left-catalog]')).toBeVisible();
  // The arrows moved the tabs, not the camera of the view.
  expect(await canvas.getAttribute('data-orbit-yaw')).toBe(yaw);
});
