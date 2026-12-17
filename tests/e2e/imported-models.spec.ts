// Modèles importés de Blender (docs/37) : objet simple, pièces mobiles, clips, réimport.
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { approachPrompt, fixtureRoom, openFiles, openTestRoom, readLevelFile } from './helpers';

const fixture = (name: string) => readFileSync(`tests/fixtures/models/${name}`);

/** Opens the importer from « Ressources » and reads a GLB. */
async function importer(page: Page, name: string, bytes = fixture(name)) {
  await openFiles(page, 'Ressources');
  await page.getByRole('button', { name: 'Importer un modèle 3D…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Importer un modèle 3D' });
  await dialog.getByLabel('Fichier GLB').setInputFiles({ name, mimeType: 'model/gltf-binary', buffer: bytes });
  await expect(dialog.locator('[data-model-stats]')).toContainText('triangles');
  return dialog;
}

async function newEmptyRoom(page: Page) {
  await page.goto('./?page=studio&scene=noir');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('button', { name: 'Nouvelle scène' }).click();
  await page.locator('[data-new-template]').evaluate(details => { (details as HTMLDetailsElement).open = true; });
  await page.getByLabel(/^Modèle de salle/).selectOption('empty');
  await page.getByLabel('Largeur (m)').fill('4');
  await page.getByRole('button', { name: 'Créer et éditer' }).click();
  await expect(page.locator('[data-sandbox-editor]')).toBeVisible();
  return canvas;
}

/** « Exporter le niveau »: one file, the room with the imported models it uses (ADR 0096). */
async function exportFile(page: Page) {
  const dialog = await openFiles(page, 'Exporter');
  const pending = page.waitForEvent('download');
  await dialog.getByRole('button', { name: 'Exporter le niveau' }).click();
  const download = await pending;
  await dialog.getByRole('button', { name: 'Fermer' }).click();
  return { name: download.suggestedFilename(), ...readLevelFile((await download.path())!) };
}

/** The room of the exported level file. */
async function exportRoom(page: Page) {
  return (await exportFile(page)).room;
}

test('P3a : importe un décor de Blender, le glisse depuis « Mes modèles » et le dessine en jeu', async ({ page }) => {
  const canvas = await newEmptyRoom(page);
  const dialog = await importer(page, 'borne.glb');
  await expect(dialog.locator('[data-model-errors] li')).toHaveCount(0);
  await expect(dialog.getByLabel('Usage')).toHaveValue('decor');
  await expect(dialog.locator('[data-model-preview]')).toHaveAttribute('data-preview-frames', /^[1-9]/);
  await dialog.getByLabel('Nom').fill('Borne orange');
  await dialog.getByRole('button', { name: 'Ajouter au catalogue' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.locator('[data-model-status]')).toContainText('« Borne orange » ajouté');
  // The catalogue family « Mes modèles » shows it with the picture of the importer.
  await page.locator('[data-catalog-family="models"]').click();
  const item = page.locator('[data-catalog-item^="model:mdl-"]');
  await expect(item).toHaveCount(1);
  await expect(item.locator('img')).toHaveAttribute('src', /^data:image\/png/);
  await page.locator('[data-view="plan"]').click();
  const box = (await canvas.boundingBox())!;
  await item.dragTo(canvas, { targetPosition: { x: box.width * 0.5, y: box.height * 0.7 } });
  await expect(canvas).toHaveAttribute('data-edit-selection', 'borne-orange-1');
  await expect(canvas).toHaveAttribute('data-imported-models', '1');
  await expect(page.locator('[data-entity-kind]')).toHaveText('Modèle importé · Borne orange');
  // The level file carries the model: nothing else to send with it.
  const file = await exportFile(page);
  expect(file.binary).toBe(true);
  expect(file.name).toMatch(/\.agir$/);
  expect(file.models).toHaveLength(1);
  const room = file.room;
  const borne = room.entities.find((entity: { id: string }) => entity.id === 'borne-orange-1');
  expect(borne.importedModel).toMatch(/^mdl-[0-9a-f]{16}$/);
  expect(borne.size.map((value: number) => Number(value.toFixed(2)))).toEqual([0.3, 0.9, 0.3]);
  expect(borne.position[1]).toBeCloseTo(0.45, 2);
  expect(borne.solid).toBe(true);
  // Played: the same model, drawn by the game view.
  await page.locator('[data-edit-mode]').click();
  await expect(page.locator('[data-sandbox-editor]')).toBeHidden();
  await expect(canvas).toHaveAttribute('data-imported-models', '1');
  // The model goes to Blender with its settings (extras), as a GLB (« Ressources », in edit mode).
  await page.locator('[data-edit-mode]').click();
  await expect(page.locator('[data-sandbox-editor]')).toBeVisible();
  await openFiles(page, 'Ressources');
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter pour Blender Borne orange' }).click();
  expect((await pending).suggestedFilename()).toBe('Borne orange.glb');
  // A broken file is refused with its reason, nothing is stored.
  await page.getByRole('button', { name: 'Importer un modèle 3D…' }).click();
  const broken = page.getByRole('dialog', { name: 'Importer un modèle 3D' });
  await broken.getByLabel('Fichier GLB').setInputFiles({ name: 'casse.glb', mimeType: 'model/gltf-binary', buffer: Buffer.from('pas un glb du tout, vraiment pas') });
  await expect(broken.locator('[data-model-errors]')).toContainText('GLB');
  await expect(broken.getByRole('button', { name: 'Ajouter au catalogue' })).toBeDisabled();
  await broken.getByRole('button', { name: 'Annuler' }).click();
  await expect(page.locator('[data-model-list] li')).toHaveCount(1);
});

test('P3b/P3c : coffre articulé, couvercle et clip pilotés par un interrupteur, tiroir par un levier', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 60_000);
  const canvas = await newEmptyRoom(page);
  const dialog = await importer(page, 'coffre.glb');
  await expect(dialog.getByLabel('Usage')).toHaveValue('articulated');
  await expect(dialog.locator('[data-model-warnings]')).toContainText('INT_');
  await expect(dialog.locator('[data-model-part]')).toHaveCount(2);
  await expect(dialog.locator('[data-model-clip]')).toHaveCount(1);
  await expect(dialog.locator('.model-dialog-nodes [data-role="collider"]')).toHaveCount(1);
  // Each part can be tried in the preview before it is stored (a frame per change, no loop).
  const frames = Number(await dialog.locator('[data-model-preview]').getAttribute('data-preview-frames'));
  await dialog.getByLabel('Essayer couvercle').fill('100');
  await expect.poll(async () => Number(await dialog.locator('[data-model-preview]').getAttribute('data-preview-frames'))).toBeGreaterThan(frames);
  await dialog.getByLabel('Essayer couvercle').fill('0');
  await dialog.getByLabel('Entrée de tiroir').selectOption('value');
  await dialog.getByLabel('Lecture de Tourne').selectOption('loop');
  await dialog.getByRole('button', { name: 'Ajouter au catalogue' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.locator('[data-model-list]')).toContainText('2 pièce(s) · 1 clip(s)');
  // A room that drives it: a switch to `in`, a lever to `value` (opened as a room file).
  const room = await exportRoom(page);
  const id = await page.locator('[data-model-list] li').first().getAttribute('data-model-id');
  room.spawn = [0, 0, 0.6];
  room.entities.push(
    { id: 'coffre', label: 'Coffre', position: [0.6, 0.2, -0.6], size: [0.6, 0.4, 0.42], color: '#8fa3ad', solid: true, importedModel: id, mechanism: { type: 'articulated' } },
    { id: 'bouton', label: 'Bouton', position: [0, 0.08, 0], size: [0.18, 0.16, 0.18], color: '#d8a45f', solid: false, mechanism: { type: 'switch', initial: false } },
    { id: 'levier', label: 'Levier', position: [-0.8, 0.2, -0.6], size: [0.1, 0.4, 0.1], color: '#d8a45f', solid: false, mechanism: { type: 'lever', axis: 'x', detents: [-0.6, 0, 0.6] } },
  );
  room.links.push({ from: 'bouton', to: 'coffre', input: 'in' }, { from: 'levier', to: 'coffre', input: 'value' });
  await openFiles(page, 'Charger');
  await page.getByLabel('Ouvrir un fichier de niveau').setInputFiles({ name: 'coffre.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(room)) });
  await expect(page.locator('[data-sandbox-editor]')).toBeVisible();
  await expect(canvas).toHaveAttribute('data-imported-models', '1');
  await page.locator('[data-edit-mode]').click();
  await expect(page.locator('[data-sandbox-editor]')).toBeHidden();
  await expect(canvas).toHaveAttribute('data-model-parts', 'coffre: couvercle=0.00 tiroir=0.00 tourne=0.00');
  await canvas.focus();
  await approachPrompt(page, 0, /E · Bouton/);
  await page.keyboard.press('e');
  await expect(page.locator('[data-trace]')).toContainText('bouton · actif');
  // The lid opens over its duration, the clip loops while the switch is on; the drawer stays.
  await expect(canvas).toHaveAttribute('data-model-parts', /couvercle=1\.00 tiroir=0\.00 tourne=0\.(?!00)\d\d/);
  await page.keyboard.press('e');
  await expect(canvas).toHaveAttribute('data-model-parts', /couvercle=0\.00 tiroir=0\.00/);
});

test('P3d : remplace le modèle, résout une référence cassée, garde les objets posés, revient en arrière', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 60_000);
  const canvas = await newEmptyRoom(page);
  const first = await importer(page, 'coffre.glb');
  await first.getByRole('button', { name: 'Ajouter au catalogue' }).click();
  await expect(first).toHaveCount(0);
  await page.locator('[data-catalog-family="models"]').click();
  await page.locator('[data-view="plan"]').click();
  const box = (await canvas.boundingBox())!;
  await page.locator('[data-catalog-item^="model:mdl-"]').dragTo(canvas, { targetPosition: { x: box.width * 0.5, y: box.height * 0.7 } });
  await expect(canvas).toHaveAttribute('data-edit-selection', 'coffre-1');
  const before = (await exportRoom(page)).entities.find((entity: { id: string }) => entity.id === 'coffre-1');
  // The new version from Blender: the drawer is gone (a broken reference), the borne is a new file.
  await openFiles(page, 'Ressources');
  await page.getByRole('button', { name: 'Remplacer coffre' }).click();
  const dialog = page.getByRole('dialog', { name: 'Remplacer « coffre »' });
  await dialog.getByLabel('Fichier GLB').setInputFiles({ name: 'borne.glb', mimeType: 'model/gltf-binary', buffer: fixture('borne.glb') });
  await expect(dialog.locator('[data-model-diff]')).toContainText('Changements');
  await expect(dialog.locator('[data-model-errors]')).toContainText('À résoudre');
  const apply = dialog.getByRole('button', { name: 'Appliquer le remplacement' });
  await expect(apply).toBeDisabled();
  await dialog.getByLabel(/^Remplacement de pièce « couvercle »/).selectOption('Colonne');
  await dialog.getByLabel(/^Remplacement de pièce « tiroir »/).selectOption('remove');
  await dialog.getByLabel(/^Remplacement de clip « Tourne »/).selectOption('remove');
  await expect(apply).toBeEnabled();
  await apply.click();
  await expect(dialog).toHaveCount(0);
  await expect(page.locator('[data-model-status]')).toContainText('gardent leur boîte');
  await expect(page.locator('[data-model-list]')).toContainText('1 pièce(s)');
  // The object in the room keeps its id, box, position and settings: only the visual changed.
  const after = (await exportRoom(page)).entities.find((entity: { id: string }) => entity.id === 'coffre-1');
  expect(after).toEqual(before);
  await expect(canvas).toHaveAttribute('data-imported-models', '1');
  // One step back: the previous version returns.
  await openFiles(page, 'Ressources');
  await page.getByRole('button', { name: 'Revenir à la version précédente de coffre' }).click();
  await expect(page.locator('[data-model-list]')).toContainText('2 pièce(s) · 1 clip(s)');
});

test('modèle fourni avec le jeu : la cellule robotisée du Lab télécharge et dessine le bras', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/bras-robotique'));
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  // The arm is the room's only imported model: fetched from the game's files (ADR 0065), not from this browser.
  await expect(canvas).toHaveAttribute('data-imported-models', '1');
});
