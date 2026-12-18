// Pièces mobiles de l'atelier Meshs (docs/53 § 7.6, lot M10) : un élément rendu mobile en
// Configuration, son pivot placé sur un côté, essayé dans la vue (sans rien enregistrer), publié
// comme modèle articulé ; placé dans la salle, le rig des modèles importés trouve la pièce.
import { expect, test } from '@playwright/test';
import { selectEntity, showMeshControl } from './helpers';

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
  await showMeshControl(page, page.locator('[data-mesh-primitive="box"]'));
  await page.locator('[data-mesh-primitive="box"]').dblclick();
  await showMeshControl(page, page.locator('[data-mesh-primitive="box"]'));
  await page.locator('[data-mesh-primitive="box"]').dblclick();
  // The panels are drawn again after an edit: the name is typed once they show both boxes.
  await expect(page.locator('[data-mesh-status]')).toHaveAttribute('data-triangles', '24');
  await showMeshControl(page, page.locator('[data-mesh-asset-label]'));
  await page.locator('[data-mesh-asset-label]').fill('Armoire e2e');
  await showMeshControl(page, page.locator('[data-mesh-asset-label]'));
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
  // The field shows what was typed at once: wait for the step itself before reading the history.
  await expect(page.locator('[data-edit-undo]')).toHaveAttribute('title', /Régler la pièce mobile/);

  // « Essayer »: the view shows the pose; nothing is written; leaving Configuration rests it.
  const undo = await page.locator('[data-edit-undo]').getAttribute('title');
  await page.locator(`[data-mesh-part-try="${id}"]`).fill('0.6');
  await expect(host).toHaveAttribute('data-mesh-posed', 'true');
  expect(await page.locator('[data-edit-undo]').getAttribute('title')).toBe(undo);
  await page.locator('[data-mesh-mode="assemble"]').click();
  await expect(host).toHaveAttribute('data-mesh-posed', 'false');

  // Published: the door is drawn apart (2 calls) and named in the manifest.
  await page.locator('[data-mesh-mode="configure"]').click();
  await page.locator('[data-mesh-publish]').click();
  await expect(message).toContainText(`2 appel(s) de dessin`);
  await expect(message).toContainText(`1 pièce(s) mobile(s) (${id})`);

  // In the room: an articulated model; played, the rig holds the part at rest.
  await page.locator('[data-atelier-build]').click();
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
  await showMeshControl(page, page.locator('[data-mesh-primitive="box"]'));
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

test('Meshs : « Ouvrir » et « Fermer » jouent la pièce dans sa durée, comme l’entrée de la salle', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?page=sandbox');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('group', { name: 'Fichier de la salle' }).getByRole('button', { name: 'Éditer' }).click();
  await page.getByRole('group', { name: 'Ateliers' }).getByRole('button', { name: 'Meshs' }).click();
  await expect(page.locator('[data-mesh-dock]')).toBeVisible();
  const host = page.locator('[data-mesh-viewport]');
  const inspector = page.locator('[data-mesh-inspector]');
  await showMeshControl(page, page.locator('[data-mesh-primitive="box"]'));
  await page.locator('[data-mesh-primitive="box"]').dblclick();
  await page.locator('[data-mesh-mode="configure"]').click();
  await page.locator('[data-mesh-part-add]').click();
  const id = (await page.locator('[data-mesh-part]').getAttribute('data-mesh-part'))!;
  // A slow swing: 1.5 s.
  const seconds = page.locator(`[data-mesh-field="part-${id}-seconds"]`);
  await seconds.fill('1.5');
  await seconds.press('Enter');
  // The setting written (the undo button names it) before the history is read.
  await expect(page.locator('[data-edit-undo]')).toHaveAttribute('title', /Régler la pièce mobile/);
  const undo = await page.locator('[data-edit-undo]').getAttribute('title');
  const run = page.locator(`[data-mesh-part-run="${id}"]`);
  await expect(run).toHaveText('Ouvrir');
  await expect(host).not.toHaveAttribute('data-mesh-pending', /.*/);
  const framesBefore = Number(await host.getAttribute('data-mesh-frames'));
  await run.click();
  // Under way, then fully open after its duration; the button then closes it.
  await expect(inspector).toHaveAttribute('data-mesh-part-moving', id);
  await expect(page.locator(`[data-mesh-part-run="${id}"]`)).toHaveText('Fermer');
  await expect(host).toHaveAttribute('data-mesh-posed', 'true');
  const middle = Number(await page.locator(`[data-mesh-part-try="${id}"]`).inputValue());
  expect(middle).toBeLessThan(1);
  await expect(inspector).not.toHaveAttribute('data-mesh-part-moving', /.*/, { timeout: 5_000 });
  await expect(page.locator(`[data-mesh-part-try="${id}"]`)).toHaveValue('1');
  // The view's rate: one image per pose (20 a second), never more than 30 a second over the swing.
  await expect(host).not.toHaveAttribute('data-mesh-pending', /.*/);
  const drawn = Number(await host.getAttribute('data-mesh-frames')) - framesBefore;
  console.log(`images pendant l’ouverture de 1,5 s : ${drawn}`);
  expect(drawn).toBeGreaterThan(5);
  expect(drawn).toBeLessThanOrEqual(Math.ceil(1.5 * 30) + 3);
  // Nothing written: the history is as before.
  expect(await page.locator('[data-edit-undo]').getAttribute('title')).toBe(undo);
  await page.locator(`[data-mesh-part-run="${id}"]`).click();
  await expect(inspector).not.toHaveAttribute('data-mesh-part-moving', /.*/, { timeout: 5_000 });
  await expect(host).toHaveAttribute('data-mesh-posed', 'false');
  await expect(page.locator(`[data-mesh-part-run="${id}"]`)).toHaveText('Ouvrir');
});

test('Meshs : un clip enchaîne deux pièces — clés, parts, jouer, publier ; la salle le joue', async ({ page }) => {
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
  const inspector = page.locator('[data-mesh-inspector]');

  // Two pieces, each made a moving part.
  await showMeshControl(page, page.locator('[data-mesh-primitive="box"]'));
  await page.locator('[data-mesh-primitive="box"]').dblclick();
  await page.locator('[data-mesh-mode="configure"]').click();
  await page.locator('[data-mesh-part-add]').click();
  await page.locator('[data-mesh-mode="assemble"]').click();
  await showMeshControl(page, page.locator('[data-mesh-primitive="cylinder"]'));
  await page.locator('[data-mesh-primitive="cylinder"]').dblclick();
  await expect(page.locator('[data-mesh-status]')).toHaveAttribute('data-triangles', /^[1-9]/);
  await showMeshControl(page, page.locator('[data-mesh-asset-label]'));
  await page.locator('[data-mesh-asset-label]').fill('Clip e2e');
  await showMeshControl(page, page.locator('[data-mesh-asset-label]'));
  await page.locator('[data-mesh-asset-label]').press('Enter');
  await page.locator('[data-mesh-mode="configure"]').click();
  await page.locator('[data-mesh-part-add]').click();
  await expect(page.locator('[data-mesh-part]')).toHaveCount(2);
  const [a, b] = await page.locator('[data-mesh-part]').evaluateAll(items => items.map(item => (item as HTMLElement).dataset.meshPart!));

  // A clip with both: from rest (0 s) to full travel (1 s).
  await expect(inspector).toContainText('Clips (0/8)');
  await page.locator('[data-mesh-clip-add]').click();
  await expect(message).toContainText('Clip « clip »');
  const clip = page.locator('[data-mesh-clip="clip"]');
  await expect(clip.locator('[data-mesh-clip-key]')).toHaveCount(2);
  await expect(page.locator('[data-mesh-clip-add]')).toBeDisabled();
  // A third key, 1 s after the last; then the second part back at rest there.
  await page.locator('[data-mesh-clip-key-add="clip"]').click();
  await expect(clip.locator('[data-mesh-clip-key]')).toHaveCount(3);
  await expect(clip.locator('h5')).toContainText('2 s');
  await page.locator(`[data-mesh-clip-share="clip:2:${b}"]`).fill('0');
  await expect(host).toHaveAttribute('data-mesh-posed', 'true');
  // Its time typed: kept after the key before it.
  const at = page.locator('[data-mesh-field="clip-clip-key-2-at"]');
  await at.fill('2.5');
  await at.press('Enter');
  await expect(clip.locator('h5')).toContainText('2,5 s');
  // Arrival: smooth for a new key; the last one made sharp; none on the first key (the start).
  await expect(page.locator('[data-mesh-field="clip-clip-key-0-ease"]')).toHaveCount(0);
  await expect(page.locator('[data-mesh-field="clip-clip-key-1-ease"]')).toHaveValue('smooth');
  await page.locator('[data-mesh-field="clip-clip-key-2-ease"]').selectOption('snap');
  await expect(page.locator('[data-mesh-field="clip-clip-key-2-ease"]')).toHaveValue('snap');
  await expect(page.locator('[data-edit-undo]')).toHaveAttribute('title', /Régler une clé du clip/);

  // « Essayer » and « Jouer »: view only, nothing written.
  const undo = await page.locator('[data-edit-undo]').getAttribute('title');
  await page.locator('[data-mesh-clip-time="clip"]').fill('0');
  await expect(host).toHaveAttribute('data-mesh-posed', 'false');
  await page.locator('[data-mesh-clip-play="clip"]').click();
  await expect(inspector).toHaveAttribute('data-mesh-clip-playing', 'clip');
  await expect(host).toHaveAttribute('data-mesh-posed', 'true');
  await expect(inspector).not.toHaveAttribute('data-mesh-clip-playing', /.*/, { timeout: 6_000 });
  await expect(page.locator('[data-mesh-clip-time="clip"]')).toHaveValue('2.5');
  expect(await page.locator('[data-edit-undo]').getAttribute('title')).toBe(undo);

  // Played by a number: three notches.
  await page.locator('[data-mesh-field="clip-clip-input"]').selectOption('value');
  const notches = page.locator('[data-mesh-field="clip-clip-notches"]');
  await notches.fill('0 40 100');
  await notches.press('Enter');
  await expect(page.locator('[data-mesh-field="clip-clip-notches"]')).toHaveValue('0 40 100');

  // Published: the clip, not its parts, drives the pieces.
  await page.locator('[data-mesh-publish]').click();
  await expect(message).toContainText('1 clip(s) (clip)');
  await expect(message).not.toContainText('pièce(s) mobile(s)');

  // In the room: the rig holds the clip at its start.
  await page.locator('[data-atelier-build]').click();
  await expect(page.locator('[data-mesh-dock]')).toBeHidden();
  await page.locator('[data-catalog-family="models"]').click();
  const item = page.locator('[data-catalog-item^="model:"]').filter({ hasText: 'Clip e2e' });
  await expect(item).toHaveCount(1);
  await item.click();
  await expect(canvas).toHaveAttribute('data-imported-models', /[1-9]/);
  await page.locator('[data-edit-mode]').click();
  await expect(page.locator('[data-sandbox-editor]')).toBeHidden();
  await expect(canvas).toHaveAttribute('data-model-parts', /clip=0\.00/);
  expect([a, b].every(Boolean)).toBe(true);
});

test('Meshs : frise d’un clip — glisser une clé, voir un instant, double-clic pour une clé', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?page=sandbox&atelier=meshs');
  await expect(page.locator('[data-mesh-dock]')).toBeVisible({ timeout: 20_000 });
  const host = page.locator('[data-mesh-viewport]');
  await showMeshControl(page, page.locator('[data-mesh-primitive="box"]'));
  await page.locator('[data-mesh-primitive="box"]').dblclick();
  await page.locator('[data-mesh-mode="configure"]').click();
  await page.locator('[data-mesh-part-add]').click();
  await page.locator('[data-mesh-clip-add]').click();
  const clip = page.locator('[data-mesh-clip="clip"]');
  const strip = clip.locator('[data-mesh-clip-strip]');
  // Two keys (0 s, 1 s) on a strip of 1.25 s; the first stays at the start.
  await expect(strip).toHaveAttribute('data-mesh-clip-strip', '1.25');
  await expect(strip.locator('[data-mesh-clip-mark]')).toHaveCount(2);
  await expect(strip.locator('[data-mesh-clip-mark="clip:0"]')).toHaveAttribute('data-fixed', '');
  await expect(clip.locator('[data-mesh-clip-head]')).toBeHidden();
  // The strip may be under the fold of the inspector: brought into view before measuring it.
  await strip.scrollIntoViewIfNeeded();
  const box = (await strip.boundingBox())!;
  // The second key dragged by 0.2 s: written on release, one undo step.
  const mark = (await strip.locator('[data-mesh-clip-mark="clip:1"]').boundingBox())!;
  await page.mouse.move(mark.x + mark.width / 2, mark.y + mark.height / 2);
  await page.mouse.down();
  await page.mouse.move(mark.x + mark.width / 2 + box.width * (0.2 / 1.25), mark.y + mark.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect(page.locator('[data-mesh-field="clip-clip-key-1-at"]')).toHaveValue('1.2');
  await expect(clip.locator('h5')).toContainText('1,2 s');
  await expect(page.locator('[data-edit-undo]')).toHaveAttribute('title', /Régler une clé du clip/);
  // The first key does not move.
  const first = (await strip.locator('[data-mesh-clip-mark="clip:0"]').boundingBox())!;
  await page.mouse.move(first.x + first.width / 2, first.y + first.height / 2);
  await page.mouse.down();
  await page.mouse.move(first.x + first.width / 2 + 40, first.y + first.height / 2, { steps: 3 });
  await page.mouse.up();
  await expect(page.locator('[data-mesh-field="clip-clip-key-0-at"]')).toHaveValue('0');
  // A click on the strip shows that time (play head, « Essayer »), nothing written: span now 1.5 s.
  const undo = await page.locator('[data-edit-undo]').getAttribute('title');
  await expect(strip).toHaveAttribute('data-mesh-clip-strip', '1.5');
  const wide = (await strip.boundingBox())!;
  await page.mouse.click(wide.x + wide.width * 0.4, wide.y + 3);
  await expect(page.locator('[data-mesh-clip-time="clip"]')).toHaveValue('0.6');
  await expect(clip.locator('[data-mesh-clip-head]')).toBeVisible();
  await expect(host).toHaveAttribute('data-mesh-posed', 'true');
  expect(await page.locator('[data-edit-undo]').getAttribute('title')).toBe(undo);
  // A double click past the end: a third key there, the clip longer.
  await page.mouse.dblclick(wide.x + wide.width * 0.9, wide.y + 3);
  await expect(strip.locator('[data-mesh-clip-mark]')).toHaveCount(3);
  await expect(clip.locator('h5')).toContainText('1,35 s');
  await expect(page.locator('[data-edit-undo]')).toHaveAttribute('title', /Ajouter une clé/);
  await page.locator('[data-edit-undo]').click();
  await page.locator('[data-edit-undo]').click();
  await expect(clip.locator('h5')).toContainText('1 s');
});

test('Meshs : poser une pièce à la main dans la vue — essayée hors clip, écrite dans la clé montrée d’un clip', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?page=sandbox&atelier=meshs');
  await expect(page.locator('[data-mesh-dock]')).toBeVisible({ timeout: 20_000 });
  const host = page.locator('[data-mesh-viewport]');
  const view = page.locator('[data-mesh-view]');
  const undoButton = page.locator('[data-edit-undo]');
  await showMeshControl(page, page.locator('[data-mesh-primitive="box"]'));
  await page.locator('[data-mesh-primitive="box"]').dblclick();
  await page.locator('[data-mesh-mode="configure"]').click();
  await page.locator('[data-mesh-part-add]').click();
  const part = (await page.locator('[data-mesh-part]').first().getAttribute('data-mesh-part'))!;
  await expect(host).toHaveAttribute('data-mesh-tool', 'select');
  const rect = (await view.boundingBox())!;
  const x = rect.x + rect.width / 2;
  const y = rect.y + rect.height / 2 + 20;
  const drag = async (dx: number) => {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx / 2, y, { steps: 3 });
    await expect(host).toHaveAttribute('data-mesh-posing', part);
    await page.mouse.move(x + dx, y, { steps: 3 });
    await page.mouse.up();
    await expect(host).not.toHaveAttribute('data-mesh-posing', /.*/);
  };
  // No clip: the part is tried (a quarter turn, 90 px for the whole travel), nothing written.
  const before = await undoButton.getAttribute('title');
  await drag(45);
  await expect(host).toHaveAttribute('data-mesh-posed', 'true');
  await expect(page.locator(`[data-mesh-part-try="${part}"]`)).toHaveValue('0.5');
  expect(await undoButton.getAttribute('title')).toBe(before);
  // In a clip, at the key shown (1 s, full travel): posed back to half, written in that key.
  await page.locator('[data-mesh-clip-add]').click();
  await page.locator('[data-mesh-clip-key-show="clip:1"]').click();
  await expect(page.locator(`[data-mesh-clip-share="clip:1:${part}"]`)).toHaveValue('1');
  await drag(-45);
  await expect(page.locator(`[data-mesh-clip-share="clip:1:${part}"]`)).toHaveValue('0.5');
  await expect(undoButton).toHaveAttribute('title', /Poser une pièce/);
  // Between the keys (0.25 s, on the strip): a third key there.
  const strip = page.locator('[data-mesh-clip-strip]');
  const box = (await strip.boundingBox())!;
  await page.mouse.click(box.x + box.width * (0.25 / 1.25), box.y + 3);
  await expect(page.locator('[data-mesh-clip-time="clip"]')).toHaveValue('0.25');
  await drag(30);
  await expect(page.locator('[data-mesh-clip-key]')).toHaveCount(3);
  await expect(page.locator('[data-mesh-field="clip-clip-key-1-at"]')).toHaveValue('0.25');
  await undoButton.click();
  await expect(page.locator('[data-mesh-clip-key]')).toHaveCount(2);
  // A click without a drag still chooses.
  await page.mouse.click(x, y);
  await expect(page.locator('[data-mesh-message]')).not.toContainText('montrez d’abord');
});

test('Meshs : frise d’un clip au clavier — flèches pour l’instant, Entrée pour une clé, flèches et Suppr sur une clé, Tab passe', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?page=sandbox&atelier=meshs');
  await expect(page.locator('[data-mesh-dock]')).toBeVisible({ timeout: 20_000 });
  await showMeshControl(page, page.locator('[data-mesh-primitive="box"]'));
  await page.locator('[data-mesh-primitive="box"]').dblclick();
  await page.locator('[data-mesh-mode="configure"]').click();
  await page.locator('[data-mesh-part-add]').click();
  await page.locator('[data-mesh-clip-add]').click();
  const clip = page.locator('[data-mesh-clip="clip"]');
  const strip = clip.locator('[data-mesh-clip-strip]');
  const time = page.locator('[data-mesh-clip-time="clip"]');
  const undo = page.locator('[data-edit-undo]');
  // The strip: a slider of the instant shown (0.05 s, Maj 0.25 s; Fin, Début), nothing written.
  const before = await undo.getAttribute('title');
  await strip.focus();
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight');
  await expect(time).toHaveValue('0.2');
  await page.keyboard.press('Shift+ArrowRight');
  await expect(time).toHaveValue('0.45');
  await page.keyboard.press('End');
  await expect(time).toHaveValue('1');
  await page.keyboard.press('Home');
  await expect(time).toHaveValue('0');
  expect(await undo.getAttribute('title')).toBe(before);
  // Entrée at 0.5 s: a key there (one step).
  await page.keyboard.press('Shift+ArrowRight');
  await page.keyboard.press('Shift+ArrowRight');
  await page.keyboard.press('Enter');
  await expect(strip.locator('[data-mesh-clip-mark]')).toHaveCount(3);
  await expect(page.locator('[data-mesh-field="clip-clip-key-1-at"]')).toHaveValue('0.5');
  await expect(undo).toHaveAttribute('title', /Ajouter une clé/);
  // The last key: arrows move it (the focus stays on it after each redraw), Ctrl by 0.01 s.
  const last = () => strip.locator('[data-mesh-clip-mark="clip:2"]');
  await last().focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('[data-mesh-field="clip-clip-key-2-at"]')).toHaveValue('1.05');
  await expect(last()).toBeFocused();
  await page.keyboard.press('Control+ArrowLeft');
  await expect(page.locator('[data-mesh-field="clip-clip-key-2-at"]')).toHaveValue('1.04');
  await expect(last()).toHaveAttribute('aria-valuetext', '1,04 s');
  await expect(undo).toHaveAttribute('title', /Régler une clé du clip/);
  // Entrée shows it; Suppr removes it and the focus goes to the key before.
  await page.keyboard.press('Enter');
  await expect(time).toHaveValue('1.04');
  await page.keyboard.press('Delete');
  await expect(strip.locator('[data-mesh-clip-mark]')).toHaveCount(2);
  await expect(strip.locator('[data-mesh-clip-mark="clip:1"]')).toBeFocused();
  // The asset itself is untouched by those keys (Suppr did not delete faces or the element).
  await expect(page.locator('[data-mesh-status]')).toHaveAttribute('data-triangles', '12');
  // The first key stays at 0 s.
  await strip.locator('[data-mesh-clip-mark="clip:0"]').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('[data-mesh-message]')).toContainText('La première clé reste à 0 s');
  await expect(page.locator('[data-mesh-field="clip-clip-key-0-at"]')).toHaveValue('0');
  // Tab moves the focus on to the next key (it used to switch Point / Face), Ctrl + Z still undoes.
  await page.keyboard.press('Tab');
  await expect(strip.locator('[data-mesh-clip-mark="clip:1"]')).toBeFocused();
  await page.keyboard.press('Control+z');
  await expect(strip.locator('[data-mesh-clip-mark]')).toHaveCount(3);
});

test('Meshs : courbes d’un clip — glisser la part d’une pièce, Échap, flèches, annuler', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?page=sandbox&atelier=meshs');
  await expect(page.locator('[data-mesh-dock]')).toBeVisible({ timeout: 20_000 });
  const host = page.locator('[data-mesh-viewport]');
  const message = page.locator('[data-mesh-message]');
  await showMeshControl(page, page.locator('[data-mesh-primitive="box"]'));
  await page.locator('[data-mesh-primitive="box"]').dblclick();
  await page.locator('[data-mesh-mode="configure"]').click();
  await page.locator('[data-mesh-part-add]').click();
  await page.locator('[data-mesh-clip-add]').click();
  const clip = page.locator('[data-mesh-clip="clip"]');
  const graph = clip.locator('[data-mesh-clip-curves="clip"]');
  await expect(graph).toBeVisible();
  const part = (await clip.locator('[data-mesh-clip-share]').first().getAttribute('data-mesh-clip-share'))!.split(':')[2]!;
  // One curve per part, one point per key and part: 0 % then 100 %.
  await expect(graph.locator('.curve-graph-line')).toHaveCount(1);
  const dots = clip.locator('[data-mesh-clip-dot]');
  await expect(dots).toHaveCount(2);
  const dot = clip.locator(`[data-mesh-clip-dot="clip:1:${part}"]`);
  await expect(dot).toHaveAttribute('aria-valuetext', '100 %');
  // Dragged down by about 40 % of the graph: posed in the view as it goes, written on release.
  await dot.scrollIntoViewIfNeeded();
  const plot = (await clip.locator('.curve-graph').boundingBox())!;
  const at = (await dot.boundingBox())!;
  await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2);
  await page.mouse.down();
  await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2 + plot.height * 0.9 * 0.4, { steps: 6 });
  await expect(host).toHaveAttribute('data-mesh-posed', 'true');
  await page.mouse.up();
  await expect(page.locator(`[data-mesh-clip-share="clip:1:${part}"]`)).toHaveValue('0.6');
  await expect(message).toContainText('à 60 % de sa course');
  await expect(page.locator('[data-edit-undo]')).toHaveAttribute('title', /Régler une clé du clip/);
  await expect(clip.locator(`[data-mesh-clip-dot="clip:1:${part}"]`)).toHaveAttribute('aria-valuetext', '60 %');
  await expect(clip.locator(`[data-mesh-clip-dot="clip:1:${part}"]`)).toBeFocused();
  // Échap during a drag: nothing written.
  const again = (await clip.locator(`[data-mesh-clip-dot="clip:1:${part}"]`).boundingBox())!;
  await page.mouse.move(again.x + again.width / 2, again.y + again.height / 2);
  await page.mouse.down();
  await page.mouse.move(again.x + again.width / 2, again.y + again.height / 2 - 30, { steps: 4 });
  await page.keyboard.press('Escape');
  await page.mouse.up();
  await expect(message).toContainText('rien changé');
  await expect(page.locator(`[data-mesh-clip-share="clip:1:${part}"]`)).toHaveValue('0.6');
  // ↑ by 5 %, the focus kept; ← to the first key, ↓ refused at 0 %.
  await page.keyboard.press('ArrowUp');
  await expect(page.locator(`[data-mesh-clip-share="clip:1:${part}"]`)).toHaveValue('0.65');
  await expect(clip.locator(`[data-mesh-clip-dot="clip:1:${part}"]`)).toBeFocused();
  await page.keyboard.press('ArrowLeft');
  await expect(clip.locator(`[data-mesh-clip-dot="clip:0:${part}"]`)).toBeFocused();
  await expect(page.locator('[data-mesh-clip-time="clip"]')).toHaveValue('0');
  await page.keyboard.press('ArrowDown');
  await expect(message).toContainText('au bout de sa course (0 %)');
  // Ctrl+Z from the point: the two steps undone, back to 100 %.
  await page.keyboard.press('Control+z');
  await page.keyboard.press('Control+z');
  await expect(page.locator(`[data-mesh-clip-share="clip:1:${part}"]`)).toHaveValue('1');
  await expect(clip.locator(`[data-mesh-clip-dot="clip:1:${part}"]`)).toHaveAttribute('aria-valuetext', '100 %');
});
