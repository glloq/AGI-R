// Lot P-0 (docs/73, greg 2026-12-10, question 158) : la plateforme paramétrique. Une carte du rail
// « Plateformes » la pose ; l'inspecteur règle sa hauteur (selon ce que R-01 peut faire), sa forme,
// son style et ses bords en images ; l'aide au saut la suit.
import { expect, test } from '@playwright/test';
import { fixtureRoom, frameSelection, openTestRoom } from './helpers';

test.use({ viewport: { width: 1680, height: 960 } });

test('plateforme : un clic la pose, sa fiche en images la change, l’aide au saut la mesure', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/parcours'), { atelier: 'construire' });
  const canvas = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.getByRole('button', { name: 'Tracés' }).click();
  await left.getByRole('button', { name: 'Plateformes', exact: true }).click();
  const side = left.locator('[data-equipment-side]');
  await side.locator('[data-equipment-model="form:platform"]').click();
  await expect(canvas).toHaveAttribute('data-edit-selection', /^forme-platform-\d+$/);
  await expect(side.locator('[data-equipment-item]').last()).toContainText('Plateforme');
  await expect(side.locator('[data-equipment-item]').last()).toContainText('30 cm, carrée, béton');
  await expect(side.locator('[data-equipment-item]').last()).not.toContainText('Va et vient');

  const sheet = page.locator('[data-form-settings="platform"]');
  await expect(sheet).toBeVisible();
  await expect(sheet.locator('[data-platform-kind="square"]')).toHaveAttribute('aria-pressed', 'true');
  // 30 cm: a charged jump from the floor, on the jump aid.
  await sheet.locator('[data-platform-height="0.3"]').click();
  await expect(sheet.locator('[data-platform-height="0.3"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-jump-labels] [data-jump-label="floor"]')).toHaveText('↓ 30 cm · montée : saut chargé');

  // Steps of wood with a railing: the box grows by the railing, the deck stays at 30 cm.
  await sheet.locator('[data-platform-kind="steps"]').click();
  await expect(sheet.locator('[data-platform-kind="steps"]')).toHaveAttribute('aria-pressed', 'true');
  await sheet.locator('[data-platform-style="wood"]').click();
  await sheet.locator('[data-platform-edge="rail"]').click();
  await expect(sheet.locator('[data-platform-edge="rail"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-edit-size]').nth(1)).toHaveValue(/^0\.8/);
  await expect(page.locator('[data-jump-labels] [data-jump-label="floor"]')).toHaveText('↓ 30 cm · montée : saut chargé');
  await frameSelection(page);
  if (process.env.AGI_R_SAVE_PHOTOS) await canvas.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/plateforme-marches.png` });

  // Round: no railing around it.
  await sheet.locator('[data-platform-kind="round"]').click();
  await expect(sheet.locator('[data-platform-edge="rail"]')).toBeDisabled();
});
