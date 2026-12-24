// « Vue d'ensemble » d'Orchestrer (ORCH-G6, docs/131) : le plan des pièces par étage, leurs chaînes,
// les flèches entre pièces ; un clic ouvre la feuille de la pièce.
import { expect, test } from '@playwright/test';
import { schemaMode } from './helpers';

test.beforeEach(({ page }) => schemaMode(page));

test('Orchestrer · la vue d’ensemble montre les pièces, la flèche salle rouge → étage de ZIA, et ouvre une feuille', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./?page=studio&scene=complexe&edit=1&atelier=automatiser');
  await expect(page.locator('[data-logic-graph] [data-graph-node]').first()).toBeVisible({ timeout: 20_000 });
  await page.locator('[data-summary="overview"]').click();
  await expect(page.locator('[data-sheet-tab="overview"]')).toHaveAttribute('aria-selected', 'true');
  const overview = page.locator('[data-logic-overview]');
  await expect(overview).toBeVisible();
  await expect(overview.locator('[data-overview-piece="accueil"]')).toContainText('chaîne');
  await expect(overview.locator('[data-overview-piece="zia"]')).toBeVisible();
  await expect(overview.locator('[data-overview-arrow="rouge>zia"]')).toHaveCount(1);
  await expect(overview.locator('[data-overview-topic="Portes"]')).toBeVisible();
  // Un clic sur la pièce ouvre sa feuille de nœuds.
  await overview.locator('[data-overview-piece="rouge"]').click();
  await expect(page.locator('[data-sheet-tab="piece:rouge"]')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('[data-sheet-canvas]')).toBeVisible();
  await expect(overview).toBeHidden();
});
