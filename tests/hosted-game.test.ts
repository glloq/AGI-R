import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { embedLine, engineFilesOf, folderAddress, hostedGame, hostedPage, partsOf, readEngineList } from '../src/apps/hosted-game';
import { ENGINE_LIST_VERSION, partOfFile, type EngineList } from '../src/apps/engine-parts';
import { AI_README_FILE, addLevel, compileDraft, draftFromZip, emptyDraft } from '../src/content/campaign-draft';
import { complexeRoom } from '../src/content/maps/complexe';
import { complexeAccueilRoom } from './fixtures/maps/complexe-valides-accueil';
import { complexeValidesRoom } from './fixtures/maps/complexe-valides';
import { usineRoom } from '../src/content/maps/usine';
import { n1Room } from '../src/content/maps/une-piece';
import { posters } from '../src/content/poster-library';
import { ROOM_SCHEMA_VERSION } from '../src/content/room';
import { readRoom } from '../src/content/room-migrations';
import { visuals } from '../src/rendering/visuals';
import { families } from '../src/runtime/families';
import { partModules, sortFiles, type BuiltGame } from '../tools/engine-files';
import { KIT_OBJECT_MODULE } from '../tools/kit-objects';

/** A game ready to host (docs/184, ADR 0256). */
const text = (bytes: Uint8Array | undefined) => new TextDecoder().decode(bytes);
const PAGE = '<html><head><title>AGI-R · R-01</title><script type="module" src="./assets/game-1.js"></script></head></html>';
const list: EngineList = {
  version: ENGINE_LIST_VERSION, schemaVersion: ROOM_SCHEMA_VERSION, base: ['index.html', 'assets/game-1.js', 'robot/r01-beta.glb'],
  parts: { games: ['assets/games-1.js'], 'visual:capsule': ['assets/capsule-1.js'], arm: ['robot/agi-r-bras.glb'] },
};
const compile = (room: unknown, title = 'Mon jeu') => compileDraft(addLevel(emptyDraft(title), { room: readRoom(room), images: [], models: [] }));

describe('liste des fichiers du jeu', () => {
  const parts = partModules(`${process.cwd()}/src/`);

  it('reconnaît chaque système et chaque affiche du dépôt, grande ou petite', () => {
    const named = new Set(parts.values());
    for (const id of families.ids) expect(named).toContain(`family:${id}`);
    for (const id of visuals.ids) expect(named).toContain(`visual:${id}`);
    for (const { file } of posters) for (const small of [`small/${file}`, `small-avif/${file.replace(/webp$/, 'avif')}`]) {
      expect(partOfFile(`src/content/images/${small}`)).toBe(`image:${file.replace('.webp', '')}`);
    }
  });

  it('met dans tous les jeux ce qu’aucune partie ne réclame, et à part ce que seule une partie atteint', () => {
    const chunk = (file: string, modules: string[], imports: string[] = [], entry = false) => ({ file, modules, imports, entry });
    const game: BuiltGame = {
      chunks: [chunk('game.js', ['/game'], ['engine.js'], true), chunk('engine.js', ['/engine']), chunk('slime.js', ['/slime'], ['shared.js', 'engine.js']), chunk('laser.js', ['/laser'], ['shared.js']),
        chunk('shared.js', ['/shared']), chunk('drop.js', ['/drop']), chunk('menu.js', ['/menu']),
        chunk('kit/desk.js', [`${KIT_OBJECT_MODULE}desk`, '/wood'], ['shared.js', 'engine.js'], true)],
      assets: [{ file: 'a.css', sources: [] }, { file: 'p.webp', sources: ['src/content/images/poster-pause.webp'] }],
      lazy: module => ({ '/engine': ['/slime', '/laser', '/menu'], '/slime': ['/drop'] })[module] ?? [],
    };
    expect(sortFiles(game, new Map([['/slime', 'slimes'], ['/laser', 'laser']]))).toEqual({
      base: ['a.css', 'engine.js', 'game.js', 'menu.js'],
      parts: { 'image:poster-pause': ['p.webp'], laser: ['laser.js', 'shared.js'], 'object:desk': ['kit/desk.js', 'shared.js'], slimes: ['drop.js', 'shared.js', 'slime.js'] },
    });
    expect(() => sortFiles(game, new Map([['/absent', 'x']]))).toThrow(/absent du build/);
  });
});

describe('parties du moteur qu’un niveau utilise', () => {
  it('une pièce vide n’emporte ni jeux, ni bornes, ni affiches ; Complexe et l’usine emportent ce qu’elles montrent', async () => {
    const empty = partsOf((await compile(n1Room())).rooms);
    expect(empty).toContain('visual:capsule');
    expect([...empty].filter(part => /^(games|arcade|zia|arm|vest|terminals|image:|family:(slimes|photo))/.test(part))).toEqual([]);
    const full = partsOf((await compile(complexeRoom())).rooms);
    for (const part of ['zia', 'family:animation', 'family:ai']) expect(full).toContain(part);
    expect(partsOf([complexeValidesRoom()])).toContain('games');
    expect(partsOf([usineRoom()])).toContain('arcade');
    expect([...full].some(part => part.startsWith('image:poster-'))).toBe(true);
    expect(partsOf([], { laser: 'start' } as never)).toContain('family:laser');
  });

  it('une ampoule au style par défaut, que l’export n’écrit pas, garde son dessin', async () => {
    const { rooms } = await compile(complexeAccueilRoom());
    const lamp = rooms[0]!.entities.find(entity => entity.id === 'guirlande-1');
    expect(lamp?.mechanism).not.toHaveProperty('style');
    expect(partsOf(rooms)).toContain('object:lamp-bulb');
  });
});

describe('jeu prêt à héberger', () => {
  const read = (files: Record<string, string>) => (path: string) => files[path] === undefined ? Promise.reject(new Error(path)) : Promise.resolve(new TextEncoder().encode(files[path]));
  const site = { 'engine-files.json': JSON.stringify(list), 'index.html': PAGE, 'assets/game-1.js': 'jeu', 'robot/r01-beta.glb': 'robot', 'assets/capsule-1.js': 'capsule' };

  it('réunit la page, le moteur utile, les niveaux, la notice aux IA et la marche à suivre ; le Lab le rouvre', async () => {
    const compiled = await compile(n1Room(), 'Zone <1>');
    const line = embedLine('jeu/', 'Zone <1>');
    const { zip, files } = await hostedGame({ title: 'Zone <1>', line, files: compiled.files, rooms: compiled.rooms, read: read(site) });
    expect([...files.keys()].sort()).toEqual(['AI_README.md', 'LISEZ-MOI.txt', 'assets/capsule-1.js', 'assets/game-1.js', 'game/AI_README.md', 'game/campaign.json', 'game/levels/niveau-n1.json', 'index.html', 'robot/r01-beta.glb']);
    expect(text(files.get(AI_README_FILE))).toBe(readFileSync('AI_README.md', 'utf8'));
    expect(text(files.get('index.html'))).toContain('<title>Zone &lt;1&gt;</title>\n  <meta name="agi-r-exported" content="1">');
    expect(text(files.get('LISEZ-MOI.txt'))).toContain(line);
    expect(draftFromZip(zip, readRoom).levels.map(level => level.room.id)).toEqual(['niveau-n1']);
  });

  it('refuse un moteur absent, d’une autre version, ou republié entre deux lectures', async () => {
    const compiled = await compile(n1Room());
    const host = (files: Record<string, string>) => hostedGame({ title: 'x', line: '', files: compiled.files, rooms: compiled.rooms, read: read(files) });
    await expect(host({})).rejects.toThrow(/introuvable/);
    await expect(host({ ...site, 'index.html': PAGE.replace('game-1', 'game-2') })).rejects.toThrow(/mis à jour/);
    expect(() => readEngineList({ ...list, schemaVersion: ROOM_SCHEMA_VERSION - 1 })).toThrow(/mis à jour/);
    expect(() => readEngineList({ ...list, base: ['../x'] })).toThrow(/refusé/);
    expect(() => hostedPage('<html></html>', 'x')).toThrow(/inattendue/);
    expect(engineFilesOf(list, new Set(['games', 'inconnue']))).toEqual([...list.base, 'assets/games-1.js']);
  });
});

describe('ligne à coller', () => {
  it('complète l’adresse du dossier et refuse ce qui n’est pas celle d’un site', () => {
    expect(['', 'jeu', 'jeu/', '/jeux/n1', 'mon-site.fr/jeu', 'https://mon-site.fr/jeu', 'https://mon-site.fr/jeu/index.html', 'index.html'].map(folderAddress))
      .toEqual(['jeu/', 'jeu/', 'jeu/', '/jeux/n1/', 'https://mon-site.fr/jeu/', 'https://mon-site.fr/jeu/', 'https://mon-site.fr/jeu/index.html', 'index.html']);
    expect(folderAddress('javascript:alert(1)')).toBeUndefined();
  });

  it('tient en une ligne, sans laisser sortir un guillemet', () => {
    const line = embedLine('https://mon-site.fr/jeu/', 'Le "grand" <jeu>');
    expect(line).not.toContain('\n');
    expect(line).toMatch(/^<iframe src="https:\/\/mon-site\.fr\/jeu\/" title="Le &quot;grand&quot; &lt;jeu&gt;" style="[^"]+" allow="autoplay; fullscreen"><\/iframe>$/);
  });
});
