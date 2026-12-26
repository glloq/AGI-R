import { describe, expect, test } from 'vitest';
import { offeredKitIds } from '../src/content/kit-catalog';
import { kitGroupOf, kitGroups, noteRecent, readRecent, RECENT_MOST, searchEntries } from '../src/apps/mesh-editor/library-index';

/** Bibliothèque de Meshs (docs/59 § 7): kit by the catalogue's sections, ranked search, recents. */
describe('bibliothèque', () => {
  test('chaque élément du kit est dans un seul groupe ; le bureau va avec le bureau', () => {
    const all = kitGroups().flatMap(group => group.items);
    expect(new Set(all).size).toBe(all.length);
    expect(all.length).toBe(offeredKitIds.length);
    expect(all).not.toContain('exit-hatch');
    expect(kitGroupOf('desk')).toBe('Décor › Bureau');
  });

  test('recherche : sans accents ni casse, tous les mots, le nom qui commence par le mot d’abord', () => {
    const entries = [
      { key: 'a', label: 'Lampe de bureau', where: 'Décor › Bureau' },
      { key: 'b', label: 'Bureau à caisson', where: 'Décor › Bureau' },
      { key: 'c', label: 'Étagère', where: 'Décor' },
      { key: 'd', label: 'Chaise de bureau', where: 'Décor › Bureau' },
    ];
    expect(searchEntries(entries, 'bureau').map(entry => entry.key)).toEqual(['b', 'a', 'd']);
    expect(searchEntries(entries, 'ETAGERE').map(entry => entry.key)).toEqual(['c']);
    expect(searchEntries(entries, 'lampe bureau').map(entry => entry.key)).toEqual(['a']);
    expect(searchEntries(entries, '  ')).toEqual([]);
  });

  test('récents : le dernier en tête, sans doublon, au plus dix ; une valeur abîmée est ignorée', () => {
    let list: string[] = [];
    for (let i = 0; i < 14; i++) list = noteRecent(list, `kit:k${i}`);
    list = noteRecent(list, 'kit:k5');
    expect(list[0]).toBe('kit:k5');
    expect(list).toHaveLength(RECENT_MOST);
    expect(new Set(list).size).toBe(list.length);
    expect(readRecent({ getItem: () => '{"not":"a list"}' })).toEqual([]);
    expect(readRecent({ getItem: () => '["kit:desk", 4, "<script>"]' })).toEqual(['kit:desk']);
  });
});

describe('familles du kit (docs/128)', () => {
  test('une puce par famille, dans l’ordre du catalogue, qui compte tout le kit', async () => {
    const { kitFamilies, kitGroups } = await import('../src/apps/mesh-editor/library-index');
    const families = kitFamilies();
    expect(families.map(family => family.id)).toEqual([...new Set(kitGroups().map(group => group.id.split('/')[0]))]);
    expect(families.find(family => family.id === 'decor')?.label).toBe('Décor');
    expect(families.reduce((sum, family) => sum + family.count, 0)).toBe(kitGroups().reduce((sum, group) => sum + group.items.length, 0));
  });
});
