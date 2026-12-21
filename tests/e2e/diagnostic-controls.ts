import { microRound } from '../../src/content/microcode';
import { expect, type Locator } from '@playwright/test';
import { blackBoxRound } from '../../src/content/black-box';
import { faultRound } from '../../src/content/fault-finder';
import { blackPath, faultPath } from '../diagnostic-paths';

export const diagnostics = [
  { generation: 'g0', game: 'black-box', other: 'lights' },
  { generation: 'g2', game: 'fault-finder', other: 'pipes' },
  { generation: 'g3', game: 'microcode', other: 'classifier' },
] as const;

export async function solveDiagnostic(board: Locator, game: string, level: number, seed: number) {
  await expect(board).toHaveAttribute('data-mini-phase', 'ready');
  await board.click();
  const keys = game === 'microcode' ? [...microRound(level, seed).witness.map(op => ({ F: 'ArrowUp', L: 'ArrowLeft', R: 'ArrowRight', B: 'b' })[op]), 'Enter']
    : game === 'black-box' ? blackPath(blackBoxRound(level, seed)) : faultPath(faultRound(level, seed));
  for (const key of keys) await board.press(key);
  await expect(board).toHaveAttribute('data-mini-phase', 'won');
}
