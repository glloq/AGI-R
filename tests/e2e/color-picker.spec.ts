// Sélecteur de couleur du Lab (src/apps/color-picker) : un clic sur un champ couleur ouvre la petite
// fenêtre (roue, luminosité, « Valeurs » repliées) au lieu de celle du navigateur ; la roue colore
// l'objet (une étape d'historique), un code tapé place le point, Échap rend la couleur d'avant.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom, selectEntity } from './helpers';

test('Construire : la roue colore l’objet, un code tapé place le point, Échap annule', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await openTestRoom(page, fixtureRoom('salles/materials'), { start: 'sandbox' });
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('group', { name: 'Fichier de la salle' }).getByRole('button', { name: 'Éditer' }).click();
  await selectEntity(page, 'materials-1-crate');
  const field = page.locator('[data-sandbox-editor] input[type="color"]:visible').first();
  const before = await field.inputValue();

  await field.click();
  const picker = page.locator('[data-color-picker]');
  await expect(picker).toBeVisible();
  await expect(picker.locator('[data-color-values]')).not.toHaveAttribute('open', '');

  // The wheel: its right edge is pure red at full brightness.
  await picker.locator('[data-color-bright]').fill('100');
  const wheel = picker.locator('[data-color-wheel] canvas');
  const box = (await wheel.boundingBox())!;
  await page.mouse.click(box.x + box.width - 2, box.y + box.height / 2);
  await expect(field).toHaveValue(/^#f[0-9a-f]0[0-9a-f]0[0-9a-f]$/);

  // « Valeurs »: a typed code moves the dot and the RGB fields.
  await picker.locator('[data-color-values] summary').click();
  await picker.locator('[data-color-code]').fill('rgb(18, 52, 86)');
  await expect(picker.locator('[data-color-part="r"]')).toHaveValue('18');
  await expect(picker.locator('[data-color-part="b"]')).toHaveValue('86');
  await picker.locator('[data-color-code]').press('Tab');
  await expect(field).toHaveValue('#123456');
  await expect(picker.locator('[data-color-hex]')).toHaveText('#123456');

  // Escape: the colour before is back, the window closes.
  await picker.locator('[data-color-wheel]').press('Escape');
  await expect(picker).toBeHidden();
  await expect(field).toHaveValue(before);

  // Again, kept this time: Enter closes and keeps it; the colour is in the recent ones.
  await field.click();
  await picker.locator('[data-color-code]').fill('#2266aa');
  await picker.locator('[data-color-code]').press('Enter');
  await expect(picker).toBeHidden();
  await expect(field).toHaveValue('#2266aa');
  await field.click();
  await expect(picker.locator('[data-color-swatch="#2266aa"]')).toBeVisible();
  await picker.locator('[data-color-close]').click();

  // One step of history: undone, the colour before.
  await page.locator('canvas[data-robot-model]').focus();
  await page.keyboard.press('Control+z');
  await expect(field).toHaveValue(before);
});

test('la fenêtre se déplace par son titre et garde sa place ; elle marche dans une fenêtre modale', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 900 });
  await openTestRoom(page, fixtureRoom('salles/materials'), { start: 'sandbox' });
  await page.getByRole('group', { name: 'Fichier de la salle' }).getByRole('button', { name: 'Éditer' }).click();
  await selectEntity(page, 'materials-1-crate');
  const field = page.locator('[data-sandbox-editor] input[type="color"]:visible').first();
  await field.click();
  const picker = page.locator('[data-color-picker]');
  const head = picker.locator('.color-picker-head');
  const start = (await head.boundingBox())!;
  await page.mouse.move(start.x + 40, start.y + 10);
  await page.mouse.down();
  await page.mouse.move(300, 200, { steps: 4 });
  await page.mouse.up();
  const moved = (await picker.boundingBox())!;
  expect(Math.abs(moved.x - 260)).toBeLessThan(4);
  await picker.locator('[data-color-close]').click();
  await field.click();
  expect(Math.abs((await picker.boundingBox())!.x - moved.x)).toBeLessThan(2);
  await picker.locator('[data-color-close]').click();

  // A colour field inside a modal dialog: the window opens above it and its wheel answers.
  await page.evaluate(() => {
    const dialog = document.createElement('dialog');
    dialog.innerHTML = '<label>Essai <input type="color" value="#000000" data-test-color></label>';
    document.body.append(dialog);
    dialog.showModal();
  });
  await page.locator('[data-test-color]').click();
  await expect(picker).toBeVisible();
  const wheel = (await picker.locator('[data-color-wheel] canvas').boundingBox())!;
  await page.mouse.click(wheel.x + wheel.width / 2, wheel.y + 3);
  await expect(page.locator('[data-test-color]')).not.toHaveValue('#000000');
});
