import type { Entity } from './room';

/** What the end-of-level table may say of an exit (SORTIE-1, docs/183): characters of its line, and of its word in large. */
export const EXIT_NOTE = 120;
export const EXIT_ANSWER = 40;

/** The line and the word an exit leaves to the player, or nothing. */
export function exitWords(entity: Pick<Entity, 'mechanism'> | undefined): { readonly note?: string | undefined; readonly answer?: string | undefined } | undefined {
  const exit = entity?.mechanism?.type === 'exit' ? entity.mechanism : undefined;
  return exit?.note || exit?.answer ? { note: exit.note, answer: exit.answer } : undefined;
}
