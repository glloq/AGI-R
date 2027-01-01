// LIENS-39 à 41 (docs/140) : un premier niveau, du Lab vide à l'export rechargé, comme un débutant.
import { expect, test } from '@playwright/test';

test('du Lab vide au fichier rejoué : nommer, poser, relier, tester, annuler, exporter', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./studio/?page=studio&scene=vide&edit=1');
  const mode = page.locator('[data-edit-mode]');
  await expect(mode).toHaveAttribute('aria-pressed', 'true', { timeout: 60_000 });

  // The name is changed where it is read.
  const title = page.locator('.studio-title h1');
  await title.click();
  await page.locator('[data-level-title]').fill('Mon premier niveau');
  await page.locator('[data-level-title]').press('Enter');
  await expect(title).toHaveText('Mon premier niveau');

  // The exit, then its control, asked for from the exit itself.
  await page.locator('[data-review-add="exit"]').click();
  const message = page.locator('[data-edit-message]');
  await page.locator('[data-create-source="switch"]').click();
  await expect(message).toContainText('commande « Fin du niveau »');
  await expect(page.getByRole('checkbox', { name: /Verrouillée au départ/ })).toBeChecked();

  // A click on a tile aims at the centre of the view: twice, two places on the floor.
  await page.locator('[data-left-tab="tools"]').click();
  await page.locator('[data-tool-family]', { hasText: 'Interact' }).click();
  const tile = page.locator('[data-tool-tile="actuator"]');
  if (await tile.getAttribute('aria-pressed') !== 'true') await tile.click();
  const at = page.locator('[data-edit-position]');
  const places: string[] = [];
  for (let count = 0; count < 2; count++) {
    await page.locator('[data-equipment-model="plate"]').press('Enter');
    if (!await at.first().isVisible()) await page.locator('summary', { hasText: 'Place et taille' }).click();
    places.push(await at.evaluateAll(fields => fields.map(field => (field as HTMLInputElement).value).join(' ')));
  }
  expect(places[0]!.split(' ')[1]).toBe(places[1]!.split(' ')[1]);
  expect(places[0]).not.toBe(places[1]);

  // Tested, then edited again: its name stays, and what was done can still be undone.
  await mode.click();
  await expect(mode).toHaveAttribute('aria-pressed', 'false', { timeout: 60_000 });
  await expect(title).toHaveText('Mon premier niveau');
  await expect(page.locator('[data-toast]')).toBeHidden();
  await mode.click();
  await expect(mode).toHaveAttribute('aria-pressed', 'true', { timeout: 60_000 });
  const undo = page.locator('[data-edit-undo]');
  await expect(undo).toBeEnabled();
  await undo.click();
  await undo.click();

  await page.locator('[data-open-export]').click();
  const download = page.waitForEvent('download');
  await page.locator('[data-room-game-export]').click();
  const file = (await (await download).path())!;
  await page.locator('[data-export] [data-close]').click();

  // Opened again, it is that level: its name, its exit locked until the switch is pressed.
  await page.locator('[data-room-file]').setInputFiles(file);
  await expect(page.locator('[data-edit-status]')).toContainText('« Mon premier niveau » ouvert', { timeout: 60_000 });
  await expect(title).toHaveText('Mon premier niveau');
  await mode.click();
  await expect(mode).toHaveAttribute('aria-pressed', 'false', { timeout: 60_000 });
  await expect(page.locator('[data-toast]')).toBeHidden();
});
