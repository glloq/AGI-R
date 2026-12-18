// Coût de l'asset dans l'atelier Meshs (docs/59 § 8) : la ligne des ressources du niveau montre le
// coût de l'asset ouvert ; le type visé change le budget du diagnostic.
import { expect, test } from '@playwright/test';
import { showMeshControl } from './helpers';

test('Meshs › coût : la ligne des ressources montre l’asset, le type visé change le diagnostic', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?page=studio&scene=complexe&edit=1&atelier=meshs');
  // Complexe opens in seconds under software rendering (ADR 0149, OP-5): the welcome screen is
  // checked once the level is open, not against that time.
  await expect(page.locator('[data-mesh-welcome]')).toBeVisible({ timeout: 20_000 });
  const cost = page.locator('[data-mesh-cost]');
  await expect(cost).toBeVisible();
  await expect(page.locator('[data-resource-bar]')).toBeHidden();
  await showMeshControl(page, page.locator('[data-mesh-primitive="sphere"]'));
  await page.locator('[data-mesh-primitive="sphere"]').dblclick();
  await expect(page.locator('[data-mesh-status]')).toHaveAttribute('data-triangles', /^[1-9]/);
  const decor = Number(await cost.getAttribute('data-share'));
  expect(decor).toBeGreaterThan(0);
  await cost.locator('.mesh-cost-track').click();
  await expect(page.locator('[data-mesh-mode="optimize"]')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('[data-mesh-cost-target]').selectOption('machine');
  await expect.poll(async () => Number(await cost.getAttribute('data-share'))).toBeLessThan(decor);
  await expect(page.locator('[data-mesh-cost-share]')).toHaveAttribute('data-mesh-cost-share', await cost.getAttribute('data-share') as string);
  // Back to « Construire »: the level's own line again.
  await page.locator('[data-atelier-build]').click();
  await expect(cost).toBeHidden();
  await expect(page.locator('[data-resource-bar]')).toBeVisible();
});
