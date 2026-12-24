// LOGIQUE-1 (docs/163, greg 2026-12-23) : la logique d'une ligne de production se lit dans « Orchestrer »
// et ses cycles dans « Animer », où leurs durées se règlent.
import { expect, test } from '@playwright/test';
import { schemaMode } from './helpers';

test.beforeEach(({ page }) => schemaMode(page));

test('Usine · la ligne de production dans Orchestrer, réglée sur place, puis ses étapes dans Animer', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./?page=studio&scene=usine&edit=1&atelier=automatiser');
  const tab = page.locator('[data-sheet-tab^="line:"]');
  await expect(tab).toBeVisible({ timeout: 40_000 });
  await page.locator('[data-summary-line]').click();
  await expect(tab).toHaveAttribute('aria-selected', 'true');
  const sheet = page.locator('[data-sheet-canvas]');
  await expect(sheet.locator('[data-sheet-line-legend]')).toBeVisible();
  // Un clic sur le bras à fourches : il est choisi, et ses réglages sont dans le volet de droite.
  const arm = sheet.locator('[data-sheet-node]').filter({ hasText: 'Gros bras à fourches' }).filter({ hasText: 'Porte chaque palette' });
  await expect(arm).toContainText('5,5 s');
  await arm.locator('small').first().click();
  const seconds = page.locator('[data-machine-settings] [data-machine-field="seconds"]');
  await expect(seconds).toHaveValue('5.5');
  await seconds.fill('7');
  await seconds.press('Tab');
  await expect(arm).toContainText('7 s');
  // Ses étapes dans Animer, à la même durée.
  await page.locator('[data-auto-cycle]').click();
  await expect(page.locator('[data-anim-tab="cycle"]')).toHaveAttribute('aria-selected', 'true');
  const detail = page.locator('[data-cycle-detail]');
  await expect(detail).toContainText('Gros bras à fourches');
  await expect(detail.locator('[data-machine-field="seconds"]')).toHaveValue('7');
  // Le camion : ce qu'il attend, et la vitesse d'une étape.
  await page.locator('[data-cycle-row="camion"]').click();
  await expect(detail).toContainText('attend « Camion plein');
  const speed = detail.locator('[data-cycle-field="speed:1"]');
  await speed.fill('0.6');
  await speed.press('Tab');
  await expect(speed).toHaveValue('0.6');
  await expect(detail.locator('[data-cycle-field="speed:0"]')).toHaveValue('1.2');
  // Et retour à la logique.
  await detail.locator('[data-cycle-automate]').click();
  await expect(page.locator('[data-sheet-tab=""]')).toBeVisible();
});
