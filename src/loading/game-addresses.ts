/**
 * Where the site plays its real levels, as exported games behind the Neural Boot (greg, 2026-12-27):
 * folder of each level's key, from the site's root. Level 1 is the root itself. Each other folder
 * holds its own package (`public/<folder>/game/`, `npm run game:package`) and its page, written by the
 * build (`tools/level-pages.ts`); all of them share the engine of the root.
 */
export const GAME_ADDRESSES: Readonly<Record<string, string>> = {
  'niveau-1': '',
  'niveau-2': 'niveau-2/',
  'niveau-3': 'niveau-3/',
};
