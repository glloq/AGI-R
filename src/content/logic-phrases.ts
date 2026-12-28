import type { LevelLogic, LogicLine, LogicOpen } from './level-logic';
import type { Room } from './room';
import { conditionText, reactionWarnings, stepText, triggerText } from './reaction-words';

/** ORCH-CLAIR (docs/174): a chain of the level said in one sentence, cut where the eye looks for it. */
export interface LogicPhrase {
  readonly key: string;
  readonly line: LogicLine;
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
  for (const item of reactionWarnings(room)) add(item.reaction === undefined ? undefined : `reaction:${item.reaction}`, item.text);
  for (const item of logic.warnings) add(openKey(item.open), item.text);
  return found;
}

export function logicPhrase(room: Room, line: LogicLine, warnings: readonly string[] = []): LogicPhrase | undefined {
  const key = `${line.system}:${line.key}`;
  if (line.system === 'rule') return { key, line, lead: 'Tant que', when: line.detail.replace(/^tant que /i, ''), does: [line.label], more: 0, once: false, warnings };
  const reaction = line.system === 'reaction' ? room.reactions?.find(item => item.id === line.key) : undefined;
  if (!reaction) return undefined;
  return {
    key, line, lead: 'Quand',
    when: reaction.when.map(trigger => triggerText(room, trigger)).join(', ou quand ') || 'une autre réaction l’appelle',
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
