// Bibliothèque de l'atelier Meshs (docs/59 § 7) : une recherche classée sur toute la bibliothèque,
// Entrée prend le premier résultat, le kit rangé comme le catalogue de « Construire », les récents.
import { expect, test } from '@playwright/test';
import { showMeshControl } from './helpers';

test('Meshs › bibliothèque : chercher, Entrée ajoute le premier résultat, récents, kit par sections', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?page=studio&scene=noir&edit=1&atelier=meshs');
  // Complexe opens in seconds under software rendering (ADR 0149, OP-5): the welcome screen is
  // checked once the level is open, not against that time.
  await expect(page.locator('[data-mesh-welcome]')).toBeVisible({ timeout: 20_000 });
  const search = page.locator('[data-mesh-search]');
  await search.fill('bureau');
  const results = page.locator('[data-mesh-results]');
  await expect(results).not.toHaveAttribute('data-mesh-results', '0');
  await expect(results.locator('button').first()).toHaveAttribute('data-mesh-kit', 'desk');
  await search.press('Enter');
  await expect(page.locator('[data-mesh-status]')).toHaveAttribute('data-triangles', /^[1-9]/, { timeout: 15_000 });
  // Emptied, the search gives the sections back, « Récents » first.
  await search.fill('');
  await expect(page.locator('[data-mesh-section="recent"] [data-mesh-recent="kit:desk"]')).toBeVisible();
  // LIENS-27 : the adjustable furniture and the platform have their section, not only the search.
  const furniture = page.locator('[data-mesh-section="furniture"]');
  await furniture.locator('summary').click();
  for (const id of ['shelving', 'worktable', 'cabinet', 'console', 'counter']) await expect(furniture.locator(`[data-mesh-primitive="${id}"]`)).toBeVisible();
  await expect(page.locator('[data-mesh-section="platforms"] [data-mesh-primitive="platform"]')).toHaveCount(1);
  // « Kit »: only the kit, sorted by the catalogue's sections.
  await showMeshControl(page, page.locator('[data-mesh-filter="kit"]'));
  await page.locator('[data-mesh-filter="kit"]').click();
  await expect(page.locator('[data-mesh-section="primitives"]')).toHaveCount(0);
  const kit = page.locator('[data-mesh-section="kit"]');
  if (!await kit.evaluate(element => (element as HTMLDetailsElement).open)) await kit.locator('summary').first().click();
  // One family of the kit at a time (docs/128): « Décor », then its section « Bureau ».
  await page.locator('[data-mesh-kit-family="decor"]').click();
  const office = page.locator('[data-mesh-kit-group="decor/bureau"]');
  await office.locator('summary').click();
  await expect(office.locator('[data-mesh-kit="office-chair"]')).toBeVisible();
  // Searching within « Kit » never shows a shape (« Presse à cubes » is a machine of the kit).
  await search.fill('cube');
  await expect(results.locator('[data-mesh-kit="cube-press"]')).toBeVisible();
  await expect(results.locator('[data-mesh-primitive]')).toHaveCount(0);
  await showMeshControl(page, page.locator('[data-mesh-filter="all"]'));
  await page.locator('[data-mesh-filter="all"]').click();
  await expect(results.locator('[data-mesh-primitive="box"]')).toBeVisible();
});
