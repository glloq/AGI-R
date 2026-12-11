// Lot C5 (onglet Construire) : l'arborescence part de « Niveau », la base du niveau — plan 2D,
// réglages par onglet, tracés — puis le robot, la lumière globale et les pièces.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

test('arborescence : « Niveau » ouvre le plan 2D, un onglet des réglages et choisit un tracé', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/cables-et-tuyaux'), { atelier: 'construire' });
  const view = page.locator('canvas[data-robot-model]');
  await expect(view).toHaveAttribute('data-tubes', '828');
  await page.getByRole('tab', { name: 'Arborescence' }).click();
  const tree = page.getByRole('tree', { name: 'Arborescence de la salle' });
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
  const dialog = page.getByRole('dialog', { name: /Réglages du niveau/ });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('tab', { name: 'Objectifs' })).toHaveAttribute('aria-selected', 'true');
  await dialog.getByRole('button', { name: 'Fermer' }).click();
  // No « Robot » tab any more (greg 2026-12-11): the robot's row opens its settings in the inspector.
  await expect(tree.locator('[data-tree-item="level:tab:robot"]')).toHaveCount(0);
  await tree.locator('[data-tree-item="robot"] > .scene-tree-row').click();
  await expect(page.locator('[data-robot-settings]')).toBeVisible();
  await expect(tree.locator('[data-tree-item="robot"]')).toHaveAttribute('aria-selected', 'true');

  // The routes: a row chooses one, and its window shows its points.
  await tree.locator('[data-tree-item="level:routes"] > .scene-tree-row').click();
  const first = tree.locator('[data-tree-item^="route:"]').first();
  const id = (await first.getAttribute('data-tree-item'))!.slice(6);
  await first.locator(':scope > .scene-tree-row').click();
  await expect(page.locator('[data-window="routes"]')).toBeVisible();
  // (the catalogue's list of routes is not shown while the tree is: the view says which route is chosen)
  await expect(page.locator('canvas[data-robot-model]')).toHaveAttribute(id.startsWith('ligne') ? 'data-line-selected' : 'data-tube-selected', id);

  // The 2D plan opens from its row.
  await tree.locator('[data-tree-item="level:plan"] > .scene-tree-row').click();
  await expect(page.locator('[data-floor-plan]')).toBeVisible();
});
