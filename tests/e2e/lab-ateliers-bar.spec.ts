// Barre des ateliers du Lab (docs/41 § 3, lot AT-22) : chaque atelier garde son nom, un seul
// Annuler / Rétablir (celui de l'en-tête) pour tous, Terminaux et Meshs sans barre ni « Fermer »
// à eux, « Sélection » par défaut dans « Construire », un inspecteur utile sans sélection.
import { expect, test, type Page } from '@playwright/test';

async function openEditor(page: Page) {
  await page.goto('./?page=sandbox');
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
  await page.getByRole('group', { name: 'Fichier de la salle' }).getByRole('button', { name: 'Éditer' }).click();
  // The default map (Complexe, the crash test map) is rebuilt for editing: on a slow CI runner
  // that reload takes more than the usual 10 s (two storeys, 235 objects, 2026-12-10).
  await expect(page.locator('[data-edit-mode]')).toHaveAttribute('aria-pressed', 'true', { timeout: process.env.CI ? 25_000 : 10_000 });
}

const NAMES = ['Construire', 'Animer', 'Automatiser', 'ZIA', 'Meshs', 'Sons'];

test('En 1366 px, les six ateliers montrent leur nom et l’en-tête tient sur une ligne', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await openEditor(page);
  const ateliers = page.getByRole('group', { name: 'Ateliers' });
  for (const name of NAMES) await expect(ateliers.getByRole('button', { name }).locator('span')).toBeVisible();
  const top = await page.locator('.studio-top').boundingBox();
  expect(top!.height).toBeLessThan(60);
});

test('« Construire » s’ouvre sur « Sélection » : un clic choisit, un glisser tourne la vue', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await openEditor(page);
  const canvas = page.locator('.stage canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-edit-tool', 'select');
  const box = (await canvas.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height * 0.6;
  // A drag that starts on the room turns the view and chooses nothing.
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 60, y + 10, { steps: 6 });
  await page.mouse.up();
  await expect(canvas).toHaveAttribute('data-edit-selection', '');
  // A click at the same place chooses what is under it.
  await page.mouse.click(x + 60, y + 10);
  await expect(canvas).not.toHaveAttribute('data-edit-selection', '');
});

test('Sans sélection, l’inspecteur résume le niveau et choisit un mécanisme d’un clic', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await openEditor(page);
  const overview = page.locator('[data-room-summary]');
  await expect(overview).toBeVisible();
  await expect(overview.locator('[data-room-checks]')).toBeVisible();
  // A room with many mechanisms (the default map) folds their list: one click unfolds it.
  const mechanisms = overview.locator('[data-room-mechanisms]');
  if (!await mechanisms.evaluate(element => (element as HTMLDetailsElement).open)) await mechanisms.locator('summary').click();
  const pick = overview.locator('[data-room-pick]').first();
  await expect(pick).toBeVisible();
  const id = await pick.getAttribute('data-room-pick');
  await pick.click();
  await expect(page.locator('.stage canvas[data-robot-model]')).toHaveAttribute('data-edit-selection', id!);
});

test('Terminaux et Meshs : pas de « Fermer » ni de flèches à eux ; l’en-tête annule et ramène à « Construire »', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await openEditor(page);
  const ateliers = page.getByRole('group', { name: 'Ateliers' });

  await ateliers.getByRole('button', { name: 'ZIA' }).click();
  const terminals = page.locator('[data-term-dock]');
  await expect(terminals).toBeVisible();
  await expect(terminals.getByRole('button', { name: 'Fermer' })).toHaveCount(0);
  await expect(terminals.getByRole('button', { name: '↶' })).toHaveCount(0);
  await ateliers.getByRole('button', { name: 'Construire' }).click();
  await expect(terminals).toBeHidden();

  await ateliers.getByRole('button', { name: 'Meshs' }).click();
  const meshes = page.locator('[data-mesh-dock]');
  await expect(meshes).toBeVisible();
  await expect(meshes.getByRole('button', { name: 'Fermer', exact: true })).toHaveCount(0);
  const undo = page.locator('[data-edit-undo]');
  // The header's arrows follow the asset's history while « Meshs » is open.
  await expect(undo).toBeDisabled();
  await page.locator('[data-mesh-primitive="box"]').dblclick();
  await expect(page.locator('[data-mesh-status]')).toHaveAttribute('data-triangles', '12');
  await expect(undo).toBeEnabled();
  await undo.click();
  await expect(page.locator('[data-mesh-status]')).toHaveAttribute('data-triangles', '0');
  await ateliers.getByRole('button', { name: 'Construire' }).click();
  await expect(meshes).toBeHidden();
  // Back in the room: the arrows are the room's again (nothing changed in it).
  await expect(undo).toBeDisabled();
});

test('Le lien du README ouvre l’éditeur sur le niveau de base sans lancer la partie', async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  // Any instant in play mode (the robot started before the editor) is a failure.
  await page.addInitScript(() => {
    new MutationObserver(() => {
      const shell = document.querySelector<HTMLElement>('[data-studio]');
      const canvas = document.querySelector('canvas[data-robot-model]');
      if (shell && canvas && shell.dataset.mode === 'play' && canvas.closest('.stage')) (window as unknown as { played?: boolean }).played = true;
    }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-mode'] });
  });
  await page.goto('./studio/?page=studio&scene=complexe&edit=1');
  await expect(page.locator('[data-edit-mode]')).toHaveAttribute('aria-pressed', 'true', { timeout: 20_000 });
  // The Lab's Neural Boot leaves once the room is ready (its own level title is an h1 too).
  await expect(page.locator('#neural-boot')).toHaveCount(0, { timeout: 20_000 });
  await expect(page.locator('h1')).toHaveText('Complexe');
  await expect(page.locator('[data-atelier-build]')).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => (window as unknown as { played?: boolean }).played ?? false)).toBe(false);
  // « Tester » still plays the room.
  await page.locator('[data-edit-mode]').click();
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute('data-robot-position', /,/);
});
