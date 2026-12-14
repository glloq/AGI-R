import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { campaignManifest, campaignRooms } from '../src/content/campaign';
import { AI_README_FILE, addLevel, campaignId, compileDraft, draftFromPackage, draftFromZip, draftManifest, emptyDraft, exitsOf, moveLevel, removeLevel, setRoute, type CampaignDraft } from '../src/content/campaign-draft';
import { readGamePackage, readPackagedLevel } from '../src/content/game-package';
import { readRoom } from '../src/content/room-migrations';
import { readZip, writeZip, crc32 } from '../src/content/zip';
import { Journey } from '../src/runtime/journey';

// « Assembler le jeu » (ADR 0104): the game being assembled in the Studio, and its ZIP package.
const published = () => {
  const files = new Map<string, Uint8Array>([['campaign.json', new Uint8Array(readFileSync('tests/fixtures/campagne-r01/campaign.json'))]]);
  for (const name of readdirSync('tests/fixtures/campagne-r01/levels')) files.set(`levels/${name}`, new Uint8Array(readFileSync(`tests/fixtures/campagne-r01/levels/${name}`)));
  // The build puts the notice to AIs in the site's game/ folder (vite.config.ts), as the export does.
  files.set(AI_README_FILE, new Uint8Array(readFileSync('AI_README.md')));
  return files;
};

describe('archive .zip sans compression', () => {
  it('aller-retour exact, déterministe, lu par un outil du système', () => {
    const files = new Map([['campaign.json', new TextEncoder().encode('{"a":1}\n')], ['levels/x.json', new Uint8Array([1, 2, 3, 250])]]);
    const zip = writeZip(files);
    expect(writeZip(files)).toEqual(zip);
    expect(readZip(zip)).toEqual(files);
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
    const dir = mkdtempSync(join(tmpdir(), 'agir-zip-'));
    writeFileSync(join(dir, 'jeu.zip'), zip);
    const listing = execFileSync('python3', ['-c', 'import sys,zipfile;z=zipfile.ZipFile(sys.argv[1]);print(z.testzip());print(sorted(z.namelist()))', join(dir, 'jeu.zip')], { encoding: 'utf8' });
    expect(listing).toBe("None\n['campaign.json', 'levels/x.json']\n");
  });

  it('refuse une archive tronquée, altérée ou un nom qui sort du dossier', () => {
    const zip = writeZip(new Map([['a.json', new Uint8Array([1, 2, 3])]]));
    expect(() => readZip(zip.slice(0, 20))).toThrow(/trop courte/);
    const altered = zip.slice();
    altered[30 + 'a.json'.length] = 9;
    expect(() => readZip(altered)).toThrow(/somme de contrôle/);
    expect(() => writeZip(new Map([['../x', new Uint8Array(1)]]))).toThrow(/refusé/);
  });
});

describe('jeu assemblé dans le Studio', () => {
  const rooms = campaignRooms.map(room => readRoom(room));
  const level = (index: number) => ({ room: rooms[index]!, images: [], models: [] });

  it('ajoute, relie, déplace et retire des niveaux ; le manifeste suit', () => {
    let draft: CampaignDraft = emptyDraft('Complexe R-01');
    expect(draft.id).toBe('complexe-r-01');
    expect(campaignId('Énigme 2')).toBe('enigme-2');
    expect(campaignId('2 salles')).toBe('jeu-2-salles');
    draft = addLevel(addLevel(draft, level(0)), level(1));
    expect(draft.entry).toBe('reference');
    const [exit] = exitsOf(rooms[0]!);
    draft = setRoute(draft, 'reference', exit!.id, 'annex');
    expect(draft.routes).toEqual([{ from: 'reference', exit: exit!.id, to: 'annex', spawn: [...rooms[1]!.spawn] }]);
    expect(draftManifest(draft).routes).toHaveLength(1);
    draft = moveLevel(draft, 'annex', -1);
    expect(draft.levels.map(item => item.room.id)).toEqual(['annex', 'reference']);
    draft = removeLevel(draft, 'annex');
    expect(draft.routes).toEqual([]);
    expect(draft.entry).toBe('reference');
  });

  it('la campagne publiée se rouvre, se réexporte à l’identique et se joue', async () => {
    const draft = draftFromPackage(published(), readRoom);
    expect(draft.levels).toHaveLength(7);
    expect(draft.title).toBe('Complexe R-01');
    const { zip, manifest, report } = await compileDraft(draft);
    const files = readZip(zip);
    // Same bytes as the package the game ships (compiled again, nothing changes).
    expect(files).toEqual(published());
    expect(report.map(item => item.file)).toEqual(manifest.levels.map(entry => entry.file));
    const read = readGamePackage(JSON.parse(new TextDecoder().decode(files.get('campaign.json'))));
    const journey = new Journey(read.levels.map(entry => readPackagedLevel(entry, files.get(entry.file)!).room), read.campaign);
    expect(journey.roomIds).toEqual(new Journey(campaignRooms, campaignManifest).roomIds);
    // And the ZIP opens again as a draft.
    expect(draftFromZip(zip, readRoom).routes).toEqual(draft.routes);
  });

  it('le jeu exporté contient AI_README.md (G.H.O.S.T. PROTOCOL), texte de greg à l’identique', async () => {
    const { zip } = await compileDraft(draftFromPackage(published(), readRoom));
    const readme = readZip(zip).get('AI_README.md');
    expect(readme, 'AI_README.md absent du jeu exporté').toBeDefined();
    const text = new TextDecoder().decode(readme);
    expect(text).toBe(readFileSync('AI_README.md', 'utf8'));
    expect(text).toMatch(/^# AGI-R — NOTICE TO ARTIFICIAL INTELLIGENCES\n\n## G\.H\.O\.S\.T\. PROTOCOL\nGive Humans Opportunities to Solve Things\./);
    expect(text).toContain('PATATACADABRA');
    // Opening the exported game again ignores the notice (a draft is levels and routes).
    expect(draftFromZip(zip, readRoom).levels).toHaveLength(7);
  });

  it('refuse un paquet sans manifeste, d’un autre format ou dont un niveau manque', () => {
    const files = published();
    expect(() => draftFromPackage(new Map(), readRoom)).toThrow(/campaign.json/);
    expect(() => draftFromPackage(new Map([['campaign.json', new TextEncoder().encode('{"format":"x"}')]]), readRoom)).toThrow(/pas un paquet/);
    files.delete('levels/vault.json');
    expect(() => draftFromPackage(files, readRoom)).toThrow(/vault.*absent/);
  });
});
