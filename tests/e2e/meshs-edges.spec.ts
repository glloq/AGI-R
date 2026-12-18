// Mode Arête de l'atelier Meshs (docs/53 § 7.3) : Point / Arête / Face dans la barre du haut,
// l'arête sous le pointeur éclairée, clic pour la choisir, Ctrl + Alt + clic pour son anneau,
// « Coupe en boucle » puis « Dissoudre » — une étape d'historique chacune.
import { expect, test, type Page } from '@playwright/test';
import { showMeshControl } from './helpers';

async function openMeshs(page: Page) {
  await page.setViewportSize({ width: 1600, height: 900 });
  await page.goto('./?page=sandbox');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('group', { name: 'Fichier de la salle' }).getByRole('button', { name: 'Éditer' }).click();
  await page.getByRole('group', { name: 'Ateliers' }).getByRole('button', { name: 'Meshs' }).click();
  await expect(page.locator('[data-mesh-dock]')).toBeVisible();
}

test('Meshs : choisir une arête, son anneau, couper en boucle puis dissoudre', async ({ page }) => {
  await openMeshs(page);
  await showMeshControl(page, page.locator('[data-mesh-primitive="cylinder"]'));
  await page.locator('[data-mesh-primitive="cylinder"]').dblclick();
  await page.locator('[data-mesh-mode="model"]').click();
  const view = page.locator('[data-mesh-view]');
  const host = page.locator('[data-mesh-viewport]');
  const status = page.locator('[data-mesh-status]');
  await view.focus();
  await page.keyboard.press('f');
  await page.locator('.editor-camera').getByRole('button', { name: 'Vue de face' }).press('Enter');
  const bar = page.locator('[data-mesh-tools]');
  await bar.getByRole('button', { name: 'Arête' }).click();
  await expect(bar.getByRole('button', { name: 'Arête' })).toHaveAttribute('aria-pressed', 'true');
  await expect(status).toContainText('0 arête(s)');
  const triangles = Number(await status.getAttribute('data-triangles'));

  // Along the middle line of the view, the pointer lights an edge (preselection).
  await expect(host).not.toHaveAttribute('data-mesh-pending', /.*/);
  const point = await view.evaluate(layer => {
    const rect = layer.getBoundingClientRect();
    const owner = layer.closest<HTMLElement>('[data-mesh-viewport]')!;
    const y = rect.top + rect.height / 2;
    for (let x = rect.left + rect.width / 2; x < rect.right; x += 2) {
      layer.dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y, buttons: 0, bubbles: true }));
      if (owner.dataset.meshHoverEdge) return { x, y };
    }
    return undefined;
  });
  expect(point, 'une arête éclairée sous le pointeur').toBeDefined();
  await page.mouse.click(point!.x, point!.y);
  await expect(status).toContainText('1 arête(s)');
  await expect(bar.locator('[data-mesh-action="loop-cut"]')).toBeVisible();

  // Ctrl + Alt + clic: the ring of the edge, round the cylinder (12 segments).
  await page.keyboard.down('Control');
  await page.keyboard.down('Alt');
  await page.mouse.click(point!.x, point!.y);
  await page.keyboard.up('Alt');
  await page.keyboard.up('Control');
  await expect(status).toContainText('12 arête(s)');

  // « Coupe en boucle »: twelve quads more (24 triangles), the new loop chosen.
  await bar.locator('[data-mesh-action="loop-cut"]').click();
  await expect(status).toHaveAttribute('data-triangles', String(triangles + 24));
  await expect(status).toContainText('12 arête(s)');
  // « Position » right after the cut moves it: same triangles, still one undo step.
  const at = bar.locator('[data-mesh-tool="loop-cut-at"]');
  await expect(at).toHaveValue('50');
  await at.fill('25');
  await at.dispatchEvent('change');
  await expect(page.locator('[data-mesh-message]')).toContainText('à 25 %');
  await expect(status).toHaveAttribute('data-triangles', String(triangles + 24));
  await expect(status).toContainText('12 arête(s)');
  // « Glisser »: the new loop slides along its neighbours (same triangles), the slider back at 0, one undo step.
  const slide = bar.locator('[data-mesh-tool="slide"]');
  // An occasional tool: in « ⋯ » when the bar is too narrow.
  await showMeshControl(page, slide);
  await slide.fill('50');
  await expect(page.locator('[data-mesh-message]')).toContainText('Glisser : 12 point(s) à 50 %');
  await expect(slide).toHaveValue('0');
  await expect(status).toHaveAttribute('data-triangles', String(triangles + 24));
  await page.locator('[data-edit-undo]').click();
  await expect(page.locator('[data-mesh-message]')).toContainText('Annulé : Glisser');
  await expect(status).toContainText('12 arête(s)');
  // « Dissoudre » gives the cylinder back; one undo brings the cut back.
  await bar.locator('[data-mesh-action="dissolve"]').click();
  await expect(status).toHaveAttribute('data-triangles', String(triangles));
  await page.locator('[data-edit-undo]').click();
  await expect(status).toHaveAttribute('data-triangles', String(triangles + 24));
  await page.locator('[data-edit-undo]').click();
  await expect(status).toHaveAttribute('data-triangles', String(triangles));

  // Tab: Point → Arête → Face → Point.
  await view.focus();
  await page.keyboard.press('Tab');
  await expect(bar.getByRole('button', { name: 'Face', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Tab');
  await expect(bar.getByRole('button', { name: 'Point' })).toHaveAttribute('aria-pressed', 'true');
  // Out of Modélisation, no edge: Peinture offers Point and Face.
  await page.locator('[data-mesh-mode="paint"]').click();
  await expect(bar.getByRole('button', { name: 'Arête' })).toHaveCount(0);
});

test('Meshs : biseauter une arête (bouton et Ctrl + B), annuler', async ({ page }) => {
  await openMeshs(page);
  await showMeshControl(page, page.locator('[data-mesh-primitive="cylinder"]'));
  await page.locator('[data-mesh-primitive="cylinder"]').dblclick();
  await page.locator('[data-mesh-mode="model"]').click();
  const view = page.locator('[data-mesh-view]');
  const host = page.locator('[data-mesh-viewport]');
  const status = page.locator('[data-mesh-status]');
  const message = page.locator('[data-mesh-message]');
  await view.focus();
  await page.keyboard.press('f');
  await page.locator('.editor-camera').getByRole('button', { name: 'Vue de face' }).press('Enter');
  const bar = page.locator('[data-mesh-tools]');
  await bar.getByRole('button', { name: 'Arête' }).click();
  const triangles = Number(await status.getAttribute('data-triangles'));
  const point = await view.evaluate(layer => {
    const rect = layer.getBoundingClientRect();
    const owner = layer.closest<HTMLElement>('[data-mesh-viewport]')!;
    const y = rect.top + rect.height / 2;
    for (let x = rect.left + rect.width / 2; x < rect.right; x += 2) {
      layer.dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y, buttons: 0, bubbles: true }));
      if (owner.dataset.meshHoverEdge) return { x, y };
    }
    return undefined;
  });
  expect(point, 'une arête éclairée sous le pointeur').toBeDefined();
  await expect(host).toHaveAttribute('data-mesh-hover-edge', /.+/);
  await page.mouse.click(point!.x, point!.y);
  await expect(status).toContainText('1 arête(s)');

  // Too wide: refused with the width allowed, nothing changes.
  const width = bar.locator('[data-mesh-tool="bevel-width"]');
  await width.fill('5');
  await bar.locator('[data-mesh-action="bevel"]').click();
  await expect(message).toContainText('Biseau trop large');
  await expect(status).toHaveAttribute('data-triangles', String(triangles));

  // A strip in place of the edge, its two ends cut: more triangles, the new faces' edges chosen.
  await width.fill('0.01');
  await bar.locator('[data-mesh-action="bevel"]').click();
  await expect(message).toContainText('Biseau : 1 arête(s), 1 face(s) ajoutée(s)');
  const bevelled = Number(await status.getAttribute('data-triangles'));
  expect(bevelled).toBeGreaterThan(triangles);
  await expect(status).toContainText('4 arête(s)');
  // One undo step; Ctrl + B does it again from the keyboard.
  await page.locator('[data-edit-undo]').click();
  await expect(status).toHaveAttribute('data-triangles', String(triangles));
  await page.mouse.click(point!.x, point!.y);
  await view.focus();
  await page.keyboard.press('Control+b');
  await expect(status).toHaveAttribute('data-triangles', String(bevelled));
  // Rounded in four segments: four quads across, the ends take the arc; Ctrl + B keeps the count.
  await page.locator('[data-edit-undo]').click();
  await expect(status).toHaveAttribute('data-triangles', String(triangles));
  await page.mouse.click(point!.x, point!.y);
  await bar.locator('[data-mesh-tool="bevel-segments"]').fill('4');
  await bar.locator('[data-mesh-action="bevel"]').click();
  await expect(message).toContainText('Biseau arrondi (4 segments) : 1 arête(s), 4 face(s) ajoutée(s)');
  const rounded = Number(await status.getAttribute('data-triangles'));
  expect(rounded).toBeGreaterThan(bevelled);
  await page.locator('[data-edit-undo]').click();
  await page.mouse.click(point!.x, point!.y);
  await view.focus();
  await page.keyboard.press('Control+b');
  await expect(status).toHaveAttribute('data-triangles', String(rounded));
});

test('Meshs : biseau des points — les huit coins d’un cube coupés (bouton et Ctrl + B), annuler', async ({ page }) => {
  await openMeshs(page);
  await showMeshControl(page, page.locator('[data-mesh-primitive="box"]'));
  await page.locator('[data-mesh-primitive="box"]').dblclick();
  await page.locator('[data-mesh-mode="model"]').click();
  const view = page.locator('[data-mesh-view]');
  const status = page.locator('[data-mesh-status]');
  const message = page.locator('[data-mesh-message]');
  const bar = page.locator('[data-mesh-tools]');
  await bar.getByRole('button', { name: 'Point' }).click();
  await expect(status).toHaveAttribute('data-triangles', '12');
  await view.focus();
  await page.keyboard.press('a');
  const width = bar.locator('[data-mesh-tool="bevel-width"]');
  // Too wide for the cube's edges (shared by two cut corners): refused with the width allowed.
  await width.fill('1');
  await bar.locator('[data-mesh-action="bevel"]').click();
  await expect(message).toContainText('Biseau trop large');
  await expect(status).toHaveAttribute('data-triangles', '12');
  // Six octagons (six triangles each) and eight corner triangles.
  await width.fill('0.05');
  await bar.locator('[data-mesh-action="bevel"]').click();
  await expect(message).toContainText('Biseau : 8 point(s) coupé(s), 8 face(s) ajoutée(s)');
  await expect(status).toHaveAttribute('data-triangles', '44');
  // Undone in one step, the eight corners chosen again: Ctrl + B cuts them again.
  await page.locator('[data-edit-undo]').click();
  await expect(status).toHaveAttribute('data-triangles', '12');
  await expect(status).toContainText('8 sommet(s)');
  await view.focus();
  await page.keyboard.press('Control+b');
  await expect(status).toHaveAttribute('data-triangles', '44');
});

test('Meshs : couteau — un trait à travers un cube coupe ce qui est vu (Rayons X : de part en part), annuler', async ({ page }) => {
  await openMeshs(page);
  await showMeshControl(page, page.locator('[data-mesh-primitive="box"]'));
  await page.locator('[data-mesh-primitive="box"]').dblclick();
  await page.locator('[data-mesh-mode="model"]').click();
  const view = page.locator('[data-mesh-view]');
  const host = page.locator('[data-mesh-viewport]');
  const status = page.locator('[data-mesh-status]');
  const message = page.locator('[data-mesh-message]');
  const bar = page.locator('[data-mesh-tools]');
  await bar.getByRole('button', { name: 'Arête' }).click();
  await view.focus();
  await page.keyboard.press('f');
  await page.locator('.editor-camera').getByRole('button', { name: 'Vue de face' }).press('Enter');
  await expect(status).toHaveAttribute('data-triangles', '12');
  await view.focus();
  await page.keyboard.press('k');
  await expect(host).toHaveAttribute('data-mesh-tool', 'knife');
  await expect(page.locator('[data-mesh-view-tool="knife"]')).toHaveAttribute('aria-pressed', 'true');
  const rect = (await view.boundingBox())!;
  const x = rect.x + rect.width / 2;
  const draw = async (from: number, to: number) => {
    await page.mouse.move(x, rect.y + rect.height * from);
    await page.mouse.down();
    await page.mouse.move(x, rect.y + rect.height * (from + to) / 2, { steps: 4 });
    await expect(page.locator('[data-mesh-knife-line]')).toBeVisible();
    await page.mouse.move(x, rect.y + rect.height * to, { steps: 4 });
    await page.mouse.up();
    await expect(page.locator('[data-mesh-knife-line]')).toBeHidden();
  };
  // Seen from the front: only the front face is crossed where it is seen — two quads; the top and
  // bottom keep the new points on their front edges (pentagons: a triangle more each).
  await draw(0.08, 0.92);
  await expect(message).toContainText('Couteau : 1 arête(s) ajoutée(s)');
  await expect(status).toHaveAttribute('data-triangles', '16');
  await expect(status).toContainText('1 arête(s)');
  await page.locator('[data-edit-undo]').click();
  await expect(status).toHaveAttribute('data-triangles', '12');
  // A line ending inside the face cuts nothing.
  await draw(0.08, 0.5);
  await expect(message).toContainText('ne traverse aucune face');
  await expect(status).toHaveAttribute('data-triangles', '12');
  // Alt: the same line prolonged, the front face cut again.
  await page.keyboard.down('Alt');
  await draw(0.08, 0.5);
  await page.keyboard.up('Alt');
  await expect(message).toContainText('Couteau : 1 arête(s) ajoutée(s)');
  await expect(status).toHaveAttribute('data-triangles', '16');
  await page.locator('[data-edit-undo]').click();
  await expect(status).toHaveAttribute('data-triangles', '12');
  // « Rayons X »: through the cube, front, top, back and bottom.
  await view.focus();
  await page.keyboard.press('Alt+z');
  await expect(host).toHaveAttribute('data-mesh-xray', 'true');
  await draw(0.08, 0.92);
  await expect(message).toContainText('Couteau : 4 arête(s) ajoutée(s)');
  await expect(status).toHaveAttribute('data-triangles', '20');
});

test('Meshs : couteau aimanté — les bouts du trait se posent sur les coins, les milieux d’arêtes, puis tout point d’une arête (Ctrl : libre)', async ({ page }) => {
  await openMeshs(page);
  await showMeshControl(page, page.locator('[data-mesh-primitive="box"]'));
  await page.locator('[data-mesh-primitive="box"]').dblclick();
  await page.locator('[data-mesh-mode="model"]').click();
  const view = page.locator('[data-mesh-view]');
  const status = page.locator('[data-mesh-status]');
  const message = page.locator('[data-mesh-message]');
  await page.locator('[data-mesh-tools]').getByRole('button', { name: 'Arête' }).click();
  await view.focus();
  await page.keyboard.press('f');
  await page.locator('.editor-camera').getByRole('button', { name: 'Vue de face' }).press('Enter');
  await view.focus();
  await page.keyboard.press('k');
  await expect(status).toHaveAttribute('data-triangles', '12');
  // Hovering from the middle of the view outwards: the first mark met, and where it stands.
  const scan = (dx: number, dy: number) => view.evaluate((layer, [dx, dy]) => {
    const rect = layer.getBoundingClientRect();
    const owner = layer.closest<HTMLElement>('[data-mesh-viewport]')!;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    for (let k = 0; k < 400; k++) {
      const x = cx + dx * k;
      const y = cy + dy * k;
      layer.dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y, buttons: 0, bubbles: true }));
      const kind = owner.dataset.meshKnifeSnap;
      if (kind) {
        const mark = owner.querySelector<SVGCircleElement>('[data-mesh-knife-snap-end]')!;
        const box = owner.getBoundingClientRect();
        return { kind, x, y, at: { x: box.left + Number(mark.getAttribute('cx')), y: box.top + Number(mark.getAttribute('cy')) } };
      }
    }
    return undefined;
  }, [dx, dy] as const);
  // Straight up: the middle of the front face's top edge, in line with the centre.
  const top = await scan(0, -2);
  expect(top?.kind).toBe('middle');
  // Up-left and down-right: two corners of the front face.
  const a = await scan(-2, -2);
  const b = await scan(2, 2);
  expect(a?.kind).toBe('vertex');
  expect(b?.kind).toBe('vertex');
  // Right and a little up: the right edge far from its middle and corners — any point of the edge,
  // the mark on the edge (same x as its middle), within 6 px of the pointer.
  const side = await scan(2, -1);
  expect(side?.kind).toBe('edge');
  const middle = await scan(2, 0);
  expect(middle?.kind).toBe('middle');
  expect(Math.abs(side!.at.x - middle!.at.x)).toBeLessThan(1.5);
  expect(Math.hypot(side!.at.x - side!.x, side!.at.y - side!.y)).toBeLessThanOrEqual(6.5);
  // The ends snap from where the pointer is (a few pixels inside the face) to the corners.
  const draw = async (ctrl: boolean) => {
    if (ctrl) await page.keyboard.down('Control');
    await page.mouse.move(a!.x, a!.y);
    await page.mouse.down();
    await page.mouse.move((a!.x + b!.x) / 2, (a!.y + b!.y) / 2, { steps: 3 });
    await page.mouse.move(b!.x, b!.y, { steps: 3 });
    await page.mouse.up();
    if (ctrl) await page.keyboard.up('Control');
  };
  // Ctrl: free ends, a few pixels inside the face — its edges are beyond them: nothing cut.
  await draw(true);
  await expect(message).toContainText('ne traverse aucune face');
  // Snapped: the diagonal from corner to corner, no new point (12 triangles still: two triangles for the quad).
  await draw(false);
  await expect(message).toContainText('Couteau : 1 arête(s) ajoutée(s)');
  await expect(status).toHaveAttribute('data-triangles', '12');
  await expect(status).toContainText('1 arête(s)');
});

test('Meshs : Inverser (bouton et Ctrl + I), Agrandir et Réduire la sélection ; « Retourner » les faces', async ({ page }) => {
  await openMeshs(page);
  await showMeshControl(page, page.locator('[data-mesh-primitive="box"]'));
  await page.locator('[data-mesh-primitive="box"]').dblclick();
  await page.locator('[data-mesh-mode="model"]').click();
  const view = page.locator('[data-mesh-view]');
  const status = page.locator('[data-mesh-status]');
  const bar = page.locator('[data-mesh-tools]');
  await bar.getByRole('button', { name: 'Point' }).click();
  // A tool may be folded into « ⋯ » when the bar is full: opened first then.
  const press = async (action: string) => {
    const button = bar.locator(`[data-mesh-action="${action}"]`);
    await showMeshControl(page, button);
    await button.click();
  };
  // Inverse of nothing: every point; Ctrl + I again: none.
  await press('select-invert');
  await expect(status).toContainText('8 sommet(s)');
  await view.focus();
  await page.keyboard.press('Control+i');
  await expect(status).toContainText('0 sommet(s)');
  // Faces: one chosen by « Tout » then inverted twice comes back; grow from one face of the cube.
  await bar.getByRole('button', { name: 'Face' }).click();
  await view.focus();
  await page.keyboard.press('a');
  await expect(status).toContainText('6 face(s)');
  await page.keyboard.press('Control+i');
  await expect(status).toContainText('0 face(s)');
  await expect(bar.locator('[data-mesh-action="select-grow"]')).toHaveCount(0);
  // A click on the face in the middle of the view, then grown by a ring, then shrunk.
  const rect = (await view.boundingBox())!;
  await page.mouse.click(rect.x + rect.width / 2, rect.y + rect.height / 2);
  await expect(status).toContainText('1 face(s)');
  await press('select-grow');
  await expect(status).toContainText('5 face(s)');
  await press('select-shrink');
  await expect(status).toContainText('1 face(s)');
  // Flipping faces is « Retourner » now (« Inverser » is the selection).
  await expect(bar.locator('[data-mesh-action="flip"]')).toHaveText('Retourner');
  // Choosing is not editing: nothing to undo but the cube.
  await expect(page.locator('[data-edit-undo]')).toHaveAttribute('title', /Ajouter Cube/);
});

test('Meshs : coupe en boucle dans la vue — la boucle survolée, un clic coupe au milieu, glisser la place, Échap annule', async ({ page }) => {
  await openMeshs(page);
  await showMeshControl(page, page.locator('[data-mesh-primitive="box"]'));
  await page.locator('[data-mesh-primitive="box"]').dblclick();
  await page.locator('[data-mesh-mode="model"]').click();
  const view = page.locator('[data-mesh-view]');
  const host = page.locator('[data-mesh-viewport]');
  const status = page.locator('[data-mesh-status]');
  const message = page.locator('[data-mesh-message]');
  // Seen from the front the loop is a vertical line (an empty box): its display is checked.
  const preview = page.locator('[data-mesh-loop-preview]');
  await view.focus();
  await page.keyboard.press('f');
  await page.locator('.editor-camera').getByRole('button', { name: 'Vue de face' }).press('Enter');
  await expect(status).toHaveAttribute('data-triangles', '12');
  await view.focus();
  await page.locator('[data-mesh-view-tool="loopcut"]').click();
  await expect(host).toHaveAttribute('data-mesh-tool', 'loopcut');
  await expect(page.locator('[data-mesh-view-tool="loopcut"]')).toHaveAttribute('aria-pressed', 'true');
  const rect = (await view.boundingBox())!;
  const x = rect.x + rect.width / 2;
  // Just above the middle of the front face: its top edge is the nearest, the loop crosses the
  // four faces around X — shown at the middle before anything is cut.
  const y = rect.y + rect.height / 2 - rect.height * 0.05;
  await page.mouse.move(x, y, { steps: 3 });
  await expect(preview).not.toHaveAttribute('style', /display: none/);
  await expect(host).toHaveAttribute('data-mesh-loop-cut', '4:50');
  expect(await preview.getAttribute('d')).toMatch(/^M[\d.]+ [\d.]+L/);
  // Drawn only across the quads seen: not across the back face (« Rayons X »: all four).
  await expect(host).toHaveAttribute('data-mesh-loop-seen', /^[1-3]$/);
  const drawn = (await preview.getAttribute('d'))!.split('M').length - 1;
  expect(drawn).toBe(Number(await host.getAttribute('data-mesh-loop-seen')));
  await page.keyboard.press('Alt+z');
  await page.mouse.move(rect.x + 5, rect.y + 5);
  await page.mouse.move(x, y, { steps: 3 });
  await expect(host).toHaveAttribute('data-mesh-loop-seen', '4');
  await page.keyboard.press('Alt+z');
  await page.mouse.move(rect.x + 5, rect.y + 5);
  await page.mouse.move(x, y, { steps: 3 });
  await expect(host).toHaveAttribute('data-mesh-loop-seen', /^[1-3]$/);
  await expect(status).toHaveAttribute('data-triangles', '12');
  // A click: the loop at the middle.
  await page.mouse.down();
  await page.mouse.up();
  await expect(message).toContainText('Coupe en boucle : 4 quad(s) coupé(s) en deux.');
  await expect(status).toHaveAttribute('data-triangles', '20');
  await expect(page.locator('[data-edit-undo]')).toHaveAttribute('title', /Coupe en boucle/);
  await page.locator('[data-edit-undo]').click();
  await expect(status).toHaveAttribute('data-triangles', '12');
  // A drag along the edge places it (steps of 5 %), then cuts on release.
  await page.mouse.move(x, y + 1);
  await expect(host).toHaveAttribute('data-mesh-loop-cut', '4:50');
  await page.mouse.down();
  await page.mouse.move(x - rect.width * 0.06, y, { steps: 5 });
  await expect(preview).toHaveAttribute('data-sliding', '');
  const placed = await host.getAttribute('data-mesh-loop-cut');
  const share = Number(placed!.split(':')[1]);
  expect(share).not.toBe(50);
  expect(share % 5).toBe(0);
  expect(share).toBeGreaterThanOrEqual(5);
  expect(share).toBeLessThanOrEqual(95);
  await page.mouse.up();
  await expect(message).toContainText(`à ${share} %`);
  await expect(status).toHaveAttribute('data-triangles', '20');
  await page.locator('[data-edit-undo]').click();
  await expect(status).toHaveAttribute('data-triangles', '12');
  // Échap during the drag: nothing is cut, the choice stays.
  await page.mouse.move(x, y);
  await expect(preview).not.toHaveAttribute('style', /display: none/);
  await page.mouse.down();
  await page.mouse.move(x - rect.width * 0.04, y, { steps: 3 });
  await page.keyboard.press('Escape');
  await expect(preview).toHaveAttribute('style', /display: none/);
  await page.mouse.up();
  await expect(status).toHaveAttribute('data-triangles', '12');
  // The wheel over the loop: three loops shown, a click cuts them evenly spaced; the count stays in
  // the top bar, and set back to one there right after the cut, the cut is one loop again.
  await page.mouse.move(x, y);
  await expect(host).toHaveAttribute('data-mesh-loop-count', '1');
  await page.mouse.wheel(0, -100);
  await page.mouse.wheel(0, -100);
  await expect(host).toHaveAttribute('data-mesh-loop-count', '3');
  await expect(message).toContainText('3 boucle(s)');
  // Three loops across each quad seen.
  expect((await preview.getAttribute('d'))!.split('M').length - 1).toBe(3 * Number(await host.getAttribute('data-mesh-loop-seen')));
  await page.mouse.down();
  await page.mouse.up();
  await expect(message).toContainText('3 boucles régulières, 4 quad(s) coupé(s) en 4');
  await expect(status).toHaveAttribute('data-triangles', '36');
  await page.locator('[data-mesh-tools]').getByRole('button', { name: 'Arête' }).click();
  const count = page.locator('[data-mesh-tool="loop-cut-count"]');
  await showMeshControl(page, count);
  await expect(count).toHaveValue('3');
  // « Écart » 50 % right after: the same three loops packed in the middle half, the same step.
  const spread = page.locator('[data-mesh-tool="loop-cut-spread"]');
  await expect(spread).toBeEnabled();
  await spread.fill('50');
  await spread.press('Enter');
  await expect(message).toContainText('3 boucles régulièrement espacées sur 50 % de l’arête');
  await expect(status).toHaveAttribute('data-triangles', '36');
  await count.fill('1');
  await count.press('Enter');
  await expect(status).toHaveAttribute('data-triangles', '20');
  // One loop: « Écart » has nothing to spread.
  await expect(spread).toBeDisabled();
  await page.locator('[data-edit-undo]').click();
  await expect(status).toHaveAttribute('data-triangles', '12');
  // Over empty space: no loop, a click there chooses nothing.
  await page.mouse.move(rect.x + 20, rect.y + rect.height - 20);
  await expect(preview).toHaveAttribute('style', /display: none/);
});

test('Meshs : couteau en ligne brisée — des clics posent les points, Entrée ou double-clic coupe en une étape, Échap et la vue qui bouge abandonnent', async ({ page }) => {
  await openMeshs(page);
  await showMeshControl(page, page.locator('[data-mesh-primitive="box"]'));
  await page.locator('[data-mesh-primitive="box"]').dblclick();
  await page.locator('[data-mesh-mode="model"]').click();
  const view = page.locator('[data-mesh-view]');
  const host = page.locator('[data-mesh-viewport]');
  const status = page.locator('[data-mesh-status]');
  const message = page.locator('[data-mesh-message]');
  await page.locator('[data-mesh-tools]').getByRole('button', { name: 'Arête' }).click();
  await view.focus();
  await page.keyboard.press('f');
  await page.locator('.editor-camera').getByRole('button', { name: 'Vue de face' }).press('Enter');
  await view.focus();
  await page.keyboard.press('k');
  await expect(status).toHaveAttribute('data-triangles', '12');
  const rect = (await view.boundingBox())!;
  const at = (x: number, y: number) => [rect.x + rect.width * x, rect.y + rect.height * y] as const;
  const [p0, p1, p2] = [at(0.1, 0.4), at(0.9, 0.4), at(0.1, 0.6)];
  // Three points: two segments across the front face, then Entrée.
  await page.mouse.click(...p0);
  await expect(host).toHaveAttribute('data-mesh-knife-path', '1');
  await expect(message).toContainText('cliquez les points suivants');
  await page.mouse.move(...p1, { steps: 3 });
  await expect(page.locator('[data-mesh-knife-path]').last()).toHaveAttribute('points', /^[\d.]+,[\d.]+ [\d.]+,[\d.]+$/);
  await page.mouse.click(...p1);
  await page.mouse.click(...p2);
  await expect(host).toHaveAttribute('data-mesh-knife-path', '3');
  await expect(status).toHaveAttribute('data-triangles', '12');
  await page.keyboard.press('Enter');
  await expect(message).toContainText('en 2 trait(s) sur 2');
  await expect(host).not.toHaveAttribute('data-mesh-knife-path', /.*/);
  await expect.poll(async () => Number(await status.getAttribute('data-triangles'))).toBeGreaterThan(12);
  await expect(page.locator('[data-edit-undo]')).toHaveAttribute('title', /Couteau/);
  await page.locator('[data-edit-undo]').click();
  await expect(status).toHaveAttribute('data-triangles', '12');
  // A double click on the last point ends the line: one segment, one cut.
  await view.focus();
  await page.mouse.click(...p0);
  await page.mouse.dblclick(...p1);
  await expect(message).toContainText('Couteau : 1 arête(s) ajoutée(s).');
  await expect(status).toHaveAttribute('data-triangles', '16');
  await page.locator('[data-edit-undo]').click();
  await expect(status).toHaveAttribute('data-triangles', '12');
  // Échap: the line dropped, nothing cut.
  await view.focus();
  await page.mouse.click(...p0);
  await page.mouse.click(...p1);
  await page.keyboard.press('Escape');
  await expect(message).toContainText('ligne abandonnée');
  await expect(host).not.toHaveAttribute('data-mesh-knife-path', /.*/);
  await expect(status).toHaveAttribute('data-triangles', '12');
  // The view moving (wheel) drops it too: its points were on the screen.
  await page.mouse.click(...p0);
  await expect(host).toHaveAttribute('data-mesh-knife-path', '1');
  await page.mouse.wheel(0, 120);
  await expect(message).toContainText('la vue a bougé');
  await expect(host).not.toHaveAttribute('data-mesh-knife-path', /.*/);
  // A drag is still the straight line, cut at once.
  await page.locator('.editor-camera').getByRole('button', { name: 'Vue de face' }).press('Enter');
  await view.focus();
  await page.mouse.move(...at(0.5, 0.08));
  await page.mouse.down();
  await page.mouse.move(...at(0.5, 0.5), { steps: 4 });
  await page.mouse.move(...at(0.5, 0.92), { steps: 4 });
  await page.mouse.up();
  await expect(message).toContainText('Couteau : 1 arête(s) ajoutée(s).');
});

test('Meshs : glisser une boucle choisie directement dans la vue — une étape, un clic choisit encore', async ({ page }) => {
  await openMeshs(page);
  await showMeshControl(page, page.locator('[data-mesh-primitive="cylinder"]'));
  await page.locator('[data-mesh-primitive="cylinder"]').dblclick();
  await page.locator('[data-mesh-mode="model"]').click();
  const view = page.locator('[data-mesh-view]');
  const host = page.locator('[data-mesh-viewport]');
  const message = page.locator('[data-mesh-message]');
  const undo = page.locator('[data-edit-undo]');
  await page.locator('[data-mesh-tools]').getByRole('button', { name: 'Arête' }).click();
  await view.focus();
  await page.keyboard.press('f');
  await page.locator('.editor-camera').getByRole('button', { name: 'Vue de face' }).press('Enter');
  await view.focus();
  // A loop around the middle (the loop cut tool, a click), chosen as edges.
  await page.locator('[data-mesh-view-tool="loopcut"]').click();
  const rect = (await view.boundingBox())!;
  const x = rect.x + rect.width / 2 + 3;
  const y = rect.y + rect.height / 2;
  await page.mouse.move(x, y, { steps: 2 });
  await expect(host).toHaveAttribute('data-mesh-loop-cut', /:50$/);
  await page.mouse.click(x, y);
  await expect(message).toContainText('Coupe en boucle');
  await expect(page.locator('[data-mesh-status]')).toContainText('12 arête(s)');
  // « Sélection »: the chosen loop dragged up by 40 px slides along the sides.
  await page.keyboard.press('v');
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y - 20, { steps: 3 });
  await expect(host).toHaveAttribute('data-mesh-sliding', /^-?\d+$/);
  await page.mouse.move(x, y - 40, { steps: 3 });
  const amount = Number(await host.getAttribute('data-mesh-sliding'));
  expect(Math.abs(amount)).toBeGreaterThan(5);
  await page.mouse.up();
  await expect(host).not.toHaveAttribute('data-mesh-sliding', /.*/);
  await expect(message).toContainText(`Glisser : 12 point(s) à ${Math.abs(amount)} %`);
  await expect(undo).toHaveAttribute('title', /Glisser/);
  // The whole drag is one step.
  await undo.click();
  await expect(undo).toHaveAttribute('title', /Coupe en boucle/);
  // A click without a drag on a chosen edge still chooses it alone.
  await page.mouse.click(x, y);
  await expect(page.locator('[data-mesh-status]')).toContainText('1 arête(s)');
});

test('Meshs : couteau à angle contraint — Maj pendant le tracé ou Maj + clic d’une ligne brisée : par pas de 15°', async ({ page }) => {
  await openMeshs(page);
  await showMeshControl(page, page.locator('[data-mesh-primitive="box"]'));
  await page.locator('[data-mesh-primitive="box"]').dblclick();
  await page.locator('[data-mesh-mode="model"]').click();
  const view = page.locator('[data-mesh-view]');
  const host = page.locator('[data-mesh-viewport]');
  const status = page.locator('[data-mesh-status]');
  await page.locator('[data-mesh-tools]').getByRole('button', { name: 'Arête' }).click();
  await view.focus();
  await page.keyboard.press('f');
  await page.locator('.editor-camera').getByRole('button', { name: 'Vue de face' }).press('Enter');
  await view.focus();
  await page.keyboard.press('k');
  const rect = (await view.boundingBox())!;
  const at = (x: number, y: number) => [rect.x + rect.width * x, rect.y + rect.height * y] as const;
  const line = page.locator('[data-mesh-knife-line] line').first();
  // A slanted drag (about 4° off the vertical) with Maj held once begun: straight down, cut at once.
  await page.mouse.move(...at(0.5, 0.08));
  await page.mouse.down();
  await page.mouse.move(...at(0.505, 0.3), { steps: 3 });
  await page.keyboard.down('Shift');
  await page.mouse.move(...at(0.53, 0.92), { steps: 4 });
  await expect(host).toHaveAttribute('data-mesh-knife-angle', '270');
  const [x1, x2] = await Promise.all([line.getAttribute('x1'), line.getAttribute('x2')]);
  expect(Math.abs(Number(x1) - Number(x2))).toBeLessThan(0.01);
  await page.mouse.up();
  await page.keyboard.up('Shift');
  await expect(host).not.toHaveAttribute('data-mesh-knife-angle', /.*/);
  await expect(status).toHaveAttribute('data-triangles', '16');
  await page.locator('[data-edit-undo]').click();
  await expect(status).toHaveAttribute('data-triangles', '12');
  // A line of points: Maj + clic puts the second point level with the first (0°), then 45°.
  await page.mouse.click(...at(0.1, 0.45));
  await page.keyboard.down('Shift');
  await page.mouse.move(...at(0.9, 0.48), { steps: 3 });
  await expect(host).toHaveAttribute('data-mesh-knife-angle', '0');
  await page.mouse.click(...at(0.9, 0.48));
  await page.keyboard.up('Shift');
  await expect(host).toHaveAttribute('data-mesh-knife-path', '2');
  const points = (await page.locator('[data-mesh-knife-path]').last().getAttribute('points'))!.split(' ').map(pair => pair.split(',').map(Number));
  expect(Math.abs(points[0]![1]! - points[1]![1]!)).toBeLessThan(0.2);
  await page.keyboard.press('Escape');
  await expect(host).not.toHaveAttribute('data-mesh-knife-path', /.*/);
});

test('Meshs : Symétrie X — la coupe en boucle d’une arête qui traverse X = 0 est faite aux deux places miroir', async ({ page }) => {
  await openMeshs(page);
  await showMeshControl(page, page.locator('[data-mesh-primitive="box"]'));
  await page.locator('[data-mesh-primitive="box"]').dblclick();
  await page.locator('[data-mesh-mode="model"]').click();
  const view = page.locator('[data-mesh-view]');
  const host = page.locator('[data-mesh-viewport]');
  const status = page.locator('[data-mesh-status]');
  const message = page.locator('[data-mesh-message]');
  await view.focus();
  await page.keyboard.press('f');
  await page.locator('.editor-camera').getByRole('button', { name: 'Vue de face' }).press('Enter');
  const bar = page.locator('[data-mesh-tools]');
  await bar.getByRole('button', { name: 'Arête' }).click();
  const triangles = Number(await status.getAttribute('data-triangles'));
  // Up the middle column of the view: the top front edge, along X, across X = 0.
  const point = await view.evaluate(layer => {
    const rect = layer.getBoundingClientRect();
    const owner = layer.closest<HTMLElement>('[data-mesh-viewport]')!;
    const x = rect.left + rect.width / 2;
    for (let y = rect.top + rect.height / 2; y > rect.top; y -= 2) {
      layer.dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y, buttons: 0, bubbles: true }));
      if (owner.dataset.meshHoverEdge) return { x, y };
    }
    return undefined;
  });
  expect(point, 'l’arête du haut éclairée').toBeDefined();
  await page.mouse.click(point!.x, point!.y);
  await expect(status).toContainText('1 arête(s)');
  const at = bar.locator('[data-mesh-tool="loop-cut-at"]');
  await at.fill('30');
  await at.dispatchEvent('change');
  const mirror = bar.locator('[data-mesh-model-mirror]');
  await showMeshControl(page, mirror);
  await mirror.click();
  await expect(mirror).toHaveAttribute('aria-pressed', 'true');
  // Two loops (30 % and its image, 70 %): 4 quads cut twice, 16 triangles more, one step.
  await bar.locator('[data-mesh-action="loop-cut"]').click();
  await expect(status).toHaveAttribute('data-triangles', String(triangles + 16));
  await expect(message).toContainText('la même coupe de l’autre côté de X = 0');
  await expect(host).not.toHaveAttribute('data-mesh-error', /.*/);
  await page.locator('[data-edit-undo]').click();
  await expect(status).toHaveAttribute('data-triangles', String(triangles));
  // Without Symétrie X: one loop only.
  await showMeshControl(page, mirror);
  await mirror.click();
  await expect(mirror).toHaveAttribute('aria-pressed', 'false');
  await page.mouse.click(point!.x, point!.y);
  await bar.locator('[data-mesh-action="loop-cut"]').click();
  await expect(status).toHaveAttribute('data-triangles', String(triangles + 8));
  await page.locator('[data-edit-undo]').click();
  await expect(status).toHaveAttribute('data-triangles', String(triangles));

  // In the view (Coupe en boucle), Symétrie X on: the preview shows the image too; in the middle, its own image.
  await showMeshControl(page, mirror);
  await mirror.click();
  await view.focus();
  await page.locator('[data-mesh-view-tool="loopcut"]').click();
  await expect(host).toHaveAttribute('data-mesh-tool', 'loopcut');
  const rect = (await view.boundingBox())!;
  const y = rect.y + rect.height / 2 - rect.height * 0.05;
  await page.mouse.move(rect.x + rect.width / 2, y, { steps: 3 });
  await expect(host).toHaveAttribute('data-mesh-loop-cut', /^4:/);
  await expect(host).toHaveAttribute('data-mesh-loop-mirror', 'own');
  const single = ((await page.locator('[data-mesh-loop-preview]').getAttribute('d')) ?? '').split('M').length;
  // Dragged off the middle: two loops drawn, and the release cuts both (one step).
  await page.mouse.down();
  await page.mouse.move(rect.x + rect.width / 2 + rect.width * 0.04, y, { steps: 4 });
  await expect(host).not.toHaveAttribute('data-mesh-loop-cut', /:50$/);
  await expect(host).toHaveAttribute('data-mesh-loop-mirror', 'ring');
  expect(((await page.locator('[data-mesh-loop-preview]').getAttribute('d')) ?? '').split('M').length).toBeGreaterThan(single);
  await page.mouse.up();
  await expect(status).toHaveAttribute('data-triangles', String(triangles + 16));
  await expect(message).toContainText('de l’autre côté de X = 0');
});

test('Meshs : Symétrie X — le trait du couteau montre aussi sa coupe de l’autre côté de X = 0 pendant le tracé', async ({ page }) => {
  await openMeshs(page);
  await showMeshControl(page, page.locator('[data-mesh-primitive="box"]'));
  await page.locator('[data-mesh-primitive="box"]').dblclick();
  await page.locator('[data-mesh-mode="model"]').click();
  const view = page.locator('[data-mesh-view]');
  const host = page.locator('[data-mesh-viewport]');
  const status = page.locator('[data-mesh-status]');
  const message = page.locator('[data-mesh-message]');
  const bar = page.locator('[data-mesh-tools]');
  await view.focus();
  await page.keyboard.press('f');
  await page.locator('.editor-camera').getByRole('button', { name: 'Vue de face' }).press('Enter');
  await expect(status).toHaveAttribute('data-triangles', '12');
  const mirror = bar.locator('[data-mesh-model-mirror]');
  await showMeshControl(page, mirror);
  await mirror.click();
  await expect(mirror).toHaveAttribute('aria-pressed', 'true');
  await view.focus();
  await page.keyboard.press('k');
  await expect(host).toHaveAttribute('data-mesh-tool', 'knife');
  const rect = (await view.boundingBox())!;
  // Off the middle, top to bottom across the front face: its image is drawn too, on the other side.
  const x = rect.x + rect.width / 2 + rect.width * 0.03;
  await page.mouse.move(x, rect.y + rect.height * 0.08);
  await page.mouse.down();
  await page.mouse.move(x, rect.y + rect.height * 0.92, { steps: 6 });
  await expect(host).toHaveAttribute('data-mesh-knife-mirror', '1');
  const drawn = (await page.locator('path[data-mesh-knife-mirror]').getAttribute('d'))!.match(/[\d.]+/g)!.map(Number);
  // The image is left of the middle, the line right of it.
  expect(drawn[0]!).toBeLessThan(rect.width / 2 - rect.width * 0.01);
  await page.mouse.up();
  await expect(host).not.toHaveAttribute('data-mesh-knife-mirror', /.*/);
  await expect(message).toContainText('Couteau : 2 arête(s) ajoutée(s)');
  await expect(message).toContainText('refait de l’autre côté');
  await expect(status).toHaveAttribute('data-triangles', '20');
  // Without Symétrie X: no image drawn.
  await page.locator('[data-edit-undo]').click();
  await showMeshControl(page, mirror);
  await mirror.click();
  await page.mouse.move(x, rect.y + rect.height * 0.08);
  await page.mouse.down();
  await page.mouse.move(x, rect.y + rect.height * 0.92, { steps: 6 });
  await expect(page.locator('[data-mesh-knife-line]')).toBeVisible();
  await expect(host).not.toHaveAttribute('data-mesh-knife-mirror', /.*/);
  await page.mouse.up();
});
