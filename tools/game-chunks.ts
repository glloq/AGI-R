/**
 * How the game's start is cut into files (lot OPTIM-3, docs/153, ADR 0225). Left to the bundler, the
 * start came in about thirty files, one per set of on-demand modules that shares a piece of it: each
 * is compressed alone, without the words of the others. The modules every start loads anyway are
 * grouped into four files instead:
 *
 *   boot    what the Neural Boot needs for its first frame: never waits for the rest;
 *   three   Three.js, whose file keeps its name (and the browser's cache) while only the game changes;
 *   content the schemas, catalogues and checks of the levels, which most publications leave alone:
 *           apart from the engine, a returning player keeps them;
 *   engine  the other modules of `src/game-runtime.ts`, its static imports only.
 *
 * What the game imports on demand (`import()`) stays out, in its own files.
 */
interface ChunkContext { getModuleInfo(id: string): { readonly importedIds: readonly string[] } | null }

const THREE = /[\\/]node_modules[\\/]three[\\/]build[\\/]/;
const CONTENT = /[\\/](src[\\/](content|core|geometry)|node_modules[\\/]zod)[\\/]/;

/** A module and everything it imports statically. */
function staticClosure(start: string, context: ChunkContext) {
  const found = new Set<string>();
  const queue = [start];
  while (queue.length) {
    const id = queue.pop()!;
    if (found.has(id)) continue;
    found.add(id);
    queue.push(...context.getModuleInfo(id)?.importedIds ?? []);
  }
  return found;
}

/** The groups of `output.codeSplitting` for the game built alone; `root` is the repository's folder. */
export function gameChunks(root: string) {
  let sets: { boot: Set<string>; engine: Set<string> } | undefined;
  const chunkOf = (id: string, context: ChunkContext) => {
    if (THREE.test(id)) return 'three';
    if (!sets) {
      const at = (file: string) => {
        const found = `${root.replace(/\\/g, '/').replace(/\/$/, '')}/src/${file}`;
        if (!context.getModuleInfo(found)) throw new Error(`Découpe du jeu : ${found} absent du build (tools/game-chunks.ts).`);
        return staticClosure(found, context);
      };
      sets = { boot: at('game.ts'), engine: at('game-runtime.ts') };
    }
    return sets.boot.has(id) ? 'boot' : !sets.engine.has(id) ? null : CONTENT.test(id) ? 'content' : 'engine';
  };
  // One group per file, the boot first: a group also takes the dependencies of its modules, and the
  // boot's must not end in the engine (its first frame would wait for it).
  return ['boot', 'three', 'content', 'engine'].map((name, index) => ({
    name: (id: string, context: ChunkContext) => chunkOf(id, context) === name ? name : null,
    priority: 40 - index * 10,
  }));
}

const XR_CLASS = 'class WebXRManager extends EventDispatcher {';

/**
 * Three.js's WebGLRenderer always carries its virtual-reality headset support, about 3 kB gz the game
 * never uses. The game's build replaces that class by one that says « no headset »: the members the
 * renderer reads without a session, and nothing else. An update of Three.js that changes the class
 * or reads another member fails the build here, never the game.
 */
export function withoutHeadset(code: string) {
  const start = code.indexOf(XR_CLASS);
  const end = code.indexOf('\n}\n', start);
  if (start < 0 || end < 0) throw new Error('Three.js a changé : WebXRManager introuvable (tools/game-chunks.ts).');
  const members = {
    enabled: 'enabled = false;', isPresenting: 'isPresenting = false;', cameraAutoUpdate: 'cameraAutoUpdate = true;',
    getEnvironmentBlendMode: 'getEnvironmentBlendMode() {}', setAnimationLoop: 'setAnimationLoop() {}', dispose: 'dispose() {}',
    hasDepthSensing: 'hasDepthSensing() { return false; }', getDepthSensingMesh: 'getDepthSensingMesh() { return null; }',
    updateCamera: 'updateCamera() {}', getCamera: 'getCamera() { return null; }',
    addEventListener: '', removeEventListener: '',
  };
  const rest = code.slice(0, start) + code.slice(end + 3);
  const unknown = [...rest.matchAll(/\bxr\.(\w+)/g)].map(match => match[1]!).filter(name => !Object.hasOwn(members, name));
  if (unknown.length) throw new Error(`Three.js a changé : le rendu lit xr.${unknown.join(', xr.')} (tools/game-chunks.ts).`);
  return `${code.slice(0, start)}${XR_CLASS} ${Object.values(members).join(' ')} }\n${code.slice(end + 3)}`;
}

/** Vite plugin of the game's build: Three.js without its headset support. */
export const headsetPlugin = {
  name: 'agi-r-three-without-headset',
  apply: 'build' as const,
  enforce: 'pre' as const,
  transform(code: string, id: string) {
    return /[\\/]three[\\/]build[\\/]three\.module\.js$/.test(id.split('?')[0]!) ? { code: withoutHeadset(code), map: null } : undefined;
  },
};
