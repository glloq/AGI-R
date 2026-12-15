import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { expect, test } from 'vitest';
import { ROOM_SCHEMA_VERSION } from '../src/content/room';
import { DECOR_LOTS } from '../src/rendering/kit/decor-index';

/**
 * Layers of the engine (docs/engine/01-audit-structurel.md § 9–10): core ← content ← runtime ← rendering ←
 * apps, three.js in rendering and apps only, no import cycle. The rules live in
 * tools/engine-audit/import-graph.mjs, which reads the real imports of `src/`.
 */
test('les couches du moteur ne se croisent pas et aucun cycle d’imports n’existe', () => {
  let output = '';
  let failed = false;
  try {
    output = execFileSync(process.execPath, ['tools/engine-audit/import-graph.mjs', '--check'], { encoding: 'utf8' });
  } catch (error) {
    failed = true;
    output = String((error as { stdout?: string }).stdout ?? error);
  }
  expect(failed, output).toBe(false);
});

/** Modules a file reaches through value imports (`import type` excluded; `import()` too unless `dynamic`). */
function staticClosure(entry: string, { dynamic = false } = {}) {
  const seen = new Set([resolve(entry)]);
  const queue = [...seen];
  const pattern = /^\s*(?:import|export)\s+(?!type\b)[^'"]*?from\s+['"](\.[^'"]+)['"]|^\s*import\s+['"](\.[^'"]+)['"]/gm;
  const lazy = /\bimport\(\s*['"](\.[^'"]+)['"]\s*\)/g;
  while (queue.length) {
    const file = queue.shift()!;
    const text = readFileSync(file, 'utf8');
    const found = [...text.matchAll(pattern)].map(match => match[1] ?? match[2]!);
    if (dynamic) found.push(...[...text.matchAll(lazy)].map(match => match[1]!));
    for (const specifier of found) {
      const base = resolve(dirname(file), specifier);
      const target = [base, `${base}.ts`, `${base}/index.ts`].find(path => /\.(ts|json)$/.test(path) && existsSync(path));
      if (!target || seen.has(target)) continue;
      seen.add(target);
      if (target.endsWith('.ts')) queue.push(target);
    }
  }
  return [...seen].map(path => relative('src', path).replaceAll('\\', '/'));
}

/**
 * ADR 0101 DP3 (lot G1): the game reads documents at the current version only. The migrations of
 * former versions stay with the Studio and the Lab; the signal comparator the runtime needs lives
 * apart from them (content/signal-compare.ts).
 */
test('le jeu n’atteint aucune migration de document', () => {
  const reached = staticClosure('src/apps/play.ts');
  expect(reached.length).toBeGreaterThan(50);
  expect(reached).toContain('content/signal-compare.ts');
  expect(reached.filter(path => /migration/.test(path))).toEqual([]);
});

test('le chargeur de niveau, que le jeu reprendra, n’atteint aucune migration (ADR 0102)', () => {
  const reached = staticClosure('src/content/level-loader.ts');
  expect(reached).toContain('content/level-container.ts');
  expect(reached.filter(path => /migration/.test(path))).toEqual([]);
});

test('aucune salle livrée dans src/ n’est en retard sur la version courante', () => {
  const late: string[] = [];
  const visit = (directory: string) => {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) visit(path);
      else if (entry.name.endsWith('.json')) {
        const document = JSON.parse(readFileSync(path, 'utf8')) as { schemaVersion?: unknown; entities?: unknown };
        // Fragments without a version (campaign parts, overlays) are assembled into a current room.
        if (Array.isArray(document.entities) && 'schemaVersion' in document && document.schemaVersion !== ROOM_SCHEMA_VERSION) late.push(`${path} (v${String(document.schemaVersion)})`);
      }
    }
  };
  visit('src');
  expect(late).toEqual([]);
});

/**
 * Lot G2 (ADR 0101 DP1, DP6, DP11): the game entry, following its `import()` as well, reaches no
 * module of the Studio or the Lab, no migration, no demonstration scene, and nothing the author
 * keeps in a browser (kit packs, imported textures and models).
 */
test('l’entrée du jeu n’atteint ni le Studio, ni le Lab, ni les ressources de l’auteur', () => {
  const reached = staticClosure('src/game.ts', { dynamic: true });
  expect(reached).toContain('apps/player.ts');
  const forbidden = [
    /migration/,
    /^apps\/(lab|studio|sandbox|benchmark|demo|play\.ts|author-sources|active-kit|level-|resource|object-panel|plan\/)/,
    /-editor|editor\//,
    /^loading\/(model-store|kit-store|texture-store|asset-db|game-images)/,
    /^content\/.*-lab\.ts$/, /^content\/demos\//, /^content\/game-export/, /^content\/resources\/(analysis|budgets)/,
    /^rendering\/kit\/pack/, /^content\/kit-catalog/,
    // The audio compiler, the sounds' export and the atelier's tools (audio v2, A6): the game gets their result.
    /^content\/sound-(compile|export)/, /^apps\/sound-editor\//,
    // The campaign arrives as a game package (lot G3): its sources and builders stay in the Studio.
    /^content\/campaign(\.ts|\/|-draft)/, /^content\/zip/, /^apps\/campaign-dialog/, /^content\/connection-campaign/, /^content\/floor-plan\.ts$/, /^content\/room-builder/,
  ];
  expect(reached.filter(path => forbidden.some(rule => rule.test(path)))).toEqual([]);
});

/**
 * Lot NB (Neural Boot V77): before its first frame, the game downloads its boot screen only. The
 * engine, Three.js and the player come through one `import()` (src/game-runtime.ts), measured with
 * the boot by tools/bundle-budget.mjs; the « premier téléchargement » of the tests below is that.
 */
test('le jeu dessine son Neural Boot avant d’importer le moteur (lot NB)', () => {
  const boot = staticClosure('src/game.ts');
  // The storage of a branch preview and the build stamp (docs/90) come first: a few hundred bytes.
  // Only the two browser audio leaves are added by V8; no player, audio bank or engine is reached.
  expect(boot.sort()).toEqual(['game.ts', 'loading/neural-boot/index.ts', 'loading/preview-storage.ts', 'loading/build-stamp.ts', 'platform/audio-context.ts', 'platform/audio-volume.ts'].sort());
  for (const leaf of ['platform/audio-context.ts', 'platform/audio-volume.ts']) {
    expect(staticClosure(`src/${leaf}`)).toEqual([leaf]);
    expect(readFileSync(`src/${leaf}`, 'utf8')).not.toMatch(/^\s*import\b|\bimport\(/m);
  }
  // The engine of the boot is generated from the V77 reference and the V8 synth, and imports nothing.
  expect(readFileSync('src/loading/neural-boot/engine.js', 'utf8')).not.toMatch(/^\s*import\b|\bimport\(/m);
  expect(readFileSync('src/game.ts', 'utf8')).toContain("import('./game-runtime')");
  const runtime = staticClosure('src/game-runtime.ts');
  expect(runtime).toContain('apps/player.ts');
  // The runtime opens a Neural Boot per room entered (q. 391): the very module of the boot, already
  // downloaded with it, never a second copy (checked on the build by tools/bundle-budget.mjs).
  expect(runtime).toContain('loading/neural-boot/index.ts');
});

test('les lots de décor du kit ne sont pas dans le premier téléchargement du jeu (ADR 0106)', () => {
  const initial = staticClosure('src/game-runtime.ts');
  expect(initial).toContain('rendering/kit/assets.ts');
  expect(initial.filter(path => /kit\/assets-decor-/.test(path))).toEqual([]);
  expect(staticClosure('src/game.ts', { dynamic: true }).filter(path => /kit\/assets-decor-/.test(path))).toHaveLength(Object.keys(DECOR_LOTS).length);
});

test('les anciennes sauvegardes (v1, v2) ne sont pas dans le premier téléchargement du jeu (DP9)', () => {
  const initial = staticClosure('src/game-runtime.ts');
  expect(initial).toContain('runtime/checkpoint.ts');
  expect(initial).not.toContain('runtime/checkpoint-legacy.ts');
  expect(staticClosure('src/game.ts', { dynamic: true })).toContain('runtime/checkpoint-legacy.ts');
});

test('le moteur des terminaux est une famille chargée à la demande par le jeu (lot OP-1, docs/61)', () => {
  const initial = staticClosure('src/game-runtime.ts');
  expect(initial).toContain('runtime/world.ts');
  expect(initial).toContain('runtime/families.ts');
  expect(initial).not.toContain('runtime/terminals.ts');
  expect(initial).not.toContain('runtime/terminal-engine.ts');
  expect(staticClosure('src/game.ts', { dynamic: true })).toContain('runtime/terminal-engine.ts');
});

test('le jeu (index.html) et le Studio (studio/index.html) ont le même écran de démarrage classique', () => {
  // Besides its title and script, the game has the redirection of the former Studio links (lot G10)
  // and, over the classic screen (compact card, fallback), the host of its Neural Boot (lot NB).
  const game = readFileSync('index.html', 'utf8');
  const studio = readFileSync('studio/index.html', 'utf8');
  expect(game).toContain('<script type="module" src="/src/game.ts"></script>');
  expect(game).toContain("location.replace('studio/'");
  expect(game).toContain('<div id="neural-boot"></div>');
  const styles = (html: string) => /<style>[\s\S]*?<\/style>/.exec(html)![0].replace(/ *\/\* Neural Boot[\s\S]*?\n    #neural-boot \{[^\n]*\n/, '');
  const screen = (html: string) => /<section id="boot"[\s\S]*?<\/section>/.exec(html)![0].replace(/^(<section id="boot"[^>]*) hidden>/, '$1>');
  expect(styles(game)).toBe(styles(studio));
  expect(screen(game)).toBe(screen(studio));
});

// The two historical API paths must remain facades, never create a second service instance.
test('le boot et le moteur audio partagent les mêmes services navigateur', async () => {
  const legacyContext = await import('../src/audio/context');
  const platformContext = await import('../src/platform/audio-context');
  const legacyVolume = await import('../src/audio/volume');
  const platformVolume = await import('../src/platform/audio-volume');
  expect(legacyContext.audioContext).toBe(platformContext.audioContext);
  expect(legacyContext.holdAudioContext).toBe(platformContext.holdAudioContext);
  expect(legacyVolume.masterVolume).toBe(platformVolume.masterVolume);
  expect(legacyVolume.onMasterVolume).toBe(platformVolume.onMasterVolume);
});
