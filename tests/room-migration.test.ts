import { expect, test } from 'vitest';
import { migrateRoom, ROOM_SCHEMA_VERSION, roomDocumentSchema, roomSchema } from '../src/content/room';
import { createClosedRoom } from '../src/content/room-builder';
import reference from '../src/content/reference.json';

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

test('v19 → v20 : ajoute seulement les réglages moteur facultatifs du niveau', () => {
  const v19 = { ...createClosedRoom('moteur', 'Moteur', { width: 4, depth: 4, height: 2.4 }), schemaVersion: 19 };
  expect(migrateRoom(v19)).toEqual({ ...v19, schemaVersion: 20 });
  const migrated = roomSchema.parse(v19);
  expect(migrated.settings?.engine).toBeUndefined();
  const tuned = roomSchema.parse({ ...v19, schemaVersion: 20, settings: { engine: { softShadows: 'required', lampShadow: 'off', adaptiveResolution: 'off' } } });
  expect(tuned.settings?.engine).toEqual({ softShadows: 'required', lampShadow: 'off', adaptiveResolution: 'off' });
  expect(roomSchema.safeParse({ ...v19, schemaVersion: 20, settings: { engine: { softShadows: 'toujours' } } }).success).toBe(false);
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
