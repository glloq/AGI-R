// Lot C1 (onglet Construire) : l'aspect d'un objet est son modèle, ouvert dans l'atelier Meshs depuis
// l'inspecteur ; publier ce modèle le donne à l'objet, en une étape d'annulation de la salle.
import { expect, test, type Page } from '@playwright/test';
import { readLevelFile, selectEntity } from './helpers';

async function downloadRoom(page: Page) {
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Exporter la scène' });
  await dialog.getByRole('button', { name: 'Exporter le niveau' }).click();
  await dialog.getByRole('button', { name: 'Fermer' }).click();
  // With an imported model the level is the binary « .agir » (ADR 0100).
  return readLevelFile((await (await pending).path())!).room;
}

test('inspecteur : « Ouvrir dans Meshs » ouvre une copie du modèle, la publication la donne à l’objet', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await page.goto('./?page=studio&scene=complexe&edit=1&atelier=construire');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-edit-selection', '');
  const right = page.locator('[data-panel="right"]');
  await selectEntity(page, 'caisse');
  // No « Apparence » for an object: its kind and the way to its model, in place of the kind line.
  await expect(right.locator('[data-appearance]')).toBeHidden();
  await expect(right.locator('[data-entity-kind]')).toBeHidden();
  const open = right.locator('[data-open-meshes]');
  await expect(open).toBeVisible();
  await expect(right.locator('[data-open-meshes-kind]')).toHaveText('Bloc à pousser');
  await open.click();
  await expect(page.locator('[data-meshes-mode]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-mesh-message]')).toContainText('Copie éditable de « Caisse renforcée », le modèle de « Caisse à pousser »');
  await expect(page.locator('[data-mesh-title]')).toContainText('Caisse renforcée (copie)');
  await page.locator('[data-mesh-publish]').click();
  await expect(page.locator('[data-mesh-message]')).toContainText('« Caisse à pousser » est maintenant dessiné par ce modèle.', { timeout: 20_000 });
  await page.locator('[data-atelier-build]').click();
  await expect(page.locator('[data-meshes-mode]')).toHaveAttribute('aria-pressed', 'false');
  const crate = (await downloadRoom(page)).entities.find((entity: { id: string }) => entity.id === 'caisse');
  expect(crate.importedModel).toMatch(/\S/);
  expect(crate.mechanism.type).toBe('push-block');
  // Opened again, the object's model is its source asset in « Mes créations », not a new copy.
  await selectEntity(page, 'caisse');
  await right.locator('[data-open-meshes]').click();
  await expect(page.locator('[data-mesh-message]')).toContainText('l’asset d’où vient le modèle de « Caisse à pousser »');
});
