import { batch, mirrors } from '../src/content/optical-board';

export function targets(game: string, level: number, seed: number) {
  if (game === 'inspection-cms') return [...batch(level + 2, seed).faults.keys()];
  const { tiles, solution } = mirrors(level + 2, seed);
  return [...solution.keys()].filter(i => tiles.get(i) !== solution.get(i));
}

export function opticalPath(game: string, level: number, seed: number) {
  let cursor = game === 'beams' ? 12 : 0;
  const keys: string[] = [];
  for (const i of targets(game, level, seed)) {
    const dx = i % 6 - cursor % 6, dy = Math.floor(i / 6) - Math.floor(cursor / 6);
    for (let step = 0; step < Math.abs(dx); step++) keys.push(dx > 0 ? 'ArrowRight' : 'ArrowLeft');
    for (let step = 0; step < Math.abs(dy); step++) keys.push(dy > 0 ? 'ArrowDown' : 'ArrowUp');
    keys.push('Enter');
    cursor = i;
  }
  return keys;
}
