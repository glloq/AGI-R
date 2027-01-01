// FINITION-1 (docs/190) : ce que l'auteur lit et retrouve au bon moment dans les onglets du Lab.
import { expect, test, type Locator } from '@playwright/test';
import { fixtureRoom, openTestRoom, openTool, selectEntity } from './helpers';
import { hooks } from './ui';

test.use({ viewport: { width: 1366, height: 768 } });

/** Where a point of the room shows on the screen, rounded to the pixel. */
async function shown(view: Locator, point: string) {
  await view.evaluate((canvas, value) => {
    delete (canvas as HTMLCanvasElement).dataset.tubeProbeScreen;
    canvas.parentElement!.dataset.tubeProbe = value;
  }, point);
  await expect(view).toHaveAttribute('data-tube-probe-screen', /,/);
  return (await view.getAttribute('data-tube-probe-screen'))!.split(',').map(value => Math.round(Number(value)));
}

test('Construire : refus dit dans la vue, nom de la vignette, vue et choix gardés après un essai, export prévenu', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'actuator');
  await left.locator('[data-equipment-model="kit:wall-button"]').press('Enter');
  const name = page.locator('[data-edit-label]');
  await expect(name).toHaveValue('Bouton mural');

  // A wire aimed at the floor is refused where the author looks, not at the end of the inspector.
  await page.locator('[data-tool-link]').click();
  const [x, y] = await shown(view, '-2.4,0,0.6');
  await page.mouse.click(x!, y!);
  const notice = page.locator('[data-edit-notice]');
  await expect(notice).toBeVisible();
  await expect(notice).toHaveAttribute('data-kind', 'refused');
  await notice.click();
  await expect(notice).toBeHidden();

  // The view turned and brought closer, then the level tried: the author comes back to the same picture.
  await page.mouse.move(x!, y!);
  await page.mouse.wheel(0, -400);
  await expect.poll(async () => (await shown(view, '3,0,6')).join()).not.toBe('');
  await page.waitForTimeout(500);
  const before = await shown(view, '3,0,6');
  await page.locator(hooks.tester).click();
  await expect(page.locator(hooks.editer)).toBeVisible();
  await page.locator(hooks.editer).click();
  await expect(page.locator(hooks.tester)).toBeVisible();
  await expect(name).toHaveValue('Bouton mural');
  await expect.poll(async () => { const after = await shown(view, '3,0,6'); return Math.max(...after.map((value, k) => Math.abs(value - before[k]!))); }).toBeLessThan(4);

  // The export says the level has no end, and leads to the list that repairs it.
  await page.locator(hooks.open.exporter).click();
  const review = page.locator('[data-export-review]');
  await expect(review.locator('li')).not.toHaveCount(0);
  await expect(review).toContainText('Bouton mural');
  await review.locator('[data-export-review-open]').click();
  await expect(page.locator(hooks.dialog.exporter)).toBeHidden();
  await expect(page.locator(hooks.dialog.reglagesNiveau)).toBeVisible();
});

test('Animer, Orchestrer, ZIA : un réglage à un seul endroit, un dialogue ouvert bien cadré', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/reactions'), { edit: true });
  await selectEntity(page, 'hall-switch');
  await page.locator(hooks.atelier.animer).click();
  await page.locator('[data-anim-preset="blink"]').click();
  await expect(page.locator('[data-anim-behaviour-settings] [data-key="param.period"]')).toBeVisible();
  const track = page.locator('[data-anim-track-settings]');
  await expect(track.locator('[data-key="param.period"]')).toBeHidden();
  await track.locator('summary').first().click();
  await expect(track.locator('[data-key="param.period"]')).toBeVisible();

  await page.locator(hooks.atelier.orchestrer).click();
  await expect(page.locator('[data-mixed-new]')).toBeVisible();
  await expect(page.locator('[data-links]')).toBeHidden();
  const [create, focus] = await Promise.all(['[data-mixed-new]', '[data-auto-focus]'].map(hook => page.locator(hook).boundingBox()));
  expect(Math.abs(create!.y + create!.height / 2 - focus!.y - focus!.height / 2)).toBeLessThan(6);

  await page.locator(hooks.atelier.zia).click();
  await page.locator('[data-dlg-object="hall-switch"] [data-dlg-object-add]').click();
  const graph = page.locator('[data-dlg-graph]');
  await expect(graph).toBeVisible();
  // Placed in the middle of the graph, not left at its corner.
  await expect(graph.locator('> g')).not.toHaveAttribute('transform', 'translate(30 30) scale(1)');
});

test('Échap lâche l’objet posé d’une vignette ; un modèle publié depuis Meshs s’ouvre dans « Mes modèles » (FINITION-2)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'actuator');
  await left.locator('[data-equipment-model="kit:wall-button"]').press('Enter');
  await expect(page.locator('[data-edit-label]')).toHaveValue('Bouton mural');
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-edit-label]')).toBeHidden();

  await page.locator(hooks.atelier.meshs).click();
  await page.locator('[data-mesh-primitive="box"]').click();
  // The shape's window leaves the toolbar of the view free.
  const [shape, bar] = await Promise.all(['.mesh-shape-window', '.mesh-topbar'].map(hook => page.locator(hook).first().boundingBox()));
  expect(shape!.y).toBeGreaterThanOrEqual(bar!.y + bar!.height - 1);
  await page.locator('[data-mesh-publish]').first().click();
  await expect(page.locator('.mesh-dock')).toContainText('Publié', { timeout: 30_000 });
  await page.locator(hooks.atelier.construire).click();
  await left.locator('[data-left-tab="catalog"]').click();
  await expect(left.locator('[data-catalog-family="models"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(left.locator('[data-catalog-item^="model:"]').first()).toBeVisible();
});

test('Tapis et conduits : un tracé toujours posable, refus dit dans la vue, dernier point retiré (FINITION-3)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  const click = async (point: string) => {
    const [x, y] = await shown(view, point);
    await page.mouse.click(x!, y!);
  };
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'platform');
  await left.locator('[data-platform-tab="belt"]').click();
  await left.locator('[data-conveyor-draw]').click();
  await click('-1.5,0.4,0.5');
  await click('0.5,0.4,0.5');
  await click('0.6,0.4,0.5');
  const notice = page.locator('[data-edit-notice]');
  await expect(notice).toHaveAttribute('data-kind', 'refused');
  await expect(notice).toBeVisible();
  await click('0.5,0.4,2');
  await page.keyboard.press('Enter');
  await expect(left.locator('[data-conveyor-chosen]')).toContainText('Tapis 1');
  // Its settings are the inspector's alone.
  await expect(left.locator('[data-conveyor-settings]')).toHaveCount(0);
  await expect(page.locator('[data-panel="right"] [data-conveyor-line-speed]')).toBeVisible();
  await expect(page.locator('[data-model-choice-label]')).toBeHidden();
  // Its last point taken off: the tool used to stop there.
  await click('0.5,0.4,2');
  await page.keyboard.press('Delete');
  await expect(view).toHaveAttribute('data-conveyor-points', /^[^;]+;[^;]+$/);
  await expect(left.locator('[data-conveyor-chosen]')).toContainText('Glissez une boule');

  await openTool(left, 'ducts');
  await click('-2,0,4');
  await click('0.4,0,4');
  await click('0.5,0,4.1');
  await expect(left.locator('[data-duct-message]')).toContainText('Trop près du dernier point');
  await expect(view).toHaveAttribute('data-duct-draft', '2');
  await left.locator('[data-duct-undo-point]').click();
  await expect(view).toHaveAttribute('data-duct-draft', '1');
  await page.keyboard.press('Escape');
  expect(errors).toEqual([]);
});

test('Exporter répond dans sa fenêtre (FINITION-3)', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/reactions'), { edit: true });
  await page.locator(hooks.open.exporter).click();
  const dialog = page.locator(hooks.dialog.exporter);
  await expect(dialog.locator('[data-export-done]')).toBeHidden();
  const pending = page.waitForEvent('download');
  await dialog.locator(hooks.exportJeu).click();
  await expect(dialog.locator('[data-export-done]')).toContainText((await pending).suggestedFilename());
});

test('Ce que l’on a choisi se règle dans l’inspecteur : conduit, tracé, pièce entière (FINITION-4)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  const inspector = page.locator('[data-tool-inspector]');
  const click = async (point: string) => {
    const [x, y] = await shown(view, point);
    await page.mouse.click(x!, y!);
  };
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'ducts');
  await left.locator('[data-duct-item]').first().click();
  await expect(inspector.locator('[data-duct-chosen]')).toBeVisible();
  await expect(inspector.locator('[data-duct-style="chosen"]')).toBeVisible();
  await expect(left.locator('[data-duct-chosen]')).toHaveCount(0);

  // A cable: its settings go to the inspector once laid, and come back for the next one.
  await openTool(left, 'cable');
  await expect(left.locator('[data-route-panel]')).toBeVisible();
  await expect(inspector.locator('[data-duct-chosen]')).toHaveCount(0);
  await click('-1.5,0,3.5');
  await click('0.5,0,3.5');
  await page.keyboard.press('Enter');
  await expect(inspector.locator('[data-route-panel]')).toBeVisible();
  await expect(left.locator('[data-route-chosen-hint]')).toBeVisible();
  // The level's light asked from the tree takes the inspector.
  await left.locator(hooks.leftTab.arborescence).click();
  await page.locator('[data-tree-item="global-light"] .scene-tree-label').first().click();
  await expect(page.locator('[data-light-inspector="level"]')).toBeVisible();
  await expect(inspector.locator('[data-route-panel]')).toHaveCount(0);
});

test('« Toute la pièce » : taille, place et lumière avec le reste (FINITION-4)', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  const floor = 'plan-floor-hall';
  await selectEntity(page, floor);
  const section = page.locator('.plan-element');
  await section.locator('[data-surface-tab="room"]').click();
  const width = section.locator('[data-plan-room-figure="width"]');
  const before = Number(await width.inputValue());
  await width.fill('0.4');
  await width.press('Enter');
  await expect(page.locator('[data-edit-notice]')).toContainText('au moins 1 m');
  await expect(width).toHaveValue(String(before));
  await width.fill(String(before + 1));
  await width.press('Enter');
  await expect(page.locator('[data-edit-message]').first()).toContainText('Largeur changée');
  await section.locator('[data-plan-room-light] > summary').click();
  await section.locator('[data-room-ambience="dark"]').click();
  await expect(section.locator('[data-plan-room-light] > summary')).toContainText('noir complet');
});

test('Sons : « Ajouter » s’ouvre par-dessus le plan, la préécoute s’efface à la fin (FINITION-4)', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/conduit'), { edit: true });
  await page.locator('[data-sounds-mode]').click();
  const add = page.locator('[data-sound-add]');
  await expect(add).toBeVisible();
  const next = page.locator('.sound-plan-actions > button').first();
  const height = (await next.boundingBox())!.height;
  await add.click();
  await expect(page.locator('.sound-add')).toBeVisible();
  expect((await next.boundingBox())!.height).toBe(height);
  await page.keyboard.press('Escape');
  await page.locator('[data-sound-tab="library"]').click();
  await page.locator('[data-library-listen="door-open"]').click();
  const footer = page.locator('[data-panel="right"] footer');
  await expect(footer.locator('output')).toContainText('Préécoute');
  await expect(footer.locator('output')).toBeEmpty();
  await expect(footer.getByRole('button')).toBeDisabled();
});

// FINITION-6: a button placed in one click was out of R-01's reach, or stuck to the approach zone of the door.
test('Nouveau niveau : boutons posés d’un clic à portée de R-01, sur le mur ; un clic à côté rend le panneau du niveau', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await page.goto('./?page=studio&scene=vide');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/, { timeout: 30_000 });
  await page.locator(hooks.open.nouvelleScene).click();
  const dialog = page.locator(hooks.dialog.nouvelleScene);
  await dialog.getByRole('button', { name: 'Deux pièces et une porte' }).click();
  await dialog.locator('[data-new-create]').click();
  await expect(page.locator('[data-sandbox-editor]')).toBeVisible();
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'actuator');
  const name = page.locator('[data-edit-label]');
  const at = () => page.locator('[data-edit-position]').evaluateAll(fields => fields.map(field => Number((field as HTMLInputElement).value)));
  await left.locator('[data-equipment-model="kit:wall-button"]').press('Enter');
  await expect(name).toHaveValue('Bouton mural');
  const [x, y, z] = await at();
  expect(y).toBeGreaterThanOrEqual(0.35);
  expect(y).toBeLessThan(0.65);
  await left.locator('[data-equipment-model="kit:wall-switch"]').press('Enter');
  await expect(name).toHaveValue(/^Interrupteur mural/);
  const [x2, y2, z2] = await at();
  expect(Math.abs(y2! - y!)).toBeLessThanOrEqual(0.15);
  expect(Math.abs(z2! - z!)).toBeLessThan(0.05);
  expect(Math.abs(x2! - x!)).toBeGreaterThan(0.1);

  const view = (await page.locator('canvas[data-robot-model]').boundingBox())!;
  await page.mouse.click(view.x + 60, view.y + view.height - 60);
  await expect(page.locator('[data-room-checks]')).toContainText('À vérifier');
  await expect(page.locator('[data-room-checks]')).not.toContainText('trop haut');
});
