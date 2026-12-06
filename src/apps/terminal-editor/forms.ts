import {
  addToCondition, blankPart, conditionAt, effectKinds, emptyText, groupItems, isGroup, isOptional, kindOf, matchChoices, parseNumber,
  refChoices, repeatChoices, replaceCondition, setGroupMode, setPartField, speakerWords, termKinds, toggleNot, valueFromChoice, valueShape,
  type ConditionPath, type FieldSpec, type PartKind, type PartsContext, faceChoices as faceWords } from '../../content/terminal-parts';
import { patternProblem, speakers, TERMINAL_LIMITS, type Matcher, type TerminalCondition, type TerminalEffect, type TerminalResponse } from '../../content/terminals';
import type { RecipeChoice } from '../../content/terminal-recipes';
import { area, button, check, choice, field, h, input, keyed, lines, options, without, type Pair } from './dom';

/**
 * The forms of the « Terminaux » page that replace JSON (docs/47 § 12): any part described by
 * `content/terminal-parts.ts` (effects, condition terms, triggers, scenario steps, node fields),
 * the condition tree (« toutes » / « au moins une » / NON, three levels), the lists of effects,
 * the responses (text, variants, condition, effects, destination, request awaiting confirmation)
 * and what a typed answer must match. Every form is stateless: it shows a value and hands back the
 * changed value; the page commits it (one undo step, checked by the room schema) and redraws.
 */
export interface FormContext {
  parts(): PartsContext;
  report(text: string): void;
  /** The id of the `<datalist>` of the room's messages. */
  readonly messages: string;
  /** Keys of the `<details>` the author opened (kept across redraws). */
  readonly open: Set<string>;
  /** The orders the terminal may give in the room (docs/48 § 6.6): none, no recipe offered. */
  recipes?(): readonly RecipeChoice[];
  /** Adds the recipe `choice` to the response at `key`, in one step. */
  recipe?(key: string, choice: string): void;
}

type Item = Record<string, unknown>;
const faceChoices: Pair[] = [['', '—'], ...faceWords];

/** A message name as the schema wants it: lower case, digits and dashes. */
export function messageId(text: string): string | undefined {
  const clean = text.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 64);
  if (!clean) return undefined;
  return /^[a-z]/.test(clean) ? clean : `m-${clean}`.slice(0, 64);
}

/** Runs a change that may refuse (a kind needing a reference the room lacks): the refusal is said. */
function attempt(context: FormContext, make: () => void) {
  try { make(); } catch (error) { context.report((error as Error).message); }
}

/** A `<details>` whose open state survives the redraws. */
export function fold(context: FormContext, key: string, summary: string | Node, body: readonly Node[], openByDefault = false) {
  const open = context.open.has(key) || (openByDefault && !context.open.has(`!${key}`));
  const box = h('details', { className: 'term-fold', open }, h('summary', {}, summary), ...body);
  box.dataset.termFold = key;
  box.addEventListener('toggle', () => {
    context.open.delete(box.open ? `!${key}` : key);
    context.open.add(box.open ? key : `!${key}`);
  });
  return box;
}

// ---- One part -------------------------------------------------------------------------------------

/** The control of one field of a part. */
function control(context: FormContext, spec: FieldSpec, item: Item, set: (value: unknown) => void, key: string): HTMLElement {
  const value = item[spec.key];
  const label = spec.label;
  switch (spec.type) {
    case 'ref': {
      const items = refChoices(context.parts(), spec.source, item, spec.from);
      const list: Pair[] = spec.optional ? [['', '—'], ...items] : items.length ? items : [['', `— ${emptyText(spec.source)} —`]];
      // A reference that no longer exists stays visible (the checker reports it).
      if (typeof value === 'string' && value && !list.some(([id]) => id === value)) list.push([value, `${value} (absent)`]);
      const select = choice(list, typeof value === 'string' ? value : '', next => set(next || undefined), label, key);
      if (!items.length && !spec.optional) select.disabled = true;
      return select;
    }
    case 'message': {
      const box = input(typeof value === 'string' ? value : '', text => {
        const id = messageId(text);
        if (!id && !spec.optional) return context.report('Un message a un nom : lettres minuscules, chiffres et tirets.');
        set(id);
      }, 'text', label, key);
      box.setAttribute('list', context.messages);
      box.placeholder = 'nom-du-message';
      return box;
    }
    case 'bool': {
      const [yes, no] = spec.words ?? ['oui', 'non'];
      return choice([['true', yes], ['false', no]], String(value === true), next => set(next === 'true'), label, key);
    }
    case 'number': return input(typeof value === 'number' ? value : undefined, text => {
      const parsed = parseNumber(text);
      if (parsed === undefined && !spec.optional) return context.report(`${spec.label} : un nombre est attendu.`);
      set(parsed === undefined ? undefined : spec.integer ? Math.round(parsed) : parsed);
    }, 'number', label, key);
    case 'text': {
      const text = typeof value === 'string' ? value : '';
      const apply = (next: string) => set(next === '' && spec.optional ? undefined : next);
      return spec.lines ? area(text, apply, spec.lines, label, key) : input(text, apply, 'text', label, key);
    }
    case 'enum': {
      const list: Pair[] = [...(spec.optional ? [['', '—'] as const] : []), ...(spec.nullable ? [['__null', spec.nullable] as const] : []), ...spec.values];
      const current = value === null ? '__null' : value === undefined ? '' : String(value);
      return choice(list, current, next => {
        if (next === '__null') return set(null);
        if (next === '') return set(undefined);
        // A boolean flag written as an enum (« Inverse ») stores `true`.
        set(next === 'true' && spec.values.length === 1 ? true : next);
      }, label, key);
    }
    case 'value': {
      const shape = valueShape(context.parts(), spec, item);
      if (shape.type === 'bool') return choice([['true', shape.words[0]], ['false', shape.words[1]]], String(value === true), next => set(next === 'true'), label, key);
      if (shape.type === 'number') return input(typeof value === 'number' ? value : undefined, text => {
        const parsed = parseNumber(text);
        if (parsed === undefined) return context.report('Un nombre est attendu.');
        set(parsed);
      }, 'number', label, key);
      if (shape.type === 'text') return input(typeof value === 'string' ? value : '', set, 'text', label, key);
      return choice(shape.values, value === undefined ? undefined : String(value), next => set(valueFromChoice(spec, next)), label, key);
    }
  }
}

/** The fields of a part, each one change at a time (dependent fields start again). */
export function partFields(context: FormContext, kind: PartKind | readonly FieldSpec[], item: Item, change: (item: Item) => void, key: string): HTMLElement[] {
  const fields = 'fields' in kind ? kind.fields : kind;
  return fields.map(spec => {
    const element = control(context, spec, item, value => attempt(context, () => change(setPartField(context.parts(), kind, item, spec.key, value))), `${key}.${spec.key}`);
    element.dataset.termPart = spec.key;
    return field(isOptional(spec) && !spec.label.includes('(') ? `${spec.label} (facultatif)` : spec.label, element);
  });
}

/** The select of a part's kind, grouped as the catalogue says. */
export function kindSelect(kinds: readonly PartKind[], current: string | undefined, pick: (kind: PartKind) => void, label: string, key: string, placeholder?: string) {
  const items: Pair[] = kinds.map(kind => [kind.key, kind.label] as const);
  const groups = kinds.map(kind => kind.group);
  const select = options(h('select'), placeholder ? [['', placeholder] as const, ...items] : items, current ?? '', placeholder ? ['', ...groups] : groups);
  select.setAttribute('aria-label', label);
  select.onchange = () => {
    const kind = kinds.find(entry => entry.key === select.value);
    if (kind) pick(kind);
    if (placeholder) select.value = '';
  };
  return keyed(select, key);
}

/** A part with its kind and its fields; the kind changes keep what still fits. */
export function partEditor(context: FormContext, kinds: readonly PartKind[], item: Item, change: (item: Item) => void, key: string, label: string) {
  const kind = kindOf(kinds, item);
  const row = h('div', { className: 'term-part' });
  row.dataset.termPartKind = kind?.key ?? 'inconnu';
  row.append(kindSelect(kinds, kind?.key, next => attempt(context, () => change(blankPart(context.parts(), next, item))), label, `${key}.kind`));
  if (kind) row.append(h('div', { className: 'term-part-fields' }, ...partFields(context, kind, item, change, key)));
  else row.append(h('code', { textContent: JSON.stringify(item) }));
  return row;
}

/** A list of parts (effects, triggers, steps): each with its kind, moved, removed, added. */
export function partList<T>(context: FormContext, kinds: readonly PartKind[], items: readonly T[], change: (items: T[]) => void, key: string, words: { one: string; add: string; max: number; min?: number }) {
  const box = h('div', { className: 'term-part-list' });
  box.dataset.termList = key;
  const replace = (index: number, value: T | undefined) => {
    const next = [...items];
    if (value === undefined) next.splice(index, 1); else next[index] = value;
    change(next);
  };
  items.forEach((item, index) => {
    const row = partEditor(context, kinds, item as Item, value => replace(index, value as T), `${key}.${index}`, `${words.one} ${index + 1}`);
    row.dataset.termRow = String(index);
    const tools = h('span', { className: 'term-row-tools' },
      button('↑', () => { if (index > 0) { const next = [...items]; [next[index - 1], next[index]] = [next[index]!, next[index - 1]!]; change(next); } }, 'Monter'),
      button('↓', () => { if (index < items.length - 1) { const next = [...items]; [next[index + 1], next[index]] = [next[index]!, next[index + 1]!]; change(next); } }, 'Descendre'),
      button('✕', () => {
        if (items.length <= (words.min ?? 0)) return context.report(`Il en faut au moins ${words.min}.`);
        replace(index, undefined);
      }, `Retirer ${words.one} ${index + 1}`, { termRemoveRow: String(index) }));
    row.prepend(tools);
    box.append(row);
  });
  if (!items.length) box.append(h('p', { className: 'term-note', textContent: 'Aucun.' }));
  if (items.length < words.max) {
    const add = kindSelect(kinds, undefined, kind => attempt(context, () => change([...items, blankPart(context.parts(), kind) as T])), words.add, `${key}.add`, words.add);
    add.dataset.termAdd = key;
    box.append(add);
  }
  return box;
}

// ---- Effects --------------------------------------------------------------------------------------

export function effectsForm(context: FormContext, effects: readonly TerminalEffect[], change: (effects: TerminalEffect[]) => void, key: string, min = 0) {
  return partList(context, effectKinds, effects, change, key, { one: 'effet', add: '+ effet…', max: TERMINAL_LIMITS.effects, min });
}

// ---- Conditions -------------------------------------------------------------------------------------

/**
 * The condition tree: each term with its kind and fields, groups « toutes » / « au moins une »,
 * NON on any part, groups inside groups (three levels). Empty: « toujours ».
 */
export function conditionForm(context: FormContext, condition: TerminalCondition | undefined, change: (condition: TerminalCondition | undefined) => void, key: string, empty = 'Toujours (aucune condition).') {
  const box = h('div', { className: 'term-cond' });
  box.dataset.termCondition = key;
  const apply = (make: () => TerminalCondition | undefined) => attempt(context, () => change(make()));
  const firstTerm = (): TerminalCondition => {
    for (const kind of termKinds) {
      try { return blankPart(context.parts(), kind) as TerminalCondition; } catch { /* next kind */ }
    }
    throw new Error('Aucun terme possible.');
  };
  const addTerm = (path: ConditionPath, label: string) => {
    const select = kindSelect(termKinds, undefined, kind => apply(() => addToCondition(condition, path, blankPart(context.parts(), kind) as TerminalCondition)), label, `${key}.${path.join('.')}.add`, label);
    select.dataset.termAddTerm = path.join('.');
    return select;
  };
  const draw = (item: TerminalCondition, path: ConditionPath, depth: number): HTMLElement => {
    const negated = 'not' in item;
    const inner = negated ? item.not : item;
    const innerPath: ConditionPath = negated ? [...path, 'not'] : path;
    const row = h('div', { className: `term-cond-item${isGroup(inner) ? ' is-group' : ''}${negated ? ' is-not' : ''}` });
    row.dataset.termCondPath = innerPath.join('.');
    const not = check(negated, () => apply(() => toggleNot(condition, path)), 'NON', `${key}.${path.join('.')}.not`);
    const remove = button('✕', () => apply(() => replaceCondition(condition, path, undefined)), 'Retirer cette partie de la condition', { termRemoveTerm: innerPath.join('.') });
    const head = h('div', { className: 'term-cond-head' }, h('label', { className: 'term-inline' }, not, 'NON'));
    if (isGroup(inner)) {
      const mode = choice([['all', 'toutes vraies (ET)'], ['any', 'au moins une vraie (OU)']], 'all' in inner ? 'all' : 'any', value => apply(() => setGroupMode(condition, innerPath, value as 'all' | 'any')), 'Groupe', `${key}.${innerPath.join('.')}.mode`);
      head.append(mode, remove);
      row.append(head, h('div', { className: 'term-cond-children' }, ...groupItems(inner).map((child, at) => draw(child, [...innerPath, at], depth + 1))));
      const tools = h('div', { className: 'term-cond-tools' }, addTerm(innerPath, '+ condition…'));
      if (depth < TERMINAL_LIMITS.depth - 1) tools.append(button('+ groupe', () => apply(() => addToCondition(condition, innerPath, { any: [firstTerm()] })), 'Un groupe « au moins une » dans celui-ci'));
      row.append(tools);
    } else {
      const kind = kindOf(termKinds, inner as Item);
      const replaceTerm = (value: Item) => apply(() => replaceCondition(condition, innerPath, value as TerminalCondition));
      head.append(kindSelect(termKinds, kind?.key, next => attempt(context, () => replaceTerm(blankPart(context.parts(), next, inner as Item))), 'Sorte de condition', `${key}.${innerPath.join('.')}.kind`), remove);
      row.append(head, h('div', { className: 'term-part-fields' }, ...(kind ? partFields(context, kind, inner as Item, replaceTerm, `${key}.${innerPath.join('.')}`) : [h('code', { textContent: JSON.stringify(inner) })])));
    }
    return row;
  };
  if (!condition) {
    box.append(h('p', { className: 'term-note', textContent: empty }), addTerm([], '+ condition…'));
    return box;
  }
  box.append(draw(condition, [], 0));
  // Beside a single term (or a negated part), another one makes a group « toutes ».
  if (!isGroup(condition)) box.append(h('div', { className: 'term-cond-tools' }, addTerm([], '+ et…')));
  return box;
}

/** One line read back from a condition, for the summaries of lists. */
export function conditionSummary(condition: TerminalCondition | undefined): string {
  if (!condition) return 'toujours';
  if ('not' in condition) return `NON (${conditionSummary(condition.not)})`;
  if (isGroup(condition)) return groupItems(condition).map(conditionSummary).join('all' in condition ? ' ET ' : ' OU ');
  return termKinds.find(kind => kind === kindOf(termKinds, condition as Item))?.label ?? JSON.stringify(condition);
}

export { conditionAt };

// ---- Responses ------------------------------------------------------------------------------------

/** A response: what is said (variants), when, by whom, what it does, where it goes, what it awaits. */
export function responseForm(context: FormContext, response: TerminalResponse, change: (response: TerminalResponse) => void, key: string) {
  const set = (name: string, value: unknown) => change(without(response, name, value));
  const program = context.parts().program;
  const box = h('div', { className: 'term-fiche term-response' });
  box.dataset.termResponse = key;
  const dialogues: Pair[] = [['', '— rester ici —'], ...program.dialogues.map(dialogue => [dialogue.id, dialogue.label] as const)];
  const goto = response.goto;
  const nodes: Pair[] = [['', '— début du dialogue —'], ...(program.dialogues.find(dialogue => dialogue.id === goto?.dialogue)?.nodes.map(node => [node.id, `${node.id} (${node.type})`] as const) ?? [])];
  box.append(
    field('Identifiant', input(response.id, value => set('id', value), 'text', 'Identifiant de la réponse', `${key}.id`)),
    field('Texte (une variante par ligne)', area(response.text.join('\n'), value => set('text', lines(value)), 3, 'Texte de la réponse', `${key}.text`)),
    field('Variantes', choice(repeatChoices, response.repeat, value => set('repeat', value), 'Répétition', `${key}.repeat`)),
    field('Interlocuteur', choice(speakers.map(speaker => [speaker, speakerWords[speaker]] as const), response.as, value => set('as', value), 'Interlocuteur', `${key}.as`)),
    field('Expression', choice(faceChoices, response.face, value => set('face', value || undefined), 'Expression', `${key}.face`)),
    field('Priorité (0–99)', input(response.priority, value => set('priority', Math.max(0, Math.min(99, Math.round(Number(value) || 0)))), 'number', 'Priorité', `${key}.priority`)),
    field('Délai avant de répondre (s)', input(response.delay, value => set('delay', parseNumber(value)), 'number', 'Délai', `${key}.delay`)),
    h('h5', { textContent: 'Seulement si' }),
    conditionForm(context, response.if, value => set('if', value), `${key}.if`),
    h('h5', { textContent: 'Effets' }),
    effectsForm(context, response.effects, value => set('effects', value), `${key}.effects`),
    ...recipeField(context, response, key),
    h('h5', { textContent: 'Ensuite' }),
    field('Aller au dialogue', choice(dialogues, goto?.dialogue, value => set('goto', value ? { dialogue: value } : undefined), 'Aller au dialogue', `${key}.goto`)),
  );
  if (goto) box.append(field('Nœud', choice(nodes, goto.node, value => set('goto', without(goto, 'node', value || undefined)), 'Nœud du dialogue', `${key}.goto.node`)));
  const awaiting = response.await;
  box.append(
    h('h5', { textContent: 'Demande à confirmer' }),
    field('Attendre une confirmation', check(awaiting !== undefined, on => set('await', on ? { message: messageId(`${response.id}-ok`) ?? 'confirmation', timeout: 10 } : undefined), 'Attendre une confirmation', `${key}.await`)));
  if (awaiting) {
    const setAwait = (name: string, value: unknown) => set('await', without(awaiting, name, value));
    const message = input(awaiting.message, text => { const id = messageId(text); if (id) setAwait('message', id); else context.report('Nom de message attendu.'); }, 'text', 'Message de confirmation', `${key}.await.message`);
    message.setAttribute('list', context.messages);
    box.append(
      field('Message attendu', message),
      field('Texte à la confirmation', input(awaiting.text, value => setAwait('text', value || undefined), 'text', 'Texte à la confirmation', `${key}.await.text`)),
      field('Expression à la confirmation', choice(faceChoices, awaiting.face, value => setAwait('face', value || undefined), 'Expression à la confirmation', `${key}.await.face`)),
      field('Délai (s, vide : sans fin)', input(awaiting.timeout, value => setAwait('timeout', parseNumber(value)), 'number', 'Délai de la confirmation', `${key}.await.timeout`)),
      field('Texte si le délai passe', input(awaiting.timeoutText, value => setAwait('timeoutText', value || undefined), 'text', 'Texte si le délai passe', `${key}.await.timeoutText`)));
  }
  return box;
}

/** A blank response with an id not taken in the list. */
export function blankResponse(taken: readonly { id: string }[], base = 'reponse'): TerminalResponse {
  const ids = new Set(taken.map(item => item.id));
  let id = base;
  for (let index = 2; ids.has(id); index++) id = `${base}-${index}`;
  return { id, priority: 0, repeat: 'always', text: ['…'], as: 'terminal', effects: [] };
}

/**
 * « Et faire dans la salle… » (docs/48 § 6.6, U6): one choice writes the request, the reaction of
 * Automatiser that acts and confirms, and the wait of this response. Offered while the response
 * waits for nothing (one confirmation per response).
 */
function recipeField(context: FormContext, response: TerminalResponse, key: string): Node[] {
  const recipes = context.recipes?.() ?? [];
  if (!context.recipe || response.await || !recipes.length) return [];
  const pick = choice([['', '— choisir un objet et un ordre —'], ...recipes.map(item => [item.value, item.label] as const)], '', value => { if (value) context.recipe!(key, value); }, 'Et faire dans la salle', `${key}.recipe`);
  pick.dataset.termRecipe = key;
  return [field('Et faire dans la salle…', pick), h('p', { className: 'term-note', textContent: 'Écrit la demande, la réaction d’Automatiser qui agit puis confirme, et l’attente de la confirmation (groupe « Terminal du niveau » dans Automatiser).' })];
}

/** A list of responses, each folded under a line that reads it back. */
export function responsesForm(context: FormContext, responses: readonly TerminalResponse[], change: (responses: TerminalResponse[]) => void, key: string, max: number = TERMINAL_LIMITS.responses) {
  const box = h('div', { className: 'term-responses' });
  box.dataset.termResponses = key;
  responses.forEach((response, index) => {
    const replace = (value: TerminalResponse | undefined) => { const next = [...responses]; if (value) next[index] = value; else next.splice(index, 1); change(next); };
    const tools = h('span', { className: 'term-row-tools' },
      button('↑', () => { if (index > 0) { const next = [...responses]; [next[index - 1], next[index]] = [next[index]!, next[index - 1]!]; change(next); } }, 'Monter (à priorité égale, la première qui convient répond)'),
      button('↓', () => { if (index < responses.length - 1) { const next = [...responses]; [next[index + 1], next[index]] = [next[index]!, next[index + 1]!]; change(next); } }, 'Descendre'),
      button('✕', () => replace(undefined), 'Retirer cette réponse', { termRemoveResponse: String(index) }));
    const summary = h('span', {}, h('b', { textContent: response.id }), ` — si ${conditionSummary(response.if)} : ${response.text[0] ?? (response.effects.length ? `${response.effects.length} effet(s)` : '(rien)')}`);
    box.append(h('div', { className: 'term-response-row' }, tools, fold(context, `${key}.${index}`, summary, [responseForm(context, response, replace, `${key}.${index}`)])));
  });
  if (!responses.length) box.append(h('p', { className: 'term-note', textContent: 'Aucune réponse.' }));
  if (responses.length < max) box.append(button('+ réponse', () => { context.open.add(`${key}.${responses.length}`); change([...responses, blankResponse(responses)]); }, undefined, { termAddResponse: key }));
  return box;
}

// ---- What the player types --------------------------------------------------------------------------

export function matcherForm(context: FormContext, matcher: Matcher, change: (matcher: Matcher) => void, key: string) {
  const set = (name: string, value: unknown) => change(without(matcher, name, value));
  const items: HTMLElement[] = [
    field('Comparer', choice(matchChoices, matcher.match, value => set('match', value), 'Comparaison', `${key}.match`)),
    field(matcher.match === 'keywords' ? 'Mots exigés (un par ligne)' : 'Réponses acceptées (une par ligne)', area(matcher.accept.join('\n'), value => set('accept', lines(value)), 3, 'Réponses acceptées', `${key}.accept`)),
  ];
  if (matcher.match === 'pattern') {
    items.push(field('Expression', input(matcher.pattern, value => {
      const problem = value ? patternProblem(value) : undefined;
      if (problem) return context.report(problem);
      set('pattern', value || undefined);
    }, 'text', 'Expression régulière', `${key}.pattern`)));
  }
  return items;
}
