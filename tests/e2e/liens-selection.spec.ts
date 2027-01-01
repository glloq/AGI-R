// LIENS-2 (docs/140) : l'objet choisi suit l'auteur d'un atelier à l'autre.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom, selectEntity, schemaMode } from './helpers';
import { hooks } from './ui';

test.beforeEach(({ page }) => schemaMode(page));

test('l’objet choisi : proposé en premier dans Meshs, retrouvé en revenant ; ZIA le fait parler en un clic', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTestRoom(page, fixtureRoom('salles/reactions'), { edit: true });
  await selectEntity(page, 'hall-switch');
  const chosen = page.locator('[data-tree-item="hall-switch"]');
  await expect(chosen).toHaveAttribute('aria-selected', 'true');

  await page.locator(hooks.atelier.meshs).click();
  const first = page.locator('[data-mesh-welcome-objects] button').first();
  await expect(first).toHaveAttribute('data-mesh-welcome-entity', 'hall-switch', { timeout: 15_000 });
  await expect(first).toContainText('choisi');
  await page.locator(hooks.atelier.construire).click();
  await expect(chosen).toHaveAttribute('aria-selected', 'true');

  await page.locator(hooks.atelier.zia).click();
  const box = page.locator('[data-dlg-object="hall-switch"]');
  await expect(box).toContainText('Interrupteur du sas');
  await box.locator('[data-dlg-object-add]').click();
  await expect(box.locator('[data-dlg-object-open]')).toHaveCount(1);
  await expect(page.locator('[data-dlg-reaction]')).toHaveText('Quand on actionne « Interrupteur du sas »');
});

test('supprimer un objet qui sert ailleurs : où il sert, « Ouvrir », puis supprimer avec ses liens et annuler', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTestRoom(page, fixtureRoom('salles/reactions'), { edit: true });
  await selectEntity(page, 'hall-switch');
  const item = page.locator('[data-tree-item="hall-switch"]');
  const removal = page.locator('dialog[data-removal]');
  await page.locator('[data-edit-delete]').click();
  await expect(removal).toContainText('La réaction « Ouvrir le sas » s’en sert');
  await removal.locator('[data-removal-open="reaction"]').first().click();
  await expect(removal).toHaveCount(0);
  await expect(page.locator('.studio-shell')).toHaveAttribute('data-automate', 'edit', { timeout: 20_000 });
  await expect(page.locator('[data-rx-sentence]')).toContainText('Interrupteur du sas');

  await page.locator(hooks.atelier.construire).click();
  await selectEntity(page, 'hall-switch');
  await page.locator('[data-edit-delete]').click();
  await removal.locator('[data-removal-confirm]').click();
  await expect(item).toHaveCount(0);
  await page.locator('[data-edit-undo]').first().click();
  await expect(item).toHaveCount(1);
});

test('Orchestrer vide : une énigme toute prête en un clic, ce qui manque est dit ; deux boutons, deux noms', async ({ page }) => {
  await page.goto('./studio/?page=studio&scene=vide&edit=1');
  await expect(page.locator('[data-edit-mode]')).toHaveAttribute('aria-pressed', 'true', { timeout: 60_000 });
  await page.locator('[data-left-tab="tools"]').click();
  await page.locator('[data-tool-family]', { hasText: 'Interact' }).click();
  const tile = page.locator('[data-tool-tile="actuator"]');
  if (await tile.getAttribute('aria-pressed') !== 'true') await tile.click();
  const label = page.locator('[data-edit-label]');
  await page.locator('[data-equipment-model="kit:wall-button"]').press('Enter');
  await expect(label).toHaveValue('Bouton mural');
  await page.locator('[data-equipment-model="kit:wall-button"]').press('Enter');
  await expect(label).toHaveValue('Bouton mural 2');

  await page.locator(hooks.atelier.orchestrer).click();
  const first = page.locator('[data-mixed-first]');
  // Ce qui sert tout de suite est devant, sans les filtres du graphe ; le reste est replié sous son nombre.
  await expect(page.locator('[data-logic-legend]')).toBeHidden();
  await expect(first.locator('[data-mixed-first-model="count-presses"]')).toBeHidden();
  await first.locator('[data-mixed-first-waiting] summary').click();
  await expect(first.locator('[data-mixed-first-model="count-presses"]')).toBeVisible();
  await expect(first.locator('[data-mixed-first-model="count-presses"]')).toBeDisabled();
  await expect(first.locator('[data-mixed-first-model="count-presses"]')).toContainText('Porte');
  await first.locator('[data-mixed-first-model="intro"]').click();
  await expect(first).toHaveCount(0);
  await expect(page.locator('[data-rx-sentence]')).toContainText('Quand le niveau commence');
});

test('« Créer et relier » : d’un interrupteur au voyant qu’il allume, en une étape d’annulation', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTestRoom(page, fixtureRoom('salles/reactions'), { edit: true });
  await selectEntity(page, 'free-switch');
  const item = page.locator('[data-tree-item][aria-selected="true"]');
  await page.locator('[data-create-target="lamp"]').click();
  await expect(item).toContainText('Voyant');
  await expect(page.locator('[data-connection-input="in"]')).toContainText('Interrupteur libre');
  await page.locator('[data-edit-undo]').first().click();
  await selectEntity(page, 'free-switch');
  await expect(page.locator('[data-connection-target]')).toHaveCount(0);
});

test('d’un bouton à une animation : posé à hauteur de R-01, voyant à côté, « La lancer quand… » dans Animer', async ({ page }) => {
  await page.setViewportSize({ width: 1500, height: 900 });
  await page.goto('./studio/?page=studio&scene=vide&edit=1');
  await expect(page.locator('[data-edit-mode]')).toHaveAttribute('aria-pressed', 'true', { timeout: 60_000 });
  await page.locator('[data-left-tab="tools"]').click();
  await page.locator('[data-tool-family]', { hasText: 'Interact' }).click();
  const tile = page.locator('[data-tool-tile="actuator"]');
  if (await tile.getAttribute('aria-pressed') !== 'true') await tile.click();
  await page.locator('[data-equipment-model="kit:wall-button"]').press('Enter');
  const height = page.locator('[data-edit-position]').nth(1);
  await expect.poll(async () => Number(await height.inputValue())).toBeGreaterThanOrEqual(0.35);
  const up = await height.inputValue();
  await page.locator('[data-create-target="lamp"]').click();
  await expect(page.locator('[data-edit-label]')).toHaveValue('Voyant');
  await expect(height).toHaveValue(up);

  await page.locator(hooks.atelier.animer).click();
  await page.getByRole('button', { name: 'Clignotement' }).first().click();
  await page.locator('[data-anim-tab="logic"]').click();
  await expect(page.locator('[data-key="logic.autoplay"]')).toBeChecked();
  await page.locator('[data-anim-cue]').selectOption({ index: 1 });
  await expect(page.locator('[data-anim-starter="reaction"]')).toContainText('Lancer Clignotement');
  await expect(page.locator('[data-key="logic.autoplay"]')).not.toBeChecked();
});

test('ZIA pose une question : « Faire… » relie une réponse au niveau sans taper de nom de message', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTestRoom(page, fixtureRoom('salles/reactions'), { edit: true });
  await selectEntity(page, 'hall-switch');
  await page.locator(hooks.atelier.zia).click();
  await page.locator('[data-dlg-object-add]').click();
  // Nothing chosen: the question goes at the end of the conversation, linked.
  await page.locator('[data-dlg-palette-add="choice"]').click();
  await expect(page.locator('[data-dlg-act="choice.0"]')).toBeVisible();
  await page.locator('[data-dlg-act="choice.0"]').selectOption('free-lamp/on:in');
  await expect(page.locator('[data-dlg-sends] li').first()).toContainText('Oui');
  await expect(page.locator('[data-dlg-sends] li').first().locator('[data-dlg-reaction]')).toHaveCount(1);
  await page.locator('[data-dlg-sends] [data-dlg-reaction]').click();
  await expect(page.locator('[data-rx-sentence]')).toContainText('Voyant libre', { timeout: 20_000 });
});

test('Sons et Orchestrer : une ambiance démarre sur un bouton ; un son programmé ouvre sa séquence', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./studio/?page=studio&scene=complexe&atelier=sons');
  const dock = page.locator(hooks.sons.dock);
  await expect(dock).toBeVisible({ timeout: 25_000 });
  const right = page.locator('[data-panel="right"] .sound-right');
  await page.locator('[data-sound-add]').click();
  await page.locator('.sound-add button[data-kind="continuous"]').first().click();
  await dock.locator('.sound-map').click({ position: { x: 200, y: 200 } });
  const start = right.getByLabel('Lancer l’ambiance');
  const button = await start.locator('option[value^="on:"]').first().getAttribute('value');
  await start.selectOption(button);
  await expect(right.getByLabel('Lancer l’ambiance')).toHaveValue(button!);

  await page.locator('[data-panel="left"] [data-scripted-sounds]').click();
  await right.locator('[data-scripted-open="reaction"]').first().click();
  await expect(page.locator('[data-rx-sentence]').first()).toBeVisible({ timeout: 20_000 });
  await expect(dock).toBeHidden();
});

test('une borne d’arcade posée est choisie aussitôt : « + Fin du niveau » la relie, sans repasser par l’arborescence', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('./studio/?page=studio&scene=vide&edit=1');
  await expect(page.locator('[data-edit-mode]')).toHaveAttribute('aria-pressed', 'true', { timeout: 60_000 });
  await page.locator('[data-left-tab="tools"]').click();
  await page.locator('[data-tool-family]', { hasText: 'Interact' }).click();
  await page.locator('[data-tool-tile="minigame"]').click();
  await page.locator('[data-equipment-model="prefab:arcade-cabinet"]').press('Enter');
  await expect(page.locator('[data-assembly-panel]')).toBeVisible();
  await page.locator('[data-create-target="exit"]').click();
  await expect(page.locator('[data-edit-label]')).toHaveValue('Fin du niveau');
  await expect(page.locator('[data-panel="right"]')).toContainText('Se déverrouille quand Borne d’arcade');
});
