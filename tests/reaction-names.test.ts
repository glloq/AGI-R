import { describe, expect, it } from 'vitest';
import { followObjectName } from '../src/content/reaction-names';
import type { Reaction } from '../src/content/reactions';

const objects = [{ id: 'fin', label: 'Fin du niveau' }, { id: 'porte', label: 'Porte' }, { id: 'levier', label: 'Levier' }, { id: 'bouton', label: 'Bouton' }];
const reaction = (label: string, from: string, to: string): Reaction => ({ id: 'r', label, when: [{ on: 'activated', entity: from }], do: [{ do: 'set', entity: to, input: 'open', value: true }], rerun: 'ignore' });

describe('the name a reaction takes from its object', () => {
  it('follows the object it commands, or the one that starts it', () => {
    expect(followObjectName(reaction('Commander Fin du niveau', 'levier', 'fin'), reaction('Commander Fin du niveau', 'levier', 'porte'), objects).label).toBe('Commander Porte');
    expect(followObjectName(reaction('Quand Levier', 'levier', 'fin'), reaction('Quand Levier', 'bouton', 'fin'), objects).label).toBe('Quand Bouton');
  });
  it('keeps the name when the other end changes, or when the author wrote it', () => {
    expect(followObjectName(reaction('Commander Fin du niveau', 'levier', 'fin'), reaction('Commander Fin du niveau', 'bouton', 'fin'), objects).label).toBe('Commander Fin du niveau');
    expect(followObjectName(reaction('Sortie', 'levier', 'fin'), reaction('Sortie', 'levier', 'porte'), objects).label).toBe('Sortie');
  });
});
