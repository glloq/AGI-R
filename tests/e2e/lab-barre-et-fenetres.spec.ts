// Lot LAB-1 (greg 2026-12-16) : une barre fine en bas du Lab (notices à gauche, aide au survol au
// centre, version à droite), une croix rouge en haut à droite de chaque fenêtre et « Fermer » en bas
// à droite, les onglets du volet gauche toujours visibles.
import { expect, test } from '@playwright/test';

test('barre du bas, croix des fenêtres, onglets du volet gauche toujours visibles', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?page=studio&scene=noir&edit=1');
  const bar = page.locator('[data-status-bar]');
  await expect(bar).toBeVisible({ timeout: 30_000 });
  // Version on the right, the floating stamp gone. « AGI-R v575 · sha » or « Aperçu <branche> · … »;
  // main's CI checks out one commit only: no number there, « AGI-R <sha> » (build-stamp.ts).
  await expect(bar.locator('[data-status-bar-version]')).toHaveText(/^(AGI-R|Aperçu \S+ ·) (v\d+ · )?[0-9a-f]{7} · \d{2}\/\d{2}\/\d{4} \d{2}:\d{2}$/);
  await expect(page.locator('.agi-r-build-stamp')).toBeHidden();
  // A thin bar at the very bottom.
  const box = (await bar.boundingBox())!;
  expect(box.height).toBeLessThanOrEqual(20);
  expect(Math.round(box.y + box.height)).toBe(768);
  // The help of what the pointer is over, in the middle.
  await page.locator('[data-left-tab="tools"]').hover();
  await expect(bar.locator('[data-status-bar-hover]')).toContainText('Outils guidés');
  // Notices on the left.
  await expect(bar.locator('[data-status-bar-notice]')).not.toBeEmpty();

  // The left tabs stay in sight however far the panel scrolls.
  await page.locator('[data-panel="left"]').evaluate(element => { element.scrollTop = 600; });
  await expect(page.locator('[data-left-tab="tree"]')).toBeInViewport();

  // Every window: a red cross in its top right corner closes it; « Fermer » sits at the bottom right.
  await page.locator('[data-open-level]').click();
  const level = page.locator('.level-dialog');
  await expect(level).toBeVisible();
  const cross = level.locator('[data-modal-cross]');
  const dialogBox = (await level.boundingBox())!;
  const crossBox = (await cross.boundingBox())!;
  expect(crossBox.x).toBeGreaterThan(dialogBox.x + dialogBox.width - 60);
  expect(crossBox.y).toBeLessThan(dialogBox.y + 40);
  const close = level.getByRole('button', { name: 'Fermer' });
  expect((await close.boundingBox())!.y).toBeGreaterThan(dialogBox.y + dialogBox.height - 80);
  await cross.click();
  await expect(level).toBeHidden();
  await page.locator('[data-open-load]').click();
  await expect(page.locator('[data-load] [data-modal-cross]')).toBeVisible();
  await page.locator('[data-load] [data-modal-cross]').click();
  await expect(page.locator('[data-load]')).toBeHidden();
});
