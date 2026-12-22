import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { gameChunks, withoutHeadset } from '../tools/game-chunks';

/** Lot OPTIM-3 (docs/153, ADR 0225): the files of the game's start, and Three.js without its headset support. */
const graph: Record<string, string[]> = {
  '/r/src/game.ts': ['/r/src/loading/boot.ts'],
  '/r/src/loading/boot.ts': [],
  '/r/src/game-runtime.ts': ['/r/src/loading/boot.ts', '/r/src/content/room.ts', '/r/node_modules/three/build/three.module.js', '/r/src/apps/player.ts'],
  '/r/src/content/room.ts': ['/r/node_modules/zod/index.js'],
  '/r/node_modules/zod/index.js': [],
  '/r/node_modules/three/build/three.module.js': [],
  '/r/src/apps/player.ts': [],
  '/r/src/runtime/slimes.ts': [],
};
const context = { getModuleInfo: (id: string) => graph[id] ? { importedIds: graph[id] } : null };
const fileOf = (id: string) => [...gameChunks('/r')].sort((a, b) => b.priority - a.priority).map(group => group.name(id, context)).find(name => name !== null);

it('groups what every start loads, and leaves out what comes on demand', () => {
  expect(fileOf('/r/src/loading/boot.ts')).toBe('boot');
  expect(fileOf('/r/node_modules/three/build/three.module.js')).toBe('three');
  expect(fileOf('/r/src/content/room.ts')).toBe('content');
  expect(fileOf('/r/node_modules/zod/index.js')).toBe('content');
  expect(fileOf('/r/src/apps/player.ts')).toBe('engine');
  expect(fileOf('/r/src/runtime/slimes.ts')).toBeUndefined();
});

it('takes the headset support out of the installed Three.js, and refuses a version it does not know', () => {
  const code = readFileSync('node_modules/three/build/three.module.js', 'utf8');
  const lighter = withoutHeadset(code);
  expect(code.length - lighter.length).toBeGreaterThan(20_000);
  expect(lighter).not.toContain('requestReferenceSpace');
  expect(() => withoutHeadset(`${code}\nxr.somethingNew();`)).toThrow('xr.somethingNew');
  expect(() => withoutHeadset('')).toThrow('WebXRManager introuvable');
});
