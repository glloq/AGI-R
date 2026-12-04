import { inputRange } from '../../content/mechanism-summary';
import type { Room } from '../../content/room';
import { ruleActions, ruleGroupLabels, ruleSources, type Comparison, type Rule, type RuleAction, type RuleCondition, type RuleGroup, type RuleHold, type RuleMode, type RuleSource, type RuleStep } from '../../content/wiring-rules';
import { STACK_KEY, stackAction } from '../../content/wiring-stack-write';

/** What the atelier gives the sentence « Quand… alors… ». */
export interface RuleBarHost {
  room(): Room | undefined;
  editing(): boolean;
  /** The entity selected in the editor: it proposes itself as the source. */
  selected(): string | undefined;
  label(id: string): string;
  report(text: string): void;
  /** Writes the rule as one undo step; true once it is in the room. */
  write(rule: Rule): boolean;
  /** The first action is « une suite d’actions… » (or no longer is): the panel of its steps follows. */
  stack(wanted: boolean): void;
}
export type RuleBar = ReturnType<typeof mountRuleBar>;

/** What a state asks the author to type after it. */
type Ask = 'since' | 'times' | 'value' | 'between' | 'other';
/** One thing that can be said of a subject: « est actif », « vaut au moins… », « est terminée ». */
interface State { readonly value: string; readonly text: string; readonly source: RuleSource; readonly negate?: boolean; readonly ask?: Ask; readonly mode?: Comparison['mode'] }
/** What stands after « Quand »: an object or an animation, then the states it can be in. */
interface Subject { readonly key: string; readonly label: string; readonly group: RuleGroup; readonly states: State[] }

const LIMITS = { conditions: 4, steps: 4, otherwise: 1 } as const;
const MISSING = 'Choisissez la source (« Quand »), puis l’action (« alors »).';

const amounts = `
  <label class="auto-field auto-amount" data-auto-timed hidden>depuis <input type="number" data-auto-since min="0" max="120" step="0.5" placeholder="0" title="La condition doit avoir duré ce temps (vide ou 0 : tout de suite). Une minuterie est créée en coulisses"> s</label>
  <label class="auto-field auto-amount" data-auto-counted hidden><input type="number" data-auto-times min="2" max="16" step="1" value="3" title="Vrai à partir de la Nᵉ fois (de 2 à 16). Un bloc « Ordre » est créé en coulisses"> fois</label>
  <select data-auto-other aria-label="Nombre auquel comparer" title="L’autre nombre : il entre dans le comparateur à la place d’une valeur écrite" hidden></select>
  <label class="auto-field auto-amount" data-auto-compared hidden><input type="number" data-auto-value step="any" value="1" aria-label="Valeur à atteindre" title="La valeur à atteindre. Un comparateur est créé en coulisses"><span data-auto-upto hidden> et <input type="number" data-auto-max step="any" value="2" aria-label="Valeur haute"></span></label>`;
const firstCondition = `
  <span class="auto-term" data-auto-term="when">
    <label class="auto-field">Quand <select data-auto-from title="La source : un bouton, un capteur, l’état d’une animation, un bloc logique"></select></label>
    <select data-auto-when aria-label="Condition" title="Ce qui est demandé à la source. Les blocs qu’il faut (inverseur, comparateur, minuterie, compte) sont créés en coulisses" hidden></select>${amounts}
  </span>`;
const moreCondition = `
  <select data-auto-join aria-label="Avec la condition précédente" title="Toutes les conditions (et), au moins une (ou), ou au moins deux ou trois d’entre elles : le même choix pour toute la phrase, une seule porte en coulisses"></select>
  <select data-auto-from aria-label="Autre source"></select>
  <select data-auto-when aria-label="Condition" hidden></select>${amounts}
  <button type="button" class="auto-drop" data-auto-drop aria-label="Retirer cette condition" title="Retirer cette condition">×</button>`;
const stepFields = `
  <select data-auto-hold aria-label="Combien de temps" title="Tant que la condition tient ; pendant un temps donné à chaque déclenchement ; pour de bon (une mémoire) ; ou inversé à chaque déclenchement (une bascule)" hidden>
    <option value="while">tant que c’est vrai</option><option value="during">pendant…</option><option value="keep">et le garder</option><option value="toggle">en l’inversant à chaque fois</option>
  </select>
  <label class="auto-field auto-amount" data-auto-lasting hidden><input type="number" data-auto-during min="0.1" max="120" step="0.5" value="3" aria-label="Durée en secondes" title="L’action dure ce temps à chaque déclenchement. Une minuterie est créée en coulisses"> s</label>
  <label class="auto-field auto-amount" data-auto-valued hidden>à <input type="number" data-auto-high step="any" value="1" title="Valeur donnée quand la condition est vraie"> sinon <input type="number" data-auto-low step="any" value="0" title="Valeur donnée le reste du temps"><small data-auto-range></small></label>
  <select data-auto-gate aria-label="Avec ce qui commande déjà cette entrée" title="Cette entrée est déjà commandée : les deux à la fois (ET), l’un ou l’autre (OU), ou à la place" hidden>
    <option value="and">ET ce qui la commande déjà</option><option value="or">OU ce qui la commande déjà</option><option value="replace">à la place</option>
  </select>`;
const firstStep = `
  <span class="auto-term" data-auto-term="do">
    <label class="auto-field">alors <select data-auto-to title="L’action : ouvrir, allumer, lancer une animation, une cinématique, une action du robot…"></select></label>${stepFields}
  </span>`;
const moreStep = (word: string, what: string) => `
  <label class="auto-field">${word} <select data-auto-to aria-label="${what}"></select></label>${stepFields}
  <button type="button" class="auto-drop" data-auto-drop aria-label="Retirer cette action" title="Retirer cette action">×</button>`;

export const ruleBarMarkup = `${firstCondition}
  <span class="auto-terms" data-auto-conditions></span>${firstStep}
  <span class="auto-terms" data-auto-steps></span>
  <select data-auto-add aria-label="Ajouter à la règle" title="Ajouter à la phrase : une condition (jusqu’à quatre), combien de temps l’action tient, une autre action, ou ce qui se fait quand la condition est fausse">
    <option value="">+ …</option>
    <optgroup label="Condition"><option value="and">et une condition</option><option value="or">ou une condition</option></optgroup>
    <optgroup label="Combien de temps"><option value="during">pendant… (une durée)</option><option value="keep">et le garder (pour de bon)</option><option value="toggle">en l’inversant à chaque fois</option></optgroup>
    <optgroup label="Action"><option value="do">et une autre action</option><option value="else">sinon, une action</option></optgroup>
  </select>
  <button type="button" class="primary" data-auto-link title="Écrit la règle : les fils, et en coulisses les blocs qu’il lui faut (inverseur, comparateur, portes, minuterie, mémoire, contrôleur d’animation)">Relier</button>`;

interface ConditionTerm {
  readonly root: HTMLElement;
  readonly from: HTMLSelectElement;
  readonly when: HTMLSelectElement;
  readonly since: HTMLInputElement;
  readonly times: HTMLInputElement;
  readonly value: HTMLInputElement;
  readonly max: HTMLInputElement;
  readonly other: HTMLSelectElement;
  readonly join?: HTMLSelectElement;
}
interface StepTerm {
  readonly root: HTMLElement;
  readonly kind: 'do' | 'else';
  readonly to: HTMLSelectElement;
  readonly hold: HTMLSelectElement;
  readonly during: HTMLInputElement;
  readonly high: HTMLInputElement;
  readonly low: HTMLInputElement;
  readonly gate: HTMLSelectElement;
}

const option = (text: string, value: string) => new Option(text, value);
/** A list in groups: objects of the room, animations, logic blocks. */
function fill(select: HTMLSelectElement, placeholder: string, items: readonly { key: string; group: RuleGroup }[], text: (index: number) => string, which: 0 | 1) {
  const groups = new Map<RuleGroup, HTMLOptGroupElement>();
  select.replaceChildren(option(placeholder, ''));
  items.forEach((item, index) => {
    let group = groups.get(item.group);
    if (!group) {
      group = document.createElement('optgroup');
      group.label = ruleGroupLabels[item.group][which];
      groups.set(item.group, group);
      select.append(group);
    }
    group.append(option(text(index), item.key));
  });
}

function subjectsOf(sources: readonly RuleSource[]): Subject[] {
  const byKey = new Map<string, Subject>();
  for (const source of sources) {
    // The states of one animation are one subject: « est terminée », « est en cours » are what is said of it.
    const key = source.clip && source.state ? `@${source.clip}` : source.key;
    let subject = byKey.get(key);
    if (!subject) byKey.set(key, subject = { key, label: source.subject, group: source.group, states: [] });
    if (source.state) subject.states.push({ value: source.read!, text: `est ${source.state}`, source }, { value: `!${source.read!}`, text: `n’est pas ${source.state}`, source, negate: true });
    else if (source.type === 'boolean') {
      subject.states.push(
        { value: 'on', text: 'est actif', source }, { value: 'off', text: 'est inactif', source, negate: true },
        { value: 'on-since', text: 'est actif depuis…', source, ask: 'since' }, { value: 'off-since', text: 'est inactif depuis…', source, negate: true, ask: 'since' },
        { value: 'times', text: 'a été déclenché…', source, ask: 'times' },
      );
    } else {
      // A number commands by its value, or becomes a yes/no by a value to reach.
      subject.states.push(
        { value: 'value', text: 'par sa valeur', source }, { value: 'equal', text: 'vaut', source, ask: 'value', mode: 'equal' },
        { value: 'at-least', text: 'vaut au moins', source, ask: 'value', mode: 'at-least' }, { value: 'at-most', text: 'vaut au plus', source, ask: 'value', mode: 'at-most' },
        { value: 'between', text: 'est entre', source, ask: 'between', mode: 'between' },
        // Against another number of the room, in place of a written value.
        { value: 'equal-to', text: 'vaut autant que…', source, ask: 'other', mode: 'equal' }, { value: 'at-least-as', text: 'vaut au moins autant que…', source, ask: 'other', mode: 'at-least' },
        { value: 'at-most-as', text: 'vaut au plus autant que…', source, ask: 'other', mode: 'at-most' },
      );
    }
  }
  return [...byKey.values()];
}

/**
 * The sentence of the atelier « Automatiser » (docs/44, lot AT-14): « Quand [conditions] alors
 * [actions], sinon [action] ». It only gathers what the author chose into a `Rule`; writing it is
 * `writeRule`, and what was written is read back from the wiring — the bar remembers nothing.
 */
export function mountRuleBar(root: HTMLElement, host: RuleBarHost, signal: AbortSignal) {
  root.innerHTML = ruleBarMarkup;
  const q = <T extends HTMLElement>(from: HTMLElement, selector: string) => from.querySelector<T>(selector)!;
  const conditionsBox = q(root, '[data-auto-conditions]');
  const stepsBox = q(root, '[data-auto-steps]');
  const addSelect = q<HTMLSelectElement>(root, '[data-auto-add]');
  const linkButton = q<HTMLButtonElement>(root, '[data-auto-link]');
  const conditionOf = (element: HTMLElement): ConditionTerm => ({
    root: element, from: q(element, '[data-auto-from]'), when: q(element, '[data-auto-when]'), since: q(element, '[data-auto-since]'),
    times: q(element, '[data-auto-times]'), value: q(element, '[data-auto-value]'), max: q(element, '[data-auto-max]'), other: q(element, '[data-auto-other]'),
    ...(element.querySelector('[data-auto-join]') ? { join: q<HTMLSelectElement>(element, '[data-auto-join]') } : {}),
  });
  const stepOf = (element: HTMLElement, kind: 'do' | 'else'): StepTerm => ({
    root: element, kind, to: q(element, '[data-auto-to]'), hold: q(element, '[data-auto-hold]'), during: q(element, '[data-auto-during]'),
    high: q(element, '[data-auto-high]'), low: q(element, '[data-auto-low]'), gate: q(element, '[data-auto-gate]'),
  });
  const conditions: ConditionTerm[] = [conditionOf(q(root, '[data-auto-term="when"]'))];
  const steps: StepTerm[] = [stepOf(q(root, '[data-auto-term="do"]'), 'do')];

  let sources: RuleSource[] = [];
  let subjects: Subject[] = [];
  /** What the conditions can command, and what their contrary can (« sinon »). */
  let actions: RuleAction[] = [];
  let others: RuleAction[] = [];
  let listed = '';
  let join: 'and' | 'or' = 'and';
  /** « Au moins N de ces conditions »: it takes the place of the word, from three conditions on. */
  let atLeast: number | undefined;
  /** How long the action holds was asked (« + … »): the choice then stands after each action. */
  let held = false;

  const subjectOf = (term: ConditionTerm) => subjects.find(item => item.key === term.from.value);
  const stateOf = (term: ConditionTerm) => { const subject = subjectOf(term); return subject?.states.find(item => item.value === term.when.value) ?? subject?.states[0]; };
  const list = (term: StepTerm) => (term.kind === 'else' ? others : actions);
  /** A stack of actions (docs/44, A13) stands in the first place after « alors »: its steps are written in their own panel. */
  const stacked = (term: StepTerm) => term === steps[0] && term.to.value === STACK_KEY;
  const actionOf = (term: StepTerm) => (stacked(term) ? stackAction : list(term).find(item => item.key === term.to.value));
  /** The conditions make one yes/no: several of them, a value to reach, or a source that emits one. */
  const yesNo = () => { const state = stateOf(conditions[0]!); return conditions.length > 1 || state?.mode !== undefined || state?.source.type === 'boolean'; };

  function fillSubjects(term: ConditionTerm, propose = false) {
    const kept = term.from.value;
    fill(term.from, subjects.length ? 'Choisir une source…' : 'Aucune source', subjects, index => subjects[index]!.label, 0);
    const chosen = propose ? host.selected() : undefined;
    // The selection proposes itself as the source; a choice already made is kept.
    term.from.value = subjects.some(item => item.key === kept) ? kept : subjects.find(item => item.states.some(state => state.source.entity === chosen))?.key ?? '';
    fillStates(term);
  }
  function fillStates(term: ConditionTerm) {
    const kept = term.when.value;
    const states = subjectOf(term)?.states ?? [];
    term.when.replaceChildren(...states.map(state => option(state.text, state.value)));
    term.when.hidden = !states.length;
    if (states.some(state => state.value === kept)) term.when.value = kept;
  }
  /** The lists after « alors » and « sinon », filled again only when what decides them changed. */
  function fillTargets(force = false) {
    const current = host.room();
    const first = stateOf(conditions[0]!);
    const boolean = yesNo();
    // Blocks will stand between the source and the action: what it commands directly today can be commanded again.
    const indirect = conditions.length > 1 || first?.ask !== undefined || first?.mode !== undefined || steps.some(term => term.kind === 'do' && !term.hold.hidden && term.hold.value !== 'while');
    const key = `${first?.source.key ?? ''}|${first?.negate ? 1 : 0}|${boolean ? 1 : 0}|${indirect ? 1 : 0}`;
    if (!force && key === listed) return false;
    listed = key;
    actions = current && first ? ruleActions(current, first.source, { negate: first.negate === true, yesNo: boolean, indirect }) : [];
    others = current && first && boolean ? ruleActions(current, first.source, { yesNo: true, indirect: true }) : [];
    for (const term of steps) {
      const items = list(term);
      const kept = term.to.value;
      fill(term.to, !first ? '…' : items.length ? 'Choisir l’action…' : 'Aucune action compatible', items,
        index => `${items[index]!.label}${items[index]!.taken ? ` — déjà : ${host.label(items[index]!.taken!)}` : ''}`, 1);
      // A yes/no starts a stack of actions: offered first, where an author looks for « do several things ».
      const stack = term === steps[0] && first !== undefined && boolean;
      if (stack) term.to.options[0]!.after(option(stackAction.label, STACK_KEY));
      term.to.disabled = !items.length && !stack;
      if (items.some(item => item.key === kept) || (stack && kept === STACK_KEY)) term.to.value = kept;
    }
    return true;
  }

  function sync() {
    fillTargets();
    show();
    // Showing or hiding « pendant… » may change what can be commanded: once more, with the lists that follow.
    if (fillTargets()) show();
    host.stack(host.editing() && stacked(steps[0]!));
  }
  function show() {
    const editing = host.editing();
    const boolean = yesNo();
    // « Au moins N » needs more conditions than N.
    if (atLeast !== undefined && atLeast >= conditions.length) atLeast = undefined;
    for (const term of conditions) {
      const state = stateOf(term);
      q(term.root, '[data-auto-timed]').hidden = state?.ask !== 'since';
      q(term.root, '[data-auto-counted]').hidden = state?.ask !== 'times';
      q(term.root, '[data-auto-compared]').hidden = state?.ask !== 'value' && state?.ask !== 'between';
      q(term.root, '[data-auto-upto]').hidden = state?.ask !== 'between';
      // The other number: every source that emits one, but the one compared.
      term.other.hidden = state?.ask !== 'other';
      if (!term.other.hidden) {
        const kept = term.other.value;
        const numbers = sources.filter(source => source.type === 'number' && source.entity !== undefined && source.entity !== state?.source.entity);
        // Rebuilt only when the list changed: an open list is left alone.
        const listed = numbers.map(source => `${source.entity}=${source.subject}`).join('|');
        if (term.other.dataset.listed !== listed) {
          term.other.dataset.listed = listed;
          term.other.replaceChildren(option(numbers.length ? 'Choisir un nombre…' : 'Aucun autre nombre', ''), ...numbers.map(source => option(source.subject, source.entity!)));
          if (numbers.some(source => source.entity === kept)) term.other.value = kept;
        }
      }
      term.from.disabled = !editing;
      if (term.join) {
        const words: [string, string][] = [['and', 'et'], ['or', 'ou'], ...Array.from({ length: Math.max(0, conditions.length - 2) }, (_, index): [string, string] => [`least-${index + 2}`, `ou — ${index + 2} au moins`])];
        if (term.join.options.length !== words.length) term.join.replaceChildren(...words.map(([value, text]) => option(text, value)));
        term.join.value = atLeast !== undefined ? `least-${atLeast}` : join;
        term.join.toggleAttribute('data-wide', atLeast !== undefined);
      }
    }
    for (const term of steps) {
      const action = actionOf(term);
      const convert = action?.convert === true;
      // How long the action holds is a question for a yes/no action; a number takes its two values.
      const holds = term.kind === 'do' && boolean && !convert && !stacked(term) && (action ? action.type === 'boolean' : true);
      term.hold.hidden = !(held && holds);
      q(term.root, '[data-auto-lasting]').hidden = term.hold.hidden || term.hold.value !== 'during';
      q(term.root, '[data-auto-valued]').hidden = !convert;
      // What the number is: its unit and its range, where the engine has one.
      q(term.root, '[data-auto-range]').textContent = convert && action.entity ? inputRange(host.room()?.entities.find(item => item.id === action.entity), action.input) : '';
      term.gate.hidden = !(action?.taken && action.type === 'boolean' && !convert);
      if (!editing) term.to.disabled = true;
    }
    const first = actionOf(steps[0]!);
    const full = (count: number, limit: number) => count >= limit;
    const last = lastStep();
    const lastAction = actionOf(last);
    for (const item of addSelect.options) {
      item.disabled = item.value === 'and' || item.value === 'or' ? full(conditions.length, LIMITS.conditions)
        : item.value === 'do' ? full(steps.filter(term => term.kind === 'do').length, LIMITS.steps)
          : item.value === 'else' ? !boolean || full(steps.filter(term => term.kind === 'else').length, LIMITS.otherwise)
            // A duration or a memory: for a yes/no rule and a yes/no action.
            : item.value !== '' && (!boolean || lastAction?.convert === true || stacked(last) || (lastAction !== undefined && lastAction.type !== 'boolean'));
    }
    addSelect.disabled = !editing;
    linkButton.disabled = !first || !editing;
    linkButton.textContent = steps.length === 1 && first?.taken && steps[0]!.gate.hidden ? 'Remplacer' : 'Relier';
    root.toggleAttribute('data-long', conditions.length + steps.length > 2);
  }

  /** The last action before « sinon »: the one a duration asked from « + … » is for. */
  const lastStep = () => steps.filter(term => term.kind === 'do').at(-1)!;
  /** A condition chosen, or what is missing. */
  function readCondition(term: ConditionTerm): RuleCondition | string {
    const state = stateOf(term);
    if (!state) return conditions.length > 1 ? 'Choisissez la source de chaque condition, ou retirez celle qui est vide (×).' : MISSING;
    const number = (input: HTMLInputElement) => (input.value !== '' && Number.isFinite(Number(input.value)) ? Number(input.value) : undefined);
    const since = state.ask === 'since' && Number(term.since.value) > 0 ? Math.min(120, Math.max(0.1, Number(term.since.value))) : undefined;
    let compare: Comparison | undefined;
    if (state.mode) {
      const value = number(term.value);
      const max = state.mode === 'between' ? number(term.max) : undefined;
      if (state.ask === 'other') {
        if (!term.other.value) return 'Choisissez le nombre auquel comparer.';
        compare = { mode: state.mode, value: 0, with: term.other.value };
      } else {
        if (value === undefined || (state.mode === 'between' && max === undefined)) return state.mode === 'between' ? 'Donnez les deux valeurs entre lesquelles le nombre doit être.' : 'Donnez la valeur à atteindre.';
        compare = { mode: state.mode, value, ...(max !== undefined ? { max } : {}) };
      }
    }
    return {
      source: state.source, ...(state.negate ? { negate: true } : {}), ...(since ? { since } : {}), ...(compare ? { compare } : {}),
      ...(state.ask === 'times' ? { times: Number(term.times.value) } : {}),
    };
  }
  /** An action chosen, or what is missing. */
  function readStep(term: StepTerm): RuleStep | string {
    const action = actionOf(term);
    if (!action) return steps.length > 1 ? 'Choisissez chaque action, ou retirez celle qui est vide (×).' : MISSING;
    const high = Number(term.high.value), low = Number(term.low.value);
    if (action.convert && !(Number.isFinite(high) && Number.isFinite(low) && term.high.value !== '' && term.low.value !== '')) return 'Donnez les deux valeurs : celle quand la condition est vraie (« à »), et l’autre (« sinon »).';
    const hold = term.hold.hidden ? 'while' : term.hold.value as RuleHold | 'during';
    const during = Number(term.during.value);
    if (hold === 'during' && !(during > 0)) return 'Donnez la durée, en secondes.';
    return {
      action, ...(hold === 'during' ? { during: Math.min(120, Math.max(0.1, during)) } : hold !== 'while' ? { hold } : {}),
      ...(action.convert ? { value: { high, low } } : {}), mode: term.gate.hidden ? 'replace' : term.gate.value as RuleMode,
    };
  }

  function drop(term: ConditionTerm | StepTerm) {
    const index = conditions.indexOf(term as ConditionTerm);
    if (index > 0) conditions.splice(index, 1);
    const at = steps.indexOf(term as StepTerm);
    if (at > 0) steps.splice(at, 1);
    term.root.remove();
    fillTargets();
    sync();
  }
  function addCondition(word: 'and' | 'or') {
    if (conditions.length >= LIMITS.conditions) return;
    join = word;
    const element = document.createElement('span');
    element.className = 'auto-term';
    element.dataset.autoTerm = 'when';
    element.dataset.index = String(conditions.length);
    element.innerHTML = moreCondition;
    conditionsBox.append(element);
    const term = conditionOf(element);
    conditions.push(term);
    fillSubjects(term);
    term.join!.onchange = () => {
      const chosen = term.join!.value;
      atLeast = chosen.startsWith('least-') ? Number(chosen.slice(6)) : undefined;
      if (atLeast === undefined) join = chosen === 'or' ? 'or' : 'and';
      sync();
    };
    wireCondition(term);
    q<HTMLButtonElement>(element, '[data-auto-drop]').onclick = () => drop(term);
    sync();
    term.from.focus();
  }
  function addStep(kind: 'do' | 'else') {
    const element = document.createElement('span');
    element.className = 'auto-term';
    element.dataset.autoTerm = kind;
    element.innerHTML = kind === 'do' ? moreStep('et', 'Autre action') : moreStep('sinon', 'Action quand la condition est fausse');
    // « Sinon » closes the sentence: other actions come before it.
    const before = kind === 'do' ? steps.find(term => term.kind === 'else')?.root : undefined;
    stepsBox.insertBefore(element, before ?? null);
    const term = stepOf(element, kind);
    if (before) steps.splice(steps.findIndex(item => item.kind === 'else'), 0, term); else steps.push(term);
    wireStep(term);
    q<HTMLButtonElement>(element, '[data-auto-drop]').onclick = () => drop(term);
    fillTargets(true);
    sync();
    term.to.focus();
  }
  function wireCondition(term: ConditionTerm) {
    term.from.onchange = () => { fillStates(term); sync(); };
    term.when.onchange = sync;
    term.other.onchange = sync;
  }
  function wireStep(term: StepTerm) {
    term.to.onchange = () => {
      // What the source commands directly already is replaced, not combined with itself.
      const action = actionOf(term);
      term.gate.value = action?.taken !== undefined && action.taken === stateOf(conditions[0]!)?.source.entity ? 'replace' : 'and';
      sync();
    };
    term.hold.onchange = () => { sync(); if (term.hold.value === 'during') term.during.focus(); };
  }
  /** Back to one condition and one action, once the rule is written. */
  function reset() {
    for (const term of [...conditions.slice(1), ...steps.slice(1)]) term.root.remove();
    conditions.length = 1;
    steps.length = 1;
    join = 'and';
    atLeast = undefined;
    held = false;
    steps[0]!.hold.value = 'while';
    // The stack is written: the sentence starts again from an ordinary action.
    if (stacked(steps[0]!)) steps[0]!.to.value = '';
  }

  wireCondition(conditions[0]!);
  wireStep(steps[0]!);
  addSelect.onchange = () => {
    const what = addSelect.value;
    addSelect.value = '';
    if (what === 'and' || what === 'or') addCondition(what);
    else if (what === 'do' || what === 'else') addStep(what);
    else if (what === 'during' || what === 'keep' || what === 'toggle') {
      const term = lastStep();
      held = true;
      term.hold.value = what;
      sync();
      (what === 'during' ? term.during : term.hold).focus();
    }
  };
  linkButton.addEventListener('click', () => {
    const read = <T,>(items: readonly (T | string)[]) => items.find((item): item is string => typeof item === 'string');
    const when = conditions.map(readCondition);
    const then = steps.map(readStep);
    const missing = read(when) ?? read(then);
    if (missing !== undefined) return host.report(missing);
    const all = then as RuleStep[];
    const otherwise = all.filter((_, index) => steps[index]!.kind === 'else');
    const rule: Rule = {
      conditions: when as RuleCondition[], ...(conditions.length > 1 ? (atLeast !== undefined ? { atLeast } : { join }) : {}),
      steps: all.filter((_, index) => steps[index]!.kind === 'do'), ...(otherwise.length ? { otherwise } : {}),
    };
    if (host.write(rule)) { reset(); sync(); }
  }, { signal });

  return {
    /** Everything that emits a signal in the room shown, for a wire pulled in the graph. */
    get sources(): readonly RuleSource[] { return sources; },
    /** The panel of the stack was closed without writing it: the sentence has no action again. */
    unstack() {
      if (!stacked(steps[0]!)) return;
      steps[0]!.to.value = '';
      sync();
    },
    /** The room changed: the lists follow, the choices that still stand are kept. */
    fill(room: Room) {
      sources = ruleSources(room);
      subjects = subjectsOf(sources);
      conditions.forEach((term, index) => fillSubjects(term, index === 0));
      fillTargets(true);
      sync();
    },
    sync,
  };
}
