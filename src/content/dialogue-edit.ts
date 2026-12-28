import type { AiCastId } from './ai-cast';
import { DIALOGUE_EDGE, DIALOGUE_LIMITS, dialoguesSchema, exitTargets, nodeOuts, type Dialogue, type DialogueChannel, type DialogueExit, type DialogueNode, type DialogueNodeKind } from './dialogues';
import type { Room } from './room';

export { nodeOuts, type NodeOut } from './dialogues';

/**
 * Edits of the dialogues of the level's AIs (lot DG-2, docs/98): pure functions of the node editor
 * of the ZIA tab — a new dialogue, a node added after an output, linked, moved, changed, removed.
 * Each returns a new dialogue (or room); the Lab commits it as one undo step.
 */

const NODE_W = 196;
const COLUMN = 230;
const ROW = 110;
/** Least room between two nodes one above the other. */
const GAP = 14;

/**
 * Where each node is drawn: its own place, else laid out by depth from the start. ZN-1: with the
 * height of the nodes, those that would cover another go down just under it.
 */
export function dialogueLayout(dialogue: Dialogue, height?: (node: DialogueNode) => number): Map<string, [number, number]> {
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
    for (const next of nodeOuts(node).flatMap(exitTargets)) if (!depth.has(next)) { depth.set(next, depth.get(id)! + 1); queue.push(next); }
  }
  // The end stands after all that leads to it.
  for (const end of dialogue.nodes) if (end.kind === 'end' && depth.has(end.id)) {
    depth.set(end.id, 1 + Math.max(0, ...dialogue.nodes.filter(node => nodeOuts(node).some(out => exitTargets(out).includes(end.id))).map(node => depth.get(node.id) ?? 0)));
  }
  const rows = new Map<number, number>();
  for (const node of dialogue.nodes) {
    const column = depth.get(node.id) ?? Math.max(0, ...depth.values()) + 1;
    const row = rows.get(column) ?? 0;
    rows.set(column, row + 1);
    places.set(node.id, node.at ? [node.at[0], node.at[1]] : [column * COLUMN, row * ROW]);
  }
  if (height) {
    const drawn: { x: number; y: number; bottom: number }[] = [];
    for (const node of [...dialogue.nodes].sort((a, b) => places.get(a.id)![1] - places.get(b.id)![1])) {
      const place = places.get(node.id)!;
      const tall = height(node);
      for (let hit; (hit = drawn.find(other => Math.abs(other.x - place[0]) < NODE_W && place[1] < other.bottom + GAP && other.y < place[1] + tall + GAP));) place[1] = hit.bottom + GAP;
      drawn.push({ x: place[0], y: place[1], bottom: place[1] + tall });
    }
  }
  return places;
}
export const DIALOGUE_NODE_SIZE = { width: NODE_W, row: 22 } as const;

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
    case 'cases': return { kind, id, ...place, cases: [{ if: { mode: 'all', terms: [{ ziaAffection: 'at-least', value: 70 }] } }, { if: { mode: 'all', terms: [{ ziaAffection: 'at-least', value: 40 }] } }] };
    case 'loop': return { kind, id, ...place, mode: 'times', times: 3 };
    case 'net': return { kind, id, ...place };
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

/** An exit without its empty keys: `also` only beside `next`, `vary` only with several nodes. */
function tidyExit(exit: DialogueExit): DialogueExit {
  const [next, ...also] = [...new Set(exitTargets(exit))].slice(0, DIALOGUE_LIMITS.also + 1);
  return { ...(next ? { next } : {}), ...(exit.send ? { send: exit.send } : {}), ...(also.length ? { also, ...(exit.vary === 'order' ? { vary: exit.vary } : {}) } : {}) };
}

/** Changes the exit `key` of node `id` (« next », « choice.N », « out.N », « case.N », « other », « then », « body »…). */
function changeExit(dialogue: Dialogue, id: string, key: string, change: (exit: DialogueExit) => DialogueExit): Dialogue {
  const [part, index] = key.split('.') as [string, string | undefined];
  /** The holder (a node, a choice…) with its exit changed, its other fields kept. */
  const within = <T extends object>(holder: T): T => {
    const rest = { ...holder } as Record<string, unknown>;
    for (const name of ['next', 'send', 'also', 'vary']) delete rest[name];
    return { ...rest, ...tidyExit(change(holder as DialogueExit)) } as T;
  };
  return mapNode(dialogue, id, node => {
    if (node.kind === 'end') return within(node);
    if (!nodeOuts(node).some(out => out.key === key)) return node;
    const nth = <T extends object>(items: readonly T[]) => items.map((item, at) => at === Number(index) ? within(item) : item);
    if (part === 'choice' && node.kind === 'choice') return { ...node, choices: nth(node.choices) };
    if (part === 'out' && node.kind === 'typed') return { ...node, outs: nth(node.outs) };
    if (part === 'case' && node.kind === 'cases') return { ...node, cases: nth(node.cases) };
    if (part === 'next') return within(node);
    const copy = { ...node } as Record<string, unknown>;
    const exit = tidyExit(change((copy[part] as DialogueExit | undefined) ?? {}));
    if (Object.keys(exit).length) copy[part] = exit; else delete copy[part];
    return copy as DialogueNode;
  });
}

/** Sets where the output `key` of node `id` leads (undefined: nowhere, the dialogue ends there). */
export function linkOut(dialogue: Dialogue, id: string, key: string, to: string | undefined): Dialogue {
  return changeExit(dialogue, id, key, exit => ({ send: exit.send, ...(to && to !== id ? { next: to } : {}) }));
}

/** Sets the level's message an output sends (empty: none). */
export function sendOut(dialogue: Dialogue, id: string, key: string, message: string): Dialogue {
  return changeExit(dialogue, id, key, exit => ({ ...exit, send: message || undefined }));
}

/** ZN-1 (docs/166): one more node the output may lead to; one of them is picked each time. */
export function addAnswer(dialogue: Dialogue, id: string, key: string, to: string): Dialogue {
  return to === id ? dialogue : changeExit(dialogue, id, key, exit => (exit.next ? { ...exit, also: [...exit.also ?? [], to] } : { ...exit, next: to }));
}

/** ZN-1: the output no longer leads to `to` (its other nodes stay). */
export function dropAnswer(dialogue: Dialogue, id: string, key: string, to: string): Dialogue {
  return changeExit(dialogue, id, key, exit => {
    const [next, ...also] = exitTargets(exit).filter(item => item !== to);
    return { ...exit, next, also };
  });
}

/** ZN-1: how the output picks among its nodes. */
export function varyOut(dialogue: Dialogue, id: string, key: string, vary: 'random' | 'order'): Dialogue {
  return changeExit(dialogue, id, key, exit => ({ ...exit, vary }));
}

/** ZN-1: whether one of the ways out of `key` comes back to node `id` (the turn of a loop). */
export function comesBack(dialogue: Dialogue, id: string, key: string): boolean {
  const byId = new Map(dialogue.nodes.map(node => [node.id, node]));
  const first = byId.get(id);
  const queue = first ? nodeOuts(first).filter(out => out.key === key).flatMap(exitTargets) : [];
  const seen = new Set<string>();
  while (queue.length) {
    const at = queue.pop()!;
    if (at === id) return true;
    const node = byId.get(at);
    if (!node || seen.has(at)) continue;
    seen.add(at);
    queue.push(...nodeOuts(node).flatMap(exitTargets));
  }
  return false;
}

const NODE_NAMES: Partial<Record<DialogueNodeKind, string>> = { cases: 'cas', loop: 'boucle', net: 'reseau' };
/** The nodes made with a node (the turn of a loop, the three messages of « Selon le réseau »). */
const COMPANIONS: Partial<Record<DialogueNodeKind, number>> = { loop: 1, net: 3 };
const NET_MESSAGES = [['good', 'phone', 'Je t’écris au téléphone.'], ['weak', 'notify', 'Le réseau est faible, je fais court.'], ['none', 'speaker', 'Plus de réseau : je parle par le haut-parleur.']] as const;
const NET_NAMES: Readonly<Record<DialogueChannel, string>> = { phone: 'telephone', notify: 'notification', speaker: 'haut-parleur' };

/**
 * Adds a node of `kind`. After `from` (a node and one of its outputs): placed to its right, that
 * output leads to it and the new node leads where the output led. Returns the dialogue and the id.
 * ZN-1: a loop comes with the message it repeats, « Selon le réseau » with a message per channel;
 * `answer`: one more possible answer of the output, that goes on where its first answer does.
 */
export function addNode(dialogue: Dialogue, kind: DialogueNodeKind, from?: { node: string; key: string; answer?: boolean }, channel: DialogueChannel = 'notify'): { dialogue: Dialogue; id: string } | undefined {
  if (kind === 'start' || dialogue.nodes.length + (COMPANIONS[kind] ?? 0) >= DIALOGUE_LIMITS.nodes) return undefined;
  const id = freeId(NODE_NAMES[kind] ?? (kind === 'say' ? 'message' : kind === 'choice' ? 'question' : kind === 'typed' ? 'question-texte' : kind === 'wait' ? 'attente' : kind === 'mood' ? 'humeur' : kind === 'face' ? 'animation' : kind === 'if' ? 'condition' : 'fin'), dialogue.nodes.map(node => node.id));
  const places = dialogueLayout(dialogue);
  const source = from ? dialogue.nodes.find(node => node.id === from.node) : undefined;
  const sourceAt = source ? places.get(source.id) : undefined;
  const outs = source ? nodeOuts(source) : [];
  const row = Math.max(0, outs.findIndex(out => out.key === from?.key));
  const taken = [...places.values()];
  let at: [number, number] = sourceAt ? [sourceAt[0] + COLUMN, sourceAt[1] + row * ROW * 0.6] : [Math.max(0, ...taken.map(([x]) => x)) + COLUMN, 0];
  const led = outs.find(out => out.key === from?.key)?.next;
  const beside = from?.answer ? dialogue.nodes.find(node => node.id === led) : undefined;
  const before = beside ? nodeOuts(beside)[0]?.next : led;
  // LIENS-9: inserted between two nodes side by side, it takes the place and what follows makes room.
  const ahead = before && kind !== 'end' && !beside ? places.get(before) : undefined;
  let nodes = dialogue.nodes;
  if (ahead && Math.abs(ahead[0] - at[0]) < NODE_W && Math.abs(ahead[1] - at[1]) < 70) {
    const room = COLUMN * (COMPANIONS[kind] ? 2 : 1);
    nodes = nodes.map(item => {
      const place = places.get(item.id)!;
      return place[0] >= ahead[0] ? { ...item, at: [place[0] + room, place[1]] as [number, number] } : item;
    });
    taken.length = 0;
  }
  while (taken.some(([x, y]) => Math.abs(x - at[0]) < NODE_W && Math.abs(y - at[1]) < 70)) at = [at[0], at[1] + ROW];
  let node = defaultNode(kind, id, at);
  if (node.kind === 'say') node = { ...node, channel };
  if (before && node.kind !== 'end' && node.kind !== 'net') node = linkOut({ id: 'x', label: 'x', nodes: [node] }, id, node.kind === 'loop' ? 'done' : nodeOuts(node)[0]!.key, before).nodes[0]!;
  const beyond = at[0] + COLUMN;
  const names = () => nodes.map(item => item.id).concat(id);
  if (node.kind === 'loop') {
    const turn = freeId('tour', names());
    nodes = [...nodes, { kind: 'say', id: turn, at: [beyond, at[1] + ROW], channel, text: 'Et encore une fois.', next: id }];
    node = { ...node, body: { next: turn } };
  } else if (node.kind === 'net') {
    for (const [row, [key, by, text]] of NET_MESSAGES.entries()) {
      const one = freeId(NET_NAMES[by], names());
      nodes = [...nodes, { kind: 'say', id: one, at: [beyond, at[1] + (row - 1) * ROW], channel: by, text, ...(before ? { next: before } : {}) }];
      node = { ...node, [key]: { next: one } };
    }
  }
  let next: Dialogue = { ...dialogue, nodes: [...nodes, node] };
  if (source && from) next = from.answer ? addAnswer(next, source.id, from.key, id) : linkOut(next, source.id, from.key, id);
  return { dialogue: next, id };
}

/** The first output of a node that leads nowhere (where « add after » puts the next node). */
export function freeOut(node: DialogueNode) {
  const outs = nodeOuts(node);
  return outs.find(out => !out.next) ?? outs[0];
}

/**
 * LIENS-35 (docs/140): where the next node goes after a chosen one: its first output that leads
 * nowhere, or only to the end — « Oui » before « Non », and the end moves after the new node.
 */
export function nextOut(dialogue: Dialogue, node: DialogueNode) {
  const ends = new Set(dialogue.nodes.filter(item => item.kind === 'end').map(item => item.id));
  return nodeOuts(node).find(out => !out.next || ends.has(out.next)) ?? freeOut(node);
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
  for (const other of next.nodes) for (const out of nodeOuts(other)) if (exitTargets(out).includes(id)) next = dropAnswer(next, other.id, out.key, id);
  return next;
}

export function moveNode(dialogue: Dialogue, id: string, at: [number, number]): Dialogue {
  return mapNode(dialogue, id, node => ({ ...node, at: [Math.round(at[0]), Math.round(at[1])] }));
}

/** ZIA-CHERCHE-1 (docs/226): removes several nodes at once (never the start). */
export function removeNodes(dialogue: Dialogue, ids: Iterable<string>): Dialogue {
  return [...ids].reduce(removeNode, dialogue);
}

/**
 * ZIA-CHERCHE-1: moves several nodes by the same step, from where they are drawn (`places`). The
 * step is cut short at the edge of the graph, so that the block keeps its shape.
 */
export function moveNodes(dialogue: Dialogue, places: ReadonlyMap<string, readonly [number, number]>, by: readonly [number, number]): Dialogue {
  const all = [...places.values()];
  if (!all.length) return dialogue;
  const step = ([0, 1] as const).map(axis => {
    const along = all.map(place => place[axis]);
    return Math.max(-DIALOGUE_EDGE - Math.min(...along), Math.min(DIALOGUE_EDGE - Math.max(...along), by[axis]));
  }) as [number, number];
  return [...places].reduce((next, [id, place]) => moveNode(next, id, [place[0] + step[0], place[1] + step[1]]), dialogue);
}

/** Replaces node `id` (its id may change: the links follow). */
export function replaceNode(dialogue: Dialogue, id: string, node: DialogueNode): Dialogue {
  let next = mapNode(dialogue, id, () => node);
  if (node.id !== id) for (const other of next.nodes) for (const out of nodeOuts(other)) if (exitTargets(out).includes(id)) next = changeExit(next, other.id, out.key, exit => {
    const [to, ...also] = exitTargets(exit).map(item => item === id ? node.id : item);
    return { ...exit, next: to, also };
  });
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
  for (const node of dialogue.nodes) for (const next of nodeOuts(node).flatMap(exitTargets)) counts.set(next, (counts.get(next) ?? 0) + 1);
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

