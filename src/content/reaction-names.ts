import type { Reaction, Step, Trigger } from './reactions';

/*
 * docs/219: a reaction written from the selected object is named after it (« Commander Porte »,
 * « Quand Bouton »). Once its first trigger or action turns to another object, that name would lie:
 * it follows, as long as the author has not written a name of their own.
 */

type Named = { readonly id: string; readonly label: string };
const objectOf = (part: Trigger | Step | undefined): string | undefined => (part && 'entity' in part ? part.entity : undefined);
const nameFor = (word: 'Commander' | 'Quand', objects: readonly Named[], id: string | undefined): string | undefined => {
  const label = objects.find(item => item.id === id)?.label;
  return label === undefined ? undefined : `${word} ${label}`.slice(0, 80);
};

/** The reaction after an edit, renamed when its name was still the one its object gave it. */
export function followObjectName(before: Reaction, after: Reaction, objects: readonly Named[]): Reaction {
  if (after.label !== before.label) return after;
  for (const [word, was, is] of [['Commander', objectOf(before.do[0]), objectOf(after.do[0])], ['Quand', objectOf(before.when[0]), objectOf(after.when[0])]] as const) {
    if (was === is || before.label !== nameFor(word, objects, was)) continue;
    const label = nameFor(word, objects, is);
    if (label) return { ...after, label };
  }
  return after;
}
