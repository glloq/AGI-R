// Boîtes de collision de l'atelier Meshs (docs/53 § 7.7, lot M10) : une boîte autour de
// l'élément choisi en Configuration, dessinée en transparence et jamais comptée ; la case de
// l'élément la rend visible ou boîte ; publiée, le manifeste porte la boîte.
import { expect, test } from '@playwright/test';
import { showMeshControl } from './helpers';

test('Meshs : boîte de collision autour d’un élément, case de l’élément, publication', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?page=sandbox');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('group', { name: 'Fichier de la salle' }).getByRole('button', { name: 'Éditer' }).click();
  await page.getByRole('group', { name: 'Ateliers' }).getByRole('button', { name: 'Meshs' }).click();
  await expect(page.locator('[data-mesh-dock]')).toBeVisible();
  const message = page.locator('[data-mesh-message]');
  const status = page.locator('[data-mesh-status]');
  const inspector = page.locator('[data-mesh-inspector]');

  await showMeshControl(page, page.locator('[data-mesh-primitive="box"]'));
  await page.locator('[data-mesh-primitive="box"]').dblclick();
  await expect(status).toHaveAttribute('data-triangles', '12');
  await page.locator('[data-mesh-mode="configure"]').click();
  await expect(inspector).toContainText('Collisions (0/12)');
  await expect(page.locator('[data-mesh-colliders-status]')).toHaveAttribute('data-mesh-colliders-status', 'none');

  // A box around the chosen cube: chosen, see-through, not counted.
  await page.locator('[data-mesh-collider-add]').click();
  await expect(message).toContainText('Boîte de collision ajoutée');
  await expect(inspector).toContainText('Collisions (1/12)');
  await expect(page.locator('[data-mesh-colliders-status]')).toHaveAttribute('data-mesh-colliders-status', 'used');
  await expect(status).toHaveAttribute('data-triangles', '12');
  await expect(page.locator('.mesh-tree-meta', { hasText: /^collision$/ })).toHaveCount(1);

  // The element's box: unchecked, the box is drawn (and counted); checked again, it is a box.
  await page.locator('[data-mesh-mode="assemble"]').click();
  const flag = page.locator('[data-mesh-collider]');
  await expect(flag).toBeChecked();
  await flag.uncheck();
  await expect(status).toHaveAttribute('data-triangles', '24');
  await expect(page.locator('.mesh-tree-meta', { hasText: /^collision$/ })).toHaveCount(0);
  await page.locator('[data-edit-undo]').click();
  await expect(status).toHaveAttribute('data-triangles', '12');
  await expect(page.locator('[data-mesh-collider]')).toBeChecked();

  // A solid decor: the role « Interrupteur » keeps the boxes in the asset but says they are unused.
  await page.locator('[data-mesh-mode="configure"]').click();
  await inspector.getByRole('combobox', { name: 'Rôle de l’objet en jeu' }).selectOption('switch');
  await expect(page.locator('[data-mesh-colliders-status]')).toHaveAttribute('data-mesh-colliders-status', 'unused');
  await inspector.getByRole('combobox', { name: 'Rôle de l’objet en jeu' }).selectOption('decor');

  // Published: one collision box in the manifest.
  await page.locator('[data-mesh-publish]').click();
  await expect(message).toContainText('1 boîte(s) de collision');
  await expect(message).toContainText('12 triangles');
});
