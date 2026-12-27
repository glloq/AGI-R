import { describe, expect, it } from 'vitest';
import { keywordAnswer, keywordHeard } from '../src/apps/terminal-editor/keyword-map';
import { ZIA_WORD_FAMILIES } from '../src/content/talk/families';

describe('ZIA-NOEUDS-6 : mots-clés en nœuds', () => {
  it('dit en peu de mots ce que le joueur écrit et ce que ZIA répond', () => {
    expect(keywordHeard({ id: 'a', words: ['bonjour', 'salut'], text: 'Bonjour.' }, ZIA_WORD_FAMILIES)).toBe('bonjour, salut');
    expect(keywordHeard({ id: 'b', words: ['1234'], match: 'code', text: 'Ok.' }, ZIA_WORD_FAMILIES)).toBe('code : « 1234 »');
    expect(keywordHeard({ id: 'c', words: [], families: ['insulte'], text: 'Pardon ?' }, ZIA_WORD_FAMILIES)).toMatch(/^#/);
    expect(keywordHeard({ id: 'd', words: [], match: 'anything', text: '?' }, ZIA_WORD_FAMILIES)).toBe('n’importe quoi');
    expect(keywordAnswer({ id: 'e', words: ['x'], replies: ['Un.', 'Deux.'] })).toBe('Un.');
    expect(keywordAnswer({ id: 'f', words: ['x'], say: 'oui' })).toBe('réplique « oui »');
  });
});
