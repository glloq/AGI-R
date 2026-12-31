import { stepText, triggerText, type ReactionRoom } from './reaction-words';
import type { Reaction } from './reactions';

/*
 * docs/219, CHOIX-30: a reaction is named after its own sentence (« Ouvrir Porte quand on actionne
 * Bouton »), and the name follows the sentence, as long as the author has not written their own.
 */

const LONGEST = 80;
const plain = (text: string) => text.replace(/«\s*|\s*»/g, '').trim();

/** The name of a reaction, from its first action and its first trigger. */
export function sentenceName(room: ReactionRoom, reaction: Pick<Reaction, 'when' | 'do'>): string {
  const [step] = reaction.do, [trigger] = reaction.when;
  // Waiting is what a reaction does before its author says what: not a name.
  const does = step && step.do !== 'wait' ? plain(stepText(room, step)) : '';
  const when = trigger ? `quand ${plain(triggerText(room, trigger))}` : '';
  const name = [does, when].filter(Boolean).join(' ') || 'Nouvelle réaction';
  return name.length > LONGEST ? `${name.slice(0, LONGEST - 1).trimEnd()}…` : name[0]!.toUpperCase() + name.slice(1);
}

/** Whether nobody wrote this name: the sentence's, or what the Lab gave before (« Quand Bouton », « Commander Porte »). */
export function isGivenName(room: ReactionRoom, reaction: Reaction): boolean {
  const { label } = reaction;
  if (label === 'Nouvelle réaction' || label === sentenceName(room, reaction)) return true;
  return ([['Commander', reaction.do[0]], ['Quand', reaction.when[0]]] as const).some(([word, part]) => {
    const object = part && 'entity' in part ? room.entities.find(item => item.id === part.entity) : undefined;
    return object !== undefined && label === `${word} ${object.label}`.slice(0, LONGEST);
  });
}

/** The reaction after an edit, renamed when its name was still a given one. */
export function followSentence(room: ReactionRoom, before: Reaction, after: Reaction): Reaction {
  return after.label !== before.label || !isGivenName(room, before) ? after : { ...after, label: sentenceName(room, after) };
}
