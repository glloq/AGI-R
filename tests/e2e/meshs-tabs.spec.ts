// Onglets de l'atelier Meshs (docs/59 § 3) : plusieurs assets ouverts, un seul édité ; fermer un
// onglet modifié demande quoi faire dans la boîte de l'atelier (pas celle du navigateur).
import { expect, test, type Page } from '@playwright/test';
import { showMeshControl } from './helpers';

async function openMeshs(page: Page) {
  await page.goto('./?page=sandbox');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('group', { name: 'Fichier de la salle' }).getByRole('button', { name: 'Éditer' }).click();
  await page.getByRole('group', { name: 'Ateliers' }).getByRole('button', { name: 'Meshs' }).click();
  await expect(page.locator('[data-mesh-dock]')).toBeVisible();
}

const status = (page: Page) => page.locator('[data-mesh-status]');
const tabs = (page: Page) => page.locator('[data-mesh-tab]');

test('Meshs : deux assets en onglets, type affiché, fermeture d’un onglet modifié confirmée par l’atelier', async ({ page }) => {
  test.setTimeout(60_000);
  await page.setViewportSize({ width: 1366, height: 768 });
  let browserDialog = false;
  page.on('dialog', dialog => { browserDialog = true; void dialog.dismiss(); });
  await openMeshs(page);
  await expect(tabs(page)).toHaveCount(1);
  await showMeshControl(page, page.locator('[data-mesh-primitive="box"]'));
  await page.locator('[data-mesh-primitive="box"]').dblclick();
  await expect(status(page)).toHaveAttribute('data-triangles', '12');
  await expect(tabs(page).first().locator('[data-mesh-kind]')).toHaveAttribute('data-mesh-kind', 'piece');
  await showMeshControl(page, page.locator('[data-mesh-primitive="cylinder"]'));
  await page.locator('[data-mesh-primitive="cylinder"]').dblclick();
  await expect(tabs(page).first().locator('[data-mesh-kind]')).toHaveAttribute('data-mesh-kind', 'assembly');

  // A second asset: a new tab, the first one kept as it was.
  await page.locator('[data-mesh-new-tab]').click();
  await expect(tabs(page)).toHaveCount(2);
  await expect(tabs(page).nth(1)).toHaveAttribute('aria-selected', 'true');
  await expect(status(page)).toHaveAttribute('data-triangles', '0');
  await showMeshControl(page, page.locator('[data-mesh-primitive="cone"]'));
  await page.locator('[data-mesh-primitive="cone"]').dblclick();
  // The status line is redrawn after the click: read it once the cone is counted.
  await expect(status(page)).not.toHaveAttribute('data-triangles', '0');
  const cone = await status(page).getAttribute('data-triangles');
  await tabs(page).first().click();
  await expect(tabs(page).first()).toHaveAttribute('aria-selected', 'true');
  await expect(status(page)).not.toHaveAttribute('data-triangles', cone!);
  // Its history came back with it.
  await page.locator('[data-edit-undo]').click();
  await expect(status(page)).toHaveAttribute('data-triangles', '12');

  // Closing a modified tab asks; « Annuler » keeps it, « Fermer sans enregistrer » closes it.
  await tabs(page).first().locator('[data-mesh-tab-close]').click();
  const box = page.locator('[data-mesh-ask]');
  await expect(box).toBeVisible();
  await box.locator('[data-mesh-ask-choice="cancel"]').click();
  await expect(box).toHaveCount(0);
  await expect(tabs(page)).toHaveCount(2);
  await tabs(page).first().locator('[data-mesh-tab-close]').click();
  await page.locator('[data-mesh-ask] [data-mesh-ask-choice="drop"]').click();
  await expect(tabs(page)).toHaveCount(1);
  await expect(status(page)).toHaveAttribute('data-triangles', cone!);
  expect(browserDialog).toBe(false);
});
