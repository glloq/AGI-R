import { describe, expect, test } from 'vitest';
import { GESTURE_PREFS_KEY, KeptPrefs, MESH_PREFS_KEY } from '../src/apps/kept-prefs';

/** Réglages des ateliers gardés d'une visite à l'autre (Meshs, docs/53 § 7.8 ; Animer, docs/36 § 12.7). */
function storage(initial?: string) {
  const data = new Map<string, string>();
  if (initial !== undefined) data.set(MESH_PREFS_KEY, initial);
  let refuse = false;
  return {
    data,
    refuse: () => { refuse = true; },
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => { if (refuse) throw new Error('quota'); data.set(key, value); },
  };
}

describe('KeptPrefs', () => {
  test('gardés, relus par une visite suivante, bornés au champ', () => {
    const store = storage();
    const first = new KeptPrefs(MESH_PREFS_KEY, store);
    expect(first.number('bevel-width', 0.02)).toBe(0.02);
    first.set('bevel-width', 0.035);
    first.set('loop-cut-count', 40);
    first.set('palette-only', true);
    const next = new KeptPrefs(MESH_PREFS_KEY, store);
    expect(next.number('bevel-width', 0.02)).toBe(0.035);
    // Kept as typed, read within the field's bounds.
    expect(next.number('loop-cut-count', 1, 1, 16)).toBe(16);
    expect(next.flag('palette-only', false)).toBe(true);
    expect(next.flag('absent', false)).toBe(false);
  });

  test('un enregistrement abîmé, étranger ou d’une autre version est ignoré, valeur par valeur', () => {
    for (const raw of ['{', 'null', '[]', '{"v":2,"values":{"a":1}}', '{"v":1}', '"texte"']) {
      expect(new KeptPrefs(MESH_PREFS_KEY, storage(raw)).number('a', 7)).toBe(7);
    }
    const mixed = new KeptPrefs(MESH_PREFS_KEY, storage(JSON.stringify({ v: 1, values: { a: 'x', b: null, c: 3, d: true, [`${'k'.repeat(41)}`]: 1 } })));
    expect(mixed.number('a', 7)).toBe(7);
    expect(mixed.number('b', 7)).toBe(7);
    expect(mixed.number('c', 7)).toBe(3);
    // A boolean is not a number, a number is not a flag.
    expect(mixed.number('d', 7)).toBe(7);
    expect(mixed.flag('c', false)).toBe(false);
  });

  test('valeur non finie refusée ; stockage refusé : gardé pour la visite ; sans stockage : rien ne casse', () => {
    const store = storage();
    const prefs = new KeptPrefs(MESH_PREFS_KEY, store);
    prefs.set('x', Number.NaN);
    prefs.set('y', Number.POSITIVE_INFINITY);
    expect(store.data.size).toBe(0);
    store.refuse();
    prefs.set('x', 2);
    expect(prefs.number('x', 0)).toBe(2);
    const none = new KeptPrefs(MESH_PREFS_KEY, undefined);
    none.set('x', 1);
    expect(none.number('x', 0)).toBe(1);
  });

  test('au plus 64 réglages', () => {
    const store = storage();
    const prefs = new KeptPrefs(MESH_PREFS_KEY, store);
    for (let i = 0; i < 80; i++) prefs.set(`k${i}`, i);
    expect(Object.keys(JSON.parse(store.data.get(MESH_PREFS_KEY)!).values)).toHaveLength(64);
    expect(prefs.number('k70', -1)).toBe(-1);
  });

  test('une clé par atelier : les réglages de Meshs et ceux d’Animer ne se mêlent pas', () => {
    const store = storage();
    new KeptPrefs(MESH_PREFS_KEY, store).set('speed', 0.5);
    const gestures = new KeptPrefs(GESTURE_PREFS_KEY, store);
    expect(gestures.number('speed', 1)).toBe(1);
    gestures.set('loop', true);
    expect(new KeptPrefs(MESH_PREFS_KEY, store).flag('loop', false)).toBe(false);
    expect(new KeptPrefs(GESTURE_PREFS_KEY, store).flag('loop', false)).toBe(true);
  });
});
