import { expect, type Locator, type Page } from '@playwright/test';

export const firstArcade = ['pairs', 'sequence', 'target'] as const;

export async function solveArcade(page: Page, board: Locator, game: typeof firstArcade[number], lab: boolean) {
  await expect(board).toHaveAttribute('data-mini-phase', 'ready');
  await expect(board).toBeFocused();
  const tap = async (x: number, y: number) => {
    await board.scrollIntoViewIfNeeded();
    const box = (await board.boundingBox())!;
    const scale = Math.min(box.width / 480, box.height / 360);
    await page.touchscreen.tap(box.x + box.width / 2 + (x - 240) * scale, box.y + box.height / 2 + (y - 180) * scale);
  };
  if (lab) await tap(240, 180);
  else await board.press('Space');
  await expect(board).toHaveAttribute('data-mini-phase', 'play');
  if (game === 'pairs') {
    // Découverte, seeds 3001 (Lab) and 19 (player).
    if (lab) for (const i of [0, 3, 1, 5, 2, 4]) await tap(86 + i % 3 * 153, i < 3 ? 95 : 265);
    else for (const k of ['Enter', 'ArrowDown', 'Enter', 'ArrowRight', 'Enter', 'ArrowRight', 'Enter', 'ArrowUp', 'Enter', 'ArrowLeft', 'Enter']) await board.press(k);
  } else if (game === 'sequence') {
    await expect(board).toHaveAttribute('data-mini-status', /^À vous/);
    if (lab) await tap(160, 260);
    else await board.press('1');
  } else {
    await expect(board).toHaveAttribute('data-mini-status', /Tir !/);
    if (lab) await tap(325, 204);
    else await board.press('Space');
  }
  await expect(board).toHaveAttribute('data-mini-phase', 'won');
}
