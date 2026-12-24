/**
 * One file per object of the kit in the game's build (lot OPTIM-7, docs/153). In the sources, the
 * objects stay written by lots of twenty (`assets-decor-N.ts`) and by the base kit (`assets.ts`); a
 * level that shows one desk used to download its whole lot. The build of the game makes a copy of the
 * lot per object, where every table of the lot keeps this object only: what the others alone used
 * goes away with them. The Studio and the Lab, whose catalogue shows everything, keep the lots.
 */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Plugin } from 'vite';
import { DECOR_LOTS } from '../src/rendering/kit/decor-index.ts';

type Typescript = typeof import('typescript');
const ENTRY = 'virtual:kit-object/';
/** Module of one object in the build, before its name (read by `engine-files.ts`). */
export const KIT_OBJECT_MODULE = `\0${ENTRY}`;
const BASE = 'assets.ts';
const LAMPS = 'assets-lamps-28.ts';

/** Keys written in the object literal `const <name> = {…}` of a module. */
function keysOf(ts: Typescript, code: string, name: string) {
  const keys: string[] = [];
  for (const statement of ts.createSourceFile('kit.ts', code, ts.ScriptTarget.Latest, true).statements) {
    if (!ts.isVariableStatement(statement)) continue;
    for (const { name: found, initializer } of statement.declarationList.declarations) {
      if (found.getText() !== name || !initializer) continue;
      const literal = ts.isSatisfiesExpression(initializer) ? initializer.expression : initializer;
      if (ts.isObjectLiteralExpression(literal)) for (const property of literal.properties) if (property.name && 'text' in property.name) keys.push(property.name.text);
    }
  }
  return keys;
}

/**
 * A module of the kit with only `wanted` in its tables: every object literal written outside a
 * function loses its entries named after another object. `spreads: false` drops what the tables take
 * from other modules too (the base kit).
 */
export function onlyObject(ts: Typescript, code: string, ids: ReadonlySet<string>, wanted: string, spreads = true) {
  const cuts: [number, number][] = [];
  const visit = (node: import('typescript').Node) => {
    if (ts.isFunctionLike(node)) return;
    if (ts.isObjectLiteralExpression(node)) {
      const named = node.properties.some(property => property.name && 'text' in property.name && ids.has(property.name.text));
      node.properties.forEach((property, index) => {
        const name = property.name && 'text' in property.name ? property.name.text : undefined;
        if (name !== undefined && name !== wanted && ids.has(name) || named && !spreads && ts.isSpreadAssignment(property)) {
          cuts.push([property.getFullStart(), node.properties[index + 1]?.getFullStart() ?? node.properties.end]);
        }
      });
    }
    ts.forEachChild(node, visit);
  };
  visit(ts.createSourceFile('kit.ts', code, ts.ScriptTarget.Latest, true));
  let out = '';
  let at = 0;
  for (const [start, end] of cuts.sort((a, b) => a[0] - b[0])) {
    if (start < at) continue;
    out += code.slice(at, start);
    at = end;
  }
  return out + code.slice(at);
}

/** Every object of the kit: the file that draws it, and the name its table is exported under. */
export function kitObjects(ts: Typescript, folder: string) {
  const found = new Map<string, { file: string; table: string; rigs?: string }>();
  const read = (file: string) => readFileSync(join(folder, file), 'utf8');
  for (const id of keysOf(ts, read(BASE), 'kitBuilders')) if (id !== 'block') found.set(id, { file: BASE, table: 'kitBuilders' });
  for (const id of keysOf(ts, read(LAMPS), 'lampLot28Builders')) found.set(id, { file: LAMPS, table: 'lampLot28Builders' });
  for (const [lot, ids] of Object.entries(DECOR_LOTS)) {
    const file = `assets-decor-${lot}.ts`;
    const rigs = `decorLot${lot}Rigs`;
    const moves = read(file).includes(`export const ${rigs}`);
    for (const id of ids) found.set(id, { file, table: `decorLot${lot}Builders`, ...(moves ? { rigs } : {}) });
  }
  return found;
}

/** Name of the build's sources: the objects' files change name with them, like the engine they import. */
function sourcesHash(root: string) {
  const hash = createHash('sha256').update(readFileSync(join(root, 'package-lock.json')));
  for (const file of (readdirSync(join(root, 'src'), { recursive: true }) as string[]).sort()) {
    if (/\.(ts|js|json|css)$/.test(file)) hash.update(file).update(readFileSync(join(root, 'src', file)));
  }
  return hash.digest('hex').slice(0, 8);
}

/** Vite plugin of the game's build; `define` gives the game the folder of the objects. */
export function kitObjectsPlugin(root: string): Plugin {
  const folder = join(root, 'src/rendering/kit').replace(/\\/g, '/');
  const kit = `kit-${sourcesHash(root)}`;
  let ts: Typescript;
  let objects: ReturnType<typeof kitObjects>;
  const idsOf = (file: string) => new Set([...objects].filter(([, object]) => object.file === file).map(([id]) => id));
  return {
    name: 'agi-r-kit-objects',
    apply: 'build',
    enforce: 'pre',
    config: () => ({ define: { __AGI_R_KIT__: JSON.stringify(kit) } }),
    async buildStart() {
      ts = (await import('typescript')).default;
      objects = kitObjects(ts, folder);
      for (const id of objects.keys()) this.emitFile({ type: 'chunk', id: ENTRY + id, fileName: `assets/${kit}/${id}.js`, preserveSignature: 'strict' });
    },
    resolveId: id => id.startsWith(ENTRY) ? `\0${id}` : /[\\/]kit[\\/]assets[\w-]*\.ts\?object=/.test(id) ? id : undefined,
    load(id) {
      if (id.startsWith(KIT_OBJECT_MODULE)) {
        const wanted = id.slice(KIT_OBJECT_MODULE.length);
        const { file, table, rigs } = objects.get(wanted)!;
        const name = JSON.stringify(wanted);
        return `import { ${table} as table${rigs ? `, ${rigs} as rigs` : ''} } from ${JSON.stringify(`${folder}/${file}?object=${wanted}`)};
export const builder = table[${name}];${rigs ? `\nexport const rig = rigs[${name}];` : ''}`;
      }
      const [path, wanted] = id.replace(/\\/g, '/').split('?object=');
      if (!path!.startsWith(`${folder}/`)) return undefined;
      const file = path!.slice(folder.length + 1);
      if (wanted) return onlyObject(ts, readFileSync(path!, 'utf8'), new Set([...idsOf(file), 'block']), wanted, file !== BASE);
      if (file === 'decor-lots.ts') return "export * from './kit-objects';";
      // The engine keeps the box, drawn for an object that could not be downloaded.
      return file === BASE ? onlyObject(ts, readFileSync(path!, 'utf8'), idsOf(BASE), 'block', false) : undefined;
    },
  };
}
