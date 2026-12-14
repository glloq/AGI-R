import * as z from 'zod/mini';
import type { Entity } from '../content/room';

/**
 * The robot's notebook: what the player has seen that may matter later (a terminal question, its
 * hint, a floppy read at a console, a photographed panel). Plain text built from room data, kept
 * with the campaign save; never a solution the player has not met.
 */
export const NOTEBOOK_LIMIT = 60;

export const noteSchema = z.strictObject({
  /** Stable key (room/entity/kind): seeing the same thing again updates the note, never duplicates it. */
  id: z.string().check(z.minLength(1), z.maxLength(160)),
  room: z.string().check(z.minLength(1), z.maxLength(64)),
  kind: z.enum(['question', 'hint', 'answer', 'disk', 'photo', 'reading', 'heard']),
  title: z.string().check(z.minLength(1), z.maxLength(80)),
  text: z.string().check(z.maxLength(900)),
});

export type Note = z.infer<typeof noteSchema>;

export const notebookSchema = z.array(noteSchema).check(z.maxLength(NOTEBOOK_LIMIT));

export class Notebook {
  private notes: Note[] = [];
  private listeners = new Set<() => void>();

  constructor(initial: readonly Note[] = []) {
    this.load(initial);
  }

  /** Notes, oldest first. */
  get entries(): readonly Note[] {
    return this.notes;
  }

  /** Adds or updates a note; the oldest notes go once the notebook is full. Returns whether it changed. */
  add(note: Note) {
    const parsed = noteSchema.parse(note);
    const index = this.notes.findIndex(item => item.id === parsed.id);
    if (index >= 0) {
      const current = this.notes[index]!;
      if (current.text === parsed.text && current.title === parsed.title) return false;
      this.notes.splice(index, 1);
    }
    this.notes.push(parsed);
    if (this.notes.length > NOTEBOOK_LIMIT) this.notes.splice(0, this.notes.length - NOTEBOOK_LIMIT);
    for (const listener of this.listeners) listener();
    return true;
  }

  /** Replaces every note (restored save); invalid data is refused as a whole. */
  load(notes: readonly unknown[]) {
    this.notes = notebookSchema.parse(notes);
    for (const listener of this.listeners) listener();
  }

  onChange(listener: () => void) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }
}

const SYMBOL_NAMES: Record<string, string> = {
  arrow: 'flèche', circle: 'cercle', cross: 'croix', triangle: 'triangle', square: 'carré', star: 'étoile',
  eye: 'œil', key: 'clé', bolt: 'éclair', wave: 'onde',
};

/** Notes of a terminal: its question when opened, its hint once unfolded, the accepted answer. */
export function terminalNotes(room: string, entity: Entity, seen: { hint?: boolean; answer?: string } = {}): Note[] {
  const terminal = entity.mechanism;
  if (terminal?.type !== 'terminal') return [];
  const notes: Note[] = [{ id: `${room}/${entity.id}/question`, room, kind: 'question', title: entity.label, text: terminal.prompt }];
  if (seen.hint && terminal.hint) notes.push({ id: `${room}/${entity.id}/hint`, room, kind: 'hint', title: `${entity.label} · indice`, text: terminal.hint });
  if (seen.answer) notes.push({ id: `${room}/${entity.id}/answer`, room, kind: 'answer', title: `${entity.label} · validé`, text: `Réponse acceptée : ${seen.answer.trim().slice(0, 80)}` });
  return notes;
}

/** Note of an announcement heard from a speaker (docs/engine/30): its message and its tune. */
export function announcementNote(room: string, entity: Entity): Note | undefined {
  const speaker = entity.mechanism;
  if (speaker?.type !== 'speaker') return undefined;
  const text = speaker.tones ? `${speaker.message}\nNotes : ${[...speaker.tones].join(' ')}` : speaker.message;
  return { id: `${room}/${entity.id}/heard`, room, kind: 'heard', title: entity.label, text };
}

/**
 * Note of a sound the puzzle needs (audio v2, A2: `soundClue`), heard from an object that is not a
 * speaker: what a player without sound would miss, written down.
 */
export function soundClueNote(room: string, entity: Entity, muffled: boolean): Note {
  return { id: `${room}/${entity.id}/sound`, room, kind: 'heard', title: entity.label, text: muffled ? 'Son entendu à travers une paroi.' : 'Son entendu.' };
}

/** Note of a floppy read at a console (its label and text). */
export function diskNote(room: string, entity: Entity): Note | undefined {
  const disk = entity.mechanism?.type === 'item' ? entity.mechanism.disk : undefined;
  if (!disk) return undefined;
  return { id: `${room}/${entity.id}/disk`, room, kind: 'disk', title: `Disquette « ${disk.label} »`, text: disk.text ?? 'Lue à la console.' };
}

/** Note of something read in a focus panel (« Noter ») : its `inspect` text, or the text of a clue marking. */
export function readingNote(room: string, entity: Entity): Note | undefined {
  const id = `${room}/${entity.id}/reading`;
  const title = entity.inspect?.title ?? entity.label;
  const text = entity.inspect?.text ?? photoNote(room, entity)?.text;
  return text ? { id, room, kind: 'reading', title, text } : undefined;
}

/**
 * Note of a photographed clue: the text of a painted marking or document, the name of a symbol,
 * or simply what was aimed at (a photo clue). Pictures and decor are not noted.
 */
export function photoNote(room: string, entity: Entity): Note | undefined {
  const mechanism = entity.mechanism;
  const id = `${room}/${entity.id}/photo`;
  if (mechanism?.type === 'photo-clue') return { id, room, kind: 'photo', title: `Photo · ${entity.label}`, text: 'Photographié : à projeter sur le lecteur qui l’attend.' };
  if (mechanism?.type !== 'decal' || !mechanism.clue) return undefined;
  const text = mechanism.content === 'text' ? mechanism.text
    : mechanism.content === 'document' && mechanism.document ? [mechanism.document.title, ...mechanism.document.lines].filter(Boolean).join('\n')
      : mechanism.content === 'symbol' && mechanism.symbol ? `Symbole : ${SYMBOL_NAMES[mechanism.symbol] ?? mechanism.symbol}`
        : mechanism.content === 'texture' ? 'Image photographiée (gardée dans la photo du robot).' : undefined;
  return text ? { id, room, kind: 'photo', title: `Photo · ${entity.label}`, text } : undefined;
}
