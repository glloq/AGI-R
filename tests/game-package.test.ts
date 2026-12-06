import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { campaignManifest, campaignRooms } from '../src/content/campaign';
import { gamePackageOf } from '../src/content/game-export';
import { GAME_PACKAGE_VERSION, readGamePackage, readPackagedLevel } from '../src/content/game-package';
import { ROOM_SCHEMA_VERSION } from '../src/content/room';
import { trajectory } from '../src/core/benchmark-scenarios';
import { Journey } from '../src/runtime/journey';
import { simulateTick } from '../src/runtime/replay';
import { World } from '../src/runtime/world';

/**
 * Game package of the campaign (lot G3, ADR 0103), shipped in `public/game/`. It is written by
 * the Studio's export and kept equal to it here: after a change of the campaign or of the export,
 * `npm run game:package` writes it again (AGI_R_WRITE_GAME_PACKAGE=1).
 */
const DIR = 'public/game';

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
const built = gamePackageOf(campaignRooms, campaignManifest);
const manifestText = `${JSON.stringify(built.manifest, null, 2)}\n`;

describe('paquet de jeu de la campagne', () => {
  it('public/game est celui que le Studio exporte aujourd’hui (sinon : npm run game:package)', () => {
    if (process.env.AGI_R_WRITE_GAME_PACKAGE === '1') {
      mkdirSync(`${DIR}/levels`, { recursive: true });
      for (const file of readdirSync(`${DIR}/levels`)) if (!built.files.has(`levels/${file}`)) throw new Error(`Fichier en trop : ${DIR}/levels/${file}`);
      writeFileSync(`${DIR}/campaign.json`, manifestText);
      for (const [name, bytes] of built.files) writeFileSync(`${DIR}/${name}`, bytes);
    }
    expect(readFileSync(`${DIR}/campaign.json`, 'utf8')).toBe(manifestText);
    expect(readdirSync(`${DIR}/levels`).sort()).toEqual([...built.files.keys()].map(name => name.slice('levels/'.length)).sort());
    for (const [name, bytes] of built.files) expect(new Uint8Array(readFileSync(`${DIR}/${name}`)), name).toEqual(bytes);
  });

  it('le jeu le relit sans migration et joue le même monde que la campagne écrite dans le Studio', () => {
    const manifest = readGamePackage(JSON.parse(readFileSync(`${DIR}/campaign.json`, 'utf8')));
    const rooms = manifest.levels.map(entry => readPackagedLevel(entry, new Uint8Array(readFileSync(`${DIR}/${entry.file}`))).room);
    // The campaign's own checks (exits, spawn points, travelling objects, goal) hold on the package.
    const packaged = new Journey(rooms, manifest.campaign);
    expect(packaged.roomIds).toEqual(new Journey(campaignRooms, campaignManifest).roomIds);
    let pressed = 0;
    for (const [index, source] of campaignRooms.entries()) {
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
    expect(pressed).toBeGreaterThan(20);
  }, 60_000);

  it('refuse un autre format, une autre version, un niveau absent, une taille ou une salle qui ne correspond pas', () => {
    const manifest = JSON.parse(manifestText);
    expect(() => readGamePackage({ ...manifest, format: 'autre' })).toThrow(/pas un paquet/);
    expect(() => readGamePackage({ ...manifest, version: GAME_PACKAGE_VERSION + 1 })).toThrow(/réexportez/);
    expect(() => readGamePackage({ ...manifest, schemaVersion: ROOM_SCHEMA_VERSION - 1 })).toThrow(/réexportez/);
    expect(() => readGamePackage({ ...manifest, levels: manifest.levels.slice(1) })).toThrow(/absente du paquet/);
    const [first, second] = readGamePackage(manifest).levels;
    const bytes = new Uint8Array(readFileSync(`${DIR}/${first!.file}`));
    expect(() => readPackagedLevel({ ...first!, bytes: first!.bytes + 1 }, bytes)).toThrow(/annoncés/);
    expect(() => readPackagedLevel({ ...second!, bytes: bytes.byteLength }, bytes)).toThrow(/contient la salle/);
  });

  it('chaque niveau du paquet est déjà compilé : un second export n’y change rien', () => {
    expect(existsSync(`${DIR}/campaign.json`)).toBe(true);
    const again = gamePackageOf([...built.files.values()].map(bytes => JSON.parse(new TextDecoder().decode(bytes))), campaignManifest);
    expect([...again.files.values()]).toEqual([...built.files.values()]);
  });
});
