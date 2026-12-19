// AGI-R Studio : une seule interface pour construire, configurer et tester.
import { expect, test, type Page } from '@playwright/test';
import { approachPrompt, editorAction, editorTool, entityCount, fixtureRoom, frameSelection, openFiles, openTestRoom, readLevelFile, ROOM_SCHEMA_VERSION, selectEntity, setProfile } from './helpers';

/** The room as it is (edited or not), from « Exporter » in the header. */
async function downloadRoom(page: Page) {
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Exporter la scène' });
  await dialog.getByRole('button', { name: 'Exporter le niveau' }).click();
  await dialog.getByRole('button', { name: 'Fermer' }).click();
  const { readFileSync } = await import('node:fs');
  return JSON.parse(readFileSync((await (await pending).path())!, 'utf8'));
}

test('crée une salle depuis un modèle, y glisse des éléments du catalogue et peint une face', async ({ page }) => {
  await page.goto('./?page=studio&scene=noir');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('button', { name: 'Nouvelle scène' }).click();
  await page.locator('[data-new-template]').evaluate(details => { (details as HTMLDetailsElement).open = true; });
  await page.getByLabel(/^Modèle de salle/).selectOption('empty');
  await page.getByLabel('Largeur (m)').fill('4');
  await page.getByRole('button', { name: 'Créer et éditer' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Salle vide');
  await expect(page.locator('[data-sandbox-editor]')).toBeVisible();
  // Plan view: the screen maps the floor, whatever the editor camera was.
  await page.locator('[data-view="plan"]').click();
  const box = (await canvas.boundingBox())!;
  // A crate dropped on the floor lands on it, aligned on the grid.
  await page.getByLabel('Rechercher', { exact: true }).fill('caisse');
  await page.locator('[data-catalog-item="kit:cargo-crate"]').dragTo(canvas, { targetPosition: { x: box.width * 0.5, y: box.height * 0.8 } });
  await expect(canvas).toHaveAttribute('data-edit-selection', 'cargo-crate-1');
  // A ceiling light dropped on the floor goes to the ceiling straight above (lot LAMPES-1: the
  // editor hides the ceilings, greg 2026-12-18).
  await page.getByLabel('Rechercher', { exact: true }).fill('plafonnier');
  await page.locator('[data-catalog-item="ceiling-light"]').dragTo(canvas, { targetPosition: { x: box.width * 0.5, y: box.height * 0.85 } });
  await expect(canvas).toHaveAttribute('data-edit-selection', 'ceiling-light-1');
  // Materials are not in the catalogue: they are settings of the selection, in the inspector.
  await page.getByLabel('Rechercher', { exact: true }).fill('carrelage');
  await expect(page.locator('[data-catalog-item^="material:"]')).toHaveCount(0);
  // Clicking the floor selects it with its top face; a tile paints that face only.
  await page.getByRole('button', { name: 'Sélection', exact: true }).click();
  await canvas.click({ position: { x: box.width * 0.45, y: box.height * 0.65 } });
  await expect(canvas).toHaveAttribute('data-edit-selection', 'floor');
  await expect(page.locator('[data-surface-face]')).toHaveValue('top');
  await page.locator('.image-picker[data-picker="surface-material"] button[data-value="tiles"]').click();
  const room = await downloadRoom(page);
  const crate = room.entities.find((entity: { id: string }) => entity.id === 'cargo-crate-1');
  expect(crate.position[1]).toBeCloseTo(0.25, 2);
  // On the grid of the bar over the view (5 cm by default).
  expect(Math.abs(crate.position[0] / 0.05 - Math.round(crate.position[0] / 0.05))).toBeLessThan(1e-6);
  const floor = room.entities.find((entity: { id: string }) => entity.id === 'floor');
  expect(floor.surface.faces.top.material).toBe('tiles');
  expect(floor.surface.material).toBe('concrete');
  // The ceiling light hangs under the ceiling, its top against it.
  const lamp = room.entities.find((entity: { id: string }) => entity.id === 'ceiling-light-1');
  const ceiling = room.entities.find((entity: { id: string }) => entity.id === 'ceiling');
  expect(lamp.position[1] + lamp.size[1] / 2).toBeCloseTo(ceiling.position[1] - ceiling.size[1] / 2, 2);
});

test('vise une cible avec le spot, place le départ du robot, puis joue la salle', async ({ page }) => {
  await page.goto('./?page=studio&scene=noir');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('button', { name: 'Nouvelle scène' }).click();
  await page.locator('[data-new-template]').evaluate(details => { (details as HTMLDetailsElement).open = true; });
  await page.getByLabel(/^Modèle de salle/).selectOption('optics-lab');
  await page.getByRole('button', { name: 'Créer et éditer' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Laboratoire optique');
  const before = await downloadRoom(page);
  const yaw = before.entities.find((entity: { id: string }) => entity.id === 'spot').mechanism.yaw;
  await selectEntity(page, 'spot');
  await page.getByRole('button', { name: 'Viser une cible' }).click();
  await expect(canvas).toHaveAttribute('data-studio-tool', 'aim');
  // Plan view: the screen maps the floor, whatever the editor camera was.
  await page.locator('[data-view="plan"]').click();
  const box = (await canvas.boundingBox())!;
  await canvas.click({ position: { x: box.width * 0.5, y: box.height * 0.6 } });
  await expect(canvas).not.toHaveAttribute('data-studio-tool', 'aim');
  // The robot's row of the scene tree opens its settings; « Placer le départ » arms the start.
  await page.getByRole('tab', { name: 'Arborescence' }).click();
  await page.locator('[data-tree-item="robot"] > .scene-tree-row').click();
  await page.locator('[data-robot-settings] [data-robot-place]').click();
  await expect(canvas).toHaveAttribute('data-studio-tool', 'spawn');
  await canvas.click({ position: { x: box.width * 0.35, y: box.height * 0.7 } });
  const after = await downloadRoom(page);
  expect(after.entities.find((entity: { id: string }) => entity.id === 'spot').mechanism.yaw).not.toBeCloseTo(yaw, 3);
  expect(after.spawn).not.toEqual(before.spawn);
  await page.getByRole('button', { name: 'Tester' }).click();
  await expect(page.locator('[data-sandbox-editor]')).toBeHidden();
  await expect.poll(async () => (await canvas.getAttribute('data-robot-position'))!.split(',').map(Number).slice(0, 1)[0])
    .toBeCloseTo(after.spawn[0], 1);
});

test('en jeu, seule la vue reste ; en édition, les panneaux se masquent et la vue garde la place libérée', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/switch'));
  const stage = page.locator('.stage');
  await expect(page.locator('canvas[data-robot-model]')).toBeVisible();
  // Play: no catalogue, no inspector, no edit-only buttons; the view takes the width.
  await expect(page.locator('[data-panel="left"]')).toBeHidden();
  await expect(page.locator('[data-panel="right"]')).toBeHidden();
  await expect(page.getByRole('button', { name: 'Catalogue', exact: true })).toBeHidden();
  const playWidth = (await stage.boundingBox())!.width;
  await page.getByRole('button', { name: 'Éditer' }).click();
  await expect(page.locator('[data-panel="left"]')).toBeVisible();
  const wide = (await stage.boundingBox())!.width;
  expect(wide).toBeLessThan(playWidth - 300);
  await page.getByRole('button', { name: 'Catalogue', exact: true }).click();
  await page.getByRole('button', { name: 'Inspecteur', exact: true }).click();
  await expect(page.locator('[data-panel="left"]')).toBeHidden();
  await expect.poll(async () => (await stage.boundingBox())!.width).toBeGreaterThan(wide + 300);
  await page.reload();
  await page.getByRole('button', { name: 'Éditer' }).click();
  await expect(page.locator('[data-panel="left"]')).toBeHidden();
  await page.getByRole('button', { name: 'Catalogue', exact: true }).click();
  await expect(page.locator('[data-panel="left"]')).toBeVisible();
});

test('le catalogue montre des vignettes ; un tableau au mur se règle par images dans le panneau ; la salle se redimensionne', async ({ page }) => {
  await page.goto('./?page=studio&scene=noir');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('button', { name: 'Nouvelle scène' }).click();
  await page.locator('[data-new-template]').evaluate(details => { (details as HTMLDetailsElement).open = true; });
  await page.getByLabel(/^Modèle de salle/).selectOption('empty');
  await page.getByRole('button', { name: 'Créer et éditer' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Salle vide');
  await expect(page.locator('[data-catalog-item="kit:table"] img')).toHaveAttribute('src', /^data:image\/png/, { timeout: 20_000 });
  // Front view: the north wall faces the camera (the near wall is cut away).
  await page.locator('[data-view="front"]').click();
  const box = (await canvas.boundingBox())!;
  await page.getByLabel('Rechercher', { exact: true }).fill('tableau');
  await page.locator('[data-catalog-item="painting"]').dragTo(canvas, { targetPosition: { x: box.width * 0.5, y: box.height * 0.4 } });
  await expect(canvas).toHaveAttribute('data-edit-selection', 'painting-1');
  // The right panel adapts to the selection: a display's content is its appearance (artwork pictures).
  const settings = page.locator('[data-object-settings]');
  await page.locator('.image-picker[data-picker="decal-artwork"] button[data-value="map"]').click();
  // With nothing selected, the panel sums up the room and opens « Réglages niveau ».
  await selectEntity(page, '');
  await settings.getByRole('button', { name: 'Réglages du niveau…' }).click();
  const level = page.getByRole('dialog', { name: /^Réglages du niveau/ });
  await level.getByRole('tab', { name: 'Général' }).click();
  await level.getByLabel('Largeur (m)').fill('8');
  await level.getByRole('button', { name: 'Redimensionner' }).click();
  await level.getByRole('button', { name: 'Fermer' }).click();
  const room = await downloadRoom(page);
  const painting = room.entities.find((entity: { id: string }) => entity.id === 'painting-1');
  expect(painting.mechanism.artwork).toBe('map');
  const east = room.entities.find((entity: { id: string }) => entity.id === 'east');
  expect(2 * east.position[0] - east.size[0]).toBeCloseTo(8, 3);
});

test('sélection multiple : Maj+clic, duplication et suppression du groupe ; verrouiller empêche la sélection dans la vue', async ({ page }) => {
  await page.goto('./?page=studio&scene=noir');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('button', { name: 'Nouvelle scène' }).click();
  await page.locator('[data-new-template]').evaluate(details => { (details as HTMLDetailsElement).open = true; });
  await page.getByLabel(/^Modèle de salle/).selectOption('empty');
  await page.getByRole('button', { name: 'Créer et éditer' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Salle vide');
  // Plan view: the screen maps the floor, whatever the editor camera was.
  await page.locator('[data-view="plan"]').click();
  const box = (await canvas.boundingBox())!;
  await page.getByLabel('Rechercher', { exact: true }).fill('caisse');
  const crate = page.locator('[data-catalog-item="kit:cargo-crate"]');
  await crate.dragTo(canvas, { targetPosition: { x: box.width * 0.3, y: box.height * 0.8 } });
  await expect(canvas).toHaveAttribute('data-edit-selection', 'cargo-crate-1');
  await crate.dragTo(canvas, { targetPosition: { x: box.width * 0.7, y: box.height * 0.8 } });
  await expect(canvas).toHaveAttribute('data-edit-selection', 'cargo-crate-2');
  // Screen anchor of crate 2, then make crate 1 the main selection and Shift+click crate 2.
  const anchor = async () => {
    let previous = '';
    await expect.poll(async () => {
      const now = await canvas.getAttribute('data-edit-anchor') ?? '';
      const stable = now === previous && /^\d+,\d+$/.test(now);
      previous = now;
      return stable;
    }, { intervals: [700], timeout: 15_000 }).toBe(true);
    return previous.split(',').map(Number) as [number, number];
  };
  const [x2, y2] = await anchor();
  await selectEntity(page, 'cargo-crate-1');
  // « Sélection »: a click in the view chooses (the default « Vue » only navigates).
  await editorTool(page, 'Sélection');
  await page.keyboard.down('Shift');
  await page.mouse.click(x2, y2);
  await page.keyboard.up('Shift');
  await expect(canvas).toHaveAttribute('data-edit-group', '2');
  // Copier, Coller: the copies of both crates, selected together.
  await editorAction(page, 'Copier');
  await editorAction(page, 'Coller');
  await expect(canvas).toHaveAttribute('data-edit-group', '2');
  await expect(canvas).toHaveAttribute('data-edit-selection', /-copy-1$/);
  expect(await entityCount(page, 'cargo-crate-2-copy-1')).toBe(1);
  await canvas.focus();
  await page.keyboard.press('Delete');
  expect(await entityCount(page, 'cargo-crate-1-copy')).toBe(0);
  expect(await entityCount(page, 'cargo-crate-2-copy-1')).toBe(0);
  // Lock crate 2 (L): a click on it no longer selects it.
  await selectEntity(page, 'cargo-crate-2');
  await canvas.focus();
  await page.keyboard.press('l');
  await selectEntity(page, '');
  await page.mouse.click(x2, y2);
  await expect(canvas).not.toHaveAttribute('data-edit-selection', 'cargo-crate-2');
});

test('exporte la salle en JSON puis la rouvre en édition depuis les fenêtres de fichier de l’en-tête', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/materials'));
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  const exporting = await openFiles(page, 'Exporter');
  const pending = page.waitForEvent('download');
  await exporting.getByRole('button', { name: 'Exporter le niveau' }).click();
  await exporting.getByRole('button', { name: 'Fermer' }).click();
  const { readFileSync } = await import('node:fs');
  const text = readFileSync((await (await pending).path())!, 'utf8');
  // « materials » is now a station of the « Lumières et marquages » room.
  expect(JSON.parse(text).id).toBe('presentation-lights');
  await page.getByLabel('Ouvrir un fichier de niveau').setInputFiles({ name: 'salle.json', mimeType: 'application/json', buffer: Buffer.from(text) });
  await expect(page.locator('[data-sandbox-editor]')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Lumières et marquages');
  await page.getByLabel('Ouvrir un fichier de niveau').setInputFiles({ name: 'cassee.json', mimeType: 'application/json', buffer: Buffer.from('{"schemaVersion":999}') });
  await expect(page.locator('[data-edit-status]')).toContainText(/schemaVersion|version/i);
});

test('choisit le modèle de salle et le matériau d’une face par leur image', async ({ page }) => {
  await page.goto('./?page=studio&scene=noir');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('button', { name: 'Nouvelle scène' }).click();
  await page.locator('[data-new-template]').evaluate(details => { (details as HTMLDetailsElement).open = true; });
  // Every room model has a 3D thumbnail; clicking it selects the model.
  await expect(page.locator('.image-picker-large img')).toHaveCount(8, { timeout: 30_000 });
  await page.locator('.image-picker-large button[data-value="office"]').click();
  await expect(page.getByLabel(/^Modèle de salle/)).toHaveValue('office');
  await page.getByRole('button', { name: 'Créer et éditer' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Bureau');
  await selectEntity(page, 'floor');
  // A material tile applies at once, with its pattern rotation kept in the document.
  await page.locator('[data-sandbox-editor]').getByLabel('Rotation du motif').selectOption('90');
  await page.locator('.image-picker[data-picker="surface-material"] button[data-value="marble"]').click();
  const room = await downloadRoom(page);
  const floor = room.entities.find((entity: { id: string }) => entity.id === 'floor');
  expect(floor.surface.material).toBe('marble');
  expect(floor.surface.rotation).toBe(90);
  expect(room.entities.some((entity: { model?: string }) => entity.model === 'desk')).toBe(true);
});

test('relie un signal en cliquant le récepteur dans la vue', async ({ page }) => {
  await page.goto('./?page=studio&scene=noir');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('button', { name: 'Nouvelle scène' }).click();
  await page.locator('[data-new-template]').evaluate(details => { (details as HTMLDetailsElement).open = true; });
  await page.getByLabel(/^Modèle de salle/).selectOption('optics-lab');
  await page.getByRole('button', { name: 'Créer et éditer' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Laboratoire optique');
  const panel = page.locator('[data-sandbox-editor]');
  // Remove the model's receiver → indicator link (« Câblage de la salle », nothing selected), then draw it again in the view.
  await panel.getByText(/^Liens du niveau/).click();
  await panel.locator('[data-room-wiring]').getByRole('button', { name: /^Déconnecter/ }).click();
  expect((await downloadRoom(page)).links).toEqual([]);
  await selectEntity(page, 'indicator');
  await frameSelection(page);
  let previous = '';
  await expect.poll(async () => {
    const now = await canvas.getAttribute('data-edit-anchor') ?? '';
    const stable = now === previous && /^\d+,\d+$/.test(now);
    previous = now;
    return stable;
  }, { intervals: [700], timeout: 15_000 }).toBe(true);
  const [x, y] = previous.split(',').map(Number) as [number, number];
  // A lamp emits nothing: the tool refuses to start from it.
  await page.getByRole('button', { name: 'Relier dans la vue' }).click();
  await expect(panel.locator('[data-edit-message]')).toContainText('émet un signal');
  await selectEntity(page, 'receiver');
  await page.getByRole('button', { name: 'Relier dans la vue' }).click();
  await expect(canvas).toHaveAttribute('data-studio-tool', 'link');
  await page.mouse.click(x, y);
  await expect(panel.locator('[data-edit-message]')).toContainText('Relié');
  expect((await downloadRoom(page)).links).toEqual([{ from: 'receiver', to: 'indicator', input: 'in' }]);
});

test('repère de rotation de la caméra d’édition : montré pendant le mouvement, masquable depuis la barre du haut', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/reveil'));
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('button', { name: 'Éditer' }).click();
  const top = page.getByRole('toolbar', { name: 'Réglages et actions de l’éditeur' });
  const toggle = top.getByRole('button', { name: 'Pivot de la caméra' });
  // First control of the bar, on by default.
  await expect(top.locator('button, select').first()).toHaveAttribute('data-edit-pivot', '');
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  // At rest the view is clean; turning the camera shows the pivot, which goes a second later.
  await expect(canvas).toHaveAttribute('data-edit-pivot', 'hidden', { timeout: 4000 });
  const box = (await canvas.boundingBox())!;
  const drag = async () => {
    await page.mouse.move(box.x + box.width * 0.3, box.y + box.height * 0.8);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.45, box.y + box.height * 0.75, { steps: 8 });
  };
  await drag();
  await expect(canvas).toHaveAttribute('data-edit-pivot', 'shown');
  await page.mouse.up();
  await expect(canvas).toHaveAttribute('data-edit-pivot', 'hidden', { timeout: 4000 });
  // Turned off: no pivot while the camera moves, and the choice is kept by the browser.
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  const pitch = await canvas.getAttribute('data-orbit-pitch');
  await drag();
  await expect(canvas).not.toHaveAttribute('data-orbit-pitch', pitch!);
  await page.waitForTimeout(300);
  await expect(canvas).toHaveAttribute('data-edit-pivot', 'hidden');
  await page.mouse.up();
  await page.reload();
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('button', { name: 'Éditer' }).click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
});

test('caméra d’édition : cube de vue, curseurs du zoom et de la hauteur, déplacement au clic droit et au clavier, murs masqués', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/reveil'));
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('button', { name: 'Éditer' }).click();
  const bar = page.getByRole('toolbar', { name: 'Vue de l’éditeur' });
  await expect(bar).toBeVisible();
  // Overview from outside: the near walls are cut away instead of blocking the camera.
  await expect.poll(async () => Number(await canvas.getAttribute('data-edit-cutaway'))).toBeGreaterThan(0);
  await bar.getByRole('button', { name: 'Dessus', exact: true }).click();
  await expect.poll(async () => Number(await canvas.getAttribute('data-orbit-distance'))).toBeGreaterThan(5);
  // The navigation cube turns with the camera: from above, its top face is towards the viewer.
  await expect(bar.locator('[data-view-cube]')).toHaveAttribute('style', /rotateX\(-1\.5/);
  // Only the cube, the zoom (left) and the camera height (right): no row of buttons under it.
  await expect(bar.getByRole('button', { name: 'Tourner la vue à droite' })).toHaveCount(0);
  // Dragging the cube turns the view around the point looked at.
  const yaw = async () => Number(await canvas.getAttribute('data-orbit-yaw'));
  const yawBefore = await yaw();
  const cube = (await bar.locator('.view-cube-wrap').boundingBox())!;
  await page.mouse.move(cube.x + cube.width / 2, cube.y + cube.height / 2);
  await page.mouse.down();
  await page.mouse.move(cube.x + cube.width / 2 + 60, cube.y + cube.height / 2, { steps: 6 });
  await page.mouse.up();
  await expect.poll(yaw).toBeLessThan(yawBefore - 0.3);
  // The zoom slider brings the camera closer upwards: at its top, the closest view. Its range
  // follows the room: at its bottom, the camera sees the whole room, well short of the 60 m limit.
  const zoom = bar.getByLabel('Zoom', { exact: true });
  const distance = async () => Number(await canvas.getAttribute('data-orbit-distance'));
  await zoom.fill('1');
  await expect.poll(distance).toBeLessThan(0.5);
  await zoom.fill('0');
  await expect.poll(distance).toBeGreaterThan(5);
  await expect.poll(distance).toBeLessThan(30);
  // The + / − buttons zoom without the slider, and move the slider with the view.
  const far = await distance();
  await bar.getByRole('button', { name: 'Rapprocher' }).click();
  await expect.poll(distance).toBeCloseTo(far / 1.25, 1);
  await expect.poll(async () => Number(await zoom.inputValue())).toBeGreaterThan(0);
  await bar.getByRole('button', { name: 'Éloigner' }).click();
  await expect.poll(distance).toBeCloseTo(far, 1);
  const cameraHeight = bar.getByLabel('Hauteur de la caméra');
  await expect(cameraHeight).toBeVisible();
  const lifted = Number(await cameraHeight.inputValue());
  await bar.getByRole('button', { name: 'Monter la caméra' }).click();
  await expect.poll(async () => Number(await cameraHeight.inputValue())).toBeGreaterThan(lifted);
  await bar.getByRole('button', { name: 'Descendre la caméra' }).click();
  await expect.poll(async () => Number(await cameraHeight.inputValue())).toBeCloseTo(lifted, 1);
  // Right drag and arrow keys slide the view: the selection anchor moves on screen.
  await selectEntity(page, 'etabli');
  const anchor = async () => {
    let previous = '';
    await expect.poll(async () => {
      const now = await canvas.getAttribute('data-edit-anchor') ?? '';
      const stable = now === previous && /^-?\d+,-?\d+$/.test(now);
      previous = now;
      return stable;
    }, { intervals: [700], timeout: 15_000 }).toBe(true);
    return previous.split(',').map(Number) as [number, number];
  };
  const before = await anchor();
  const box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 3);
  await page.mouse.down({ button: 'right' });
  await page.mouse.move(box.x + box.width / 2 + 120, box.y + box.height / 3, { steps: 6 });
  await page.mouse.up({ button: 'right' });
  const dragged = await anchor();
  expect(dragged[0] - before[0]).toBeGreaterThan(60);
  await canvas.focus();
  // With a selection, arrows nudge it; Z (W on QWERTY) always slides the view.
  for (let i = 0; i < 4; i++) await page.keyboard.press('KeyW');
  const moved = await anchor();
  expect(moved[1] - dragged[1]).toBeGreaterThan(20);
  // Play: back to the third-person camera behind R-01.
  await page.getByRole('button', { name: 'Tester' }).click();
  await expect(bar).toBeHidden();
  await expect.poll(async () => Number(await canvas.getAttribute('data-orbit-distance'))).toBeLessThan(1.2);
});

test('panneau droit contextuel : interaction, lumière et ambiance de la salle', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/bureaux'));
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('button', { name: 'Éditer' }).click();
  const settings = page.locator('[data-object-settings]');
  // Room: a summary, and its ambience one click away in « Réglages niveau ».
  await expect(settings.getByRole('heading', { name: /Niveau/ }).first()).toBeVisible();
  await settings.getByRole('button', { name: 'Réglages du niveau…' }).click();
  const level = page.getByRole('dialog', { name: /^Réglages du niveau/ });
  await level.getByRole('tab', { name: 'Ambiance' }).click();
  await level.getByLabel('Lumière ambiante').fill('1.2');
  await level.getByLabel('Lumière ambiante').dispatchEvent('change');
  await level.getByRole('button', { name: 'Fermer' }).click();
  // A switch, a door, an object to collect and its socket: their own sections, in plain words.
  await selectEntity(page, 'interrupteur');
  await expect(settings.getByRole('heading', { name: 'Interrupteur' })).toBeVisible();
  await settings.getByLabel('Allumé au départ').check();
  await selectEntity(page, 'cle');
  await expect(settings.getByRole('heading', { name: 'Objet à collecter' })).toBeVisible();
  await expect(settings).toContainText('S’utilise dans');
  // A door of the 2D plan (the storeroom's, opened by a reaction).
  await selectEntity(page, 'plan-door-porte-reserve');
  await expect(settings.getByRole('heading', { name: 'Porte', exact: true })).toBeVisible();
  // Its kind and look in pictures (ADR 0084): a room behind, so the five kinds.
  await expect(settings.getByRole('heading', { name: 'Portes et ouvertures' })).toBeVisible();
  await expect(settings.locator('[data-inspector-door-picker] [data-opening-kind]')).toHaveCount(5);
  await expect(settings.getByRole('combobox', { name: /^Ouverture/ })).toHaveValue('east');
  await settings.getByRole('combobox', { name: /^Ouverture/ }).selectOption('up');
  // A light shows its lighting section.
  await selectEntity(page, 'plan-light-couloir-1');
  await expect(settings.getByRole('heading', { name: 'Éclairage' })).toBeVisible();
  const room = await downloadRoom(page);
  expect(room.lighting.ambient).toBeCloseTo(1.2, 3);
  expect(room.entities.find((item: { id: string }) => item.id === 'interrupteur').mechanism.initial).toBe(true);
  const travel = room.entities.find((item: { id: string }) => item.id === 'plan-door-porte-reserve').mechanism.travel;
  expect(travel[0]).toBe(0);
  expect(travel[1]).toBeGreaterThan(0.5);
});

test('vue du robot : cadre photo, photo au format du cadre, angle de projection réglable', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/materials'));
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await canvas.focus();
  const frame = page.locator('.photo-frame');
  await expect(frame).toBeHidden();
  await page.keyboard.press('KeyQ');
  await expect(canvas).toHaveAttribute('data-view-mode', 'robot');
  await expect(frame).toBeVisible();
  const box = (await frame.boundingBox())!;
  expect(box.width / box.height).toBeCloseTo(4 / 3, 1);
  await page.keyboard.press('KeyE');
  await expect(canvas).not.toHaveAttribute('data-photos', '0');
  await page.keyboard.press('KeyQ');
  await expect(frame).toBeHidden();
  await page.keyboard.press('KeyP');
  await expect(canvas).toHaveAttribute('data-projection', 'visible');
  const before = Number(await canvas.getAttribute('data-projection-width'));
  for (let i = 0; i < 3; i++) await page.keyboard.press('PageUp');
  await expect.poll(async () => Number(await canvas.getAttribute('data-projection-width'))).toBeGreaterThan(before * 1.3);
  await expect(page.locator('[data-status]')).toContainText('angle');
});

test('un clic sur une face la choisit dans « Apparence » et son matériau change aussitôt', async ({ page }) => {
  await page.goto('./?page=studio&scene=noir');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  // An empty room: in front view the north wall fills the middle of the view.
  await page.getByRole('button', { name: 'Nouvelle scène' }).click();
  await page.locator('[data-new-template]').evaluate(details => { (details as HTMLDetailsElement).open = true; });
  await page.getByLabel(/^Modèle de salle/).selectOption('empty');
  await page.getByRole('button', { name: 'Créer et éditer' }).click();
  await expect(page.locator('[data-sandbox-editor]')).toBeVisible();
  await page.locator('[data-view="front"]').click();
  await editorTool(page, 'Sélection');
  // Front view: the north wall faces the camera; its inner face is the south one. The canvas is
  // measured at each try: the edit panels may still be resizing it right after « Créer et éditer ».
  await expect.poll(async () => {
    const box = (await canvas.boundingBox())!;
    await canvas.click({ position: { x: box.width * 0.5, y: box.height * 0.45 } });
    return canvas.getAttribute('data-edit-selection');
  }, { timeout: 15_000 }).toBe('north');
  await expect(page.locator('[data-surface-face]')).toHaveValue('south');
  await page.locator('.image-picker[data-picker="surface-material"] button[data-value="wallpaper"]').click();
  const room = await downloadRoom(page);
  const wall = room.entities.find((entity: { id: string }) => entity.id === 'north');
  expect(wall.surface.faces.south.material).toBe('wallpaper');
  // Other faces keep their material.
  expect(wall.surface.faces.north?.material).not.toBe('wallpaper');
  // « Placer la texture… » : one picture filling the face, turned by 90°, applied in one step.
  await page.getByRole('button', { name: 'Placer la texture…' }).click();
  const uv = page.getByRole('dialog', { name: 'Placement de la texture' });
  await expect(uv.locator('[data-uv-preview]')).toHaveAttribute('data-uv-texture', 'ready');
  await uv.getByRole('button', { name: 'Remplir la face' }).click();
  await expect(uv.locator('[data-uv-preview]')).toHaveAttribute('data-uv-mode', 'fit');
  await uv.getByLabel('Angle').fill('90');
  if (process.env.AGI_R_SAVE_PHOTOS) await uv.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/uv-dialog.png` });
  await uv.getByRole('button', { name: 'Appliquer' }).click();
  await expect(uv).toBeHidden();
  await expect(page.locator('[data-uv-summary]')).toContainText('Une image sur la face');
  const placed = (await downloadRoom(page)).entities.find((entity: { id: string }) => entity.id === 'north');
  expect(placed.surface.faces.south.uv).toEqual({ mode: 'fit', angle: 90 });
  expect(placed.surface.faces.south.material).toBe('wallpaper');
});

test('outils de la vue : sélection par défaut, flèche Y pour monter un objet, échelle, bloquer, cacher, plus d’outil Vue', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/reveil'));
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('button', { name: 'Éditer' }).click();
  // Top right of the view, from top to bottom: selection (selected, ADR 0138), move, rotate, scale
  // (the hand « Vue » left on 2026-12-09: « Sélection » also navigates).
  const tools = page.getByRole('toolbar', { name: 'Outil de la vue' });
  // The editing tools load on « Éditer »: wait for them before reading their order.
  // « Tracé » left the column for the catalogue's « Tracés » (lot C3); T still starts it.
  await expect(tools.locator('[data-tool-mode]')).toHaveCount(4);
  expect(await tools.locator('[data-tool-mode]').evaluateAll(buttons => buttons.map(button => button.getAttribute('aria-label')))).toEqual(['Sélection', 'Déplacer', 'Tourner', 'Échelle']);
  await expect(tools.getByRole('button', { name: 'Sélection' })).toHaveAttribute('aria-pressed', 'true');
  // « Garder les proportions » only shows with the scale tool.
  await expect(tools.getByRole('button', { name: 'Garder les proportions' })).toBeHidden();
  // The bar over the view: grid 5 cm, rotation 10°, « Supprimer » greyed out without a selection.
  const bar = page.getByRole('toolbar', { name: 'Réglages et actions de l’éditeur' });
  await expect(bar.getByLabel('Grille')).toHaveValue('0.05');
  await expect(bar.getByLabel('Rotation')).toHaveValue('10');
  await expect(bar.getByRole('button', { name: 'Supprimer' })).toBeDisabled();
  const panel = page.locator('[data-sandbox-editor]');
  await selectEntity(page, 'caisse');
  await expect(bar.getByRole('button', { name: 'Supprimer' })).toBeEnabled();
  await editorTool(page, 'Déplacer');
  await frameSelection(page);
  let previous = '';
  await expect.poll(async () => {
    const now = await canvas.getAttribute('data-edit-anchor') ?? '';
    const stable = now === previous && /^\d+,\d+$/.test(now);
    previous = now;
    return stable;
  }, { intervals: [700], timeout: 15_000 }).toBe(true);
  const [x, y] = previous.split(',').map(Number) as [number, number];
  const height = (await canvas.boundingBox())!.height;
  // The green Y arrow rises from the centre: grab it halfway and pull up.
  const before = Number(await panel.getByLabel('Y (m)').inputValue());
  await page.mouse.move(x, y - height * 0.07);
  await page.mouse.down();
  await page.mouse.move(x, y - height * 0.3, { steps: 8 });
  await page.mouse.up();
  await expect.poll(async () => Number(await panel.getByLabel('Y (m)').inputValue())).toBeGreaterThan(before + 0.2);
  // « Échelle »: the green handle stretches the crate (« Caisse à pousser ») upwards, its bottom staying where it was.
  const [w0, h0, d0] = await Promise.all(['Largeur', 'Hauteur', 'Profondeur'].map(async name => Number(await panel.getByLabel(name, { exact: true }).inputValue())));
  const bottom = Number(await panel.getByLabel('Y (m)').inputValue()) - h0! / 2;
  await editorTool(page, 'Échelle');
  await expect(canvas).toHaveAttribute('data-edit-tool', 'scale');
  await expect(tools.getByRole('button', { name: 'Garder les proportions' })).toBeVisible();
  const scaleHandle = async () => {
    let last = '';
    await expect.poll(async () => {
      const now = await canvas.getAttribute('data-edit-anchor') ?? '';
      const stable = now === last && /^\d+,\d+$/.test(now);
      last = now;
      return stable;
    }, { intervals: [700], timeout: 15_000 }).toBe(true);
    return last.split(',').map(Number) as [number, number];
  };
  const [sx, sy] = await scaleHandle();
  await page.mouse.move(sx, sy - height * 0.07);
  await page.mouse.down();
  await page.mouse.move(sx, sy - height * 0.2, { steps: 8 });
  await page.mouse.up();
  await expect.poll(async () => Number(await panel.getByLabel('Hauteur', { exact: true }).inputValue())).toBeGreaterThan(h0! + 0.05);
  const h1 = Number(await panel.getByLabel('Hauteur', { exact: true }).inputValue());
  expect(Math.abs((h1 - h0!) / 0.05 - Math.round((h1 - h0!) / 0.05))).toBeLessThan(1e-6);
  expect(Number(await panel.getByLabel('Y (m)').inputValue()) - h1 / 2).toBeCloseTo(bottom, 3);
  await expect(panel.getByLabel('Largeur', { exact: true })).toHaveValue(String(w0));
  await expect(panel.getByLabel('Profondeur', { exact: true })).toHaveValue(String(d0));
  // « Garder les proportions », under the scale tool, presses the three axes of the inspector.
  const keep = tools.getByRole('button', { name: 'Garder les proportions' });
  await keep.click();
  await expect(keep).toHaveAttribute('aria-pressed', 'true');
  await expect(panel.locator('[data-keep-axis][aria-pressed="true"]')).toHaveCount(3);
  // « Place et taille » is folded by default: open it to type a size.
  await panel.locator('[data-transform] > summary').click();
  await panel.getByLabel('Hauteur', { exact: true }).fill(String(h1 * 2));
  await panel.getByLabel('Hauteur', { exact: true }).press('Enter');
  await expect.poll(async () => Number(await panel.getByLabel('Largeur', { exact: true }).inputValue())).toBeCloseTo(w0! * 2, 3);
  await keep.click();
  await expect(panel.locator('[data-keep-axis][aria-pressed="true"]')).toHaveCount(0);
  // « Bloquer le déplacement »: the arrows no longer move the crate, its place is read-only.
  const pin = bar.getByRole('button', { name: 'Bloquer le déplacement' });
  await pin.click();
  await expect(pin).toHaveAttribute('aria-pressed', 'true');
  const pinnedX = await panel.getByLabel('X (m)').inputValue();
  await canvas.focus();
  await page.keyboard.press('ArrowRight');
  await expect(panel.locator('[data-edit-message]')).toContainText('bloqué');
  await expect(panel.getByLabel('X (m)')).toHaveValue(pinnedX);
  await expect(panel.getByLabel('X (m)')).toBeDisabled();
  await pin.click();
  await expect(pin).toHaveAttribute('aria-pressed', 'false');
  // Cacher (Ctrl+H) and Tout montrer (Alt+H).
  await canvas.focus();
  await page.keyboard.press('Control+h');
  await expect(canvas).toHaveAttribute('data-edit-selection', '');
  await expect(panel.locator('[data-edit-message]')).toContainText('caché');
  await page.keyboard.press('Alt+h');
  await expect(panel.locator('[data-edit-message]')).toContainText('Tout est montré');
  // No « Vue » tool any more (2026-12-09): « Sélection » chooses on a click, navigates on a drag.
  await expect(tools.getByRole('button', { name: 'Vue', exact: true })).toHaveCount(0);
  const room = await downloadRoom(page);
  expect(room.entities.find((entity: { id: string }) => entity.id === 'caisse').position[1]).toBeGreaterThan(before + 0.2);
});

test('arborescence de la salle : repliée, liaisons déduites, K lie au dernier choisi, le parent emporte ses enfants', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/bureaux'));
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('button', { name: 'Éditer' }).click();
  await page.getByRole('tab', { name: 'Arborescence' }).click();
  const tree = page.getByRole('tree', { name: 'Arborescence de la salle' });
  // Collapsed by default: office 2 of the plan holds its furniture but its branch is closed.
  const office = tree.locator('[data-tree-item="room:bureau-2"]');
  await expect(office).toHaveAttribute('aria-expanded', 'false');
  await expect(tree.locator('[data-tree-item="bureau-2-table"]')).toHaveCount(0);
  // Choosing the monitor on the desk opens its branch.
  await selectEntity(page, 'bureau-2-ecran');
  await expect(tree.locator('[data-tree-item="bureau-2-table"] [data-tree-item="bureau-2-ecran"]')).toHaveAttribute('aria-selected', 'true');
  // Link the chair to the desk: choose the chair, Shift+click the desk (active), K.
  await page.getByRole('button', { name: 'Tout déplier' }).click();
  await tree.locator('[data-tree-item="bureau-2-chaise"] > .scene-tree-row').click();
  await tree.locator('[data-tree-item="bureau-2-table"] > .scene-tree-row').click({ modifiers: ['Shift'] });
  await page.keyboard.press('k');
  await expect(tree.locator('[data-tree-item="bureau-2-table"] [data-tree-item="bureau-2-chaise"]')).toHaveCount(1);
  let room = await downloadRoom(page);
  const byId = (id: string) => room.entities.find((entity: { id: string }) => entity.id === id);
  const desk = byId('bureau-2-table');
  const chair = byId('bureau-2-chaise');
  const monitor = byId('bureau-2-ecran');
  expect(chair.parent).toBe('bureau-2-table');
  // Moving the desk carries the monitor and the chair.
  await selectEntity(page, 'bureau-2-table');
  // « Place et taille » is folded by default (docs/34, Q1).
  await page.locator('[data-transform] > summary').click();
  await page.locator('[data-sandbox-editor]').getByLabel('X (m)').fill(String(desk.position[0] + 0.5));
  await page.locator('[data-sandbox-editor]').getByLabel('X (m)').press('Enter');
  room = await downloadRoom(page);
  expect(byId('bureau-2-ecran').position[0]).toBeCloseTo(monitor.position[0] + 0.5, 3);
  expect(byId('bureau-2-chaise').position[0]).toBeCloseTo(chair.position[0] + 0.5, 3);
  // Shift+K detaches.
  await selectEntity(page, 'bureau-2-chaise');
  await page.locator('canvas[data-robot-model]').focus();
  await page.keyboard.press('Shift+K');
  room = await downloadRoom(page);
  expect(byId('bureau-2-chaise').parent).toBeUndefined();
});

test('style de salle : habille sol, murs, plafond et lumière en une étape annulable', async ({ page }) => {
  await page.goto('./?page=studio&scene=noir');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('button', { name: 'Nouvelle scène' }).click();
  await page.locator('[data-new-template]').evaluate(details => { (details as HTMLDetailsElement).open = true; });
  await page.getByLabel(/^Modèle de salle/).selectOption('empty');
  await page.getByRole('button', { name: 'Créer et éditer' }).click();
  await expect(page.locator('[data-sandbox-editor]')).toBeVisible();
  await page.getByRole('button', { name: 'Réglages du niveau', exact: true }).click();
  const level = page.getByRole('dialog', { name: /^Réglages du niveau/ });
  await level.getByRole('tab', { name: 'Général' }).click();
  await level.getByLabel('Style de la salle').selectOption('boiler-room');
  await level.getByRole('button', { name: 'Appliquer le style' }).click();
  // The editor's message shows in the modal's footer too.
  await expect(level.locator('.level-message')).toContainText('Style « Chaufferie » appliqué');
  await level.getByRole('button', { name: 'Fermer' }).click();
  await expect(page.locator('[data-edit-message]')).toContainText('Style « Chaufferie » appliqué');
  const room = await downloadRoom(page);
  const byId = (id: string) => room.entities.find((entity: { id: string }) => entity.id === id);
  expect(byId('floor').surface.material).toBe('tread-plate');
  expect(byId('north').surface.material).toBe('brick');
  expect(byId('ceiling').surface.material).toBe('concrete');
  expect(room.lighting.ambient).toBeCloseTo(0.8);
  // One undo step brings the previous look back.
  await canvas.focus();
  await page.keyboard.press('Control+z');
  const undone = await downloadRoom(page);
  expect(undone.entities.find((entity: { id: string }) => entity.id === 'floor').surface.material).not.toBe('tread-plate');
});

test('exporte le niveau et ses images en un seul fichier, puis la rouvre dans un navigateur qui ne les a plus', async ({ page }) => {
  await page.goto('./?page=studio&scene=noir');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('button', { name: 'Nouvelle scène' }).click();
  await page.locator('[data-new-template]').evaluate(details => { (details as HTMLDetailsElement).open = true; });
  await page.getByLabel(/^Modèle de salle/).selectOption('empty');
  await page.getByRole('button', { name: 'Créer et éditer' }).click();
  await expect(page.locator('[data-sandbox-editor]')).toBeVisible();
  // Two imported textures (« Ressources »), painted on the floor and on the north wall: the room uses them.
  const loading = await openFiles(page, 'Ressources');
  const picture = (colour: string) => page.evaluate(fill => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 32;
    const g = canvas.getContext('2d')!;
    g.fillStyle = fill;
    g.fillRect(0, 0, 32, 32);
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, 16, 16);
    return canvas.toDataURL('image/png').split(',')[1]!;
  }, colour);
  await page.locator('#texture-file').setInputFiles([
    { name: 'sol.png', mimeType: 'image/png', buffer: Buffer.from(await picture('#2e6fb5'), 'base64') },
    { name: 'mur.png', mimeType: 'image/png', buffer: Buffer.from(await picture('#b5502e'), 'base64') },
  ]);
  await expect(page.locator('[data-texture-status]')).toContainText('2 texture(s) importée(s)');
  const ids = (await page.locator('[data-texture-list] li').allTextContents()).map(text => text.match(/tex-[0-9a-f]{16}/)![0]);
  await loading.getByRole('button', { name: 'Fermer' }).click();
  for (const [entity, texture] of [['floor', ids[0]!], ['north', ids[1]!]] as const) {
    await selectEntity(page, entity);
    await page.locator('[data-surface-face]').selectOption('');
    await page.locator(`.image-picker[data-picker="surface-material"] button[data-value="${texture}"]`).click();
  }
  const exporting = await openFiles(page, 'Exporter');
  const pending = page.waitForEvent('download');
  // One level file (ADR 0096): the room carries its images, nothing else to send.
  await exporting.getByRole('button', { name: 'Exporter le niveau' }).click();
  const download = await pending;
  await exporting.getByRole('button', { name: 'Fermer' }).click();
  // Binary level file (ADR 0100): the images travel as bytes, not base64.
  expect(download.suggestedFilename()).toMatch(/\.agir$/);
  const level = readLevelFile((await download.path())!);
  expect(level.binary).toBe(true);
  expect(level.images).toHaveLength(2);
  // The textures disappear from this browser…
  await openFiles(page, 'Ressources');
  const rows = page.locator('[data-texture-list] li');
  await expect(rows).toHaveCount(2);
  for (const left of [1, 0]) {
    await page.locator('[data-texture-list]').getByRole('button', { name: /^Retirer / }).first().click();
    await expect(rows).toHaveCount(left);
  }
  // …and come back with the room.
  await page.getByLabel('Ouvrir un fichier de niveau').setInputFiles({ name: 'salle-images.agir', mimeType: 'application/octet-stream', buffer: Buffer.from(level.bytes) });
  await expect(page.locator('[data-edit-status]')).toContainText('2 image(s) importée(s)');
  await expect(rows).toHaveCount(2);
  await expect(canvas).toHaveAttribute('data-imported-textures', '2');
  // A tampered bundle is refused before anything is stored.
  const broken = Buffer.from(level.bytes);
  broken.write('pas une image', level.images[0]!.start, 'latin1');
  await page.getByLabel('Ouvrir un fichier de niveau').setInputFiles({ name: 'alteree.agir', mimeType: 'application/octet-stream', buffer: Buffer.from(broken) });
  await expect(page.locator('[data-edit-status]')).toContainText('PNG, JPEG ou WebP attendu');
  // A truncated file is refused by its header, before any image is read.
  await page.getByLabel('Ouvrir un fichier de niveau').setInputFiles({ name: 'coupee.agir', mimeType: 'application/octet-stream', buffer: Buffer.from(level.bytes.subarray(0, 64)) });
  await expect(page.locator('[data-edit-status]')).toContainText('.agir invalide');
  // A former JSON bundle (ADR 0096) is still read.
  const legacy = {
    format: 'agi-r-room-bundle', version: 2, room: level.room, models: [],
    images: level.images.map(image => ({ id: image.id, label: image.label, data: Buffer.from(image.bytes).toString('base64') })),
  };
  await page.getByLabel('Ouvrir un fichier de niveau').setInputFiles({ name: 'ancienne.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(legacy)) });
  await expect(page.locator('[data-edit-status]')).toContainText('2 image(s) importée(s)');
});

test('les textures résidentes estimées restent sous 128 Mio dans les cartes d’exemple', async ({ page }) => {
  const canvas = page.locator('canvas[data-robot-model]');
  const measured: Record<string, number> = {};
  for (const scene of ['complexe', 'noir']) {
    await page.goto(`./?page=studio&scene=${scene}`);
    await expect(canvas).toHaveAttribute('data-texture-bytes', /^\d+$/, { timeout: 20_000 });
    measured[scene] = Number(await canvas.getAttribute('data-texture-bytes'));
    expect(measured[scene], scene).toBeGreaterThan(0);
    expect(measured[scene], scene).toBeLessThan(128 * 1024 * 1024);
  }
  test.info().annotations.push({ type: 'texture-bytes', description: JSON.stringify(measured) });
  console.log('texture-bytes', JSON.stringify(measured));
});

test('fenêtre Exporter : exporte la salle et le pack de kit en GLB, active un pack et revient au kit procédural', async ({ page }) => {
  // A Blender round trip, two room exports and two room rebuilds: longer than a usual test.
  test.setTimeout(process.env.CI ? 240_000 : 90_000);
  // In edition: a room opened from a file is rebuilt from its document (in play, « reset » reloads the catalogue scene).
  await openTestRoom(page, fixtureRoom('salles/portes'), { edit: true });
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await openFiles(page, 'Exporter');
  const status = page.locator('[data-studio-kit-status]');
  const room = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter la salle GLB (Blender)' }).click();
  const roomDownload = await room;
  expect(roomDownload.suggestedFilename()).toBe('presentation-doors.glb');
  await expect(status).toContainText('Salle exportée en GLB');
  // The room GLB, remodelled in Blender when available, dresses the room again.
  let roomGlb = (await roomDownload.path())!;
  const blender = process.env.AGI_R_BLENDER;
  if (blender) {
    const { execFileSync } = await import('node:child_process');
    const edited = test.info().outputPath('presentation-doors-blender.glb');
    execFileSync(blender, ['--background', '--python-exit-code', '1', '--python', 'tools/blender/roundtrip.py', '--', roomGlb, edited], { timeout: 60_000 });
    roomGlb = edited;
  }
  const { readFileSync: readRoom } = await import('node:fs');
  await page.getByLabel('Importer le GLB de la salle').setInputFiles({ name: 'salle.glb', mimeType: 'model/gltf-binary', buffer: readRoom(roomGlb) });
  await expect(status).toContainText('racines identifiées');
  await expect(canvas).toHaveAttribute('data-room-model', /^[1-9]\d*$/);
  await page.getByRole('button', { name: 'Retirer le GLB importé' }).click();
  await expect(status).toContainText('GLB retiré');
  await expect(page.locator('canvas[data-robot-model]')).not.toHaveAttribute('data-room-model', /.*/);
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter le pack de kit GLB' }).click();
  const download = await pending;
  expect(download.suggestedFilename()).toBe('agi-r-kit-v1.glb');
  const { readFileSync } = await import('node:fs');
  const bytes = readFileSync((await download.path())!);
  // Importing it activates it for the game and redraws the room with it.
  await page.getByLabel('Importer et activer un pack de kit GLB').setInputFiles({ name: 'kit.glb', mimeType: 'model/gltf-binary', buffer: bytes });
  await expect(status).toContainText('Pack « kit.glb » activé');
  await expect(canvas).toHaveAttribute('data-kit-pack', /^[1-9]\d*$/);
  // A broken pack is refused and leaves the active one in place.
  await page.getByLabel('Importer et activer un pack de kit GLB').setInputFiles({ name: 'casse.glb', mimeType: 'model/gltf-binary', buffer: Buffer.from('pas un glb') });
  await expect(status).not.toContainText('Pack « casse.glb » activé');
  await expect(canvas).toHaveAttribute('data-kit-pack', /^[1-9]\d*$/);
  await page.getByRole('button', { name: 'Revenir au kit procédural' }).click();
  await expect(status).toContainText('Kit procédural rétabli');
  await expect(page.locator('canvas[data-robot-model]')).not.toHaveAttribute('data-kit-pack', /.*/);
});

/** Mean luminance (0..1) of the game view, read from a screenshot of the canvas. */
async function viewLuminance(page: Page) {
  const shot = (await page.locator('canvas[data-robot-model]').screenshot()).toString('base64');
  return page.evaluate(async data => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d')!;
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    let sum = 0;
    for (let i = 0; i < pixels.length; i += 4) sum += (0.2126 * pixels[i]! + 0.7152 * pixels[i + 1]! + 0.0722 * pixels[i + 2]!) / 255;
    return sum / (pixels.length / 4);
  }, shot);
}

/** Mean luminance (0..1) of a band of the game view, given in fractions of its width and height. */
async function bandLuminance(page: Page, band: { x0: number; x1: number; y0: number; y1: number }) {
  const shot = (await page.locator('canvas[data-robot-model]').screenshot()).toString('base64');
  return page.evaluate(async ({ data, band }) => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d')!;
    context.drawImage(image, 0, 0);
    const x = Math.round(band.x0 * image.width);
    const y = Math.round(band.y0 * image.height);
    const pixels = context.getImageData(x, y, Math.round((band.x1 - band.x0) * image.width), Math.round((band.y1 - band.y0) * image.height)).data;
    let sum = 0;
    for (let i = 0; i < pixels.length; i += 4) sum += (0.2126 * pixels[i]! + 0.7152 * pixels[i + 1]! + 0.0722 * pixels[i + 2]!) / 255;
    return sum / (pixels.length / 4);
  }, { data: shot, band });
}

test('lampes et murs : le plafonnier d’une pièce n’éclaire pas la pièce voisine à travers le mur', async ({ page }) => {
  // « Une seule lampe »: a room written without a floor plan (the Lab opens on a demo, which has one).
  await openTestRoom(page, fixtureRoom('salles/lampe'));
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  // A room without a floor plan keeps its lights as they were.
  await expect(canvas).toHaveAttribute('data-room-mask', 'off');
  // Two 4 × 4 m rooms side by side, no door; a strong ceiling light 60 cm west of the shared wall.
  await page.getByRole('button', { name: 'Charger' }).click();
  await page.locator('[data-room-file]').setInputFiles('tests/e2e/fixtures/lampe-et-mur.json');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Lampe et mur');
  await expect(canvas).toHaveAttribute('data-room-mask', /^[1-9]\d*$/);
  // Seen from above, ceilings hidden: the west half is lit, the east half stays in the dark.
  await page.getByRole('tab', { name: 'Arborescence' }).click();
  // Ceilings are hidden from the start in the editor (2026-12-09).
  await expect(page.getByRole('button', { name: 'Masquer les plafonds' })).toHaveAttribute('aria-pressed', 'true');
  await page.locator('[data-view="plan"]').click();
  await page.waitForTimeout(1500);
  const west = await bandLuminance(page, { x0: 0.25, x1: 0.45, y0: 0.4, y1: 0.6 });
  const east = await bandLuminance(page, { x0: 0.55, x1: 0.72, y0: 0.4, y1: 0.6 });
  console.log(`lampe-et-mur ${JSON.stringify({ west: Number(west.toFixed(3)), east: Number(east.toFixed(3)) })}`);
  expect(west).toBeGreaterThan(0.25);
  expect(east).toBeLessThan(west * 0.4);
});

/** Mean luminance of each cell of a 6 × 3 grid laid over the game view. */
async function gridLuminance(page: Page) {
  const shot = (await page.locator('canvas[data-robot-model]').screenshot()).toString('base64');
  return page.evaluate(async data => {
    const image = new Image();
    image.src = `data:image/png;base64,${data}`;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.width;
    canvas.height = image.height;
    const context = canvas.getContext('2d')!;
    context.drawImage(image, 0, 0);
    const width = Math.floor(image.width / 6);
    const height = Math.floor(image.height / 3);
    const cells: number[] = [];
    for (let row = 0; row < 3; row++) {
      for (let column = 0; column < 6; column++) {
        const pixels = context.getImageData(column * width, row * height, width, height).data;
        let sum = 0;
        for (let i = 0; i < pixels.length; i += 4) sum += (0.2126 * pixels[i]! + 0.7152 * pixels[i + 1]! + 0.0722 * pixels[i + 2]!) / 255;
        cells.push(sum / (pixels.length / 4));
      }
    }
    return cells;
  }, shot);
}

test('lampes et murs en jeu : éclairée au sommet, la lampe reste dans sa pièce comme la lampe par pixel', async ({ page }) => {
  // The fixture, the robot moved next to the shared wall of the east room: ahead of it, the wall
  // whose first cell starts on the axis of that wall. The lamp hangs in the west room, 60 cm
  // behind. Without a shadow, « Économique » lights it at the vertices of the cut decor
  // (docs/engine/22); with a shadow it is a light of the renderer, tested at every fragment.
  const { readFileSync } = await import('node:fs');
  const fixture = JSON.parse(readFileSync('tests/e2e/fixtures/lampe-et-mur.json', 'utf8'));
  const variant = (shadows: boolean) => ({
    name: 'lampe-et-mur.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({
      ...fixture,
      spawn: [0.9, 0, 0.6],
      entities: fixture.entities.map((entity: { id: string; mechanism?: object }) =>
        entity.id === 'plafonnier' ? { ...entity, mechanism: { ...entity.mechanism, shadows } } : entity),
    })),
  });
  const canvas = page.locator('canvas[data-robot-model]');
  const seen = async (shadows: boolean) => {
    // From the light example map: the default Complexe keeps drawing while the file loads, and on a
    // slow CI runner the room opened only after the 10 s of the assertion (main, 2026-12-11).
    await page.goto('./?page=studio&scene=noir');
    await expect(canvas).toHaveAttribute('data-robot-position', /,/);
    await page.getByRole('button', { name: 'Charger' }).click();
    await page.locator('[data-room-file]').setInputFiles(variant(shadows));
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Lampe et mur');
    await page.getByRole('button', { name: 'Tester', exact: true }).click();
    await expect(page.locator('[data-sandbox-editor]')).toBeHidden();
    // Normal draws the image of Qualité (ADR 0149): the fixed path is Éco's.
    await setProfile(page, 'eco');
    await expect(canvas).toHaveAttribute('data-fixed-lights', shadows ? '0' : '1');
    await expect(canvas).toHaveAttribute('data-lights-culled', '0');
    await expect(canvas).toHaveAttribute('data-robot-position', /^0\.9/);
    await page.waitForTimeout(1500);
    return gridLuminance(page);
  };
  const perPixel = await seen(true);
  const fixed = await seen(false);
  const worst = Math.max(...fixed.map((value, index) => Math.abs(value - perPixel[index]!)));
  console.log(`lampe-et-mur en jeu ${JSON.stringify({ worst: Number(worst.toFixed(3)), fixed: fixed.map(value => Number(value.toFixed(3))) })}`);
  // Looked up at the vertex, the room of that first cell was the lamp's: the cell was lit.
  expect(worst).toBeLessThan(0.02);
});

/**
 * Mean luminance of each shot over the pixels of the left half that the second shot lights more
 * than the first, and of the first shot elsewhere: what a glow adds, and where.
 */
async function glowMeans(page: Page, shots: readonly Buffer[]) {
  return page.evaluate(async data => {
    const images: number[][] = [];
    let width = 0;
    for (const source of data) {
      const image = new Image();
      image.src = `data:image/png;base64,${source}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = width = image.width;
      canvas.height = image.height;
      const context = canvas.getContext('2d')!;
      context.drawImage(image, 0, 0);
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
      const values = new Array<number>(pixels.length / 4);
      for (let i = 0; i < values.length; i++) values[i] = (0.2126 * pixels[i * 4]! + 0.7152 * pixels[i * 4 + 1]! + 0.0722 * pixels[i * 4 + 2]!) / 255;
      images.push(values);
    }
    const [first, second] = images as [number[], number[]];
    const lit: number[] = [];
    let rest = 0;
    for (let i = 0; i < first.length; i++) {
      if (second[i]! - first[i]! > 0.02 && i % width < width / 2) lit.push(i);
      else rest += first[i]!;
    }
    return {
      pixels: lit.length,
      means: images.map(values => lit.reduce((sum, i) => sum + values[i]!, 0) / Math.max(1, lit.length)),
      rest: rest / (first.length - lit.length),
    };
  }, shots.map(shot => shot.toString('base64')));
}

test('veilleuse : dans une salle noire, une commande éteinte se voit ; à 0 elle reste noire ; une salle éclairée ne change pas', async ({ page }) => {
  test.setTimeout(120_000);
  // The fixture: a dark room without any lamp, a switch (left) and a timed button (right) on
  // their posts 1.5 m ahead of the robot (docs/engine/24).
  const { readFileSync } = await import('node:fs');
  const fixture = JSON.parse(readFileSync('tests/e2e/fixtures/veilleuse.json', 'utf8'));
  const canvas = page.locator('canvas[data-robot-model]');
  const shot = async (room: object, glow: string) => {
    // From the light example map: the default Complexe keeps drawing while the file loads, and on a
    // slow CI runner the room opened only after the 10 s of the assertion (main, 2026-12-11).
    await page.goto('./?page=studio&scene=noir');
    await expect(canvas).toHaveAttribute('data-robot-position', /,/);
    await page.getByRole('button', { name: 'Charger' }).click();
    await page.locator('[data-room-file]').setInputFiles({ name: 'veilleuse.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(room)) });
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Veilleuse');
    await page.getByRole('button', { name: 'Tester', exact: true }).click();
    await expect(page.locator('[data-sandbox-editor]')).toBeHidden();
    await expect(canvas).toHaveAttribute('data-night-glow', glow);
    await page.waitForTimeout(1500);
    return canvas.screenshot();
  };
  // The glow exists only where the author sets it (lot GR-5a, docs/61): 0 by default.
  const none = { settings: { lightLanguage: { nightGlow: 0 } } };
  const glow = { settings: { lightLanguage: { nightGlow: 0.12 } } };
  const on = fixture.entities.map((entity: { id: string; mechanism?: object }) =>
    entity.id === 'interrupteur' ? { ...entity, mechanism: { ...entity.mechanism, initial: true } } : entity);
  const dark = await glowMeans(page, [
    await shot(fixture, '0'),
    await shot({ ...fixture, ...glow }, '0.12'),
    await shot({ ...fixture, ...glow, entities: on }, '0.12'),
  ]);
  console.log(`veilleuse ${JSON.stringify({ pixels: dark.pixels, means: dark.means.map(value => Number(value.toFixed(3))), rest: Number(dark.rest.toFixed(4)) })}`);
  const [without, glowing, active] = dark.means as [number, number, number];
  expect(dark.pixels).toBeGreaterThan(40);
  // Without the glow the switch is as black as the room around it.
  expect(without).toBeLessThan(0.03);
  expect(without).toBeLessThan(dark.rest * 1.5);
  // With it, it stands out of the dark, and still reads as off next to a switch that is on.
  expect(glowing).toBeGreaterThan(0.15);
  expect(glowing).toBeGreaterThan(dark.rest * 5);
  expect(active).toBeGreaterThan(glowing * 1.8);
  // A room its ambience lights: no glow, the image is the one without the setting.
  const lit = { ...fixture, lighting: undefined };
  const reference = await shot({ ...lit, ...none }, '0');
  const same = await glowMeans(page, [reference, await shot({ ...lit, ...glow }, '0')]);
  expect(same.pixels).toBe(0);
});

test('bouton temporisé : son témoin clignote une fois par seconde tant que le délai court, fixe avec « animations réduites »', async ({ page }) => {
  test.setTimeout(120_000);
  const { readFileSync } = await import('node:fs');
  const fixture = JSON.parse(readFileSync('tests/e2e/fixtures/veilleuse.json', 'utf8'));
  const canvas = page.locator('canvas[data-robot-model]');
  // The robot starts within reach of the timed button (6 s).
  const press = async (room: object) => {
    // From the light example map: the default Complexe keeps drawing while the file loads, and on a
    // slow CI runner the room opened only after the 10 s of the assertion (main, 2026-12-11).
    await page.goto('./?page=studio&scene=noir');
    await expect(canvas).toHaveAttribute('data-robot-position', /,/);
    await page.getByRole('button', { name: 'Charger' }).click();
    await page.locator('[data-room-file]').setInputFiles({ name: 'veilleuse.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ ...room, spawn: [0.5, 0, 1.25] })) });
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Veilleuse');
    await page.getByRole('button', { name: 'Tester', exact: true }).click();
    await expect(page.locator('[data-sandbox-editor]')).toBeHidden();
    await canvas.focus();
    await expect(page.locator('[data-status]')).toContainText('Bouton temporisé');
    await page.evaluate(() => {
      const target = document.querySelector('canvas[data-robot-model]') as HTMLElement;
      const log: { lit: string; at: number }[] = [];
      (window as unknown as { indicatorLog: typeof log }).indicatorLog = log;
      new MutationObserver(() => log.push({ lit: target.dataset.indicatorsLit ?? '', at: performance.now() })).observe(target, { attributes: true, attributeFilter: ['data-indicators-lit'] });
    });
    await page.keyboard.press('e');
    await expect(page.locator('[data-trace]')).toContainText('minuterie · actif');
    await page.waitForTimeout(3200);
    const during = await page.evaluate(() => [...(window as unknown as { indicatorLog: { lit: string; at: number }[] }).indicatorLog]);
    await expect(page.locator('[data-trace]')).toContainText('minuterie · inactif', { timeout: 8_000 });
    await expect(canvas).toHaveAttribute('data-indicators-lit', '');
    return during;
  };
  const blinking = await press(fixture);
  const states = blinking.map(entry => entry.lit);
  // Between two edges: half a period, at the pace of the frames that showed them.
  const gaps = blinking.slice(2).map((entry, index) => Math.round(entry.at - blinking[index + 1]!.at)).sort((a, b) => a - b);
  console.log(`clignotement ${JSON.stringify({ states, gaps })}`);
  // Lit when pressed, then an edge every half second, alternating.
  expect(states.length).toBeGreaterThanOrEqual(5);
  expect(states.every((value, index) => value !== states[index - 1])).toBe(true);
  expect(new Set(states)).toEqual(new Set(['minuterie', '']));
  const median = gaps[Math.floor(gaps.length / 2)]!;
  expect(median).toBeGreaterThan(400);
  expect(median).toBeLessThan(600);
  // The level may ask for a steady indicator…
  expect((await press({ ...fixture, settings: { lightLanguage: { blink: false } } })).map(entry => entry.lit)).toEqual(['minuterie']);
  // … and so does the player's « animations réduites ».
  await page.addInitScript(() => localStorage.setItem('agi-r-reduced-motion', 'on'));
  expect((await press(fixture)).map(entry => entry.lit)).toEqual(['minuterie']);
});

test('langage lumineux : la veilleuse et le clignotement se règlent dans l’onglet Ambiance et s’exportent', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/lampe'));
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  // No glow unless the author sets one (GR-5a).
  await expect(canvas).toHaveAttribute('data-night-glow', '0');
  await page.getByRole('button', { name: 'Éditer' }).click();
  await page.getByRole('button', { name: 'Réglages du niveau', exact: true }).click();
  const level = page.getByRole('dialog', { name: /^Réglages du niveau/ });
  await level.getByRole('tab', { name: 'Ambiance' }).click();
  const block = level.locator('[data-light-language]');
  await expect(block).toContainText('on les trouve dans le noir');
  await expect(block.locator('[data-night-glow]')).toHaveValue('0');
  await block.locator('[data-night-glow]').fill('0.2');
  await expect(canvas).toHaveAttribute('data-night-glow', '0.2');
  await level.locator('[data-light-language] [data-blink]').uncheck();
  await level.getByRole('button', { name: 'Fermer' }).click();
  const exported = await downloadRoom(page);
  expect(exported.settings.lightLanguage).toEqual({ nightGlow: 0.2, blink: false });
  // Back to the defaults: the block leaves the document.
  await page.getByRole('button', { name: 'Réglages du niveau', exact: true }).click();
  await level.getByRole('tab', { name: 'Ambiance' }).click();
  await level.locator('[data-light-language] [data-night-glow]').fill('0');
  await level.locator('[data-light-language] [data-blink]').check();
  await level.getByRole('button', { name: 'Fermer' }).click();
  expect((await downloadRoom(page)).settings?.lightLanguage).toBeUndefined();
});

test('une seule lampe : salle noire, l’interrupteur allume la lampe centrale et ses ombres, dans chaque profil', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/lampe'));
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  // Normal: the bulb casts its shadow, the robot lamp has the second slot, no sun.
  await expect(canvas).toHaveAttribute('data-shadow-lights', '1,0,1');
  await page.waitForTimeout(600);
  const dark = await viewLuminance(page);
  await canvas.focus();
  await approachPrompt(page, 1.107, 'Interrupteur de la lampe');
  await page.keyboard.press('e');
  await expect(page.locator('[data-trace]')).toContainText('centre-lamp · actif');
  await expect(page.locator('[data-trace]')).toContainText('floor-mark · actif');
  await page.waitForTimeout(800);
  const lit = await viewLuminance(page);
  console.log('luminance', dark.toFixed(3), lit.toFixed(3));
  expect(dark).toBeLessThan(0.12);
  expect(lit).toBeGreaterThan(dark * 2.5);
  // Eco keeps the bulb and its shadow; in this dark room the robot lamp casts too, in every
  // profile, on top of the budget (ADR 0045 § 2, applied by ADR 0046).
  await setProfile(page, 'eco');
  await expect(canvas).toHaveAttribute('data-shadow-lights', '1,0,1');
  await expect(canvas).toHaveAttribute('data-lights-culled', '0');
  await setProfile(page, 'fluid');
  await expect(canvas).toHaveAttribute('data-shadow-lights', '1,0,1');
});

test('lampe sans ombre : éclairée au sommet en Éco, allumée sans compiler de shader, par pixel en Normal et Qualité', async ({ page }) => {
  // Counts the shader programs linked by the page.
  await page.addInitScript(() => {
    const counter = window as unknown as { agiLinks: number };
    counter.agiLinks = 0;
    const link = WebGL2RenderingContext.prototype.linkProgram;
    WebGL2RenderingContext.prototype.linkProgram = function (program) {
      // The game's view only: catalogue pictures use their own canvas, never in the page.
      if ((this.canvas as HTMLCanvasElement).isConnected) counter.agiLinks++;
      return link.call(this, program);
    };
  });
  const links = () => page.evaluate(() => (window as unknown as { agiLinks: number }).agiLinks);
  // « Économique » from the start: the fixed path is Éco's (ADR 0149), and its shaders are warmed up.
  await page.addInitScript(() => localStorage.setItem('agi-r-graphics-profile', JSON.stringify({ version: 1, profile: 'eco', source: 'manual' })));
  await openTestRoom(page, fixtureRoom('salles/lampe'));
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  // With its shadow the bulb is a light of the renderer, in every profile.
  await expect(canvas).toHaveAttribute('data-fixed-lights', '0');
  // The author takes its shadow away.
  await page.getByRole('button', { name: 'Éditer' }).click();
  await page.getByRole('button', { name: 'Réglages du niveau', exact: true }).click();
  const level = page.getByRole('dialog', { name: /^Réglages du niveau/ });
  await level.getByRole('tab', { name: 'Ambiance' }).click();
  await level.getByRole('button', { name: 'Sources lumineuses de la salle…' }).click();
  const panel = page.getByRole('dialog', { name: 'Sources lumineuses' });
  await panel.getByLabel('Lampe centrale : ombre portée').uncheck();
  await panel.getByRole('button', { name: 'Fermer les sources lumineuses' }).click();
  // In the editor the lamp stays a light of the renderer (objects are kept apart, uncut).
  await expect(canvas).toHaveAttribute('data-fixed-lights', '0');
  await page.getByRole('button', { name: 'Tester', exact: true }).click();
  await expect(page.locator('[data-sandbox-editor]')).toBeHidden();
  // In play, « Économique » lights it at the vertices: no light of the renderer, nothing put out.
  await expect(canvas).toHaveAttribute('data-fixed-lights', '1');
  await expect(canvas).toHaveAttribute('data-lights-culled', '0');
  await expect(canvas).toHaveAttribute('data-shader-warmup', 'done', { timeout: 30_000 });
  await canvas.focus();
  await approachPrompt(page, 1.107, 'Interrupteur de la lampe');
  await page.waitForTimeout(600);
  const dark = await viewLuminance(page);
  const before = await links();
  await page.keyboard.press('e');
  await expect(page.locator('[data-trace]')).toContainText('centre-lamp · actif');
  await page.waitForTimeout(800);
  const lit = await viewLuminance(page);
  const after = await links();
  console.log(`lampe au sommet ${JSON.stringify({ dark: Number(dark.toFixed(3)), lit: Number(lit.toFixed(3)), links: after - before })}`);
  expect(dark).toBeLessThan(0.12);
  expect(lit).toBeGreaterThan(dark * 2.5);
  // Switching a lamp of the fixed path writes uniforms: no program is built.
  expect(after - before).toBe(0);
  // « Normal » draws the image of Qualité (ADR 0149): the lamp is per pixel.
  await setProfile(page, 'normal');
  await expect(canvas).toHaveAttribute('data-fixed-lights', '0');
  await expect(canvas).toHaveAttribute('data-lights-culled', '0');
  // « Qualité » has the budget to compute it per pixel, with its highlight.
  await setProfile(page, 'fluid');
  await expect(canvas).toHaveAttribute('data-fixed-lights', '0');
  await expect(canvas).toHaveAttribute('data-lights-culled', '0');
});

test('sources lumineuses : toutes les lumières, ombres par profil, réglage immédiat et vue d’édition', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/lampe'));
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  // « Réglages niveau » and « Plan » edit the room: they are in the header of the editor only;
  // « Éclairage » left the header (lights open from the tab « Ambiance »).
  await expect(page.getByRole('button', { name: 'Réglages du niveau', exact: true })).toBeHidden();
  await expect(page.getByRole('button', { name: 'Plan', exact: true })).toBeHidden();
  await page.getByRole('button', { name: 'Éditer' }).click();
  await expect(page.locator('.studio-actions').getByRole('button', { name: 'Éclairage' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Réglages du niveau', exact: true }).click();
  const level = page.getByRole('dialog', { name: /^Réglages du niveau/ });
  await level.getByRole('tab', { name: 'Ambiance' }).click();
  await expect(level.locator('[data-shadow-profile="eco"]')).toHaveText('Économique : Lampe centrale, lampe du robot');
  await level.getByRole('button', { name: 'Sources lumineuses de la salle…' }).click();
  await expect(level).toBeHidden();
  const panel = page.getByRole('dialog', { name: 'Sources lumineuses' });
  await expect(panel).toBeVisible();
  // In edit mode: work light by default, the dark room stays readable.
  await expect(page.locator('[data-sandbox-editor]')).toBeVisible();
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-edit-light', 'work');
  await expect(panel.locator('[data-shadow-profile="eco"]')).toHaveText('Économique : Lampe centrale, lampe du robot');
  await expect(panel.locator('[data-shadow-profile="normal"]')).toHaveText('Normal : Lampe centrale, lampe du robot');
  // Intensity of the bulb, then its shadow off: the summary follows at once.
  const intensity = panel.getByLabel('Lampe centrale : intensité');
  await intensity.fill('9');
  await panel.getByLabel('Lampe centrale : ombre portée').uncheck();
  // Without a shadow, the bulb is lit at the vertices in « Économique » (docs/engine/22); Normal
  // draws the image of Qualité (ADR 0149): per pixel, no shadow.
  await expect(panel.locator('[data-shadow-profile="eco"]')).toHaveText('Économique : lampe du robot · 1 lampe(s) éclairée(s) au sommet, sans reflet ni ombre');
  await expect(panel.locator('[data-shadow-profile="normal"]')).toHaveText('Normal : lampe du robot');
  await panel.getByRole('button', { name: 'Fermer les sources lumineuses' }).click();
  await expect(panel).toBeHidden();
  // The edit view lighting is a tool of the tab « Ambiance ».
  await page.getByRole('button', { name: 'Réglages du niveau', exact: true }).click();
  await level.getByLabel('Vue en édition').selectOption('lit');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-edit-light', 'lit');
  await level.getByRole('button', { name: 'Fermer' }).click();
  const room = await downloadRoom(page);
  const lamp = room.entities.find((entity: { id: string }) => entity.id === 'centre-lamp');
  expect(lamp.mechanism).toMatchObject({ intensity: 9, shadows: false });
  // Ctrl+Z restores the shadow; the edit view keeps its lighting mode across rebuilds.
  await page.locator('canvas[data-robot-model]').focus();
  await page.keyboard.press('Control+z');
  await page.getByRole('button', { name: 'Réglages du niveau', exact: true }).click();
  await expect(level.locator('[data-shadow-profile="normal"]')).toHaveText('Normal : Lampe centrale, lampe du robot');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-edit-light', 'lit');
});

test('lumière globale : trois soleils d’ambiance sans ombre, visibles dans l’arborescence et réglés dans l’inspecteur', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/lampe'));
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await expect(canvas).toHaveAttribute('data-fill-light', 'off');
  // Edit view lit like the game (no work light), so the fill shows.
  await page.getByRole('button', { name: 'Éditer' }).click();
  await page.getByRole('button', { name: 'Réglages du niveau', exact: true }).click();
  const level = page.getByRole('dialog', { name: /^Réglages du niveau/ });
  await level.getByRole('tab', { name: 'Ambiance' }).click();
  await level.getByLabel('Vue en édition').selectOption('lit');
  await level.getByRole('button', { name: 'Fermer' }).click();
  await page.getByRole('tab', { name: 'Arborescence' }).click();
  const tree = page.getByRole('tree', { name: 'Arborescence de la salle' });
  // One row for the light of the level, then every lamp of the level under it (LUMIERE-1).
  const globalRow = tree.locator('[data-tree-item="global-light"] > .scene-tree-row');
  await expect(globalRow).toContainText('Lumière globale');
  await expect(globalRow).not.toContainText('Soleil à ombre');
  await expect(tree.locator('[data-tree-item^="light-source:"]').first()).toBeVisible();
  // The row opens « Réglages niveau » on the tab « Ambiance », in the inspector's place.
  await globalRow.click();
  await expect(level.getByRole('tab', { name: 'Ambiance' })).toHaveAttribute('aria-selected', 'true');
  const fill = level.locator('[data-light-part="fill"]');
  // Opened from the tree, the settings sit in the inspector's place, the view shows the light being set (CONSTRUIRE-3).
  await expect(level).toHaveClass(/level-docked/);
  await expect(level.locator('[data-level-peek]')).toHaveAttribute('aria-pressed', 'true');
  await expect(fill.getByLabel('Intensité des soleils d’ambiance')).toBeDisabled();
  const shadows = await canvas.getAttribute('data-shadow-lights');
  await page.waitForTimeout(400);
  const dark = await viewLuminance(page);
  await fill.locator('input[data-field="fill"]').check();
  await expect(canvas).toHaveAttribute('data-fill-light', '0.25');
  await expect(fill.getByLabel('Intensité des soleils d’ambiance')).toBeEnabled();
  // No shadow slot taken: the three suns cast none.
  await expect(canvas).toHaveAttribute('data-shadow-lights', shadows!);
  // At 0.25 the fill is meant to be barely visible (it only lifts the black faces): measured at 1.5.
  const intensity = fill.getByLabel('Intensité des soleils d’ambiance');
  await intensity.fill('1.5');
  await intensity.dispatchEvent('change');
  await expect(canvas).toHaveAttribute('data-fill-light', '1.50');
  let lit = dark;
  await expect.poll(async () => (lit = await viewLuminance(page)), { timeout: 15_000 }).toBeGreaterThan(dark + 0.01);
  console.log('fill-luminance', dark.toFixed(3), lit.toFixed(3));
  // The shadow sun: chosen from the tree, switched on, then oriented.
  await level.getByRole('button', { name: 'Fermer' }).click();
  await globalRow.click();
  const sun = level.locator('[data-light-part="sun"]');
  await sun.locator('input[data-field="sun"]').check();
  await sun.getByLabel('Direction du soleil (azimut)').fill('90');
  await sun.getByLabel('Direction du soleil (azimut)').dispatchEvent('change');
  await expect(globalRow).toContainText('Soleil à ombre');
  await level.getByRole('button', { name: 'Fermer' }).click();
  const room = await downloadRoom(page);
  expect(room.lighting.fill).toEqual({ intensity: 1.5, color: '#dfe8ff', azimuth: 0, elevation: 35 });
  expect(room.lighting.sun).toBe(true);
  expect(room.lighting.key.azimuth).toBe(90);
});

test('inspecteur : aperçu du panneau joueur, crans du levier en degrés et fiche de lecture', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/focus'));
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('button', { name: 'Éditer' }).click();
  const settings = page.locator('[data-object-settings]');
  await selectEntity(page, 'crank');
  await expect(settings.locator('[data-step-preview="crank"] .step-mark')).toHaveCount(8);
  await selectEntity(page, 'lever');
  const preview = settings.locator('[data-step-preview="lever"]');
  await expect(preview.locator('.step-mark')).toHaveCount(3);
  // Every field applies on its own when it is left: no « Apply » button (docs/34).
  await preview.getByLabel('Crans (degrés, croissants, 2 à 12)').fill('-40 ; 0 ; 20 ; 40');
  await preview.getByLabel('Crans (degrés, croissants, 2 à 12)').blur();
  await expect(settings.locator('[data-step-preview="lever"] .step-mark')).toHaveCount(4);
  await selectEntity(page, 'terminal');
  // The reading view (E) is folded until the author asks for one.
  const reading = page.locator('[data-reading-fields]');
  await expect(reading).toBeHidden();
  await page.locator('[data-reading-group] > summary').click();
  await reading.getByLabel('Texte').fill('Réponse au dos du terminal : huit.');
  await reading.getByLabel('Texte').blur();
  await expect.poll(async () => (await downloadRoom(page)).entities.find((item: { id: string }) => item.id === 'terminal').inspect).toBeTruthy();
  const room = await downloadRoom(page);
  expect(room.schemaVersion).toBe(ROOM_SCHEMA_VERSION);
  expect(room.entities.find((item: { id: string }) => item.id === 'terminal').inspect).toEqual({ text: 'Réponse au dos du terminal : huit.' });
  expect(room.entities.find((item: { id: string }) => item.id === 'lever').mechanism.detents.length).toBe(4);
});

test('panneaux séparés : choisir et ajouter à gauche, l’inspecteur à droite ne montre que les réglages de l’objet', async ({ page }) => {
  await page.goto('./?page=studio&scene=noir');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('button', { name: 'Nouvelle scène' }).click();
  await page.locator('[data-new-template]').evaluate(details => { (details as HTMLDetailsElement).open = true; });
  await page.getByLabel(/^Modèle de salle/).selectOption('empty');
  await page.getByRole('button', { name: 'Créer et éditer' }).click();
  const left = page.locator('[data-panel="left"]');
  const right = page.locator('[data-panel="right"]');
  // Left: the catalogue by families (no list of entities, no title, no generator); choosing an
  // object is done in the view or in the tree.
  await expect(page.locator('[data-edit-entity]')).toHaveCount(0);
  await expect(left.getByRole('heading', { name: 'Catalogue' })).toHaveCount(0);
  await expect(left.getByRole('button', { name: 'Secret visuel…' })).toHaveCount(0);
  await expect(left.locator('[data-catalog-family="construction"]')).toHaveAttribute('aria-pressed', 'true');
  // Compact catalogue (docs/engine/31): decor by room, folded sections with their count, a
  // function filter, variant groups behind « +N ».
  await left.locator('[data-catalog-family="decor"]').click();
  await expect(left.locator('[data-catalog-item="block"]')).toBeHidden();
  const office = left.locator('[data-catalog-section="decor/bureau"]');
  await expect(office).not.toHaveAttribute('open', '');
  await expect(office.locator('.catalog-count')).toHaveText(/^\d+$/);
  await office.locator('summary').click();
  await expect(left.locator('[data-catalog-item="kit:desk"]')).toBeVisible();
  await expect(left.locator('[data-catalog-item="kit:table"]')).toBeHidden();
  await left.locator('[data-catalog-more="kit:desk"]').click();
  await expect(left.locator('[data-catalog-item="kit:table"]')).toBeVisible();
  await left.locator('[data-catalog-function="mur"]').click();
  await expect(left.locator('[data-catalog-item="kit:desk"]')).toBeHidden();
  await expect(left.locator('[data-catalog-item="kit:clock"]')).toBeVisible();
  await left.locator('[data-catalog-function=""]').click();
  await expect(right.getByRole('button', { name: 'Ajouter au centre de la vue' })).toHaveCount(0);
  await expect(left.getByText(/^Matériaux \(/)).toHaveCount(0);
  const material = right.locator('[data-surface-fields]');
  const color = right.locator('[data-color-label]');
  const signals = right.locator('[data-signal-fields]');
  // Grid and rotation steps are in the bar over the view, not in the inspector.
  const tools = page.getByRole('toolbar', { name: 'Réglages et actions de l’éditeur' });
  await expect(right.getByRole('button', { name: 'Viser une cible' })).toHaveCount(0);
  await expect(right.getByLabel('Grille')).toHaveCount(0);
  await tools.getByLabel('Grille').selectOption({ label: '1 m' });
  await expect(tools.getByLabel('Grille')).toHaveValue('1');
  await tools.getByLabel('Grille').selectOption({ label: '25 cm' });
  // Props turn freely by the step; mechanisms keep quarter turns.
  await tools.getByLabel('Rotation').selectOption({ label: '15°' });
  await expect(right.locator('[data-edit-message]')).toContainText('tournent librement');
  // Nothing selected: the room summary (its settings in « Réglages niveau ») and its wiring, no object fields.
  await expect(right.getByRole('button', { name: 'Réglages du niveau…' })).toBeVisible();
  await expect(right.locator('[data-transform]')).toBeHidden();
  await expect(signals).toBeHidden();
  await expect(right.locator('[data-room-wiring]')).toBeVisible();
  // A wall: textured material (roughness, emission, metal), no wiring.
  await selectEntity(page, 'north');
  await expect(material).toBeVisible();
  // Finish is folded: the material gives right values already.
  await expect(material.getByLabel('Rugosité')).toBeHidden();
  await material.getByText('Finition (rugosité, émission, reflectivity)').click();
  await expect(material.getByLabel('Rugosité')).toBeVisible();
  await expect(material.getByLabel('Émission')).toBeVisible();
  // A wall block has nothing to set in « Fonctionnement »: not shown. Its reading view (E) is
  // offered folded (only floor-plan structure and lights have none).
  await expect(right.locator('[data-interactions]')).toBeHidden();
  await expect(right.locator('[data-reading-group]')).not.toHaveAttribute('open', '');
  await expect(right.locator('[data-entity-kind]')).toHaveText('Bloc à matériau');
  await expect(signals).toBeHidden();
  // A kit crate (added from the catalogue): colour only, and why.
  await page.getByLabel('Rechercher', { exact: true }).fill('caisse');
  await page.locator('[data-catalog-item="kit:cargo-crate"]').click();
  await expect(canvas).toHaveAttribute('data-edit-selection', 'cargo-crate-1');
  // An object's look is its model (lot C1): no « Apparence », the way to Meshs instead, with its kind.
  await expect(material).toBeHidden();
  await expect(color).toBeHidden();
  await expect(right.locator('[data-appearance]')).toBeHidden();
  await expect(right.getByText('Décor fixe')).toHaveCount(0);
  await expect(right.locator('[data-entity-kind]')).toBeHidden();
  await expect(right.locator('[data-open-meshes]')).toBeVisible();
  await expect(right.locator('[data-open-meshes-kind]')).toHaveText(/^Décor du kit · /);
  await expect(signals).toBeHidden();
  await expect(right.locator('[data-colliders-label]')).toBeHidden();
  // Maj+R (q. 841) turns the crate by the rotation step (15°) twice: a free angle of 30°.
  await canvas.focus();
  await page.keyboard.press('Shift+R');
  await page.keyboard.press('Shift+R');
  const turned = (await downloadRoom(page)).entities.find((entity: { id: string }) => entity.id === 'cargo-crate-1');
  expect(turned.angle).toBe(30);
  // A switch: colour and wiring; it keeps quarter turns (Maj+R with 15° turns it by a quarter and says why).
  await page.getByLabel('Rechercher', { exact: true }).fill('Interrupteur');
  await page.locator('[data-catalog-item="switch"]').click();
  await expect(canvas).toHaveAttribute('data-edit-selection', 'switch-1');
  await canvas.focus();
  await page.keyboard.press('Shift+R');
  await expect(right.locator('[data-edit-message]')).toContainText('quarts de tour');
  const quarter = (await downloadRoom(page)).entities.find((entity: { id: string }) => entity.id === 'switch-1');
  expect(quarter.angle).toBeUndefined();
  expect(quarter.yaw).toBe(1);
  await tools.getByLabel('Rotation').selectOption({ label: '90°' });
  await expect(material).toBeHidden();
  await expect(signals).toBeVisible();
  // A spot: its own light section (colour, intensity), no appearance block.
  await page.getByLabel('Rechercher', { exact: true }).fill('spot');
  const box = (await canvas.boundingBox())!;
  await page.locator('[data-catalog-item="spot-light"]').dragTo(canvas, { targetPosition: { x: box.width * 0.42, y: box.height * 0.5 } });
  await expect(canvas).toHaveAttribute('data-edit-selection', /^spot/);
  await expect(right.locator('[data-appearance]')).toBeHidden();
});

test('plan d’étage : étage de bureau en 2D, murs verrouillés en 3D, plafonds masqués, pièce et porte ajoutées au plan', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 60_000);
  // A room without a floor plan (the Lab opens on a demo, which has one).
  await openTestRoom(page, fixtureRoom('salles/lampe'));
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  // The header « Plan » button of the editor opens the plan (also reachable from « Nouvelle scène »).
  await page.getByRole('button', { name: 'Éditer' }).click();
  await page.getByRole('button', { name: 'Plan', exact: true }).click();
  // Note 20: the plan of an open level is looked at only; « Nouveau niveau depuis ce plan » edits it.
  await page.locator('[data-plan-fork]').click();
  const dialog = page.getByRole('dialog', { name: 'Plan d’étage' });
  const plan = dialog.locator('canvas[data-plan-canvas]');
  // Five ready plans, under the level's settings (« ⚙ Niveau » in the header).
  await dialog.getByRole('button', { name: 'Niveau', exact: true }).click();
  await expect(dialog.locator('[data-plan-preset]')).toHaveCount(5);
  await dialog.getByRole('button', { name: 'Étage de bureau' }).click();
  await expect(plan).toHaveAttribute('data-plan-rooms', '8');
  await expect(plan).toHaveAttribute('data-plan-doors', '7');
  await expect(plan).toHaveAttribute('data-plan-valid', 'true');
  await expect(dialog.locator('[data-plan-summary]')).toContainText('/150 éléments');
  if (process.env.AGI_R_SAVE_PHOTOS) await dialog.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/plan-dialog.png` });
  await dialog.getByRole('button', { name: 'Créer la salle' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Étage de bureau');
  await expect(page.locator('[data-sandbox-editor]')).toBeVisible();
  const room = await downloadRoom(page);
  expect(room.floorPlan.rooms).toHaveLength(8);
  const walls = room.entities.filter((entity: { structure?: string }) => entity.structure === 'wall');
  expect(walls.length).toBeGreaterThan(10);
  // A wall cannot be moved in 3D: no handles, transform fields off, the plan is where it changes.
  const wall = walls[0];
  await selectEntity(page, wall.id);
  await expect(page.locator('[data-structure-hint]')).toBeVisible();
  await expect(page.locator('[data-transform]').getByLabel('X (m)')).toBeDisabled();
  await expect(page.locator('[data-edit-delete]')).toBeDisabled();
  // Its appearance is still set here (material of its faces).
  await expect(page.locator('[data-surface-fields]')).toBeVisible();
  // The tree is grouped by rooms; the eye of a room hides everything in it (editor only).
  await page.getByRole('tab', { name: 'Arborescence' }).click();
  const office = page.locator('[data-tree-item="room:bureau-1"]');
  await expect(office).toContainText('Bureau 1');
  await expect(page.locator('[data-tree-item="room:shared"]')).toContainText('Murs partagés');
  await office.locator('> .scene-tree-row .scene-tree-eye').click();
  await expect(office.locator('> .scene-tree-row .scene-tree-eye')).toHaveAttribute('data-hidden', 'true');
  // (Already open when the selected wall is in it: the room of the active object opens.)
  if (await office.getAttribute('aria-expanded') !== 'true') await office.locator('> .scene-tree-row .scene-tree-toggle').click();
  await expect(office).toHaveAttribute('aria-expanded', 'true');
  await expect(office.locator('[data-tree-item="plan-floor-bureau-1"] .scene-tree-eye')).toHaveAttribute('data-hidden', 'true');
  await expect(office.locator('[data-tree-item="plan-ceiling-bureau-1"] .scene-tree-eye')).toHaveAttribute('data-hidden', 'true');
  // Shown again with the same eye; then every ceiling hidden at once.
  await office.locator('> .scene-tree-row .scene-tree-eye').click();
  await expect(office.locator('[data-tree-item="plan-floor-bureau-1"] .scene-tree-eye')).toHaveAttribute('data-hidden', 'false');
  await page.getByRole('button', { name: 'Masquer les plafonds' }).click();
  await expect(office.locator('[data-tree-item="plan-ceiling-bureau-1"] .scene-tree-eye')).toHaveAttribute('data-hidden', 'true');
  if (process.env.AGI_R_SAVE_PHOTOS) {
    await page.waitForTimeout(1000);
    await canvas.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/plan-3d.png` });
  }
  // Back in the plan from the tab « Général » of « Réglages niveau »: a new room drawn east of
  // the corridor, a door to it, applied to this room.
  await page.getByRole('button', { name: 'Réglages du niveau', exact: true }).click();
  const level = page.getByRole('dialog', { name: /^Réglages du niveau/ });
  await level.getByRole('tab', { name: 'Général' }).click();
  await expect(level).toContainText(/Plan d’étage : \d+ pièce/);
  await level.getByRole('button', { name: 'Ouvrir le plan d’étage…' }).click();
  await expect(plan).toHaveAttribute('data-plan-rooms', '8');
  // Note 20: looked at only (no pen, no « Créer »), until « Nouveau niveau depuis ce plan ».
  await expect(dialog.getByRole('button', { name: 'Pièce rectangle' })).toBeHidden();
  await expect(dialog.locator('[data-plan-read-only-note]')).toBeVisible();
  await dialog.locator('[data-plan-fork]').click();
  const box = (await plan.boundingBox())!;
  // The plan spans x −10..10 and z −7..7 around its centre: the corridor ends at x = 8.
  const scale = Math.min(box.width / 20, box.height / 14);
  const at = (x: number, z: number) => ({ x: box.x + box.width / 2 + x * scale, y: box.y + box.height / 2 + z * scale });
  const stroke = async (from: [number, number], to: [number, number]) => {
    await page.mouse.move(at(...from).x, at(...from).y);
    await page.mouse.down();
    await page.mouse.move(at(...to).x, at(...to).y, { steps: 6 });
    await page.mouse.up();
  };
  // An existing plan opens with the hand; the pen draws a room from the corridor's east wall
  // outward: it is set against that wall.
  await expect(dialog.getByRole('button', { name: 'Main' })).toHaveAttribute('aria-pressed', 'true');
  await dialog.getByRole('button', { name: 'Pièce rectangle' }).click();
  await stroke([8, -1], [10, 1]);
  await expect(plan).toHaveAttribute('data-plan-rooms', '9');
  // A sliding door 1.2 m wide: the doors tool, its kind, then a click on the wall.
  await dialog.getByRole('button', { name: 'Portes et ouvertures' }).click();
  await dialog.locator('[data-plan-doorbar] [data-opening-kind="sliding"]').click();
  await expect(dialog.locator('[data-plan-opening-width]')).toHaveValue('1.2');
  await page.mouse.click(at(8, 0).x, at(8, 0).y);
  await expect(plan).toHaveAttribute('data-plan-doors', '8');
  await expect(plan).toHaveAttribute('data-plan-selection', 'door:porte-8');
  await expect(plan).toHaveAttribute('data-plan-valid', 'true');
  // On the new room's outside wall (x = 10), nothing behind: a passage is posed as a door, shut,
  // leading nowhere (a hole would let R-01 out). The card of the new door shows: back to the tool.
  await dialog.locator('[data-plan-back-tool]').click();
  await dialog.locator('[data-plan-doorbar] [data-opening-kind="passage"]').click();
  await page.mouse.click(at(10, 0).x, at(10, 0).y);
  await expect(plan).toHaveAttribute('data-plan-doors', '9');
  await expect(plan).toHaveAttribute('data-plan-valid', 'true');
  await expect(dialog.locator('[data-plan-door-kind]')).toHaveAttribute('data-value', 'door');
  // Nothing behind: only what stays shut is offered (a door, a low passage shut by a flap).
  await expect(dialog.locator('[data-plan-door-kind] [data-opening-kind]')).toHaveCount(2);
  await expect(dialog.locator('[data-plan-door-nowhere]')).toContainText('ne mène nulle part');
  await page.keyboard.press('Delete');
  await expect(plan).toHaveAttribute('data-plan-doors', '8');
  // With the walls tool, a stroke across the meeting room (x = −6) splits it; the hand then
  // removes that wall and the two halves merge again.
  await dialog.getByRole('button', { name: 'Murs', exact: true }).click();
  await stroke([-6, 1.05], [-6, 4.95]);
  await expect(plan).toHaveAttribute('data-plan-rooms', '10');
  await dialog.getByRole('button', { name: 'Main' }).click();
  await page.mouse.click(at(-6, 3).x, at(-6, 3).y);
  await expect(plan).toHaveAttribute('data-plan-selection', 'wall:z:-6');
  await page.keyboard.press('Delete');
  await expect(plan).toHaveAttribute('data-plan-rooms', '9');
  // The new room gets the « Local technique » theme from its context bar.
  await page.mouse.click(at(9.5, 0.5).x, at(9.5, 0.5).y);
  await expect(plan).toHaveAttribute('data-plan-selection', 'room:piece-9');
  await dialog.locator('[data-plan-theme-card="technical"]').click();
  // Shapes. From inside the new room to the south, beyond its wall: it grows into an L.
  await dialog.getByRole('button', { name: 'Pièce rectangle' }).click();
  await stroke([8.6, 0], [10, 3]);
  await expect(plan).toHaveAttribute('data-plan-selection', 'room:piece-9');
  await expect(plan).toHaveAttribute('data-plan-rooms', '9');
  await expect(plan).toHaveAttribute('data-plan-valid', 'true');
  // With the walls tool, a click in the void starts a room of any shape; a click on each corner,
  // then on the first.
  await dialog.getByRole('button', { name: 'Murs', exact: true }).click();
  const corners: [number, number][] = [[8.5, -6.5], [10, -6.5], [10, -1.5], [9, -1.5], [9, -5], [8.5, -5]];
  for (const corner of corners) await page.mouse.click(at(...corner).x, at(...corner).y);
  await expect(plan).toHaveAttribute('data-plan-path', '6');
  await page.mouse.click(at(8.5, -6.5).x, at(8.5, -6.5).y);
  await expect(plan).toHaveAttribute('data-plan-path', '0');
  await expect(plan).toHaveAttribute('data-plan-rooms', '10');
  await expect(plan).toHaveAttribute('data-plan-selection', 'room:piece-10');
  await expect(plan).toHaveAttribute('data-plan-valid', 'true');
  if (process.env.AGI_R_SAVE_PHOTOS) await dialog.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/plan-shapes.png` });
  await dialog.getByRole('button', { name: 'Main' }).click();
  // The wall between the offices 1 and 2 (x = −4) dragged 0.5 m east: both offices follow.
  await stroke([-4, -3], [-3.5, -3]);
  await expect(plan).toHaveAttribute('data-plan-selection', 'wall:z:-3.5');
  await expect(plan).toHaveAttribute('data-plan-valid', 'true');
  // Undo and redo, one gesture at a time.
  await dialog.getByRole('button', { name: 'Annuler', exact: true }).click();
  await dialog.getByRole('button', { name: 'Rétablir', exact: true }).click();
  // The wheel zooms around the pointer.
  const zoom = Number(await plan.getAttribute('data-plan-scale'));
  await page.mouse.move(at(0, 0).x, at(0, 0).y);
  await page.mouse.wheel(0, -200);
  await expect.poll(async () => Number(await plan.getAttribute('data-plan-scale'))).toBeGreaterThan(zoom);
  await dialog.getByRole('button', { name: 'Créer la salle' }).click();
  await expect(dialog).toBeHidden();
  const rebuilt = await downloadRoom(page);
  expect(rebuilt.floorPlan.rooms).toHaveLength(10);
  expect(rebuilt.entities.some((entity: { id: string }) => entity.id === 'plan-floor-piece-9')).toBe(true);
  const added = rebuilt.floorPlan.rooms.find((item: { id: string }) => item.id === 'piece-9');
  expect(added.theme).toBe('technical');
  // Both shaped rooms have parts: one floor per rectangle, no wall between them.
  expect(added.parts).toHaveLength(1);
  expect(rebuilt.floorPlan.rooms.find((item: { id: string }) => item.id === 'piece-10').parts).toHaveLength(1);
  expect(rebuilt.entities.some((entity: { id: string }) => entity.id === 'plan-floor-piece-10-p2')).toBe(true);
  expect(rebuilt.floorPlan.rooms.find((item: { id: string }) => item.id === 'bureau-1').width).toBeCloseTo(4.5, 3);
  // The sliding door is a leaf in the opening, opened by a signal.
  const leaf = rebuilt.entities.find((entity: { id: string }) => entity.id === 'plan-door-porte-8');
  expect(leaf.mechanism.type).toBe('door');
  expect(leaf.size[2]).toBeCloseTo(1.2, 3);
});

test('plan d’étage : modèles, piliers, styles avec lumières, lumière du niveau, porte à signal ; arborescence : robot en tête, plafond débloqué', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 60_000);
  // A room without a floor plan: « Plan » starts a new one (the Lab opens on a demo, which has one).
  await openTestRoom(page, fixtureRoom('salles/lampe'));
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('button', { name: 'Éditer' }).click();
  await page.getByRole('button', { name: 'Plan', exact: true }).click();
  // Note 20: the plan of an open level is looked at only; « Nouveau niveau depuis ce plan » edits it.
  await page.locator('[data-plan-fork]').click();
  const dialog = page.getByRole('dialog', { name: 'Plan d’étage' });
  const plan = dialog.locator('canvas[data-plan-canvas]');
  // A new plan starts with the rectangle tool; the hall model brings its six pillars and lights.
  await expect(dialog.getByRole('button', { name: 'Pièce rectangle' })).toHaveAttribute('aria-pressed', 'true');
  await dialog.getByRole('button', { name: 'Niveau', exact: true }).click();
  await dialog.getByRole('button', { name: 'Hall à piliers' }).click();
  await expect(plan).toHaveAttribute('data-plan-rooms', '3');
  await expect(plan).toHaveAttribute('data-plan-pillars', '6');
  await expect(plan).toHaveAttribute('data-plan-valid', 'true');
  expect(Number(await plan.getAttribute('data-plan-lights'))).toBeGreaterThan(5);
  const at = async (x: number, z: number) => {
    const box = (await plan.boundingBox())!;
    const scale = Number(await plan.getAttribute('data-plan-scale'));
    const [cx, cz] = (await plan.getAttribute('data-plan-centre'))!.split(',').map(Number);
    return { x: box.x + box.width / 2 + (x - cx!) * scale, y: box.y + box.height / 2 + (z - cz!) * scale };
  };
  const click = async (x: number, z: number) => { const point = await at(x, z); await page.mouse.click(point.x, point.y); };
  // The pillar tool: a click in the hall adds one; against a wall, it is refused with its reason.
  await dialog.getByRole('button', { name: 'Pilier', exact: true }).click();
  await click(-4.5, 0);
  await expect(plan).toHaveAttribute('data-plan-pillars', '7');
  await expect(plan).toHaveAttribute('data-plan-selection', 'pillar:pilier-7');
  await click(-5.9, 0);
  await expect(plan).toHaveAttribute('data-plan-pillars', '7');
  await expect(dialog.locator('[data-plan-problems]')).toContainText('pilier');
  // Styles: the office becomes a laboratory with its lights.
  await dialog.getByRole('button', { name: 'Main' }).click();
  await click(8, 2.8);
  await expect(plan).toHaveAttribute('data-plan-selection', 'room:bureau');
  await dialog.getByRole('button', { name: 'Styles' }).click();
  await expect(dialog.locator('[data-plan-style-target]')).toContainText('Bureau');
  await dialog.locator('[data-plan-style="lab"]').click();
  await expect(dialog.locator('[data-plan-style="lab"]')).toHaveAttribute('aria-pressed', 'true');
  // The « Lumière » tool: projected shadows (the ambient light is the tree's, réponse 178).
  await dialog.getByRole('button', { name: 'Lumière', exact: true }).click();
  await expect(dialog.locator('[data-plan-ambient-open]')).toBeVisible();
  await dialog.getByLabel('Ombres projetées').check();
  // A door that only a signal opens, between the hall and the office.
  await dialog.getByRole('button', { name: 'Portes et ouvertures' }).click();
  await dialog.locator('[data-plan-doorbar] [data-opening-kind="door"]').click();
  await dialog.locator('[data-plan-auto]').uncheck();
  await click(6, 0.75);
  await expect(plan).toHaveAttribute('data-plan-doors', '3');
  await expect(dialog.locator('[data-plan-door-auto]')).not.toBeChecked();
  await expect(plan).toHaveAttribute('data-plan-valid', 'true');
  // The level's settings: a higher ceiling.
  await dialog.getByRole('button', { name: 'Niveau', exact: true }).click();
  await dialog.locator('[data-plan-height]').fill('3.4');
  await dialog.locator('[data-plan-height]').press('Enter');
  if (process.env.AGI_R_SAVE_PHOTOS) await dialog.screenshot({ path: `${process.env.AGI_R_SAVE_PHOTOS}/plan-tools.png` });
  await dialog.getByRole('button', { name: 'Créer la salle' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Hall à piliers');
  const room = await downloadRoom(page);
  expect(room.floorPlan.height).toBe(3.4);
  // A new room has the standard light (ADR 0137); its ambience is then set in the tree.
  expect(room.lighting.ambient).toBeCloseTo(1.2, 3);
  expect(room.lighting.fill.intensity).toBeCloseTo(1.8, 3);
  expect(room.lighting.sun).toBe(false);
  expect(room.entities.filter((entity: { structure?: string }) => entity.structure === 'pillar')).toHaveLength(7);
  const lights = room.entities.filter((entity: { structure?: string }) => entity.structure === 'light');
  expect(lights.some((entity: { id: string; mechanism: { shadows: boolean } }) => entity.id.startsWith('plan-light-bureau-') && entity.mechanism.shadows)).toBe(true);
  expect(room.floorPlan.rooms.find((item: { id: string }) => item.id === 'bureau').theme).toBe('lab');
  // The door to the storeroom opens as the robot comes; the new one waits for a signal.
  expect(room.links).toContainEqual(expect.objectContaining({ from: 'plan-zone-porte-reserve', to: 'plan-door-porte-reserve' }));
  expect(room.links.some((link: { to: string }) => link.to === 'plan-door-porte-3')).toBe(false);
  // The tree: « Niveau » at the root (lot C5), the robot first after its plan and settings (its
  // start), then a ceiling unlocked to be edited by hand.
  await page.getByRole('tab', { name: 'Arborescence' }).click();
  const tree = page.locator('[data-scene-tree]');
  await expect(tree.locator('[data-tree-item]').first()).toHaveAttribute('data-tree-item', 'level');
  await expect(tree.locator('[data-tree-item]:not([data-tree-item^="level"])').first()).toHaveAttribute('data-tree-item', 'robot');
  await selectEntity(page, 'plan-ceiling-hall');
  await expect(page.locator('[data-transform]').getByLabel('Y (m)')).toBeDisabled();
  await page.getByRole('tab', { name: 'Arborescence' }).click();
  const lock = page.locator('[data-tree-item="plan-ceiling-hall"] > .scene-tree-row .scene-tree-lock');
  await expect(lock).toHaveAttribute('data-locked', 'true');
  await lock.click();
  await expect(lock).toHaveAttribute('data-locked', 'false');
  await expect(page.locator('[data-transform]').getByLabel('Y (m)')).toBeEnabled();
});


test('inspecteur : champs de mécanisme en français, degrés, séquence, lentille cylindrique, matrice (INS-2)', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/portes'));
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('button', { name: 'Éditer' }).click();
  const settings = page.locator('[data-object-settings]');
  // A counter: its own word for `presses`, applied when the field is left.
  await selectEntity(page, 'plate-1-enable');
  await settings.getByLabel('Nombre d’appuis').fill('4');
  await settings.getByLabel('Nombre d’appuis').blur();
  // A slider: its opening as a direction and a distance; how far it goes by step in « Positions » (docs/35).
  await selectEntity(page, 'slider-1-gate');
  await expect(settings.locator('[data-positions="positions"]')).toBeVisible();
  await settings.getByRole('combobox', { name: /^Ouverture/ }).selectOption('east');
  let room = await downloadRoom(page);
  const byId = (id: string) => room.entities.find((entity: { id: string }) => entity.id === id).mechanism;
  expect(byId('plate-1-enable').presses).toBe(4);
  expect(byId('slider-1-gate').travel[0]).toBeGreaterThan(0);
  // A sequence: its expected order, one input at a time.
  await openTestRoom(page, fixtureRoom('salles/logique'));
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('button', { name: 'Éditer' }).click();
  await selectEntity(page, 'sequence-1-code');
  await expect(settings.locator('[data-field="steps"]')).toHaveText('A → C → B');
  await settings.getByRole('button', { name: '+ A' }).click();
  await expect(settings.locator('[data-field="steps"]')).toHaveText('A → C → B → A');
  room = await downloadRoom(page);
  expect(byId('sequence-1-code').steps).toEqual(['a', 'c', 'b', 'a']);
  // A lens: the power axis only for a cylindrical lens.
  await openTestRoom(page, fixtureRoom('salles/lentilles'));
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('button', { name: 'Éditer' }).click();
  await selectEntity(page, 'lens-convergent-1-lens');
  await expect(settings.getByLabel('Puissance')).toHaveCount(0);
  await settings.getByLabel('Forme').selectOption('cylindrical');
  await expect(settings.getByLabel('Puissance')).toBeVisible();
  // A photosensitive matrix: a click lights a cell.
  await openTestRoom(page, fixtureRoom('salles/photo-masques'));
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('button', { name: 'Éditer' }).click();
  await selectEntity(page, 'photo-matrix-1-matrix');
  await settings.locator('[data-field="pattern"] button').first().click();
  room = await downloadRoom(page);
  expect(byId('photo-matrix-1-matrix').pattern).toBe('000010000'.replace(/^0/, '?'));
});

test('affichage : texte sur plusieurs lignes, style prêt « Étiquette », couleur et réglages fins (INS-4, schéma v15)', async ({ page }) => {
  await page.goto('./?page=studio&scene=noir');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('button', { name: 'Nouvelle scène' }).click();
  await page.locator('[data-new-template]').evaluate(details => { (details as HTMLDetailsElement).open = true; });
  await page.getByLabel(/^Modèle de salle/).selectOption('empty');
  await page.getByRole('button', { name: 'Créer et éditer' }).click();
  await page.getByLabel('Rechercher', { exact: true }).fill('Marquage');
  await page.locator('[data-catalog-item="decal"]').click();
  await expect(canvas).toHaveAttribute('data-edit-selection', 'decal-1');
  // A display's content is game content (lot C1): in « Fonctionnement », with its colour.
  const appearance = page.locator('[data-interactions]');
  await expect(page.locator('[data-appearance]')).toBeHidden();
  await appearance.getByLabel('Contenu').selectOption('text');
  // The text keeps something to show at once; its look has ready-made presets.
  const text = appearance.getByLabel(/^Texte \(4 lignes/);
  await expect(text).toHaveValue('Texte');
  await text.fill('CASIER 4\nCode : 4 1 7');
  await text.blur();
  await appearance.getByRole('button', { name: 'Étiquette' }).click();
  await expect(appearance.getByLabel('Police')).toHaveValue('mono');
  await expect(appearance.getByLabel('Couleur', { exact: true })).toHaveValue('#1c1c1c');
  await appearance.getByLabel('Alignement').selectOption('center');
  let room = await downloadRoom(page);
  let decal = room.entities.find((entity: { id: string }) => entity.id === 'decal-1');
  expect(room.schemaVersion).toBe(ROOM_SCHEMA_VERSION);
  expect(decal.mechanism.text).toBe('CASIER 4\nCode : 4 1 7');
  expect(decal.mechanism.textStyle).toEqual({ font: 'mono', bold: false, align: 'center', size: 0.7, background: '#f4f1e8' });
  expect(decal.color).toBe('#1c1c1c');
  // « Peint » comes back to the plain look: no style is saved.
  await appearance.getByRole('button', { name: 'Peint' }).click();
  room = await downloadRoom(page);
  decal = room.entities.find((entity: { id: string }) => entity.id === 'decal-1');
  expect(decal.mechanism.textStyle).toBeUndefined();
});

test('fiches : terminal (réponses en liste, test de réponse), crans du levier un par un, mécanisme sans réglage (INS-5)', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/focus'));
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('button', { name: 'Éditer' }).click();
  const settings = page.locator('[data-object-settings]');
  await selectEntity(page, 'terminal');
  // Its reading view (E) is offered, folded (it is filled after the selection).
  await expect(page.locator('[data-reading-group]')).toBeVisible();
  // A trial uses the game's rule: case and surrounding spaces do not matter.
  const trial = settings.getByLabel('Tester une réponse');
  await trial.fill('  HUIT ');
  await expect(settings.locator('[data-answer-verdict]')).toContainText('Acceptée');
  await trial.fill('neuf');
  await expect(settings.locator('[data-answer-verdict]')).toContainText('Refusée');
  // One more accepted answer, then the first one removed.
  await settings.getByRole('button', { name: '+ Ajouter une réponse' }).click();
  await settings.getByLabel('Réponse acceptée 3').fill('Neuf');
  await settings.getByLabel('Réponse acceptée 3').blur();
  await selectEntity(page, 'terminal');
  await expect(settings.getByLabel('Réponse acceptée 3')).toHaveValue('Neuf');
  await settings.getByRole('button', { name: 'Retirer la réponse 1' }).click();
  // The lever: a detent added after the first one (chosen by default), then moved with the slider.
  await selectEntity(page, 'lever');
  const preview = settings.locator('[data-step-preview="lever"]');
  await expect(preview.locator('.step-mark')).toHaveCount(3);
  await preview.getByRole('button', { name: '+ Cran après celui-ci' }).click();
  await expect(preview.locator('.step-mark')).toHaveCount(4);
  await expect(preview).toContainText('Cran 2 sur 4');
  const slider = preview.locator('[data-detent-angle]');
  await slider.fill('-10');
  await slider.dispatchEvent('change');
  await expect(preview).toContainText('-10°');
  // A mechanism without settings says what it does.
  await selectEntity(page, 'crank-lamp');
  await expect(settings).toContainText('S’allume quand son entrée est active.');
  const room = await downloadRoom(page);
  const byId = (id: string) => room.entities.find((entity: { id: string }) => entity.id === id).mechanism;
  expect(byId('terminal').answers).toEqual(['huit', 'Neuf']);
  expect(byId('lever').detents.map((value: number) => Math.round(value * 180 / Math.PI))).toEqual([-34, -10, 0, 34]);
});

test('surface : une seule couleur, motif répété ou image ajustée à la face (INS-3)', async ({ page }) => {
  await page.goto('./?page=studio&scene=noir');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('button', { name: 'Nouvelle scène' }).click();
  await page.locator('[data-new-template]').evaluate(details => { (details as HTMLDetailsElement).open = true; });
  await page.getByLabel(/^Modèle de salle/).selectOption('empty');
  await page.getByRole('button', { name: 'Créer et éditer' }).click();
  await page.getByLabel('Rechercher', { exact: true }).fill('Bloc');
  await page.locator('[data-catalog-item="block"]').click();
  await expect(canvas).toHaveAttribute('data-edit-selection', 'block-1');
  const appearance = page.locator('[data-appearance]');
  // Without a material: the body colour only, no tint nor placement.
  await expect(appearance.getByLabel('Couleur', { exact: true })).toBeVisible();
  await expect(appearance.getByLabel('Couleur du matériau')).toBeHidden();
  await expect(appearance.getByRole('radio', { name: 'Motif répété' })).toBeHidden();
  // With a material: its tint replaces the body colour; a repeated pattern by default.
  await page.locator('.image-picker[data-picker="surface-material"] button[data-value="marble"]').click();
  await expect(appearance.getByLabel('Couleur', { exact: true })).toBeHidden();
  await expect(appearance.getByLabel('Couleur du matériau')).toBeVisible();
  await expect(appearance.getByRole('radio', { name: 'Motif répété' })).toBeChecked();
  await expect(appearance.getByLabel('Motif (m)')).toBeVisible();
  // One picture fitted to the face: the pattern size and turn no longer apply, so they are hidden.
  await appearance.getByRole('radio', { name: 'Image ajustée à la face' }).check();
  await expect(appearance.getByLabel('Motif (m)')).toBeHidden();
  await expect(appearance.getByLabel('Rotation du motif')).toBeHidden();
  let block = (await downloadRoom(page)).entities.find((entity: { id: string }) => entity.id === 'block-1');
  expect(block.surface).toMatchObject({ material: 'marble', uv: { mode: 'fit' } });
  await appearance.getByRole('radio', { name: 'Motif répété' }).check();
  block = (await downloadRoom(page)).entities.find((entity: { id: string }) => entity.id === 'block-1');
  expect(block.surface.uv).toBeUndefined();
  await expect(appearance.getByLabel('Motif (m)')).toBeVisible();
});

test('connexions dans les fiches (INS-6)', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/focus'));
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('button', { name: 'Éditer' }).click();
  const settings = page.locator('[data-object-settings]');
  // The card says what drives the part, by name.
  await selectEntity(page, 'crank-lamp');
  await expect(settings.locator('[data-driven-line]')).toContainText('S’allume quand :');
  // A comparator says, in words, which step of which control makes it active (docs/35).
  await selectEntity(page, 'lever-threshold');
  await expect(settings.locator('[data-driven-line]')).toHaveText('Actif quand « Levier à trois crans » est au cran 3.');
  // Links carry no ratio any more: the parts' positions do that.
  await expect(page.locator('[data-connections] .link-factor')).toHaveCount(0);
});

test('crans et nombres : positions d’une pièce, comparateur, « au cran… » dans les connexions (SN-2)', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/focus'));
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('button', { name: 'Éditer' }).click();
  const settings = page.locator('[data-object-settings]');
  const connections = page.locator('[data-connections]');
  // The comparator of the crank: equal to 4, set to « at least 5 ».
  await selectEntity(page, 'crank-window');
  await expect(settings.getByLabel('Actif quand le nombre reçu est')).toHaveValue('equal');
  await settings.getByLabel('Actif quand le nombre reçu est').selectOption('at-least');
  await settings.getByLabel('Nombre', { exact: true }).fill('5');
  await settings.getByLabel('Nombre', { exact: true }).blur();
  await expect(settings.locator('[data-driven-line]')).toHaveText('Actif quand « Manivelle à huit crans » est au cran 5 ou plus.');
  // A yes/no input follows a lever « at step… »: a comparator is added in between.
  await selectEntity(page, 'lever-lamp');
  await connections.getByRole('button', { name: /^Déconnecter/ }).click();
  await connections.getByLabel(/commandée par/).selectOption('step:lever');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-edit-selection', /^compare/);
  await settings.getByLabel('Nombre', { exact: true }).fill('2');
  await settings.getByLabel('Nombre', { exact: true }).blur();
  let room = await downloadRoom(page);
  const comparator = room.entities.find((entity: { id: string; mechanism?: { type: string } }) => entity.mechanism?.type === 'compare' && entity.id.startsWith('compare'));
  expect(comparator.mechanism).toEqual({ type: 'compare', mode: 'equal', value: 2 });
  expect(room.links).toEqual(expect.arrayContaining([{ from: 'lever', to: comparator.id, input: 'in' }, { from: comparator.id, to: 'lever-lamp', input: 'in' }]));
  // « Égal à » accepts a margin, written in the room only when it is not zero; another mode drops it.
  await expect(settings.getByLabel('Tolérance (±)')).toHaveValue('0');
  await settings.getByLabel('Tolérance (±)').fill('0.5');
  await settings.getByLabel('Tolérance (±)').blur();
  room = await downloadRoom(page);
  expect(room.entities.find((entity: { id: string }) => entity.id === comparator.id).mechanism).toEqual({ type: 'compare', mode: 'equal', value: 2, tolerance: 0.5 });
  await settings.getByLabel('Actif quand le nombre reçu est').selectOption('at-least');
  await expect(settings.getByLabel('Tolérance (±)')).toBeHidden();
  room = await downloadRoom(page);
  expect(room.entities.find((entity: { id: string }) => entity.id === comparator.id).mechanism).toEqual({ type: 'compare', mode: 'at-least', value: 2 });
  // A lens turned by a lever: its positions, regular, then one value per step.
  await openTestRoom(page, fixtureRoom('salles/lentilles'));
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('button', { name: 'Éditer' }).click();
  await selectEntity(page, 'lens-convergent-1-lens');
  const positions = settings.locator('[data-positions="positions"]');
  await expect(positions).toContainText('Selon le cran de « Levier de la lentille » (2 crans)');
  await expect(settings.locator('[data-driven-line]')).toHaveText('Tourne selon le cran de : Levier de la lentille.');
  await positions.getByRole('radio', { name: 'Une valeur par cran' }).check();
  await expect(positions.getByLabel('Cran 2 (°)')).toHaveValue('0');
  await positions.getByLabel('Cran 2 (°)').fill('10');
  await positions.getByLabel('Cran 2 (°)').blur();
  room = await downloadRoom(page);
  const lens = room.entities.find((entity: { id: string }) => entity.id === 'lens-convergent-1-lens').mechanism;
  expect(room.schemaVersion).toBe(ROOM_SCHEMA_VERSION);
  expect(lens.positions.table[1]).toBe(10);
  expect(lens.positions.table[0]).toBeCloseTo(-90, 2);
});

test('catalogue compact : une porte du kit fonctionne dès l’ajout, son modèle se change dans l’inspecteur (docs/engine/31)', async ({ page }) => {
  await page.goto('./?page=studio&scene=noir');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('button', { name: 'Nouvelle scène' }).click();
  await page.locator('[data-new-template]').evaluate(details => { (details as HTMLDetailsElement).open = true; });
  await page.getByLabel(/^Modèle de salle/).selectOption('empty');
  await page.getByRole('button', { name: 'Créer et éditer' }).click();
  const right = page.locator('[data-panel="right"]');
  await page.getByLabel('Rechercher', { exact: true }).fill('porte battante');
  await page.locator('[data-catalog-item="kit:swing-door"]').click();
  await expect(canvas).toHaveAttribute('data-edit-selection', 'swing-door-1');
  // A working door: hinged, with its wiring offered.
  await expect(right.locator('[data-field="door-motion"]')).toHaveValue('swing');
  await expect(right.locator('[data-signal-fields]')).toBeVisible();
  // Another look, same door: variants first, then every door model.
  const model = right.locator('[data-model-choice]');
  await expect(model).toBeVisible();
  await expect(model.locator('optgroup[label="Variantes"] option')).toHaveCount(4);
  await model.selectOption('wooden-door');
  await expect(async () => {
    const door = (await downloadRoom(page)).entities.find((entity: { id: string }) => entity.id === 'swing-door-1');
    expect(door.model).toBe('wooden-door');
    expect(door.mechanism).toMatchObject({ type: 'door', swing: { hinge: '-x', toward: '-z' } });
  }).toPass();
  // A speaker added from the decor of announcements is a speaker too.
  await page.getByLabel('Rechercher', { exact: true }).fill('pavillon');
  await page.locator('[data-catalog-item="kit:pa-horn"]').click();
  await expect(canvas).toHaveAttribute('data-edit-selection', 'pa-horn-1');
  const horn = (await downloadRoom(page)).entities.find((entity: { id: string }) => entity.id === 'pa-horn-1');
  expect(horn.mechanism.type).toBe('speaker');
});
