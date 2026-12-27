/**
 * The files of the game that only some levels use, beside the systems of `runtime/families.ts` and
 * `rendering/visuals.ts` (docs/184): which modules or files each part is. Read by the build, which writes the
 * list of the engine's files (`tools/engine-files.ts`), and by the Lab, which puts in an exported game
 * the parts its levels use (`hosted-game.ts`). No import here: the build reads it too.
 *
 * What is in no part goes into every exported game: a file forgotten here costs weight, never a level.
 */
export const ENGINE_LIST_FILE = 'engine-files.json';
export const ENGINE_LIST_VERSION = 1;

export interface EngineList {
  readonly version: number;
  /** Schema version of the levels this engine reads (ADR 0103): the Lab's own, or the export is refused. */
  readonly schemaVersion: number;
  /** In every game: the page, the start of the engine, what no part claims. Paths from the game's folder. */
  readonly base: readonly string[];
  /** Files of one part, those of `base` left out; a file may be in several parts. */
  readonly parts: Readonly<Record<string, readonly string[]>>;
}

/** Modules only loaded for a part (path under `src/`): their files, and those only they reach. */
export const PART_MODULES: Readonly<Record<string, readonly string[]>> = {
  arcade: ['rendering/kit/arcade-shell.ts', 'rendering/kit/arcade-faces.ts'],
  games: ['apps/mini-game-modal.ts'],
  terminals: ['apps/terminal-ui.ts'],
  zia: ['apps/zia/zia-ui.ts', 'audio/speech.ts'],
  vest: ['rendering/robot-jacket.ts'],
};

/** The part of a file copied as it is (picture, model), from its path in the repository; none: every game has it. */
export function partOfFile(path: string): string | undefined {
  const poster = /(?:^|\/)content\/images\/(?:small(?:-avif)?\/)?(poster-[a-z0-9-]+)\.(?:webp|avif)$/.exec(path);
  if (poster) return posterPart(poster[1]!);
  if (/(?:^|\/)arcade-g\d\.glb$/.test(path)) return 'arcade';
  if (/(?:^|\/)robot\/r01-vest\.glb$/.test(path)) return 'vest';
  if (/(?:^|\/)robot\/agi-r-bras\.glb$/.test(path)) return 'arm';
  if (/(?:^|\/)robot\/agi-r-bras-pince\.glb$/.test(path)) return 'grabber';
  return undefined;
}

export const posterPart = (file: string) => `image:${file.replace(/\.webp$/, '')}`;
/** An object of the kit: the game's build writes one file each (docs/153). */
export const objectPart = (id: string) => `object:${id}`;
export const familyPart = (id: string) => `family:${id}`;
export const visualPart = (id: string) => `visual:${id}`;
