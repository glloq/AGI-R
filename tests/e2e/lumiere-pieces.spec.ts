// Lot LUMIERE-PIECE (greg 2026-12-21) : la lumière du niveau est la base, chaque pièce la copie
// sauf réglage propre (couleur, force), réglé dans l'inspecteur depuis l'arborescence.
import { expect, test, type Page } from '@playwright/test';
import { fixtureRoom, openTestRoom } from './helpers';
import { hooks } from './ui';

test.use({ viewport: { width: 1680, height: 960 } });

/** The room as it is now, from « Exporter » in the header. */
async function downloadRoom(page: Page) {
  const pending = page.waitForEvent('download');
  await page.locator(hooks.open.exporter).click();
  const dialog = page.locator(hooks.dialog.exporter);
  await dialog.locator(hooks.exportNiveau).click();
  await dialog.locator(hooks.fermer).click();
  const { readFileSync } = await import('node:fs');
  return JSON.parse(readFileSync((await (await pending).path())!, 'utf8'));
}
const hallOf = (room: { floorPlan: { rooms: { id: string; light?: string; lightLevel?: number; mist?: number }[] } }) => room.floorPlan.rooms.find(item => item.id === 'hall')!;

test('lumière des pièces : la pièce copie le niveau, prend une couleur et une force dans l’inspecteur', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  // Hall and Local technique, both on the level's light.
  await openTestRoom(page, fixtureRoom('salles/conduit'), { atelier: 'construire' });
  await page.locator(hooks.leftTab.arborescence).click();
  const tree = page.getByRole('tree', { name: 'Arborescence du niveau' });
  await page.getByRole('button', { name: 'Tout déplier' }).click();
  const settings = page.locator('[data-object-settings]');

  // The level's light lists the rooms and what each copies.
  await tree.locator('[data-tree-item="global-light"] > .scene-tree-row').click();
  const level = settings.locator('[data-light-inspector="level"]');
  await expect(level.locator('[data-light-room="hall"] em')).toHaveText('Comme le niveau');

  // The hall's light: from its row in the tree.
  await expect(tree.locator('[data-tree-item="room-light:hall"]')).toContainText('comme le niveau');
  await tree.locator('[data-tree-item="room-light:hall"] > .scene-tree-row').click();
  const room = settings.locator('[data-light-inspector="hall"]');
  await expect(room).toBeVisible();
  await expect(tree.locator('[data-tree-item="room-light:hall"]')).toHaveAttribute('aria-selected', 'true');
  await expect(room.locator('[data-room-ambience="level"]')).toHaveAttribute('aria-pressed', 'true');
  await room.locator('[data-room-ambience="warm"]').click();
  await expect(room.locator('[data-room-ambience="warm"]')).toHaveAttribute('aria-pressed', 'true');
  const strength = room.locator('[data-room-light-level]');
  await strength.fill('0.6');
  await strength.dispatchEvent('change');
  await expect(room.locator('.room-ambience-strength output')).toHaveText('60 %');
  await expect(tree.locator('[data-tree-item="room-light:hall"]')).toContainText('Lumière chaude');
  expect(hallOf(await downloadRoom(page))).toMatchObject({ light: 'warm', lightLevel: 0.6 });

  // Its mist (docs/257): none by default, kept by the level, taken away at zero.
  const mist = room.locator('[data-room-mist]');
  const veil = room.locator('.room-ambience-mist output');
  await expect(veil).toHaveText('aucune');
  await mist.fill('0.4');
  await mist.dispatchEvent('change');
  await expect(veil).toHaveText('40 %');
  expect(hallOf(await downloadRoom(page)).mist).toBe(0.4);
  await mist.fill('0');
  await mist.dispatchEvent('change');
  await expect(veil).toHaveText('aucune');

  // Back to the level: the hall says its own light; « Comme le niveau » and 100 % give the base back.
  await room.locator('[data-light-back]').click();
  await expect(level.locator('[data-light-room="hall"] em')).toHaveText('Lumière chaude · 60 %');
  await level.locator('[data-light-room="hall"]').click();
  await room.locator('[data-room-ambience="level"]').click();
  await room.getByRole('button', { name: 'Remettre à 100 %' }).click();
  await expect(room.locator('.room-ambience-strength output')).toHaveText('100 %');
  const hall = hallOf(await downloadRoom(page));
  expect(hall.light).toBeUndefined();
  expect(hall.lightLevel).toBeUndefined();
  expect(hall.mist).toBeUndefined();
});

test('arborescence : les lampes sont dans la partie « Lumière » de leur pièce, la lumière du niveau reste seule en tête', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  // Two rooms; « Salle » has four lamps.
  await openTestRoom(page, fixtureRoom('../../fixtures/campagne-r01/levels/reference'), { atelier: 'construire' });
  await page.locator(hooks.leftTab.arborescence).click();
  const tree = page.getByRole('tree', { name: 'Arborescence du niveau' });
  const lamps = tree.locator('[data-tree-item^="plan-light-salle-"]');
  await page.locator('[data-tree-expand]').click();
  const light = tree.locator('[data-tree-item="room-light:salle"]');
  // Each lamp once, under the light of its room; none under the light of the level.
  await expect(lamps).toHaveCount(4);
  await expect(light.locator('[data-tree-item^="plan-light-salle-"]')).toHaveCount(4);
  await expect(tree.locator('[data-tree-item="global-light"] [data-tree-item]')).toHaveCount(0);

  // Folded, the room shows its light only; the lamp set from the inspector opens the line again.
  await light.locator(':scope > .scene-tree-row > .scene-tree-toggle').click();
  await expect(lamps).toHaveCount(0);
  await light.locator(':scope > .scene-tree-row').click();
  await page.locator('[data-light-inspector="salle"] [data-light-lamp="plan-light-salle-2"]').click();
  await expect(light.locator('[data-tree-item="plan-light-salle-2"]')).toHaveAttribute('aria-selected', 'true');
});
