import { expect, test } from 'vitest';
import { searchKey, wordFilter } from '../src/apps/automation-editor/search-words';

test('la recherche distingue les homonymes par pièce ou identifiant et ignore les accents', () => {
  const keys = ['Étage Porte porte-1', 'Accueil Porte porte-2', 'Étage Lampe lumière'].map(searchKey);
  expect(keys.filter(wordFilter(' PORTE   etage '))).toEqual([keys[0]]);
  expect(keys.filter(wordFilter('porte-2'))).toEqual([keys[1]]);
  expect(keys.filter(wordFilter('lumiere accueil'))).toEqual([]);
  expect(keys.filter(wordFilter('   '))).toEqual(keys);
});
