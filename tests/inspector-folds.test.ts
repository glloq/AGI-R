import { describe, expect, it } from 'vitest';
import { foldedAtFirst } from '../src/content/inspector-profile';
import type { Entity } from '../src/content/room';

const entity = (extra: object) => ({ id: 'a', label: 'A', position: [0, 0, 0], size: [1, 1, 1], ...extra }) as unknown as Entity;

describe('volets repliés au départ (docs/139)', () => {
  it('le matériau d’un mur, d’un sol ou d’un plafond du plan, seulement quand un plan porte son revêtement', () => {
    for (const structure of ['wall', 'floor', 'ceiling', 'lintel']) {
      expect(foldedAtFirst(entity({ structure }), true)).toEqual(['appearance']);
      expect(foldedAtFirst(entity({ structure }), false)).toEqual([]);
    }
    expect(foldedAtFirst(entity({ structure: 'pillar' }), true)).toEqual([]);
  });
  it('l’aspect de ce que le plan reconstruit seul (cabine d’ascenseur) et d’un volume invisible', () => {
    expect(foldedAtFirst(entity({ id: 'plan-lift-ascenseur-1-cabine-2', structure: 'pillar' }), true)).toEqual(['appearance']);
    expect(foldedAtFirst(entity({ id: 'plan-duct-c-approach-1', structure: 'pillar', mechanism: { type: 'zone' } }), true)).toEqual(['appearance']);
  });
  it('les liens d’un affichage, pas ceux d’un mécanisme, rien sans sélection', () => {
    expect(foldedAtFirst(entity({ mechanism: { type: 'decal', content: 'text' } }), true)).toEqual(['links']);
    expect(foldedAtFirst(entity({ mechanism: { type: 'switch' } }), true)).toEqual([]);
    expect(foldedAtFirst(undefined, true)).toEqual([]);
  });
  it('les liens d’une porte palière, que son ascenseur ouvre ; pas ceux d’une autre porte', () => {
    const door = (id: string) => entity({ id, structure: 'door', mechanism: { type: 'door', travel: [0, 2, 0] } });
    const lift = entity({ id: 'plan-lift-a', mechanism: { type: 'elevator', landings: [['plan-door-1'], ['plan-door-2']] } });
    expect(foldedAtFirst(door('plan-door-2'), true, [lift])).toEqual(['links']);
    expect(foldedAtFirst(door('plan-door-3'), true, [lift])).toEqual([]);
  });
});
