// Lots E-1 to E-6 (docs/73) : la famille « Énigmes » des Outils pose une énigme déjà reliée à sa
// porte ; changer le code du clavier change la note posée à côté (réponse 136).
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

test.use({ viewport: { width: 1680, height: 960 } });

test('énigmes : le code se pose en un clic, la note près du clavier suit le nouveau code', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/parcours'), { atelier: 'construire' });
  const left = page.locator('[data-panel="left"]');
  await left.getByRole('tab', { name: 'Outils' }).click();
  await left.getByRole('button', { name: 'Énigmes', exact: true }).click();
  await expect(left.locator('[data-route-family]')).toHaveText('Énigmes');
  const side = left.locator('[data-equipment-side]');
  await expect(side.locator('[data-equipment-model]')).toHaveCount(7);
  await side.locator('[data-equipment-model="prefab:door-vault"]').click();
  const keypad = side.locator('[data-equipment-item]').filter({ hasText: 'Code 0451' });
  await expect(keypad).toHaveCount(1);
  await expect(keypad).not.toContainText('N’ouvre rien');
  await keypad.click();
  const answer = page.getByLabel('Réponse acceptée 1');
  await answer.fill('7319');
  await answer.press('Tab');
  await expect(side.locator('[data-equipment-item]').filter({ hasText: 'Code 7319' })).toHaveCount(1);
  // The note by the keypad: chosen in the tree, its text is the new code.
  await left.getByRole('tab', { name: 'Arborescence' }).click();
  const note = page.locator('[data-tree-item$="-code"]').first();
  await note.click();
  await expect(page.getByRole('textbox', { name: /^Texte \(/ })).toHaveValue(/COFFRE\n7319/);
  // The order of three buttons, listed with its order.
  await left.getByRole('tab', { name: 'Outils' }).click();
  await left.getByRole('button', { name: 'Énigmes', exact: true }).click();
  await side.locator('[data-equipment-model="prefab:door-pattern"]').click();
  await expect(side.locator('[data-equipment-item]').filter({ hasText: 'Ordre C · A · B' })).toHaveCount(1);
});
