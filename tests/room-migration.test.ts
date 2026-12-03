import { expect, test } from 'vitest';
import { migrateRoom, ROOM_SCHEMA_VERSION, roomDocumentSchema, roomSchema } from '../src/content/room';
import { createClosedRoom } from '../src/content/room-builder';
import reference from '../src/content/reference.json';
import { kitAssets, retiredKitAssets } from '../src/content/asset-kit';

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

test('v19 → v20 : un modèle retiré du kit est remplacé, rien d’autre ne change', () => {
  const shell = createClosedRoom('retraits', 'Retraits', { width: 4, depth: 4, height: 2.4 });
  const glyph = { id: 'glyph', label: 'Silhouette', position: [0, 1, 0], size: [0.5, 0.6, 0.06], color: '#c26b3f', solid: false,
    model: 'shadow-glyph', mechanism: { type: 'gear', axis: 'y', ratio: 1, offset: 0, positions: { start: 90, step: 90 } } };
  const crate = { id: 'crate', label: 'Caisse', position: [1, 0.2, 0], size: [0.4, 0.4, 0.4], color: '#808080', solid: true, model: 'cargo-crate' };
  const v19 = { ...shell, schemaVersion: 19, entities: [...shell.entities, glyph, crate] };
  expect(ROOM_SCHEMA_VERSION).toBeGreaterThanOrEqual(20);
  expect(Object.keys(retiredKitAssets)).toEqual(['shadow-glyph']);
  for (const [retired, stand] of Object.entries(retiredKitAssets)) {
    expect(Object.hasOwn(kitAssets, retired)).toBe(false);
    expect(Object.hasOwn(kitAssets, stand)).toBe(true);
  }
  expect(migrateRoom(v19)).toEqual({ ...v19, schemaVersion: ROOM_SCHEMA_VERSION, entities: [...shell.entities, { ...glyph, model: 'gear' }, crate] });
  const parsed = roomSchema.parse(v19);
  expect(parsed.entities.find(entity => entity.id === 'glyph')?.model).toBe('gear');
  // The current schema itself no longer knows the removed asset.
  expect(roomDocumentSchema.safeParse({ ...v19, schemaVersion: ROOM_SCHEMA_VERSION }).success).toBe(false);
  // A document without a list of entities is left to the validation.
  expect(migrateRoom({ schemaVersion: 19, id: 'vide' })).toEqual({ schemaVersion: ROOM_SCHEMA_VERSION, id: 'vide' });
});
