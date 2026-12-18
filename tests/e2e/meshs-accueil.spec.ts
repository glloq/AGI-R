// Atelier Meshs, lot MR-2 (docs/59 § 4) : écran d'accueil, type de l'asset, pièce d'un assemblage
// modifiée dans son onglet, choix « cet objet seul / tous » pour un modèle partagé du niveau.
import { expect, test, type Page } from '@playwright/test';
import { readLevelFile, selectEntity, showMeshControl } from './helpers';

const status = (page: Page) => page.locator('[data-mesh-status]');
const tabs = (page: Page) => page.locator('[data-mesh-tab]');

test('accueil : créer un assemblage, modifier une pièce dans son onglet, la rendre à l’assemblage', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto('./?page=studio&scene=complexe&edit=1&atelier=meshs');
  const welcome = page.locator('[data-mesh-welcome]');
  // Complexe opens in about 4.5 s under software rendering since Normal compiles the programs of
  // Qualité (ADR 0149): the welcome screen is checked once the level is open, not against that time.
  await expect(welcome).toBeVisible({ timeout: 20_000 });
  // The level's objects are offered (the crate, the terminal…), not its walls.
  await expect(welcome.locator('[data-mesh-welcome-entity="caisse"]')).toBeVisible();
  await expect(welcome.locator('[data-mesh-welcome-entity]')).not.toHaveCount(0);
  await welcome.locator('[data-mesh-welcome-start="assembly"]').click();
  await expect(welcome).toBeHidden();
  await expect(page.locator('[data-mesh-title]')).toContainText('Nouvel assemblage');
  await showMeshControl(page, page.locator('[data-mesh-primitive="box"]'));
  await page.locator('[data-mesh-primitive="box"]').dblclick();
  await expect(page.locator('[data-mesh-kind-badge]')).toHaveAttribute('data-kind', 'piece');
  await showMeshControl(page, page.locator('[data-mesh-primitive="cylinder"]'));
  await page.locator('[data-mesh-primitive="cylinder"]').dblclick();
  await expect(page.locator('[data-mesh-kind-badge]')).toHaveAttribute('data-kind', 'assembly');
  const before = Number(await status(page).getAttribute('data-triangles'));

  // ✎ on the cylinder: the piece alone in a tab of its own.
  const cylinder = page.locator('[data-mesh-node]').nth(1);
  await showMeshControl(page, cylinder.locator('[data-mesh-edit-piece]'));
  await cylinder.locator('[data-mesh-edit-piece]').click();
  await expect(tabs(page)).toHaveCount(2);
  await expect(page.locator('[data-mesh-title]')).toContainText('Nouvel assemblage › ');
  await expect(page.locator('[data-mesh-apply-piece]')).toBeVisible();
  // Modelled: every face inset.
  await page.locator('[data-mesh-mode="model"]').click();
  await page.locator('[data-mesh-view]').focus();
  const alone = Number(await status(page).getAttribute('data-triangles'));
  await page.keyboard.press('a');
  await page.keyboard.press('i');
  await expect(status(page)).not.toHaveAttribute('data-triangles', String(alone));
  const piece = Number(await status(page).getAttribute('data-triangles'));
  await page.locator('[data-mesh-apply-piece]').click();
  await expect(page.locator('[data-mesh-message]')).toContainText('rendue à « Nouvel assemblage »');
  await expect(tabs(page).nth(1)).toHaveAttribute('data-dirty', 'false');
  await tabs(page).first().click();
  await expect(status(page)).toHaveAttribute('data-triangles', String(before - alone + piece));
  // One step of the assembly's history.
  await page.locator('[data-edit-undo]').click();
  await expect(status(page)).toHaveAttribute('data-triangles', String(before));
});

test('objet au modèle partagé : « cet objet seul » ou « tous », la publication suit le choix', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 120_000);
  await page.goto('./?page=studio&scene=complexe&edit=1&atelier=construire');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-edit-selection', '');
  const right = page.locator('[data-panel="right"]');
  await selectEntity(page, 'accueil-chaise-1');
  await right.locator('[data-open-meshes]').click();
  const box = page.locator('[data-mesh-ask]');
  await expect(box).toContainText('3 autres objets');
  await box.locator('[data-mesh-ask-choice="all"]').click();
  await expect(page.locator('[data-mesh-message]')).toContainText('Publier mettra à jour les 4 objets');
  await page.locator('[data-mesh-publish]').click();
  await expect(page.locator('[data-mesh-message]')).toContainText('4 objets', { timeout: 20_000 });
  // A second chair, alone this time: a copy, published for it only.
  await page.locator('[data-atelier-build]').click();
  await selectEntity(page, 'accueil-chaise-4');
  await right.locator('[data-open-meshes]').click();
  await expect(box).toContainText('3 autres objets');
  await box.locator('[data-mesh-ask-choice="one"]').click();
  await expect(page.locator('[data-mesh-message]')).toContainText('pour « Chaise » seul');
  await page.locator('[data-mesh-publish]').click();
  await expect(page.locator('[data-mesh-message]')).toContainText('« Chaise » est maintenant dessiné par ce modèle.', { timeout: 20_000 });
  await page.locator('[data-atelier-build]').click();
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Exporter', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Exporter la scène' });
  await dialog.getByRole('button', { name: 'Exporter le niveau' }).click();
  await dialog.getByRole('button', { name: 'Fermer' }).click();
  const room = readLevelFile((await (await pending).path())!).room;
  const model = (id: string) => room.entities.find((entity: { id: string }) => entity.id === id).importedModel;
  expect(model('accueil-chaise-1')).toMatch(/\S/);
  expect(model('accueil-chaise-2')).toBe(model('accueil-chaise-1'));
  expect(model('accueil-chaise-3')).toBe(model('accueil-chaise-1'));
  expect(model('accueil-chaise-4')).not.toBe(model('accueil-chaise-1'));
});
