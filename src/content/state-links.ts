import type { Room } from './room';
import { leadOfBelt } from './belt-lead';
import { reactionsCommanding, reactionObjects } from './reaction-words';
import { actionText, ruleSentences, type Sentence } from './wiring-reading';
import { ruleActions, ruleSources, writeRule, type Comparison, type RuleResult, type RuleSource } from './wiring-rules';
import { ports } from './room';

/**
 * « Liens d'état » (docs/62, lot PM-2; RX-6 of docs/45): « la porte est ouverte tant que la plaque
 * est pressée », written from the atelier « Réactions » without the graph. A state link is the
 * circuit of the room — a wire, through a comparator, an inverter or a gate when the author asks
 * for it — written by `writeRule` with `hold: 'while'`, and read back by the same sentences as the
 * wiring. Nothing new is stored: the link is the wire.
 */

type LinkRoom = Room;

/** An input of an object that a state link may hold: free of reactions (one master per input). */
export interface LinkTarget {
  /** `entity/input`. */
  readonly key: string;
  readonly entity: string;
  readonly input: string;
  readonly label: string;
  readonly type: 'boolean' | 'number';
  /** The object whose wire drives it today: the link takes its place. */
  readonly taken?: string | undefined;
}

/** Inputs of the room's objects a state link can hold: not those a reaction commands. */
export function linkTargets(room: LinkRoom): LinkTarget[] {
  const out: LinkTarget[] = [];
  for (const entity of reactionObjects(room)) {
    if (leadOfBelt(room, entity)) continue;
    for (const [input, type] of Object.entries((entity.mechanism && ports[entity.mechanism.type].inputs) ?? {})) {
      if (reactionsCommanding(room, entity.id, input).length) continue;
      const taken = room.links.find(link => link.to === entity.id && link.input === input)?.from;
      out.push({ key: `${entity.id}/${input}`, entity: entity.id, input, label: actionText(room, entity, input), type: type as 'boolean' | 'number', ...(taken ? { taken } : {}) });
    }
  }
  return out;
}

/** What a state link can follow: the objects of the room and the states of the animations, never the target itself. */
export function linkSources(room: LinkRoom, target?: string): RuleSource[] {
  return ruleSources(room).filter(source => source.group !== 'logic' && source.entity !== target);
}

/** One condition of a link: a source, and what is asked of it. */
export interface LinkCondition {
  readonly source: string;
  /** « est inactif » (yes/no sources). */
  readonly negate?: boolean;
  /** A number read as a yes/no (« vaut 3 », « vaut au moins 2 »). */
  readonly compare?: Pick<Comparison, 'mode' | 'value'>;
}
export interface LinkDraft {
  readonly target: string;
  readonly conditions: readonly LinkCondition[];
  /** Several conditions: all of them, or one at least. */
  readonly join?: 'and' | 'or';
  /** A number commanded by a yes/no: its value while the link holds, and otherwise. */
  readonly value?: { readonly high: number; readonly low: number };
}

/** Writes the state link `draft` in the room's circuit: the rule « tant que », hold `while`. */
export function writeStateLink(room: LinkRoom, draft: LinkDraft): RuleResult<LinkRoom> | { readonly refusal: string } {
  const target = linkTargets(room).find(item => item.key === draft.target);
  if (!target) return { refusal: 'Choisissez l’objet commandé et ce qu’il fait (une entrée qu’aucune réaction ne commande).' };
  if (!draft.conditions.length) return { refusal: 'Choisissez au moins une condition après « tant que ».' };
  const sources = linkSources(room, target.entity);
  const conditions = [];
  for (const condition of draft.conditions) {
    const source = sources.find(item => item.key === condition.source);
    if (!source) return { refusal: 'Choisissez ce que le lien suit, après « tant que ».' };
    if (source.type === 'number' && !condition.compare && (draft.conditions.length > 1 || target.type === 'boolean')) {
      return { refusal: `« ${source.subject} » donne un nombre : dites la valeur qu’il doit avoir.` };
    }
    conditions.push({ source, ...(condition.negate ? { negate: true } : {}), ...(condition.compare ? { compare: condition.compare } : {}) });
  }
  // One number that commands a number follows it as it is; anything else becomes a yes/no.
  const yesNo = conditions.length > 1 || conditions.some(condition => condition.compare || condition.negate) || conditions[0]!.source.type === 'boolean';
  const action = ruleActions(room, conditions[0]!.source, { yesNo, indirect: conditions.length > 1 || conditions.some(condition => condition.compare !== undefined), negate: conditions[0]!.negate === true })
    .find(item => item.key === target.key);
  if (!action) return { refusal: `« ${target.label} » ne peut pas suivre ce signal (type différent, ou il formerait une boucle).` };
  if (action.convert && !draft.value) return { refusal: `« ${target.label} » est un nombre : dites sa valeur tant que le lien tient, et sinon.` };
  return writeRule(room, {
    conditions,
    ...(conditions.length > 1 ? { join: draft.join ?? 'and' } : {}),
    steps: [{ action, hold: 'while', mode: 'replace', ...(action.convert && draft.value ? { value: draft.value } : {}) }],
  });
}

/** The state links of the room, as the wiring reads them back: one per wire into an object. */
export function stateLinks(room: LinkRoom): Sentence[] {
  return ruleSentences(room).flatMap(group => group.sentences).filter(sentence => {
    const target = room.entities.find(entity => entity.id === sentence.edge.to);
    return target?.mechanism !== undefined && target.mechanism.type !== 'animation';
  });
}
