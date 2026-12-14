// Lots E-1 to E-6 (docs/73) : une énigme toute prête du Catalogue (rubrique « Énigmes de porte » des
// Assemblages, AC-4 : plus dans les Outils) pose son digicode, listé dans « Actionneurs » ; changer
// le code du clavier change la note posée à côté (réponse 136).
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

test.use({ viewport: { width: 1680, height: 960 } });

test('énigmes : le code se pose en un clic, la note près du clavier suit le nouveau code', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/parcours'), { atelier: 'construire' });
  const left = page.locator('[data-panel="left"]');
  await left.getByRole('tab', { name: 'Catalogue' }).click();
  await left.getByRole('group', { name: 'Parties du catalogue' }).getByRole('button', { name: 'Assemblages' }).click();
  await left.locator('[data-catalog-section="assemblies/portes"] > summary').click();
  await left.locator('[data-catalog-item="prefab:door-vault"]').click();
  await left.getByRole('tab', { name: 'Outils' }).click();
  await left.getByRole('button', { name: 'Actionneurs', exact: true }).click();
  await expect(left.locator('[data-route-family]')).toHaveText('Actionneurs');
  const side = left.locator('[data-equipment-side]');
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
  // The ready puzzles are no longer cards of the tools (AC-4): the actuators are single pieces.
  await left.getByRole('tab', { name: 'Outils' }).click();
  await left.getByRole('button', { name: 'Actionneurs', exact: true }).click();
  await expect(side.locator('[data-equipment-model^="prefab:door-pattern"]')).toHaveCount(0);
  await expect(side.locator('[data-equipment-model="kit:digicode"]')).toHaveCount(1);
});

// Lot E-8 (réponse 217) : la fiche d'une énigme choisit sa récompense et peut noter sa réussite
// dans la Logique.
test('énigmes : la récompense se choisit dans la fiche, la réussite se note dans la Logique', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/parcours'), { atelier: 'construire' });
  const left = page.locator('[data-panel="left"]');
  await left.getByRole('tab', { name: 'Outils' }).click();
  // The mini-games have their own family since lot MJ-1 (docs/86).
  await left.getByRole('button', { name: 'Mini-jeux', exact: true }).click();
  const side = left.locator('[data-equipment-side]');
  // MJ-12: one arcade cabinet; its game is chosen by icon in the sheet.
  await side.locator('[data-equipment-model="prefab:arcade-cabinet"]').click();
  await side.locator('[data-equipment-item]').filter({ hasText: 'Raquettes moyen' }).click();
  await page.locator('[data-grid-settings] [data-grid-game="lights"]').click();
  const screen = side.locator('[data-equipment-item]').filter({ hasText: 'Interrupteurs 4 × 4' });
  await expect(screen).not.toContainText('Ne donne son signal à rien');
  await screen.click();
  // The card's light is its reward already.
  const reward = page.locator('[data-puzzle-reward]');
  await expect(reward.locator('option:checked')).toHaveText('Allumer « Voyant de la borne »');
  await page.locator('[data-puzzle-success]').check();
  await expect(page.locator('[data-edit-message]')).toContainText('État « Réussi : Borne d’arcade » ajouté à la Logique');
  await reward.selectOption({ label: 'Rien encore' });
  await expect(page.locator('[data-edit-message]')).toContainText('Récompense retirée');
  // No wire left: its only tie is the reaction that notes the success.
  await expect(side.locator('[data-equipment-item]').filter({ hasText: 'Interrupteurs 4 × 4' })).toContainText('Relié : 1 réaction');
  await expect(page.locator('[data-puzzle-success]')).toBeChecked();
  await page.locator('[data-puzzle-success]').uncheck();
  await expect(side.locator('[data-equipment-item]').filter({ hasText: 'Interrupteurs 4 × 4' })).toContainText('Ne donne son signal à rien encore');
});
