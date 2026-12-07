import { describe, expect, it } from 'vitest';
import fixture from '../src/content/reference.json';
import { ROOM_SCHEMA_VERSION } from '../src/content/room';
import { migrateRoom, roomSchema } from '../src/content/room-migrations';
import { roomFingerprint } from '../src/runtime/replay';

/** The reference room with one text display. */
const withText = (mechanism: Record<string, unknown>, schemaVersion = ROOM_SCHEMA_VERSION) => ({
  ...fixture, schemaVersion,
  entities: [...fixture.entities, {
    id: 'sign', label: 'Panneau', position: [0, 1.2, 0], size: [0.8, 0.4, 0.02], color: '#ffffff', solid: false,
    mechanism: { type: 'decal', facing: '+z', content: 'text', ...mechanism },
  }],
});

describe('texte des affichages, schéma v15 (INS-4)', () => {
  it('une salle v14 migre sans autre changement que la version, empreinte comprise', () => {
    expect(ROOM_SCHEMA_VERSION).toBeGreaterThanOrEqual(17);
    const old = withText({ text: 'SORTIE' }, 14);
    // Without angle signals, v15 → v16 changes nothing but the version either.
    expect(migrateRoom(old)).toEqual({ ...old, schemaVersion: ROOM_SCHEMA_VERSION });
    expect(roomFingerprint(roomSchema.parse(old))).toBe(roomFingerprint(roomSchema.parse(withText({ text: 'SORTIE' }))));
    // No style is added to an old text: it is drawn as before.
    const sign = roomSchema.parse(old).entities.find(entity => entity.id === 'sign')!;
    expect(sign.mechanism?.type === 'decal' && sign.mechanism.textStyle).toBeUndefined();
  });

  it('quatre lignes de quarante caractères au plus', () => {
    expect(roomSchema.safeParse(withText({ text: ['A', 'B', 'C', 'D'].join('\n') })).success).toBe(true);
    expect(roomSchema.safeParse(withText({ text: 'x'.repeat(40) })).success).toBe(true);
    expect(roomSchema.safeParse(withText({ text: ['A', 'B', 'C', 'D', 'E'].join('\n') })).success).toBe(false);
    expect(roomSchema.safeParse(withText({ text: 'x'.repeat(41) })).success).toBe(false);
  });

  it('style : valeurs par défaut, taille et plaque bornées, liste fermée de polices', () => {
    const parsed = roomSchema.parse(withText({ text: 'Code 417', textStyle: { font: 'mono' } }));
    const sign = parsed.entities.find(entity => entity.id === 'sign')!;
    expect(sign.mechanism?.type === 'decal' && sign.mechanism.textStyle).toEqual({ font: 'mono', bold: true, align: 'center' });
    expect(roomSchema.safeParse(withText({ text: 'A', textStyle: { size: 0.1 } })).success).toBe(false);
    expect(roomSchema.safeParse(withText({ text: 'A', textStyle: { background: 'red' } })).success).toBe(false);
    expect(roomSchema.safeParse(withText({ text: 'A', textStyle: { font: 'comic' } })).success).toBe(false);
    expect(roomSchema.safeParse(withText({ text: 'A', textStyle: { css: 'x' } })).success).toBe(false);
  });
});
