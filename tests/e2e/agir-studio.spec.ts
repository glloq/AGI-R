// AGI-R Studio : une seule interface pour construire, configurer et tester.
import { expect, test, type Page } from '@playwright/test';

async function downloadRoom(page: Page) {
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Télécharger la salle JSON' }).click();
  const { readFileSync } = await import('node:fs');
  return JSON.parse(readFileSync((await (await pending).path())!, 'utf8'));
}

test('crée une salle depuis un modèle, y glisse des éléments du catalogue et peint une face', async ({ page }) => {
  await page.goto('./?page=studio');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await page.locator('[data-new-room] summary').click();
  await page.getByLabel(/^Modèle de salle/).selectOption('empty');
  await page.getByLabel('Largeur (m)').fill('4');
  await page.getByRole('button', { name: 'Créer et éditer' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Salle vide');
  await expect(page.locator('[data-sandbox-editor]')).toBeVisible();
  const box = (await canvas.boundingBox())!;
  // A crate dropped on the floor lands on it, aligned on the grid.
  await page.getByLabel('Rechercher', { exact: true }).fill('caisse');
  await page.locator('[data-catalog-item="kit:cargo-crate"]').dragTo(canvas, { targetPosition: { x: box.width * 0.5, y: box.height * 0.8 } });
  await expect(canvas).toHaveAttribute('data-edit-selection', 'cargo-crate-1');
  // A ceiling light dropped on the floor is refused (red preview, explanation).
  await page.getByLabel('Rechercher', { exact: true }).fill('plafonnier');
  await page.locator('[data-catalog-item="ceiling-light"]').dragTo(canvas, { targetPosition: { x: box.width * 0.5, y: box.height * 0.85 } });
  await expect(page.locator('[data-edit-message]')).toContainText('au plafond');
  // A material dropped on the floor paints its top face only.
  await page.getByLabel('Rechercher', { exact: true }).fill('carrelage');
  await page.locator('[data-catalog-item="material:tiles"]').dragTo(canvas, { targetPosition: { x: box.width * 0.3, y: box.height * 0.92 } });
  const room = await downloadRoom(page);
  const crate = room.entities.find((entity: { id: string }) => entity.id === 'cargo-crate-1');
  expect(crate.position[1]).toBeCloseTo(0.25, 2);
  expect(Math.abs(crate.position[0] / 0.25 - Math.round(crate.position[0] / 0.25))).toBeLessThan(1e-6);
  const floor = room.entities.find((entity: { id: string }) => entity.id === 'floor');
  expect(floor.surface.faces.top.material).toBe('tiles');
  expect(floor.surface.material).toBe('concrete');
  expect(room.entities.some((entity: { id: string }) => entity.id === 'ceiling-light-1')).toBe(false);
});

test('vise une cible avec le spot, place le départ du robot, puis joue la salle', async ({ page }) => {
  await page.goto('./?page=studio');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await page.locator('[data-new-room] summary').click();
  await page.getByLabel(/^Modèle de salle/).selectOption('optics-lab');
  await page.getByRole('button', { name: 'Créer et éditer' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Laboratoire optique');
  const before = await downloadRoom(page);
  const yaw = before.entities.find((entity: { id: string }) => entity.id === 'spot').mechanism.yaw;
  await page.locator('[data-sandbox-editor]').getByLabel(/^Entité/).selectOption('spot');
  await page.getByRole('button', { name: 'Viser une cible' }).click();
  await expect(canvas).toHaveAttribute('data-studio-tool', 'aim');
  const box = (await canvas.boundingBox())!;
  await canvas.click({ position: { x: box.width * 0.5, y: box.height * 0.9 } });
  await expect(canvas).not.toHaveAttribute('data-studio-tool', 'aim');
  await page.getByRole('button', { name: 'Placer le départ du robot' }).click();
  await canvas.click({ position: { x: box.width * 0.35, y: box.height * 0.85 } });
  const after = await downloadRoom(page);
  expect(after.entities.find((entity: { id: string }) => entity.id === 'spot').mechanism.yaw).not.toBeCloseTo(yaw, 3);
  expect(after.spawn).not.toEqual(before.spawn);
  await page.getByRole('button', { name: 'Jouer' }).click();
  await expect(page.locator('[data-sandbox-editor]')).toBeHidden();
  await expect.poll(async () => (await canvas.getAttribute('data-robot-position'))!.split(',').map(Number).slice(0, 1)[0])
    .toBeCloseTo(after.spawn[0], 1);
});

test('les panneaux se masquent et la vue garde la place libérée', async ({ page }) => {
  await page.goto('./?page=studio&scene=switch');
  const stage = page.locator('.stage');
  await expect(page.locator('canvas[data-robot-model]')).toBeVisible();
  const wide = (await stage.boundingBox())!.width;
  await page.getByRole('button', { name: 'Catalogue', exact: true }).click();
  await page.getByRole('button', { name: 'Inspecteur', exact: true }).click();
  await expect(page.locator('[data-panel="left"]')).toBeHidden();
  await expect.poll(async () => (await stage.boundingBox())!.width).toBeGreaterThan(wide + 300);
  await page.reload();
  await expect(page.locator('[data-panel="left"]')).toBeHidden();
  await page.getByRole('button', { name: 'Catalogue', exact: true }).click();
  await expect(page.locator('[data-panel="left"]')).toBeVisible();
});

test('le catalogue montre des vignettes ; un tableau au mur se règle par images ; la salle se redimensionne', async ({ page }) => {
  await page.goto('./?page=studio');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await expect(page.locator('[data-catalog-item="kit:table"] img')).toHaveAttribute('src', /^data:image\/png/, { timeout: 20_000 });
  await page.locator('[data-new-room] summary').click();
  await page.getByLabel(/^Modèle de salle/).selectOption('empty');
  await page.getByRole('button', { name: 'Créer et éditer' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Salle vide');
  const box = (await canvas.boundingBox())!;
  await page.getByLabel('Rechercher', { exact: true }).fill('tableau');
  await page.locator('[data-catalog-item="painting"]').dragTo(canvas, { targetPosition: { x: box.width * 0.5, y: box.height * 0.12 } });
  await expect(canvas).toHaveAttribute('data-edit-selection', 'painting-1');
  await page.getByRole('button', { name: 'Réglages de l’objet…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Réglages avancés' });
  await expect(dialog).toBeVisible();
  await dialog.locator('[data-tile="map"]').click();
  await dialog.getByRole('button', { name: 'Fermer' }).click();
  await page.getByRole('button', { name: 'Réglages de la salle…' }).click();
  await dialog.getByLabel('Largeur (m)').fill('8');
  await dialog.getByRole('button', { name: 'Redimensionner' }).click();
  await dialog.getByRole('button', { name: 'Fermer' }).click();
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Télécharger la salle JSON' }).click();
  const { readFileSync } = await import('node:fs');
  const room = JSON.parse(readFileSync((await (await pending).path())!, 'utf8'));
  const painting = room.entities.find((entity: { id: string }) => entity.id === 'painting-1');
  expect(painting.mechanism.artwork).toBe('map');
  const east = room.entities.find((entity: { id: string }) => entity.id === 'east');
  expect(2 * east.position[0] - east.size[0]).toBeCloseTo(8, 3);
});

test('sélection multiple : Maj+clic, duplication et suppression du groupe ; verrouiller empêche la sélection dans la vue', async ({ page }) => {
  await page.goto('./?page=studio');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await page.locator('[data-new-room] summary').click();
  await page.getByLabel(/^Modèle de salle/).selectOption('empty');
  await page.getByRole('button', { name: 'Créer et éditer' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Salle vide');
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
  const panel = page.locator('[data-sandbox-editor]');
  await panel.getByLabel(/^Entité/).selectOption('cargo-crate-1');
  await page.keyboard.down('Shift');
  await page.mouse.click(x2, y2);
  await page.keyboard.up('Shift');
  await expect(canvas).toHaveAttribute('data-edit-group', '2');
  await page.getByRole('button', { name: 'Dupliquer', exact: true }).click();
  await expect(canvas).toHaveAttribute('data-edit-group', '2');
  await expect(panel.getByLabel(/^Entité/).locator('option[value="cargo-crate-2-copy-1"]')).toHaveCount(1);
  await canvas.focus();
  await page.keyboard.press('Delete');
  await expect(panel.getByLabel(/^Entité/).locator('option[value^="cargo-crate-1-copy"]')).toHaveCount(0);
  await expect(panel.getByLabel(/^Entité/).locator('option[value="cargo-crate-2-copy-1"]')).toHaveCount(0);
  // Lock crate 2: a click on it no longer selects it.
  await panel.getByLabel(/^Entité/).selectOption('cargo-crate-2');
  await page.getByRole('button', { name: 'Verrouiller', exact: true }).click();
  await panel.getByLabel(/^Entité/).selectOption('');
  await page.mouse.click(x2, y2);
  await expect(canvas).not.toHaveAttribute('data-edit-selection', 'cargo-crate-2');
});

test('exporte la salle en JSON puis la rouvre en édition depuis le panneau Fichiers', async ({ page }) => {
  await page.goto('./?page=studio&scene=materials');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter la salle JSON' }).click();
  const { readFileSync } = await import('node:fs');
  const text = readFileSync((await (await pending).path())!, 'utf8');
  expect(JSON.parse(text).id).toBe('materials-lab');
  await page.getByLabel('Ouvrir une salle JSON').setInputFiles({ name: 'salle.json', mimeType: 'application/json', buffer: Buffer.from(text) });
  await expect(page.locator('[data-sandbox-editor]')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Matériaux et marquages');
  await page.getByLabel('Ouvrir une salle JSON').setInputFiles({ name: 'cassee.json', mimeType: 'application/json', buffer: Buffer.from('{"schemaVersion":9}') });
  await expect(page.locator('[data-edit-status]')).toContainText(/schemaVersion|version/i);
});

test('choisit le modèle de salle et le matériau d’une face par leur image', async ({ page }) => {
  await page.goto('./?page=studio');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await page.locator('[data-new-room] summary').click();
  // Every room model has a 3D thumbnail; clicking it selects the model.
  await expect(page.locator('.image-picker-large img')).toHaveCount(8, { timeout: 30_000 });
  await page.locator('.image-picker-large button[data-value="office"]').click();
  await expect(page.getByLabel(/^Modèle de salle/)).toHaveValue('office');
  await page.getByRole('button', { name: 'Créer et éditer' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Bureau');
  await page.locator('[data-sandbox-editor]').getByLabel(/^Entité/).selectOption('floor');
  // A material tile applies at once, with its pattern rotation kept in the document.
  await page.locator('[data-sandbox-editor]').getByLabel('Rotation du motif').selectOption('90');
  await page.locator('.image-picker[data-picker="surface-material"] button[data-value="marble"]').click();
  const room = await downloadRoom(page);
  const floor = room.entities.find((entity: { id: string }) => entity.id === 'floor');
  expect(floor.surface.material).toBe('marble');
  expect(floor.surface.rotation).toBe(90);
  expect(room.entities.some((entity: { model?: string }) => entity.model === 'desk')).toBe(true);
});

test('aligne la sélection : poser sur la surface dessous et coller à la paroi', async ({ page }) => {
  await page.goto('./?page=studio');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await page.locator('[data-new-room] summary').click();
  await page.getByLabel(/^Modèle de salle/).selectOption('office');
  await page.getByLabel('Largeur (m)').fill('5');
  await page.getByLabel('Profondeur (m)').fill('5');
  await page.getByRole('button', { name: 'Créer et éditer' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Bureau');
  const inspector = page.locator('[data-sandbox-editor]');
  // Lift the bin into the air, then drop it back onto the floor.
  await inspector.getByLabel(/^Entité/).selectOption('bin');
  await inspector.getByLabel('Y (m)').fill('1.4');
  await inspector.getByRole('button', { name: 'Appliquer à l’entité' }).click();
  await inspector.getByLabel('Aligner la sélection').selectOption('drop');
  await expect(inspector.getByLabel('Y (m)')).toHaveValue('0.226');
  // The water cooler slides against the east wall (x = 2.5, half width 0.16).
  await inspector.getByLabel(/^Entité/).selectOption('water-cooler');
  await inspector.getByLabel('X (m)').fill('1.2');
  await inspector.getByRole('button', { name: 'Appliquer à l’entité' }).click();
  await inspector.getByLabel('Aligner la sélection').selectOption('wall');
  await expect(inspector.getByLabel('X (m)')).toHaveValue('2.339');
});

test('relie un signal en cliquant le récepteur dans la vue', async ({ page }) => {
  await page.goto('./?page=studio');
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await page.locator('[data-new-room] summary').click();
  await page.getByLabel(/^Modèle de salle/).selectOption('optics-lab');
  await page.getByRole('button', { name: 'Créer et éditer' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Laboratoire optique');
  const panel = page.locator('[data-sandbox-editor]');
  // Remove the model's receiver → indicator link, then draw it again in the view.
  await panel.getByRole('button', { name: 'Déconnecter' }).click();
  expect((await downloadRoom(page)).links).toEqual([]);
  await panel.getByLabel(/^Entité/).selectOption('indicator');
  await page.getByRole('button', { name: 'Centrer la vue' }).click();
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
  await panel.getByLabel(/^Entité/).selectOption('receiver');
  await page.getByRole('button', { name: 'Relier dans la vue' }).click();
  await expect(canvas).toHaveAttribute('data-studio-tool', 'link');
  await page.mouse.click(x, y);
  await expect(panel.locator('[data-edit-message]')).toContainText('Relié');
  expect((await downloadRoom(page)).links).toEqual([{ from: 'receiver', to: 'indicator', input: 'in' }]);
});
