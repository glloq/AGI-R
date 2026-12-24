import type { LogicLine } from './level-logic';
import { type Condition, type Reaction, type Step, innerLists, walkSteps } from './reactions';
import type { LineStepKind, ProductionLine } from './production-line';
import { conditionText, stepText, triggerText, type ReactionRoom } from './reaction-words';

/**
 * A sheet of logic (ORCH-G3, docs/131): the chains of a part of the level drawn as nodes read left
 * to right, « Quand » → « Seulement si » → « Faire ». A reaction gives one node per trigger, one for
 * its condition (and « une seule fois »), one for all its actions; a « tant que » link gives its
 * source and what it keeps. A message sent by a chain and heard by another of the sheet is a wire.
 * Pure: the nodes are a view of the stored data, nothing is written.
 */
export type SheetNodeKind = 'when' | 'if' | 'do' | 'while' | 'keep' | LineStepKind;
export interface SheetNode {
  readonly id: string;
  readonly kind: SheetNodeKind;
  /** The line it reads (`reaction:<id>` or `rule:<to>/<input>`), to open its card. */
  readonly chain: string;
  readonly title: string;
  readonly lines: readonly string[];
  readonly column: number;
  readonly x: number;
  readonly y: number;
  /** Rows of text, for the layout (the view measures the real height). */
  readonly rows: number;
  readonly off?: boolean | undefined;
  /**
   * ORCH-G4: the doors of the node to chains of other sheets (a message heard elsewhere, a dialogue
   * of the AIs that sends the message it waits for): `in` comes to it, `out` leaves it.
   */
  readonly doors?: readonly SheetDoor[] | undefined;
  /**
   * ORCH-G5: the calculation the node does, for its mark: `and`/`or`/`at-least` (a condition of
   * several terms), `count` (a counter reached, a memory counted), `timer` (held, or a wait).
   */
  readonly calc?: SheetCalc | undefined;
  /**
   * LOGIQUE-1 (docs/163): what the node stands for several of: the objects of a step of a production
   * line (`entity`), or the links « tant que » of one same source drawn once (`chain`).
   */
  readonly members?: readonly SheetMember[] | undefined;
  /** The object a node of a production line shows, and its row in the sheet. */
  readonly entity?: string | undefined;
  readonly row?: number | undefined;
  /** The other end of what its wires cannot show without crossing the sheet: a click goes there. */
  readonly refs?: readonly { readonly dir: 'in' | 'out'; readonly to: string; readonly label: string; readonly kind: string }[] | undefined;
}
export interface SheetMember { readonly label: string; readonly chain?: string | undefined; readonly entity?: string | undefined }
export type SheetCalc = 'and' | 'or' | 'at-least' | 'count' | 'timer';
export interface SheetDoor { readonly dir: 'in' | 'out'; readonly message: string; readonly chain: string; readonly label: string }
export interface SheetEdge { readonly from: string; readonly to: string; readonly kind: 'then' | 'while' | 'message' | 'call' | 'parts' | 'pallets' | 'signal' }
export interface SheetGraph { readonly nodes: readonly SheetNode[]; readonly edges: readonly SheetEdge[]; readonly chains: number;
  /** A sheet read in rows, left to right then down (a production line): the title over each part, by its first row. */
  readonly heads?: readonly { readonly row: number; readonly title: string }[] | undefined;
}

export const SHEET_NODE = { width: 220, gapX: 70, gapY: 14, chainGap: 30, head: 26, row: 18 } as const;
/** Actions shown in a « Faire » node before « + N autres » (the window « Quand / Faire » has them all). */
export const SHEET_DO_ROWS = 4;

const nodeHeight = (rows: number) => SHEET_NODE.head + rows * SHEET_NODE.row + 10;
const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`;

/** ORCH-G5: a condition of several terms is a calculation node (ET, OU, au moins N). */
function conditionCalc(condition: Condition | undefined): { title: string; calc: SheetCalc } | undefined {
  if (!condition || condition.terms.length < 2) return undefined;
  const n = condition.terms.length;
  if (condition.mode === 'any') return { title: `OU · au moins 1 sur ${n}`, calc: 'or' };
  if (condition.mode === 'at-least') return { title: `Au moins ${condition.count ?? 1} sur ${n}`, calc: 'at-least' };
  return { title: `ET · les ${n} vraies`, calc: 'and' };
}

/** Whether a list of actions waits or counts, at any depth. */
function stepsCalc(steps: readonly Step[]): SheetCalc | undefined {
  let found: SheetCalc | undefined;
  for (const step of steps) {
    if (step.do === 'wait' || step.do === 'wait-clip') return 'timer';
    if (step.do === 'add-memory' || step.do === 'calc') found = 'count';
    const inner = stepsCalc(innerLists(step).flatMap(([, list]) => list));
    if (inner === 'timer') return inner;
    found ??= inner;
  }
  return found;
}

/** Messages a list of actions sends, at any depth (« si », « répéter »). */
function sentMessages(steps: readonly Step[], into = new Set<string>()) {
  for (const { step } of walkSteps(steps)) if (step.do === 'send') into.add(step.message);
  return into;
}

/** From this many links of one same source, they are drawn as one. */
const SHEET_ALIKE = 4;
/** « Faire tomber les pièces de · 8 »: what the links do, each once, with how many objects. */
function verbCounts(lines: readonly LogicLine[]) {
  const counts = new Map<string, number>();
  for (const { label } of lines) {
    const verb = label.replace(/\s*« .* »\s*/, ' … ').trim();
    counts.set(verb, (counts.get(verb) ?? 0) + 1);
  }
  return [...counts].map(([verb, value]) => `${verb} · ${value}`);
}

/**
 * `all`: every line of the level, to find the other end of a message that leaves the sheet (ORCH-G4).
 * Without it, the sheet has no doors.
 */
export function sheetGraph(room: ReactionRoom, lines: readonly LogicLine[], all: readonly LogicLine[] = []): SheetGraph {
  const nodes: SheetNode[] = [];
  const edges: SheetEdge[] = [];
  const reactions = new Map((room.reactions ?? []).map(item => [item.id, item]));
  let top = 0;
  let chains = 0;
  const x = (column: number) => column * (SHEET_NODE.width + SHEET_NODE.gapX);
  /** Places one chain: its columns stacked from `top`, the next chain under the tallest. */
  function place(chain: string, columns: readonly (readonly Omit<SheetNode, 'x' | 'y' | 'column' | 'chain'>[])[], off?: boolean) {
    let bottom = top;
    columns.forEach((list, column) => {
      let y = top;
      for (const node of list) {
        nodes.push({ ...node, chain, column, x: x(column), y, ...(off ? { off } : {}) });
        y += nodeHeight(node.rows) + SHEET_NODE.gapY;
      }
      bottom = Math.max(bottom, y);
    });
    top = bottom - SHEET_NODE.gapY + SHEET_NODE.chainGap;
    chains++;
  }
  // LOGIQUE-1 (docs/163): one switch that keeps many machines running is one chain, not one per wire.
  const alike = new Map<string, LogicLine[]>();
  for (const line of lines) if (line.system === 'rule' && !line.off) alike.set(line.detail, [...alike.get(line.detail) ?? [], line]);
  const drawn = new Set<string>();
  const hears = new Map<string, string[]>();
  const sends = new Map<string, Set<string>>();
  const calls: [from: string, reaction: string][] = [];
  for (const line of lines) {
    if (line.system === 'reaction') {
      const reaction: Reaction | undefined = reactions.get(line.key);
      if (!reaction) continue;
      const chain = 'reaction:' + reaction.id;
      const when = reaction.when.map((trigger, index) => {
        const id = `${chain}/when/${index}`;
        if (trigger.on === 'message') hears.set(trigger.message, [...(hears.get(trigger.message) ?? []), id]);
        const or = index ? 'ou quand' : 'Quand';
        // ORCH-G5: a counter reached or a signal held is a calculation done before the chain.
        const calc: SheetCalc | undefined = trigger.on === 'memory-reaches' ? 'count' : trigger.on === 'held' ? 'timer' : undefined;
        const title = calc === 'count' ? `${or} · compteur` : calc === 'timer' ? `${or} · minuterie` : or;
        return { id, kind: 'when' as const, title, lines: [triggerText(room, trigger)], rows: 2, ...(calc ? { calc } : {}) };
      });
      // Lot ORCH-M: without a trigger, a block that others call.
      if (!when.length) when.push({ id: `${chain}/when/call`, kind: 'when' as const, title: 'Bloc', lines: ['quand une autre réaction l’appelle'], rows: 2 });
      const guard = [...(reaction.if ? [conditionText(room, reaction.if)] : []), ...(reaction.once ? ['une seule fois par partie'] : [])];
      const logic = conditionCalc(reaction.if);
      const middle = guard.length ? [{ id: `${chain}/if`, kind: 'if' as const, title: logic?.title ?? 'Seulement si', lines: guard, rows: Math.min(4, guard.length * 2), ...(logic ? { calc: logic.calc } : {}) }] : [];
      const shown = reaction.do.slice(0, SHEET_DO_ROWS).map((step, index) => `${index + 1}. ${stepText(room, step)}`);
      if (reaction.do.length > SHEET_DO_ROWS) shown.push(`+ ${plural(reaction.do.length - SHEET_DO_ROWS, 'autre action')}`);
      const doing = stepsCalc(reaction.do);
      const act = { id: `${chain}/do`, kind: 'do' as const, title: `Faire · ${plural(reaction.do.length, 'action')}`, lines: shown, rows: Math.min(8, shown.length * 2), ...(doing ? { calc: doing } : {}) };
      // Columns stay put (Quand | Seulement si | Faire), so every chain reads the same way.
      place(chain, [when, middle, [act]], reaction.enabled === false);
      for (const item of when) edges.push({ from: item.id, to: middle[0]?.id ?? act.id, kind: 'then' });
      if (middle[0]) edges.push({ from: middle[0].id, to: act.id, kind: 'then' });
      sends.set(act.id, sentMessages(reaction.do));
      for (const { step } of walkSteps(reaction.do)) if (step.do === 'call') calls.push([act.id, step.reaction]);
    } else if (line.system === 'rule') {
      const chain = 'rule:' + line.key;
      const together = line.off ? [] : alike.get(line.detail)!;
      if (together.length >= SHEET_ALIKE) {
        if (drawn.has(line.detail)) continue;
        drawn.add(line.detail);
      }
      const many = together.length >= SHEET_ALIKE;
      const source = { id: `${chain}/while`, kind: 'while' as const, title: 'Tant que', lines: [line.detail.replace(/^tant que /, '')], rows: 2 };
      const members = many ? together.map(item => ({ label: item.label, chain: 'rule:' + item.key })) : undefined;
      const keep = { id: `${chain}/keep`, kind: 'keep' as const, title: many ? `Garder · ${together.length} liens` : 'Garder', lines: many ? verbCounts(together) : [line.label], rows: 2, ...(members ? { members } : {}) };
      place(chain, [[source], [], [keep]], line.off);
      edges.push({ from: source.id, to: keep.id, kind: 'while' });
    }
  }
  for (const [from, messages] of sends) for (const message of messages) for (const to of hears.get(message) ?? []) edges.push({ from, to, kind: 'message' });
  for (const [from, reaction] of calls) {
    const to = nodes.find(node => node.kind === 'when' && node.chain === 'reaction:' + reaction);
    if (to && !edges.some(edge => edge.from === from && edge.to === to.id)) edges.push({ from, to: to.id, kind: 'call' });
  }
  // ORCH-G4: the other ends outside the sheet, as doors on the node instead of a wire across the level.
  const inside = new Set(lines.map(line => line.system + ':' + line.key));
  const outSenders = new Map<string, SheetDoor[]>();
  const outHearers = new Map<string, SheetDoor[]>();
  for (const line of all) {
    const chain = line.system + ':' + line.key;
    if (inside.has(chain)) continue;
    if (line.system === 'reaction') {
      const reaction = reactions.get(line.key);
      if (!reaction) continue;
      for (const message of sentMessages(reaction.do)) outSenders.set(message, [...(outSenders.get(message) ?? []), { dir: 'in', message, chain, label: reaction.label }]);
      for (const trigger of reaction.when) if (trigger.on === 'message') outHearers.set(trigger.message, [...(outHearers.get(trigger.message) ?? []), { dir: 'out', message: trigger.message, chain, label: reaction.label }]);
    } else if (line.system === 'dialogue') {
      for (const message of line.writes ?? []) outSenders.set(message, [...(outSenders.get(message) ?? []), { dir: 'in', message, chain, label: `dialogue « ${line.label} »` }]);
    }
  }
  const withDoors = nodes.map(node => {
    let doors: SheetDoor[] = [];
    if (node.kind === 'when') {
      const reaction = reactions.get(node.chain.slice('reaction:'.length));
      const trigger = reaction?.when[Number(node.id.split('/').at(-1))];
      if (trigger?.on === 'message') doors = outSenders.get(trigger.message) ?? [];
    } else if (node.kind === 'do') {
      for (const message of sends.get(node.id) ?? []) doors.push(...(outHearers.get(message) ?? []));
    }
    return doors.length ? { ...node, doors, rows: node.rows + doors.length } : node;
  });
  return { nodes: withDoors, edges, chains };
}

/** Nodes on a row of a production line: what a screen shows without scrolling sideways. */
export const LINE_COLUMNS = 4;
/**
 * LOGIQUE-1 (docs/163): a production line as a sheet, read like a page: left to right, then the next
 * row. A wire joins neighbours; what is further away is a mark on the node that leads there.
 */
export function lineSheet(line: ProductionLine): SheetGraph {
  const nodes: SheetNode[] = [];
  const heads: { row: number; title: string }[] = [];
  let row = 0;
  const { width } = SHEET_NODE;
  for (const section of line.sections) {
    heads.push({ row, title: section.title });
    section.steps.forEach((step, index) => {
      const column = index % LINE_COLUMNS;
      const lines = [step.label, ...step.lines, ...line.warnings.filter(item => step.members.some(member => member.entity === item.entity)).map(item => `⚠ ${item.text}`)];
      nodes.push({
        id: `line:${step.id}`, kind: step.kind, chain: `line:${step.id}`, title: step.title, lines, rows: lines.length * 2, column, row: row + Math.floor(index / LINE_COLUMNS), x: column * (width + LINE_GAP), y: 0,
        entity: step.members[0]?.entity,
        ...(step.members.length > 1 ? { members: step.members } : {}),
      });
    });
    row += Math.ceil(section.steps.length / LINE_COLUMNS);
  }
  const order = new Map(nodes.map((node, index) => [node.id, index]));
  const label = (id: string) => nodes[order.get(id)!]!.lines[0]!;
  const edges: SheetEdge[] = [];
  const refs = new Map<string, { dir: 'in' | 'out'; to: string; label: string; kind: string }[]>();
  for (const link of line.links) {
    const from = `line:${link.from}`, to = `line:${link.to}`;
    const a = order.get(from), b = order.get(to);
    if (a === undefined || b === undefined) continue;
    if (b === a + 1 && (link.kind === 'parts' || nodes[a]!.row === nodes[b]!.row)) { edges.push({ from, to, kind: link.kind }); continue; }
    refs.set(from, [...refs.get(from) ?? [], { dir: 'out', to, label: label(to), kind: link.kind }]);
    refs.set(to, [...refs.get(to) ?? [], { dir: 'in', to: from, label: label(from), kind: link.kind }]);
  }
  return { nodes: nodes.map(node => refs.has(node.id) ? { ...node, refs: refs.get(node.id) } : node), edges, chains: nodes.length, heads };
}
/** Between two nodes of a row. */
const LINE_GAP = 44;

export const sheetNodeHeight = nodeHeight;
