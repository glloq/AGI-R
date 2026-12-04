import { mechanismNames } from '../content/inspector-profile';
import type { Entity, Room } from '../content/room';
import type { DetectorReason, ExplainNode } from '../runtime/explain';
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

const portNames: Record<string, string> = { in: 'entrée', a: 'entrée a', b: 'entrée b', c: 'entrée c', d: 'entrée d', with: 'nombre comparé', select: 'choix', set: 'mise à un', reset: 'remise à zéro', tilt: 'inclinaison', angle: 'angle', value: 'valeur' };

function comparison(entity: Entity | undefined) {
  const rule = entity?.mechanism;
  if (rule?.type !== 'compare') return '';
  switch (rule.mode) {
    case 'equal': return rule.tolerance ? ` (attend ${rule.value} à ${rule.tolerance} près)` : ` (attend ${rule.value})`;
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

/**
 * What the world can say of a node beyond its value: the lights of a dark light sensor, and why
 * a detector reads what it reads (photo reader, photo matrix, weight plate, sequence).
 */
export interface WhySources {
  readonly lights?: WhyDetail;
  readonly detector?: (node: ExplainNode) => DetectorReason | undefined;
}

const lightReasons = { lit: 'l’éclaire', off: 'éteinte', range: 'trop loin', cone: 'ne pointe pas vers lui', blocked: 'masquée par un obstacle' } as const;

/** Cells listed one by one before the sentence only counts the rest. */
const CELLS_SHOWN = 6;

/**
 * A detector's reason in words. `ok`: the line states something that holds; otherwise it is what
 * stands in the way. `id`: an object the line points at.
 */
export function detectorLines(room: Pick<Room, 'entities'>, node: Pick<ExplainNode, 'id'>, reason: DetectorReason): { text: string; ok: boolean; id?: string }[] {
  const entities = new Map(room.entities.map(entity => [entity.id, entity]));
  const name = (id: string) => entities.get(id)?.label ?? id;
  switch (reason.type) {
    case 'photo-reader': {
      const reader = entities.get(node.id)?.mechanism;
      const code = reader?.type === 'photo-reader' ? reader.code : undefined;
      const clue = room.entities.find(entity => entity.mechanism?.type === 'photo-clue' && entity.mechanism.code === code);
      const expected = clue ? `la photo de « ${clue.label} »` : 'la photo de son indice';
      // A fixed projector is named: the reason is about what is in its slot and where it aims.
      const fixed = reason.source === undefined ? undefined : `« ${name(reason.source)} »`;
      const at = (text: string, id = reason.source ?? clue?.id) => ({ text, ok: false, ...(id ? { id } : {}) });
      switch (reason.reason) {
        case 'read': return [{ text: 'la bonne photo a été projetée dessus', ok: true }];
        case 'no-projector': return [{ text: 'le robot n’a pas de projecteur dans ce niveau', ok: false }];
        case 'no-photo': return [fixed ? at(`${fixed} : aucune disquette avec une photo dans sa fente (attend ${expected})`) : at(`aucune photo à projeter (attend ${expected})`)];
        case 'no-code': return [fixed ? at(`${fixed} : la photo de sa disquette ne montre aucun indice (attend ${expected})`) : at(`la photo projetée ne montre aucun indice (attend ${expected})`)];
        case 'wrong-code': return [fixed ? at(`${fixed} : la photo de sa disquette montre un autre indice (attend ${expected})`) : at(`la photo projetée montre un autre indice (attend ${expected})`)];
        case 'projector-off': return fixed
          ? [{ text: `${fixed} : la bonne disquette est dans sa fente`, ok: true }, at(`${fixed} est éteint : son entrée n’est pas active`)]
          : [{ text: 'la bonne photo est prête', ok: true }, { text: 'le projecteur est éteint', ok: false }];
        case 'aimed-elsewhere': return [
          { text: fixed ? `${fixed} projette la bonne photo` : 'la bonne photo est projetée', ok: true },
          reason.hit === undefined ? at('son centre ne tombe sur aucun objet', reason.source)
            : { text: `son centre tombe sur « ${name(reason.hit)} », pas sur le lecteur`, ok: false, id: reason.hit },
        ];
      }
      break;
    }
    case 'photo-matrix': {
      if (!reason.wrong.length) return [{ text: `les ${reason.cells} cellules correspondent au motif`, ok: true }];
      const shown = reason.wrong.slice(0, CELLS_SHOWN).map(cell => `ligne ${cell.row + 1} colonne ${cell.column + 1} (${cell.want ? 'sombre, attendue éclairée' : 'éclairée, attendue sombre'})`);
      const more = reason.wrong.length - shown.length;
      const count = reason.wrong.length === 1 ? `1 cellule sur ${reason.cells} ne correspond pas` : `${reason.wrong.length} cellules sur ${reason.cells} ne correspondent pas`;
      return [
        ...(reason.projecting ? [] : [{ text: 'aucune photo n’est projetée', ok: false }]),
        { text: `${count} : ${shown.join(' ; ')}${more > 0 ? ` ; et ${more} de plus` : ''}`, ok: false },
      ];
    }
    case 'weight-plate': {
      const enough = reason.weight >= reason.threshold;
      const blocks = reason.blocks.length ? ` (${reason.blocks.map(id => `« ${name(id)} »`).join(', ')})` : '';
      return [{
        text: reason.blocks.length ? `poids posé : ${reason.weight} pour ${reason.threshold} attendu${reason.threshold > 1 ? 's' : ''}${blocks}` : `aucun bloc posé (poids attendu : ${reason.threshold})`,
        ok: enough,
      }];
    }
    case 'sequence': {
      const total = reason.steps.length;
      if (reason.progress >= total) return [{ text: `suite reconnue (${total} sur ${total})`, ok: true }];
      const next = reason.steps[reason.progress]!;
      const order = reason.steps.map(step => portNames[step] ?? step).join(', ');
      return [
        ...(reason.reset ? [{ text: 'la remise à zéro est active : la suite ne peut pas avancer', ok: false }] : []),
        { text: `suite : ${reason.progress} sur ${total} reconnue${reason.progress > 1 ? 's' : ''}, attend ensuite l’${portNames[next] ?? next} (ordre : ${order})`, ok: false },
      ];
    }
  }
  return [];
}

export function whyLines(room: Pick<Room, 'entities'>, tree: ExplainNode, detail?: WhyDetail | WhySources): WhyLine[] {
  const entities = new Map(room.entities.map(entity => [entity.id, entity]));
  const name = (id: string) => entities.get(id)?.label ?? id;
  const sources: WhySources = typeof detail === 'function' ? { lights: detail } : detail ?? {};
  const lines: WhyLine[] = [];
  const walk = (node: ExplainNode, depth: number, port?: string) => {
    const entity = entities.get(node.id);
    const value = node.value === undefined ? 'sans valeur' : signalText(entity, node.value);
    const wanted = !node.blocking || node.wanted === undefined ? ''
      : node.wanted === 'change' ? ' — une autre valeur est attendue'
        : ` — attendu : ${signalText(entity, node.wanted)}`;
    const need = node.need === 'all' ? ' (toutes les entrées signalées sont nécessaires)' : node.need === 'any' ? ' (une seule des entrées signalées suffit)' : typeof node.need === 'number' ? ` (${node.need} des entrées signalées suffisent)` : '';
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
    // What a detector found, said once: where the node blocks it is where to act.
    const reason = node.repeated ? undefined : sources.detector?.(node);
    if (reason) {
      for (const item of detectorLines(room, node, reason)) {
        lines.push({ depth: depth + 1, ...(item.id ? { id: item.id } : {}), text: item.text, state: item.ok ? (node.blocking ? 'plain' : 'ok') : node.blocking ? 'cause' : 'plain' });
      }
    }
    if (node.type === 'light-sensor' && node.blocking && sources.lights) {
      const lights = sources.lights(node);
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
export function whyList(room: Pick<Room, 'entities'>, tree: ExplainNode, select?: (id: string) => void, detail?: WhyDetail | WhySources) {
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
