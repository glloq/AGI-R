// Lots CO-7 et CO-8 (docs/67 ; greg 2026-12-10 : même rail) : haut-parleurs et caméras dans le rail
// de « Tracés » — modèles ajoutés comme au catalogue, liste de la salle avec leurs liens, « ⚡ »
// ouvre « Orchestrer » sur ce qui déclenche le haut-parleur.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom, openTool } from './helpers';
import { hooks } from './ui';

test.use({ viewport: { width: 1680, height: 960 } });

test('rail : haut-parleurs et caméras de la salle, ajout d’un modèle, « Orchestrer » en un clic (CO-7, CO-8)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/haut-parleurs'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'Haut-parleurs');
  await expect(left.locator('[data-route-family]')).toHaveText('Haut-parleurs');
  await expect(left.locator('.route-free')).toBeHidden();
  const side = left.locator('[data-equipment-side]');
  await expect(side.locator('[data-equipment-model]')).toHaveCount(4);
  const items = side.locator('[data-equipment-item]');
  const count = await items.count();
  expect(count).toBeGreaterThanOrEqual(4);
  await expect(side.locator('[data-equipment-title]')).toHaveText(`Haut-parleurs du niveau (${count})`);
  await expect(side.locator('[data-equipment-item="welcome"]')).toContainText('Bienvenue');

  // A model: one more speaker in the room, in the list.
  await side.locator('[data-equipment-model="kit:ceiling-speaker"]').press('Enter');
  await expect(side.locator('[data-equipment-title]')).toHaveText(`Haut-parleurs du niveau (${count + 1})`);
  await expect(side.locator('[data-equipment-tie][data-warn]').last()).toHaveText('Seulement quand R-01 appuie sur E');

  await page.screenshot({ path: test.info().outputPath('equipements.png') });
  // An item: chosen in the view.
  await side.locator('[data-equipment-item="welcome"]').click();
  await expect(view).toHaveAttribute('data-edit-selection', 'welcome');

  // Cameras: their ties to the logic.
  await openTool(left, 'Caméras');
  await expect(left.locator('[data-route-family]')).toHaveText('Caméras');
  await expect(side.locator('[data-equipment-item="camera-corridor-1-camera"]')).toContainText('Relié : 2 fils');

  // Back to a route tool: the routes again.
  await openTool(page.locator('[data-panel="left"]'), 'pipe');
  await expect(side).toBeHidden();
  await expect(left.locator('[data-route-free]').first()).toBeVisible();

  // ⚡ on a speaker: « Orchestrer », a new reaction that commands it.
  await openTool(left, 'Haut-parleurs');
  await side.locator('[data-equipment-automate="welcome"]').click();
  await expect(page.locator('[data-rx-card] [data-key="label"]')).toHaveValue(/^(Activer|Commander) /);
});

test('rail : objets et socles de la salle dans « Actionneurs », chacun avec sa paire (CO-9, AC-4)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/inventory'), { atelier: 'construire' });
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'Actionneurs');
  await expect(left.locator('[data-route-family]')).toHaveText('Actionneurs');
  const side = left.locator('[data-equipment-side]');
  await expect(side.locator('[data-equipment-item="inventory-1-amber"] [data-equipment-pair]')).toHaveText(/^Se pose dans « .+ »$/);
  await expect(side.locator('[data-equipment-item="inventory-1-amber-socket"] [data-equipment-pair]')).toHaveText(/^Attend « .+ »$/);
  // A new module: no socket waits for it yet. A ready pair: the fuse and the box that takes it.
  const before = await side.locator('[data-equipment-item]').count();
  await side.locator('[data-equipment-model="module"]').press('Enter');
  await expect(side.locator('[data-equipment-item]')).toHaveCount(before + 1);
  await expect(side.locator('[data-equipment-pair][data-warn]').last()).toHaveText('Aucun socle ne l’attend');
  await side.locator('[data-equipment-model="kit:fuse-box"]').press('Enter');
  // The box comes with the fuse it takes, no door around it (lot ACT-1, greg 2026-12-21).
  await expect(side.locator('[data-equipment-item]')).toHaveCount(before + 3);
  await expect(side.locator('[data-equipment-pair]', { hasText: 'Attend « Fusible' }).last()).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('objets.png') });
});

test('rail : affiches et papiers, une affiche à titre ajoutée, les indices signalés (CO-1)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/haut-parleurs'), { atelier: 'construire' });
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'Affiches et papiers');
  const side = left.locator('[data-equipment-side]');
  await expect(side.locator('[data-equipment-item="printer-code-1-sheet"]')).toContainText('CODE · 2718');
  await expect(side.locator('[data-equipment-item="printer-code-1-sheet"] [data-equipment-tags]')).toHaveText('Indice');
  await expect(side.locator('[data-equipment-automate]')).toHaveCount(0);
  const before = await side.locator('[data-equipment-item]').count();
  await side.locator('[data-equipment-model="poster-title"]').press('Enter');
  await expect(side.locator('[data-equipment-item]')).toHaveCount(before + 1);
  await expect(side.locator('[data-equipment-item]').last()).toContainText('ZONE B · ACCÈS · RÉSERVÉ');
  // The game's posters (greg 2026-12-10): loaded when the list opens, one added with its picture.
  await side.locator('[data-equipment-posters] summary').click();
  await expect(side.locator('[data-equipment-poster]')).toHaveCount(60);
  await expect(side.locator('[data-equipment-posters] summary')).toHaveText('Affiches du jeu (60)');
  await side.locator('[data-equipment-poster^="poster:agir-cap:"]').press('Enter');
  await expect(side.locator('[data-equipment-item]')).toHaveCount(before + 2);
  await expect(side.locator('[data-equipment-item]').last()).toContainText('Affiche du jeu « agir-cap »');
  // The list stays open to add another.
  await expect(side.locator('[data-equipment-poster]')).toHaveCount(60);
  await page.screenshot({ path: test.info().outputPath('affiches.png') });
});

test('rail : écrans plats, un écran à texte ajouté (CO-2, EC-1)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/haut-parleurs'), { atelier: 'construire' });
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'Écrans');
  await expect(left.locator('[data-route-family]')).toHaveText('Écrans');
  const side = left.locator('[data-equipment-side]');
  // Lot EC-1: flat screens only, no computer, console nor projector; ZIA-NOEUDS-9: a plane, no wall of screens nor score board.
  await expect(side.locator('[data-equipment-model]')).toHaveCount(6);
  await expect(side.locator('[data-equipment-model="photo-projector"]')).toHaveCount(0);
  const before = await side.locator('[data-equipment-item]').count();
  await side.locator('[data-equipment-model="screen-text"]').press('Enter');
  await expect(side.locator('[data-equipment-item]')).toHaveCount(before + 1);
  await expect(side.locator('[data-equipment-item]').last()).toContainText('SYSTÈME PRÊT');
  // Not a poster: the posters' list does not count it.
  await openTool(left, 'Affiches et papiers');
  await expect(side.locator('[data-equipment-item]', { hasText: 'SYSTÈME PRÊT' })).toHaveCount(0);
});

test('rail : industrie et escaliers, un convoyeur et un ascenseur ajoutés (CO-5, CO-4, OUTILS-2)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/haut-parleurs'), { atelier: 'construire' });
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  const side = left.locator('[data-equipment-side]');
  await openTool(left, 'Plateformes');
  await left.locator('[data-platform-tab="belt"]').click();
  await side.locator('[data-equipment-model="conveyor"]').press('Enter');
  await expect(side.locator('[data-equipment-item]').last()).toContainText('0,6 m/s selon x');
  // TAPIS-1: its sheet, a ready size in one click (the sheet redraws with it pressed).
  const sheet = page.locator('[data-form-settings="conveyor"]');
  await expect(sheet.locator('[data-conveyor-format="standard"]')).toHaveAttribute('aria-pressed', 'true');
  await sheet.locator('[data-conveyor-format="long"]').click();
  await expect(page.locator('[data-form-settings="conveyor"] [data-conveyor-format="long"]')).toHaveAttribute('aria-pressed', 'true');
  // BRAS-JAUNE (greg 2026-12-21): the yellow arm of the animations, alone.
  await openTool(left, 'Industrie');
  const items = await side.locator('[data-equipment-item]').count();
  await side.locator('[data-equipment-model="prefab:robot-arm"]').press('Enter');
  await expect(side.locator('[data-equipment-item]')).toHaveCount(items + 1);
  await expect(side.locator('[data-equipment-item]').last()).toContainText('Bras robotique jaune');
  // OUTILS-2 (greg 2026-12-18): the lifts in Architecture › « Escaliers et ascenseurs ».
  await openTool(left, 'Escaliers et ascenseurs');
  await expect(left.locator('[data-tool-family="architecture"]')).toHaveAttribute('aria-pressed', 'true');
  await side.locator('[data-equipment-model="lift"]').press('Enter');
  await expect(side.locator('[data-equipment-item]').last()).toContainText('Monte de 0,8 m');
});

test('Électrique : prises et boîtiers en décor mural, ajoutés au centre de la vue (point 74)', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/haut-parleurs'), { atelier: 'construire' });
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  const decor = left.locator('[data-route-decor-box]');
  await openTool(left, 'pipe');
  await expect(decor).toBeHidden();
  await openTool(page.locator('[data-panel="left"]'), 'cable');
  await expect(decor).toBeVisible();
  await expect(decor.locator('[data-route-decor]')).toHaveCount(5);
  await page.keyboard.press('Escape');
  const view = page.locator('canvas[data-robot-model]');
  await decor.locator('[data-route-decor="kit:wall-outlet"]').press('Enter');
  await expect(view).toHaveAttribute('data-edit-selection', /^wall-outlet-\d+$/);
});
