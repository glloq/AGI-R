/**
 * The page of each level the site plays in a folder of its own (`src/loading/game-addresses.ts`): the
 * built page of the game, whose addresses go up to the engine at the root (`<base>`), and whose game is
 * the `game/` folder beside it (`src/game.ts` reads it from the page's own address). It carries the mark of an
 * exported game (`EXPORTED_MARK`, src/loading/preview-storage.ts): each level keeps its own saves.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { GAME_ADDRESSES } from '../src/loading/game-addresses.ts';

export const levelFolders = Object.values(GAME_ADDRESSES).filter(Boolean);

/** The game's page moved one folder down. */
export function levelPage(html: string) {
  const page = html.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n  <base href="../">\n  <meta name="agi-r-exported" content="1">');
  if (page === html) throw new Error('Page du jeu inattendue : <meta charset> introuvable (tools/level-pages.ts).');
  return page;
}

/** Vite plugin of the game's build. */
export const levelPagesPlugin = () => ({
  name: 'agi-r-level-pages',
  apply: 'build' as const,
  writeBundle(options: { dir?: string }) {
    const dir = options.dir ?? 'dist';
    const page = levelPage(readFileSync(join(dir, 'index.html'), 'utf8'));
    for (const folder of levelFolders) {
      mkdirSync(join(dir, folder), { recursive: true });
      writeFileSync(join(dir, folder, 'index.html'), page);
    }
  },
});
