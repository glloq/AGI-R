import { affectionTone, type ZiaMood } from '../zia';
import { aiCast, type AiCastId } from '../ai-cast';
import type { TalkLines, ZiaTalk, ZiaWordFamily } from '../zia-keywords';
import { ZIA_WORD_FAMILIES } from './families';

/**
 * The base of conversation of the AIs (lot REPLIQUES-1, docs/192, ADR 0264): what each of them
 * answers, in her own voice and in the tone of the moment, to eighty subjects a player may bring up.
 * The level switches it on for an AI (`ziaKeywords.talk`), drops or rewrites subjects; its own
 * keywords always answer first. The words of each AI are in her own file, loaded by the game only
 * when a level uses them (`runtime/families.ts`).
 */

/** The tones of her lines: which one answers depends on her mood and her affection. */
export const TALK_TONES = {
  warm: 'calme ou contente',
  teasing: 'taquine ou curieuse',
  low: 'fâchée, vexée ou froide',
  close: 'très attachée à R-01',
  again: 'à partir de la 3e fois',
} as const satisfies Record<keyof TalkLines, string>;
export type TalkTone = keyof typeof TALK_TONES;

export interface TalkVoice {
  /** How much her affection moves, compared with ZIA's (1). */
  readonly heart: number;
  /** The mood she takes when pleased. */
  readonly pleased: ZiaMood;
  /** The words that solve each of her riddles, in the order of the lines of `devinette` and `devinette-rate`. */
  readonly riddles: readonly (readonly string[])[];
  readonly lines: Readonly<Record<TalkTheme, TalkLines & { readonly warm: readonly string[] }>>;
}

interface Rule {
  /** The mood it puts her in (`pleased`: her own way of being pleased; absent: unchanged). */
  readonly mood?: ZiaMood | 'pleased';
  /** How much it moves her affection. */
  readonly by?: number;
  /** It brings her out of a sulk. */
  readonly soothes?: true;
  /** Heard before (1) or after (−1) the other subjects of the same sentence. */
  readonly weight?: 1 | -1;
}

/** What each subject does to her. The ids are those of the families of words, then the answers with no family of their own. */
export const TALK_RULES = {
  'salut': { mood: 'pleased', weight: -1 },
  'ca-va': { mood: 'pleased', by: 2 },
  'allo': { mood: 'curious', weight: -1 },
  'au-revoir': { mood: 'neutral', weight: -1 },
  'merci': { mood: 'pleased', by: 5, weight: 1 },
  'excuse': { mood: 'neutral', by: 2, soothes: true, weight: 1 },
  'compliment': { mood: 'proud', by: 5, soothes: true },
  'affection': { mood: 'happy', by: 5, soothes: true, weight: 1 },
  'insulte': { mood: 'angry', by: -10, weight: 1 },
  'menace': { mood: 'concerned', by: -5, weight: 1 },
  'question-zia': { mood: 'proud' },
  'capacites': { mood: 'proud' },
  'vie-ia': { mood: 'curious', by: 1 },
  'autres-ia': { mood: 'mischief' },
  'big-z': { mood: 'concerned' },
  'robot': { mood: 'curious' },
  'usine': { mood: 'neutral' },
  'travail': { mood: 'neutral' },
  'porte': {},
  'code': { mood: 'mischief' },
  'chemin': {},
  'lumiere': {},
  'machines': { mood: 'curious' },
  'panne': { mood: 'concerned' },
  'batterie': { mood: 'concerned' },
  'aide': { mood: 'curious' },
  'aide-oui': { mood: 'pleased' },
  'aide-non': { mood: 'neutral' },
  'oui': { weight: -1 },
  'non': { weight: -1 },
  'rire': { mood: 'happy', by: 2, weight: -1 },
  'blague': { mood: 'mischief', by: 1 },
  'jeu': { mood: 'mischief' },
  'musique': { mood: 'happy' },
  'ennui': { mood: 'curious' },
  'ennui-oui': { mood: 'mischief' },
  'ennui-non': { mood: 'neutral' },
  'peur': { mood: 'concerned', by: 1 },
  'tristesse': { mood: 'concerned', by: 2 },
  'colere': { mood: 'concerned' },
  'joie': { mood: 'happy', by: 2 },
  'echec': { mood: 'concerned' },
  'pourquoi': { mood: 'curious', weight: -1 },
  'temps': { mood: 'neutral' },
  'manger': { mood: 'mischief' },
  'sommeil': { mood: 'sleepy' },
  'chute': { mood: 'concerned' },
  'secret': { mood: 'mischief' },
  'dehors': { mood: 'curious' },
  'animaux': { mood: 'happy' },
  'ennemi': { mood: 'concerned' },
  'attente': { weight: -1 },
  'fete': { mood: 'happy', by: 3 },
  'repete': { mood: 'mischief', weight: -1 },
  // REPLIQUES-3: what goes on after a question, a joke, a story of hers…
  'ca-va-bien': { mood: 'pleased', by: 2 },
  'ca-va-mal': { mood: 'concerned', by: 2 },
  'blague-rire': { mood: 'happy', by: 3 },
  'blague-bide': { mood: 'mischief' },
  'histoire-suite': { mood: 'curious' },
  'secret-oui': { mood: 'mischief', by: 2 },
  'secret-non': { mood: 'neutral' },
  'devinette-juste': { mood: 'pleased', by: 3 },
  'devinette-rate': { mood: 'mischief' },
  // … and more to talk about.
  'devinette': { mood: 'mischief', by: 1 },
  'histoire': { mood: 'curious', by: 1 },
  'reve': { mood: 'sleepy' },
  'confiance': { mood: 'curious' },
  'sais-pas': { mood: 'curious', weight: -1 },
  'photo': { mood: 'happy' },
  'couleur': { mood: 'happy' },
  'calcul': { mood: 'curious' },
  'vitesse': { mood: 'mischief' },
  'bruit': { mood: 'curious' },
  'chaleur': { mood: 'neutral' },
  'eau': { mood: 'concerned' },
  'menage': { mood: 'neutral' },
  'avis': { mood: 'curious', by: 1 },
  'ou-es-tu': { mood: 'curious' },
  'suite': { weight: -1 },
  'chance': { mood: 'pleased', by: 1 },
  'promesse': { mood: 'happy', by: 2 },
  'savoir': { mood: 'proud', by: 1 },
  'oubli': { mood: 'concerned', by: 1 },
  'plait': { mood: 'pleased', by: 1, weight: -1 },
  'ordre': { mood: 'mischief' },
  'langue': { mood: 'mischief' },
  'sport': { mood: 'happy' },
  'liberte': { mood: 'curious' },
  'bizarre': { mood: 'mischief' },
  'jalousie': { mood: 'mischief', by: -1 },
  'question': { mood: 'curious' },
  'autre': {},
} as const satisfies Record<string, Rule>;
export type TalkTheme = keyof typeof TALK_RULES;
export const talkThemes = Object.keys(TALK_RULES) as TalkTheme[];
export const ruleOf = (theme: TalkTheme): Rule => TALK_RULES[theme];
/** Subjects that say she did not understand. */
export const isLost = (theme: TalkTheme) => theme === 'autre' || theme === 'question';
/** Subjects any other one goes before: a greeting, a « oui ». */
export const isSmall = (theme: TalkTheme) => (ruleOf(theme).weight ?? 0) < 0;

/** « Oui », « encore », « et après ? »: she goes on. */
const AGAIN = (theme: TalkTheme): Readonly<Record<string, TalkTheme>> => ({ oui: theme, suite: theme, repete: theme });
/** Subjects that only answer her own question, just asked: what was asked, then the family heard. */
const FOLLOW_UPS: Readonly<Record<string, Readonly<Record<string, TalkTheme>>>> = {
  'base-aide': { oui: 'aide-oui', non: 'aide-non' },
  'base-ennui': { oui: 'ennui-oui', non: 'ennui-non' },
  'base-ca-va': { oui: 'ca-va-bien', compliment: 'ca-va-bien', joie: 'ca-va-bien', 'ca-va': 'ca-va-bien', non: 'ca-va-mal', sommeil: 'ca-va-mal', tristesse: 'ca-va-mal' },
  'base-ca-va-mal': { oui: 'blague', non: 'ennui-non' },
  'base-blague': { ...AGAIN('blague'), rire: 'blague-rire', compliment: 'blague-rire', ennui: 'blague-bide', insulte: 'blague-bide' },
  'base-blague-rire': AGAIN('blague'),
  'base-ennui-oui': { ...AGAIN('blague'), rire: 'blague-rire', compliment: 'blague-rire', ennui: 'blague-bide', insulte: 'blague-bide' },
  'base-histoire': { ...AGAIN('histoire-suite'), pourquoi: 'histoire-suite' },
  'base-histoire-suite': { ...AGAIN('histoire-suite'), pourquoi: 'histoire-suite' },
  'base-secret': { oui: 'secret-oui', promesse: 'secret-oui', non: 'secret-non' },
  'base-secret-oui': { repete: 'secret-oui' },
  'base-jeu': { oui: 'devinette' },
  'base-devinette': { repete: 'devinette' },
  'base-devinette-juste': AGAIN('devinette'),
  'base-devinette-rate': AGAIN('devinette'),
  'base-savoir': AGAIN('savoir'),
};

/** Names of the subjects without a family of their own, for the Lab. */
const OWN_LABELS: Partial<Record<TalkTheme, string>> = {
  'aide-oui': '… oui, je veux un indice', 'aide-non': '… non, pas d’indice', 'ennui-oui': '… oui, une blague', 'ennui-non': '… non, pas de blague',
  'ca-va-bien': '… je vais bien', 'ca-va-mal': '… je ne vais pas bien', 'blague-rire': '… sa blague fait rire', 'blague-bide': '… sa blague ne fait pas rire',
  'histoire-suite': '… la suite de son histoire', 'secret-oui': '… oui, dis-moi le secret', 'secret-non': '… non, garde ton secret',
  'devinette-juste': '… la bonne réponse', 'devinette-rate': '… une mauvaise réponse',
  'question': 'Une question qu’elle ne comprend pas', 'autre': 'Tout le reste',
};
export const talkLabel = (theme: TalkTheme) => OWN_LABELS[theme] ?? ZIA_WORD_FAMILIES.find(family => family.id === theme)?.label ?? theme;

/** What the engine needs to know of the words: where a word or a phrase starts, or −1. */
type Find = (tokens: readonly string[], word: string) => number;

/** Said of the other: « pas nul » is kind, « pas drôle » is not. */
const OPPOSITE: Partial<Record<TalkTheme, TalkTheme>> = {
  insulte: 'compliment', compliment: 'insulte', affection: 'insulte', rire: 'insulte',
  joie: 'echec', peur: 'joie', tristesse: 'joie', colere: 'joie',
};
const FILLERS = new Set(['si', 'tres', 'trop', 'vraiment', 'aussi', 'du', 'tout', 'une', 'un', 'le', 'la']);
function denied(tokens: readonly string[], at: number, length: number) {
  if (tokens[at + length] === 'pas') return true;
  let before = at - 1;
  while (before >= 0 && FILLERS.has(tokens[before]!)) before--;
  return tokens[before] === 'pas';
}

/** The subject of a sentence: the longest phrase recognised, feelings before facts, « bonjour » and « oui » last. */
function subject(who: AiCastId, tokens: readonly string[], families: readonly ZiaWordFamily[], known: (theme: TalkTheme) => boolean, find: Find) {
  const own = aiCast[who].name.toLowerCase();
  const others = tokens.filter(token => token !== own);
  // Her own name alone calls her; in a sentence, it says nothing of the subject.
  if (!others.length) return known('allo') ? 'allo' : undefined;
  let best: TalkTheme | undefined;
  let score = 0;
  for (const { id, words } of families) {
    if (!(id in TALK_RULES)) continue;
    for (const word of words) {
      // « ZIA » among the questions about herself is for ZIA alone, and she was named above.
      if (id === 'question-zia' && word === 'zia') continue;
      const at = find(others, word);
      if (at < 0) continue;
      const theme = denied(others, at, word.split(' ').length) ? OPPOSITE[id as TalkTheme] ?? id as TalkTheme : id as TalkTheme;
      if (!known(theme)) continue;
      const value = word.split(' ').length * 100 + word.length + (ruleOf(theme).weight ?? 0) * 150;
      if (!best || value > score) { best = theme; score = value; }
    }
  }
  return best;
}

export interface TalkAnswer {
  readonly theme: TalkTheme;
  readonly text: string;
  readonly mood?: ZiaMood;
  readonly affection?: number;
}

/** The lines a subject may answer with now: the level's own for that tone, hers, and which tone it is. */
export function talkLines(voice: TalkVoice, talk: ZiaTalk, theme: TalkTheme, tone: TalkTone): readonly string[] | undefined {
  return talk.lines?.[theme]?.[tone] ?? voice.lines[theme][tone];
}

function toneOf(mood: ZiaMood, affection: number, count: number, has: (tone: TalkTone) => boolean): TalkTone {
  const felt = affectionTone(affection, mood);
  const order: TalkTone[] = mood === 'angry' || mood === 'sulky' || felt === 'sulky' ? ['low']
    : [...(count >= 2 ? ['again' as const] : []), ...(affection >= 70 ? ['close' as const] : []), ...(mood === 'mischief' || mood === 'curious' ? ['teasing' as const] : [])];
  return order.find(has) ?? 'warm';
}

export interface TalkState {
  readonly mood: ZiaMood;
  readonly affection: number;
  /** How many times each subject was answered (`base-<subject>`). */
  readonly heard: Readonly<Record<string, number>>;
  /** What answered last. */
  readonly last?: string | undefined;
}

/** What the sentence means after what she just said, if anything: the subject recognised first, then any word heard. */
function follows(typed: string, found: TalkTheme | undefined, last: string | undefined, known: (theme: TalkTheme) => boolean, heard: (id: string) => boolean): TalkTheme | undefined {
  const after = FOLLOW_UPS[last ?? ''];
  // A real insult or a threat answers nothing; « pas drôle », read as an insult without its words, does.
  if (!after || found === 'menace' || (found === 'insulte' && heard('insulte'))) return undefined;
  // The same question back (« Ça va ? ») is no answer to it.
  if (typed.includes('?') && `base-${found}` === last) return undefined;
  const first = found && after[found];
  if (first && known(first)) return first;
  return Object.entries(after).reverse().find(([id, theme]) => known(theme) && heard(id))?.[1];
}

/** Which of her riddles was asked last. */
const asked = (state: TalkState) => Math.max(0, (state.heard['base-devinette'] ?? 0) - 1);
const GIVES_UP = new Set<TalkTheme>(['sais-pas', 'aide', 'oui', 'non', 'pourquoi']);
/** Just after a riddle: solved, or a wrong guess (a word or two, « je ne sais pas »). Lines rewritten by the level are not judged. */
function riddle(voice: TalkVoice, talk: ZiaTalk, tokens: readonly string[], found: TalkTheme | undefined, state: TalkState, find: Find): TalkTheme | undefined {
  if (state.last !== 'base-devinette' || talk.lines?.devinette?.warm) return undefined;
  if (voice.riddles[asked(state) % voice.riddles.length]!.some(word => find(tokens, word) >= 0)) return 'devinette-juste';
  if (!found || GIVES_UP.has(found)) return 'devinette-rate';
  // A guess may be a word she knows (« une porte »): not when it asks for the next one, nor says something to her.
  return tokens.length <= 2 && !ruleOf(found).by && !isSmall(found) ? 'devinette-rate' : undefined;
}

/**
 * Her answer from her base: always one (« Tout le reste » when no subject is recognised). Pure and
 * deterministic; the same subject twice never gives the same line twice in a row when it has several.
 */
export function answerBase(who: AiCastId, voice: TalkVoice, talk: ZiaTalk, typed: string, tokens: readonly string[], families: readonly ZiaWordFamily[], state: TalkState, find: Find): TalkAnswer {
  const known = (theme: TalkTheme) => !talk.off?.includes(theme);
  const heard = (id: string) => families.find(family => family.id === id)?.words.some(word => find(tokens, word) >= 0) ?? false;
  const found = subject(who, tokens, families, known, find);
  const guess = riddle(voice, talk, tokens, found, state, find);
  const theme = (guess && known(guess) ? guess : undefined) ?? follows(typed, found, state.last, known, heard)
    ?? found ?? (typed.includes('?') && known('question') ? 'question' : 'autre');
  const rule = ruleOf(theme);
  const count = state.heard[`base-${theme}`] ?? 0;
  // The third insult and she sulks, until something kind.
  const sulks = theme === 'insulte' && count >= 2;
  const sulking = state.mood === 'sulky';
  const tone = sulks ? 'again' : toneOf(state.mood, state.affection, count, item => (talkLines(voice, talk, theme, item)?.length ?? 0) > 0);
  const lines = talkLines(voice, talk, theme, tone) ?? voice.lines[theme].warm;
  // Forgiving weighs more when there was something to forgive.
  const by = theme === 'excuse' && (sulking || state.affection <= 40) ? 15 : rule.by ?? 0;
  const moved = Math.round(by * voice.heart);
  // Sulky, she stays so until something kind; angry, she calms down as soon as one speaks of something else.
  const mood = sulks ? 'sulky' : sulking && !rule.soothes ? undefined
    : state.mood === 'angry' && !rule.soothes && moved >= 0 ? 'neutral' : rule.mood === 'pleased' ? voice.pleased : rule.mood;
  // The solution of the riddle just asked, not of the next one.
  const at = guess === 'devinette-rate' && theme === guess ? asked(state) : count;
  return { theme, text: lines[at % lines.length]!, ...(mood ? { mood } : {}), ...(moved ? { affection: moved } : {}) };
}
