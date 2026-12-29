// Lots E-7a, E-7b (docs/73, réponses 420–422) : un mini-jeu (Tuyaux, Interrupteurs, Taquin) s'ouvre dans la fenêtre
// commune des mini-jeux (MJ-1, docs/86) ; tourner les tuiles relie l'entrée à la sortie et l'écran donne son signal. Quitter
// garde la grille.
import { expect, test, type Page } from '@playwright/test';
import { gridPress, gridPuzzle, lightsSolved, pipePuzzle, pipeSolution, turned, type GridGameId } from '../../src/content/grid-games';
import { face, untilDrawn, fixtureRoom, goTo, openTestRoom, untilPlayable } from './helpers';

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
  await untilDrawn(page);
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
    // The board is drawn « contain » in the window's stage (lot MJ-1): centred, letterboxed.
    const box = (await board.boundingBox())!;
    const side = 36 + 3 * 56;
    const scale = Math.min(box.width, box.height) / side;
    const left = (box.width - side * scale) / 2, top = (box.height - side * scale) / 2;
    await board.click({ position: { x: left + (18 + (cell % 3) * 56 + 28) * scale, y: top + (18 + Math.floor(cell / 3) * 56 + 28) * scale } });
  };
  // JEUX-4: a fresh grid opens on its card (the rule and the controls).
  await panel.locator('[data-mini-go]').click();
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
  await expect(panel.locator('.grid-game-status')).toHaveText(/^Réussi : l’eau passe\. En \d+ coups/);
});

/** The focus room, its terminal given a mini-game, the robot in front of it and the panel open. */
async function openGame(page: Page, game: GridGameId, seed: number) {
  const room = fixtureRoom('salles/focus') as { entities: { id: string; mechanism?: Record<string, unknown> }[] } & { title: string };
  const screen = room.entities.find(entity => entity.id === 'terminal')!;
  screen.mechanism = { ...screen.mechanism, prompt: 'Mini-jeu', grid: { game, size: 3, seed } };
  await openTestRoom(page, room, { start: 'sandbox' });
  await untilPlayable(page);
  const canvas = page.locator('canvas[data-robot-model]');
  await expect(canvas).toHaveAttribute('data-robot-position', /,/);
  await canvas.focus();
  await goTo(page, -1.4, -0.1);
  await face(page, 0, true);
  await untilDrawn(page);
  await page.keyboard.press('e');
  const panel = page.getByRole('dialog', { name: 'Terminal de la salle' });
  const board = panel.locator(`canvas[data-grid-game="${game}"]`);
  await expect(board).toBeVisible();
  await expect(board).toHaveAttribute('data-grid-tiles', gridPuzzle(game, 3, seed).tiles.join(','));
  await panel.locator('[data-mini-go]').click();
  const click = async (cell: number) => {
    // The board is drawn « contain » in the window's stage (lot MJ-1): centred, letterboxed.
    const box = (await board.boundingBox())!;
    const side = 36 + 3 * 56;
    const scale = Math.min(box.width, box.height) / side;
    const left = (box.width - side * scale) / 2, top = (box.height - side * scale) / 2;
    await board.click({ position: { x: left + (18 + (cell % 3) * 56 + 28) * scale, y: top + (18 + Math.floor(cell / 3) * 56 + 28) * scale } });
  };
  return { panel, board, click };
}

test('mini-jeu interrupteurs : chaque clic bascule aussi les voisins, tout allumé l’écran est réussi', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { panel, board, click } = await openGame(page, 'lights', 1618);
  // The presses that light everything, among the 512 sets of a 3 × 3 board.
  const start = gridPuzzle('lights', 3, 1618);
  const presses = Array.from({ length: 512 }, (_, mask) => [...Array(9).keys()].filter(cell => mask & (1 << cell)))
    .find(set => lightsSolved(set.reduce((grid, cell) => gridPress('lights', grid, cell), start)))!;
  for (const cell of presses) await click(cell);
  await expect(board).toHaveAttribute('data-grid-solved', 'true');
  await expect(panel.locator('.grid-game-status')).toHaveText(/^Réussi : tout est allumé\. En \d+ coups/);
});

test('mini-jeu taquin : seule une tuile voisine de la case vide glisse, au clic ou au clavier', async ({ page }) => {
  test.setTimeout(process.env.CI ? 180_000 : 90_000);
  const { board, click } = await openGame(page, 'sliding', 2718);
  const start = gridPuzzle('sliding', 3, 2718);
  const empty = start.tiles.indexOf(0);
  const far = start.tiles.findIndex((_, cell) => Math.abs(cell % 3 - empty % 3) + Math.abs(Math.floor(cell / 3) - Math.floor(empty / 3)) > 1);
  await click(far);
  await expect(board).toHaveAttribute('data-grid-moves', '0');
  const near = empty % 3 > 0 ? empty - 1 : empty + 1;
  await click(near);
  await expect(board).toHaveAttribute('data-grid-moves', '1');
  await expect(board).toHaveAttribute('data-grid-tiles', gridPress('sliding', start, near).tiles.join(','));
  await expect(board).toHaveAttribute('data-grid-solved', 'false');
});
