// La fiche d'identité du niveau : auteurs, version, date, ce qui a changé (docs/235).
import { describe, expect, it } from 'vitest';
import { gameLevel, gamePackageOf } from '../src/content/game-export';
import { exportedIdentity, KEPT_VERSIONS, levelPrint, nextVersion, versionText, withAuthors, withIdentity } from '../src/content/level-identity';
import { levelChanges, levelText, mergeLevel } from '../src/content/level-merge';
import { openLevel } from '../src/content/level-loader';
import { niveau1Room } from '../src/content/maps/niveau-1';
import type { Room } from '../src/content/room';
import { readRoom, roomSchema } from '../src/content/room-migrations';

const base = roomSchema.parse(niveau1Room());
const day = (n: number) => new Date(Date.UTC(2026, 11, n, 12));
const exported = (room: Room, n: number, words = {}) => withIdentity(room, exportedIdentity(room, words, day(n)));
const reread = (room: Room) => openLevel(new TextEncoder().encode(JSON.stringify(room)), readRoom).room;

describe('fiche d’identité du niveau', () => {
  it('ne contient aucun nom tant que l’auteur n’en a pas tapé', () => {
    const { identity } = exported(base, 1, { by: '  ', changes: '' });
    expect(identity).toEqual({ versions: [{ version: 1, date: '2026-12-01T12:00:00.000Z' }], print: levelPrint(base) });
  });

  it('un niveau changé prend le numéro suivant, un niveau relu sans changement garde le sien', () => {
    const one = reread(exported(base, 1, { by: 'Ada', changes: 'début' }));
    expect(nextVersion(one)).toEqual({ version: 1, fresh: false });
    const again = exported(one, 2, { changes: 'début du niveau' });
    expect(again.identity!.versions).toEqual([{ version: 1, date: day(1).toISOString(), by: 'Ada', changes: 'début du niveau' }]);
    const two = exported({ ...again, title: 'Autre' }, 3, { by: 'Bob' });
    expect(two.identity!.versions.map(item => [item.version, item.by])).toEqual([[2, 'Bob'], [1, 'Ada']]);
    expect(two.identity!.authors).toEqual(['Ada', 'Bob']);
    expect(versionText(two.identity!.versions[1]!)).toMatch(/^version 1 du 01\/12\/2026 à \d\d:\d\d, par Ada : début du niveau$/);
  });

  it('l’ordre des champs, l’origine et la fiche ne changent pas l’empreinte', () => {
    const turned = Object.fromEntries(Object.entries(base).reverse()) as Room;
    expect(levelPrint({ ...withAuthors(turned, ['Ada']), origin: { scene: 'niveau-1', commit: 'abcdef0' } })).toBe(levelPrint(base));
  });

  it('garde les dernières versions seulement, et le fichier reste lisible', () => {
    let room = base;
    for (let n = 1; n <= KEPT_VERSIONS + 5; n++) room = exported({ ...room, title: `Titre ${n}` }, 1, { by: 'x'.repeat(60), changes: 'y'.repeat(400) });
    expect(room.identity!.versions).toHaveLength(KEPT_VERSIONS);
    expect(room.identity!.versions[0]!.version).toBe(KEPT_VERSIONS + 5);
    expect(reread(room).identity).toEqual(room.identity);
  });

  it('les auteurs se corrigent à la main ; une fiche vide disparaît', () => {
    expect(withAuthors(base, [' Ada ', 'Ada', '', 'Bob']).identity).toEqual({ authors: ['Ada', 'Bob'], versions: [] });
    expect(withAuthors(withAuthors(base, ['Ada']), ['']).identity).toBeUndefined();
  });

  it('ne part jamais dans le jeu', () => {
    const room = exported(base, 1, { by: 'Nom-Secret', changes: 'Phrase-Secrète' });
    expect(gameLevel(room).room.identity).toBeUndefined();
    const { files } = gamePackageOf([room], { id: 'essai', title: 'Essai', entry: room.id, migratesFrom: [], routes: [] });
    for (const bytes of files.values()) expect(new TextDecoder().decode(bytes)).not.toMatch(/Nom-Secret|Phrase-Secrète/);
  });

  it('remplacer un niveau du dépôt : la fiche du fichier suit, sans conflit', () => {
    const repo = exported(base, 1, { by: 'Ada' });
    const file = exported({ ...repo, title: 'Autre' }, 2, { by: 'Bob' });
    const { room, conflicts } = mergeLevel(base, repo, file);
    expect(conflicts).toEqual([]);
    expect(room.identity).toEqual(file.identity);
    expect(mergeLevel(base, repo, base).room.identity).toEqual(repo.identity);
    expect(levelChanges(base, repo)).toEqual([]);
    expect(reread(JSON.parse(levelText(file)) as Room).identity).toEqual(file.identity);
  });
});
