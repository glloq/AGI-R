// Outils de la vue Meshs (docs/53 § 5.3–5.4) : ceux de l'éditeur de salle — cube de navigation,
// zoom et hauteur ; palette Vue / Sélection / Déplacer / Tourner / Échelle avec le gizmo des salles —
// et la barre du haut, qui montre les outils du mode et de la sélection et replie le reste dans « ⋯ ».
import { expect, test, type Locator, type Page } from '@playwright/test';
import { showMeshControl } from './helpers';
import { hooks } from './ui';

async function openMeshs(page: Page, width = 1280, height = 720) {
  await page.setViewportSize({ width, height });
  // The lighter example map (the default one is the larger Complexe, which needs more than the 5 s
  // of a local assertion to show its view): Meshs does not depend on the room.
  await page.goto('./?page=sandbox&scene=noir');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/, { timeout: 30_000 });
  await page.locator(hooks.editer).click();
  await page.locator(hooks.atelier.meshs).click();
  await expect(page.locator('[data-mesh-dock]')).toBeVisible();
}

const viewport = (page: Page) => page.locator('[data-mesh-viewport]');
const field = (page: Page, name: string) => page.locator(`[data-mesh-field="${name}"]`);

/**
 * The screen point of a handle of the gizmo: points around the view's centre are hovered (real
 * pointer events on the view) until the view reports that handle under the pointer.
 */
async function handle(page: Page, view: Locator, axis: 'x' | 'y' | 'z') {
  // The image of the current view is drawn: the gizmo and the camera are where they are seen.
  await expect(viewport(page)).not.toHaveAttribute('data-mesh-pending', /.*/);
  const found = await view.evaluate((layer, wanted) => {
    const rect = layer.getBoundingClientRect();
    const host = layer.closest<HTMLElement>('[data-mesh-viewport]')!;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    for (let radius = 16; radius <= 300; radius += 6) {
      for (let step = 0; step < 72; step++) {
        const angle = (step / 72) * Math.PI * 2;
        const x = cx + Math.cos(angle) * radius;
        const y = cy + Math.sin(angle) * radius;
        layer.dispatchEvent(new PointerEvent('pointermove', { clientX: x, clientY: y, buttons: 0, bubbles: true }));
        if (host.dataset.meshGizmo?.endsWith(`:${wanted}`)) return { x, y, dx: Math.cos(angle), dy: Math.sin(angle) };
      }
    }
    return undefined;
  }, axis);
  expect(found, `poignée ${axis} trouvée`).toBeDefined();
  return found!;
}

async function drag(page: Page, from: { x: number; y: number }, to: { x: number; y: number }, rest = 0) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) {
    await page.mouse.move(from.x + (to.x - from.x) * i / 8, from.y + (to.y - from.y) * i / 8);
    if (i === 4 && rest) await page.waitForTimeout(rest);
  }
  await page.mouse.up();
}

test('Meshs : cube de navigation, zoom et hauteur des salles, dans la vue de l’atelier', async ({ page }) => {
  await openMeshs(page);
  await showMeshControl(page, page.locator('[data-mesh-primitive="box"]'));
  await page.locator('[data-mesh-primitive="box"]').dblclick();
  const bar = viewport(page).locator('.editor-camera');
  await expect(bar).toBeVisible();
  const cube = bar.locator('[data-view-cube]');
  // « Face » : yaw 0, pitch 0. « Dessus » : the camera looks down.
  await bar.getByRole('button', { name: 'Vue de face' }).press('Enter');
  await expect(cube).toHaveAttribute('style', /rotateX\(-?0rad\) rotateY\(-?0rad\)/);
  await bar.getByRole('button', { name: 'Vue de dessus' }).press('Enter');
  await expect(cube).toHaveAttribute('style', /rotateX\(-1\.5/);
  await bar.getByRole('button', { name: 'Vue de dessous' }).press('Enter');
  await expect(cube).toHaveAttribute('style', /rotateX\(1\.5/);
  // Zoom: one step closer moves the slider up; the image follows (one frame, then rest).
  const zoom = bar.locator('[data-view-zoom]');
  const before = Number(await zoom.inputValue());
  await bar.locator('[data-view-step="zoom-in"]').click();
  await expect.poll(async () => Number(await zoom.inputValue())).toBeGreaterThan(before);
  // Height: the point looked at rises.
  const height = bar.locator('[data-view-height]');
  const low = Number(await height.inputValue());
  await bar.locator('[data-view-step="up"]').click();
  await expect.poll(async () => Number(await height.inputValue())).toBeGreaterThan(low);
  // The camera's pivot shows while it moves, then goes (one last image); then nothing is drawn.
  await page.waitForTimeout(800);
  await expect(viewport(page)).not.toHaveAttribute('data-mesh-pending', /.*/);
  const frames = await viewport(page).getAttribute('data-mesh-frames');
  await page.waitForTimeout(900);
  await expect(viewport(page)).toHaveAttribute('data-mesh-frames', frames!);
});

test('Meshs : déplacer, tourner, mettre à l’échelle au gizmo — un pas d’historique par geste', async ({ page }) => {
  await openMeshs(page);
  await showMeshControl(page, page.locator('[data-mesh-primitive="box"]'));
  await page.locator('[data-mesh-primitive="box"]').dblclick();
  const view = page.locator('[data-mesh-view]');
  await view.focus();
  await page.keyboard.press('f');
  // « Déplacer » (G): the arrows on the selection.
  await page.keyboard.press('g');
  await expect(viewport(page)).toHaveAttribute('data-mesh-tool', 'move');
  await expect(viewport(page)).toHaveAttribute('data-mesh-gizmo', 'move');
  let point = await handle(page, view, 'x');
  // The pointer rests a second on the way (or the PC is slow): still one step to undo.
  await drag(page, point, { x: point.x + point.dx * 80, y: point.y + point.dy * 80 }, 1000);
  await expect.poll(async () => Number(await field(page, 'position-0').inputValue())).toBeGreaterThan(0.05);
  expect(Number(await field(page, 'position-1').inputValue())).toBeCloseTo(0.2, 5);
  await page.locator('[data-edit-undo]').click();
  await expect(field(page, 'position-0')).toHaveValue('0');

  // « Tourner » (R): a quarter turn of the vertical ring, by steps of 15°.
  await view.focus();
  await page.keyboard.press('f');
  await page.keyboard.press('r');
  await expect(viewport(page)).toHaveAttribute('data-mesh-gizmo', 'rotate');
  point = await handle(page, view, 'y');
  const box = (await view.boundingBox())!;
  const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  // Around the centre: the pointer sweeps a quarter of the ring.
  const turned = { x: centre.x - (point.y - centre.y), y: centre.y + (point.x - centre.x) };
  await drag(page, point, turned);
  await expect.poll(async () => Math.abs(Number(await field(page, 'rotation-1').inputValue()))).toBeGreaterThan(10);
  expect(Number(await field(page, 'rotation-1').inputValue()) % 15).toBeCloseTo(0, 3);

  // « Échelle » (S): the X handle pulled outwards makes the box longer (turn undone: X is its own X).
  await page.locator('[data-edit-undo]').click();
  await expect(field(page, 'rotation-1')).toHaveValue('0');
  await view.focus();
  await page.keyboard.press('f');
  await page.keyboard.press('s');
  await expect(viewport(page)).toHaveAttribute('data-mesh-gizmo', 'scale');
  await expect(page.locator('[data-mesh-keep]')).toBeVisible();
  point = await handle(page, view, 'x');
  await drag(page, point, { x: point.x + point.dx * 60, y: point.y + point.dy * 60 });
  await expect.poll(async () => Number(await field(page, 'scale-0').inputValue())).toBeGreaterThan(1.04);
  expect(Number(await field(page, 'scale-1').inputValue())).toBe(1);
});

test('Meshs : en Configuration, l’outil « Pivot » déplace l’origine au gizmo, pas l’élément', async ({ page }) => {
  await openMeshs(page);
  await showMeshControl(page, page.locator('[data-mesh-primitive="box"]'));
  await page.locator('[data-mesh-primitive="box"]').dblclick();
  const view = page.locator('[data-mesh-view]');
  await page.locator('[data-mesh-mode="configure"]').click();
  // Mouvement: Vue and Sélection over the view, the pivot in the « Outils » pane — and G chooses it.
  await expect(page.locator('[data-mesh-view-bar] [data-mesh-action="pivot-click"]')).toBeVisible();
  await expect(page.locator('[data-mesh-view-tool="move"]')).toBeHidden();
  await view.focus();
  await page.keyboard.press('f');
  await page.keyboard.press('g');
  await expect(viewport(page)).toHaveAttribute('data-mesh-tool', 'pivot');
  await expect(viewport(page)).toHaveAttribute('data-mesh-gizmo', 'move');
  const at = page.locator('[data-mesh-fact="pivot-at"]');
  const size = page.locator('[data-mesh-fact="size"]');
  const before = (await at.textContent())!;
  const sized = (await size.textContent())!;
  const point = await handle(page, view, 'x');
  await drag(page, point, { x: point.x + point.dx * 80, y: point.y + point.dy * 80 });
  // The pivot went along X; the box itself did not move nor change size.
  await expect.poll(async () => Number((await at.textContent())!.split(' · ')[0])).toBeGreaterThan(Number(before.split(' · ')[0]) + 0.03);
  expect((await at.textContent())!.split(' · ').slice(1)).toEqual(before.split(' · ').slice(1));
  await expect(size).toHaveText(sized);
  // One step of history for the drag.
  await expect(page.locator('[data-edit-undo]')).toHaveAttribute('title', /Déplacer le pivot/);
  await page.locator('[data-edit-undo]').click();
  await expect(at).toHaveText(before);
});

test('Meshs : en Modélisation, le gizmo déplace la face choisie', async ({ page }) => {
  await openMeshs(page);
  await showMeshControl(page, page.locator('[data-mesh-primitive="box"]'));
  await page.locator('[data-mesh-primitive="box"]').dblclick();
  await page.locator('[data-mesh-mode="model"]').click();
  const view = page.locator('[data-mesh-view]');
  await view.focus();
  await page.keyboard.press('f');
  // « Dessus »: the click at the centre picks the top face.
  await page.locator('.editor-camera').getByRole('button', { name: 'Vue de dessus' }).press('Enter');
  const box = (await view.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page.locator('[data-mesh-status]')).toContainText('1 face(s)');
  await page.locator('.editor-camera').getByRole('button', { name: 'Vue de face' }).press('Enter');
  await page.locator('[data-mesh-view-tool="move"]').click();
  await expect(viewport(page)).toHaveAttribute('data-mesh-gizmo', 'move');
  const point = await handle(page, view, 'y');
  await drag(page, point, { x: point.x + point.dx * 50, y: point.y + point.dy * 50 });
  await expect(page.locator('[data-mesh-fact="size"]')).not.toHaveText('0.40 × 0.40 × 0.40 m');
  await expect(page.locator('[data-mesh-status]')).toHaveAttribute('data-triangles', '12');
  // Outside Assemblage and Modélisation the transform tools rest; Peinture starts with the brush.
  await page.locator('[data-mesh-mode="paint"]').click();
  await expect(page.locator('[data-mesh-view-tool="move"]')).toBeDisabled();
  await expect(viewport(page)).toHaveAttribute('data-mesh-tool', 'brush');
  await page.locator('[data-mesh-mode="optimize"]').click();
  await expect(viewport(page)).toHaveAttribute('data-mesh-tool', 'select');
});

test('Meshs : en Modélisation, le clic gauche déplace points, arêtes et faces, jamais la vue', async ({ page }) => {
  // greg, 2026-12-22 : la vue se déplace à la molette et au clic droit seulement.
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openMeshs(page);
  await showMeshControl(page, page.locator('[data-mesh-primitive="box"]'));
  await page.locator('[data-mesh-primitive="box"]').dblclick();
  await page.locator('[data-mesh-mode="model"]').click();
  const view = page.locator('[data-mesh-view]');
  const status = page.locator('[data-mesh-status]');
  const size = page.locator('[data-mesh-fact="size"]');
  const undo = page.locator('[data-edit-undo]');
  const element = (kind: string) => page.locator(`[data-mesh-view-bar] [data-mesh-action="element-${kind}"]`).click();
  const cube = viewport(page).locator('.editor-camera [data-view-cube]');
  const turn = () => cube.evaluate(item => (item as HTMLElement).style.transform);
  await view.focus();
  await page.keyboard.press('f');
  await page.locator('.editor-camera').getByRole('button', { name: 'Vue de face' }).press('Enter');
  await element('edge');
  await expect(viewport(page)).not.toHaveAttribute('data-mesh-pending', /.*/);
  // The right and top edges of the front face, met by a pointer leaving the centre.
  const edges = await view.evaluate(layer => {
    const rect = layer.getBoundingClientRect();
    const host = layer.closest<HTMLElement>('[data-mesh-viewport]')!;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const reach = (dx: number, dy: number) => {
      for (let k = 0; k < 400; k++) {
        layer.dispatchEvent(new PointerEvent('pointermove', { clientX: cx + dx * k, clientY: cy + dy * k, buttons: 0, bubbles: true }));
        // Lit from 12 px: a little further is still on the face, close to the edge.
        if (host.dataset.meshHoverEdge) return k + 8;
      }
      return 0;
    };
    return { cx, cy, right: reach(1, 0), top: reach(0, -1) };
  });
  expect(edges.right).toBeGreaterThan(20);
  expect(edges.top).toBeGreaterThan(20);
  const { cx, cy } = edges;
  const front = await turn();
  const corner = { x: cx + edges.right, y: cy - edges.top };
  const rest = '0.40 × 0.40 × 0.40 m';
  await expect(size).toHaveText(rest);
  /** One gesture changed the shape, not the view, and one « Annuler » takes it back. */
  const moved = async (chosen: string) => {
    await expect(status).toContainText(chosen);
    await expect(size).not.toHaveText(rest);
    expect(await turn()).toBe(front);
    await undo.click();
    await expect(size).toHaveText(rest);
  };

  // A point not chosen yet: chosen and moved by the same drag; then again, chosen.
  await element('vertex');
  await drag(page, corner, { x: corner.x + 50, y: corner.y - 40 });
  await moved('1 sommet(s)');
  await page.mouse.click(corner.x, corner.y);
  await expect(status).toContainText('1 sommet(s)');
  await drag(page, corner, { x: corner.x + 50, y: corner.y - 40 });
  await moved('1 sommet(s)');

  // An edge: Alt, it follows the pointer.
  await element('edge');
  const side = { x: cx + edges.right, y: cy };
  await page.keyboard.down('Alt');
  await drag(page, side, { x: side.x + 50, y: side.y });
  await page.keyboard.up('Alt');
  await moved('1 arête(s)');

  // A face seen from the front: its normal cannot be read on the screen, it follows the pointer.
  await element('face');
  await drag(page, { x: cx, y: cy }, { x: cx + 60, y: cy });
  await moved('1 face(s)');

  // In the empty part of the view: the selection rectangle, the view still.
  await element('vertex');
  await drag(page, { x: cx - edges.right - 50, y: cy - edges.top - 40 }, { x: cx + edges.right + 50, y: cy + edges.top + 40 });
  await expect(status).toContainText('4 sommet(s)');
  await expect(size).toHaveText(rest);
  expect(await turn()).toBe(front);
});

test('Meshs : volet gauche à onglets ; « Outils » montre tous les outils du mode, la barre de la vue garde ses réglages', async ({ page }) => {
  await openMeshs(page, 1024, 600);
  const tabOf = (view: string) => page.locator(`[data-mesh-left-tab="${view}"]`);
  const tools = page.locator('[data-mesh-tools]');
  // Assemblage opens on the library; one part of the column at a time.
  await expect(tabOf('library')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('[data-mesh-primitive="box"]')).toBeVisible();
  await expect(tools).toBeHidden();
  // The library's sub-tabs: simple objects, assemblies, animated assemblies (the kit's doors, the arm).
  await expect(page.locator('[data-mesh-type="object"]')).toHaveAttribute('aria-selected', 'true');
  await page.locator('[data-mesh-type="animated"]').click();
  await expect(page.locator('[data-mesh-section="assemblies"]')).toBeVisible();
  await expect(page.locator('[data-mesh-primitive="box"]')).toHaveCount(0);
  await page.locator('[data-mesh-type="assembly"]').click();
  await expect(page.locator('[data-mesh-filter="shapes"]')).toBeHidden();
  await page.locator('[data-mesh-type="object"]').click();
  await page.locator('[data-mesh-primitive="box"]').dblclick();
  await tabOf('tools').click();
  await expect(page.locator('[data-mesh-primitive="box"]')).toBeHidden();
  await expect(tools).toHaveAttribute('data-mesh-tools-mode', 'assemble');
  await expect(tools.locator('[data-mesh-action="duplicate-linked"]')).toBeVisible();
  await expect(page.locator('[data-mesh-view-bar] [data-mesh-action="group"]')).toBeDisabled();
  await showMeshControl(page, page.locator('[data-mesh-primitive="cylinder"]'));
  await page.locator('[data-mesh-primitive="cylinder"]').dblclick();
  await tabOf('tree').click();
  await page.locator('[data-mesh-tree] [data-mesh-node] .mesh-tree-name').first().click({ modifiers: ['Shift'] });
  await expect(page.locator('[data-mesh-view-bar] [data-mesh-action="group"]')).toBeEnabled();
  // Modélisation opens on its tools: all of them shown, none folded.
  await page.locator('[data-mesh-mode="model"]').click();
  await expect(tabOf('tools')).toHaveAttribute('aria-selected', 'true');
  await expect(tools).toHaveAttribute('data-mesh-tools-mode', 'model');
  const view = page.locator('[data-mesh-view]');
  await view.focus();
  await page.keyboard.press('f');
  const box = (await view.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(tools.locator('[data-mesh-action="extrude"]')).toBeVisible();
  await expect(tools.locator('[data-mesh-action="smooth"]')).toBeVisible();
  await tools.locator('[data-mesh-action="smooth"]').click();
  // Back in Assemblage: the tab chosen there by hand comes back.
  await page.locator('[data-mesh-mode="assemble"]').click();
  await expect(tabOf('tree')).toHaveAttribute('aria-selected', 'true');
  // « Configuration » is now « Mouvement »; « Collisions » holds the boxes, role and publication.
  await expect(page.locator('[data-mesh-mode="configure"]')).toHaveText('Mouvement');
  await page.locator('[data-mesh-mode="game"]').click();
  await expect(page.locator('[data-mesh-collider-add]')).toBeVisible();
  // The view's bar opens on the tools of the mode, then its settings, and nothing spills out of it.
  const bar = page.locator('[data-mesh-view-bar]');
  await expect(bar.locator('[data-mesh-action]')).toHaveCount(3);
  const overflow = await bar.evaluate(element => element.scrollWidth - element.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});

test('Meshs : Isoler montre les seuls éléments choisis ; Rayons X fait prendre au rectangle les points cachés', async ({ page }) => {
  await openMeshs(page, 1600, 900);
  await showMeshControl(page, page.locator('[data-mesh-primitive="box"]'));
  await page.locator('[data-mesh-primitive="box"]').dblclick();
  await showMeshControl(page, page.locator('[data-mesh-primitive="cylinder"]'));
  await page.locator('[data-mesh-primitive="cylinder"]').dblclick();
  const bar = page.locator('[data-mesh-view-bar]');
  // « Isoler » is among the first settings folded into « ⋯ » (priority 3): where it stands depends on
  // the view's width and the fonts, so it is opened from « ⋯ » when it is there.
  const isolate = async () => {
    const tool = bar.locator('[data-mesh-isolate]');
    await showMeshControl(page, tool);
    await tool.click();
  };
  // « Isoler »: only the cylinder (chosen) is drawn; again: everything.
  await isolate();
  await expect(viewport(page)).toHaveAttribute('data-mesh-isolated', '1');
  await isolate();
  await expect(viewport(page)).not.toHaveAttribute('data-mesh-isolated', /.*/);
  // Modélisation, points of the cube: a rectangle over the whole view takes the points seen …
  await showMeshControl(page, page.locator('[data-mesh-tree] [data-mesh-node] .mesh-tree-name').first());
  await page.locator('[data-mesh-tree] [data-mesh-node] .mesh-tree-name').first().click();
  await page.locator('[data-mesh-mode="model"]').click();
  await page.locator('[data-mesh-view-bar] [data-mesh-action="element-vertex"]').click();
  const view = page.locator('[data-mesh-view]');
  await view.focus();
  await page.keyboard.press('f');
  const box = (await view.boundingBox())!;
  const sweep = async () => {
    await page.keyboard.down('Shift');
    await page.mouse.move(box.x + 30, box.y + 60);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width - 90, box.y + box.height - 30, { steps: 6 });
    await page.mouse.up();
    await page.keyboard.up('Shift');
  };
  await sweep();
  const status = page.locator('[data-mesh-status]');
  await expect(status).toContainText('sommet(s)');
  const seen = Number((await status.textContent())!.match(/(\d+) sommet\(s\)/)![1]);
  expect(seen).toBeLessThan(8);
  // … with « Rayons X » (Alt + Z), the hidden ones too: the eight corners.
  await page.keyboard.press('Escape');
  await showMeshControl(page, page.locator('[data-mesh-tree] [data-mesh-node] .mesh-tree-name').first());
  await page.locator('[data-mesh-tree] [data-mesh-node] .mesh-tree-name').first().click();
  await view.focus();
  await page.keyboard.press('Alt+z');
  await expect(viewport(page)).toHaveAttribute('data-mesh-xray', 'true');
  await sweep();
  await expect(status).toContainText('8 sommet(s)');
});

test('Meshs : sélection au cercle (C, molette = rayon, Maj retire), P sépare dans un onglet, pivot en Assemblage', async ({ page }) => {
  await openMeshs(page, 1366, 768);
  await page.locator('[data-mesh-primitive="box"]').dblclick();
  // Assemblage: the « Pivot » tool and the reference point placed on a side of the box.
  await page.locator('[data-mesh-left-tab="tools"]').click();
  await expect(page.locator('[data-mesh-tools] [data-mesh-view-tool="pivot"]')).toBeVisible();
  await page.locator('[data-mesh-tool="pivot-preset"]').selectOption('bottom');
  await page.locator('[data-mesh-action="pivot-place"]').click();
  await expect(page.locator('[data-mesh-message]')).toContainText('pivot');
  // Modélisation, points: C takes the circle; the wheel grows it.
  await page.locator('[data-mesh-mode="model"]').click();
  await page.locator('[data-mesh-view-bar] [data-mesh-action="element-vertex"]').click();
  const view = page.locator('[data-mesh-view]');
  await view.focus();
  await page.keyboard.press('f');
  await page.keyboard.press('c');
  await expect(viewport(page)).toHaveAttribute('data-mesh-tool', 'circle');
  const box = (await view.boundingBox())!;
  const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await page.mouse.move(centre.x, centre.y);
  const circle = page.locator('[data-mesh-circle]');
  await expect(circle).toBeVisible();
  const before = Number(await circle.getAttribute('data-mesh-circle'));
  for (let k = 0; k < 12; k++) await page.mouse.wheel(0, -100);
  await expect.poll(async () => Number(await circle.getAttribute('data-mesh-circle'))).toBeGreaterThan(before * 3);
  // A drag over the whole cube takes its seen points; Maj + drag takes them out.
  const status = page.locator('[data-mesh-status]');
  await page.mouse.down();
  await page.mouse.move(centre.x + 10, centre.y + 5, { steps: 3 });
  await page.mouse.up();
  await expect(status).not.toContainText(' 0 sommet(s)');
  await page.keyboard.down('Shift');
  await page.mouse.down();
  await page.mouse.move(centre.x - 10, centre.y - 5, { steps: 3 });
  await page.mouse.up();
  await page.keyboard.up('Shift');
  await expect(status).toContainText(' 0 sommet(s)');
  // Échap: back to Sélection. A face chosen, then P: a new element, alone in a tab of its own.
  await page.keyboard.press('Escape');
  await expect(viewport(page)).toHaveAttribute('data-mesh-tool', 'select');
  await page.locator('[data-mesh-view-bar] [data-mesh-action="element-face"]').click();
  await page.mouse.click(centre.x, centre.y);
  await expect(status).toContainText('1 face(s)');
  await view.focus();
  await page.keyboard.press('p');
  await expect(page.locator('[data-mesh-tab]')).toHaveCount(2);
  await expect(page.locator('[data-mesh-title]')).toContainText('(séparé)');
  await expect(page.locator('[data-mesh-apply-piece]')).toBeVisible();
});

test('Meshs : Maj + D duplique la face choisie qui suit la souris ; Ctrl + C / Ctrl + V la collent', async ({ page }) => {
  await openMeshs(page, 1366, 768);
  await showMeshControl(page, page.locator('[data-mesh-primitive="box"]'));
  await page.locator('[data-mesh-primitive="box"]').dblclick();
  await page.locator('[data-mesh-mode="model"]').click();
  const view = page.locator('[data-mesh-view]');
  await view.focus();
  await page.keyboard.press('f');
  await page.locator('.editor-camera').getByRole('button', { name: 'Vue de dessus' }).press('Enter');
  const box = (await view.boundingBox())!;
  const centre = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  const status = page.locator('[data-mesh-status]');
  await page.mouse.click(centre.x, centre.y);
  await expect(status).toContainText('1 face(s)');
  await expect(status).toHaveAttribute('data-triangles', '12');
  // Maj + D: the copy is made and follows the pointer; a click drops it.
  await view.focus();
  await page.keyboard.press('Shift+D');
  await expect(viewport(page)).toHaveAttribute('data-mesh-grab', '');
  await expect(status).toHaveAttribute('data-triangles', '14');
  await page.mouse.move(centre.x + 40, centre.y, { steps: 4 });
  await page.mouse.move(centre.x + 120, centre.y, { steps: 4 });
  await page.mouse.click(centre.x + 120, centre.y);
  await expect(viewport(page)).not.toHaveAttribute('data-mesh-grab', /.*/);
  await expect(page.locator('[data-mesh-message]')).toContainText('Copie posée');
  await expect(page.locator('[data-mesh-fact="size"]')).not.toHaveText('0.40 × 0.40 × 0.40 m');
  // Ctrl + C, Ctrl + V: pasted at its place, following the pointer; Échap leaves it there.
  await view.focus();
  await page.keyboard.press('Control+c');
  await expect(page.locator('[data-mesh-message]')).toContainText('copiée');
  await page.keyboard.press('Control+v');
  await expect(viewport(page)).toHaveAttribute('data-mesh-grab', '');
  await page.keyboard.press('Escape');
  await expect(viewport(page)).not.toHaveAttribute('data-mesh-grab', /.*/);
  await expect(status).toHaveAttribute('data-triangles', '16');
  // The buttons of the tools pane do the same.
  await page.locator('[data-mesh-left-tab="tools"]').click();
  await expect(page.locator('[data-mesh-tools] [data-mesh-action="paste"]')).toBeVisible();
  await expect(page.locator('[data-mesh-tools] [data-mesh-action="duplicate-elements"]')).toBeVisible();
});

test('Meshs : la barre de la vue, dans l’ordre — point / arête / face, ortho, repère, grille, cadrer, rayons X, affichage', async ({ page }) => {
  await openMeshs(page, 1366, 768);
  await page.locator('[data-mesh-primitive="box"]').dblclick();
  const bar = page.locator('[data-mesh-view-bar]');
  const host = viewport(page);
  await page.locator('[data-mesh-mode="model"]').click();
  // From the left edge, in the order asked for (greg, 2026-12-22).
  const order = ['[data-mesh-action="element-vertex"]', '[data-mesh-action="element-edge"]', '[data-mesh-action="element-face"]', '[data-mesh-ortho]', '[data-mesh-pivot]',
    '[data-mesh-grid]', '[data-mesh-frame]', '[data-mesh-xray]', '[data-mesh-display-of="solid"]', '[data-mesh-display-of="wire"]', '[data-mesh-display-of="checker"]', '[data-mesh-display-of="normals"]'];
  const lefts: number[] = [];
  for (const selector of order) lefts.push((await bar.locator(selector).boundingBox())!.x);
  expect(lefts).toEqual([...lefts].sort((a, b) => a - b));
  expect(lefts[0]! - (await bar.boundingBox())!.x).toBeLessThan(20);
  await bar.locator('[data-mesh-action="element-edge"]').click();
  await expect(bar.locator('[data-mesh-action="element-edge"]')).toHaveAttribute('aria-pressed', 'true');
  // The column over the view keeps the usual five; the mode's own tools are in the bar.
  const shown = (where: string) => page.locator(`${where} [data-mesh-view-tool]:visible`).evaluateAll(items => items.map(item => (item as HTMLElement).dataset.meshViewTool));
  expect(await shown('.mesh-view-tools')).toEqual(['view', 'select', 'move', 'rotate', 'scale']);
  expect(await shown('[data-mesh-view-bar]')).toEqual(['circle', 'knife', 'loopcut']);
  expect(await shown('[data-mesh-tools]')).toEqual(['pivot']);
  // Projection and display: one display at a time.
  await bar.locator('[data-mesh-ortho]').click();
  await expect(host).toHaveAttribute('data-mesh-projection', 'ortho');
  for (const mode of ['wire', 'normals', 'checker', 'solid']) {
    await bar.locator(`[data-mesh-display-of="${mode}"]`).click();
    await expect(host).toHaveAttribute('data-mesh-display-mode', mode);
    await expect(bar.locator('[data-mesh-display-of][aria-pressed="true"]')).toHaveCount(1);
  }
  // The start of the bar follows the work; the view's settings stay.
  const lead = async (mode: string) => {
    await page.locator(`[data-mesh-mode="${mode}"]`).click();
    await expect(bar.locator('[data-mesh-ortho]')).toBeVisible();
    return bar.locator('[data-mesh-lead] button:visible').evaluateAll(items => items.map(item => (item as HTMLElement).dataset.meshAction ?? (item as HTMLElement).dataset.meshViewTool));
  };
  expect(await lead('assemble')).toEqual(['duplicate', 'group', 'drop', 'remove']);
  expect(await lead('optimize')).toEqual(['element-vertex', 'element-face', 'protect', 'unprotect', 'clean']);
  expect(await lead('configure')).toEqual(['part-make-turn', 'part-make-slide', 'pivot-click', 'parts-rest']);
  expect(await lead('paint')).toEqual(['paint-vertex', 'paint-face', 'paint-object', 'circle', 'brush', 'fill', 'pipette']);
  // UV: an option of Apparence, folded; opened, the squares show, closed (or left), the game's look.
  await expect(page.locator('[data-mesh-mode="uv"]')).toHaveCount(0);
  await expect(page.locator('[data-mesh-action="uv-box"]')).toHaveCount(0);
  await page.locator('[data-mesh-uv] > summary').click();
  await expect(host).toHaveAttribute('data-mesh-display-mode', 'checker');
  await page.locator('[data-mesh-action="uv-box"]').click();
  await expect(page.locator('[data-mesh-uv] [data-mesh-fact="uv-missing"]')).toContainText(': 0');
  // Collisions: a box around the cube, scaled with the usual tools; the cube itself does not move.
  expect(await lead('game')).toEqual(['collider-add', 'collider-only', 'collider-remove']);
  await expect(host).toHaveAttribute('data-mesh-display-mode', 'solid');
  await expect(page.locator('[data-mesh-mode="game"]')).toHaveText('Collisions');
  await bar.locator('[data-mesh-action="collider-add"]').click();
  await page.locator('[data-mesh-view-tool="scale"]').click();
  await expect(host).toHaveAttribute('data-mesh-gizmo', 'scale');
  await bar.locator('[data-mesh-action="collider-only"]').click();
  await expect(host).toHaveAttribute('data-mesh-colliders-only', 'true');
  await bar.locator('[data-mesh-action="collider-remove"]').click();
  await expect(host).toHaveAttribute('data-mesh-gizmo', 'off');
  await page.locator('[data-mesh-mode="assemble"]').click();
  await expect(host).toHaveAttribute('data-mesh-colliders-only', 'false');
});
