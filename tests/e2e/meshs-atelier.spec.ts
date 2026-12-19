// Atelier « Meshs » (docs/53) : un cube créé, extrudé, peint, enregistré, publié dans le catalogue,
// puis retour à « Construire » avec la salle intacte et le modèle disponible. La vue emprunte le
// renderer de la salle (aucun second contexte WebGL) et ne dessine rien au repos.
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
const message = (page: Page) => page.locator('[data-mesh-message]');

test('Meshs : créer, modeler, peindre, enregistrer, publier, réutiliser dans la salle', async ({ page }) => {
  // A whole session of work (build, publication, room reload) in software WebGL.
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 1280, height: 720 });
  page.on('dialog', dialog => void dialog.accept());
  await page.goto('./?page=sandbox');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('group', { name: 'Fichier de la salle' }).getByRole('button', { name: 'Éditer' }).click();
  const roomItems = () => page.locator('[data-tree-item]').evaluateAll(items => items.map(item => (item as HTMLElement).dataset.treeItem).join(','));
  // The room's tree is drawn before it is read (the room's state is compared at the end).
  // Complexe's editing part is loaded on demand: on a busy runner the tree may take over 10 s.
  await expect(page.locator('[data-tree-item]').first()).toBeAttached({ timeout: 30_000 });
  const before = await roomItems();
  const ateliers = page.getByRole('group', { name: 'Ateliers' });
  await ateliers.getByRole('button', { name: 'Meshs' }).click();
  await expect(ateliers.getByRole('button', { name: 'Meshs' })).toHaveAttribute('aria-pressed', 'true');
  // The room's own canvas is lent (no second WebGL context), the room's session suspended.
  await expect(page.locator('[data-mesh-viewport] canvas')).toHaveCount(1);
  await expect(page.locator('[data-mesh-viewport] canvas[data-robot-model]')).toHaveAttribute('data-lent', 'true');

  // A box with its parameters, resting on the ground.
  await showMeshControl(page, page.locator('[data-mesh-primitive="box"]'));
  await page.locator('[data-mesh-primitive="box"]').click();
  await page.locator('[data-mesh-param="w"]').fill('0.6');
  await page.locator('[data-mesh-param="w"]').dispatchEvent('change');
  await page.locator('[data-mesh-add-primitive]').click();
  await expect(status(page)).toHaveAttribute('data-triangles', '12');
  await expect(page.locator('[data-mesh-fact="size"]')).toHaveText('0.60 × 0.40 × 0.40 m');
  await showMeshControl(page, page.locator('[data-mesh-asset-label]'));
  await page.locator('[data-mesh-asset-label]').fill('Caisse e2e');
  await page.locator('[data-mesh-asset-label]').dispatchEvent('change');

  // Modelling: a click on the framed box picks a face, « Extruder » adds its four sides.
  // « Textures » (not available in this version) is hidden, not greyed (MESHS-2).
  await expect(page.locator('[data-mesh-mode="textures"]')).toBeHidden();
  await page.locator('[data-mesh-mode="model"]').click();
  const view = page.locator('[data-mesh-view]');
  await view.focus();
  await page.keyboard.press('f');
  const box = (await view.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(status(page)).toContainText('1 face(s)');
  await showMeshControl(page, page.locator('[data-mesh-action="extrude"]'));
  await page.locator('[data-mesh-action="extrude"]').click();
  await expect(status(page)).toHaveAttribute('data-triangles', '20');
  // Undo / redo: one step each.
  await page.locator('[data-edit-undo]').click();
  await expect(status(page)).toHaveAttribute('data-triangles', '12');
  await page.locator('[data-edit-redo]').click();
  await expect(status(page)).toHaveAttribute('data-triangles', '20');

  // Paint the chosen face with a colour of the level (Apparence, docs/59 § 5).
  await page.locator('[data-mesh-mode="paint"]').click();
  await showMeshControl(page, page.locator('[data-mesh-paint-swatch]').nth(3));
  await page.locator('[data-mesh-paint-swatch]').nth(3).click();
  await showMeshControl(page, page.locator('[data-mesh-action="paint"]'));
  await page.locator('[data-mesh-action="paint"]').click();
  await expect(message(page)).toHaveText('Peindre des faces');

  // Optimisation: computed diagnostics, measured draw calls; nothing drawn at rest.
  await page.locator('[data-mesh-mode="optimize"]').click();
  await expect(page.locator('[data-mesh-fact="closed"]')).toHaveText('oui');
  const viewport = page.locator('[data-mesh-viewport]');
  await expect(viewport).toHaveAttribute('data-mesh-calls', /^[1-9]/);
  // The image asked by the mode change is drawn; then nothing more while nothing changes.
  await expect(viewport).not.toHaveAttribute('data-mesh-pending', /.*/);
  const frames = await viewport.getAttribute('data-mesh-frames');
  await page.waitForTimeout(700);
  await expect(viewport).toHaveAttribute('data-mesh-frames', frames!);

  // Save, then publish: a catalogue model checked by the importer, one draw call per material.
  await page.locator('[data-mesh-save]').click();
  await expect(message(page)).toContainText('révision 1');
  await expect(page.locator('[data-mesh-title]')).toHaveText(/Caisse e2e · r1/);
  await page.locator('[data-mesh-publish]').click();
  await expect(message(page)).toContainText('Publié : 20 triangles, 1 appel(s) de dessin');
  await expect(page.locator('[data-mesh-section="mine"] [data-mesh-asset]')).toHaveCount(1);
  // « Mes créations »: an independent copy, then its removal (confirmed, never silent).
  await page.locator('[data-mesh-left-tab="library"]').click();
  const mine = page.locator('[data-mesh-section="mine"] [data-mesh-asset]');
  await showMeshControl(page, mine.first().locator('.mesh-menu summary'));
  await mine.first().locator('.mesh-menu summary').click();
  await mine.first().locator('[data-mesh-copy-asset]').click();
  await expect(mine).toHaveCount(2);
  await expect(message(page)).toContainText('Caisse e2e copie');
  const copy = mine.filter({ hasText: 'Caisse e2e copie' });
  await showMeshControl(page, copy.locator('.mesh-menu summary'));
  await copy.locator('.mesh-menu summary').click();
  await copy.locator('[data-mesh-delete-asset]').click();
  // The atelier's own box (docs/59 § 3.2), not the browser's.
  await page.locator('[data-mesh-ask] [data-mesh-ask-choice="yes"]').click();
  await expect(mine).toHaveCount(1);

  // « Tester » sets the atelier aside and gives the canvas back; « Éditer » brings it back.
  const file = page.getByRole('group', { name: 'Fichier de la salle' });
  await file.getByRole('button', { name: 'Tester' }).click();
  await expect(page.locator('[data-mesh-dock]')).toBeHidden();
  await expect(canvas).toHaveAttribute('data-lent', 'false');
  await file.getByRole('button', { name: 'Éditer' }).click();
  await expect(page.locator('[data-mesh-dock]')).toBeVisible();
  await expect(status(page)).toHaveAttribute('data-triangles', '20');

  // Back to « Construire »: the room as it was, the model in « Mes modèles ».
  await page.locator('[data-atelier-build]').click();
  await expect(page.locator('[data-mesh-dock]')).toBeHidden();
  await expect(ateliers.getByRole('button', { name: 'Construire' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.stage canvas[data-robot-model]')).toHaveAttribute('data-lent', 'false');
  expect(await roomItems()).toBe(before);
  await page.locator('[data-catalog-family="models"]').click();
  const item = page.locator('[data-catalog-item^="model:"]').filter({ hasText: 'Caisse e2e' });
  await expect(item).toHaveCount(1);
  // Placed in the room like any imported model.
  await item.click();
  await expect.poll(roomItems).not.toBe(before);
});

for (const [width, height] of [[1024, 600], [1280, 720], [1366, 768], [1920, 1080]] as const) {
  test(`Meshs en ${width} × ${height} : bibliothèque, vue, inspecteur, barres de mode et d’état sans débordement`, async ({ page }, info) => {
    await page.setViewportSize({ width, height });
    await openMeshs(page);
    await showMeshControl(page, page.locator('[data-mesh-primitive="cylinder"]'));
    await page.locator('[data-mesh-primitive="cylinder"]').dblclick();
    await expect(status(page)).toHaveAttribute('data-triangles', /^[1-9]/);
    const dock = page.locator('[data-mesh-dock]');
    const metrics = await dock.evaluate(element => {
      const rect = (selector: string) => element.querySelector(selector)!.getBoundingClientRect();
      return {
        overflow: element.scrollWidth - element.clientWidth,
        modes: rect('.mesh-modes').height, status: rect('.mesh-statusbar').height,
        view: rect('[data-mesh-viewport]'), left: rect('.mesh-left'), right: rect('.mesh-right'),
        dock: element.getBoundingClientRect(),
      };
    });
    expect(metrics.overflow).toBeLessThanOrEqual(0);
    expect(metrics.modes).toBeLessThanOrEqual(34);
    expect(metrics.status).toBeLessThanOrEqual(26);
    // The view keeps the larger part; the side columns stay usable.
    expect(metrics.view.width).toBeGreaterThan(metrics.dock.width * 0.45);
    expect(metrics.view.height).toBeGreaterThan(Math.min(260, height * 0.45));
    expect(metrics.left.width).toBeGreaterThanOrEqual(160);
    expect(metrics.right.width).toBeGreaterThanOrEqual(200);
    // The whole height of the page (greg, 2026-12-18): no margin under the atelier.
    expect(height - metrics.dock.bottom).toBeLessThanOrEqual(1);
    for (const mode of ['model', 'paint', 'uv', 'optimize', 'configure', 'game']) {
      await page.locator(`[data-mesh-mode="${mode}"]`).click();
      await expect(page.locator(`[data-mesh-mode="${mode}"]`)).toHaveAttribute('aria-pressed', 'true');
      // Each mode opens its tools in the left column (docs/106).
      await expect(page.locator('[data-mesh-tools]')).toBeVisible();
      await expect(page.locator('[data-mesh-tools]')).toHaveAttribute('data-mesh-tools-mode', mode);
    }
    await page.locator('[data-mesh-mode="assemble"]').click();
    await info.attach(`meshs-${width}x${height}.png`, { body: await page.screenshot(), contentType: 'image/png' });
  });
}
