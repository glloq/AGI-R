import { expect, type Locator } from '@playwright/test';

export const logicGames = ['wheels', 'sliding', 'maze'] as const;

// Fixed discovery fixtures pin the historical seeds independently of the generator.
export async function solveLogic(board: Locator, game: typeof logicGames[number], seed: 19 | 3001) {
  if (game === 'sliding') {
    await expect(board).toHaveAttribute('data-grid-tiles', seed === 19 ? '1,0,3,2' : '1,2,0,3');
    await board.press('ArrowRight');
    await board.press('ArrowDown');
    await board.press('Enter');
  } else {
    await expect(board).toHaveAttribute('data-mini-phase', 'ready');
    await board.click();
    if (game === 'wheels') {
      for (const digit of seed === 19 ? '03' : '75') await board.press(digit);
      await board.press('Enter');
    } else {
      for (const direction of seed === 19 ? 'RRRDLDDRRUURDD' : 'DDRUURDRDLDRRUURDD') {
        await board.press('Arrow' + ['Up', 'Right', 'Down', 'Left']['URDL'.indexOf(direction)]);
      }
    }
  }
  await expect(board).toHaveAttribute('data-mini-phase', 'won');
}
