import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import type { Room } from '../../src/content/room';
import { fixtureRoom, openTestRoom } from './helpers';
import { hooks } from './ui';

/** Clicks « Exporter le niveau » in the open window and reads the file. */
async function download(page: Page) {
  const pending = page.waitForEvent('download');
  await page.locator(hooks.dialog.exporter).locator(hooks.exportNiveau).click();
  const file = await pending;
  return { name: file.suggestedFilename(), text: readFileSync((await file.path())!, 'utf8') };
}

test('La fiche du niveau : version, date, nom et ce qui a changé suivent le fichier (docs/235)', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await openTestRoom(page, fixtureRoom('salles/reactions'), { edit: true });
  const dialog = page.locator(hooks.dialog.exporter);
  const sheet = dialog.locator('[data-export-sheet]');
  const version = sheet.locator('[data-sheet-version]');
  await page.locator(hooks.open.exporter).click();
  await expect(version).toHaveAttribute('data-sheet-version', '1');
  // Nothing is filled in for the author.
  await expect(sheet.locator('[data-sheet-by]')).toHaveValue('');
  await sheet.locator('[data-sheet-by]').fill('Ada');
  await sheet.locator('[data-sheet-changes]').fill('premier essai');
  const one = await download(page);
  expect(one.name).toMatch(/-v1\.json$/);
  const first = JSON.parse(one.text) as Room;
  expect(first.identity).toMatchObject({ authors: ['Ada'], versions: [{ version: 1, by: 'Ada', changes: 'premier essai' }] });
  // Unchanged: same number. The words went with the version, the name stays.
  await expect(sheet.locator('[data-sheet-changes]')).toHaveValue('');
  await expect(sheet.locator('[data-sheet-by]')).toHaveValue('Ada');
  expect((await download(page)).name).toBe(one.name);
  await dialog.locator(hooks.fermer).click();

  // A change, then « Annuler » and « Rétablir »: the history never brings an old number back.
  await page.locator(hooks.open.reglagesNiveau).click();
  const settings = page.locator(hooks.dialog.reglagesNiveau);
  await settings.locator(hooks.levelTab.general).click();
  await expect(settings.locator('[data-level-versions] li')).toHaveText([/^Version 1 du .+, par Ada : premier essai$/]);
  await settings.locator('input[maxlength="80"]').fill('Titre changé');
  await settings.locator('input[maxlength="80"]').press('Tab');
  // « Exporter… » of the settings reads the level again too.
  await settings.locator('[data-level-export]').click();
  await expect(version).toHaveAttribute('data-sheet-version', '2');
  const two = await download(page);
  expect(two.name).toMatch(/-v2\.json$/);
  await dialog.locator(hooks.fermer).click();
  await page.locator('[data-edit-undo]').click();
  await page.locator(hooks.open.exporter).click();
  await expect(version).toHaveAttribute('data-sheet-version', '3');
  await dialog.locator(hooks.fermer).click();

  // The file opened again says which one it is, and goes on from there.
  await page.locator(hooks.open.charger).click();
  await page.locator('[data-room-file]').setInputFiles({ name: two.name, mimeType: 'application/json', buffer: Buffer.from(two.text) });
  await expect(page.getByText(/ouvert en édition · version 2 du .+, par Ada/).first()).toBeVisible();
  await page.locator(hooks.open.exporter).click();
  await expect(version).toHaveAttribute('data-sheet-version', '2');
  // The game's file says nothing of it.
  const pending = page.waitForEvent('download');
  await dialog.locator(hooks.exportJeu).click();
  expect(readFileSync((await (await pending).path())!, 'utf8')).not.toMatch(/Ada|premier essai|identity/);
  expect(errors).toEqual([]);
});
