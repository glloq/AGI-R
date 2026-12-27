import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync, rmSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { campaignManifest, campaignRooms } from '../src/content/campaign';
import { levelReach } from '../src/content/level-reach';
import { niveau1Room } from '../src/content/maps/niveau-1';
import { n1Room } from '../src/content/maps/une-piece';
import { niveau2Manifest, niveau2Rooms, niveau3Manifest, niveau3Rooms, publishedManifest, publishedRooms } from '../src/content/published-game';
import { bundledModel } from '../src/content/bundled-models';
import { labCatalog } from '../src/content/lab-catalog';
import { openLevel } from '../src/content/level-loader';
import { readRoom } from '../src/content/room-migrations';
import { gamePackageOf } from '../src/content/game-export';
import { GAME_PACKAGE_VERSION, readGamePackage, readPackagedLevel } from '../src/content/game-package';
import { ROOM_SCHEMA_VERSION } from '../src/content/room';
import { trajectory } from '../src/core/benchmark-scenarios';
import { Journey } from '../src/runtime/journey';
import { simulateTick } from '../src/runtime/replay';
import { World } from '../src/runtime/world';

/**
 * Game packages written by the Studio's export and kept equal to it here (lot G3, ADR 0103): the
 * published game (`public/game/`, the level 01, played at the site's root), the level 02 (`public/niveau-2/game/`, at
 * niveau-2/), the former one (`tests/fixtures/jeu-n1/`,
 * the empty room N1: a light game for the e2e tests that look at the player, not at a level) and the former campaign
 * « Complexe R-01 » (`tests/fixtures/campagne-r01/`, the engine's multi-room test package, served
 * in place of the published one by the e2e tests that cross rooms). After a change of a level or of
 * the export, `npm run game:package` writes them again (AGI_R_WRITE_GAME_PACKAGE=1).
 */
const PACKAGES = [
  { name: 'jeu publié (niveau 01)', dir: 'public/game', rooms: publishedRooms(), manifest: publishedManifest as unknown, interactions: 0 },
  { name: 'niveau 02', dir: 'public/niveau-2/game', rooms: niveau2Rooms(), manifest: niveau2Manifest as unknown, interactions: 0 },
  { name: 'niveau 03', dir: 'public/niveau-3/game', rooms: niveau3Rooms(), manifest: niveau3Manifest as unknown, interactions: 0 },
  { name: 'ancien jeu publié (N1)', dir: 'tests/fixtures/jeu-n1', rooms: [n1Room()], manifest: { id: 'agi-r-n1', title: 'AGI-R', entry: 'niveau-n1', migratesFrom: [], routes: [] }, interactions: 0 },
  { name: 'campagne Complexe R-01', dir: 'tests/fixtures/campagne-r01', rooms: campaignRooms, manifest: campaignManifest, interactions: 20 },
];
const DIR = 'tests/fixtures/campagne-r01';
/** The imported textures and models of a level given back as a file that carries some (docs/200, `npm run level:import`). */
const carriedBy = (id: string) => {
  const key = labCatalog.find(scene => scene.roomId === id)?.key;
  const file = `src/content/levels/${key}.agir`;
  return existsSync(file) ? openLevel(new Uint8Array(readFileSync(file)), readRoom) : undefined;
};

/** Numbers within 1e-9 (the float noise the export rounds away), everything else equal. */
function expectClose(actual: unknown, expected: unknown, path = '') {
  if (typeof expected === 'number') return expect(Math.abs((actual as number) - expected), path).toBeLessThanOrEqual(1e-9 * Math.max(1, Math.abs(expected)));
  if (Array.isArray(expected)) {
    expect((actual as unknown[]).length, path).toBe(expected.length);
    return expected.forEach((item, index) => expectClose((actual as unknown[])[index], item, `${path}[${index}]`));
  }
  if (expected && typeof expected === 'object') {
    const keys = (value: object) => Object.keys(value).filter(key => (value as Record<string, unknown>)[key] !== undefined).sort();
    expect(keys(actual as object), path).toEqual(keys(expected));
    return keys(expected).forEach(key => expectClose((actual as Record<string, unknown>)[key], (expected as Record<string, unknown>)[key], `${path}.${key}`));
  }
  expect(actual, path).toBe(expected);
}
for (const { name, dir, rooms: sources, manifest: sourceManifest, interactions } of PACKAGES) {
  const packaged = gamePackageOf(sources, sourceManifest, carriedBy, id => bundledModel(id) !== undefined);
  const text = `${JSON.stringify(packaged.manifest, null, 2)}\n`;
  describe(`paquet de jeu : ${name}`, () => {
    it(`${dir} est celui que le Studio exporte aujourd’hui (sinon : npm run game:package)`, () => {
      if (process.env.AGI_R_WRITE_GAME_PACKAGE === '1') {
        mkdirSync(`${dir}/levels`, { recursive: true });
        for (const file of readdirSync(`${dir}/levels`)) if (!packaged.files.has(`levels/${file}`)) rmSync(`${dir}/levels/${file}`);
        writeFileSync(`${dir}/campaign.json`, text);
        for (const [file, bytes] of packaged.files) writeFileSync(`${dir}/${file}`, bytes);
      }
      expect(readFileSync(`${dir}/campaign.json`, 'utf8')).toBe(text);
      expect(readdirSync(`${dir}/levels`).sort()).toEqual([...packaged.files.keys()].map(file => file.slice('levels/'.length)).sort());
      for (const [file, bytes] of packaged.files) expect(new Uint8Array(readFileSync(`${dir}/${file}`)), file).toEqual(bytes);
    });

    it('le jeu le relit sans migration et joue le même monde que les salles écrites dans le Studio', () => {
      const manifest = readGamePackage(JSON.parse(readFileSync(`${dir}/campaign.json`, 'utf8')));
      const rooms = manifest.levels.map(entry => readPackagedLevel(entry, new Uint8Array(readFileSync(`${dir}/${entry.file}`))).room);
      // The campaign's own checks (exits, spawn points, travelling objects, goal) hold on the package.
      const journey = new Journey(rooms, manifest.campaign);
      expect(journey.roomIds).toEqual(new Journey(sources, sourceManifest).roomIds);
      let pressed = 0;
      for (const [index, source] of sources.entries()) {
        const original = new World(source);
        const id = original.room.id;
        const game = new World(rooms.find(room => room.id === id));
        const pilot = trajectory(4000 + index);
        for (let tick = 0; tick < 150; tick++) {
          const target = tick % 10 === 9 ? original.nearestInteractable() : undefined;
          expect(game.nearestInteractable()?.label, `${id}, tick ${tick}`).toBe(original.nearestInteractable()?.label);
          if (target) pressed++;
          const input = { drive: pilot.at(tick), actions: target ? [{ type: 'interact' as const, entity: target.id }] : [] };
          simulateTick(original, input);
          simulateTick(game, input);
        }
        expectClose(game.snapshot(), original.snapshot(), id);
      }
      expect(pressed).toBeGreaterThanOrEqual(interactions);
    }, 60_000);

    it('chaque niveau du paquet est déjà compilé : un second export n’y change rien', () => {
      expect(existsSync(`${dir}/campaign.json`)).toBe(true);
      const again = gamePackageOf([...packaged.files.values()].map(bytes => openLevel(bytes, readRoom).room), sourceManifest, carriedBy, id => bundledModel(id) !== undefined);
      expect([...again.files.values()]).toEqual([...packaged.files.values()]);
    });
  });
}

describe('le jeu publié (greg, 2026-12-25)', () => {
  it('est le niveau 01 : R-01 stagiaire, replié dans sa capsule de départ', () => {
    const manifest = readGamePackage(JSON.parse(readFileSync('public/game/campaign.json', 'utf8')));
    expect(manifest.campaign).toMatchObject({ id: 'agi-r-niveau-1', entry: 'niveau-1-recrutement', routes: [] });
    expect(manifest.levels.map(level => level.id)).toEqual(['niveau-1-recrutement']);
    const [room] = manifest.levels.map(entry => readPackagedLevel(entry, new Uint8Array(readFileSync(`public/game/${entry.file}`))).room);
    expect(room!.settings?.robotModes?.start).toBe('compact');
    expect(room!.settings?.trainee).toBe(true);
    // One start, whatever the other capsules of the store.
    expect(room!.entities.filter(entity => entity.mechanism?.type === 'capsule' && entity.mechanism.start)).toHaveLength(1);
    // The export leaves nothing of it out but what no part ever starts.
    expect(levelReach(niveau1Room())).toMatchObject({ rooms: [], entities: new Set(), reactions: new Set() });
  });
});

describe('paquet de jeu : contrôles à la lecture', () => {
  const manifestText = readFileSync(`${DIR}/campaign.json`, 'utf8');
  it('refuse un autre format, une autre version, un niveau absent, une taille ou une salle qui ne correspond pas', () => {
    const manifest = JSON.parse(manifestText);
    expect(() => readGamePackage({ ...manifest, format: 'autre' })).toThrow(/pas un paquet/);
    expect(() => readGamePackage({ ...manifest, version: GAME_PACKAGE_VERSION + 1 })).toThrow(/réexportez/);
    expect(() => readGamePackage({ ...manifest, schemaVersion: ROOM_SCHEMA_VERSION - 1 })).toThrow(/réexportez/);
    expect(() => readGamePackage({ ...manifest, levels: manifest.levels.slice(1) })).toThrow(/absente du paquet/);
    const [first, second] = readGamePackage(manifest).levels;
    const bytes = new Uint8Array(readFileSync(`${DIR}/${first!.file}`));
    expect(() => readPackagedLevel({ ...first!, bytes: first!.bytes + 1 }, bytes)).toThrow(/annoncés/);
    expect(() => readPackagedLevel({ ...second!, bytes: bytes.byteLength }, bytes)).toThrow(/contient le niveau/);
  });

});
