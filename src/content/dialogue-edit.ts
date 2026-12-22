import type { AiCastId } from './ai-cast';
import { DIALOGUE_LIMITS, dialoguesSchema, type Dialogue, type DialogueNode, type DialogueNodeKind } from './dialogues';
import type { Room } from './room';

/**
 * Edits of the dialogues of the level's AIs (lot DG-2, docs/98): pure functions of the node editor
 * of the ZIA tab — a new dialogue, a node added after an output, linked, moved, changed, removed.
 * Each returns a new dialogue (or room); the Lab commits it as one undo step.
 */

/** One output of a node, as the editor draws it: its key, its label, where it leads. */
export interface NodeOut {
  readonly key: string;
  readonly label: string;
  readonly next?: string | undefined;
  readonly send?: string | undefined;
}

/** The outputs of one node: « suite », one per choice, one per group of words and « autre chose ». */
export function nodeOuts(node: DialogueNode): NodeOut[] {
  switch (node.kind) {
    case 'choice': return node.choices.map((choice, at) => ({ key: `choice.${at}`, label: choice.label, next: choice.next, send: choice.send }));
    case 'typed': return [
      ...node.outs.map((out, at) => ({ key: `out.${at}`, label: out.label, next: out.next, send: out.send })),
      { key: 'other', label: 'autre chose', next: node.other?.next, send: node.other?.send },
    ];
    case 'if': return [
      { key: 'then', label: 'oui', next: node.then?.next, send: node.then?.send },
      { key: 'else', label: 'non', next: node.else?.next, send: node.else?.send },
    ];
    case 'end': return [];
    default: return [{ key: 'next', label: 'suite', next: node.next, send: node.send }];
  }
}

const NODE_W = 180;
const COLUMN = 230;
const ROW = 110;

/** Where each node is drawn: its own place, else laid out by depth from the start. */
export function dialogueLayout(dialogue: Dialogue): Map<string, [number, number]> {
  const places = new Map<string, [number, number]>();
  const depth = new Map<string, number>();
  const start = dialogue.nodes.find(node => node.kind === 'start');
  const byId = new Map(dialogue.nodes.map(node => [node.id, node]));
  const queue = start ? [start.id] : [];
  if (start) depth.set(start.id, 0);
  while (queue.length) {
    const id = queue.shift()!;
    const node = byId.get(id);
    if (!node) continue;
    for (const out of nodeOuts(node)) if (out.next && !depth.has(out.next)) { depth.set(out.next, depth.get(id)! + 1); queue.push(out.next); }
  }
  const rows = new Map<number, number>();
  for (const node of dialogue.nodes) {
    const column = depth.get(node.id) ?? Math.max(0, ...depth.values()) + 1;
    const row = rows.get(column) ?? 0;
    rows.set(column, row + 1);
    places.set(node.id, node.at ? [node.at[0], node.at[1]] : [column * COLUMN, row * ROW]);
  }
  return places;
}
export const DIALOGUE_NODE_SIZE = { width: NODE_W, row: 22, head: 40 } as const;

/** A free id from `base` among `taken`. */
export function freeId(base: string, taken: Iterable<string>) {
  const used = new Set(taken);
  const root = base.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^[^a-z]+|-+$/g, '').slice(0, 32) || 'n';
  if (!used.has(root)) return root;
  for (let n = 2; ; n++) if (!used.has(`${root}-${n}`)) return `${root}-${n}`;
}

/** The node a kind starts as, at `at`. */
export function defaultNode(kind: DialogueNodeKind, id: string, at?: [number, number]): DialogueNode {
  const place = at ? { at: [Math.round(at[0]), Math.round(at[1])] as [number, number] } : {};
  switch (kind) {
    case 'start': return { kind, id, ...place };
    case 'say': return { kind, id, ...place, channel: 'notify', text: 'Bonjour.' };
    case 'choice': return { kind, id, ...place, text: 'Tu es d’accord ?', choices: [{ label: 'Oui' }, { label: 'Non' }] };
    case 'typed': return { kind, id, ...place, text: 'Écris-moi un mot.', outs: [{ label: 'oui', words: ['oui'] }] };
    case 'wait': return { kind, id, ...place, seconds: 2, look: 'thinking' };
    case 'mood': return { kind, id, ...place, mood: 'happy' };
    case 'face': return { kind, id, ...place, face: 'happy', seconds: 2 };
    case 'if': return { kind, id, ...place, if: { mode: 'all', terms: [{ ziaAffection: 'at-least', value: 50 }] } };
    case 'end': return { kind, id, ...place };
  }
}

/** A new dialogue of `who`: a start, a message, an end. */
export function newDialogue(room: Pick<Room, 'dialogues'>, label: string, who?: AiCastId): Dialogue {
  const id = freeId(label, (room.dialogues ?? []).map(item => item.id));
  return {
    id, label, ...(who && who !== 'zia' ? { who } : {}),
    nodes: [
      { kind: 'start', id: 'depart', at: [0, 0], next: 'message' },
      { kind: 'say', id: 'message', at: [COLUMN, 0], channel: 'notify', text: 'Bonjour.', next: 'fin' },
      { kind: 'end', id: 'fin', at: [2 * COLUMN, 0] },
    ],
  };
}

/** The room with `dialogue` in place of the one of the same id (or added). Undefined if invalid. */
export function withDialogue(room: Room, dialogue: Dialogue, previous = dialogue.id): Room | undefined {
  const list = room.dialogues ?? [];
  const at = list.findIndex(item => item.id === previous);
  const next = at < 0 ? [...list, dialogue] : list.map((item, index) => index === at ? dialogue : item);
  if (next.length > DIALOGUE_LIMITS.dialogues || !dialoguesSchema.safeParse(next).success) return undefined;
  // Renamed: the reactions that start it follow.
  const reactions = previous !== dialogue.id && room.reactions
    ? room.reactions.map(reaction => ({ ...reaction, do: reaction.do.map(step => step.do === 'dialogue' && step.dialogue === previous ? { ...step, dialogue: dialogue.id } : step) }))
    : room.reactions;
  return { ...room, dialogues: next, ...(reactions ? { reactions } : {}) };
}

/** The room without the dialogue `id`; the reactions that started it lose that step. */
export function withoutDialogue(room: Room, id: string): Room {
  const dialogues = (room.dialogues ?? []).filter(item => item.id !== id);
  const rest = { ...room };
  delete rest.dialogues;
  const reactions = room.reactions?.map(reaction => ({ ...reaction, do: reaction.do.filter(step => !(step.do === 'dialogue' && step.dialogue === id)) }));
  return { ...rest, ...(dialogues.length ? { dialogues } : {}), ...(reactions ? { reactions } : {}) } as Room;
}

/** The reactions of Orchestrer that start a dialogue. */
export function dialogueStarters(room: Pick<Room, 'reactions'>, id: string) {
  return (room.reactions ?? []).filter(reaction => reaction.do.some(step => step.do === 'dialogue' && step.dialogue === id));
}

const mapNode = (dialogue: Dialogue, id: string, change: (node: DialogueNode) => DialogueNode): Dialogue =>
  ({ ...dialogue, nodes: dialogue.nodes.map(node => node.id === id ? change(node) : node) });

type Exit = { next?: string | undefined; send?: string | undefined };
/** A copy of an exit with `key` set (removed when empty). */
function setKey(item: Exit, key: 'next' | 'send', value: string | undefined): Exit {
  const copy = { ...item };
  if (value) copy[key] = value; else delete copy[key];
  return copy;
}

/** Changes the exit `key` of node `id` (« next », « choice.N », « out.N », « other », « then », « else »). */
function changeExit(dialogue: Dialogue, id: string, key: string, field: 'next' | 'send', value: string | undefined): Dialogue {
  const [part, index] = key.split('.') as [string, string | undefined];
  return mapNode(dialogue, id, node => {
    if (node.kind === 'choice' && part === 'choice') return { ...node, choices: node.choices.map((choice, at) => at === Number(index) ? { ...choice, ...setKey(choice, field, value), label: choice.label } as typeof choice : choice) };
    if (node.kind === 'typed' && part === 'out') return { ...node, outs: node.outs.map((out, at) => at === Number(index) ? setKey(out, field, value) as typeof out : out) };
    const branch = node.kind === 'typed' && part === 'other' ? 'other' : node.kind === 'if' && (part === 'then' || part === 'else') ? part : undefined;
    if (branch) {
      const holder = node as Record<string, unknown>;
      const exit = setKey((holder[branch] as Exit | undefined) ?? {}, field, value);
      const copy = { ...holder };
      if (Object.keys(exit).length) copy[branch] = exit; else delete copy[branch];
      return copy as DialogueNode;
    }
    if (node.kind === 'end') return field === 'send' ? setKey(node, 'send', value) as DialogueNode : node;
    if (node.kind !== 'choice' && node.kind !== 'typed' && node.kind !== 'if' && part === 'next') return setKey(node, field, value) as DialogueNode;
    return node;
  });
}

/** Sets where the output `key` of node `id` leads (undefined: nowhere, the dialogue ends there). */
export function linkOut(dialogue: Dialogue, id: string, key: string, to: string | undefined): Dialogue {
  return changeExit(dialogue, id, key, 'next', to === id ? undefined : to);
}

/** Sets the level's message an output sends (empty: none). */
export function sendOut(dialogue: Dialogue, id: string, key: string, message: string): Dialogue {
  return changeExit(dialogue, id, key, 'send', message || undefined);
}

/**
 * Adds a node of `kind`. After `from` (a node and one of its outputs): placed to its right, that
 * output leads to it and the new node leads where the output led. Returns the dialogue and the id.
 */
export function addNode(dialogue: Dialogue, kind: DialogueNodeKind, from?: { node: string; key: string }): { dialogue: Dialogue; id: string } | undefined {
  if (kind === 'start' || dialogue.nodes.length >= DIALOGUE_LIMITS.nodes) return undefined;
  const id = freeId(kind === 'say' ? 'message' : kind === 'choice' ? 'question' : kind === 'typed' ? 'question-texte' : kind === 'wait' ? 'attente' : kind === 'mood' ? 'humeur' : kind === 'face' ? 'animation' : kind === 'if' ? 'condition' : 'fin', dialogue.nodes.map(node => node.id));
  const places = dialogueLayout(dialogue);
  const source = from ? dialogue.nodes.find(node => node.id === from.node) : undefined;
  const sourceAt = source ? places.get(source.id) : undefined;
  const outs = source ? nodeOuts(source) : [];
  const row = Math.max(0, outs.findIndex(out => out.key === from?.key));
  const taken = [...places.values()];
  let at: [number, number] = sourceAt ? [sourceAt[0] + COLUMN, sourceAt[1] + row * ROW * 0.6] : [Math.max(0, ...taken.map(([x]) => x)) + COLUMN, 0];
  const before = outs.find(out => out.key === from?.key)?.next;
  // LIENS-9: inserted between two nodes side by side, it takes the place and what follows makes room.
  const ahead = before && kind !== 'end' ? places.get(before) : undefined;
  let nodes = dialogue.nodes;
  if (ahead && Math.abs(ahead[0] - at[0]) < NODE_W && Math.abs(ahead[1] - at[1]) < 70) {
    nodes = nodes.map(item => {
      const place = places.get(item.id)!;
      return place[0] >= ahead[0] ? { ...item, at: [place[0] + COLUMN, place[1]] as [number, number] } : item;
    });
    taken.length = 0;
  }
  while (taken.some(([x, y]) => Math.abs(x - at[0]) < NODE_W && Math.abs(y - at[1]) < 70)) at = [at[0], at[1] + ROW];
  let node = defaultNode(kind, id, at);
  if (before && node.kind !== 'end') node = linkOut({ id: 'x', label: 'x', nodes: [node] }, id, nodeOuts(node)[0]!.key, before).nodes[0]!;
  let next: Dialogue = { ...dialogue, nodes: [...nodes, node] };
  if (source && from) next = linkOut(next, source.id, from.key, id);
  return { dialogue: next, id };
}

/** The first output of a node that leads nowhere (where « add after » puts the next node). */
export function freeOut(node: DialogueNode) {
  const outs = nodeOuts(node);
  return outs.find(out => !out.next) ?? outs[0];
}

/**
 * LIENS-9 (docs/140): where the next node goes when none is chosen, the end of the conversation:
 * the first output on the way from the start that leads nowhere, or to an end. Undefined past a
 * question whose answers all lead somewhere: the author says which one goes on.
 */
export function tailOut(dialogue: Dialogue): { node: string; key: string; label: string } | undefined {
  const seen = new Set<string>();
  let node: DialogueNode | undefined = dialogue.nodes.find(item => item.kind === 'start');
  while (node && !seen.has(node.id)) {
    seen.add(node.id);
    const outs = nodeOuts(node);
    const free = outs.find(out => !out.next || dialogue.nodes.find(item => item.id === out.next)?.kind === 'end');
    if (free) return { node: node.id, key: free.key, label: free.label };
    if (outs.length !== 1) return undefined;
    node = dialogue.nodes.find(item => item.id === outs[0]!.next);
  }
  return undefined;
}

/** Removes a node (not the start); the outputs that led to it lead nowhere. */
export function removeNode(dialogue: Dialogue, id: string): Dialogue {
  const node = dialogue.nodes.find(item => item.id === id);
  if (!node || node.kind === 'start') return dialogue;
  let next: Dialogue = { ...dialogue, nodes: dialogue.nodes.filter(item => item.id !== id) };
  for (const other of next.nodes) for (const out of nodeOuts(other)) if (out.next === id) next = linkOut(next, other.id, out.key, undefined);
  return next;
}

export function moveNode(dialogue: Dialogue, id: string, at: [number, number]): Dialogue {
  return mapNode(dialogue, id, node => ({ ...node, at: [Math.round(at[0]), Math.round(at[1])] }));
}

/** Replaces node `id` (its id may change: the links follow). */
export function replaceNode(dialogue: Dialogue, id: string, node: DialogueNode): Dialogue {
  let next = mapNode(dialogue, id, () => node);
  if (node.id !== id) for (const other of next.nodes) for (const out of nodeOuts(other)) if (out.next === id) next = linkOut(next, other.id, out.key, node.id);
  return next;
}

/**
 * The family of a node, by what kind of message it is (docs/108 § 4, greg 2026-12-18: one colour per
 * type of message): plain text, a question with answers, a written answer or a message sent to the
 * level's logic, an image; everything else steers the conversation.
 */
export type NodeFamily = 'text' | 'question' | 'written' | 'image' | 'control';
export const NODE_FAMILIES: Readonly<Record<NodeFamily, { readonly label: string; readonly colour: string }>> = {
  text: { label: 'Texte', colour: '#5fb3e8' },
  question: { label: 'Question / réponses', colour: '#e3a63b' },
  written: { label: 'Réponse écrite / déclenchement', colour: '#a77ee0' },
  image: { label: 'Image', colour: '#e07ab3' },
  control: { label: 'Suite de la conversation', colour: '#6b7c86' },
};
export function nodeFamily(node: DialogueNode): NodeFamily {
  switch (node.kind) {
    case 'say': return node.image ? 'image' : 'text';
    case 'choice': return 'question';
    case 'typed': return 'written';
    case 'end': return node.send ? 'written' : 'control';
    default: return 'control';
  }
}

/** How many arrows reach each node: two answers that join the same follow-up show it (docs/108 § 4). */
export function incomingCounts(dialogue: Dialogue): Map<string, number> {
  const counts = new Map<string, number>();
  for (const node of dialogue.nodes) for (const out of nodeOuts(node)) if (out.next) counts.set(out.next, (counts.get(out.next) ?? 0) + 1);
  return counts;
}

/**
 * ZUX-1 (docs/126): a copy of node `id`, beside it, under a free name. Its outputs lead where the
 * original's lead (two branches that join the same follow-up in one gesture); nothing leads to it
 * yet. The start is never copied.
 */
export function duplicateNode(dialogue: Dialogue, id: string): { dialogue: Dialogue; id: string } | undefined {
  const node = dialogue.nodes.find(item => item.id === id);
  if (!node || node.kind === 'start' || dialogue.nodes.length >= DIALOGUE_LIMITS.nodes) return undefined;
  const copyId = freeId(id, dialogue.nodes.map(item => item.id));
  const at = dialogueLayout(dialogue).get(id) ?? [0, 0];
  const taken = [...dialogueLayout(dialogue).values()];
  let place: [number, number] = [at[0] + 30, at[1] + 70];
  while (taken.some(([x, y]) => Math.abs(x - place[0]) < 20 && Math.abs(y - place[1]) < 40)) place = [place[0] + 30, place[1] + 70];
  const copy = { ...structuredClone(node), id: copyId, at: [Math.round(place[0]), Math.round(place[1])] as [number, number] };
  return { dialogue: { ...dialogue, nodes: [...dialogue.nodes, copy as DialogueNode] }, id: copyId };
}

/** ZUX-1: every node back to its place by depth from the start (the « Ranger » button). */
export function tidyDialogue(dialogue: Dialogue): Dialogue {
  return { ...dialogue, nodes: dialogue.nodes.map(node => { const rest = { ...node }; delete rest.at; return rest; }) };
}

