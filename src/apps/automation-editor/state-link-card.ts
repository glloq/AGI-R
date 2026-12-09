import type { Room } from '../../content/room';
import { linkSources, linkTargets, stateLinks, writeStateLink, type LinkCondition, type LinkDraft } from '../../content/state-links';
import { deleteRule } from '../../content/wiring-edit';
import { ruleConversion } from '../../content/rule-conversion';
import type { Sentence } from '../../content/wiring-reading';
import { button, el, glyph, numberField, select } from './reaction-dom';

/** What the card of a state link needs from the panel (docs/61, lot PM-2). */
export interface StateLinkHost {
  room(): Room | undefined;
  editing(): boolean;
  selected(): string | undefined;
  /** Commits through the editor: one undo step; false when refused. */
  commit(candidate: Room, what: string): boolean;
  report(text: string): void;
  /** Opens the rule in « Câblage avancé » › « Règles ». */
  openRule?(edge: { readonly to: string; readonly input: string }): void;
  /** Opens a reaction (after « Convertir en réaction »). */
  reaction?(id: string): void;
  /** Shows the link written, or the list again. */
  choose(key: string | undefined): void;
}

const MAX_CONDITIONS = 3;
const modes = [['equal', 'vaut'], ['at-least', 'vaut au moins'], ['at-most', 'vaut au plus']] as const;
export const linkKey = (sentence: Pick<Sentence, 'edge'>) => `${sentence.edge.to}/${sentence.edge.input}`;

/** The rows of « Liens d'état » in the list: the sentence of each, and « + Lien d'état ». */
export function stateLinkRows(room: Room, chosen: string | undefined, words: string, host: StateLinkHost): HTMLElement[] {
  const rows: HTMLElement[] = [];
  const add = button('', { class: 'rx-open rx-link-new', 'data-rx-link-new': '', title: 'Nouveau lien d’état : un objet suit l’état d’un autre, tant qu’il dure', 'aria-current': String(chosen === 'new') }, () => host.choose('new'));
  add.append(glyph('plus', 'rule'), el('span', { class: 'rx-text' }, el('strong', { text: 'Lien d’état' }), el('span', { text: '« … tant que … »' })));
  add.disabled = !host.editing();
  rows.push(el('div', { class: 'rx-item', role: 'listitem' }, add));
  const text = words.trim().toLowerCase();
  const links = stateLinks(room).filter(sentence => !text || sentence.text.toLowerCase().includes(text));
  for (const sentence of links) {
    const key = linkKey(sentence);
    const row = button('', { class: 'rx-open', 'data-rx-link': key, 'aria-current': String(chosen === key) }, () => host.choose(key));
    row.append(glyph('chain', 'rule'), el('span', { class: 'rx-text' }, el('strong', { text: sentence.does }), el('span', { text: `tant que : ${sentence.when.replace(/^Quand /, '')}` })));
    rows.push(el('div', { class: 'rx-item', role: 'listitem' }, row));
  }
  if (!stateLinks(room).length) rows.push(el('p', { class: 'rx-hint', text: 'Un lien d’état dure : « la porte est ouverte tant que la plaque est pressée ». Pour un geste qui reste fait (« ouvrir la porte »), écrivez une réaction.' }));
  return rows;
}

/**
 * The card of a state link: an existing one (its sentence, « Câblage avancé », « Supprimer »), or
 * the form of a new one, « [objet commandé] tant que [condition(s)] ». The draft lives in the panel
 * (`draft` in, `change` out) so a redraw keeps what was chosen.
 */
export function stateLinkCard(key: string, draft: LinkDraft, change: (next: LinkDraft) => void, host: StateLinkHost): HTMLElement {
  const room = host.room()!;
  const box = el('div', { class: 'rx-link-card', 'data-rx-link-card': key });
  const head = el('h4', {}, glyph('chain', 'rule'), ' Lien d’état');
  box.append(head);
  if (key !== 'new') {
    const sentence = stateLinks(room).find(item => linkKey(item) === key);
    if (!sentence) { box.append(el('p', { class: 'rx-hint', text: 'Ce lien n’existe plus.' })); return box; }
    box.append(el('p', { class: 'rx-link-sentence', 'data-rx-link-sentence': '', text: `${sentence.does}, tant que ${sentence.when.replace(/^Quand /, '')}.` }),
      el('p', { class: 'rx-hint', text: 'Un lien d’état est un fil du circuit : il tient tant que la condition dure, et relâche quand elle cesse. Pour le changer en détail (pendant N s, « et le garder », réglages des blocs) : « Câblage avancé ».' }));
    const tools = el('div', { class: 'rx-link-tools' });
    if (host.openRule) tools.append(button('Ouvrir dans « Câblage avancé »', { 'data-rx-link-open': '' }, () => host.openRule!(sentence.edge)));
    const remove = button('Supprimer le lien', { 'data-rx-link-delete': '', class: 'rx-danger' }, () => {
      const result = deleteRule(room, sentence.edge);
      if ('refusal' in result) return host.report(result.refusal);
      if (host.commit(result.room, result.text)) host.choose(undefined);
    });
    remove.disabled = !host.editing();
    // « et le garder », « en l'inversant », « pendant N s »: an event, said better by a reaction (PM-3).
    const conversion = ruleConversion(room, sentence.edge);
    if (!('refusal' in conversion)) {
      const convert = button('Convertir en réaction', { 'data-rx-link-convert': '', title: `Devient la réaction « ${conversion.reaction.label} », sans bloc en coulisses (Ctrl+Z pour revenir)` }, () => {
        const fresh = ruleConversion(host.room()!, sentence.edge);
        if ('refusal' in fresh) return host.report(fresh.refusal);
        if (host.commit(fresh.room, fresh.text)) host.reaction?.(fresh.reaction.id);
      });
      convert.disabled = !host.editing();
      tools.append(convert);
    }
    tools.append(remove);
    box.append(tools);
    return box;
  }

  // ---- A new link ----
  const targets = linkTargets(room);
  const target = targets.find(item => item.key === draft.target);
  const sources = linkSources(room, target?.entity);
  box.append(el('p', { class: 'rx-hint', text: 'Un objet suit l’état d’un autre, tant qu’il dure : « Ouvrir « Porte » tant que « Plaque » est actif ». Quand la condition cesse, il revient.' }));
  const byObject = new Map<string, [string, string][]>();
  for (const item of targets) {
    const name = room.entities.find(entity => entity.id === item.entity)?.label ?? item.entity;
    const label = `${item.label}${item.taken ? ` — remplace le fil de « ${room.entities.find(entity => entity.id === item.taken)?.label ?? item.taken} »` : ''}`;
    byObject.set(name, [...byObject.get(name) ?? [], [item.key, label]]);
  }
  const targetRow = el('div', { class: 'rx-link-row' }, el('span', { class: 'rx-link-word', text: 'Faire' }),
    select('link-target', [['', 'choisir ce qui est commandé…'], ...[...byObject].map(([group, options]) => ({ group, options }))], draft.target, value => change({ ...draft, target: value }), 'Ce que fait le lien'));
  box.append(targetRow);
  if (target?.type === 'number') {
    const value = draft.value ?? { high: 1, low: 0 };
    box.append(el('div', { class: 'rx-link-row' }, el('span', { class: 'rx-link-word', text: 'à' }),
      numberField('link-high', value.high, high => change({ ...draft, value: { ...value, high } }), { label: 'Valeur tant que le lien tient' }),
      el('span', { text: ' sinon ' }),
      numberField('link-low', value.low, low => change({ ...draft, value: { ...value, low } }), { label: 'Valeur sinon' })));
  }
  const conditions = draft.conditions.length ? draft.conditions : [{ source: '' }];
  const setCondition = (index: number, next: LinkCondition | undefined) => {
    const list = [...conditions];
    if (next) list[index] = next; else list.splice(index, 1);
    change({ ...draft, conditions: list.filter(item => item.source || list.length === 1) });
  };
  conditions.forEach((condition, index) => {
    const source = sources.find(item => item.key === condition.source);
    const row = el('div', { class: 'rx-link-row', 'data-rx-link-condition': String(index) },
      el('span', { class: 'rx-link-word', text: index === 0 ? 'tant que' : draft.join === 'or' ? 'ou' : 'et' }),
      select(`link-source-${index}`, [['', 'choisir un objet…'],
        { group: 'Objets de la salle', options: sources.filter(item => item.group === 'object').map(item => [item.key, item.label] as const) },
        { group: 'Animations', options: sources.filter(item => item.group === 'animation').map(item => [item.key, item.label] as const) }],
      condition.source, value => setCondition(index, { source: value }), 'Ce que le lien suit'));
    if (source?.type === 'boolean' && source.group === 'object') {
      row.append(select(`link-state-${index}`, [['on', 'est actif'], ['off', 'est inactif']], condition.negate ? 'off' : 'on',
        value => setCondition(index, { source: condition.source, ...(value === 'off' ? { negate: true } : {}) }), 'État attendu'));
    } else if (source?.type === 'number') {
      const compare = condition.compare;
      row.append(select(`link-mode-${index}`, [['', 'tel quel (un nombre suit un nombre)'], ...modes], compare?.mode ?? '',
        value => setCondition(index, { source: condition.source, ...(value ? { compare: { mode: value as 'equal', value: compare?.value ?? 1 } } : {}) }), 'Comparaison'));
      if (compare) row.append(numberField(`link-value-${index}`, compare.value, value => setCondition(index, { source: condition.source, compare: { ...compare, value } }), { label: 'Valeur' }));
    }
    if (conditions.length > 1) row.append(button('×', { class: 'rx-link-remove', 'aria-label': 'Retirer cette condition', title: 'Retirer cette condition' }, () => setCondition(index, undefined)));
    box.append(row);
  });
  const more = el('div', { class: 'rx-link-row' });
  if (conditions.length < MAX_CONDITIONS && conditions.every(item => item.source)) {
    more.append(button('+ condition', { 'data-rx-link-more': '', title: 'Une autre condition : toutes, ou au moins une' }, () => change({ ...draft, conditions: [...conditions, { source: '' }] })));
  }
  if (conditions.length > 1) {
    more.append(select('link-join', [['and', 'toutes les conditions'], ['or', 'au moins une condition']], draft.join ?? 'and', value => change({ ...draft, join: value as 'and' | 'or' }), 'Toutes, ou au moins une'));
  }
  if (more.childElementCount) box.append(more);
  const create = button('Créer le lien', { class: 'rx-primary', 'data-rx-link-create': '' }, () => {
    const result = writeStateLink(room, { ...draft, conditions });
    if ('refusal' in result) return host.report(result.refusal);
    if (host.commit(result.room, `Lien d’état créé — ${result.text}`)) host.choose(`${result.focus}/${draft.target.split('/')[1]}`);
  });
  create.disabled = !host.editing() || !target || !conditions.some(item => item.source);
  box.append(el('div', { class: 'rx-link-tools' }, create));
  return box;
}
