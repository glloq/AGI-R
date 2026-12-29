#!/usr/bin/env node
/**
 * Puts a level sent back as a file (« Exporter » in the Lab) in the place of the one in the repository
 * (docs/200, lot 5): `npm run level:import -- <fichier> [--essai]`.
 *
 * The file is opened by the Lab's own loader, so every check applies. The level it replaces is found
 * by its identifier. What the repository changed since the author opened the level (the file says
 * which version that was) is kept, unless the author changed the same thing: see
 * `src/content/level-merge.ts`. Writes `src/content/levels/<clé>.json`, and `<clé>.agir` when the file
 * carries textures or models. `--essai` says what would change and writes nothing.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createServer } from 'vite';

const root = resolve(import.meta.dirname, '..');
const args = process.argv.slice(2);
const dry = args.includes('--essai');
const path = args.find(arg => !arg.startsWith('--'));
if (!path) {
  console.error('Usage : npm run level:import -- <fichier du niveau> [--essai]');
  process.exit(2);
}

/** Runs `use` with the modules of the AGI-R in `dir`. */
async function modulesOf(dir, use) {
  const server = await createServer({ root: dir, configFile: false, logLevel: 'error', appType: 'custom', server: { middlewareMode: true, hmr: false, ws: false, watch: null }, optimizeDeps: { noDiscovery: true, include: [] } });
  try {
    return await use(file => server.ssrLoadModule(`/src/${file}`));
  } finally {
    await server.close();
  }
}

/** The level as the version `commit` had it, or undefined when this clone does not know that version. */
async function levelAt(commit, key) {
  const git = (...rest) => execFileSync('git', rest, { cwd: root, maxBuffer: 1 << 30, stdio: ['ignore', 'pipe', 'ignore'] });
  const dir = mkdtempSync(join(tmpdir(), 'agi-r-niveau-'));
  try {
    // The commit came from a file: resolved to a full sha before it is given to git again.
    const sha = git('rev-parse', '--verify', '--quiet', '--end-of-options', `${commit}^{commit}`).toString().trim();
    writeFileSync(join(dir, 'src.tar'), git('archive', sha, 'src', 'package.json', 'tsconfig.json', 'AI_README.md'));
    execFileSync('tar', ['-xf', 'src.tar'], { cwd: dir });
    symlinkSync(join(root, 'node_modules'), join(dir, 'node_modules'));
    return await modulesOf(dir, async load => JSON.parse(JSON.stringify(await (await load('content/lab-catalog.ts')).findLabScene(key).load())));
  } catch {
    return undefined;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

try {
  await modulesOf(root, async load => {
    const [{ openLevel }, { readRoom, roomSchema }, { labCatalog }, { levelChanges, levelOnly, levelText, mergeLevel }, { levelFile }, { versionText }] = await Promise.all(
      ['level-loader', 'room-migrations', 'lab-catalog', 'level-merge', 'level-container', 'level-identity'].map(name => load(`content/${name}.ts`)));
    const { bundledModel } = await load('content/bundled-models.ts');
    const opened = openLevel(new Uint8Array(readFileSync(path)), readRoom);
    const { room } = opened;
    const scene = labCatalog.find(item => item.roomId === room.id && existsSync(join(root, `src/content/maps/${item.key}.ts`))
      && readFileSync(join(root, `src/content/maps/${item.key}.ts`), 'utf8').includes(`levels/${item.key}.json`));
    if (!scene) throw new Error(`« ${room.title} » (${room.id}) ne remplace aucun niveau du dépôt : seuls ceux qui lisent leur fichier (\`savedLevel\`) se remplacent ainsi.`);
    if (opened.missing.length || opened.missingModels.length) {
      const lost = [...opened.missing, ...opened.missingModels].filter(id => bundledModel(id) === undefined);
      if (lost.length) throw new Error(`Le fichier nomme des textures ou modèles importés qu’il ne contient pas : ${lost.join(', ')}. À réexporter depuis le navigateur qui les a.`);
    }
    // As the Lab opened it: with the links between what rests on what, which it adds to a level that has none.
    const { withAssemblyTree } = await load('content/hierarchy.ts');
    const now = withAssemblyTree(roomSchema.parse(await scene.load()));
    const last = room.identity?.versions[0];
    if (last) console.log(`Le fichier : ${versionText(last)}.`);
    const names = [...new Set([...room.identity?.authors ?? [], ...room.identity?.versions.flatMap(item => item.by ?? []) ?? []])];
    if (names.length) console.log(`Noms écrits dans le fichier, publics une fois dans le dépôt : ${names.join(', ')}.`);
    const from = room.origin?.scene === scene.key ? room.origin.commit : undefined;
    const base = from && await levelAt(from, scene.key);
    let result = levelOnly(room);
    if (base) {
      const merged = mergeLevel(withAssemblyTree(readRoom(base)), now, room);
      result = merged.room;
      console.log(`Parti de la version ${from}.`);
      const kept = levelChanges(room, result);
      if (kept.length) console.log(`\nGardé du dépôt, changé depuis :\n${kept.map(line => `  ${line}`).join('\n')}`);
      if (merged.conflicts.length) console.log(`\nChangé des deux côtés, la version du fichier est gardée (${merged.conflicts.length}) :\n${merged.conflicts.map(line => `  ${line}`).join('\n')}`);
    } else {
      console.log(`${from ? `La version ${from} n’est pas dans ce dépôt (git fetch ?), ou n’avait pas ce niveau` : 'Le fichier ne dit pas de quelle version il part'} : il remplace tout le niveau. Vérifiez ci-dessous ce qu’il retire.`);
    }
    const changes = levelChanges(now, result);
    console.log(`\n${scene.label} : ${changes.length ? `\n${changes.map(line => `  ${line}`).join('\n')}` : 'rien ne change.'}`);
    if (dry) return console.log('\nEssai : rien n’est écrit.');
    const dir = join(root, 'src/content/levels');
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, `${scene.key}.json`), levelText(result));
    const { content } = levelFile(result, opened.images, opened.models, id => bundledModel(id) !== undefined);
    if (content instanceof Uint8Array) writeFileSync(join(dir, `${scene.key}.agir`), content);
    else rmSync(join(dir, `${scene.key}.agir`), { force: true });
    console.log(`\nÉcrit : src/content/levels/${scene.key}.json${content instanceof Uint8Array ? ` et ${scene.key}.agir (textures et modèles)` : ''}. Ensuite : npm run game:package, puis les tests du niveau.`);
  });
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
