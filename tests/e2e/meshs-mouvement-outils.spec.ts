// Outils du mode Mouvement (lot AR-6, docs/105 § 9) : un assemblage animé fait depuis zéro, sans
// l'inspecteur — rendre mobile, choisir l'axe, accrocher une pièce à une autre (une liaison
// entoure le mesh porteur), poser le pivot d'un clic sur l'asset.
import { expect, test } from '@playwright/test';
import { showMeshControl } from './helpers';

test('Meshs : Mouvement depuis zéro — Tourne, axe, Accrochée à, pivot d’un clic', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1366, height: 768 });
  page.on('dialog', dialog => void dialog.accept());
  await page.goto('./?page=studio&scene=noir');
  await page.getByRole('group', { name: 'Fichier de la salle' }).getByRole('button', { name: 'Éditer' }).click();
  await page.getByRole('group', { name: 'Ateliers' }).getByRole('button', { name: 'Meshs' }).click();
  await expect(page.locator('[data-mesh-dock]')).toBeVisible();
  const message = page.locator('[data-mesh-message]');
  const host = page.locator('[data-mesh-viewport]');
  const tool = (name: string) => page.locator(`[data-mesh-tools] [data-mesh-action="${name}"]`);

  // Two boxes: the arm (first), the forearm (second, active).
  for (let k = 0; k < 2; k++) {
    await showMeshControl(page, page.locator('[data-mesh-primitive="box"]'));
    await page.locator('[data-mesh-primitive="box"]').dblclick();
  }
  await expect(page.locator('[data-mesh-status]')).toHaveAttribute('data-triangles', '24');
  const nodes = page.locator('[data-mesh-tree] [data-mesh-node]');
  await expect(nodes).toHaveCount(2);
  const arm = (await nodes.nth(0).getAttribute('data-mesh-node'))!;
  const fore = (await nodes.nth(1).getAttribute('data-mesh-node'))!;

  // Mouvement: nothing chosen, the pane says what to do.
  await page.locator('[data-mesh-mode="configure"]').click();
  await showMeshControl(page, page.locator('[data-mesh-tree] [data-mesh-node]').first());
  await page.locator(`[data-mesh-tree] [data-mesh-node="${arm}"] .mesh-tree-name`).click();
  await showMeshControl(page, tool('part-make-turn'));
  await tool('part-make-turn').click();
  await expect(message).toContainText('devient la pièce mobile');
  await expect(page.locator('[data-mesh-part]')).toHaveCount(1);
  // Its axis, from the pane: Z.
  await showMeshControl(page, tool('part-axis-z'));
  await tool('part-axis-z').click();
  await expect(tool('part-axis-z')).toHaveAttribute('aria-pressed', 'true');

  // The forearm hangs on the arm: a joint goes around the arm mesh and carries both.
  await showMeshControl(page, page.locator('[data-mesh-tree] [data-mesh-node]').first());
  await page.locator(`[data-mesh-tree] [data-mesh-node="${fore}"] .mesh-tree-name`).click();
  await showMeshControl(page, page.locator('[data-mesh-tool="attach-to"]'));
  await page.locator('[data-mesh-tool="attach-to"]').selectOption(arm);
  await expect(message).toContainText('suit maintenant');
  await expect(page.locator('[data-mesh-tree] [data-mesh-node]').filter({ hasText: 'Liaison ·' })).toHaveCount(1);
  await expect(page.locator('[data-edit-undo]')).toHaveAttribute('title', /Accrocher/);

  // A click on the forearm in the view chooses the joint it moves with; the pivot is then put
  // with a click on the asset (« D’un clic »).
  const box = (await host.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await showMeshControl(page, tool('pivot-click'));
  await expect(page.locator('[data-mesh-tools]')).toContainText('Pièce «');
  await tool('pivot-click').click();
  await expect(host).toHaveAttribute('data-mesh-tool', 'pivot');
  await expect(tool('pivot-click')).toHaveAttribute('aria-pressed', 'true');
  // Beside the pivot's arrows (they stand at the centre), on the cube's left side.
  await page.mouse.click(box.x + box.width / 2 - 40, box.y + box.height / 2 + 40);
  await expect(message).toContainText('Pivot placé');
  await expect(page.locator('[data-edit-undo]')).toHaveAttribute('title', /Placer le pivot/);
  // Back to choosing.
  await tool('pivot-click').click();
  await expect(host).toHaveAttribute('data-mesh-tool', 'select');
});
