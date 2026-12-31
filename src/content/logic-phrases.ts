import type { LevelLogic, LogicLine, LogicOpen } from './level-logic';
import { sentenceName } from './reaction-names';
import type { Room } from './room';
import { walkSteps, type Step } from './reactions';
import { conditionText, reactionWarnings, stepText, triggerText } from './reaction-words';

/** ORCH-CLAIR (docs/174): a chain of the level said in one sentence, cut where the eye looks for it. */
export interface LogicPhrase {
  readonly key: string;
  readonly line: LogicLine;
  /** Its name only says this sentence again: nobody wrote it (CHOIX-30). */
  readonly unnamed?: boolean | undefined;
  /** « Quand » (an instant) or « Tant que » (a state that lasts). */
  readonly lead: 'Quand' | 'Tant que';
  readonly when: string;
  readonly only?: string | undefined;
  readonly does: readonly string[];
  /** Actions not said here: the card lists them all. */
  readonly more: number;
  readonly once: boolean;
  readonly warnings: readonly string[];
}
export interface PhraseGroup { readonly id: string; readonly label: string; readonly phrases: readonly LogicPhrase[] }

/** What starts a block: the reactions that call it. */
const CALLED = 'une autre réaction l’appelle';
/** Actions said in the sentence. */
const SAID = 3;

/** The key of the line a check of the level points at. */
export function openKey(open: LogicOpen | undefined): string | undefined {
  return open?.at === 'reaction' || open?.at === 'memory' ? `${open.at}:${open.id}` : open?.at === 'rule' ? `rule:${open.to}/${open.input}` : undefined;
}

/** What to look at on each chain: the checks of the reactions and those seen across ateliers. */
export function phraseWarnings(room: Room, logic: LevelLogic): ReadonlyMap<string, readonly string[]> {
  const found = new Map<string, string[]>();
  const add = (key: string | undefined, text: string) => {
    if (key === undefined) return;
    const list = found.get(key) ?? [];
    if (!list.includes(text)) list.push(text);
    found.set(key, list);
  };
  for (const item of reactionWarnings(room, () => logic.sent)) add(item.reaction === undefined ? undefined : `reaction:${item.reaction}`, item.text);
  for (const item of logic.warnings) add(openKey(item.open), item.text);
  return found;
}

export function logicPhrase(room: Room, line: LogicLine, warnings: readonly string[] = []): LogicPhrase | undefined {
  const key = `${line.system}:${line.key}`;
  if (line.system === 'rule') return { key, line, lead: 'Tant que', when: line.detail.replace(/^tant que /i, ''), does: [line.label], more: 0, once: false, warnings };
  const reaction = line.system === 'reaction' ? room.reactions?.find(item => item.id === line.key) : undefined;
  if (!reaction) return undefined;
  return {
    key, line, unnamed: reaction.label === sentenceName(room, reaction), lead: 'Quand',
    when: reaction.when.map(trigger => triggerText(room, trigger)).join(', ou quand ') || CALLED,
    only: reaction.if && conditionText(room, reaction.if),
    does: reaction.do.slice(0, SAID).map(step => stepText(room, step)),
    more: Math.max(0, reaction.do.length - SAID),
    once: reaction.once === true, warnings,
  };
}

/**
 * The chains by room of the plan, in the order of the plan. Each is said once, in the room of what
 * starts it (else of the first object it names); a chain without object is of the whole level.
 */
export function phraseGroups(room: Room, lines: readonly LogicLine[], pieces: readonly { readonly id: string; readonly label: string }[], pieceOf: (entity: string) => string | undefined,
  warnings: ReadonlyMap<string, readonly string[]> = new Map()): PhraseGroup[] {
  const groups = new Map<string, LogicPhrase[]>([...pieces.map(piece => [piece.id, []] as [string, LogicPhrase[]]), ['', []]]);
  for (const line of lines) {
    const phrase = logicPhrase(room, line, warnings.get(`${line.system}:${line.key}`));
    if (!phrase) continue;
    const objects = [...line.objects].filter(([id]) => pieceOf(id) !== undefined);
    const home = (objects.find(([, roles]) => roles.has('listens')) ?? objects[0])?.[0];
    groups.get(home === undefined ? '' : pieceOf(home)!)?.push(phrase);
  }
  return [...groups].filter(([, phrases]) => phrases.length).map(([id, phrases]) => ({ id, label: id ? pieces.find(piece => piece.id === id)!.label : pieces.length ? 'Tout le niveau' : 'Réactions du niveau', phrases }));
}

/** What a sentence does with an object it names: starts from it, waits for its state, or acts on it. */
export type PhraseRole = 'when' | 'only' | 'does';

/** The clips a reaction plays, wherever they are said (branches and blocks included). */
function clipsPlayed(value: unknown, found = new Set<string>()): Set<string> {
  if (Array.isArray(value)) for (const item of value) clipsPlayed(item, found);
  else if (value && typeof value === 'object') {
    const step = value as Record<string, unknown>;
    if ((step.do === 'play' || step.do === 'resume' || step.do === 'rewind') && typeof step.clip === 'string') found.add(step.clip);
    for (const inner of Object.values(step)) clipsPlayed(inner, found);
  }
  return found;
}

/** What the view can light: a line of the logic, or objects named apart from any (a node of the « Schéma »). */
export type SpokenLine = Pick<LogicLine, 'key' | 'objects'> & { readonly system: string };

/**
 * ORCH-ÉCLAIR (docs/174): the objects of the level a line speaks of, each with one role, in the order
 * « Quand », « seulement si », « → ». An animation it plays stands for the objects that move. Blocks
 * set backstage and memories have no place in the view.
 */
export function phraseObjects(room: Room, line: SpokenLine): ReadonlyMap<string, PhraseRole> {
  const placed = new Set(room.entities.filter(item => !item.backstage).map(item => item.id));
  const roles = new Map<string, PhraseRole>();
  const add = (id: string, role: PhraseRole) => { if (placed.has(id) && !roles.has(id)) roles.set(id, role); };
  for (const [id, does] of line.objects) if (does.has('listens')) add(id, 'when');
  for (const [id, does] of line.objects) if (does.has('reads') && !does.has('commands')) add(id, 'only');
  for (const [id, does] of line.objects) if (does.has('commands')) add(id, 'does');
  const reaction = line.system === 'reaction' ? room.reactions?.find(item => item.id === line.key) : undefined;
  if (reaction) for (const id of clipsPlayed(reaction.do)) {
    for (const track of room.animations?.clips.find(clip => clip.id === id)?.tracks ?? []) if ('targets' in track) for (const target of track.targets) add(target, 'does');
  }
  return roles;
}

/**
 * ORCH-GLOBAL (docs/239): the sentences of a room that belong together, one card on arrival. `id` is
 * stable from one edit to the next: the puzzle's name, or the object the sentences turn around.
 */
export interface PhraseStory {
  readonly id: string;
  readonly label: string;
  readonly phrases: readonly LogicPhrase[];
  /** What starts it and what it does, each once, in the order of the sentences. */
  readonly starts: readonly string[];
  readonly effects: readonly string[];
}
export const capital = (text: string) => text.replace(/^./u, first => first.toUpperCase());
/** A name or a step in the few words of a card: no quotes, no note in brackets, cut at a word. */
function brief(text: string): string {
  const said = capital(text.replace(/[«»]\s?/g, '').replace(/\s*\([^()]*\)/g, '').replace(/\s+/g, ' ').trim() || text);
  return said.length <= 40 ? said : said.slice(0, 40).replace(/[\s,;:.…]+\S*$/, '') + '…';
}

/** Steps that say when, not what: a card names what comes after them. */
const QUIET: ReadonlySet<string> = new Set(['wait', 'wait-until', 'wait-clip', 'if', 'repeat', 'choose']);

/** The story of what stands alone. */
export const LONE_STORY = 'alone';

/**
 * The stories of a room: the author's puzzles first (the `group` of their reactions), with the links
 * that share their objects; then what turns around one object; what stands alone comes last, together.
 */
export function phraseStories(room: Room, phrases: readonly LogicPhrase[]): PhraseStory[] {
  const names = new Map(room.entities.map(item => [item.id, item.label]));
  const short = (id: string) => names.get(id)!.split(' · ')[0]!;
  // « Zone · stockage » is cut to « Zone » only when no other object is called so.
  const uses = new Map<string, number>();
  for (const id of names.keys()) uses.set(short(id), (uses.get(short(id)) ?? 0) + 1);
  const said = (id: string) => brief(uses.get(short(id)) === 1 ? short(id) : names.get(id)!);
  const objects = (phrase: LogicPhrase) => [...phrase.line.objects.keys()].filter(id => names.has(id));
  const written = new Map<string, LogicPhrase[]>();
  let loose: LogicPhrase[][] = [];
  for (const phrase of phrases) {
    const { line } = phrase;
    if (line.system === 'reaction' && line.group) { written.set(line.group, [...written.get(line.group) ?? [], phrase]); continue; }
    // Sentences that name a same object are joined, and join what was apart until now.
    const mine = new Set(objects(phrase));
    const joined = loose.filter(part => part.some(item => objects(item).some(id => mine.has(id))));
    loose = [...loose.filter(part => !joined.includes(part)), [...joined.flat(), phrase]];
  }
  const found: { id: string; label: string; phrases: LogicPhrase[] }[] = [...written].map(([name, list]) => ({ id: 'group:' + name, label: name, phrases: list }));
  const puzzles = found.map(story => ({ story, objects: new Set(story.phrases.flatMap(objects)), size: story.phrases.length }));
  const alone: LogicPhrase[] = [];
  for (const part of loose) {
    const counts = new Map<string, number>();
    for (const phrase of part) for (const id of objects(phrase)) counts.set(id, (counts.get(id) ?? 0) + 1);
    const shared = (puzzle: typeof puzzles[number]) => [...counts.keys()].filter(id => puzzle.objects.has(id)).length;
    const home = puzzles.filter(shared).sort((a, b) => shared(b) - shared(a) || b.size - a.size)[0];
    const [main] = [...counts].sort((a, b) => b[1] - a[1])[0] ?? [];
    if (home) home.story.phrases.push(...part);
    else if (part.length > 1 && main !== undefined) found.push({ id: 'object:' + main, label: names.get(main)!, phrases: part });
    else alone.push(...part);
  }
  const stories = found.filter(story => story.phrases.length > 1);
  alone.unshift(...found.filter(story => story.phrases.length === 1).flatMap(story => story.phrases));
  if (alone.length) stories.push({ id: LONE_STORY, label: stories.length ? 'Autres' : 'Réactions', phrases: alone });
  const order = new Map(phrases.map((phrase, index) => [phrase, index]));
  return stories.map(story => {
    const list = story.phrases.sort((a, b) => order.get(a)! - order.get(b)!);
    const starts = new Set<string>(), objectsDone = new Set<string>(), others = new Set<string>();
    let messages = 0;
    for (const phrase of list) {
      const roles = [...phraseObjects(room, phrase.line)];
      const named = (role: PhraseRole) => roles.filter(item => item[1] === role).map(([id]) => said(id));
      const from = named('when'), to = named('does');
      for (const text of from.length ? from : [brief(phrase.when)]) starts.add(text);
      for (const text of to) objectsDone.add(text);
      const says = phrase.does.filter(text => text.startsWith('Afficher « ')).length;
      messages += says;
      // Neither an object nor a message: the first thing it does, a wait or a test only when there is nothing else.
      if (!to.length && !says) {
        const steps: Step[] = [...walkSteps(room.reactions?.find(item => phrase.line.system === 'reaction' && item.id === phrase.line.key)?.do ?? [])].map(item => item.step);
        const step = steps.find(item => !QUIET.has(item.do));
        others.add(brief(step ? stepText(room, step) : phrase.does[0] ?? ''));
      }
    }
    // A block called by the others starts nothing by itself.
    if (starts.size > 1) starts.delete(capital(CALLED));
    const effects = [...objectsDone, ...messages ? [`${messages} message${messages > 1 ? 's' : ''}`] : [], ...others].filter(Boolean);
    return { ...story, phrases: list, starts: [...starts], effects };
  });
}
