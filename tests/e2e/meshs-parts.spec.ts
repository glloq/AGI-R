// Pièces mobiles de l'atelier Meshs (docs/49 § 7.6, lot M10) : un élément rendu mobile en
// Configuration, son pivot placé sur un côté, essayé dans la vue (sans rien enregistrer), publié
// comme modèle articulé ; placé dans la salle, le rig des modèles importés trouve la pièce.
import { expect, test } from '@playwright/test';
import { selectEntity } from './helpers';

test('Meshs : rendre une porte mobile, placer son pivot, essayer, publier, la retrouver articulée dans la salle', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1366, height: 768 });
  page.on('dialog', dialog => void dialog.accept());
  await page.goto('./?page=sandbox');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('group', { name: 'Fichier de la salle' }).getByRole('button', { name: 'Éditer' }).click();
  await page.getByRole('group', { name: 'Ateliers' }).getByRole('button', { name: 'Meshs' }).click();
  await expect(page.locator('[data-mesh-dock]')).toBeVisible();
  const message = page.locator('[data-mesh-message]');
  const host = page.locator('[data-mesh-viewport]');

  // A body and a door: two boxes, the second one active.
  await page.locator('[data-mesh-primitive="box"]').dblclick();
  await page.locator('[data-mesh-primitive="box"]').dblclick();
  // The panels are drawn again after an edit: the name is typed once they show both boxes.
  await expect(page.locator('[data-mesh-status]')).toHaveAttribute('data-triangles', '24');
  await page.locator('[data-mesh-asset-label]').fill('Armoire e2e');
  await page.locator('[data-mesh-asset-label]').press('Enter');
  await expect(page.locator('[data-mesh-title]')).toContainText('Armoire e2e');
  await page.locator('[data-mesh-mode="configure"]').click();
  await expect(page.locator('[data-mesh-inspector]')).toContainText('Pièces mobiles (0/8)');
  await page.locator('[data-mesh-part-add]').click();
  await expect(message).toContainText('devient la pièce mobile');
  const part = page.locator('[data-mesh-part]');
  await expect(part).toHaveCount(1);
  const id = (await part.getAttribute('data-mesh-part'))!;
  await expect(page.locator('[data-mesh-part-add]')).toHaveCount(0);

  // The hinge on its left side; a bigger swing.
  await page.locator('[data-mesh-pivot-preset]').selectOption('left');
  await page.locator('[data-mesh-pivot-place]').click();
  const travel = page.locator(`[data-mesh-field="part-${id}-travel"]`);
  await travel.fill('120');
  await travel.press('Enter');
  await expect(travel).toHaveValue('120');

  // « Essayer »: the view shows the pose; nothing is written; leaving Configuration rests it.
  const undo = await page.locator('[data-mesh-undo]').getAttribute('title');
  await page.locator(`[data-mesh-part-try="${id}"]`).fill('0.6');
  await expect(host).toHaveAttribute('data-mesh-posed', 'true');
  expect(await page.locator('[data-mesh-undo]').getAttribute('title')).toBe(undo);
  await page.locator('[data-mesh-mode="assemble"]').click();
  await expect(host).toHaveAttribute('data-mesh-posed', 'false');

  // Published: the door is drawn apart (2 calls) and named in the manifest.
  await page.locator('[data-mesh-mode="configure"]').click();
  await page.locator('[data-mesh-publish]').click();
  await expect(message).toContainText(`2 appel(s) de dessin`);
  await expect(message).toContainText(`1 pièce(s) mobile(s) (${id})`);

  // In the room: an articulated model; played, the rig holds the part at rest.
  await page.locator('[data-mesh-close]').click();
  await expect(page.locator('[data-mesh-dock]')).toBeHidden();
  await page.locator('[data-catalog-family="models"]').click();
  const item = page.locator('[data-catalog-item^="model:"]').filter({ hasText: 'Armoire e2e' });
  await expect(item).toHaveCount(1);
  await item.click();
  await expect(canvas).toHaveAttribute('data-imported-models', /[1-9]/);
  await expect(canvas).toHaveAttribute('data-edit-selection', /./);
  const placed = (await canvas.getAttribute('data-edit-selection'))!;

  // Animer: « Pièce articulée » offers the model's own part, already chosen.
  await page.locator('[data-animate-mode]').click();
  await expect(page.locator('[data-anim-dock]')).toBeVisible({ timeout: 20_000 });
  await selectEntity(page, placed);
  await page.locator('[data-anim-tab="timeline"]').click();
  await page.locator('[data-anim-new]').click();
  await page.locator('[data-anim-add]').selectOption('keys:model.part');
  const tracks = page.locator('[data-anim-heads] [data-anim-track]');
  await expect(tracks).toHaveCount(1);
  await tracks.first().locator('.anim-head-name').click();
  const chosen = page.locator('[data-anim-track-settings] select[data-key="track.part"]');
  await expect(chosen).toHaveValue(id);
  await expect(chosen.locator('option')).toHaveCount(1);

  // Played: the rig holds the part at rest.
  await page.locator('[data-edit-mode]').click();
  await expect(page.locator('[data-sandbox-editor]')).toBeHidden();
  await expect(canvas).toHaveAttribute('data-model-parts', new RegExp(`${id}=0\\.00`));
});

test('Meshs : crans d’une pièce commandée par un nombre — tapés, essayés, gardés', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?page=sandbox');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('group', { name: 'Fichier de la salle' }).getByRole('button', { name: 'Éditer' }).click();
  await page.getByRole('group', { name: 'Ateliers' }).getByRole('button', { name: 'Meshs' }).click();
  await expect(page.locator('[data-mesh-dock]')).toBeVisible();
  const host = page.locator('[data-mesh-viewport]');
  await page.locator('[data-mesh-primitive="box"]').dblclick();
  await page.locator('[data-mesh-mode="configure"]').click();
  await page.locator('[data-mesh-part-add]').click();
  const id = (await page.locator('[data-mesh-part]').getAttribute('data-mesh-part'))!;
  // Moved by a number: the notches appear, two by default (rest, full travel).
  await page.locator(`[data-mesh-field="part-${id}-input"]`).selectOption('value');
  const notches = page.locator(`[data-mesh-field="part-${id}-positions"]`);
  await expect(notches).toHaveValue('');
  await expect(page.locator(`[data-mesh-part-notch^="${id}:"]`)).toHaveCount(2);
  // Three notches typed with a decimal comma: kept as a table, one try button each.
  await notches.fill('0; 12,5; 100');
  await notches.press('Enter');
  await expect(page.locator('[data-mesh-part]')).toContainText('Crans : 0%, 12,5%, 100%.');
  await expect(page.locator(`[data-mesh-field="part-${id}-positions"]`)).toHaveValue('0 12.5 100');
  await expect(page.locator(`[data-mesh-part-notch^="${id}:"]`)).toHaveCount(3);
  await page.locator(`[data-mesh-part-notch="${id}:2"]`).click();
  await expect(host).toHaveAttribute('data-mesh-posed', 'true');
  // The try slider shows it (to its step of 0.01).
  await expect(page.locator(`[data-mesh-part-try="${id}"]`)).toHaveValue(/^0\.1[23]$/);
  // Unreadable: said, and nothing changes.
  await page.locator(`[data-mesh-field="part-${id}-positions"]`).fill('0 beaucoup');
  await page.locator(`[data-mesh-field="part-${id}-positions"]`).press('Enter');
  await expect(page.locator('[data-mesh-message]')).toContainText('des nombres en %');
  await expect(page.locator(`[data-mesh-field="part-${id}-positions"]`)).toHaveValue('0 12.5 100');
});
