import { describe, expect, test } from 'vitest';
import { GESTURE_LIMITS, gestureSchema, type RobotGesture } from '../src/content/animation/gesture';
import { gestureTemplates } from '../src/content/animation/gesture-edit';
import { GESTURE_LIBRARY_LIMIT, gestureFromLibrary, keepGesture, readGestureRecords, type GestureRecord } from '../src/content/animation/gesture-library';

/** « Mes gestes » (docs/36 § 12.10): R-01's gestures kept in the browser, put in any room. */
const wave: RobotGesture = { id: 'salut', label: 'Salut', keys: gestureTemplates[0]!.keys.map(key => ({ ...key })) };
const record = (gesture: RobotGesture, savedAt = '2026-12-07T10:00:00.000Z'): GestureRecord => ({ version: 1, gesture, savedAt });

describe('Mes gestes', () => {
  test('relus : les valides, les plus récents d’abord ; un enregistrement abîmé est écarté et compté', () => {
    const older = record({ ...wave, id: 'ancien', label: 'Ancien' }, '2026-12-01T00:00:00.000Z');
    const read = readGestureRecords([older, record(wave), { version: 2, gesture: wave, savedAt: 'x' }, { version: 1, gesture: { ...wave, keys: [] }, savedAt: 'x' }, null, 'texte', { version: 1, gesture: wave, savedAt: 'x', extra: 1 }]);
    expect(read.records.map(item => item.gesture.id)).toEqual(['salut', 'ancien']);
    expect(read.broken).toBe(5);
  });

  test('garder : une copie validée, sous son id ; gardé de nouveau, il remplace ; refus quand la bibliothèque est pleine', () => {
    const first = keepGesture([], wave, '2026-12-07T10:00:00.000Z');
    if (typeof first === 'string') throw new Error(first);
    expect(first.replaced).toBe(false);
    expect(gestureSchema.parse(first.record.gesture)).toEqual(wave);
    // A copy: the room's gesture changed later does not change the kept one.
    expect(first.record.gesture.keys).not.toBe(wave.keys);
    const again = keepGesture([first.record], { ...wave, label: 'Salut 2' }, '2026-12-07T11:00:00.000Z');
    expect(again).toMatchObject({ replaced: true, record: { gesture: { label: 'Salut 2' } } });
    const full = Array.from({ length: GESTURE_LIBRARY_LIMIT }, (_, k) => record({ ...wave, id: `g-${k}` }));
    expect(keepGesture(full, wave, 'x')).toContain(`${GESTURE_LIBRARY_LIMIT} au plus`);
    // Replacing one already kept is allowed even when full.
    expect(typeof keepGesture(full, { ...wave, id: 'g-3' }, 'x')).toBe('object');
    expect(keepGesture([], { ...wave, keys: [] } as RobotGesture, 'x')).toContain('pas valide');
  });

  test('mettre dans la salle : à la suite, renommé si son id est pris, clés copiées ; refus à 16 gestes', () => {
    const added = gestureFromLibrary(undefined, wave);
    if (typeof added === 'string') throw new Error(added);
    expect(added).toMatchObject({ id: 'salut', gestures: [{ id: 'salut', label: 'Salut' }] });
    expect(added.gestures[0]!.keys).not.toBe(wave.keys);
    const twice = gestureFromLibrary(added.gestures, wave);
    if (typeof twice === 'string') throw new Error(twice);
    expect(twice.id).toBe('salut-2');
    expect(twice.gestures.map(item => item.label)).toEqual(['Salut', 'Salut (2)']);
    const thrice = gestureFromLibrary(twice.gestures, wave);
    expect(typeof thrice !== 'string' && thrice.gestures.at(-1)).toMatchObject({ id: 'salut-3', label: 'Salut (3)' });
    for (const gesture of (thrice as { gestures: RobotGesture[] }).gestures) expect(gestureSchema.safeParse(gesture).success).toBe(true);
    const full = Array.from({ length: GESTURE_LIMITS.gestures }, (_, k) => ({ ...wave, id: `g-${k}` }));
    expect(gestureFromLibrary(full, wave)).toContain(`${GESTURE_LIMITS.gestures} gestes`);
  });
});

test('l’identifiant d’un geste garde les ligatures (« œ » → « oe »)', async () => {
  const { gestureIdOf } = await import('../src/content/animation/gesture-edit');
  expect(gestureIdOf('Clin d’œil', new Set())).toBe('clin-d-oeil');
  expect(gestureIdOf('Cœur ÆTHER straße', new Set())).toBe('coeur-aether-strasse');
});
