import type { WiringEdge, WiringGraph, WiringNode } from './wiring-graph';
import { palette } from './wiring-palette';

/**
 * Walking the wiring graph without a pointer (docs/44, B17): from a node to its neighbour, through
 * the wires of a node, through the inputs a wire may enter. Pure readings of the graph as laid
 * out: nothing here changes the room.
 */
export type Direction = 'left' | 'right' | 'up' | 'down';

type Graph = Pick<WiringGraph, 'nodes' | 'edges'>;
const middle = (node: Pick<WiringNode, 'x' | 'y' | 'w' | 'h'>) => [node.x + node.w / 2, node.y + node.h / 2] as const;

/**
 * The node an arrow key leads to from `from` (undefined: none that way, the selection stays).
 * Left and right follow the signal when a wire goes that way — the source of the first input, the
 * nearest node fed — and the layout otherwise. Up and down follow the layout, the same column
 * first. With no node to start from, the first one of the drawing.
 */
export function stepNode(graph: Graph, from: string | undefined, direction: Direction): string | undefined {
  const start = from === undefined ? undefined : graph.nodes.find(node => node.id === from);
  if (!start) return [...graph.nodes].sort((a, b) => a.y - b.y || a.x - b.x)[0]?.id;
  const [cx, cy] = middle(start);
  const byId = new Map(graph.nodes.map(node => [node.id, node]));
  if (direction === 'left' || direction === 'right') {
    const side = (node: WiringNode) => (direction === 'right' ? node.x > start.x : node.x < start.x);
    const wired = direction === 'right'
      ? graph.edges.filter(edge => edge.from === start.id).map(edge => byId.get(edge.to))
      : start.inputs.map(input => (input.from === undefined ? undefined : byId.get(input.from)));
    const along = wired.filter((node): node is WiringNode => node !== undefined && side(node));
    // Leftwards the first input wired wins (the order the block reads them); rightwards the nearest node fed.
    if (along.length) return (direction === 'left' ? along[0]! : [...along].sort((a, b) => Math.abs(middle(a)[1] - cy) - Math.abs(middle(b)[1] - cy))[0]!).id;
    return nearest(graph.nodes.filter(side), node => Math.abs(middle(node)[0] - cx) + 2 * Math.abs(middle(node)[1] - cy));
  }
  const beyond = (node: WiringNode) => (direction === 'down' ? middle(node)[1] > cy : middle(node)[1] < cy);
  return nearest(graph.nodes.filter(node => node.id !== start.id && beyond(node)), node => Math.abs(middle(node)[1] - cy) + 2 * Math.abs(middle(node)[0] - cx));
}
function nearest(nodes: readonly WiringNode[], cost: (node: WiringNode) => number): string | undefined {
  let best: WiringNode | undefined;
  for (const node of nodes) if (!best || cost(node) < cost(best)) best = node;
  return best?.id;
}

/** The wires of a node: those that enter it, in the order of its inputs, then those that leave it, from top to bottom. */
export function wiresOf(graph: Graph, id: string): WiringEdge[] {
  const node = graph.nodes.find(item => item.id === id);
  if (!node) return [];
  const order = (edge: WiringEdge) => node.inputs.findIndex(input => input.name === edge.input);
  const y = (edge: WiringEdge) => graph.nodes.find(item => item.id === edge.to)?.y ?? 0;
  return [
    ...graph.edges.filter(edge => edge.to === id).sort((a, b) => order(a) - order(b)),
    ...graph.edges.filter(edge => edge.from === id).sort((a, b) => y(a) - y(b)),
  ];
}

export interface WireTarget { readonly id: string; readonly input: string; /** The input already has a wire. */ readonly taken: boolean }

/**
 * The inputs a wire pulled from `from` may enter, column by column and from top to bottom, the
 * free ones of a node before those that already have a wire. `accepts` is the rule of the room
 * (types, loops, one wire per input). The next free input of a gate counts, drawn or not.
 */
export function wireTargets(graph: Graph, from: string, accepts: (to: string, input: string) => boolean): WireTarget[] {
  return [...graph.nodes].filter(node => node.id !== from).sort((a, b) => a.x - b.x || a.y - b.y).flatMap(node => {
    const drawn = node.inputs.filter(input => accepts(node.id, input.name)).map(input => ({ id: node.id, input: input.name, taken: input.from !== undefined }));
    const spare = node.spare.find(input => accepts(node.id, input.name));
    return [...drawn.filter(item => !item.taken), ...(spare ? [{ id: node.id, input: spare.name, taken: false }] : []), ...drawn.filter(item => item.taken)];
  });
}

const families = new Map(palette.flatMap(family => family.entries.flatMap(entry => entry.blocks.map(block => [block.kind as string, { family: family.id, name: entry.name, hint: entry.hint }] as const))));

/** The family of the palette a block comes from (`conditions`, `memory`, `time`, `numbers`, `game`); undefined for an object of the room. */
export const familyOf = (type: string): string | undefined => families.get(type)?.family;

/**
 * What a node is, in one line (docs/44, F2): for a logic block the line of the palette it was
 * picked from; for an object of the room, what it gives and what it takes.
 */
export function nodeHelp(node: Pick<WiringNode, 'label' | 'type' | 'inputs' | 'output' | 'detail'>, typeName: string): string {
  const entry = families.get(node.type);
  const setting = node.detail ? ` (${node.detail})` : '';
  if (entry) return `« ${node.label} »${setting} — ${entry.name} : ${entry.hint}`;
  const gives = node.output ? `émet un ${node.output === 'number' ? 'nombre' : 'oui/non'}` : '';
  const takes = node.inputs.length ? `reçoit ${node.inputs.length > 1 ? `${node.inputs.length} commandes` : 'une commande'}` : '';
  return `« ${node.label} »${setting} — ${typeName} : ${[gives, takes].filter(Boolean).join(', ') || 'ni entrée ni sortie'}.`;
}
