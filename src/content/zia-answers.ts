import { termHolds, type Term, type TermReader } from './reactions';
import { ZIA_AFFECTION_START, ZIA_INTENTS, type ZiaMood } from './zia';
import type { AiCastId } from './ai-cast';
import type { DialogueNode } from './dialogues';
import { answerBase, isLost, isSmall, type TalkTheme, type TalkVoice } from './talk/base';
import { ZIA_WORD_FAMILIES } from './talk/families';
import type { mend as Mend } from './talk/typos';
import { entriesOf, type KeywordMatch, type ZiaKeyword, type ZiaKeywords, type ZiaWordFamily } from './zia-keywords';

/**
 * How the AIs answer what the player writes (ZA-3 to ZA-8): families of words, choice of an entry,
 * her line. Apart from the schema (`zia-keywords.ts`), which every level reads: the game loads this
 * with the family « IA » only (lot OPTIM-5, docs/153).
 */

const MATCH_RANK: Record<KeywordMatch, number> = { code: 3, order: 2, all: 2, any: 1, anything: 0 };

export const ZIA_FALLBACK = 'Je n’ai pas compris. Essaie avec d’autres mots.';
const FALLBACKS = [ZIA_FALLBACK, 'Hein ? Reformule, R-01.', 'Mes circuits n’ont pas saisi.'];
/** Lot ALL-IA: what each other AI says by default when nothing she knows fits, in her voice. */
export const CAST_FALLBACKS: Readonly<Record<Exclude<AiCastId, 'zia'>, string>> = {
  noir: 'Message incompréhensible. Reformule, R-01.',
  bleu: 'Hein ? Ça a grésillé, répète voir.',
  gris: 'Donnée illisible.',
  roux: 'Hein ? Je n’ai rien compris, mais on fonce ?',
};

/** The author's own line for `who` when nothing fits. */
export const ownFallback = (keywords: ZiaKeywords | undefined, who: AiCastId) => (who === 'zia' ? keywords?.fallback : keywords?.fallbacks?.[who]);

/** Lot ALL-IA: what `who` says when none of her entries fits. */
export function fallbackOf(keywords: ZiaKeywords | undefined, who: AiCastId, seq: number) {
  if (who !== 'zia') return ownFallback(keywords, who) ?? CAST_FALLBACKS[who];
  return ownFallback(keywords, who) ?? FALLBACKS[pickIndex(seq, FALLBACKS.length)]!;
}

/** Lower case, accents and punctuation removed, single spaces. */
export function normalizeWords(text: string) {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/[^a-z0-9*]+/g, ' ').trim();
}

const tokensOf = (text: string) => normalizeWords(text).split(' ').filter(Boolean);

/** A word without a usual French or English ending (plural, feminine), for tolerant matching. */
const stem = (token: string) => (token.length > 3 ? token.replace(/(es|s|x|e)$/, '') : token);

/** Where `word` starts in `tokens` from `from`, or -1 (phrases, `mot*` prefixes, endings tolerated). */
function find(tokens: readonly string[], word: string, from = 0): number {
  const parts = normalizeWords(word).split(' ').filter(Boolean);
  if (!parts.length) return -1;
  const same = (token: string, part: string) => part.endsWith('*') ? part.length > 1 && token.startsWith(part.slice(0, -1)) : token === part || stem(token) === stem(part);
  for (let at = from; at + parts.length <= tokens.length; at++) if (parts.every((part, index) => same(tokens[at + index]!, part))) return at;
  return -1;
}

/** Every family the level may use: the built-in ones, then its own (a built-in id is extended). */
export function wordFamilies(keywords: ZiaKeywords | undefined): ZiaWordFamily[] {
  const own = keywords?.families ?? [];
  const merged = ZIA_WORD_FAMILIES.map(family => {
    const extra = own.find(item => item.id === family.id);
    return extra ? { ...family, words: [...family.words, ...extra.words] } : family;
  });
  return [...merged, ...own.filter(item => !ZIA_WORD_FAMILIES.some(family => family.id === item.id))];
}

/** Which families the text holds a word of. */
export function familiesIn(typed: string, families: readonly ZiaWordFamily[]): string[] {
  const tokens = normalizeWords(typed).split(' ').filter(Boolean);
  return families.filter(family => family.words.some(item => find(tokens, item) >= 0)).map(family => family.id);
}

/** Whether an entry's words (and families) fit the text, without its condition. */
export function keywordFits(entry: ZiaKeyword, typed: string, families: readonly ZiaWordFamily[] = ZIA_WORD_FAMILIES): boolean {
  const clean = normalizeWords(typed);
  const tokens = clean.split(' ').filter(Boolean);
  if (!tokens.length) return false;
  const match = entry.match ?? 'any';
  if (match === 'anything') return true;
  if (match === 'code') return entry.words.some(item => normalizeWords(item) === clean);
  const family = (id: string) => families.find(item => item.id === id)?.words.some(item => find(tokens, item) >= 0) ?? false;
  const familyIds = entry.families ?? [];
  if (match === 'any') return entry.words.some(item => find(tokens, item) >= 0) || familyIds.some(family);
  if (!familyIds.every(family)) return false;
  if (match === 'all') return entry.words.every(item => find(tokens, item) >= 0);
  let from = 0;
  for (const item of entry.words) {
    const at = find(tokens, item, from);
    if (at < 0) return false;
    from = at + normalizeWords(item).split(' ').length;
  }
  return true;
}

/**
 * ZN-1: the group of words the player's text falls in (its index, -1: « autre chose »): the first
 * that fits, capitals, accents, punctuation and plurals put aside.
 */
export function heardOut(node: Extract<DialogueNode, { kind: 'typed' }>, text: string, families: readonly ZiaWordFamily[], mend?: typeof Mend) {
  const out = (read: string) => node.outs.findIndex(({ words, families: ids, match }) => (words.length || ids?.length)
    && keywordFits({ id: 'x', words, ...(ids ? { families: ids } : {}), ...(match ? { match } : {}) }, read, families));
  const at = out(text);
  if (at >= 0 || !mend) return at;
  const read = mend(tokensOf(text), families, node.outs.filter(item => item.match !== 'code').flatMap(item => item.words.map(normalizeWords)));
  const guessed = read ? out(read.join(' ')) : -1;
  // A code is never guessed.
  return node.outs[guessed]?.match === 'code' ? -1 : guessed;
}

/** The first entry whose words fit the text (ZA-3 order only, conditions not read). */
export function matchKeyword(entries: readonly ZiaKeyword[], typed: string, families?: readonly ZiaWordFamily[]): ZiaKeyword | undefined {
  return chooseKeyword(entries, typed, families);
}

/** States read without a game: nothing on, her first mood and affection. */
const QUIET_READER: TermReader = { signal: () => undefined, memory: () => undefined, declared: () => undefined, clip: () => undefined };

/** How precise an entry is: a follow-up of her last answer first, then a code, all words, one word. */
const rank = (entry: ZiaKeyword) => MATCH_RANK[entry.match ?? 'any'] + (entry.after ? 10 : 0);

/**
 * The entry that answers: the most precise among those that fit and whose condition holds; a
 * follow-up (`after`) only right after that keyword answered (`last`).
 */
export function chooseKeyword(entries: readonly ZiaKeyword[], typed: string, families: readonly ZiaWordFamily[] = ZIA_WORD_FAMILIES, holds: (term: Term) => boolean = term => termHolds(term, QUIET_READER), last?: string) {
  let best: ZiaKeyword | undefined;
  for (const entry of entries) {
    if (best && rank(entry) <= rank(best)) continue;
    if (entry.after !== undefined && entry.after !== last) continue;
    if (keywordFits(entry, typed, families) && (!entry.if || holds(entry.if))) best = entry;
  }
  return best;
}

/** What ZIA keeps of a conversation (sent with her state, so she stays coherent after a save). */
export interface KeywordMemory {
  /** How many times each entry answered, and each family was heard (`#id`). */
  heard: Readonly<Record<string, number>>;
  /** A running count, for her random picks (deterministic). */
  seq: number;
  /** ZA-7: the keyword that answered last (absent after « je n'ai pas compris »). */
  last?: string | undefined;
}

export interface KeywordAnswer {
  entry?: ZiaKeyword;
  /** Her line: written words, or one of her meanings. */
  text?: string;
  say?: string;
  mood?: ZiaMood;
  affection?: number;
  send?: string;
  /** REPLIQUES-1: the subject of her base of conversation that answered, when no entry did. */
  theme?: TalkTheme;
  /** REPLIQUES-2: the words she understood, when they are not those written. */
  read?: string;
  /** The counters to add one to (the entry and the families heard). */
  heard: string[];
}

/**
 * ZA-8: words that change in her lines: {fois} how many times this keyword answered (this one
 * included), {joueur} what the player wrote, {affection} her affection. Unknown names stay as written.
 */
export const LINE_FIELDS = { fois: 'nombre de fois (celle-ci comprise)', joueur: 'ce que le joueur a écrit', affection: 'son affection (0 à 100)' } as const;
export function fillLine(line: string, values: { fois?: number; joueur?: string; affection?: number | undefined }) {
  return line.replace(/\{(fois|joueur|affection)\}/g, (all, name: keyof typeof LINE_FIELDS) => {
    const value = values[name];
    // The player's own braces never name a memory (VALEURS-2).
    return value === undefined ? all : String(value).replace(/[{}]/g, '').slice(0, 60);
  }).slice(0, 200);
}

const pickIndex = (seed: number, count: number) => ((Math.imul(seed + 1, 2654435761) >>> 0) % 2147483647) % count;

/**
 * ZA-6: her whole answer to what the player wrote, read from the level's keywords, her conversation
 * so far and the states (`reader`, the one Orchestrer reads; `ziaHeard` is answered from `memory`).
 * Pure: the game and the atelier's « Essayer » both call it. With `mend` (a level with a base of
 * conversation), what says nothing as written is read again without its slips; a code never is.
 */
export function answerTyped(keywords: ZiaKeywords | undefined, typed: string, memory: KeywordMemory, reader?: TermReader, who: AiCastId = 'zia', voice?: TalkVoice, mend?: typeof Mend): KeywordAnswer {
  const families = wordFamilies(keywords);
  // Lot ALL-IA: `memory` is the conversation with `who`; her counters answer for her.
  const read: TermReader = { ...(reader ?? QUIET_READER), ziaHeard: (id: string, of?: AiCastId) => (of ?? 'zia') === who ? memory.heard[id] ?? 0 : reader?.ziaHeard?.(id, of) ?? 0 };
  const entries = entriesOf(keywords, who);
  const choose = (text: string, among = entries) => chooseKeyword(among, text, families, term => termHolds(term, read), memory.last);
  const written = choose(typed);
  // REPLIQUES-1: then her base of conversation; the author's « n'importe quoi » and default line come before her « pas compris ».
  const talk = keywords?.talk?.[who];
  const chat = (tokens: readonly string[]) => (voice && talk ? answerBase(who, voice, talk, typed, tokens, families, {
    mood: reader?.ziaMood?.(who) ?? 'neutral', affection: reader?.ziaAffection?.(who) ?? ZIA_AFFECTION_START, heard: memory.heard, last: memory.last,
  }, find) : undefined);
  const vague = !written || written.match === 'anything';
  let entry = written;
  let base = vague ? chat(tokensOf(typed)) : undefined;
  let understood: string | undefined;
  const guess = vague && mend ? mend(tokensOf(typed), families, entries.filter(item => item.match !== 'code').flatMap(item => item.words.map(normalizeWords))) : undefined;
  if (guess) {
    const text = guess.join(' ');
    const meant = choose(text, entries.filter(item => item.match !== 'code' && item.match !== 'anything'));
    const said = meant ? undefined : chat(guess);
    // « Bonjour, une balgue »: the greeting alone was clear, the joke is what matters.
    if (meant || (said && !isLost(said.theme) && (!base || isLost(base.theme) || isSmall(base.theme)))) {
      entry = meant ?? written;
      base = said;
      understood = text;
    }
  }
  const heardFamilies = familiesIn(understood ?? typed, families).map(id => `#${id}`);
  const seen = understood === undefined ? {} : { read: understood };
  const lost = base !== undefined && isLost(base.theme);
  if (base && !(lost && (entry || ownFallback(keywords, who) !== undefined))) {
    const { theme, text, ...effects } = base;
    const id = `base-${theme}`;
    return { ...seen, theme, ...effects, text: fillLine(text, { fois: (memory.heard[id] ?? 0) + 1, joueur: typed.trim(), affection: reader?.ziaAffection?.(who) }), heard: [id, ...heardFamilies] };
  }
  if (!entry) {
    return { text: fallbackOf(keywords, who, memory.seq), heard: heardFamilies };
  }
  const lines = [...(entry.text !== undefined ? [entry.text] : []), ...(entry.replies ?? [])];
  const count = memory.heard[entry.id] ?? 0;
  const picked = !lines.length ? undefined
    : entry.vary === 'order' ? lines[Math.min(count, lines.length - 1)]
      : lines[pickIndex(memory.seq * 31 + count, lines.length)];
  return {
    ...seen,
    entry,
    ...(picked !== undefined ? { text: fillLine(picked, { fois: count + 1, joueur: typed.trim(), affection: reader?.ziaAffection?.(who) }) } : { say: entry.say! }),
    ...(entry.mood ? { mood: entry.mood } : {}),
    ...(entry.affection ? { affection: entry.affection } : {}),
    ...(entry.send ? { send: entry.send } : {}),
    heard: [entry.id, ...heardFamilies],
  };
}

/** What a follow-up (« oui » to her question) comes after: the entry or the subject that answered, nothing after « pas compris ». */
export const lastOf = (answer: KeywordAnswer) => answer.entry?.id ?? (answer.theme && !isLost(answer.theme) ? `base-${answer.theme}` : undefined);

/** Adds the answer's counters to a conversation memory (a new object). */
export function remember(memory: KeywordMemory, answer: KeywordAnswer): KeywordMemory {
  const heard = { ...memory.heard };
  for (const id of answer.heard) heard[id] = Math.min(999, (heard[id] ?? 0) + 1);
  return { heard, seq: memory.seq + 1, ...(lastOf(answer) ? { last: lastOf(answer)! } : {}) };
}

/** ZA-6: how a counter of `ziaHeard` reads (« la famille Insultes », « le mot-clé merci »). */
export function heardName(keywords: ZiaKeywords | undefined, id: string) {
  if (id.startsWith('#')) {
    const family = wordFamilies(keywords).find(item => item.id === id.slice(1));
    return `les mots de la famille « ${family?.label ?? id.slice(1)} »`;
  }
  return `le mot-clé « ${id} »`;
}

/** The counters a condition may read: the level's entries and every family. */
export function heardChoices(keywords: ZiaKeywords | undefined): [string, string][] {
  return [
    ...(keywords?.entries ?? []).map(entry => [entry.id, `Mot-clé « ${entry.id} »`] as [string, string]),
    ...wordFamilies(keywords).map(family => [`#${family.id}`, `Famille « ${family.label} »`] as [string, string]),
  ];
}

/** Whether an entry's `say` is one of her meanings (the atelier lists those first). */
export const isIntent = (say: string) => say in ZIA_INTENTS;
