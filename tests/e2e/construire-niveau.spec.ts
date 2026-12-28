// Lot C5 (onglet Construire) : l'arborescence part de « Niveau », la base du niveau — ses pièces,
// réglages par onglet, tracés — puis le robot, la lumière globale et les pièces.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';
import { hooks } from './ui';

test('arborescence : « Niveau » ouvre l’outil Pièces, un onglet des réglages et choisit un tracé', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/cables-et-tuyaux'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  await expect(view).toHaveAttribute('data-tubes', '828');
  await page.locator(hooks.leftTab.arborescence).click();
  const tree = page.getByRole('tree', { name: 'Arborescence du niveau' });
  const level = tree.locator(':scope > [data-tree-item="level"]');
  await expect(level).toHaveAttribute('aria-expanded', 'true');
  await expect(level.locator(':scope > .scene-tree-row')).toContainText('Niveau « ');
  // Its rows: the plan, the settings, the routes, then the robot, the light and the rooms.
  const rows = await level.locator(':scope > ul > [data-tree-item]').evaluateAll(items => items.map(item => (item as HTMLElement).dataset.treeItem));
  expect(rows.slice(0, 5)).toEqual(['level:plan', 'level:settings', 'level:routes', 'robot', 'global-light']);
  expect(rows.slice(5).every(id => id!.startsWith('room:'))).toBe(true);

  // The settings: one row per tab; « Objectifs » opens the level dialog on that tab.
  await tree.locator('[data-tree-item="level:settings"] > .scene-tree-row').click();
  await tree.locator('[data-tree-item="level:tab:objectives"] > .scene-tree-row').click();
  const dialog = page.locator(hooks.dialog.reglagesNiveau);
  await expect(dialog).toBeVisible();
  await expect(dialog.locator(hooks.levelTab.objectifs)).toHaveAttribute('aria-selected', 'true');
  // In the inspector's place, not a modal (CONSTRUIRE-3, note 16); « Agrandir » gives the large window.
  await expect(dialog).toHaveClass(/level-docked/);
  await expect(page.locator('[data-panel="right"]')).toHaveAttribute('data-level-docked', '');
  await dialog.getByRole('button', { name: 'Agrandir les réglages' }).click();
  await expect(dialog).not.toHaveClass(/level-docked/);
  await expect(dialog.locator(hooks.levelTab.objectifs)).toHaveAttribute('aria-selected', 'true');
  await dialog.locator(hooks.fermer).click();
  await expect(page.locator('[data-panel="right"]')).not.toHaveAttribute('data-level-docked', '');
  // No « Robot » tab any more (greg 2026-12-11): the robot's row opens its settings in the inspector.
  await expect(tree.locator('[data-tree-item="level:tab:robot"]')).toHaveCount(0);
  await tree.locator('[data-tree-item="robot"] > .scene-tree-row').click();
  await expect(page.locator('[data-robot-settings]')).toBeVisible();
  await expect(tree.locator('[data-tree-item="robot"]')).toHaveAttribute('aria-selected', 'true');

  // The routes: a row chooses one, its points shown in the view (its controls are in « Outils », TT-1).
  await tree.locator('[data-tree-item="level:routes"] > .scene-tree-row').click();
  const first = tree.locator('[data-tree-item^="route:"]').first();
  const id = (await first.getAttribute('data-tree-item'))!.slice(6);
  await first.locator(':scope > .scene-tree-row').click();
  // (the catalogue's list of routes is not shown while the tree is: the view says which route is chosen)
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute(id.startsWith('ligne') ? 'data-line-selected' : 'data-tube-selected', id);

  // The rooms' tool of the 3D view opens from its row, never a 2D window (PIECES-24).
  await tree.locator('[data-tree-item="level:plan"] > .scene-tree-row').click();
  await expect(page.locator('[data-left-tools] [data-tool-tile="rooms"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('[data-floor-plan]')).toBeHidden();
});

test('clic droit dans l’arborescence : renommer un objet et le niveau (CONSTRUIRE-3, note 17)', async ({ page }) => {
  await openTestRoom(page, fixtureRoom('salles/lampe'), { atelier: 'construire' });
  await page.locator(hooks.leftTab.arborescence).click();
  const tree = page.getByRole('tree', { name: 'Arborescence du niveau' });
  await page.getByLabel('Rechercher dans le niveau').fill('crate-east');
  const crate = tree.locator('[data-tree-item="crate-east"] > .scene-tree-row');
  await crate.click({ button: 'right' });
  const field = tree.locator('[data-tree-rename]');
  await expect(field).toBeFocused();
  await field.fill('Caisse rouge');
  await field.press('Enter');
  await expect(crate.locator('.scene-tree-label')).toHaveText('Caisse rouge');
  // Échap keeps the old name.
  await crate.click({ button: 'right' });
  await field.fill('Autre nom');
  await field.press('Escape');
  await expect(crate.locator('.scene-tree-label')).toHaveText('Caisse rouge');
  // The lights of the room, first in its group (LUMIERE-1, note 15).
  await page.getByLabel('Rechercher dans le niveau').fill('');
  await page.getByRole('button', { name: 'Tout déplier' }).click();
  await expect(tree.locator('[data-tree-item^="room-light:"]').first()).toContainText(/\d+ lampes?/);
  // The root: the level's name.
  const root = tree.locator(':scope > [data-tree-item="level"] > .scene-tree-row');
  await root.click({ button: 'right' });
  await field.fill('Ma salle');
  await field.press('Enter');
  await expect(root.locator('.scene-tree-label')).toHaveText('Niveau « Ma salle »');
});
