import { nextNode, type Dialogue, type DialogueNode } from './terminals';

/**
 * The arrows of a dialogue node, one by one (docs/47 § 12): « Ensuite », « Accepté » / « Refusé »,
 * « Vrai » / « Faux », each choice, each branch and « Sinon », « Reçu » / « Délai dépassé ». The
 * graph labels its edges with them and « Relier » sets one of them; the fiche shows each with its
 * own target. Also the edits of several nodes at once (copy, paste, remove, move). Pure: no DOM.
 */
/** `base`, or `base-2`, `base-3`… : the first id not taken (ids stay `[a-z][a-z0-9-]*`). */
export function uniqueId(base: string, taken: Iterable<string>) {
  const used = new Set(taken);
  const clean = base.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').replace(/^([^a-z])/, 'x$1').slice(0, 56) || 'element';
  if (!used.has(clean)) return clean;
  for (let index = 2; ; index++) if (!used.has(`${clean}-${index}`)) return `${clean}-${index}`;
}

export interface NodeOutput {
  /** `next`, `then`, `else`, `fail`, `timeoutNext`, `choices.<i>`, `branches.<i>`. */
  readonly key: string;
  readonly label: string;
  /** The node it names; undefined: the fallback below. */
  readonly target: string | undefined;
  /** Where it goes when it names none (the next node in the list, the node itself, nowhere). */
  readonly fallback: string | undefined;
  readonly fallbackLabel: string;
  /** A branch always names its node. */
  readonly required: boolean;
}

const output = (key: string, label: string, target: string | undefined, fallback: string | undefined, fallbackLabel: string, required = false): NodeOutput =>
  ({ key, label, target, fallback, fallbackLabel, required });

export function nodeOutputs(dialogue: Dialogue, index: number): NodeOutput[] {
  const node = dialogue.nodes[index];
  if (!node) return [];
  const following = nextNode(dialogue, index);
  const nextWords = following ? `— le suivant (${following}) —` : '— fin du dialogue —';
  switch (node.type) {
    case 'return': case 'end': return [];
    case 'choice': return node.choices.map((choice, at) => output(`choices.${at}`, `Choix « ${choice.label} »`, choice.next, following, nextWords));
    case 'input': return [output('next', 'Accepté', node.next, following, nextWords), output('fail', 'Refusé', node.fail, node.id, '— redemander —')];
    case 'condition': return [output('then', 'Vrai', node.then, following, nextWords), output('else', 'Faux', node.else, following, nextWords)];
    case 'branch': return [
      ...node.branches.map((branch, at) => output(`branches.${at}`, `Branche ${at + 1}`, branch.next, undefined, '', true)),
      output('else', 'Sinon', node.else, following, nextWords),
    ];
    case 'wait-signal': return [output('next', 'Reçu', node.next, following, nextWords), output('timeoutNext', 'Délai dépassé', node.timeoutNext, node.next ?? following, '— comme « Reçu » —')];
    default: return [output('next', 'Ensuite', (node as { next?: string }).next, following, nextWords)];
  }
}

/** One arrow of a node set to `target` (undefined: back to its fallback). */
export function setNodeOutput(node: DialogueNode, key: string, target: string | undefined): DialogueNode {
  const [field, at] = key.split('.') as [string, string | undefined];
  if (field === 'choices' && node.type === 'choice') {
    const index = Number(at);
    if (!node.choices[index]) throw new Error('Choix introuvable.');
    return { ...node, choices: node.choices.map((choice, position) => {
      if (position !== index) return choice;
      const copy = { ...choice };
      if (target === undefined) delete copy.next; else copy.next = target;
      return copy;
    }) };
  }
  if (field === 'branches' && node.type === 'branch') {
    const index = Number(at);
    if (!node.branches[index]) throw new Error('Branche introuvable.');
    if (target === undefined) throw new Error('Une branche mène toujours à un nœud.');
    return { ...node, branches: node.branches.map((branch, position) => (position === index ? { ...branch, next: target } : branch)) };
  }
  const allowed: Record<string, readonly string[]> = { input: ['next', 'fail'], condition: ['then', 'else'], branch: ['else'], 'wait-signal': ['next', 'timeoutNext'] };
  const fields = allowed[node.type] ?? (node.type === 'choice' || node.type === 'return' || node.type === 'end' ? [] : ['next']);
  if (!fields.includes(field)) throw new Error(`Un nœud « ${node.type} » n’a pas de sortie « ${key} ».`);
  const copy = { ...node } as Record<string, unknown>;
  if (target === undefined) delete copy[field]; else copy[field] = target;
  return copy as DialogueNode;
}

/**
 * « Relier » in the graph: `from` now leads to `to`. With `key`, that arrow; without, the only
 * arrow, or the first one still unset (a condition's « Vrai », a choice not linked yet). A node
 * whose arrows are all set says which to pick in its fiche.
 */
export function linkNodes(dialogue: Dialogue, from: string, to: string, key?: string): { dialogue: Dialogue; output: NodeOutput } {
  const index = dialogue.nodes.findIndex(node => node.id === from);
  if (index < 0 || !dialogue.nodes.some(node => node.id === to)) throw new Error('Nœud introuvable.');
  const outputs = nodeOutputs(dialogue, index);
  if (!outputs.length) throw new Error('Ce nœud termine le dialogue : il ne mène nulle part.');
  const chosen = key !== undefined ? outputs.find(item => item.key === key)
    : outputs.length === 1 ? outputs[0] : outputs.find(item => item.target === undefined && !item.required);
  if (!chosen) {
    throw new Error(key !== undefined ? 'Sortie introuvable.'
      : `« ${from} » a plusieurs sorties, toutes reliées : choisissez laquelle dans sa fiche (bouton « Relier » à côté de la sortie).`);
  }
  const node = setNodeOutput(dialogue.nodes[index]!, chosen.key, to);
  return { dialogue: { ...dialogue, nodes: dialogue.nodes.map((item, at) => (at === index ? node : item)) }, output: chosen };
}

// ---- Several nodes at once ----------------------------------------------------------------------

/** Every node id a node names (its arrows). */
function targets(node: DialogueNode): string[] {
  const found: string[] = [];
  const record = node as Record<string, unknown>;
  for (const field of ['next', 'then', 'else', 'fail', 'timeoutNext']) if (typeof record[field] === 'string') found.push(record[field] as string);
  if (node.type === 'choice') for (const choice of node.choices) if (choice.next) found.push(choice.next);
  if (node.type === 'branch') for (const branch of node.branches) found.push(branch.next);
  return found;
}

/** The node with every arrow passed through `map` (undefined: the arrow is cleared). */
function retarget(node: DialogueNode, map: (target: string) => string | undefined): DialogueNode {
  const copy = { ...node } as Record<string, unknown>;
  for (const field of ['next', 'then', 'else', 'fail', 'timeoutNext']) {
    if (typeof copy[field] !== 'string') continue;
    const next = map(copy[field] as string);
    if (next === undefined) delete copy[field]; else copy[field] = next;
  }
  if (node.type === 'choice') copy.choices = node.choices.map(choice => {
    if (!choice.next) return choice;
    const next = map(choice.next);
    const item = { ...choice };
    if (next === undefined) delete item.next; else item.next = next;
    return item;
  });
  if (node.type === 'branch') copy.branches = node.branches.flatMap(branch => { const next = map(branch.next); return next === undefined ? [] : [{ ...branch, next }]; });
  return copy as DialogueNode;
}

/** The nodes copied, in the order of the dialogue: what the clipboard keeps. */
export function copyNodes(dialogue: Dialogue, ids: readonly string[]): DialogueNode[] {
  const wanted = new Set(ids);
  return structuredClone(dialogue.nodes.filter(node => wanted.has(node.id)));
}

/**
 * Pastes copied nodes after `after` (or at the end): new ids where taken, arrows between pasted
 * nodes follow the new ids, arrows to nodes left behind kept when that node exists here, cleared
 * otherwise; placed below and to the right of where they were.
 */
export function pasteNodes(dialogue: Dialogue, nodes: readonly DialogueNode[], after?: string): { dialogue: Dialogue; ids: string[] } {
  if (!nodes.length) return { dialogue, ids: [] };
  const taken = dialogue.nodes.map(node => node.id);
  const renamed = new Map<string, string>();
  for (const node of nodes) {
    const id = uniqueId(node.id, [...taken, ...renamed.values()]);
    renamed.set(node.id, id);
  }
  const present = new Set(taken);
  const pasted = nodes.map(node => {
    const moved = retarget(node, target => renamed.get(target) ?? (present.has(target) ? target : undefined));
    const copy = { ...moved, id: renamed.get(node.id)! } as DialogueNode;
    if (copy.at) copy.at = [Math.min(5000, copy.at[0] + 40), Math.min(5000, copy.at[1] + 40)];
    return copy;
  }).filter(node => node.type !== 'branch' || node.branches.length > 0);
  const index = after === undefined ? dialogue.nodes.length : dialogue.nodes.findIndex(node => node.id === after) + 1;
  const list = [...dialogue.nodes];
  list.splice(index <= 0 ? list.length : index, 0, ...pasted);
  return { dialogue: { ...dialogue, nodes: list }, ids: pasted.map(node => node.id) };
}

/** Removes several nodes; the arrows that led to them are cleared (a dialogue keeps one node). */
export function removeNodes(dialogue: Dialogue, ids: readonly string[]): Dialogue {
  const gone = new Set(ids);
  const kept = dialogue.nodes.filter(node => !gone.has(node.id));
  if (!kept.length) throw new Error('Un dialogue garde au moins un nœud.');
  const nodes = kept.map(node => retarget(node, target => (gone.has(target) ? undefined : target))).filter(node => node.type !== 'branch' || node.branches.length > 0);
  return { ...dialogue, nodes };
}

/** Moves several nodes by the same offset (a group dragged in the graph). */
export function moveNodesBy(dialogue: Dialogue, ids: readonly string[], delta: readonly [number, number], places: ReadonlyMap<string, readonly [number, number]>): Dialogue {
  const moving = new Set(ids);
  const clamp = (value: number) => Math.round(Math.max(-5000, Math.min(5000, value)));
  return {
    ...dialogue,
    nodes: dialogue.nodes.map(node => {
      if (!moving.has(node.id)) return node;
      const from = node.at ?? places.get(node.id) ?? [0, 0];
      return { ...node, at: [clamp(from[0] + delta[0]), clamp(from[1] + delta[1])] };
    }),
  };
}

/** Which of `ids` lead outside the set (to warn before removing a part of a dialogue). */
export function nodesNamedFrom(dialogue: Dialogue, ids: readonly string[]): string[] {
  const set = new Set(ids);
  return dialogue.nodes.filter(node => !set.has(node.id) && targets(node).some(target => set.has(target))).map(node => node.id);
}

/** A node renamed; the arrows of the dialogue that named it follow. */
export function renameNode(dialogue: Dialogue, from: string, to: string): Dialogue {
  if (!/^[a-z][a-z0-9-]{0,63}$/.test(to)) throw new Error('Un identifiant : lettres minuscules, chiffres et tirets, en commençant par une lettre.');
  if (from === to) return dialogue;
  if (dialogue.nodes.some(node => node.id === to)) throw new Error(`Le nœud « ${to} » existe déjà.`);
  return { ...dialogue, nodes: dialogue.nodes.map(node => retarget(node.id === from ? { ...node, id: to } : node, target => (target === from ? to : target))) };
}
