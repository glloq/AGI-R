import { interlockPath } from '../interlock-path';
import { relayPath } from '../relay-solver';
import { opticalPath } from '../optical-paths';
import { factoryPath, microPath, syncPath } from '../production-paths';
import { expect, type Locator } from '@playwright/test';
import { blackBoxRound } from '../../src/content/black-box';
import { faultRound } from '../../src/content/fault-finder';
import { blackPath, faultPath } from '../diagnostic-paths';

export const diagnostics = [
  { generation: 'g2', game: 'fault-finder', other: 'pipes' },
  { generation: 'g0', game: 'black-box', other: 'lights' },
  { generation: 'g2', game: 'factory-flow', other: 'pipes' },
  { generation: 'g3', game: 'microcode', other: 'classifier' },
  { generation: 'g2', game: 'synchronizer', other: 'pipes' },
  { generation: 'g0', game: 'beams', other: 'lights' },
  { generation: 'g2', game: 'inspection-cms', other: 'pipes' },
  { generation: 'g2', game: 'interlock', other: 'pipes' },
] as const;

export async function solveDiagnostic(board: Locator, game: string, level: number, seed: number) {
  await expect(board).toHaveAttribute('data-mini-phase', 'ready');
  await board.click();
  const keys = game === 'relay-bench' ? relayPath(level, seed)
    : game === 'interlock' ? interlockPath(level, seed)
    : game === 'beams' || game === 'inspection-cms' ? opticalPath(game, level, seed)
    : game === 'factory-flow' ? factoryPath(level, seed)
    : game === 'microcode' ? microPath(level, seed)
    : game === 'synchronizer' ? syncPath(level, seed)
    : game === 'black-box' ? blackPath(blackBoxRound(level, seed)) : faultPath(faultRound(level, seed));
  for (const key of keys) await board.press(key);
  await expect(board).toHaveAttribute('data-mini-phase', 'won');
}
