import type { AiCastId } from './ai-cast';
import { shownMemories, textMemories, unknownValues } from './live-text';
import { spokenTexts, unknownSpoken } from './spoken-values';
import { isSecondLeaf } from './approach-door';
import type { Room } from './room';
import type { Reaction } from './reactions';
import { reactionSummary } from './reaction-words';
import { isLogic, quoted, ruleSentences, type Sentence } from './wiring-reading';
import { clipUsage, type ClipUsage } from './animation/usage';
import { clipStarters } from './animation/clip-starters';
import { builtinBehaviours } from './builtin-logic';
import { dialogueLinks } from './dialogues';
import { idleMechanisms } from './level-play-checks';

/**
 * « Logique du niveau » (docs/62, lot PM-1): everything that programs a level, whatever atelier
 * wrote it — reactions, rules of the wiring, animations, the terminal, memories, messages,
 * objectives — read in one pass from the room, never stored. Each line says what it names, so the
 * Lab can filter on one object (« qu'est-ce qui ouvre cette porte ? ») and open the line where it
 * is edited. Editor code only: the game never imports it.
 */

export type LogicSystem = 'builtin' | 'reaction' | 'rule' | 'animation' | 'terminal' | 'dialogue' | 'memory' | 'message' | 'objective';

/** Where a line opens: the atelier that edits it, and what to show there. */
export type LogicOpen =
  | { readonly at: 'reaction'; readonly id: string }
  | { readonly at: 'memory'; readonly id: string }
  | { readonly at: 'rule'; readonly to: string; readonly input: string }
  | { readonly at: 'animation'; readonly clip: string }
  | { readonly at: 'terminal'; readonly entity: string }
  | { readonly at: 'objectives' }
  /** The player's way through the rooms (docs/230), in « Orchestrer ». */
  | { readonly at: 'journey' }
  /** A dialogue of ZIA's tab (DG-1): drawn there, started from a reaction. */
  | { readonly at: 'dialogue'; readonly id: string; readonly node?: string }
  /** The words ZIA, or another AI, listens to (her tab, « Quand le joueur écrit »). */
  | { readonly at: 'keywords'; readonly who?: AiCastId }
  /** A typical reply of the level (ZIA's tab, « Répliques types »). */
  | { readonly at: 'reply'; readonly id: string }
  /** A behaviour of the object itself (docs/97): its sheet in « Construire ». */
  /** `part`: the lines of a character to show at once (docs/238). */
  | { readonly at: 'object'; readonly entity: string; readonly part?: 'modes' | 'plays' }
  /** A character of the level, R-01 without `entity`: its sheet in « Personnages » (docs/238). */
  | { readonly at: 'character'; readonly entity?: string; /** One of its animations, open on its keys. */ readonly clip?: string; /** Its nature: what it does with R-01 by itself. */ readonly part?: 'nature' };

/** What a line does with an object it names. */
export type LogicRole = 'commands' | 'listens' | 'reads';
export const logicRoleWords: Readonly<Record<LogicRole, string>> = { commands: 'le commande', listens: 'part de lui', reads: 'le lit' };

export interface LogicLine {
  readonly system: LogicSystem;
  /** Stable key of the line in its section (an id, or `to/input` for a rule). */
  readonly key: string;
  readonly label: string;
  readonly detail: string;
  /** The objects of the room it names, and what it does with each. */
  readonly objects: ReadonlyMap<string, ReadonlySet<LogicRole>>;
  /** Memories and messages it writes or reads (to follow the chain between ateliers). */
  readonly memories: ReadonlySet<string>;
  readonly messages: ReadonlySet<string>;
  /** Of `memories` and `messages`, those it writes or sends (the graph draws the arrow its way). */
  readonly writes?: ReadonlySet<string> | undefined;
  /** Dialogues of ZIA's tab it starts (« Lancer le dialogue »). */
  readonly dialogues?: ReadonlySet<string> | undefined;
  readonly open: LogicOpen;
  /** The puzzle a reaction or a rule belongs to. */
  readonly group?: string | undefined;
  readonly off?: boolean | undefined;
}

export interface LogicSection { readonly system: LogicSystem; readonly title: string; readonly lines: readonly LogicLine[] }
export interface LogicWarning { readonly text: string; readonly open?: LogicOpen | undefined }
export interface LevelLogic { readonly sections: readonly LogicSection[]; readonly warnings: readonly LogicWarning[]; readonly total: number; /** The messages something sends: reactions, dialogues, keywords, terminals. */ readonly sent: ReadonlySet<string> }

export const logicSystemTitles: Readonly<Record<LogicSystem, string>> = {
  builtin: 'Intégré aux objets', reaction: 'Réactions', rule: 'Liens d’état (câblage)', animation: 'Animations', terminal: 'Terminal', dialogue: 'Dialogues des IA',
  memory: 'Mémoires', message: 'Messages', objective: 'Objectifs',
};

export type LogicRoom = Pick<Room, 'entities' | 'links'> & Partial<Pick<Room, 'reactions' | 'memories' | 'animations' | 'terminals' | 'objectives' | 'ziaKeywords' | 'ziaReplies' | 'dialogues'>>;

// ---- What a piece of data names ----------------------------------------------------------------

interface Refs {
  readonly objects: Map<string, Set<LogicRole>>;
  readonly memoriesWritten: Set<string>;
  readonly memoriesRead: Set<string>;
  readonly sent: Set<string>;
  readonly heard: Set<string>;
  readonly dialogues: Set<string>;
  readonly clipsStarted: Set<string>;
  readonly clipsRead: Set<string>;
}
const emptyRefs = (): Refs => ({ objects: new Map(), memoriesWritten: new Set(), memoriesRead: new Set(), sent: new Set(), heard: new Set(), dialogues: new Set(), clipsStarted: new Set(), clipsRead: new Set() });
const memoryWrites = new Set(['set-memory', 'add-memory', 'toggle-memory', 'calc']);
const clipStarts = new Set(['play', 'resume', 'rewind']);

function role(refs: Refs, entity: unknown, as: LogicRole) {
  if (typeof entity !== 'string') return;
  const roles = refs.objects.get(entity);
  if (roles) roles.add(as); else refs.objects.set(entity, new Set([as]));
}

/**
 * The objects, memories, messages and clips a reaction or a terminal program names, read from the
 * shape of the data (closed lists: an action has `do`, an event `on`, a node `type`, a condition
 * neither). One walker for both, so a new action of either is read without a second list.
 */
function collect(value: unknown, refs: Refs): void {
  if (Array.isArray(value)) { for (const item of value) collect(item, refs); return; }
  if (!value || typeof value !== 'object') return;
  const o = value as Record<string, unknown>;
  const action = typeof o.do === 'string' ? o.do : undefined;
  const event = typeof o.on === 'string' ? o.on : undefined;
  const node = typeof o.type === 'string' ? o.type : undefined;
  if (action !== undefined) {
    role(refs, o.entity, 'commands');
    if (Array.isArray(o.also)) for (const entity of o.also) role(refs, entity, 'commands');
    // BLOCS-1: what a call gives its block is commanded there.
    if (Array.isArray(o.with)) for (const arg of o.with as { entity?: unknown; memory?: unknown }[]) {
      role(refs, arg.entity, 'commands');
      if (typeof arg.memory === 'string') { refs.memoriesRead.add(arg.memory); refs.memoriesWritten.add(arg.memory); }
    }
    if (typeof o.memory === 'string') (memoryWrites.has(action) ? refs.memoriesWritten : refs.memoriesRead).add(o.memory);
    if ((action === 'say' || action === 'lose' || action === 'zia') && typeof o.text === 'string') for (const id of textMemories(o.text)) refs.memoriesRead.add(id);
    if (action === 'send' && typeof o.message === 'string') refs.sent.add(o.message);
    if (action === 'dialogue' && typeof o.dialogue === 'string') refs.dialogues.add(o.dialogue);
    if (typeof o.clip === 'string') (clipStarts.has(action) ? refs.clipsStarted : refs.clipsRead).add(o.clip);
  } else if (event !== undefined) {
    role(refs, o.entity, 'listens');
    if (Array.isArray(o.also)) for (const entity of o.also) role(refs, entity, 'listens');
    if (typeof o.memory === 'string') refs.memoriesRead.add(o.memory);
    if (typeof o.message === 'string') refs.heard.add(o.message);
    if (typeof o.clip === 'string') refs.clipsRead.add(o.clip);
  } else if (node === 'emit' || node === 'wait-signal') {
    if (typeof o.message === 'string') (node === 'emit' ? refs.sent : refs.heard).add(o.message);
  } else if (node === 'animation') {
    if (typeof o.clip === 'string') refs.clipsStarted.add(o.clip);
  } else {
    role(refs, o.entity, 'reads');
    if (typeof o.entity === 'string' && Array.isArray(o.also)) for (const entity of o.also) role(refs, entity, 'reads');
    // A choice of a ZIA step (`{ label, send }`): the player's answer sends that message.
    if (typeof o.send === 'string') refs.sent.add(o.send);
    if (typeof o.memory === 'string') refs.memoriesRead.add(o.memory);
    if (typeof o.clip === 'string') refs.clipsRead.add(o.clip);
  }
  for (const [key, inner] of Object.entries(o)) if (inner && typeof inner === 'object' && key !== 'value' && key !== 'with') collect(inner, refs);
}

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n > 1 ? many : one}`;

// ---- The index ----------------------------------------------------------------------------------

/**
 * Every line of the level's logic, by system, with the warnings that only show across ateliers
 * (a message nobody waits for, a memory nothing reads, an animation nothing starts, an object
 * commanded by a wire and by an animation).
 */
export function levelLogic(room: LogicRoom): LevelLogic {
  const name = (id: string) => room.entities.find(entity => entity.id === id)?.label ?? id;
  const reactions = room.reactions ?? [];
  const memories = room.memories ?? [];
  const clips = room.animations?.clips ?? [];
  const programs = room.terminals ?? [];
  const steps = room.objectives?.steps ?? [];
  const memoryIds = new Set(memories.map(memory => memory.id));
  const builtins = builtinBehaviours(room.entities, name, id => room.animations?.clips.find(clip => clip.id === id)?.label ?? id);

  const refsOf = new Map<Reaction, Refs>();
  const reactionLines: LogicLine[] = reactions.map(reaction => {
    const refs = emptyRefs();
    collect(reaction.when, refs);
    collect(reaction.if, refs);
    collect(reaction.do, refs);
    refsOf.set(reaction, refs);
    return {
      system: 'reaction', key: reaction.id, label: reaction.label, detail: reactionSummary(room as Parameters<typeof reactionSummary>[0], reaction),
      objects: refs.objects, memories: new Set([...refs.memoriesWritten, ...refs.memoriesRead]), messages: new Set([...refs.sent, ...refs.heard]),
      writes: new Set([...refs.memoriesWritten, ...refs.sent]), dialogues: refs.dialogues,
      open: { at: 'reaction', id: reaction.id }, group: reaction.group, off: reaction.enabled === false,
    };
  });

  // Rules of the wiring: one sentence per wire into an object or an animation's controller.
  const ruleLines: LogicLine[] = [];
  const wired = new Map<string, Set<string>>();
  for (const group of ruleSentences(room)) {
    for (const sentence of group.sentences) if (!isSecondLeaf(sentence.edge.to)) ruleLines.push(ruleLine(room, sentence, group.label));
  }
  for (const link of room.links) {
    const target = room.entities.find(entity => entity.id === link.to);
    if (!target?.mechanism || isLogic(target.mechanism.type)) continue;
    const inputs = wired.get(link.to);
    if (inputs) inputs.add(link.input); else wired.set(link.to, new Set([link.input]));
  }

  // Terminal programs: what they write and send, the clips they start, the objects they watch.
  const terminalRefs = programs.map(program => {
    const refs = emptyRefs();
    // The console it drives is not « commanded » by a reaction's words: walked without it.
    collect({ ...program, entity: undefined }, refs);
    role(refs, program.entity, 'commands');
    return { program, refs };
  });
  const terminalLines: LogicLine[] = terminalRefs.map(({ program, refs }) => {
    const parts = [
      refs.memoriesWritten.size ? `écrit ${[...refs.memoriesWritten].map(id => quoted(memoryLabel(room, id))).join(', ')}` : '',
      refs.sent.size ? `envoie ${[...refs.sent].map(quoted).join(', ')}` : '',
      refs.clipsStarted.size ? `lance ${count(refs.clipsStarted.size, 'animation')}` : '',
    ].filter(Boolean);
    return {
      system: 'terminal', key: program.id, label: program.label,
      detail: `Sur ${quoted(name(program.entity))}${parts.length ? ` ; ${parts.join(' ; ')}` : ''}`,
      objects: refs.objects, memories: new Set([...refs.memoriesWritten, ...refs.memoriesRead]), messages: new Set([...refs.sent, ...refs.heard]),
      open: { at: 'terminal', entity: program.entity },
    };
  });

  // Animations: what each moves, and what starts it.
  const started = new Map<string, string[]>();
  const startedBy = (clip: string, by: string) => { const list = started.get(clip); if (list) { if (!list.includes(by)) list.push(by); } else started.set(clip, [by]); };
  for (const reaction of reactions) for (const clip of refsOf.get(reaction)!.clipsStarted) startedBy(clip, `réaction ${quoted(reaction.label)}`);
  for (const { program, refs } of terminalRefs) for (const clip of refs.clipsStarted) startedBy(clip, `terminal ${quoted(program.label)}`);
  for (const link of room.links) {
    const controller = room.entities.find(entity => entity.id === link.to);
    if (controller?.mechanism?.type === 'animation' && link.input === 'start' && controller.mechanism.clip) startedBy(controller.mechanism.clip, 'un fil du câblage');
  }
  for (const clip of clips) for (const track of clip.tracks) {
    if (track.type === 'sub') startedBy(track.clip, `animation ${quoted(clip.label)}`);
    if (track.type === 'events') for (const item of track.events) if (item.do === 'play') startedBy(item.clip, `animation ${quoted(clip.label)}`);
  }
  // A character plays it on its way, or in place of one of its movements (docs/238).
  for (const [clip, by] of clipStarters(room)) for (const { kind, label } of by) if (kind === 'route' || kind === 'own') startedBy(clip, `${quoted(label)}, ${kind === 'route' ? 'sur son trajet' : 'dans ses mouvements'}`);
  const usages = new Map<string, ClipUsage>(clips.map(clip => [clip.id, clipUsage(room as Parameters<typeof clipUsage>[0], clip)]));
  const animationLines: LogicLine[] = clips.map(clip => {
    const objects = new Map<string, Set<LogicRole>>();
    for (const track of clip.tracks) if ('targets' in track) for (const target of track.targets) objects.set(target, new Set(['commands']));
    const by = started.get(clip.id) ?? [];
    const how = clip.autoplay ? 'joue dès le début du niveau' : by.length ? `lancée par ${by.join(', ')}` : 'rien ne la lance';
    return {
      system: 'animation', key: clip.id, label: clip.label, detail: `${usageWords[usages.get(clip.id)!]} · ${how}`,
      objects, memories: new Set(), messages: new Set(), open: { at: 'animation', clip: clip.id },
    };
  });

  // Memories and messages: the bus between reactions, the terminal and the objectives.
  const writers = new Map<string, string[]>();
  const readers = new Map<string, string[]>();
  const senders = new Map<string, string[]>();
  const hearers = new Map<string, string[]>();
  const add = (map: Map<string, string[]>, key: string, who: string) => { const list = map.get(key); if (list) { if (!list.includes(who)) list.push(who); } else map.set(key, [who]); };
  for (const reaction of reactions) {
    const refs = refsOf.get(reaction)!;
    const who = `réaction ${quoted(reaction.label)}`;
    for (const id of refs.memoriesWritten) add(writers, id, who);
    for (const id of refs.memoriesRead) add(readers, id, who);
    // A memory is a signal: a reaction listening to it as an object reads it too.
    for (const id of refs.objects.keys()) if (memoryIds.has(id)) add(readers, id, who);
    for (const id of refs.sent) add(senders, id, who);
    for (const id of refs.heard) add(hearers, id, who);
  }
  for (const { program, refs } of terminalRefs) {
    const who = `terminal ${quoted(program.label)}`;
    for (const id of refs.memoriesWritten) add(writers, id, who);
    for (const id of refs.memoriesRead) add(readers, id, who);
    for (const id of refs.sent) add(senders, id, who);
    for (const id of refs.heard) add(hearers, id, who);
  }
  // ZIA's keywords (phone): a matched word can send a message to the logic.
  for (const entry of room.ziaKeywords?.entries ?? []) if (entry.send) add(senders, entry.send, `ZIA (mot-clé ${quoted(entry.id)})`);
  // ZIA's dialogues (DG-1): their exits send messages to the logic; reactions start them.
  const dialogues = dialogueLinks(room);
  for (const dialogue of dialogues) for (const exit of dialogue.sends) add(senders, exit.message, `dialogue ${quoted(dialogue.name)}`);
  // ZN-1 (docs/166): their conditions read the level's memories.
  for (const dialogue of room.dialogues ?? []) {
    const refs = emptyRefs();
    collect(dialogue.nodes, refs);
    for (const id of refs.memoriesRead) add(readers, id, `dialogue ${quoted(dialogue.label)}`);
  }
  // VALEURS-2: what the AIs say shows the memories it names.
  const spokenLines = spokenTexts(room);
  for (const item of spokenLines) for (const id of textMemories(item.text)) add(readers, id, item.where);
  for (const step of steps) if (memoryIds.has(step.signal)) add(readers, step.signal, 'les objectifs');
  for (const link of room.links) if (memoryIds.has(link.from)) add(readers, link.from, 'un fil du câblage');
  for (const entity of room.entities) for (const id of shownMemories(entity)) add(readers, id, `${quoted(entity.label)} (${entity.mechanism?.type === 'speaker' ? 'musique' : 'affichée'})`);
  for (const item of builtins) if (item.source && memoryIds.has(item.source)) add(readers, item.source, `${quoted(name(item.entity))} (intégré)`);
  const memoryLines: LogicLine[] = memories.map(memory => {
    const w = writers.get(memory.id) ?? [];
    const r = readers.get(memory.id) ?? [];
    return {
      system: 'memory', key: memory.id, label: memory.label,
      detail: `${memoryKinds[memory.kind]} · écrite par ${w.length ? w.join(', ') : 'rien'} · lue par ${r.length ? r.join(', ') : 'rien'}`,
      objects: new Map(), memories: new Set([memory.id]), messages: new Set(), open: { at: 'memory', id: memory.id },
    };
  });
  const messageIds = [...new Set([...senders.keys(), ...hearers.keys()])].sort();
  const messageLines: LogicLine[] = messageIds.map(id => {
    const s = senders.get(id) ?? [];
    const h = hearers.get(id) ?? [];
    const first = reactions.find(reaction => refsOf.get(reaction)!.sent.has(id) || refsOf.get(reaction)!.heard.has(id));
    const terminal = terminalRefs.find(({ refs }) => refs.sent.has(id) || refs.heard.has(id));
    // Sent by a dialogue, else by one of ZIA's keywords: nothing else writes a message.
    const spoken = dialogues.find(dialogue => dialogue.sends.some(exit => exit.message === id));
    return {
      system: 'message', key: id, label: id,
      detail: `envoyé par ${s.length ? s.join(', ') : 'rien'} · reçu par ${h.length ? h.join(', ') : 'rien'}`,
      objects: new Map(), memories: new Set(), messages: new Set([id]),
      open: first ? { at: 'reaction', id: first.id } : terminal ? { at: 'terminal', entity: terminal.program.entity }
        : spoken ? { at: 'dialogue', id: spoken.id } : { at: 'keywords' },
    };
  });

  const idle = new Set<string>();
  const dialogueLines: LogicLine[] = dialogues.map(dialogue => {
    const by = reactions.filter(reaction => refsOf.get(reaction)!.dialogues.has(dialogue.id)).map(reaction => `réaction ${quoted(reaction.label)}`);
    if (!by.length) idle.add(dialogue.id);
    const sends = [...new Set(dialogue.sends.map(exit => exit.message))];
    return {
      system: 'dialogue', key: dialogue.id, label: dialogue.name,
      detail: [dialogue.whoName ? `par ${dialogue.whoName}` : '', `lancé par ${by.length ? by.join(', ') : 'rien'}`, sends.length ? `envoie ${sends.map(quoted).join(', ')}` : ''].filter(Boolean).join(' · '),
      objects: new Map(), memories: new Set(), messages: new Set(sends), writes: new Set(sends), open: { at: 'dialogue', id: dialogue.id },
    };
  });

  const objectiveLines: LogicLine[] = steps.map((step, index) => {
    const isMemory = memoryIds.has(step.signal);
    const what = isMemory ? `mémoire ${quoted(memoryLabel(room, step.signal))}` : quoted(name(step.signal));
    const expected = typeof step.expected === 'boolean' ? (step.expected ? 'active' : 'inactive') : `à ${step.expected}`;
    return {
      system: 'objective', key: step.id, label: step.label ?? `Étape ${index + 1}`, detail: `${what} ${expected}`,
      objects: isMemory ? new Map() : new Map([[step.signal, new Set<LogicRole>(['reads'])]]),
      memories: isMemory ? new Set([step.signal]) : new Set(), messages: new Set(), open: { at: 'objectives' },
    };
  });

  // ---- Checks across ateliers ----
  const warnings: LogicWarning[] = [];
  for (const id of messageIds) {
    const line = messageLines.find(item => item.key === id)!;
    if (!hearers.has(id)) warnings.push({ text: `Le message ${quoted(id)} est envoyé, mais rien ne l’attend.`, open: line.open });
    else if (!senders.has(id)) warnings.push({ text: `Le message ${quoted(id)} est attendu, mais rien ne l’envoie.`, open: line.open });
  }
  for (const line of dialogueLines) if (idle.has(line.key)) warnings.push({ text: `Le dialogue ${quoted(line.label)} n’est lancé par aucune réaction.`, open: line.open });
  for (const memory of memories) {
    const open: LogicOpen = { at: 'memory', id: memory.id };
    if (writers.has(memory.id) && !readers.has(memory.id)) warnings.push({ text: `La mémoire ${quoted(memory.label)} est écrite, mais rien ne la lit.`, open });
    else if (!writers.has(memory.id) && readers.has(memory.id)) warnings.push({ text: `La mémoire ${quoted(memory.label)} est lue, mais rien ne l’écrit : elle garde sa valeur de départ.`, open });
  }
  for (const entity of room.entities) {
    if (entity.mechanism?.type === 'decal' && entity.mechanism.content === 'text') for (const value of unknownValues(entity.mechanism.text, memories)) {
      warnings.push({ text: `${quoted(entity.label)} : « {${value}} » ne nomme aucune mémoire, le joueur lira ces accolades.`, open: { at: 'object', entity: entity.id } });
    }
  }
  for (const item of spokenLines) for (const value of unknownSpoken(item, memories)) {
    warnings.push({ text: `${item.where.replace(/^./u, first => first.toUpperCase())} : « {${value}} » ne nomme aucune mémoire, le joueur lira ces accolades.`, open: item.open });
  }
  for (const clip of clips) {
    const usage = usages.get(clip.id);
    if ((usage === 'mechanism' || usage === 'sequence' || usage === 'cinematic') && !clip.autoplay && !started.has(clip.id)
      && !room.entities.some(entity => entity.mechanism?.type === 'animation' && entity.mechanism.clip === clip.id && room.links.some(link => link.to === entity.id))) {
      warnings.push({ text: `L’animation ${quoted(clip.label)} (${usageWords[usage].toLowerCase()}) n’est lancée par rien.`, open: { at: 'animation', clip: clip.id } });
    }
  }
  for (const line of animationLines) {
    for (const id of line.objects.keys()) {
      if (wired.has(id)) {
        warnings.push({ text: `${quoted(name(id))} est commandé par un fil et animé par ${quoted(line.label)} : ce qui écrit en dernier l’emporte.`, open: line.open });
      }
    }
  }

  // What placed objects do by themselves (docs/97, AUTO-1): read from their own fields.
  const builtinLines: LogicLine[] = builtins.map(item => {
    const objects = new Map<string, Set<LogicRole>>([[item.entity, new Set<LogicRole>(['commands'])]]);
    for (const id of item.serves ?? []) objects.set(id, new Set<LogicRole>(['commands']));
    for (const id of [...item.follows ?? [], ...(item.source ? [item.source] : [])]) objects.set(id, new Set<LogicRole>([...objects.get(id) ?? [], 'listens']));
    return {
      system: 'builtin', key: item.entity, label: name(item.entity), detail: item.sentences.join(' · '), group: item.kind,
      objects, memories: item.source && memoryIds.has(item.source) ? new Set([item.source]) : new Set(), messages: new Set(), open: { at: 'object', entity: item.entity },
    };
  });
  for (const item of builtins) {
    if (item.source && !memoryIds.has(item.source) && !room.entities.some(entity => entity.id === item.source)) {
      warnings.push({ text: `${quoted(name(item.entity))} suit ${quoted(item.source)}, qui n’existe plus.`, open: { at: 'object', entity: item.entity } });
    }
  }

  // LIENS-1 (docs/140): a door nothing opens, a control that commands nothing.
  for (const item of idleMechanisms(room)) warnings.push({ text: item.text, open: { at: 'object', entity: item.entity } });

  const sections: LogicSection[] = ([
    ['reaction', reactionLines], ['rule', ruleLines], ['builtin', builtinLines], ['animation', animationLines], ['terminal', terminalLines],
    ['dialogue', dialogueLines], ['memory', memoryLines], ['message', messageLines], ['objective', objectiveLines],
  ] as const).filter(([, lines]) => lines.length).map(([system, lines]) => ({ system, title: logicSystemTitles[system], lines }));
  return { sections, warnings, total: sections.reduce((sum, section) => sum + section.lines.length, 0), sent: new Set(senders.keys()) };
}

function ruleLine(room: LogicRoom, sentence: Sentence, group: string): LogicLine {
  const objects = new Map<string, Set<LogicRole>>();
  const target = room.entities.find(entity => entity.id === sentence.edge.to);
  // The controller of an animation is a block: the objects the animation moves are what it commands.
  if (target && !isLogic(target.mechanism?.type ?? '')) objects.set(target.id, new Set(['commands']));
  // The objects that decide, behind the blocks the sentence reads through: two levers and a gate (LIENS-29).
  const seen = new Set<string>();
  const origins = (id: string) => {
    if (seen.has(id)) return;
    seen.add(id);
    const source = room.entities.find(entity => entity.id === id);
    if (!source) return;
    if (isLogic(source.mechanism?.type ?? '')) for (const link of room.links) { if (link.to === id) origins(link.from); }
    else if (id !== target?.id) objects.set(id, new Set([...(objects.get(id) ?? []), 'listens']));
  };
  origins(sentence.source);
  const memories = new Set<string>((room.memories ?? []).some(memory => memory.id === sentence.source) ? [sentence.source] : []);
  return {
    system: 'rule', key: `${sentence.edge.to}/${sentence.edge.input}`, label: sentence.does, detail: sentence.when.replace(/^Quand /, 'tant que '),
    objects, memories, messages: new Set(), open: { at: 'rule', to: sentence.edge.to, input: sentence.edge.input }, group,
  };
}

const memoryLabel = (room: LogicRoom, id: string) => room.memories?.find(memory => memory.id === id)?.label ?? id;
const usageWords: Readonly<Record<ClipUsage, string>> = { ambience: 'Ambiance', mechanism: 'Mécanisme', sequence: 'Séquence', cinematic: 'Cinématique', robot: 'Robot' };
const memoryKinds = { flag: 'Drapeau', counter: 'Compteur', steps: 'Étapes' } as const;

// ---- One object ---------------------------------------------------------------------------------

export interface ObjectLogic {
  /** Lines that command it (reactions, rules, animations, the terminal). */
  readonly commanded: readonly LogicLine[];
  /** Lines it starts (it is their « Quand », or the source of a rule). */
  readonly starts: readonly LogicLine[];
  /** Lines that only read it (conditions, objectives). */
  readonly read: readonly LogicLine[];
}

/** « Qu'est-ce qui ouvre cette porte ? »: the lines of every system that name the object `id`. */
export function objectLogic(logic: LevelLogic, id: string): ObjectLogic {
  const lines = logic.sections.flatMap(section => section.lines);
  const has = (line: LogicLine, as: LogicRole) => line.objects.get(id)?.has(as) === true;
  return {
    commanded: lines.filter(line => has(line, 'commands')),
    starts: lines.filter(line => has(line, 'listens')),
    read: lines.filter(line => has(line, 'reads') && !has(line, 'commands') && !has(line, 'listens')),
  };
}

/** The sections kept by a filter: an object (and the memories and messages its lines use), and words. */
export function filterLogic(logic: LevelLogic, filter: { readonly object?: string | undefined; readonly words?: string | undefined; readonly names?: ReadonlyMap<string, string> }): LogicSection[] {
  const words = (filter.words ?? '').trim().toLowerCase();
  let keep: (line: LogicLine) => boolean = () => true;
  if (filter.object !== undefined) {
    const id = filter.object;
    const direct = logic.sections.flatMap(section => section.lines).filter(line => line.objects.has(id));
    const memories = new Set(direct.flatMap(line => [...line.memories]));
    const messages = new Set(direct.flatMap(line => [...line.messages]));
    keep = line => line.objects.has(id) || (line.system === 'memory' && memories.has(line.key)) || (line.system === 'message' && messages.has(line.key));
  }
  function matches(line: LogicLine) {
    if (!words || `${line.label} ${line.detail} ${line.group ?? ''} ${[...line.messages].join(' ')}`.toLowerCase().includes(words)) return true;
    if (filter.names) for (const id of line.objects.keys()) {
      if (filter.names.get(id)?.toLowerCase().includes(words)) return true;
    }
    return false;
  }
  return logic.sections.map(section => ({
    ...section, lines: section.lines.filter(line => keep(line) && matches(line)),
  })).filter(section => section.lines.length);
}
