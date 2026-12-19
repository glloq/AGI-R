// Booléens de l'atelier Meshs (docs/53 § 7.3 septies) : deux éléments choisis en Assemblage,
// l'actif creusé, augmenté ou réduit par l'autre ; une étape d'historique ; « Garder l'outil ».
import { expect, test, type Locator, type Page } from '@playwright/test';
import { showMeshControl } from './helpers';

async function press(page: Page, control: Locator) {
  await showMeshControl(page, control);
  await control.click();
}

test('Meshs : Différence, Intersection en gardant l’outil, refus d’un seul élément', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1366, height: 768 });
  // The lighter example map: the default Complexe can take most of the 90 s of this test to draw
  // on a slow runner (CI on 2026-12-19), and the booleans do not depend on the room.
  await page.goto('./?page=sandbox&scene=noir');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/, { timeout: 30_000 });
  await page.getByRole('group', { name: 'Fichier de la salle' }).getByRole('button', { name: 'Éditer' }).click();
  await page.getByRole('group', { name: 'Ateliers' }).getByRole('button', { name: 'Meshs' }).click();
  await expect(page.locator('[data-mesh-dock]')).toBeVisible();
  const message = page.locator('[data-mesh-message]');
  const status = page.locator('[data-mesh-status]');
  const nodes = page.locator('[data-mesh-tree] [data-mesh-node]');
  const difference = page.locator('[data-mesh-action="boolean-difference"]');

  // A box, then a cylinder pushed half out of it (tangent sides would leave a non-volume).
  await showMeshControl(page, page.locator('[data-mesh-primitive="box"]'));
  await page.locator('[data-mesh-primitive="box"]').dblclick();
  await expect(status).toHaveAttribute('data-triangles', '12');
  await showMeshControl(page, page.locator('[data-mesh-primitive="cylinder"]'));
  await page.locator('[data-mesh-primitive="cylinder"]').dblclick();
  await expect(nodes).toHaveCount(2);
  const both = Number(await status.getAttribute('data-triangles'));
  // One element chosen: no boolean offered.
  await expect(difference).toHaveCount(0);
  const x = page.locator('[data-mesh-field="position-0"]');
  await x.fill('0.25');
  await x.press('Enter');
  await expect(x).toHaveValue('0.25');

  // The box chosen last with Maj: it is the one kept (active), the cylinder is the tool.
  await showMeshControl(page, nodes.first().locator('.mesh-tree-name'));
  await nodes.first().locator('.mesh-tree-name').click({ modifiers: ['Shift'] });
  await press(page, difference);
  await expect(message).toContainText('Différence');
  await expect(message).toContainText('retiré');
  await expect(nodes).toHaveCount(1);
  const carved = Number(await status.getAttribute('data-triangles'));
  expect(carved).toBeGreaterThan(12);
  expect(carved).not.toBe(both);

  // One step: undone, both are back.
  await page.locator('[data-edit-undo]').click();
  await expect(nodes).toHaveCount(2);
  await expect(status).toHaveAttribute('data-triangles', String(both));

  // « Garder l'outil »: the intersection leaves the cylinder in place.
  await showMeshControl(page, nodes.last().locator('.mesh-tree-name'));
  await nodes.last().locator('.mesh-tree-name').click();
  await showMeshControl(page, nodes.first().locator('.mesh-tree-name'));
  await nodes.first().locator('.mesh-tree-name').click({ modifiers: ['Shift'] });
  const keep = page.locator('[data-mesh-boolean-keep]');
  await press(page, keep);
  await expect(keep).toHaveAttribute('aria-pressed', 'true');
  await press(page, page.locator('[data-mesh-action="boolean-intersection"]'));
  await expect(message).toContainText('Intersection');
  await expect(message).toContainText('gardé');
  await expect(nodes).toHaveCount(2);
});
