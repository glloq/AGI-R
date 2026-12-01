import { describe, expect, it } from 'vitest';
import fixture from '../src/content/reference.json';
import { campaignManifest, campaignRooms } from '../src/content/campaign';
import { capabilityAvailable, capabilityIds, capabilitySource, resolveCapabilities, type CapabilityId } from '../src/content/level-settings';
import { migrateRoom, ROOM_SCHEMA_VERSION, roomSchema } from '../src/content/room';
import { campaignManifestSchema } from '../src/runtime/journey';
import { roomFingerprint } from '../src/runtime/replay';
import { World } from '../src/runtime/world';

const room = (extra: Record<string, unknown>) => roomSchema.safeParse({ ...fixture, schemaVersion: ROOM_SCHEMA_VERSION, ...extra });
const floppy = (disk: Record<string, unknown>) => ({
  id: 'module', label: 'Module', position: [0.5, 0.05, 0], size: [0.1, 0.02, 0.1], color: '#c03030', solid: false,
  mechanism: { type: 'item', disk: { label: 'Module', ...disk } },
});

describe('réglages de niveau (schéma v11+)', () => {
  it('migre une salle v10 ou v11 sans rien changer d’autre que la version', () => {
    expect(ROOM_SCHEMA_VERSION).toBe(12);
    for (const version of [10, 11]) {
      const old = { ...fixture, schemaVersion: version };
      expect(migrateRoom(old)).toEqual({ ...old, schemaVersion: ROOM_SCHEMA_VERSION });
      const parsed = roomSchema.parse(old);
      expect(parsed.settings).toBeUndefined();
      // Same content at the current version: same fingerprint, no settings materialised.
      expect(roomFingerprint(parsed)).toBe(roomFingerprint(roomSchema.parse({ ...fixture, schemaVersion: ROOM_SCHEMA_VERSION })));
    }
  });

  it('toutes les salles de la campagne restent valides et sans réglages', () => {
    for (const input of campaignRooms) expect(roomSchema.parse(input).settings).toBeUndefined();
  });

  it('accepte les trois sources par capacité, refuse clés et valeurs inconnues', () => {
    expect(room({ settings: { capabilities: { lamp: 'off', jump: 'disk', photoMemory: 'start' } } }).success).toBe(true);
    expect(room({ settings: {} }).success).toBe(true);
    expect(room({ settings: { capabilities: { laser: 'start' } } }).success).toBe(false);
    expect(room({ settings: { capabilities: { lamp: true } } }).success).toBe(false);
    expect(room({ settings: { capabilities: { lamp: 'later' } } }).success).toBe(false);
    expect(room({ settings: { notebook: true } }).success).toBe(false);
  });

  it('une disquette de capacité peut accorder une capacité ; aucune autre disquette', () => {
    const entities = (disk: Record<string, unknown>) => ({ entities: [...fixture.entities, floppy(disk)] });
    expect(room(entities({ kind: 'capability', grants: 'jump' })).success).toBe(true);
    // Without `grants` a capability floppy stays decorative, as before v11.
    expect(room(entities({ kind: 'capability' })).success).toBe(true);
    expect(room(entities({ kind: 'memory', grants: 'jump' })).success).toBe(false);
    expect(room(entities({ kind: 'capability', grants: 'laser' })).success).toBe(false);
  });

  it('le monde se construit avec des réglages (aucun effet avant le lot des capacités)', () => {
    const parsed = room({ settings: { capabilities: { lamp: 'disk' } } });
    expect(parsed.success).toBe(true);
    expect(() => new World(parsed.data!)).not.toThrow();
  });
});

describe('manifeste de campagne', () => {
  it('accepte un bloc de capacités facultatif et garde le manifeste actuel valide', () => {
    expect(campaignManifestSchema.parse(campaignManifest).capabilities).toBeUndefined();
    const withCapabilities = { ...(campaignManifest as object), capabilities: { jump: 'disk', zoom: 'start' } };
    expect(campaignManifestSchema.parse(withCapabilities).capabilities).toEqual({ jump: 'disk', zoom: 'start' });
    expect(campaignManifestSchema.safeParse({ ...(campaignManifest as object), capabilities: { jump: 'yes' } }).success).toBe(false);
  });
});

describe('résolution des capacités', () => {
  it('sans réglage : comportement du moteur avant v11', () => {
    const all = resolveCapabilities({});
    for (const id of capabilityIds) expect(all[id]).toBe(id !== 'photoMemory');
    // The photo memory still needs its red floppy, carried.
    expect(capabilityAvailable('photoMemory', { carriesPhotoDisk: true })).toBe(true);
  });

  it('le niveau l’emporte sur la campagne, la campagne sur le défaut', () => {
    expect(capabilitySource('jump', undefined, { jump: 'disk' })).toBe('disk');
    expect(capabilitySource('jump', { jump: 'start' }, { jump: 'disk' })).toBe('start');
    expect(capabilitySource('jump', { lamp: 'off' }, undefined)).toBe('start');
  });

  it('disk : disponible seulement après installation ; off : jamais, même acquise', () => {
    const acquired = new Set<CapabilityId>(['jump']);
    expect(capabilityAvailable('jump', { campaign: { jump: 'disk' } })).toBe(false);
    expect(capabilityAvailable('jump', { campaign: { jump: 'disk' }, acquired })).toBe(true);
    expect(capabilityAvailable('jump', { room: { jump: 'off' }, campaign: { jump: 'disk' }, acquired })).toBe(false);
    expect(capabilityAvailable('lamp', { room: { lamp: 'disk' }, acquired })).toBe(false);
  });

  it('photoMemory : la disquette rouge portée ou installée suffit en disk ; start s’en passe ; off l’interdit', () => {
    expect(capabilityAvailable('photoMemory', { room: { photoMemory: 'disk' } })).toBe(false);
    expect(capabilityAvailable('photoMemory', { room: { photoMemory: 'disk' }, acquired: new Set(['photoMemory']) })).toBe(true);
    expect(capabilityAvailable('photoMemory', { room: { photoMemory: 'start' } })).toBe(true);
    expect(capabilityAvailable('photoMemory', { room: { photoMemory: 'off' }, carriesPhotoDisk: true })).toBe(false);
    expect(capabilityAvailable('jump', { room: { jump: 'disk' }, carriesPhotoDisk: true })).toBe(false);
  });

  it('résultat immuable', () => {
    expect(Object.isFrozen(resolveCapabilities({}))).toBe(true);
  });
});
