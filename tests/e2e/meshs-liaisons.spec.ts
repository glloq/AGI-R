// Liaisons (lots AR-1 à AR-3, greg 2026-12-18, docs/105) : le bras robotisé d'atelier articulé
// s'ouvre dans Meshs, chaque pièce accrochée à celle qui la porte, avec son axe et ses angles
// min/max ; publié et posé dans la salle, Animer montre un curseur par articulation qui pose une clé.
import { expect, test } from '@playwright/test';
import { selectEntity } from './helpers';

test('bras articulé : liaisons réglées dans Meshs, curseurs d’articulations dans Animer', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 120_000);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?page=sandbox');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('group', { name: 'Fichier de la salle' }).getByRole('button', { name: 'Éditer' }).click();
  await page.getByRole('group', { name: 'Ateliers' }).getByRole('button', { name: 'Meshs' }).click();
  await expect(page.locator('[data-mesh-dock]')).toBeVisible();
  const message = page.locator('[data-mesh-message]');

  // The arm from the library: six joints, each hung on the piece that carries it.
  await page.locator('[data-mesh-filter="kit"]').click();
  const section = page.locator('[data-mesh-section="assemblies"]');
  await section.locator('summary').click();
  await section.locator('[data-mesh-rigged-arm]').click();
  await expect(message).toContainText('6 liaisons', { timeout: 20_000 });
  await expect(page.locator('[data-mesh-part]')).toHaveCount(6);
  await expect(page.locator('[data-mesh-field="part-coude-carrier"]')).toHaveValue('epaule');
  await expect(page.locator('[data-mesh-field="part-tourelle-carrier"]')).toHaveValue('');

  // A new min for the wrist: the slider at 0 reads it.
  const min = page.locator('[data-mesh-field="part-poignet-min"]');
  await min.fill('-30');
  await min.press('Enter');
  await expect(page.locator('[data-edit-undo]')).toHaveAttribute('title', /Régler la pièce mobile/);
  await page.locator('[data-mesh-part-try="poignet"]').fill('0');
  await expect(page.locator('[data-mesh-part-value="poignet"]')).toHaveText('-30 °');

  // Published, placed in the room.
  await page.locator('[data-mesh-publish]').click();
  await expect(message).toContainText('6 pièce(s) mobile(s)', { timeout: 20_000 });
  await page.locator('[data-atelier-build]').click();
  await expect(page.locator('[data-mesh-dock]')).toBeHidden();
  await page.locator('[data-catalog-family="models"]').click();
  const item = page.locator('[data-catalog-item^="model:"]').filter({ hasText: 'Bras robotisé articulé' });
  await expect(item).toHaveCount(1);
  await item.click();
  await expect(canvas).toHaveAttribute('data-imported-models', /[1-9]/);
  await expect(canvas).toHaveAttribute('data-edit-selection', /./);
  const placed = (await canvas.getAttribute('data-edit-selection'))!;

  // Animer: one slider per joint, in the author's units; released, a key of that joint.
  await page.locator('[data-animate-mode]').click();
  await expect(page.locator('[data-anim-dock]')).toBeVisible({ timeout: 20_000 });
  await selectEntity(page, placed);
  await page.locator('[data-anim-tab="timeline"]').click();
  await page.locator('[data-anim-new]').click();
  const joints = page.locator(`[data-anim-joints="${placed}"]`);
  await expect(joints.locator('[data-anim-joint]')).toHaveCount(6);
  const epaule = joints.locator('[data-anim-joint="epaule"]');
  // Dragged (input only): the view shows the pose, nothing is written yet.
  await epaule.evaluate(input => { (input as HTMLInputElement).value = '0.6'; input.dispatchEvent(new Event('input', { bubbles: true })); });
  await expect(canvas).toHaveAttribute('data-model-parts', /epaule=0\.60/);
  await expect(page.locator('[data-anim-heads] [data-anim-track]')).toHaveCount(0);
  await epaule.fill('1');
  await expect(joints.locator('[data-anim-joint-line="epaule"] output')).toHaveText('50 °');
  const tracks = page.locator('[data-anim-heads] [data-anim-track]');
  await expect(tracks).toHaveCount(1);
  // « Toute la pose »: a track for each joint.
  await joints.locator('[data-anim-joints-key]').click();
  await expect(tracks).toHaveCount(6);
});
