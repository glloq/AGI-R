import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom, selectEntity } from './helpers';

test('mesures Automatiser sur la salle réactions', async ({ page }, info) => {
  test.setTimeout(120000);
  await page.setViewportSize({ width: 1366, height: 768 });
  const start = Date.now();
  await openTestRoom(page, fixtureRoom('salles/reactions'), { atelier: 'automatiser', start: 'sandbox' });
  const dock = page.locator('[data-auto-dock]');
  await expect(dock).toBeVisible();
  console.log('Ouverture avec chargement (ms)', Date.now() - start);
  for (const [width, height] of [[1366, 768], [1440, 900], [1920, 1080], [1024, 600]] as const) {
    await page.setViewportSize({ width, height });
    await page.screenshot({ path: info.outputPath(width + '.jpg') });
    console.log(width, await dock.evaluate(el => [el.clientWidth, el.clientHeight, document.documentElement.scrollWidth]));
  }
  const before = Date.now();
  await page.locator('[data-auto-view="wiring"]').click();
  await expect(page.locator('[data-auto-graph]')).toBeVisible();
  console.log('Câblage (ms)', Date.now() - before);
  const search = page.locator('[data-logic-search]');
  const time = Date.now();
  await search.fill('alarme');
  await expect(page.locator('[data-logic-line="message:alarme"]')).toBeVisible();
  console.log('Recherche (ms)', Date.now() - time);
});

test('Focus et retour préservent les colonnes et le zoom du câblage', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await openTestRoom(page, fixtureRoom('salles/lampe'), { atelier: 'automatiser', start: 'sandbox' });
  const dock = page.locator('[data-auto-dock]');
  const focus = dock.locator('[data-auto-focus]');
  await expect(focus).toBeVisible();
  const width = () => dock.evaluate(el => el.clientWidth);
  const initial = await width();
  await focus.press('Enter');
  await expect(page.locator('[data-panel="left"]')).toBeHidden();
  await expect(page.locator('[data-panel="right"]')).toBeHidden();
  expect(await width()).toBeGreaterThan(initial);
  await focus.press('Space');
  expect(await width()).toBe(initial);
  await page.locator('[data-auto-view="wiring"]').click();
  await page.locator('[data-auto-zoom="in"]').click();
  const percent = page.locator('[data-auto-zoom="reset"]');
  await expect(percent).not.toHaveText('100 %');
  const zoom = await percent.innerText();
  await page.locator('[data-auto-view="reactions"]').click();
  await page.locator('[data-auto-back]').click();
  await expect(page.locator('[data-auto-graph]')).toBeVisible();
  await expect(percent).toHaveText(zoom);
  await expect(page.locator('[data-auto-view="wiring"]')).toBeFocused();
  await focus.click();
  await page.getByRole('group', { name: 'Ateliers' }).getByRole('button', { name: 'Construire' }).click();
  await expect(dock).toBeHidden();
  await expect(page.locator('[data-panel="left"]')).toBeVisible();
  await expect(page.locator('[data-panel="right"]')).toBeVisible();
});

test('les accès temporaires rouvrent les fiches et se ferment sans supprimer', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/reactions'), { atelier: 'automatiser', start: 'sandbox' });
  const first = page.locator('[data-logic-line="reaction:open-hall"]');
  await first.click();
  await page.locator('[data-logic-line="memory:presses"]').click();
  const tabs = page.getByRole('navigation', { name: 'Accès temporaires de cette révision' });
  await expect(tabs.locator('[data-logic-go]')).toHaveCount(2);
  await tabs.locator('[data-logic-go="reaction:open-hall"]').click();
  await expect(page.locator('[data-rx-card] [data-rx-sentence]')).toContainText('Interrupteur du sas');
  await tabs.getByRole('button', { name: /Fermer l’accès/ }).first().press('Enter');
  await expect(tabs.locator('[data-logic-go]')).toHaveCount(1);
  await expect(first).toBeVisible();
  await first.click();
  await expect(tabs.locator('[data-logic-go]')).toHaveCount(2);
});

test('Mixte retrouve les signaux, ouvre la fiche et conserve la recherche au retour', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await openTestRoom(page, fixtureRoom('salles/reactions'), { atelier: 'automatiser', start: 'sandbox' });
  await page.locator('[data-auto-view="mixed"]').click();
  const mixed = page.locator('[data-auto-mixed]');
  await expect(mixed.locator('[data-mixed-line]')).toHaveCount(13);
  await mixed.getByRole('button', { name: 'Réactions', exact: true }).click();
  await expect(mixed.locator('[data-mixed-line]')).toHaveCount(6);
  await mixed.getByRole('button', { name: 'Tout', exact: true }).click();
  await page.keyboard.press('Control+f');
  const search = mixed.getByRole('searchbox');
  await expect(search).toBeFocused();
  await search.fill('introuvable');
  await expect(mixed).toContainText('Aucun résultat');
  await search.fill('alarme');
  await expect(mixed.locator('[data-mixed-line="message:alarme"]')).toBeVisible();
  await mixed.locator('[data-mixed-line="reaction:alarm"]').click();
  await expect(page.locator('[data-rx-card] [data-key="label"]')).toHaveValue('Alarme');
  await page.locator('[data-auto-back]').click();
  await expect(search).toHaveValue('alarme');
});

test('Mixte ouvre une règle dans le câblage sans conversion', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/automates'), { atelier: 'automatiser', start: 'sandbox' });
  await page.locator('[data-auto-view="mixed"]').click();
  await page.locator('[data-auto-mixed]').getByRole('button', { name: 'Circuits' }).click();
  const rule = page.locator('[data-mixed-line="rule:pulse-door/in"]');
  await rule.click();
  await expect(page.locator('[data-auto-rules]')).toBeVisible();
  await page.locator('[data-auto-back]').click();
  await expect(rule).toBeVisible();
  await expect(page.locator('[data-logic-line="rule:pulse-door/in"]')).toBeVisible();
});

test('feuille auteur : annuler, classer, renommer, fermer, supprimer et annuler la suppression', async ({ page }) => {
  test.setTimeout(120000);
  await openTestRoom(page, fixtureRoom('salles/reactions'), { atelier: 'automatiser', start: 'sandbox' });
  await page.locator('[data-auto-view="mixed"]').click();
  const mixed = page.locator('[data-auto-mixed]');
  const sheet = mixed.getByRole('combobox', { name: 'Feuille auteur' });
  const create = mixed.getByRole('button', { name: '+ Feuille' });
  const dialog = mixed.getByRole('dialog');
  const save = dialog.getByRole('button', { name: 'Enregistrer' });
  const title = dialog.getByRole('textbox');
  const change = mixed.getByRole('button', { name: 'Modifier', exact: true });
  await create.click();
  await save.click();
  await expect(dialog.getByRole('alert')).toContainText('nom');
  await title.press('Escape');
  await expect(sheet.locator('option')).toHaveCount(1);
  await create.click();
  await title.fill('Portes');
  await dialog.getByRole('checkbox', { name: /open-hall/ }).check();
  await save.click();
  await expect(dialog).toHaveCount(0);
  const id = await sheet.inputValue();
  expect(id).toMatch(/^f-/);
  await expect(mixed.locator('[data-mixed-line]')).toHaveCount(1);
  await change.click();
  await title.fill('Sas');
  await save.click();
  await expect(sheet).toHaveValue(id);
  await expect(sheet.locator('option:checked')).toHaveText('Sas');
  await mixed.getByRole('button', { name: 'Fermer', exact: true }).click();
  await expect(mixed.locator('[data-mixed-line]')).toHaveCount(13);
  await sheet.selectOption(id);
  await change.click();
  await dialog.getByRole('button', { name: 'Supprimer la feuille' }).click();
  await dialog.getByRole('button', { name: /Confirmer/ }).click();
  await expect(sheet.locator('option')).toHaveCount(1);
  await expect(mixed.locator('[data-mixed-line="reaction:open-hall"]')).toBeVisible();
  await page.locator('[data-edit-undo]').click();
  await sheet.selectOption(id);
  await expect(mixed.locator('[data-mixed-line]')).toHaveCount(1);
  await page.locator('[data-edit-redo]').click();
  await expect(sheet.locator('option')).toHaveCount(1);
});

test('les connexions de la sélection distinguent la source de sa lampe', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/lampe'), { atelier: 'automatiser', start: 'sandbox' });
  const panel = page.locator('.logic-ports');
  await selectEntity(page, 'centre-lamp');
  await page.locator('[data-left-tab="logic"]').click();
  await panel.locator('summary').click();
  await expect(panel).toContainText('Aucune sortie câblable');
  await expect(panel.locator('[data-port-input="in"]')).toContainText('Interrupteur de la lampe');
  await selectEntity(page, 'lamp-switch');
  await page.locator('[data-left-tab="logic"]').click();
  await panel.locator('summary').click();
  await expect(panel).toContainText('Sortie oui/non · 1 fil');
  await expect(panel.locator('[data-port-input]')).toHaveCount(0);
});
