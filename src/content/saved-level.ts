import type { Room } from './room';

/**
 * A level given back as a file (docs/200, lot 5): once `npm run level:import` has written
 * `levels/<clé>.json`, that file is the level, and no longer the code that first built it. Every
 * reader (Lab, published game, tests) goes through the level's own function, which asks here first.
 */
export function savedLevel(files: Record<string, unknown>): Room | undefined {
  const [file] = Object.values(files);
  return file === undefined ? undefined : structuredClone(file) as Room;
}

/** The imported textures and models of the levels given back as files that carry some: their address, by scene key. */
const carried = import.meta.glob<string>('./levels/*.agir', { query: '?url', import: 'default' });

export const savedResources = (key: string): (() => Promise<string>) | undefined => carried[`./levels/${key}.agir`];
