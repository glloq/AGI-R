import { describe, expect, it } from 'vitest';
import { followSentence, isGivenName, sentenceName } from '../src/content/reaction-names';
import type { ReactionRoom } from '../src/content/reaction-words';
import type { Reaction } from '../src/content/reactions';

const lamp = (id: string, label: string) => ({ id, label, position: [0, 0, 0], size: [1, 1, 1], color: '#ffffff', solid: true, mechanism: { type: 'door' } });
const room = { links: [], entities: [lamp('porte', 'Porte'), lamp('grille', 'Grille'), { ...lamp('bouton', 'Bouton'), mechanism: { type: 'button' } }] } as unknown as ReactionRoom;
const reaction = (label: string, to = 'porte'): Reaction => ({ id: 'r', label, when: [{ on: 'activated', entity: 'bouton' }], do: [{ do: 'set', entity: to, input: 'in', value: true }], rerun: 'ignore' });

describe('the name a reaction takes from its sentence', () => {
  it('says what it does, then when, without quotes', () => {
    expect(sentenceName(room, reaction(''))).toMatch(/^Ouvrir Porte quand on .+ Bouton$/);
    expect(sentenceName(room, { ...reaction(''), do: [{ do: 'wait', seconds: 1 }] })).toMatch(/^Quand on .+ Bouton$/);
    expect(sentenceName(room, { ...reaction(''), when: [] })).toBe('Ouvrir Porte');
    expect(sentenceName(room, { ...reaction(''), do: [{ do: 'say', text: 'a'.repeat(120), seconds: 2 }] } as Reaction)).toHaveLength(80);
  });
  it('follows the sentence while nobody wrote a name', () => {
    const given = reaction(sentenceName(room, reaction('')));
    expect(followSentence(room, given, { ...given, do: reaction('', 'grille').do }).label).toMatch(/^Ouvrir Grille quand/);
    for (const old of ['Nouvelle réaction', 'Commander Porte', 'Quand Bouton']) {
      expect(isGivenName(room, reaction(old))).toBe(true);
      expect(followSentence(room, reaction(old), reaction(old, 'grille')).label).toMatch(/^Ouvrir Grille quand/);
    }
  });
  it('keeps the name the author wrote', () => {
    expect(followSentence(room, reaction('Sortie'), reaction('Sortie', 'grille')).label).toBe('Sortie');
    expect(followSentence(room, reaction('Commander Porte'), reaction('Ma porte')).label).toBe('Ma porte');
  });
});
