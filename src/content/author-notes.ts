/**
 * Author's notes (docs/234, ADR 0306): « à finir », « changer cette porte », written where they
 * matter in the level by whoever builds it. Data of the Lab only: the level file one author sends
 * to another keeps them, `gameLevel` takes them out of what the player gets.
 *
 * `at` is always the note's place in the level. `on` names the object it was put on, only to move
 * with it (`notesAfter`): a level whose object is gone still shows the note where it stood.
 */
import type { Entity, Room } from './room';

export type AuthorNote = NonNullable<Room['authorNotes']>[number];
type Noted = Pick<Room, 'entities' | 'authorNotes'>;

export const NOTE_LIMITS = { notes: 200, text: 600, author: 40 } as const;

export const notesOf = (room: Pick<Room, 'authorNotes'> | undefined): readonly AuthorNote[] => room?.authorNotes ?? [];

/**
 * An id no other author gives: two people adding notes to their own copy of a level must not
 * write the same one, or bringing the copies together would keep a single note (`level-merge.ts`).
 */
export const newNoteId = (now = Date.now(), random = Math.random()) =>
  `note-${now.toString(36)}-${Math.floor(random * 36 ** 4).toString(36).padStart(4, '0')}`;

/** The start of a note, on one line. */
export function noteTitle(note: Pick<AuthorNote, 'text'>, most = 32) {
  const line = note.text.trim().replace(/\s+/g, ' ');
  return line.length > most ? `${line.slice(0, most - 1).trimEnd()}…` : line;
}

/** The level with these notes; without any, the field leaves it. */
function withNotes<R extends Pick<Room, 'authorNotes'>>(room: R, notes: readonly AuthorNote[]): R {
  const { authorNotes: _old, ...rest } = room;
  void _old;
  return (notes.length ? { ...rest, authorNotes: [...notes] } : rest) as R;
}

/** The note added, or put in the place of the one with its id. */
export function withNote<R extends Pick<Room, 'authorNotes'>>(room: R, note: AuthorNote): R {
  const notes = notesOf(room);
  return withNotes(room, notes.some(item => item.id === note.id) ? notes.map(item => (item.id === note.id ? note : item)) : [...notes, note]);
}

export const withoutNote = <R extends Pick<Room, 'authorNotes'>>(room: R, id: string): R => withNotes(room, notesOf(room).filter(note => note.id !== id));

/** After a change of the level: a note goes along with the object it is on, and stays where that object was once it is removed. */
export function notesAfter<R extends Noted>(before: Noted, after: R): R {
  const notes = notesOf(after);
  if (before.entities === after.entities || !notes.some(note => note.on)) return after;
  const [old, now] = [before, after].map(room => new Map(room.entities.map(entity => [entity.id, entity.position])));
  const places = new Map(notesOf(before).map(note => [note.id, note.at]));
  let changed = false;
  const next = notes.map(note => {
    if (!note.on) return note;
    const to = now!.get(note.on);
    if (!to) {
      changed = true;
      const { on: _gone, ...free } = note;
      void _gone;
      return free;
    }
    const from = old!.get(note.on);
    const by = from && to.map((value, axis) => value - from[axis]!);
    // Laid or moved by the author in this same change: it is already where it should be.
    if (!by?.some(value => value) || String(places.get(note.id)) !== String(note.at)) return note;
    changed = true;
    return { ...note, at: notePlace(note.at.map((value, axis) => value + by[axis]!)) };
  });
  return changed ? withNotes(after, next) : after;
}

/** A place the file accepts, to the centimetre. */
export const notePlace = (at: readonly number[]) => at.map(value => Math.round(Math.max(-100, Math.min(100, value)) * 100) / 100) as AuthorNote['at'];

/** To do first, then the ones done; each in the order they were written. */
export const sortedNotes = (notes: readonly AuthorNote[]) => [...notes.filter(note => !note.done), ...notes.filter(note => note.done)];

/** « greg · 29/12/2026 », what is known of it. */
export const noteSignature = (note: Pick<AuthorNote, 'author' | 'date'>) =>
  [note.author, note.date?.split('-').reverse().join('/')].filter(Boolean).join(' · ');

/** One colour per author, the same in every browser; unsigned notes are yellow. */
const COLOURS = ['#7fd1ff', '#ffa8c5', '#9be28a', '#ffb36b', '#c9a8ff'] as const;
export function noteColour(author: string | undefined) {
  if (!author) return '#ffe066';
  let sum = 0;
  for (const char of author.toLowerCase()) sum = (sum * 31 + char.codePointAt(0)!) % 9973;
  return COLOURS[sum % COLOURS.length]!;
}

/** Today, as a note keeps it. */
export const noteDate = (now = new Date()) => [now.getFullYear(), now.getMonth() + 1, now.getDate()].map(part => String(part).padStart(2, '0')).join('-');

/** What a note put on it goes along with: an object, not a wall, a floor or a large bare block. */
export const carriesNote = (entity: Entity) => !entity.structure && Boolean(entity.model || entity.importedModel || entity.mechanism || Math.max(...entity.size) < 2.4);
