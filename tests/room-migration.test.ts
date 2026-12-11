import { expect, test } from 'vitest';
import { ROOM_SCHEMA_VERSION, roomDocumentSchema } from '../src/content/room';
import { migrateRoom, roomSchema } from '../src/content/room-migrations';
import { createClosedRoom } from '../src/content/room-builder';
import reference from '../src/content/reference.json';
import { retiredKitAssets } from '../src/content/asset-kit';
import { kitAssets } from '../src/content/kit-catalog';

test('migre une salle v1 vers v2 sans perte et coupe l’ombre des plafonds', () => {
  const migrated = roomSchema.parse(reference);
  expect(migrated.schemaVersion).toBe(ROOM_SCHEMA_VERSION);
  expect(migrated.entities.map(entity => entity.id)).toEqual(reference.entities.map(entity => entity.id));
  expect(migrated.links).toEqual(reference.links.map(link => ({ input: 'in', ...link })));
  const v1 = { ...createClosedRoom('migrated', 'Migration', { width: 4, depth: 4, height: 2.4 }), schemaVersion: 1 };
  const legacy = { ...v1, entities: v1.entities.map(entity => {
    const copy: Record<string, unknown> = { ...entity };
    delete copy.castShadow;
    return copy;
  }) };
  const result = roomSchema.parse(legacy);
  expect(result.entities.find(entity => entity.id === 'ceiling')?.castShadow).toBe(false);
  expect(result.entities.find(entity => entity.id === 'floor')?.castShadow).toBeUndefined();
  expect(roomDocumentSchema.safeParse(legacy).success).toBe(false);
  expect(migrateRoom('texte')).toBe('texte');
});

test('valide les modèles du kit selon le mécanisme', () => {
  const room = createClosedRoom('kit', 'Kit', { width: 4, depth: 4, height: 2.4 });
  const prop = { id: 'barrel', label: 'Fût', position: [0, 0.4, 0], size: [0.5, 0.8, 0.5], color: '#aa5533', solid: true };
  expect(roomSchema.safeParse({ ...room, entities: [...room.entities, { ...prop, model: 'barrel' }] }).success).toBe(true);
  expect(roomSchema.safeParse({ ...room, entities: [...room.entities, { ...prop, model: 'signal-lamp' }] }).success).toBe(false);
  expect(roomSchema.safeParse({ ...room, entities: [...room.entities, { ...prop, model: 'inconnu' }] }).success).toBe(false);
  expect(roomSchema.safeParse({ ...room, entities: [...room.entities,
    { ...prop, solid: false, model: 'signal-lamp', mechanism: { type: 'lamp' } }] }).success).toBe(true);
});

test('décrit les erreurs de validation en français avec leur chemin', async () => {
  const { describeError } = await import('../src/content/validation-messages');
  const result = roomSchema.safeParse({ schemaVersion: 2, id: 'x', title: '', spawn: [0, 0, 0], entities: [], links: [], extra: 1 });
  expect(result.success).toBe(false);
  const text = describeError(result.error);
  expect(text).toContain('title : valeur trop petite');
  expect(text).toContain('clé inconnue extra');
  expect(text).toContain('Studio plus récent');
  expect(describeError(new Error('simple'))).toBe('simple');
});

test('v5 → v6 : ajoute seulement la fiche de lecture facultative', () => {
  const v5 = { ...createClosedRoom('reading', 'Lecture', { width: 4, depth: 4, height: 2.4 }), schemaVersion: 5 };
  const migrated = roomSchema.parse(v5);
  expect(migrated.schemaVersion).toBe(ROOM_SCHEMA_VERSION);
  expect(migrated.entities.map(entity => entity.id)).toEqual(v5.entities.map(entity => entity.id));
  const withReading = { ...migrated, entities: [...migrated.entities, {
    id: 'plaque', label: 'Plaque', position: [0, 1, 0], size: [0.2, 0.2, 0.02], color: '#cccccc', solid: false,
    inspect: { title: 'Plaque', text: 'Tourner deux crans.' },
  }] };
  expect(roomDocumentSchema.safeParse(withReading).success).toBe(true);
  // Text or picture required; unknown pictures refused.
  expect(roomDocumentSchema.safeParse({ ...withReading, entities: [...migrated.entities, { ...withReading.entities.at(-1), inspect: { title: 'Vide' } }] }).success).toBe(false);
  expect(roomDocumentSchema.safeParse({ ...withReading, entities: [...migrated.entities, { ...withReading.entities.at(-1), inspect: { artwork: 'nope' } }] }).success).toBe(false);
});

test('v19 → v20 : ajoute seulement les réglages moteur facultatifs du niveau', () => {
  const v19 = { ...createClosedRoom('moteur', 'Moteur', { width: 4, depth: 4, height: 2.4 }), schemaVersion: 19 };
  expect(migrateRoom(v19)).toEqual({ ...v19, schemaVersion: ROOM_SCHEMA_VERSION });
  const migrated = roomSchema.parse(v19);
  expect(migrated.settings?.engine).toBeUndefined();
  const tuned = roomSchema.parse({ ...v19, schemaVersion: 20, settings: { engine: { softShadows: 'required', lampShadow: 'off', adaptiveResolution: 'off' } } });
  expect(tuned.settings?.engine).toEqual({ softShadows: 'required', lampShadow: 'off', adaptiveResolution: 'off' });
  expect(roomSchema.safeParse({ ...v19, schemaVersion: 20, settings: { engine: { softShadows: 'toujours' } } }).success).toBe(false);
});

test('v20 → v21 : ajoute seulement les objectifs facultatifs du niveau', () => {
  const base = createClosedRoom('objectifs', 'Objectifs', { width: 4, depth: 4, height: 2.4 });
  const v20 = { ...base, schemaVersion: 20 };
  expect(migrateRoom(v20)).toEqual({ ...v20, schemaVersion: ROOM_SCHEMA_VERSION });
  expect(roomSchema.parse(v20).objectives).toBeUndefined();
  const entities = [...base.entities,
    { id: 'button', label: 'Bouton', position: [0, 0.5, 0], size: [0.2, 0.2, 0.2], color: '#ffaa00', solid: false, mechanism: { type: 'switch', initial: false } },
    { id: 'knob', label: 'Clavier', position: [1, 0.5, 0], size: [0.2, 0.2, 0.2], color: '#ffaa00', solid: false, mechanism: { type: 'keypad', digits: 2 } },
    { id: 'crate', label: 'Caisse', position: [-1, 0.25, 0], size: [0.5, 0.5, 0.5], color: '#886644', solid: true }];
  const withSteps = (steps: unknown[], order?: string) => roomSchema.safeParse({ ...base, schemaVersion: ROOM_SCHEMA_VERSION, entities, objectives: { ...(order ? { order } : {}), steps } });
  const parsed = withSteps([{ id: 'press', label: 'Presser le bouton', signal: 'button', expected: true }, { id: 'turn', signal: 'knob', expected: 2, tolerance: 0.5 }]);
  expect(parsed.success && parsed.data.objectives).toEqual({ order: 'sequence', steps: [{ id: 'press', label: 'Presser le bouton', signal: 'button', expected: true }, { id: 'turn', signal: 'knob', expected: 2, tolerance: 0.5 }] });
  expect(withSteps([{ id: 'press', signal: 'button', expected: true }], 'any').success).toBe(true);
  // An objective names an existing output and a value of its type; it computes nothing.
  expect(withSteps([{ id: 'press', signal: 'missing', expected: true }]).success).toBe(false);
  expect(withSteps([{ id: 'press', signal: 'crate', expected: true }]).success).toBe(false);
  expect(withSteps([{ id: 'press', signal: 'button', expected: 1 }]).success).toBe(false);
  expect(withSteps([{ id: 'turn', signal: 'knob', expected: true }]).success).toBe(false);
  expect(withSteps([{ id: 'press', signal: 'button', expected: true, tolerance: 0.1 }]).success).toBe(false);
  expect(withSteps([{ id: 'press', signal: 'button', expected: true }, { id: 'press', signal: 'button', expected: false }]).success).toBe(false);
  expect(withSteps([{ id: 'press', signal: 'button', expected: true }], 'first').success).toBe(false);
  expect(withSteps([{ id: 'press', signal: 'button', expected: true, when: 'button && knob' }]).success).toBe(false);
  expect(withSteps([]).success).toBe(false);
});

test('chaque version connue arrive à la version courante par les mêmes étapes', () => {
  const base = createClosedRoom('chaine', 'Chaîne', { width: 4, depth: 4, height: 2.4 });
  for (let version = 5; version < ROOM_SCHEMA_VERSION; version++) {
    // v15 and older documents carry no angle signal here: every step only renumbers them.
    expect(migrateRoom({ ...base, schemaVersion: version })).toEqual({ ...base, schemaVersion: ROOM_SCHEMA_VERSION });
  }
  // Unknown versions are left to the schema, which refuses them.
  expect(migrateRoom({ ...base, schemaVersion: ROOM_SCHEMA_VERSION + 1 })).toEqual({ ...base, schemaVersion: ROOM_SCHEMA_VERSION + 1 });
  expect(migrateRoom({ ...base, schemaVersion: 4.5 })).toEqual({ ...base, schemaVersion: 4.5 });
});

test('v23 → v24 : un modèle retiré du kit est remplacé, rien d’autre ne change, quelle que soit la version de départ', () => {
  const shell = createClosedRoom('retraits', 'Retraits', { width: 4, depth: 4, height: 2.4 });
  const glyph = { id: 'glyph', label: 'Silhouette', position: [0, 1, 0], size: [0.5, 0.6, 0.06], color: '#c26b3f', solid: false,
    model: 'shadow-glyph', mechanism: { type: 'gear', axis: 'y', ratio: 1, offset: 0, positions: { start: 90, step: 90 } } };
  const crate = { id: 'crate', label: 'Caisse', position: [1, 0.2, 0], size: [0.4, 0.4, 0.4], color: '#808080', solid: true, model: 'cargo-crate' };
  const v19 = { ...shell, schemaVersion: 19, entities: [...shell.entities, glyph, crate] };
  expect(ROOM_SCHEMA_VERSION).toBeGreaterThanOrEqual(24);
  expect(Object.keys(retiredKitAssets)).toEqual(['shadow-glyph']);
  for (const [retired, stand] of Object.entries(retiredKitAssets)) {
    expect(Object.hasOwn(kitAssets, retired)).toBe(false);
    expect(Object.hasOwn(kitAssets, stand)).toBe(true);
  }
  expect(migrateRoom(v19)).toEqual({ ...v19, schemaVersion: ROOM_SCHEMA_VERSION, entities: [...shell.entities, { ...glyph, model: 'gear' }, crate] });
  // Versions 20 to 23 could still name the removed asset; the main line's version 20 could not.
  for (const version of [20, 21, 22, 23]) {
    expect(migrateRoom({ ...v19, schemaVersion: version })).toEqual({ ...v19, schemaVersion: ROOM_SCHEMA_VERSION, entities: [...shell.entities, { ...glyph, model: 'gear' }, crate] });
  }
  const rewritten = { ...v19, schemaVersion: 20, entities: [...shell.entities, { ...glyph, model: 'gear' }, crate] };
  expect(migrateRoom(rewritten)).toEqual({ ...rewritten, schemaVersion: ROOM_SCHEMA_VERSION });
  const parsed = roomSchema.parse(v19);
  expect(parsed.entities.find(entity => entity.id === 'glyph')?.model).toBe('gear');
  // The current schema itself no longer knows the removed asset.
  expect(roomDocumentSchema.safeParse({ ...v19, schemaVersion: ROOM_SCHEMA_VERSION }).success).toBe(false);
  // A document without a list of entities is left to the validation.
  expect(migrateRoom({ schemaVersion: 19, id: 'vide' })).toEqual({ schemaVersion: ROOM_SCHEMA_VERSION, id: 'vide' });
});
