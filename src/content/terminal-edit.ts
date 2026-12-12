import { fromTemplate } from './terminal-templates';
import { linkNodes, removeNodes, uniqueId } from './terminal-nodes';
import {
  nodeExits, nodeTypes, programConditions, programEffects, programResponses, terminalEntityTypes, variableStart,
  type Dialogue, type DialogueNode, type NodeType, type TerminalProgram, type TerminalScenario,
} from './terminals';

/**
 * Pure edits of the terminal programs of a room, for the Lab's « ZIA » page (docs/47 § 12).
 * Each returns a new room (the editor validates it with the room schema and keeps it as one undo
 * step); nothing here touches the DOM, so every edit is tested without a browser.
 */
export interface EditRoom {
  readonly entities: readonly { readonly id: string; readonly label: string; readonly mechanism?: { readonly type: string } | undefined }[];
  readonly terminals?: readonly TerminalProgram[] | undefined;
  readonly terminalScenarios?: readonly TerminalScenario[] | undefined;
}

/** The kinds of elements of a program the page lists, each on its tab. */
export type ElementKind = 'dialogues' | 'commands' | 'hints' | 'inbound' | 'variables' | 'topics' | 'blocks';
export const elementKinds: readonly ElementKind[] = ['dialogues', 'commands', 'hints', 'inbound', 'variables', 'topics', 'blocks'];
export const elementWords: Readonly<Record<ElementKind, { one: string; many: string }>> = {
  dialogues: { one: 'dialogue', many: 'Dialogues' },
  commands: { one: 'commande', many: 'Commandes' },
  hints: { one: 'indice', many: 'Indices' },
  inbound: { one: 'réaction', many: 'Réactions' },
  variables: { one: 'variable', many: 'Variables' },
  topics: { one: 'fil', many: 'Fils de discussion' },
  blocks: { one: 'bloc', many: 'Blocs logiques' },
};

export { uniqueId };

/** Entities that may carry a program and carry none yet. */
export function freeTerminalEntities(room: EditRoom) {
  const driven = new Set((room.terminals ?? []).map(program => program.entity));
  return room.entities.filter(entity => (terminalEntityTypes as readonly string[]).includes(entity.mechanism?.type ?? '') && !driven.has(entity.id));
}

function withTerminals<R extends EditRoom>(room: R, terminals: readonly TerminalProgram[]): R {
  return { ...room, terminals: [...terminals] };
}

/** Replaces one program (by its id). */
export function setProgram<R extends EditRoom>(room: R, program: TerminalProgram, previousId = program.id): R {
  const terminals = room.terminals ?? [];
  if (!terminals.some(item => item.id === previousId)) throw new Error(`Terminal inconnu : ${previousId}`);
  const next = terminals.map(item => (item.id === previousId ? program : item));
  if (previousId === program.id) return withTerminals(room, next);
  // A renamed program keeps its scenarios, and the reactions that listen to it or order it follow.
  const scenarios = room.terminalScenarios?.map(scenario => (scenario.terminal === previousId ? { ...scenario, terminal: program.id } : scenario));
  const rename = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(rename);
    if (!value || typeof value !== 'object') return value;
    const record = value as Record<string, unknown>;
    const copy = Object.fromEntries(Object.entries(record).map(([key, item]) => [key, rename(item)]));
    if ((record.do === 'terminal' || record.on === 'terminal') && record.terminal === previousId) copy.terminal = program.id;
    return copy;
  };
  const reactions = (room as { reactions?: unknown }).reactions;
  return { ...withTerminals(room, next), ...(scenarios ? { terminalScenarios: scenarios } : {}), ...(reactions ? { reactions: rename(reactions) } : {}) };
}

/** A new program from a model, on a free entity. */
/**
 * One terminal per level (docs/48 § 8): the room's program, if any. The engine could run several;
 * the Lab creates one, and the checker flags a room that holds more.
 */
export function levelProgram(room: EditRoom) {
  return room.terminals?.[0];
}

function refuseSecond(room: EditRoom) {
  const existing = levelProgram(room);
  if (!existing) return;
  const entity = room.entities.find(item => item.id === existing.entity);
  throw new Error(`Un seul terminal par niveau : « ${entity?.label ?? existing.label} » est déjà programmé. Déplacez son programme ou supprimez-le d’abord.`);
}

export function addProgram<R extends EditRoom>(room: R, template: string, entity: string, label?: string): { room: R; id: string } {
  refuseSecond(room);
  const target = freeTerminalEntities(room).find(item => item.id === entity);
  if (!target) throw new Error('Cet objet ne peut pas recevoir de programme (ni terminal de ZIA, ni terminal libre).');
  const id = uniqueId(entity, (room.terminals ?? []).map(program => program.id));
  const program = fromTemplate(template, id, entity, label ?? target.label);
  return { room: withTerminals(room, [...(room.terminals ?? []), program]), id };
}

/** The program goes to another console or terminal of the room (its scenarios and references follow: same id). */
export function moveProgram<R extends EditRoom>(room: R, id: string, entity: string): R {
  const program = room.terminals?.find(item => item.id === id);
  if (!program) throw new Error(`Terminal inconnu : ${id}`);
  if (program.entity === entity) return room;
  if (!freeTerminalEntities(room).some(item => item.id === entity)) throw new Error('Choisissez un terminal de ZIA ou un terminal sans programme.');
  return setProgram(room, { ...program, entity });
}

/** Removes a program and its scenarios (the entity stays, with its own behaviour). */
export function removeProgram<R extends EditRoom>(room: R, id: string): R {
  const scenarios = room.terminalScenarios?.filter(scenario => scenario.terminal !== id);
  return { ...withTerminals(room, (room.terminals ?? []).filter(program => program.id !== id)), ...(room.terminalScenarios ? { terminalScenarios: scenarios } : {}) };
}

/**
 * A program read from a file (a shared library). It replaces the level's program, on the same
 * object, keeping its id (scenarios and references stay valid); in a level without a program it
 * goes on a free console or terminal.
 */
export function importProgram<R extends EditRoom>(room: R, program: TerminalProgram, entity?: string): { room: R; id: string } {
  const existing = levelProgram(room);
  if (existing) return { room: setProgram(room, { ...structuredClone(program), id: existing.id, entity: existing.entity }, existing.id), id: existing.id };
  if (!entity || !freeTerminalEntities(room).some(item => item.id === entity)) throw new Error('Choisissez un terminal de ZIA ou un terminal sans programme.');
  return { room: withTerminals(room, [{ ...structuredClone(program), entity }]), id: program.id };
}

// ---- Lists of elements ---------------------------------------------------------------------------

type Item = { readonly id: string };
function list(program: TerminalProgram, kind: ElementKind) {
  return program[kind] as readonly Item[];
}
function withList(program: TerminalProgram, kind: ElementKind, items: readonly Item[]): TerminalProgram {
  return { ...program, [kind]: items } as TerminalProgram;
}

/** A blank element of each kind, ready to fill in (valid as is). */
export function blankElement(program: TerminalProgram, kind: ElementKind): Item {
  const id = uniqueId(elementWords[kind].one, list(program, kind).map(item => item.id));
  switch (kind) {
    case 'dialogues': return { id, label: 'Nouveau dialogue', nodes: [{ id: 'debut', type: 'message', text: ['…'], as: 'terminal', repeat: 'always' }] } as Dialogue;
    case 'commands': return { id, name: id, aliases: [], match: 'normalized', help: 'visible', enabled: true, priority: 0, responses: [{ id: 'reponse', priority: 0, repeat: 'always', text: ['…'], as: 'terminal', effects: [] }] } as Item;
    case 'hints': return { id, level: 1, text: '…' } as Item;
    case 'inbound': return { id, on: { on: 'connected' }, strategy: 'store', priority: 0, dedupe: true, reevaluate: false, response: { id: 'reponse', priority: 0, repeat: 'always', text: ['…'], as: 'terminal', effects: [] } } as Item;
    case 'variables': return { id, label: 'Nouvelle variable', kind: 'flag', initial: false, scope: 'terminal' } as Item;
    // docs/49: a thread told at the next connection; a block true as soon as the terminal was visited.
    case 'topics': return { id, label: 'Nouveau fil', when: 'connection', priority: 0, once: true, response: { id: 'reponse', priority: 0, repeat: 'always', text: ['…'], as: 'terminal', effects: [] } } as Item;
    case 'blocks': return { id, label: 'Nouveau bloc', if: { count: 'visits', compare: 'at-least', value: 1 } } as Item;
  }
}

export function addElement(program: TerminalProgram, kind: ElementKind, element = blankElement(program, kind), at = list(program, kind).length): { program: TerminalProgram; id: string } {
  const items = [...list(program, kind)];
  const id = items.some(item => item.id === element.id) ? uniqueId(element.id, items.map(item => item.id)) : element.id;
  items.splice(at, 0, { ...structuredClone(element), id });
  return { program: withList(program, kind, items), id };
}

export function replaceElement(program: TerminalProgram, kind: ElementKind, index: number, element: Item): TerminalProgram {
  const items = [...list(program, kind)];
  if (!items[index]) throw new Error('Élément introuvable.');
  items[index] = element;
  return withList(program, kind, items);
}

export function removeElement(program: TerminalProgram, kind: ElementKind, index: number): TerminalProgram {
  return withList(program, kind, list(program, kind).filter((_, at) => at !== index));
}

/** A copy right after it, under a new id (its inner ids stay: they are local to it). */
export function duplicateElement(program: TerminalProgram, kind: ElementKind, index: number) {
  const item = list(program, kind)[index];
  if (!item) throw new Error('Élément introuvable.');
  return addElement(program, kind, { ...structuredClone(item), id: `${item.id}-copie` }, index + 1);
}

/** Moves an element up (-1) or down (+1); the order of commands and responses is their priority order. */
export function moveElement(program: TerminalProgram, kind: ElementKind, index: number, delta: -1 | 1): TerminalProgram {
  const items = [...list(program, kind)];
  const target = index + delta;
  if (!items[index] || !items[target]) return program;
  [items[index], items[target]] = [items[target]!, items[index]!];
  return withList(program, kind, items);
}

// ---- Dialogue nodes ------------------------------------------------------------------------------

/** A node of the type asked, valid as is (its destination: none, the next in the list). */
export function blankNode(dialogue: Dialogue, type: NodeType, program?: Pick<TerminalProgram, 'variables' | 'dialogues'>): DialogueNode {
  const id = uniqueId(type, dialogue.nodes.map(node => node.id));
  const variable = program?.variables[0];
  switch (type) {
    case 'message': return { id, type, text: ['…'], as: 'terminal', repeat: 'always' };
    case 'choice': return { id, type, text: 'Que voulez-vous faire ?', choices: [{ id: 'a', label: 'Choix A', effects: [] }] };
    case 'input': return { id, type, text: 'Votre réponse :', accept: { match: 'normalized', accept: ['oui'] }, effects: [] };
    case 'condition': return { id, type, if: { count: 'visits', compare: 'at-least', value: 1 } };
    case 'branch': return { id, type, branches: [{ if: { count: 'visits', compare: 'at-least', value: 2 }, next: dialogue.nodes[0]!.id }] };
    case 'action': return { id, type, effects: [{ do: 'print', text: '…', as: 'system' }] };
    case 'emit': return { id, type, message: 'signal' };
    case 'wait-signal': return { id, type, message: 'signal', timeout: 5 };
    case 'wait': return { id, type, seconds: 1 };
    case 'hint': return { id, type };
    case 'animation': return { id, type, face: 'happy' };
    case 'sound': return { id, type, cue: 'click' };
    case 'set-var': return { id, type, var: variable?.id ?? 'variable', value: variable ? variableStart(variable) : true };
    case 'mode': return { id, type, mode: 'command' };
    case 'call': return { id, type, dialogue: program?.dialogues.find(item => item.id !== dialogue.id)?.id ?? program?.dialogues[0]?.id ?? 'dialogue' };
    case 'zia': return { id, type, say: 'yes' };
    case 'return': return { id, type };
    case 'end': return { id, type };
  }
}
export { nodeTypes };

/** Inserts a node after `after` (or at the end), at a position next to it in the graph. */
export function addNode(dialogue: Dialogue, type: NodeType, after?: string, program?: Pick<TerminalProgram, 'variables' | 'dialogues'>): { dialogue: Dialogue; id: string } {
  const node = blankNode(dialogue, type, program);
  const index = after === undefined ? dialogue.nodes.length : dialogue.nodes.findIndex(item => item.id === after) + 1;
  const layout = layoutDialogue(dialogue);
  const from = after ? layout.get(after) : undefined;
  const placed = { ...node, at: from ? [from[0], from[1] + 110] : [0, dialogue.nodes.length * 110] } as DialogueNode;
  const nodes = [...dialogue.nodes];
  nodes.splice(index <= 0 ? nodes.length : index, 0, placed);
  return { dialogue: { ...dialogue, nodes }, id: node.id };
}

/** Removes a node; the arrows that led to it now lead nowhere named (the next in the list). */
export function removeNode(dialogue: Dialogue, id: string): Dialogue {
  return removeNodes(dialogue, [id]);
}

/** The graph's « connect »: `from` now leads to `to` (the arrow is chosen as {@link linkNodes} says). */
export function connectNodes(dialogue: Dialogue, from: string, to: string, key?: string): Dialogue {
  return linkNodes(dialogue, from, to, key).dialogue;
}

export function moveNodeTo(dialogue: Dialogue, id: string, at: readonly [number, number]): Dialogue {
  const point: [number, number] = [Math.round(Math.max(-5000, Math.min(5000, at[0]))), Math.round(Math.max(-5000, Math.min(5000, at[1])))];
  return { ...dialogue, nodes: dialogue.nodes.map(node => (node.id === id ? { ...node, at: point } : node)) };
}

/**
 * Where each node is drawn: its own `at`, or a layered layout (depth from the first node by its
 * exits, columns by order of discovery). Deterministic: the same dialogue, the same picture.
 */
export function layoutDialogue(dialogue: Dialogue): Map<string, [number, number]> {
  const index = new Map(dialogue.nodes.map((node, at) => [node.id, at]));
  const depth = new Map<string, number>();
  const queue: string[] = [dialogue.nodes[0]!.id];
  depth.set(queue[0]!, 0);
  while (queue.length) {
    const id = queue.shift()!;
    for (const next of nodeExits(dialogue, index.get(id)!)) {
      if (!index.has(next) || depth.has(next)) continue;
      depth.set(next, depth.get(id)! + 1);
      queue.push(next);
    }
  }
  let deepest = Math.max(0, ...depth.values());
  for (const node of dialogue.nodes) if (!depth.has(node.id)) depth.set(node.id, ++deepest);
  const columns = new Map<number, number>();
  const placed = new Map<string, [number, number]>();
  for (const node of dialogue.nodes) {
    const row = depth.get(node.id)!;
    const column = columns.get(row) ?? 0;
    columns.set(row, column + 1);
    placed.set(node.id, node.at ? [node.at[0], node.at[1]] : [column * 220, row * 110]);
  }
  return placed;
}

// ---- Where things are ----------------------------------------------------------------------------

/** The tab and element a path of the validator points to (relative to the room). */
export interface Place {
  readonly terminal?: string;
  readonly tab: 'general' | ElementKind | 'test';
  readonly index?: number;
  readonly node?: number;
}

export function placeOf(room: EditRoom, path: readonly (string | number)[]): Place {
  if (path[0] === 'terminalScenarios') return { tab: 'test', ...(typeof path[1] === 'number' ? { index: path[1] } : {}) };
  if (path[0] !== 'terminals' || typeof path[1] !== 'number') return { tab: 'general' };
  const terminal = room.terminals?.[path[1]]?.id;
  const kind = path[2];
  const index = typeof path[3] === 'number' ? path[3] : undefined;
  const base = terminal ? { terminal } : {};
  if (kind === 'dialogues') return { ...base, tab: 'dialogues', ...(index !== undefined ? { index } : {}), ...(path[4] === 'nodes' && typeof path[5] === 'number' ? { node: path[5] } : {}) };
  if (kind === 'commands' || kind === 'hints' || kind === 'inbound' || kind === 'variables' || kind === 'topics' || kind === 'blocks') return { ...base, tab: kind, ...(index !== undefined ? { index } : {}) };
  return { ...base, tab: 'general' };
}

/** Where an element of a program is named elsewhere in it (the inspector's « Utilisé par »). */
export function usesOf(program: TerminalProgram, kind: ElementKind, id: string): string[] {
  const found: string[] = [];
  const where = (path: readonly (string | number)[]) => path.join(' › ');
  for (const { effect, path } of programEffects(program)) {
    if ((kind === 'commands' && (effect.do === 'enable-command' || effect.do === 'disable-command') && effect.command === id)
      || (kind === 'hints' && effect.do === 'unlock-hint' && effect.hint === id)
      || (kind === 'variables' && (effect.do === 'set-var' || effect.do === 'add-var') && effect.var === id)
      || (kind === 'dialogues' && effect.do === 'goto' && effect.dialogue === id)) found.push(`effet : ${where(path)}`);
  }
  for (const { response, path } of programResponses(program)) if (kind === 'dialogues' && response.goto?.dialogue === id) found.push(`réponse : ${where(path)}`);
  for (const { condition, path } of programConditions(program)) {
    const text = JSON.stringify(condition);
    if ((kind === 'variables' && text.includes(`"var":"${id}"`)) || (kind === 'commands' && text.includes(`"command":"${id}"`))
      || (kind === 'dialogues' && text.includes(`"dialogue":"${id}"`)) || (kind === 'hints' && text.includes(`"hint":"${id}"`))
      || (kind === 'topics' && text.includes(`"topic":"${id}"`)) || (kind === 'blocks' && text.includes(`"block":"${id}"`))) found.push(`condition : ${where(path)}`);
  }
  if (kind === 'dialogues' && program.start === id) found.push('dialogue de départ');
  for (const dialogue of program.dialogues) for (const node of dialogue.nodes) {
    if (kind === 'dialogues' && node.type === 'call' && node.dialogue === id) found.push(`appel : ${dialogue.id} › ${node.id}`);
    if (kind === 'variables' && node.type === 'set-var' && node.var === id) found.push(`nœud : ${dialogue.id} › ${node.id}`);
  }
  return found;
}

/** Messages sent and listened to by the terminals and the reactions of a room (the « Signaux » tab). */
export interface MessageUse { readonly message: string; readonly senders: string[]; readonly listeners: string[] }
export function messageTable(room: EditRoom & { readonly reactions?: readonly { readonly id: string; readonly label: string; readonly when: readonly { readonly on: string; readonly message?: string }[]; readonly do: readonly unknown[] }[] | undefined }): MessageUse[] {
  const table = new Map<string, MessageUse>();
  const entry = (message: string) => {
    if (!table.has(message)) table.set(message, { message, senders: [], listeners: [] });
    return table.get(message)!;
  };
  const add = (into: string[], who: string) => { if (!into.includes(who)) into.push(who); };
  for (const program of room.terminals ?? []) {
    const who = `terminal « ${program.label} »`;
    for (const { effect } of programEffects(program)) if (effect.do === 'send') add(entry(effect.message).senders, who);
    for (const dialogue of program.dialogues) for (const node of dialogue.nodes) {
      if (node.type === 'emit') add(entry(node.message).senders, who);
      if (node.type === 'wait-signal') add(entry(node.message).listeners, who);
    }
    for (const inbound of program.inbound) if (inbound.on.on === 'message') add(entry(inbound.on.message).listeners, who);
    for (const { response } of programResponses(program)) if (response.await) add(entry(response.await.message).listeners, `${who} (confirmation)`);
  }
  const walk = (steps: readonly unknown[], who: string) => {
    for (const step of steps as { do: string; message?: string; then?: unknown[]; else?: unknown[]; steps?: unknown[] }[]) {
      if (step.do === 'send' && step.message) add(entry(step.message).senders, who);
      for (const inner of [step.then, step.else, step.steps]) if (Array.isArray(inner)) walk(inner, who);
    }
  };
  for (const reaction of room.reactions ?? []) {
    const who = `réaction « ${reaction.label} »`;
    for (const trigger of reaction.when) if (trigger.on === 'message' && trigger.message) add(entry(trigger.message).listeners, who);
    walk(reaction.do, who);
  }
  return [...table.values()].sort((a, b) => a.message.localeCompare(b.message));
}

/** Faces a program shows, and whether its console draws them (the « Animations » tab). */
export function faceTable(room: EditRoom & { readonly entities: readonly { readonly id: string; readonly mechanism?: { readonly type: string; readonly faces?: readonly string[] } | undefined }[] }, program: TerminalProgram) {
  const entity = room.entities.find(item => item.id === program.entity);
  const drawn = entity?.mechanism?.type === 'ai-console' ? new Set((entity.mechanism as { readonly faces?: readonly string[] }).faces ?? []) : undefined;
  const faces = new Map<string, string[]>();
  const add = (face: string | undefined, where: string) => {
    if (!face) return;
    if (!faces.has(face)) faces.set(face, []);
    faces.get(face)!.push(where);
  };
  add(program.idleFace, 'expression au repos');
  for (const { effect, path } of programEffects(program)) if (effect.do === 'face') add(effect.face, path.join(' › '));
  for (const { response, path } of programResponses(program)) { add(response.face, path.join(' › ')); add(response.await?.face, `${path.join(' › ')} › confirmation`); }
  for (const dialogue of program.dialogues) for (const node of dialogue.nodes) if ((node.type === 'message' || node.type === 'animation') && node.face) add(node.face, `${dialogue.id} › ${node.id}`);
  for (const hint of program.hints) add(hint.face, `indice ${hint.id}`);
  return [...faces].map(([face, where]) => ({ face, where, drawn: drawn ? drawn.has(face) : undefined }));
}

/**
 * A copy of `value` with the part at `path` replaced (undefined: an object's entry is removed, an
 * array's item taken out). The forms of the page write deep into a program with it.
 */
export function setIn<T>(value: T, path: readonly (string | number)[], next: unknown): T {
  if (!path.length) return next as T;
  const [head, ...rest] = path;
  if (Array.isArray(value)) {
    const index = Number(head);
    if (!Number.isInteger(index) || index < 0 || index > value.length) throw new Error('Chemin introuvable.');
    const inner = setIn(value[index], rest, next);
    const copy = [...value];
    if (inner === undefined && !rest.length) copy.splice(index, 1); else copy[index] = inner;
    return copy as T;
  }
  if (!value || typeof value !== 'object') {
    if (next === undefined) return value;
    throw new Error('Chemin introuvable.');
  }
  const copy = { ...(value as Record<string, unknown>) };
  const inner = setIn(copy[String(head)], rest, next);
  if (inner === undefined) delete copy[String(head)]; else copy[String(head)] = inner;
  return copy as T;
}

/** The part of `value` at `path`. */
export function getIn(value: unknown, path: readonly (string | number)[]): unknown {
  let item = value;
  for (const part of path) item = item && typeof item === 'object' ? (item as Record<string, unknown>)[String(part)] : undefined;
  return item;
}

/**
 * A message renamed everywhere in the room: sent and awaited by the terminals, listened to and
 * sent by the reactions, played by the test scenarios (the « Signaux » tab). Messages have no list
 * of their own: they exist where they are used, so renaming is the one edit they need.
 */
export function renameMessage<R extends EditRoom & { readonly reactions?: readonly unknown[] | undefined }>(room: R, from: string, to: string): R {
  if (!/^[a-z][a-z0-9-]{0,63}$/.test(to)) throw new Error('Un message a un nom : lettres minuscules, chiffres et tirets.');
  if (from === to) return room;
  if (messageTable(room as Parameters<typeof messageTable>[0]).some(entry => entry.message === to)) throw new Error(`« ${to} » est déjà un message de la salle : les deux se confondraient.`);
  const walk = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(walk);
    if (!value || typeof value !== 'object') return value;
    const record = value as Record<string, unknown>;
    const copy = Object.fromEntries(Object.entries(record).map(([key, item]) => [key, walk(item)]));
    // A message is named by `message` (sending, awaiting, listening, scenario steps) or `received` (a condition term).
    if (record.message === from) copy.message = to;
    if (record.received === from) copy.received = to;
    return copy;
  };
  return {
    ...room,
    ...(room.terminals ? { terminals: walk(room.terminals) } : {}),
    ...(room.reactions ? { reactions: walk(room.reactions) } : {}),
    ...(room.terminalScenarios ? { terminalScenarios: walk(room.terminalScenarios) } : {}),
  } as R;
}

/** Faces added to what an AGI-R console draws (16 at most): the « Animations » tab. */
export function addConsoleFaces<R extends EditRoom>(room: R, entity: string, faces: readonly string[]): R {
  const target = room.entities.find(item => item.id === entity);
  if (target?.mechanism?.type !== 'ai-console') throw new Error('Seul un terminal de ZIA dessine des visages.');
  const mechanism = target.mechanism as { readonly type: string; readonly faces: readonly string[] };
  const next = [...new Set([...mechanism.faces, ...faces])];
  if (next.length > 16) throw new Error('Une console dessine 16 visages au plus : retirez-en dans l’inspecteur de « Construire ».');
  return { ...room, entities: room.entities.map(item => (item.id === entity ? { ...item, mechanism: { ...mechanism, faces: next } } : item)) } as R;
}
