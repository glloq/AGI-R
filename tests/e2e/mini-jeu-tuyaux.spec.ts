// Lot E-7a (docs/73, réponses 420–422) : le mini-jeu « Tuyaux » s'ouvre dans le panneau de
// l'écran ; tourner les tuiles relie l'entrée à la sortie et l'écran donne son signal. Quitter
// garde la grille.
import { expect, test } from '@playwright/test';
import { pipePuzzle, pipeSolution, turned } from '../../src/content/grid-games';
import { face, fixtureRoom, goTo, openTestRoom, untilPlayable } from './helpers';

test('mini-jeu tuyaux : la grille s’ouvre avec E, garde son état, réussie elle active l’écran', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const room = fixtureRoom('salles/focus') as { entities: { id: string; mechanism?: Record<string, unknown> }[] } & { title: string };
  const screen = room.entities.find(entity => entity.id === 'terminal')!;
  const grid = { game: 'pipes', size: 3, seed: 21 };
  screen.mechanism = { ...screen.mechanism, prompt: 'Rétablir le circuit', grid };
  await openTestRoom(page, room, { start: 'sandbox' });
  await untilPlayable(page);
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await canvas.focus();
  await goTo(page, -1.4, -0.1);
  await face(page, 0, true);
  await page.keyboard.press('e');
  const panel = page.getByRole('dialog', { name: 'Terminal de la salle' });
  const board = panel.locator('canvas[data-grid-game="pipes"]');
  await expect(board).toBeVisible();
  await expect(board).toHaveAttribute('data-grid-solved', 'false');
  // The same grid as drawn here (seeded, the same in every engine).
  await expect(board).toHaveAttribute('data-grid-tiles', pipePuzzle(3, 21).tiles.join(','));
  // The clicks each tile of the path needs (a straight tile fits in two ways).
  const start = pipePuzzle(3, 21), solution = pipeSolution(3, 21);
  const clicks = start.tiles.map((tile, cell) => {
    const wanted = solution.tiles[cell]!;
    for (let q = 0; q < 4; q++) if (turned(tile, q) === wanted) return q;
    return 0;
  });
  // Measured at each click: the panel may lay out again when it opens a second time.
  const click = async (cell: number) => {
    const box = (await board.boundingBox())!;
    const scale = box.width / (36 + 3 * 56);
    await board.click({ position: { x: (18 + (cell % 3) * 56 + 28) * scale, y: (18 + Math.floor(cell / 3) * 56 + 28) * scale } });
  };
  // One turn, then the panel is closed and opened again: the grid kept it (answer 422).
  const first = clicks.findIndex(count => count > 0);
  await click(first);
  await expect(board).toHaveAttribute('data-grid-moves', '1');
  await panel.getByRole('button', { name: 'Fermer' }).click();
  await canvas.focus();
  await page.keyboard.press('e');
  await expect(panel.locator('canvas[data-grid-game="pipes"]')).toHaveAttribute('data-grid-moves', '1');
  clicks[first]! -= 1;
  for (const [cell, count] of clicks.entries()) for (let i = 0; i < count; i++) {
    if (await board.getAttribute('data-grid-solved') === 'true') break;
    await click(cell);
  }
  await expect(board).toHaveAttribute('data-grid-solved', 'true');
  await expect(panel.locator('.grid-game-status')).toHaveText('Réussi : l’eau passe.');
});
