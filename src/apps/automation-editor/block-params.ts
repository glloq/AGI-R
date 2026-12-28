import { newParam, paramChoices, paramSources } from '../../content/block-words';
import { paramKind, withDefault, withoutParam } from '../../content/reaction-blocks';
import { REACTION_LIMITS, walkSteps, type BlockParam, type CallArg, type Reaction, type Step } from '../../content/reactions';
import type { Room } from '../../content/room';
import { valueField } from './reaction-values';
import { el, iconButton, numberField, select, textField } from './reaction-dom';

/** BLOCS-1 (docs/216): the parameters of a block, on its card, and what an action « Lancer une réaction » gives them. */

type CallStep = Extract<Step, { do: 'call' }>;

/** « Paramètres »: what a call may change; each has a name, and the value the block is written with. */
export function paramsBox(room: Room, block: Reaction, change: (next: (block: Reaction) => Reaction) => void): HTMLElement {
  const params = block.params ?? [];
  const calls = (room.reactions ?? []).reduce((count, item) => count + [...walkSteps(item.do)].filter(({ step }) => step.do === 'call' && step.reaction === block.id).length, 0);
  const box = el('section', { class: 'rx-block', 'data-block': 'if', 'data-rx-params': '' }, el('h5', {}, el('span', { text: 'Paramètres' }), el('small', { text: 'facultatif — ce que chaque appel peut remplacer' })));
  const list = el('ul', { class: 'rx-terms' });
  params.forEach((param, index) => {
    const put = (next: BlockParam) => change(item => ({ ...item, params: (item.params ?? []).map(own => (own.id === param.id ? next : own)) }));
    const key = `param.${index}`;
    const row = el('div', { class: 'rx-row' }, textField(`${key}.label`, param.label, text => { if (text) put({ ...param, label: text.slice(0, 40) }); }, { label: 'Nom du paramètre', max: 40 }), 'sans rien donner : ');
    if ('value' in param) row.append(numberField(`${key}.value`, param.value, value => put({ ...param, value }), { label: 'Nombre par défaut' }));
    else {
      const id = 'entity' in param ? param.entity : param.memory;
      row.append(select(`${key}.default`, paramChoices(room, block, param).map(item => [item.id, item.label] as const), id,
        next => change(item => withDefault(item, 'entity' in param ? { ...param, entity: next } : { ...param, memory: next })), 'Écrit dans le bloc'));
    }
    row.append(iconButton('close', `Retirer le paramètre « ${param.label} » : le bloc garde ${'value' in param ? 'ses autres réglages' : 'l’objet écrit'}`, { class: 'rx-icon-button rx-remove', 'data-key': `${key}.remove` }, () => change(item => withoutParam(item, param.id))));
    list.append(el('li', { 'data-rx-param': param.id }, row));
  });
  if (params.length) box.append(list);
  if (params.length < REACTION_LIMITS.params) {
    const sources = paramSources(room, block);
    box.append(select('param.add', [['', '+ paramètre'], { group: 'Ce que le bloc nomme', options: sources.map(item => [item.key, item.label] as const) }, { group: 'Une valeur', options: [['value', 'Un nombre']] }], '', source => {
      const made = source && newParam(room, block, source);
      if (made) change(item => ({ ...item, params: [...(item.params ?? []), made] }));
    }, 'Ajouter un paramètre'));
  }
  box.append(el('p', { class: 'rx-hint', text: params.length
    ? `Le bloc reste écrit avec ces valeurs. ${calls ? `${calls} appel${calls > 1 ? 's' : ''} : chacun peut en donner d’autres, sur sa ligne « Lancer une réaction ».` : 'Chaque « Lancer une réaction » peut en donner d’autres.'}${params.some(param => 'value' in param) ? ' Un nombre se lit avec le maillon, à côté d’une valeur : « Paramètres du bloc ».' : ''}`
    : 'Écrivez le bloc avec un objet pris comme exemple, puis faites de cet objet un paramètre : un seul bloc sert alors pour plusieurs.' }));
  return box;
}

/** « avec Lampe : … »: what this call gives; a value left as the block has it is not written. */
export function callArgs(room: Room, key: string, step: CallStep, own: readonly BlockParam[] | undefined, put: (step: Step) => void): HTMLElement | undefined {
  const block = room.reactions?.find(item => item.id === step.reaction);
  if (!block?.params?.length) return undefined;
  const given = step.with ?? [];
  const give = (param: BlockParam, arg: CallArg | undefined) => {
    const kept = block.params!.flatMap(item => (item.id === param.id ? (arg ? [arg] : []) : given.filter(other => other.param === item.id)));
    const next: CallStep = { ...step, with: kept };
    if (!kept.length) delete next.with;
    put(next);
  };
  const box = el('span', { class: 'rx-also', 'data-rx-args': '' }, 'avec');
  for (const param of block.params) {
    const at = `${key}.with.${param.id}`;
    const arg = given.find(item => item.param === param.id && paramKind(item) === paramKind(param));
    const field = el('span', { class: 'rx-arg', 'data-rx-arg': param.id }, `${param.label} : `);
    if ('value' in param) {
      const value = arg && 'value' in arg ? arg.value : param.value;
      field.append(...valueField({ room, key: at, value, params: own, only: 'params', label: param.label, literal: param.value, set: next => {
        if (typeof next === 'number' || 'param' in next) give(param, next === param.value ? undefined : { param: param.id, value: next });
      } }));
    } else {
      const base = 'entity' in param ? param.entity : param.memory;
      const now = arg && 'entity' in arg ? arg.entity : arg && 'memory' in arg ? arg.memory : base;
      const choices = paramChoices(room, block, param);
      field.append(select(at, choices.map(item => [item.id, item.id === base ? `${item.label} (écrit dans le bloc)` : item.label] as const), now,
        id => give(param, id === base ? undefined : 'entity' in param ? { param: param.id, entity: id } : { param: param.id, memory: id }), param.label));
    }
    box.append(field);
  }
  return box;
}
