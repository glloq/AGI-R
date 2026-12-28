import type { BlockParam, Memory, Operand, Step, Value } from '../../content/reactions';
import { actionKey, objectActions, objectTerms } from '../../content/reaction-words';
import type { Room } from '../../content/room';
import { PLAY_STATS, statIds, type StatId } from '../../content/play-stats';
import { givenTo } from '../../content/object-groups';
import { button, el, iconButton, numberField, select } from './reaction-dom';

/** Lot ORCH-M (docs/173): the fields where a number is written, read somewhere or drawn. */

const sourceOf = (value: Value) => typeof value === 'number' ? 'number' : 'random' in value ? 'random' : 'param' in value ? `p:${value.param}` : 'stat' in value ? `s:${value.stat}` : 'entity' in value ? `e:${value.entity}` : `m:${value.memory}`;
const start = (source: string, literal: number): Value => {
  const id = source.slice(2);
  return source === 'number' ? literal : source === 'random' ? { random: [1, 6] } : source.startsWith('p:') ? { param: id } : source.startsWith('s:') ? { stat: id as StatId } : source.startsWith('e:') ? { entity: id } : { memory: id };
};

interface ValueField<V> {
  readonly room: Room;
  readonly key: string;
  readonly value: V;
  readonly set: (value: V) => void;
  readonly label: string;
  /** BLOCS-1: the numbers the block being written asks for. */
  readonly params?: readonly BlockParam[] | undefined;
  /** Only a number, or one the block asks for (what a call gives). */
  readonly only?: 'params';
  /** What the number becomes when it is written again (« Nombre »). */
  readonly literal?: number;
  readonly min?: number;
  readonly max?: number;
  readonly step?: number;
}

/**
 * A value: where it comes from, then the number or the two bounds of a draw. `folded`: a plain
 * number shows alone, with a small button to read it elsewhere, so that simple lines stay simple.
 */
export function valueField(props: ValueField<Value> & { readonly folded?: boolean }): (Node | string)[] {
  return field(props, true);
}
/** A value compared in a condition: never drawn at random (it is read again at every instant). */
export function operandField(props: ValueField<Operand>): (Node | string)[] {
  return field({ ...props, set: value => props.set(value as Operand) }, false);
}
function field({ room, key, value, set, label, literal = 1, min, max, step, folded, params, only }: ValueField<Value> & { readonly folded?: boolean }, random: boolean): (Node | string)[] {
  const number = typeof value === 'number' ? numberField(key, value, set, { label, ...(min !== undefined ? { min } : {}), ...(max !== undefined ? { max } : {}), ...(step !== undefined ? { step } : {}) }) : undefined;
  const asked = (params ?? []).filter(param => 'value' in param).map(param => [`p:${param.id}`, param.label] as const);
  if (number && only && !asked.length) return [number];
  if (number && folded) return [number, iconButton('chain', `${label} : lire un objet, une mémoire, ou tirer au hasard`, { class: 'rx-icon-button rx-value-source', 'data-key': `${key}.elsewhere` }, () => set({ random: [1, 6] }))];
  const nodes: (Node | string)[] = [select(`${key}.source`, [
    ['number', 'le nombre'], ...(random && !only ? [['random', 'au hasard'] as const] : []),
    { group: 'Paramètres du bloc', options: asked },
    ...(only ? [] : [{ group: 'Mémoires', options: (room.memories ?? []).map((item: Memory) => [`m:${item.id}`, item.label] as const) },
    { group: 'Objets', options: room.entities.filter(item => objectTerms(item).length).map(item => [`e:${item.id}`, item.label] as const) },
    { group: 'Statistiques de la partie', options: statIds.map(stat => [`s:${stat}`, PLAY_STATS[stat].label] as const) }]),
  ], sourceOf(value), source => set(start(source, literal)), `${label} : d’où elle vient`)];
  if (number) nodes.push(number);
  else if (typeof value === 'object' && 'random' in value) {
    const [low, high] = value.random;
    const whole = (next: number) => Math.max(-9999, Math.min(9999, Math.round(next)));
    nodes.push('de ', numberField(`${key}.low`, low, next => set({ random: [whole(next), Math.max(whole(next), high)] }), { step: 1, label: 'Le plus petit' }),
      ' à ', numberField(`${key}.high`, high, next => set({ random: [Math.min(low, whole(next)), whole(next)] }), { step: 1, label: 'Le plus grand' }));
  }
  return nodes;
}

type Commanding = Extract<Step, { also?: unknown }>;
const commanding = (step: Step): step is Commanding => step.do === 'set' || step.do === 'toggle' || step.do === 'pulse' || step.do === 'set-number';

/** `next` still given to the other objects of `step`, when it speaks to the same input. */
export function keepTargets(step: Step, next: Step): Step {
  if (!commanding(step) || !commanding(next) || !step.also || next.groupId || next.also || step.input !== next.input || (step.do === 'set-number') !== (next.do === 'set-number')) return next;
  const also = step.also.filter(id => id !== next.entity);
  return also.length ? { ...next, also } : next;
}

/** « et Lampe B, et Lampe C, + objet »: the other objects given the same order at the same instant. */
export function targetsField(room: Room, key: string, step: Step, limit: number, put: (next: Step) => void, groups: GroupHost): Node | undefined {
  if (!commanding(step)) return undefined;
  const group = step.groupId ? room.objectGroups?.find(item => item.id === step.groupId) : undefined;
  if (group) {
    const names = group.members.map(id => room.entities.find(item => item.id === id)?.label ?? id);
    return el('span', { class: 'rx-also', 'data-rx-group-step': group.id }, el('span', { class: 'rx-also-item', title: names.join(', '), text: `${names.length} objet${names.length > 1 ? 's' : ''}` }),
      button('Ouvrir', { class: 'rx-add', 'data-key': `${key}.group.open`, title: 'Ouvrir la fiche du groupe : son nom, ses objets' }, () => groups.open(group.id)),
      button('Détacher', { class: 'rx-add', 'data-key': `${key}.group.detach`, title: 'Cette action garde les mêmes objets, un par un, et ne suit plus le groupe' }, () => put(givenTo(step, group.members))));
  }
  const also = step.also ?? [];
  const taken = new Set([step.entity, ...also]);
  // « Allumer » one and « Allumer » the other: the same verb must exist on both.
  const free = room.entities.filter(item => !taken.has(item.id) && objectActions(room, item).some(choice => choice.value === actionKey(step)));
  if (!free.length && !also.length) return undefined;
  const set = (next: readonly string[]) => {
    const rest = { ...step };
    delete rest.also;
    put(next.length ? { ...rest, also: [...next] } : rest);
  };
  const name = (id: string) => room.entities.find(item => item.id === id)?.label ?? id;
  const box = el('span', { class: 'rx-also' });
  also.forEach((id, index) => box.append(el('span', { class: 'rx-also-item', 'data-rx-also': id }, 'et ', name(id),
    iconButton('close', `Ne plus commander « ${name(id)} »`, { class: 'rx-icon-button rx-remove', 'data-key': `${key}.also.${index}.remove` }, () => set(also.filter(item => item !== id))))));
  if (free.length && also.length < limit) {
    box.append(select(`${key}.also.add`, [['', '+ objet'], ...free.map(item => [item.id, item.label] as const)], '', id => { if (id) set([...also, id]); }, 'Commander aussi, au même instant'));
  }
  // GROUPES-1 (docs/215): these objects under one name, for other actions.
  if (also.length) box.append(button('Nommer ce groupe', { class: 'rx-add', 'data-key': `${key}.group.make`, title: 'Donne un nom à ces objets : d’autres actions les commandent alors ensemble' }, () => groups.make([step.entity, ...also])));
  return box;
}
/** What an action asks of the groups of the level. */
export interface GroupHost {
  readonly open: (id: string) => void;
  /** Names these objects; the action being edited commands the new group. */
  readonly make: (members: readonly string[]) => void;
}
