import { aiCast, type AiCastId } from './ai-cast';
import { CLERK_CODE, CLERK_DISPLAY, CLERK_REFUSAL, CLERK_TEXT } from './clerk';
import { exitTargets, nodeOuts, speakerOf, type Dialogue, type DialogueNode } from './dialogues';
import { EXIT_ANSWER, EXIT_NOTE } from './exit-words';
import type { LogicOpen } from './level-logic';
import { shownText, storedText, textMemories, textWidth } from './live-text';
import { DEFAULT_SCORE_LINES } from './score-board';
import { innerLists, type Memory, type Step } from './reactions';
import type { Entity, Room } from './room';
import { TALK_TONES, type TalkTone } from './talk/base';

/**
 * TEXTES-2 (docs/231, ADR 0303): every text of a level the player reads or hears, read in one pass
 * from the room, never stored: each one knows its path in the document (where a correction is
 * written) and the place of the Lab that edits what carries it. A field the player never sees (a
 * name for the author, a code to type) is left out; `tests/level-texts.test.ts` walks the schema
 * and fails when a new text field is in neither list. Editor code only: the game never imports it.
 */
export const TEXT_KINDS = {
  talk: 'Dialogues des IA', message: 'Messages', sign: 'Affiches et écrans', object: 'Objets', level: 'Niveau', name: 'Noms d’objets',
} as const;
export type TextKind = keyof typeof TEXT_KINDS;

/** Where a text is edited with what carries it: a line of the level's logic, or a tab of its settings. */
export type TextOpen = LogicOpen | { readonly at: 'tab'; readonly tab: 'general' | 'loading' | 'ghost' | 'browser' } | { readonly at: 'rooms' };
type Path = readonly (string | number)[];

export interface LevelText {
  /** Its path, joined: the same text keeps it while the level keeps its shape. */
  readonly key: string;
  readonly path: Path;
  readonly kind: TextKind;
  /** The object, the reaction or the conversation it belongs to; texts of one `group` follow each other. */
  readonly group: string;
  readonly source: string;
  /** What it is there: « Message », « Réponse 2 », « Indice »… */
  readonly what: string;
  /** As stored: a value of a memory is its identifier between braces (`live-text.ts`). */
  readonly text: string;
  readonly max: number;
  /** Lines the author may write, and the width of each. */
  readonly lines?: { readonly most: number; readonly width: number } | undefined;
  /** A paper: its title on the first line, then its lines. */
  readonly paper?: true;
  /** Capitals and digits only (CLERK's display). */
  readonly display?: true;
  /** The AI who says it. */
  readonly who?: AiCastId | undefined;
  /** The game shows values of memories in it: the Lab offers to insert one. */
  readonly values?: true;
  readonly open: TextOpen;
}

/** Longest texts of the old terminal programs, by field (`terminals.ts`). */
const PROGRAM_TEXTS: Readonly<Record<string, readonly [what: string, max: number]>> = {
  text: ['Texte', 600], failText: ['Mauvaise réponse', 600], timeoutText: ['Sans réponse à temps', 600],
  lockedText: ['Verrouillé', 300], exhaustedText: ['Déjà utilisé', 300], argsText: ['Mauvais mots après la commande', 300],
  description: ['Aide de la commande', 160], usage: ['Mode d’emploi', 80], offText: ['Éteint', 200], refusal: ['Accès refusé', 200],
};
/** Objects whose window shows their name when R-01 uses them (`runtime/affordance.ts`), and speakers. */
const NAMED = new Set(['crank', 'lever', 'selector', 'keypad', 'terminal', 'ai-console', 'speaker']);
const namedInPlay = (entity: Entity) => NAMED.has(entity.mechanism?.type ?? '')
  || (entity.inspect ? entity.inspect.title === undefined : entity.mechanism?.type === 'decal' && entity.mechanism.clue);

/** The nodes of a conversation as it goes: from its start, along its arrows; then those nothing leads to. */
function inReadingOrder(dialogue: Dialogue): DialogueNode[] {
  const byId = new Map(dialogue.nodes.map(node => [node.id, node]));
  const seen = new Set<DialogueNode>();
  const visit = (node: DialogueNode | undefined) => {
    if (!node || seen.has(node)) return;
    seen.add(node);
    for (const out of nodeOuts(node)) for (const id of exitTargets(out)) visit(byId.get(id));
  };
  visit(dialogue.nodes.find(node => node.kind === 'start'));
  for (const node of dialogue.nodes) visit(node);
  return [...seen];
}

const cut = (text: string) => (text.length > 60 ? `${text.slice(0, 59)}…` : text);

export function levelTexts(room: Room): LevelText[] {
  const found: LevelText[] = [];
  type Extra = Partial<Pick<LevelText, 'lines' | 'who' | 'values' | 'display'>>;
  /** The texts of one source; an absent or hidden text is skipped. */
  const from = (kind: TextKind, group: string, source: string, open: TextOpen) => (path: Path, what: string, text: string | false | undefined, max: number, extra: Extra = {}) => {
    if (typeof text === 'string' && text.trim()) found.push({ key: path.join('.'), path, kind, group, source, what, text, max, open, ...extra });
  };

  // ---- What the AIs say -------------------------------------------------------------------------
  (room.dialogues ?? []).forEach((dialogue, index) => {
    for (const node of inReadingOrder(dialogue)) {
      if (node.kind !== 'say' && node.kind !== 'choice' && node.kind !== 'typed') continue;
      const add = from('talk', `dialogue:${dialogue.id}`, dialogue.label, { at: 'dialogue', id: dialogue.id, node: node.id });
      const at = ['dialogues', index, 'nodes', dialogue.nodes.indexOf(node)];
      const who = speakerOf(dialogue, node);
      add([...at, 'text'], node.kind === 'say' ? 'Message' : 'Question', node.text, 200, { who, values: true });
      if (node.kind === 'say') continue;
      if (node.kind === 'choice') node.choices.forEach((choice, n) => add([...at, 'choices', n, 'label'], `Réponse ${n + 1} du joueur`, choice.label, 40));
      add([...at, 'nudge', 'text'], 'Relance', node.nudge?.text, 200, { who, values: true });
    }
  });
  const keywords = room.ziaKeywords;
  keywords?.entries.forEach((entry, index) => {
    const who = entry.who ?? 'zia';
    const add = from('talk', `keywords:${who}`, `Quand le joueur écrit à ${aiCast[who].name}`, { at: 'keywords', who });
    const heard = entry.match === 'anything' ? 'n’importe quoi' : cut([...entry.words, ...(entry.families ?? []).map(id => `#${id}`)].join(', '));
    const at = ['ziaKeywords', 'entries', index];
    add([...at, 'text'], `Il écrit : ${heard}`, entry.text, 200, { who, values: true });
    entry.replies?.forEach((line, n) => add([...at, 'replies', n], `Il écrit : ${heard} (autre réponse ${n + 1})`, line, 200, { who, values: true }));
  });
  const answers = (who: AiCastId) => from('talk', `keywords:${who}`, `Quand le joueur écrit à ${aiCast[who].name}`, { at: 'keywords', who });
  answers('zia')(['ziaKeywords', 'fallback'], 'Quand elle ne comprend pas', keywords?.fallback, 200, { who: 'zia', values: true });
  for (const [who, line] of Object.entries(keywords?.fallbacks ?? {}) as [Exclude<AiCastId, 'zia'>, string | undefined][]) {
    answers(who)(['ziaKeywords', 'fallbacks', who], 'Quand elle ne comprend pas', line, 200, { who, values: true });
  }
  for (const [who, talk] of Object.entries(keywords?.talk ?? {}) as [AiCastId, { lines?: Record<string, Record<string, readonly string[] | undefined>> } | undefined][]) {
    for (const [subject, tones] of Object.entries(talk?.lines ?? {})) for (const [tone, lines] of Object.entries(tones)) {
      lines?.forEach((line, n) => answers(who)(['ziaKeywords', 'talk', who, 'lines', subject, tone, n], `Base de discussion : ${subject}, ${TALK_TONES[tone as TalkTone]}`, line, 200, { who, values: true }));
    }
  }
  (room.ziaReplies ?? []).forEach((reply, index) => reply.lines.forEach((line, n) =>
    from('talk', `reply:${reply.id}`, `Réplique type « ${reply.label} »`, { at: 'reply', id: reply.id })(['ziaReplies', index, 'lines', n], `Phrase ${n + 1}`, line, 200, { values: true })));

  // ---- What the reactions show, say or write ------------------------------------------------------
  (room.reactions ?? []).forEach((reaction, index) => {
    const open = { at: 'reaction', id: reaction.id } as const;
    const talk = from('talk', `reaction:${reaction.id}`, reaction.label, open);
    const message = from('message', `reaction:${reaction.id}`, reaction.label, open);
    const visit = (steps: readonly Step[], path: Path) => steps.forEach((step, n) => {
      const at = [...path, n];
      if (step.do === 'say') message([...at, 'text'], 'Message', step.text, 200, { values: true });
      else if (step.do === 'lose') message([...at, 'text'], 'Partie perdue', step.text, 80, { values: true });
      else if (step.do === 'clerk') message([...at, 'text'], 'Afficheur de CLERK', step.text, CLERK_DISPLAY, { display: true });
      else if (step.do === 'terminal') message([...at, 'text'], 'Sur le terminal', step.text, 400);
      else if (step.do === 'zia') {
        talk([...at, 'text'], step.choices ? 'Question' : 'Message', step.text, 200, { who: step.who ?? 'zia', values: true });
        step.choices?.forEach((choice, c) => talk([...at, 'choices', c, 'label'], `Réponse ${c + 1} du joueur`, choice.label, 40));
      }
      // The cases of « choisir » hold their actions one level deeper than the other lists.
      for (const [key, inner] of innerLists(step)) visit(inner, key.startsWith('case-') ? [...at, 'cases', Number(key.slice(5)), 'steps'] : [...at, key]);
    });
    visit(reaction.do, ['reactions', index, 'do']);
  });
  (room.memories ?? []).forEach((memory, index) => {
    if (memory.kind === 'counter' && memory.hud) from('message', `memory:${memory.id}`, memory.label, { at: 'memory', id: memory.id })(['memories', index, 'label'], 'Nom du compte à rebours', memory.label, 60);
  });

  // ---- What the objects carry ---------------------------------------------------------------------
  room.entities.forEach((entity, index) => objectTexts(entity, ['entities', index],
    kind => from(kind, `object:${entity.id}`, entity.label, { at: 'object', entity: entity.id }),
    paper => found.push({ ...paper, group: `object:${entity.id}`, source: entity.label, open: { at: 'object', entity: entity.id } })));
  const programs = room.terminals ?? [];
  programs.forEach((program, index) => programTexts(program, ['terminals', index],
    from('object', `terminal:${program.id}`, `Terminal « ${program.label} »`, { at: 'object', entity: program.entity })));

  // ---- The level itself ---------------------------------------------------------------------------
  const tab = (name: Extract<TextOpen, { at: 'tab' }>['tab'], source: string) => from('level', `tab:${name}`, source, { at: 'tab', tab: name });
  tab('general', 'Général')(['title'], 'Titre du niveau', room.title, 80);
  const plan = room.floorPlan;
  // The plan's names the player meets: the floors on a lift's panel, the rooms on a score board.
  const named = from('level', 'plan', 'Plan du niveau', { at: 'rooms' });
  if (plan?.lifts?.length) plan.storeys?.forEach((storey, n) => named(['floorPlan', 'storeys', n, 'label'], `Étage ${n}`, storey.label, 40));
  plan?.lifts?.forEach((lift, n) => lift.fake?.forEach((name, at) => named(['floorPlan', 'lifts', n, 'fake', at], 'Étage d’ascenseur jamais desservi', name, 16)));
  if (room.entities.some(entity => entity.screen?.show === 'scores' && (entity.screen.scores?.lines ?? DEFAULT_SCORE_LINES).includes('room-times'))) {
    plan?.rooms.forEach((item, n) => named(['floorPlan', 'rooms', n, 'label'], 'Nom de pièce (tableau de scores)', item.label, 40));
  }
  const loading = room.settings?.loading;
  const load = tab('loading', 'Chargement');
  load(['settings', 'loading', 'title'], 'Étiquette', loading?.title, 60);
  loading?.transmissions.forEach((item, n) => load(['settings', 'loading', 'transmissions', n, 'text'], `Transmission ${n + 1}`, item.text, 160));
  load(['settings', 'loading', 'boot', 'title'], 'Titre du Neural Boot', loading?.boot?.title, 60);
  load(['settings', 'loading', 'boot', 'text'], 'Premier message du Neural Boot', loading?.boot?.text, 160);
  for (const [line, what] of [['link', 'liaison'], ['memory', 'mémoire'], ['comic', 'plaisanterie'], ['battery', 'batterie']] as const) {
    load(['settings', 'loading', 'robot', line], `Démarrage de R-01 : ${what}`, loading?.robot?.[line], 60);
  }
  const ghost = room.settings?.ghostProtocol;
  if (ghost?.enabled) tab('ghost', 'Ghost Protocol')(['settings', 'ghostProtocol', 'message'], 'Réponse à un ancien code', ghost.message, 240);
  room.settings?.browserProtocol?.console.forEach((item, n) => tab('browser', 'Browser Protocol')(['settings', 'browserProtocol', 'console', n, 'text'], `Message de la console ${n + 1}`, item.text, 400, { lines: FREE }));

  // Kind by kind, and the texts of one source together (a reaction may speak and show messages).
  const kinds = Object.keys(TEXT_KINDS);
  const groups = [...new Set(found.map(item => item.group))];
  const rank = new Map(groups.map((group, at) => [group, at]));
  return found.sort((a, b) => kinds.indexOf(a.kind) - kinds.indexOf(b.kind) || rank.get(a.group)! - rank.get(b.group)!);
}

/** Line breaks as the author likes, within the length of the text. */
const FREE = { most: Infinity, width: Infinity } as const;
const SIGN = { most: 4, width: 40 } as const;

type AddText = (path: Path, what: string, text: string | false | undefined, max: number, extra?: Partial<Pick<LevelText, 'lines' | 'who' | 'values' | 'display'>>) => void;

function objectTexts(entity: Entity, at: Path, of: (kind: TextKind) => AddText, paper: (item: Omit<LevelText, 'group' | 'source' | 'open'>) => void) {
  const sign = of('sign'), object = of('object'), message = of('message');
  const mechanism = entity.mechanism;
  const own = [...at, 'mechanism'];
  // One text for a whole paper: read and corrected as one page.
  const page = (path: Path, what: string, document: { title: string; lines: readonly string[] } | undefined) => {
    if (document) paper({ key: path.join('.'), path, kind: 'sign', what, text: [document.title, ...document.lines].join('\n'), max: 40 + 12 * 61, lines: { most: 13, width: 60 }, paper: true });
  };
  if (namedInPlay(entity)) of('name')([...at, 'label'], 'Nom lu par le joueur', entity.label, 80);
  switch (mechanism?.type) {
    case 'decal':
      if (mechanism.content === 'text') sign([...own, 'text'], 'Texte', mechanism.text, 400, { lines: SIGN, values: true });
      if (mechanism.content === 'document') page([...own, 'document'], 'Papier (titre, puis lignes)', mechanism.document);
      sign([...own, 'verso', 'text'], 'Verso', mechanism.verso?.text, 164, { lines: SIGN });
      page([...own, 'verso', 'document'], 'Verso (titre, puis lignes)', mechanism.verso?.document);
      break;
    case 'speaker': message([...own, 'message'], 'Ce qu’il dit', mechanism.message, 240); break;
    case 'clerk':
      message([...own, 'code'], 'Code affiché', mechanism.code, CLERK_CODE, { display: true });
      message([...own, 'refusal'], 'Quand il refuse', mechanism.refusal, CLERK_REFUSAL);
      break;
    case 'exit':
      message([...own, 'note'], 'Fin du niveau : phrase', mechanism.note, EXIT_NOTE);
      message([...own, 'answer'], 'Fin du niveau : mot en grand', mechanism.answer, EXIT_ANSWER);
      break;
    case 'terminal':
      object([...own, 'prompt'], 'Question', mechanism.prompt, 240);
      object([...own, 'hint'], 'Indice', mechanism.hint, 240);
      object([...own, 'ghost', 'message'], 'Réponse à un ancien code', mechanism.ghost?.message, 240);
      break;
    case 'item':
      object([...own, 'disk', 'label'], 'Étiquette de la disquette', mechanism.disk?.label, 24);
      object([...own, 'disk', 'text'], 'Contenu de la disquette', mechanism.disk?.text, 240);
      break;
    case 'ai-console': object([...own, 'greeting'], 'Accueil', mechanism.greeting, 120); break;
    case 'selector':
      object([...own, 'face', 'title'], 'Titre du sélecteur', mechanism.face?.title, 24);
      // falls through
    case 'step-button':
      mechanism.labels?.forEach((label, n) => object([...own, 'labels', n], `Cran ${n + 1}`, label, 16));
      break;
    case 'elevator':
      // The plan names the floors of its own lifts, and writes them again here.
      if (entity.id.startsWith('plan-')) break;
      mechanism.labels?.forEach((label, n) => object([...own, 'labels', n], `Étage ${n + 1}`, label, 40));
      mechanism.fake?.forEach((label, n) => object([...own, 'fake', n], 'Étage jamais desservi', label, 16));
      break;
  }
  if (entity.screen?.show === 'scores') sign([...at, 'screen', 'scores', 'title'], 'Titre du tableau de scores', entity.screen.scores?.title, 32);
  object([...at, 'inspect', 'title'], 'Lecture : titre', entity.inspect?.title, 40);
  object([...at, 'inspect', 'text'], 'Lecture : texte', entity.inspect?.text, 600, { lines: FREE });
}

/** The texts of an old terminal program, wherever its answers and conversations hold them. */
function programTexts(value: unknown, path: Path, add: AddText, inside = '') {
  if (Array.isArray(value)) { value.forEach((item, n) => programTexts(item, [...path, n], add, inside)); return; }
  if (!value || typeof value !== 'object') return;
  for (const [key, item] of Object.entries(value)) {
    const known = PROGRAM_TEXTS[key];
    const lines = Array.isArray(item) ? item : [item];
    if (known && lines.every(line => typeof line === 'string')) {
      const max = inside === 'help' ? 1200 : key === 'lockedText' && inside === '' ? 200 : known[1];
      lines.forEach((line: string, n) => add(Array.isArray(item) ? [...path, key, n] : [...path, key], known[0], line, max, { lines: FREE }));
    } else if (inside === 'choices' && key === 'label') add([...path, key], 'Réponse proposée', item as string, 120);
    else programTexts(item, [...path, key], add, key);
  }
}

// ---- Correcting -----------------------------------------------------------------------------------

/** Why this text (as stored) may not take the place of the one of `item`; undefined when it may. */
export function textFault(item: LevelText, text: string): string | undefined {
  const lines = text.split('\n');
  if (!text.trim()) return 'Un texte ne se vide pas ici : retirez-le depuis ce qui le porte.';
  if (item.paper && !lines[0]!.trim()) return 'La première ligne est le titre du papier : elle ne peut pas être vide.';
  if (item.paper && lines[0]!.length > 40) return `Titre trop long : ${lines[0]!.length} caractères, 40 au plus.`;
  if (item.lines && lines.length > item.lines.most) return `Trop de lignes : ${lines.length}, ${item.lines.most} au plus.`;
  const wide = item.lines ? lines.findIndex(line => textWidth(line) > item.lines!.width) : -1;
  if (wide >= 0) return `Ligne ${wide + 1} trop longue : ${textWidth(lines[wide]!)} caractères, ${item.lines!.width} au plus.`;
  if (text.length > item.max) return `Trop long : ${text.length} caractères, ${item.max} au plus.`;
  if (item.display && !CLERK_TEXT.test(text)) return 'Son afficheur n’écrit que des majuscules sans accent, des chiffres, des espaces et des tirets.';
  return undefined;
}

export const textAt = (room: Room, path: Path): unknown => path.reduce<unknown>((value, key) => (value as Record<string | number, unknown> | undefined)?.[key], room);

/** Whether the level still holds this very text there (it may have changed since the list was read). */
export function holdsText(room: Room, item: LevelText): boolean {
  const value = textAt(room, item.path);
  if (!item.paper) return value === item.text;
  const paper = value as { title: string; lines: readonly string[] } | undefined;
  return paper !== undefined && [paper.title, ...paper.lines].join('\n') === item.text;
}

function placed(value: unknown, path: Path, next: (old: unknown) => unknown): unknown {
  if (!path.length) return next(value);
  const [key, ...rest] = path as [string | number, ...(string | number)[]];
  const copy = (Array.isArray(value) ? [...value as unknown[]] : { ...value as object }) as Record<string | number, unknown>;
  copy[key] = placed(copy[key], rest, next);
  return copy;
}

/** The level with this text (as stored) in the place of the one of `item`; the rest is untouched. */
export const withText = (room: Room, item: LevelText, text: string): Room => placed(room, item.path, old => {
  if (!item.paper) return text;
  const [title, ...lines] = text.split('\n');
  return { ...old as object, title, lines };
}) as Room;

/** What the author wrote, as stored: values by identifier, no space at the ends, one line where only one fits. */
export function writtenText(item: LevelText, words: string, memories: readonly Memory[] = []): string {
  const text = storedText(words, memories).replace(/\r/g, '');
  return (item.lines || item.text.includes('\n') ? text : text.replace(/\s*\n\s*/g, ' ')).trim();
}

/** The values of memories a correction would lose, as the author reads them. */
export const lostValues = (before: string, after: string, memories: readonly Memory[] = []): string[] => {
  const kept = textMemories(after);
  return [...new Set(textMemories(before))].filter(id => memories.some(memory => memory.id === id) && !kept.includes(id)).map(id => shownText(`{${id}}`, memories));
};

// ---- Searching ------------------------------------------------------------------------------------

const BRACES = /(\{[^{}\n]*\})/;
const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').replaceAll('’', '\'').toLowerCase();
/** Whether a text, as the author reads it, holds these words (accents, capitals and apostrophes ignored). */
export const textMatches = (shown: string, words: string) => plain(shown).includes(plain(words));

/** The text with `words` replaced, exactly as written, and how many times; what stands between braces (a value) never changes. */
export function replaceWords(text: string, words: string, by: string): { readonly text: string; readonly count: number } {
  let count = 0;
  if (!words) return { text, count };
  const next = text.split(BRACES).map(part => {
    if (BRACES.test(part)) return part;
    const pieces = part.split(words);
    count += pieces.length - 1;
    return pieces.join(by);
  }).join('');
  return { text: next, count };
}
