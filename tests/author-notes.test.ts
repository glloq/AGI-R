import { describe, expect, it } from 'vitest';
import { newNoteId, noteColour, noteDate, notesAfter, notesOf, noteSignature, noteTitle, sortedNotes, withNote, withoutNote, type AuthorNote } from '../src/content/author-notes';
import { describeGameLevel, gameLevel } from '../src/content/game-export';
import { levelChanges } from '../src/content/level-merge';
import { complexeRoom } from '../src/content/maps/complexe';
import type { Room } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';

const bare = (): Room => { const { authorNotes: _notes, ...room } = complexeRoom(); void _notes; return roomSchema.parse(room); };
const note = (patch: Partial<AuthorNote> = {}): AuthorNote => ({ id: 'note-a', text: 'Changer cette porte', at: [1, 0.5, 2], ...patch });

describe('notes d’auteur (docs/234)', () => {
  it('le fichier du niveau les garde, avec leur auteur, leur date et leur objet', () => {
    const room = bare();
    const written = note({ on: room.entities[0]!.id, author: 'Ada', date: '2026-12-29', done: true });
    const back = roomSchema.parse(JSON.parse(JSON.stringify(withNote(room, written))));
    expect(notesOf(back)).toEqual([written]);
    expect(roomSchema.safeParse(withNote(room, note({ text: '' }))).success).toBe(false);
    // The last one gone, nothing of them stays in the file.
    expect('authorNotes' in withoutNote(back, written.id)).toBe(false);
  });

  it('une note suit son objet, et reste là quand il est retiré', () => {
    const room = bare();
    const object = room.entities[0]!;
    const before = withNote(withNote(room, note({ on: object.id })), note({ id: 'note-b' }));
    const [x, y, z] = object.position;
    const moved = notesAfter(before, { ...before, entities: before.entities.map(item => (item.id === object.id ? { ...item, position: [x + 1, y, z - 0.5] as typeof item.position } : item)) });
    expect(notesOf(moved).map(item => item.at)).toEqual([[2, 0.5, 1.5], [1, 0.5, 2]]);
    const gone = notesAfter(moved, { ...moved, entities: moved.entities.filter(item => item.id !== object.id) });
    expect(notesOf(gone)[0]).toEqual({ ...note(), at: [2, 0.5, 1.5] });
    // Nothing moved: the very same level.
    expect(notesAfter(before, before)).toBe(before);
  });

  it('le jeu exporté n’en contient aucune, et une note ne garde aucun objet dans le jeu', () => {
    const room = bare();
    const plain = gameLevel(room);
    const noted = gameLevel(room.entities.reduce((level, entity, index) => (index < 190 ? withNote(level, note({ id: `n-${index}`, on: entity.id, text: 'SECRET' })) : level), room));
    expect(noted.room).toEqual(plain.room);
    expect(JSON.stringify(noted.room)).not.toContain('SECRET');
    expect(describeGameLevel(noted)).toContain('190 note(s) d’auteur');
  });

  it('deux auteurs n’écrivent pas le même identifiant, et la comparaison des niveaux nomme leurs notes', () => {
    expect(newNoteId(1, 0.1)).not.toBe(newNoteId(1, 0.2));
    expect(newNoteId()).toMatch(/^note-[a-z0-9]+-[a-z0-9]{4}$/);
    const room = bare();
    expect(levelChanges(room, withNote(room, note())).join('\n')).toContain('notes d’auteur en plus (1) : « Changer cette porte »');
  });

  it('titre sur une ligne, signature, ordre, couleur par auteur', () => {
    expect(noteTitle({ text: ' À finir\n demain ' })).toBe('À finir demain');
    expect(noteTitle({ text: 'x'.repeat(50) })).toHaveLength(32);
    expect(noteDate(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(noteSignature({ author: 'Ada', date: '2026-12-29' })).toBe('Ada · 29/12/2026');
    expect(sortedNotes([note({ id: 'x', done: true }), note({ id: 'y' })]).map(item => item.id)).toEqual(['y', 'x']);
    expect(noteColour('Ada')).toBe(noteColour('ada'));
    expect(noteColour(undefined)).toBe('#ffe066');
  });
});
