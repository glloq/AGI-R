import { mechanismNames } from '../content/inspector-profile';
import type { Entity, Room } from '../content/room';
import type { ExplainNode } from '../runtime/explain';
import type { PathEnd } from '../runtime/optics/trace';
import { signalText } from './signal-text';

/**
 * The words of the « Pourquoi ? » diagnostic (docs/engine/18, ADR 0050): the typed tree of
 * runtime/explain.ts as lines an author reads. The runtime gives data; every sentence is here.
 */
export interface WhyLine {
  readonly depth: number;
  readonly id?: string;
  readonly text: string;
  /** `cause`: where to act. `blocking`: stands in the way because of what is below. */
  readonly state: 'ok' | 'blocking' | 'cause' | 'plain';
}

const portNames: Record<string, string> = { in: 'entrée', a: 'entrée a', b: 'entrée b', c: 'entrée c', select: 'choix', set: 'mise à un', reset: 'remise à zéro', tilt: 'inclinaison', angle: 'angle', value: 'valeur' };

function comparison(entity: Entity | undefined) {
  const rule = entity?.mechanism;
  if (rule?.type !== 'compare') return '';
  switch (rule.mode) {
    case 'equal': return ` (attend ${rule.value})`;
    case 'at-least': return ` (attend ${rule.value} ou plus)`;
    case 'at-most': return ` (attend ${rule.value} ou moins)`;
    case 'between': return ` (attend de ${rule.value} à ${rule.max})`;
    case 'one-of': return ` (attend l’un de ${rule.values?.join(', ')})`;
    default: return '';
  }
}

function endText(end: PathEnd, source: string, name: (id: string) => string) {
  const beam = `rayon de « ${name(source)} »`;
  switch (end.reason) {
    case 'received': return `${beam} reçu`;
    case 'wrong-colour': return `${beam} reçu, mauvaise couleur`;
    case 'too-weak': return `${beam} reçu, pas assez concentré (${Math.round(end.concentration * 100)} %)`;
    case 'blocked': return `${beam} arrêté par « ${name(end.entity)} »`;
    case 'absorbed': return `${beam} absorbé par « ${name(end.entity)} »`;
    case 'limit': return `${beam} : trop de rebonds`;
    case 'range': return `${beam} perdu (hors de portée)`;
  }
}

/** Physical reasons of a node the world can give (a dark light sensor, light by light). */
export type WhyDetail = (node: ExplainNode) => readonly { readonly light: string; readonly reason: 'lit' | 'range' | 'cone' | 'blocked' | 'off' }[];

const lightReasons = { lit: 'l’éclaire', off: 'éteinte', range: 'trop loin', cone: 'ne pointe pas vers lui', blocked: 'masquée par un obstacle' } as const;

export function whyLines(room: Pick<Room, 'entities'>, tree: ExplainNode, detail?: WhyDetail): WhyLine[] {
  const entities = new Map(room.entities.map(entity => [entity.id, entity]));
  const name = (id: string) => entities.get(id)?.label ?? id;
  const lines: WhyLine[] = [];
  const walk = (node: ExplainNode, depth: number, port?: string) => {
    const entity = entities.get(node.id);
    const value = node.value === undefined ? 'sans valeur' : signalText(entity, node.value);
    const wanted = !node.blocking || node.wanted === undefined ? ''
      : node.wanted === 'change' ? ' — une autre valeur est attendue'
        : ` — attendu : ${signalText(entity, node.wanted)}`;
    const need = node.need === 'all' ? ' (toutes les entrées signalées sont nécessaires)' : node.need === 'any' ? ' (une seule des entrées signalées suffit)' : '';
    const prefix = port ? `${portNames[port] ?? port} ← ` : '';
    const again = node.repeated ? ' (déjà montré plus haut)' : '';
    lines.push({
      depth, id: node.id,
      text: `${prefix}${name(node.id)} · ${mechanismNames[node.type]}${comparison(entity)} : ${value}${wanted}${node.cause ? ' ← à faire' : ''}${need}${again}`,
      state: node.cause ? 'cause' : node.blocking ? 'blocking' : node.wanted === undefined ? 'plain' : 'ok',
    });
    if (node.ends) {
      if (!node.ends.length && node.blocking) lines.push({ depth: depth + 1, text: 'aucun rayon ne l’atteint', state: 'cause' });
      for (const item of node.ends) lines.push({ depth: depth + 1, text: endText(item.end, item.source, name), state: item.end.reason === 'received' ? 'ok' : 'cause' });
    }
    if (node.type === 'light-sensor' && node.blocking && detail) {
      const lights = detail(node);
      if (!lights.length) lines.push({ depth: depth + 1, text: 'aucune lumière dans ce niveau', state: 'cause' });
      for (const item of lights) lines.push({ depth: depth + 1, id: item.light, text: `lumière « ${name(item.light)} » : ${lightReasons[item.reason]}`, state: item.reason === 'lit' ? 'ok' : 'cause' });
    }
    for (const input of node.inputs) {
      if (input.node) walk(input.node, depth + 1, input.port);
      // An input left free only matters when the node needs it.
      else if (input.missing) lines.push({ depth: depth + 1, text: `${portNames[input.port] ?? input.port} ← rien n’est relié`, state: node.cause ? 'cause' : 'plain' });
    }
  };
  walk(tree, 0);
  return lines;
}

/** A step of the level's objectives as the Lab shows it. `next`: the one the level waits for. */
export interface ObjectiveLine {
  readonly id: string;
  readonly signal: string;
  readonly text: string;
  readonly state: 'done' | 'next' | 'waiting';
}

/**
 * The objectives of the room (docs/engine/19) and what the world has proven of them. A step
 * without a label reads as its object and the value expected. In sequence the next step is the
 * first not proven; in any order every step not proven is one.
 */
export function objectiveLines(room: Pick<Room, 'entities' | 'objectives'>, proven: readonly number[]): ObjectiveLine[] {
  const objectives = room.objectives;
  if (!objectives) return [];
  const entities = new Map(room.entities.map(entity => [entity.id, entity]));
  const done = new Set(proven);
  const first = objectives.steps.findIndex((_, index) => !done.has(index));
  return objectives.steps.map((step, index) => {
    const entity = entities.get(step.signal);
    const expected = `« ${entity?.label ?? step.signal} » : ${signalText(entity, step.expected)}`;
    return {
      id: step.id, signal: step.signal,
      text: step.label ? `${step.label} (${expected})` : expected,
      state: done.has(index) ? 'done' : objectives.order === 'any' || index === first ? 'next' : 'waiting',
    };
  });
}

/** One sentence for the head of the objectives. */
export function objectiveSummary(room: Pick<Room, 'objectives'>, proven: readonly number[]) {
  const total = room.objectives?.steps.length ?? 0;
  const order = room.objectives?.order === 'any' ? 'dans n’importe quel ordre' : 'dans l’ordre';
  return proven.length === total ? `Objectifs du niveau : ${total} sur ${total}, tous obtenus.` : `Objectifs du niveau : ${proven.length} sur ${total} (${order}).`;
}

/** One sentence for the head of a diagnostic. */
export function whySummary(tree: ExplainNode, count: number) {
  if (!tree.blocking) return 'Rien ne bloque : cet objet donne déjà ce qui est attendu.';
  return count === 1 ? 'Un point bloque, marqué « à faire ».' : `${count} points bloquent, marqués « à faire ».`;
}

/** The lines as a list (indentation by depth, state as a data attribute for the styles and tests). */
export function whyList(room: Pick<Room, 'entities'>, tree: ExplainNode, select?: (id: string) => void, detail?: WhyDetail) {
  const list = document.createElement('ul');
  list.className = 'why-tree';
  for (const line of whyLines(room, tree, detail)) {
    const item = document.createElement('li');
    item.dataset.whyState = line.state;
    item.style.marginInlineStart = `${line.depth * 1.1}em`;
    if (line.id && select) {
      const go = document.createElement('button');
      go.type = 'button';
      go.className = 'connection-target';
      go.textContent = line.text;
      go.onclick = () => select(line.id!);
      item.append(go);
    } else item.textContent = line.text;
    if (line.id) item.dataset.whyEntity = line.id;
    list.append(item);
  }
  return list;
}
