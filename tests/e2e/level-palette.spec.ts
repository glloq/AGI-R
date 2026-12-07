// Palette du niveau dans Construire (docs/49 § 7.5 ter) : sous la couleur d'un objet, les couleurs
// du niveau ; un clic colore l'objet (une étape d'historique) ; une palette fixée dans Meshs (v48)
// remplace les couleurs les plus utilisées.
import { expect, test } from '@playwright/test';
import { selectEntity } from './helpers';

test('Construire : la palette du niveau sous la couleur ; un clic colore l’objet ; la palette fixée dans Meshs la remplace', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto('./?page=sandbox&scene=materials');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('group', { name: 'Fichier de la salle' }).getByRole('button', { name: 'Éditer' }).click();
  const panel = page.locator('[data-sandbox-editor]');
  await selectEntity(page, 'materials-1-crate');
  // The first palette row shown (body colour, or the material's tint), and its field.
  const row = panel.locator('[data-level-palette]:visible').first();
  await expect(row).toHaveAttribute('data-level-palette', 'computed');
  const field = row.locator('xpath=preceding-sibling::input[@type="color"][1]');
  const before = await field.inputValue();
  const swatch = row.locator('[data-level-swatch][aria-pressed="false"]').first();
  const chosen = `#${await swatch.getAttribute('data-level-swatch')}`;
  await swatch.click();
  await expect(field).toHaveValue(chosen);
  await expect(row.locator(`[data-level-swatch="${chosen.slice(1)}"]`)).toHaveAttribute('aria-pressed', 'true');
  // One step of the room's history: undone, the colour is back.
  await page.locator('canvas[data-robot-model]').focus();
  await page.keyboard.press('Control+z');
  await expect(field).toHaveValue(before);

  // Fixed in Meshs: two colours only; Construire shows them.
  const atelier = page.getByRole('group', { name: 'Ateliers' }).getByRole('button', { name: 'Meshs' });
  await atelier.click();
  await page.locator('[data-mesh-mode="paint"]').click();
  const bar = page.locator('[data-mesh-tools]');
  const reveal = async (selector: string) => {
    const control = bar.locator(selector);
    if (!await control.isVisible()) await bar.locator('[data-mesh-more] summary').click();
    return control;
  };
  await (await reveal('[data-mesh-tool="paint-color"]')).fill('#123456');
  await (await reveal('[data-mesh-action="palette-add"]')).click();
  await expect(page.locator('[data-mesh-message]')).toContainText('#123456 ajoutée');
  await atelier.click();
  await selectEntity(page, 'materials-1-crate');
  const fixed = panel.locator('[data-level-palette]:visible').first();
  await expect(fixed).toHaveAttribute('data-level-palette', 'fixed');
  await fixed.locator('[data-level-swatch="123456"]').click();
  await expect(fixed.locator('xpath=preceding-sibling::input[@type="color"][1]')).toHaveValue('#123456');
});
