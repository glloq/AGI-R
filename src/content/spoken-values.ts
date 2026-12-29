import { aiCast, type AiCastId } from './ai-cast';
import { textMemories, unknownValues, liveText } from './live-text';
import { type Memory, memoryStart } from './reactions';
import type { Room } from './room';
import type { ZiaReply } from './zia';
import type { ZiaKeywords } from './zia-keywords';

/**
 * VALEURS-2 (docs/214): what the AIs of a level may say outside its reactions (dialogues, keywords,
 * base of conversation, typical replies), read by the Lab for the values of memories they show.
 */
export type SpokenRoom = Partial<Pick<Room, 'dialogues'>> & { readonly ziaKeywords?: ZiaKeywords | undefined; readonly ziaReplies?: readonly ZiaReply[] | undefined };
export interface SpokenText { readonly text: string; readonly where: string; readonly open: { readonly at: 'dialogue'; readonly id: string } | { readonly at: 'keywords' } }

/** Names her lines already give a meaning to: a memory called so is not offered there. */
const ANSWER_FIELDS = ['fois', 'joueur', 'affection'], REPLY_FIELDS = ['dir'];
const FIELDS = new Set([...ANSWER_FIELDS, ...REPLY_FIELDS]);
export const spokenMemories = (memories: readonly Memory[] = []): Memory[] => memories.filter(memory => !FIELDS.has(memory.id) && !FIELDS.has(memory.label));

export function spokenTexts(room: SpokenRoom): SpokenText[] {
  const found: SpokenText[] = [];
  for (const dialogue of room.dialogues ?? []) {
    const add = (text: string | undefined) => { if (text) found.push({ text, where: `dialogue « ${dialogue.label} »`, open: { at: 'dialogue', id: dialogue.id } }); };
    for (const node of dialogue.nodes) {
      if (node.kind === 'say' || node.kind === 'choice' || node.kind === 'typed') add(node.text);
      if (node.kind === 'choice' || node.kind === 'typed') add(node.nudge?.text);
    }
  }
  const { ziaKeywords: words } = room;
  const answer = (text: string | undefined, where: string) => { if (text) found.push({ text, where, open: { at: 'keywords' } }); };
  for (const entry of words?.entries ?? []) for (const text of [entry.text, ...entry.replies ?? []]) answer(text, `mot-clé « ${entry.id} »`);
  for (const text of [words?.fallback, ...Object.values(words?.fallbacks ?? {})]) answer(text, 'réponse par défaut d’une IA');
  for (const [who, talk] of Object.entries(words?.talk ?? {})) for (const tones of Object.values(talk?.lines ?? {})) for (const lines of Object.values(tones)) {
    for (const text of lines ?? []) answer(text, `base de discussion de ${aiCast[who as AiCastId].name}`);
  }
  for (const reply of room.ziaReplies ?? []) for (const text of reply.lines) answer(text, `réplique « ${reply.label} »`);
  return found;
}

/** Where the AIs of the level say the value of a memory, each place once. */
export const spokenPlaces = (room: SpokenRoom, memory: string): string[] =>
  [...new Set(spokenTexts(room).filter(item => textMemories(item.text).includes(memory)).map(item => item.where))];

/** Braces that name nothing in what an AI says. */
export const unknownSpoken = (item: SpokenText, memories: readonly Memory[] = []): string[] =>
  unknownValues(item.text, memories).filter(name => !(item.open.at === 'keywords' && (item.where.startsWith('réplique') ? REPLY_FIELDS : ANSWER_FIELDS).includes(name)));

/** A text with the values the memories start with: what a preview in the Lab shows. */
export const startText = (text: string, memories: readonly Memory[] = []): string => {
  const find = (id: string) => memories.find(item => item.id === id);
  return liveText(text, find, id => { const memory = find(id); return memory && memoryStart(memory); });
};
