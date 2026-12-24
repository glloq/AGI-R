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
