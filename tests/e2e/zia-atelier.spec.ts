// Lot Z-9 (greg 2026-12-12) : l'atelier ZIA prend toute la largeur (plus de vue 3D par défaut) en
// trois colonnes — outils à gauche, travail au centre, réglages à droite — et montre ses lieux sur
// le plan 2D : le réseau de chaque pièce (un clic le change), son terminal, ses haut-parleurs.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';

test('atelier ZIA : pleine largeur, trois colonnes, lieux sur le plan, réseau d’une pièce changé d’un clic', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 120_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await openTestRoom(page, fixtureRoom('salles/bureaux'), { start: 'sandbox' });
  await page.locator('[data-edit-mode]').click();
  await page.getByRole('group', { name: 'Ateliers' }).getByRole('button', { name: 'ZIA' }).click();
  const shell = page.locator('.studio-shell');
  const dock = page.locator('[data-term-dock]');
  await expect(shell).toHaveAttribute('data-terminals', 'edit', { timeout: 20_000 });
  await dock.locator('[data-term-template]').selectOption('riddle');
  await dock.locator('[data-term-entity]').selectOption('terminal');
  await dock.locator('[data-term-create-program]').click();
  // The page covers the room: no 3D view beside it.
  const box = (await dock.boundingBox())!;
  expect(box.x).toBeLessThan(40);
  expect(box.width).toBeGreaterThan(1300);
  // Centre: the graph; right: the settings of the node chosen.
  await dock.locator('[data-term-tab="dialogues"]').click();
  const graph = (await dock.locator('.term-graph-box').boundingBox())!;
  expect(graph.height).toBeGreaterThan(400);
  await expect(dock.locator('[data-term-settings]')).toContainText('Sorties');
  // Commands: the list at the centre, the form on the right.
  await dock.locator('[data-term-tab="commands"]').click();
  await expect(dock.locator('[data-term-settings] [data-term-fiche^="commands:"]')).toBeVisible();
  await expect(dock.locator('[data-term-panel] [data-term-sentences="commands"]')).toBeVisible();
  // Her places: the rooms of the plan, her terminal.
  const places = dock.locator('[data-zia-places]');
  await expect(places.locator('[data-zia-place-room]').first()).toBeVisible();
  await expect(places.locator('[data-zia-place="terminal"]')).toHaveCount(1);
  const first = places.locator('[data-zia-place-room]').first();
  await expect(first).toHaveAttribute('data-network', '3');
  await first.click();
  await expect(places.locator('[data-zia-place-room]').first()).toHaveAttribute('data-network', '2');
  await expect(page.locator('[data-term-message]')).toContainText('moyen');
  await page.screenshot({ path: test.info().outputPath('zia-atelier.png') });
  // Undone with the room's history.
  await page.keyboard.press('Control+z');
  await expect(places.locator('[data-zia-place-room]').first()).toHaveAttribute('data-network', '3');
  // « Salle 3D » brings the room back on the left.
  await dock.locator('[data-term-wide]').click();
  await expect(shell).toHaveAttribute('data-terminals', 'room');
  expect((await dock.boundingBox())!.x).toBeGreaterThan(300);
});
