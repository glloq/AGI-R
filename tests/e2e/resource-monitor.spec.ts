import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { ROOM_SCHEMA_VERSION } from './helpers';

// Resource Monitor (docs/51, ADR 0095): barre permanente du Lab, survol, fenêtre « Analyser et
// optimiser », profil de conception enregistré dans le niveau, confirmation consciente à l'export.

async function downloadRoom(page: Page) {
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Exporter la scène' });
  await dialog.getByRole('button', { name: 'Salle JSON' }).click();
  await dialog.getByRole('button', { name: 'Fermer' }).click();
  return JSON.parse(readFileSync((await (await pending).path())!, 'utf8'));
}

const percent = async (page: Page) => Number(await page.locator('[data-resource-bar]').getAttribute('data-percent'));

test('moniteur de ressources : barre Low Spec, survol, fenêtre à trois onglets, profil enregistré', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(String(error)));
  await page.goto('./?page=studio&scene=bureaux');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  const bar = page.locator('[data-resource-bar]');
  // The bar: a state that is not only a colour (a mark and a percentage).
  await expect(bar).toHaveAttribute('data-percent', /\d/);
  await expect(bar).not.toHaveAttribute('data-state', 'unknown');
  await expect(page.locator('[data-resource-value]')).toHaveText(/[✓!▲] \d+ %/);
  // Hovering opens the summary; Enter or a click opens it as well (keyboard, touch); Escape closes it.
  const popover = page.locator('[data-resource-popover]');
  await page.locator('[data-resource-track]').hover();
  await expect(popover).toBeVisible();
  await expect(popover).toContainText('Low Spec');
  await expect(popover).toContainText('Facteur limitant');
  // Leaving the bar closes a popover opened by hovering.
  await page.mouse.move(700, 600);
  await expect(popover).toBeHidden();
  await page.locator('[data-resource-track]').focus();
  await page.keyboard.press('Enter');
  await expect(popover).toBeVisible();
  await expect(page.locator('[data-resource-track]')).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Escape');
  await expect(popover).toBeHidden();

  // Editing: the same level gives the same estimate (static decor counted as merged batches).
  const played = await percent(page);
  await page.getByRole('button', { name: 'Éditer' }).click();
  await expect.poll(async () => Math.abs(await percent(page) - played)).toBeLessThanOrEqual(10);

  // The modal: three tabs, the real plan, the measures.
  await page.locator('[data-resource-bar] [data-open-resources]').click();
  const dialog = page.getByRole('dialog', { name: /Ressources du niveau/ });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('tab')).toHaveText(['Synthèse', 'Éléments', 'Mesures']);
  await expect(dialog.locator('[data-resource-plan]')).toBeVisible();
  await expect(dialog).toContainText('NON QUALIFIÉ');
  await dialog.getByRole('tab', { name: 'Éléments' }).click();
  await expect(dialog.locator('.resource-elements tbody tr').first()).toBeVisible();
  await dialog.getByRole('tab', { name: 'Mesures' }).click();
  await expect(dialog.locator('[data-resource-test]')).toBeVisible();
  await dialog.getByRole('tab', { name: 'Synthèse' }).click();

  // Ultra Low: tighter budgets, a higher percentage; the choice is stored in the level (v47) and
  // does not change its content.
  const before = await percent(page);
  await dialog.locator('[data-resource-profile]').selectOption('ultra-low');
  await expect.poll(() => percent(page)).toBeGreaterThan(before);
  await expect(dialog).toContainText('Ultra Low');
  await dialog.getByRole('button', { name: 'Fermer' }).click();
  const room = await downloadRoom(page);
  expect(room.schemaVersion).toBe(ROOM_SCHEMA_VERSION);
  expect(room.settings.resources).toEqual({ target: 'ultra-low' });

  // Undo restores the default profile: an ordinary editor commit.
  await page.locator('canvas[data-robot-model]').focus();
  await page.keyboard.press('Control+z');
  await expect.poll(() => percent(page)).toBe(before);
  expect(errors).toEqual([]);
});

test('moniteur de ressources : « Ouvrir » sélectionne l’élément, l’export d’un niveau hors budget demande confirmation', async ({ page }) => {
  await page.goto('./?page=studio&scene=bureaux');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('button', { name: 'Éditer' }).click();
  await page.locator('[data-resource-bar] [data-open-resources]').click();
  const dialog = page.getByRole('dialog', { name: /Ressources du niveau/ });
  await dialog.getByRole('tab', { name: 'Éléments' }).click();
  // A lamp of the level: « Ouvrir » closes the modal and selects it in the editor.
  const row = dialog.locator('.resource-elements tbody tr').filter({ hasText: 'Lumière' }).first();
  const id = await row.getAttribute('data-element');
  await row.getByRole('button', { name: 'Ouvrir' }).click();
  await expect(dialog).toBeHidden();
  expect(id).toBeTruthy();
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-edit-selection', id!);

  // Over budget (Ultra Low): the first click on « Exporter pour le jeu » warns, nothing is
  // downloaded; the second one exports.
  await page.locator('[data-resource-bar] [data-open-resources]').click();
  await dialog.locator('[data-resource-profile]').selectOption('ultra-low');
  await expect(page.locator('[data-resource-bar]')).toHaveAttribute('data-state', 'over');
  await dialog.getByRole('button', { name: 'Fermer' }).click();
  await page.getByRole('button', { name: 'Exporter', exact: true }).click();
  const exporting = page.getByRole('dialog', { name: 'Exporter la scène' });
  const report = exporting.locator('[data-resource-export]');
  await expect(report).toContainText('Budget Ultra Low');
  await expect(report).toContainText(/Poids joueur (mesuré|estimé)/);
  let downloads = 0;
  page.on('download', () => downloads++);
  await exporting.locator('[data-room-game-export]').click();
  await expect(exporting.locator('[data-room-game-export]')).toHaveText('Exporter malgré le dépassement');
  await expect(report).toContainText('cliquez encore pour confirmer');
  expect(downloads).toBe(0);
  const pending = page.waitForEvent('download');
  await exporting.locator('[data-room-game-export]').click();
  expect((await pending).suggestedFilename()).toMatch(/-jeu\.json$/);
  // Closing resets the confirmation.
  await exporting.getByRole('button', { name: 'Fermer' }).click();
  await page.getByRole('button', { name: 'Exporter', exact: true }).click();
  await expect(exporting.locator('[data-room-game-export]')).toHaveText('Exporter pour le jeu');
});
