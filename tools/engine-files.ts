/**
 * The list of the game's files (docs/184, ADR 0256), written beside the built game: what every
 * game needs, and what only some levels use. The Lab reads it to write a game ready to host with the
 * files its levels use, and nothing else. Deduced from the build itself: a new module, a new row of
 * `runtime/families.ts` or `rendering/visuals.ts`, a new object of the kit or poster needs nothing here.
 */
import { readFileSync } from 'node:fs';
import { ENGINE_LIST_FILE, ENGINE_LIST_VERSION, familyPart, objectPart, partOfFile, PART_MODULES, visualPart, type EngineList } from '../src/apps/engine-parts.ts';
import { MIGRATION_ORDER, SCHEMA_BASE_VERSION } from '../src/content/schema-version.ts';
import { KIT_OBJECT_MODULE } from './kit-objects.ts';

/** Files of `public/` the game fetches by name; the rest of that folder is the site's own (demos, archives, the Lab's addresses). */
const PUBLIC_FILES = ['robot/r01-beta.glb', 'robot/r01-vest.glb', 'robot/agi-r-bras.glb', 'robot/agi-r-bras-pince.glb'];

export interface BuiltChunk {
  readonly file: string;
  /** Files of the chunks it imports statically. */
  readonly imports: readonly string[];
  readonly modules: readonly string[];
  readonly entry: boolean;
}
export interface BuiltGame {
  readonly chunks: readonly BuiltChunk[];
  /** Other files of the build, with the paths of their sources (none for a style sheet). */
  readonly assets: readonly { readonly file: string; readonly sources: readonly string[] }[];
  /** Modules a module loads with `import()`. */
  lazy(module: string): readonly string[];
}

/** The rows of a table of systems: `id: {…load: () => import('./x')…}`. */
export function rowsOf(source: string, pattern: RegExp) {
  return [...source.matchAll(pattern)].map(match => ({ id: match[1]!, module: match[2]! }));
}
const SYSTEM_ROW = /^ {2}(\w+): \{\n(?:(?! {2}\}).*\n)*? {4}load: \(\) => import\('([^']+)'\)/gm;

/** Which modules belong to which part, from the repository (`src` : its absolute path, with a slash at the end). */
export function partModules(src: string): Map<string, string> {
  const parts = new Map<string, string>();
  const table = (file: string, pattern: RegExp, name: (id: string) => string) => {
    const source = readFileSync(`${src}${file}`, 'utf8');
    const rows = rowsOf(source, pattern);
    const written = source.match(/^(?!.*typeof import).*=> import\(/gm)?.length ?? 0;
    if (!rows.length || rows.length !== written) throw new Error(`Liste des fichiers du jeu : ${written} import() dans ${file}, ${rows.length} reconnus (tools/engine-files.ts).`);
    for (const row of rows) parts.set(new URL(`${row.module}.ts`, `file://${src}${file}`).pathname, name(row.id));
  };
  table('runtime/families.ts', SYSTEM_ROW, familyPart);
  table('rendering/visuals.ts', SYSTEM_ROW, visualPart);
  for (const [part, modules] of Object.entries(PART_MODULES)) for (const module of modules) parts.set(`${src}${module}`, part);
  return parts;
}

/** Sorts the files of a build: in every game, or by part. */
export function sortFiles(game: BuiltGame, parts: ReadonlyMap<string, string>): Pick<EngineList, 'base' | 'parts'> {
  const chunkOf = new Map(game.chunks.flatMap(chunk => chunk.modules.map(module => [module, chunk] as const)));
  const byFile = new Map(game.chunks.map(chunk => [chunk.file, chunk]));
  /** The files reached from chunks: static imports, then `import()`, except those that lead to a part. */
  const reach = (starts: readonly BuiltChunk[]) => {
    const files = new Set<string>();
    const queue = [...starts];
    while (queue.length) {
      const chunk = queue.pop()!;
      if (files.has(chunk.file)) continue;
      files.add(chunk.file);
      for (const file of chunk.imports) if (byFile.has(file)) queue.push(byFile.get(file)!);
      for (const module of chunk.modules) for (const target of game.lazy(module)) {
        const next = parts.has(target) ? undefined : chunkOf.get(target);
        if (next) queue.push(next);
      }
    }
    return files;
  };
  // Each object of the kit is an entry of its own (`kit-objects.ts`), downloaded by its name: a part.
  const objects = game.chunks.flatMap(chunk => chunk.modules.flatMap(module => (module.startsWith(KIT_OBJECT_MODULE) ? [{ id: module.slice(KIT_OBJECT_MODULE.length), chunk }] : [])));
  const base = reach(game.chunks.filter(chunk => chunk.entry && !objects.some(object => object.chunk === chunk)));
  const found = new Map<string, Set<string>>();
  const add = (part: string, files: Iterable<string>) => {
    const kept = found.get(part) ?? new Set();
    for (const file of files) if (!base.has(file)) kept.add(file);
    found.set(part, kept);
  };
  for (const [module, part] of parts) {
    const chunk = chunkOf.get(module);
    // Absent from the build: its row would load nothing.
    if (!chunk) throw new Error(`Liste des fichiers du jeu : ${module} absent du build.`);
    add(part, reach([chunk]));
  }
  for (const { id, chunk } of objects) add(objectPart(id), reach([chunk]));
  for (const asset of game.assets) {
    const named = [...new Set(asset.sources.map(partOfFile))];
    if (!named.length || named.includes(undefined)) base.add(asset.file);
    else for (const part of named) add(part!, [asset.file]);
  }
  return {
    base: [...base].sort(),
    parts: Object.fromEntries([...found].sort(([a], [b]) => (a < b ? -1 : 1)).map(([part, files]) => [part, [...files].sort()])),
  };
}

type Output = Record<string, { type: 'asset'; fileName: string; originalFileNames?: readonly string[] }
  | { type: 'chunk'; fileName: string; imports: readonly string[]; moduleIds: readonly string[]; isEntry: boolean }>;
interface PluginContext {
  getModuleInfo(id: string): { readonly dynamicallyImportedIds: readonly string[] } | null;
  emitFile(file: { type: 'asset'; fileName: string; source: string }): unknown;
}

/** Vite plugin of the game's build. */
export const engineFilesPlugin = (root: string) => ({
  name: 'agi-r-engine-files',
  apply: 'build' as const,
  enforce: 'post' as const,
  generateBundle: {
    order: 'post' as const,
    handler(this: PluginContext, _options: unknown, bundle: Output) {
      const files = Object.values(bundle);
      const sorted = sortFiles({
        chunks: files.flatMap(file => (file.type === 'chunk' ? [{ file: file.fileName, imports: file.imports, modules: file.moduleIds, entry: file.isEntry }] : [])),
        assets: [
          // The site's own notices and page lists are not the engine's: only what the build made.
          ...files.flatMap(file => (file.type === 'asset' && file.fileName.startsWith('assets/') ? [{ file: file.fileName, sources: file.originalFileNames ?? [] }] : [])),
          ...PUBLIC_FILES.map(file => ({ file, sources: [file] })),
        ],
        lazy: module => this.getModuleInfo(module)?.dynamicallyImportedIds ?? [],
      }, partModules(`${root.replace(/\\/g, '/').replace(/\/$/, '')}/src/`));
      const list: EngineList = { version: ENGINE_LIST_VERSION, schemaVersion: SCHEMA_BASE_VERSION + MIGRATION_ORDER.length, base: ['index.html', ...sorted.base], parts: sorted.parts };
      this.emitFile({ type: 'asset', fileName: ENGINE_LIST_FILE, source: JSON.stringify(list) });
    },
  },
});
