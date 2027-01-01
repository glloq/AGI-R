import type { Memory } from './reactions';

/**
 * VALEURS-1: a text that shows a memory of the level, « Il reste {cartons} cartons ». Stored, the
 * braces hold the memory's identifier, so renaming it changes nothing; the Lab shows its name there.
 * Braces that name no memory are plain characters.
 */
const TOKEN = /\{([a-z][a-z0-9-]{0,63})\}/g;
const DECIMALS = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 3, useGrouping: false });

/** The memories a text may name (some may not exist). */
export const textMemories = (text: string | undefined): string[] => (text?.includes('{') ? [...text.matchAll(TOKEN)].map(match => match[1]!) : []);

/** A memory as the player reads it: a number, the name of a step, « oui » or « non ». */
function memoryWords(memory: Memory, value: boolean | number | undefined): string {
  if (memory.kind === 'flag') return value === true ? 'oui' : 'non';
  if (memory.kind === 'steps') return memory.values[Number(value) - 1] ?? '';
  return DECIMALS.format(Number(value ?? 0) / (memory.hud === 'tenths' ? 10 : 1));
}

/** The text with the values of the moment. */
export const liveText = (text: string, declared: (id: string) => Memory | undefined, value: (id: string) => boolean | number | undefined): string =>
  text.includes('{') ? text.replace(TOKEN, (token, id: string) => { const memory = declared(id); return memory ? memoryWords(memory, value(id)) : token; }) : text;

/** The name between braces in the Lab: the memory's own, or its identifier when that name is not usable. */
export function memoryToken(memories: readonly Memory[], memory: Memory): string {
  const plain = !/[{}\n]/.test(memory.label) && memory.label === memory.label.trim() && !memories.some(item => item !== memory && (item.label === memory.label || item.id === memory.label));
  return `{${plain ? memory.label : memory.id}}`;
}
/** A stored text as the author reads it (names of memories). */
export const shownText = (text: string, memories: readonly Memory[] = []): string =>
  text.replace(TOKEN, (token, id: string) => { const memory = memories.find(item => item.id === id); return memory ? memoryToken(memories, memory) : token; });
/** What the author wrote, as it is stored (identifiers of memories). */
export const storedText = (text: string, memories: readonly Memory[] = []): string =>
  text.replace(/\{([^{}\n]+)\}/g, (token, name: string) => {
    const memory = memories.find(item => memoryToken(memories, item) === token) ?? memories.find(item => item.id === name);
    return memory ? `{${memory.id}}` : token;
  });

/** Braces that name no memory of the level: most likely a mistake. */
export const unknownValues = (text: string | undefined, memories: readonly Memory[] = []): string[] =>
  [...text?.matchAll(/\{([^{}\n]+)\}/g) ?? []].map(match => match[1]!).filter(name => !memories.some(memory => memory.id === name));

/** A stored text cut at `max` characters, never inside braces. */
export const cutText = (text: string, max: number): string => (text.length > max ? text.slice(0, max).replace(/\{[^{}]*$/, '') : text);

/** Characters a value counts for in the limits of a sign: what it shows, not how it is named. */
const VALUE_WIDTH = 4;
export const textWidth = (line: string) => line.replace(TOKEN, '0'.repeat(VALUE_WIDTH)).length;
/** The line cut at `most` characters, never inside a value. */
export function fitLine(line: string, most: number): string {
  let next = line;
  while (textWidth(next) > most) next = next.replace(/(\{[a-z][a-z0-9-]{0,63}\}|[\s\S])$/, '');
  return next;
}

/** The memories an object of the level shows: a sign with a value in its text, a counter tied to one, a music that follows one or whose tracks wait for some. */
export function shownMemories(entity: { readonly mechanism?: { readonly type: string } | undefined }): string[] {
  const mechanism = entity.mechanism as { readonly type: string; readonly content?: string; readonly text?: string; readonly memory?: string; readonly music?: { readonly follow?: string | undefined; readonly tracks: readonly { readonly flag?: string | undefined }[] } } | undefined;
  if (mechanism?.type === 'count') return mechanism.memory ? [mechanism.memory] : [];
  if (mechanism?.type === 'speaker') return [...new Set([mechanism.music?.follow, ...(mechanism.music?.tracks ?? []).map(track => track.flag)].filter(id => id !== undefined))];
  return mechanism?.type === 'decal' && mechanism.content === 'text' ? textMemories(mechanism.text) : [];
}
