// TAPIS-2 (greg 2026-12-21 « plusieurs choix de rendu/design dans les options »): the design of a
// conveyor's belt and the colour of its marks, picked in the inspector.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom, openTool } from './helpers';
import { hooks, openChoice } from './ui';

test.use({ viewport: { width: 1680, height: 960 } });

test('Convoyeur : aspect de la bande et couleur des motifs (TAPIS-2)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/haut-parleurs'), { atelier: 'construire' });
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'platform');
  await left.locator('[data-platform-tab="belt"]').click();
  await left.locator('[data-equipment-side] [data-equipment-model="conveyor"]').press('Enter');
  const sheet = page.locator('[data-form-settings="conveyor"]');
  await expect(sheet.locator('[data-belt-look]')).toHaveCount(6);
  await expect(sheet.locator('[data-belt-look="chevron"]')).toHaveAttribute('aria-pressed', 'true');
  await openChoice(sheet, 'belt-look');
  await sheet.locator('[data-belt-look="rollers"]').click();
  await expect(sheet.locator('[data-belt-look="rollers"]')).toHaveAttribute('aria-pressed', 'true');
  await sheet.locator('[data-belt-tint]').evaluate((input: HTMLInputElement) => {
    input.value = '#3f86c4';
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await expect(sheet.locator('[data-belt-tint-reset]')).toBeVisible();
  await expect(sheet.locator('[data-belt-look="rollers"]')).toHaveAttribute('aria-pressed', 'true');
  await sheet.locator('[data-belt-tint-reset]').click();
  await expect(sheet.locator('[data-belt-tint-reset]')).toHaveCount(0);
});
