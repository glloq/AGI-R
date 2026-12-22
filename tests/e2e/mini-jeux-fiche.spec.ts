// JEUX-1, JEUX-2, JEUX-3 (docs/115) : la fiche d'un mini-jeu suit chaque réglage sur place, le jeu
// se joue dans la fiche (« Jouer ici »), et chaque jeu a six niveaux, de Découverte à Maître.
import { expect, test } from '@playwright/test';
import { fixtureRoom, openTestRoom, openTool } from './helpers';
import { hooks } from './ui';

test('fiche du mini-jeu : mise à jour sur place, jeu jouable dans la fiche, six niveaux', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  await openTestRoom(page, fixtureRoom('salles/parcours'), { atelier: 'construire' });
  const left = page.locator('[data-panel="left"]');
  await left.locator(hooks.leftTab.outils).click();
  await openTool(left, 'Mini-jeux');
  const side = left.locator('[data-equipment-side]');
  await side.locator('[data-equipment-model="prefab:arcade-cabinet"]').click();
  await side.locator('[data-equipment-item]').filter({ hasText: 'Raquettes moyen' }).click();
  const sheet = page.locator('[data-grid-settings="paddle"]');
  await expect(sheet).toBeVisible();
  const size = sheet.locator('[data-grid-size]');
  // JEUX-3: six levels, from Découverte to Maître.
  await expect(size.locator('option')).toHaveText(['Découverte', 'Facile', 'Moyen', 'Difficile', 'Expert', 'Maître']);
  // JEUX-1: what the level asks is read under the preview, and follows the level in place.
  const start = sheet.locator('[data-mini-start]');
  await expect(start).toHaveText('Au départ : Vous 0 · Machine 0 · En 3');
  await size.selectOption({ label: 'Maître' });
  await expect(start).toHaveText('Au départ : Vous 0 · Machine 0 · En 5');
  await expect(side.locator('[data-equipment-item]').filter({ hasText: 'Raquettes maître' })).toBeVisible();
  // JEUX-2: « Jouer ici » plays the game in the sheet; a click starts it.
  const stage = sheet.locator('[data-mini-stage]');
  await sheet.locator('[data-mini-play]').click();
  await expect(stage).toHaveAttribute('data-mini-playing', 'true');
  const board = stage.locator('canvas[data-mini-game="paddle"]');
  await expect(board).toHaveAttribute('data-mini-phase', 'ready');
  await board.click();
  await expect(board).toHaveAttribute('data-mini-phase', 'play');
  // A setting changed while playing restarts the game here with it.
  await sheet.locator('[data-mini-window-fold] > summary').click();
  await sheet.locator('[data-mini-theme="tablet"]').click();
  await expect(sheet.locator('[data-mini-theme="tablet"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(stage.locator('canvas[data-mini-game="paddle"]')).toHaveAttribute('data-mini-phase', 'ready');
  await sheet.locator('[data-mini-play]').click();
  await expect(stage).toHaveAttribute('data-mini-playing', 'false');
  await expect(stage.locator('[data-mini-preview]')).toBeVisible();
  // Another game: only this section is drawn again, its icon keeps the focus.
  await sheet.locator('[data-grid-game="pipes"]').click();
  const pipes = page.locator('[data-grid-settings="pipes"]');
  await expect(pipes).toBeVisible();
  await expect(pipes.locator('[data-grid-game="pipes"]')).toBeFocused();
  await expect(pipes.locator('[data-grid-size] option')).toHaveText(['2 × 2', '3 × 3', '4 × 4', '5 × 5', '6 × 6', '7 × 7']);
  await expect(pipes.locator('[data-mini-start]')).toHaveText(/tuyaux à orienter/);
  await pipes.locator('[data-grid-size]').selectOption({ label: '7 × 7' });
  await expect(pipes.locator('[data-mini-start]')).toHaveText('Au départ : 49 tuyaux à orienter');
});
