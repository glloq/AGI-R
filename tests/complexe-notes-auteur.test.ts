import { expect, it } from 'vitest';
import { notesOf } from '../src/content/author-notes';
import { gameLevel } from '../src/content/game-export';
import { complexeRoom } from '../src/content/maps/complexe';
import { NOTES_TEST } from '../src/content/maps/complexe/parties/99-notes-auteur';

// Complexe, lot NOTES-1 (docs/234): two example notes, for the authors only.
it('Complexe : deux notes d’exemple dans le Lab, aucune dans le jeu', () => {
  const room = complexeRoom();
  const notes = notesOf(room);
  expect(notes.map(note => note.id)).toEqual([NOTES_TEST.table, NOTES_TEST.hall]);
  expect(room.entities.some(entity => entity.id === notes[0]!.on)).toBe(true);
  const game = gameLevel(room);
  expect(game.removed.notes).toBe(2);
  expect(JSON.stringify(game.room)).not.toContain('Exemple de note');
});
