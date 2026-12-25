import { describe, expect, test } from 'vitest';
import { MeshEditorModel } from '../src/apps/mesh-editor/model';
import { addToPalette, allowedColors, fixPalette, levelPalette, removeFromPalette, type LevelPalette } from '../src/content/mesh-palette';
import { MAX_LEVEL_PALETTE, ROOM_SCHEMA_VERSION, type Room } from '../src/content/room';
import { migrateRoom, roomSchema } from '../src/content/room-migrations';
import { animatedRoom, toggle } from './animation-helpers';

/** Palette fixée du niveau (schéma v52, docs/53 § 7.5 bis): the author's colours, kept with the room. */
type Entity = Room['entities'][number];
const entity = (id: string, color: string): Entity => ({ id, label: id, position: [0, 0, 0], size: [1, 1, 1], color, solid: true });

function editor() {
  let n = 0;
  let clock = 0;
  return new MeshEditorModel({ newId: () => `ast-${(++n).toString(16).padStart(16, '0')}`, now: () => '2026-12-06T00:00:00.000Z', clock: () => (clock += 100) });
}

const grey = (index: number) => `#${(0x101010 * (index + 1)).toString(16).padStart(6, '0')}`;

describe('palette fixée du niveau (v52)', () => {
  test('schéma : v51 → v52 à l’identique ; 1 à 16 couleurs #rrggbb, sans double', () => {
    expect(ROOM_SCHEMA_VERSION).toBeGreaterThanOrEqual(48);
    const base = roomSchema.parse(animatedRoom({ entities: [toggle('s')] }));
    expect(roomSchema.parse(migrateRoom({ ...base, schemaVersion: 51 }))).toEqual(base);
    expect(roomSchema.safeParse({ ...base, palette: ['#336699', '#aa3300'] }).success).toBe(true);
    expect(roomSchema.safeParse({ ...base, palette: [] }).success).toBe(false);
    expect(roomSchema.safeParse({ ...base, palette: ['#336699', '#336699'.toUpperCase()] }).success).toBe(false);
    expect(roomSchema.safeParse({ ...base, palette: ['336699'] }).success).toBe(false);
    expect(roomSchema.safeParse({ ...base, palette: ['url(x)'] }).success).toBe(false);
    const full = Array.from({ length: MAX_LEVEL_PALETTE + 1 }, (_, index) => `#${(index * 0x0f0f0f).toString(16).padStart(6, '0')}`);
    expect(roomSchema.safeParse({ ...base, palette: full }).success).toBe(false);
    expect(roomSchema.safeParse({ ...base, palette: full.slice(0, MAX_LEVEL_PALETTE) }).success).toBe(true);
  });

  test('une palette fixée : ces couleurs dans l’ordre de l’auteur, leurs usages comptés, stricte, sans signal', () => {
    const room = { entities: [entity('a', '#556677'), entity('b', '#556678'), entity('c', '#aa3300')], palette: ['#203040', '#556677', '#5df08f'] };
    const palette = levelPalette(room);
    expect(palette.fixed).toBe(true);
    // The signal colour « Validé » never becomes a level colour, fixed or not.
    expect(palette.level.map(item => [item.color, item.uses])).toEqual([[0x203040, 0], [0x556677, 2]]);
    expect(palette.level[0]!.label).toContain('palette fixée');
    // Strict: the industrial base is out, unlike a computed palette.
    expect(allowedColors(palette)).toEqual([0x203040, 0x556677]);
    const computed = levelPalette({ entities: room.entities });
    expect(computed.fixed).toBe(false);
    expect(allowedColors(computed).length).toBeGreaterThan(computed.level.length);
  });

  test('fixer, ajouter, retirer : refus expliqués ; la dernière couleur retirée libère la palette', () => {
    const computed = levelPalette({ entities: [entity('a', '#556677'), entity('b', '#aa3300')] });
    expect(fixPalette(computed)).toEqual({ ok: true, palette: ['#556677', '#aa3300'] });
    expect(fixPalette(levelPalette(undefined))).toMatchObject({ ok: false });
    // Adding to a computed palette fixes it with the colour in addition.
    expect(addToPalette(computed, 0x203040)).toEqual({ ok: true, palette: ['#556677', '#aa3300', '#203040'] });
    const fixed = levelPalette({ entities: [], palette: ['#556677', '#aa3300'] });
    expect(addToPalette(fixed, 0x5df08f)).toMatchObject({ ok: false, reason: expect.stringContaining('réservée aux témoins') });
    expect(addToPalette(fixed, 0x556678)).toMatchObject({ ok: false, reason: expect.stringContaining('déjà dans la palette') });
    const full = levelPalette({ entities: [], palette: Array.from({ length: MAX_LEVEL_PALETTE }, (_, index) => grey(index % 15)).filter((item, index, all) => all.indexOf(item) === index).concat(['#ff00ff']) });
    expect(full.level.length).toBe(MAX_LEVEL_PALETTE);
    expect(addToPalette(full, 0x00ffff)).toMatchObject({ ok: false, reason: expect.stringContaining('16 couleurs') });
    // A shade of a palette colour removes it; an unknown colour is refused; the last one releases.
    expect(removeFromPalette(fixed, 0xaa3301)).toEqual({ ok: true, palette: ['#556677'] });
    expect(removeFromPalette(fixed, 0x00ffff)).toMatchObject({ ok: false });
    expect(removeFromPalette(levelPalette({ entities: [], palette: ['#556677'] }), 0x556677)).toEqual({ ok: true, palette: undefined });
  });

  test('l’atelier écrit la palette dans la salle ; « Palette du niveau » seulement suit la palette fixée', () => {
    const model = editor();
    model.editPalette('fix');
    expect(model.message).toContain('Pas de niveau');
    let room: { entities: Entity[]; palette?: string[] } = { entities: [entity('a', '#556677'), entity('b', '#aa3300')] };
    const written: (string[] | undefined)[] = [];
    model.writeRoomPalette = (colors): LevelPalette => {
      written.push(colors);
      room = { entities: room.entities, ...(colors ? { palette: colors } : {}) };
      return levelPalette(room);
    };
    model.setPalette(levelPalette(room));
    model.setPaletteOnly(true);
    model.setColor(0xaa3300);
    model.editPalette('remove');
    expect(model.message).toContain('pas fixée');
    model.editPalette('fix');
    expect(model.palette.fixed).toBe(true);
    expect(room.palette).toEqual(['#556677', '#aa3300']);
    // The paint colour leaves the strict palette: it is brought to the nearest colour left.
    model.editPalette('remove');
    expect(room.palette).toEqual(['#556677']);
    expect(model.color).toBe(0x556677);
    expect(model.message).toContain('ramenée');
    // A refused change writes nothing.
    const before = written.length;
    model.editPalette('add');
    expect(model.message).toContain('déjà dans la palette');
    expect(written.length).toBe(before);
    model.setPaletteOnly(false);
    model.setColor(0x203040);
    model.editPalette('add');
    expect(room.palette).toEqual(['#556677', '#203040']);
    model.editPalette('release');
    expect(room.palette).toBeUndefined();
    expect(model.palette.fixed).toBe(false);
    // The host's refusal is said, the palette stays.
    model.writeRoomPalette = () => 'Le niveau a refusé la palette.';
    model.editPalette('fix');
    expect(model.message).toBe('Le niveau a refusé la palette.');
    expect(model.palette.fixed).toBe(false);
  });
});
