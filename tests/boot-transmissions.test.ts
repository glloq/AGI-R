import { describe, expect, it } from 'vitest';
import catalog from '../src/content/boot-transmissions.json';
import { transmissionCatalogSchema } from '../src/loading/transmission-schema';
import { bootTransmissions, shuffleBag } from '../src/loading/transmissions';

/** Deterministic pseudo-random sequence in [0, 1). */
function seeded(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

describe('transmissions de démarrage', () => {
  it('valide le catalogue approuvé : 15 humour, 10 lore, identifiants et textes uniques', () => {
    const parsed = transmissionCatalogSchema.parse(catalog);
    expect(parsed.transmissions.filter(item => item.category === 'humor')).toHaveLength(15);
    expect(parsed.transmissions.filter(item => item.category === 'lore')).toHaveLength(10);
    expect(bootTransmissions()).toHaveLength(25);
  });

  it('refuse un catalogue avec doublon, catégorie ou version inconnue', () => {
    const one = { id: 'humor-01', category: 'humor', text: 'A' };
    expect(transmissionCatalogSchema.safeParse({ schemaVersion: 1, transmissions: [one, { ...one, text: 'B' }] }).success).toBe(false);
    expect(transmissionCatalogSchema.safeParse({ schemaVersion: 1, transmissions: [one, { id: 'x', category: 'hint', text: 'B' }] }).success).toBe(false);
    expect(transmissionCatalogSchema.safeParse({ schemaVersion: 2, transmissions: [one, { ...one, id: 'b', text: 'B' }] }).success).toBe(false);
  });

  it('tire sans remise : chaque cycle contient chaque texte une fois', () => {
    const items = bootTransmissions();
    const next = shuffleBag(items, seeded(7));
    for (let cycle = 0; cycle < 4; cycle++) {
      const drawn = Array.from({ length: items.length }, next);
      expect(new Set(drawn).size).toBe(items.length);
    }
  });

  it('ne répète jamais immédiatement un texte, même entre deux cycles', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const next = shuffleBag(['a', 'b', 'c'], seeded(seed));
      let last = next();
      for (let i = 0; i < 30; i++) {
        const current = next();
        expect(current).not.toBe(last);
        last = current;
      }
    }
  });
});
