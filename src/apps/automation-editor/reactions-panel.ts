import { animationCues } from '../../content/animation/schema';
import { cueLabels } from '../../content/animation/words';
import { roomSchema, type Room } from '../../content/room';
import {
  comparisons, comparisonWords, reactionMemories, REACTION_LIMITS, rerunModes, walkSteps,
  type Comparison, type Condition, type Memory, type Reaction, type Rerun, type Step, type Term, type Trigger,
} from '../../content/reactions';
import {
  actionKey, freshId, linkedInputs, memoryKindNames, memoryText, objectActions, objectTerms, objectTriggers,
  reactionObjects, reactionSentence, reactionSummary, reactionWarnings, roomIds, stepText, toId,
} from '../../content/reaction-words';
import { applyModel, reactionModels } from '../../content/reaction-models';
import { describeError } from '../../content/validation-messages';
import type { World } from '../../runtime/world';
import { icon } from '../icons';

/**
 * The reactions of the room in the atelier « Automatiser » (docs/45 § 9, § 11): on the left what
 * the author wrote — reactions grouped by puzzle, memories — and on the right the card of the one
 * chosen: « Quand », « Seulement si », « Faire », as stored. Every change is one ordinary change
 * of the room (one undo step), validated by the schema before it is committed; a card that is not
 * complete yet says what is missing and waits. While the level is tested the same panel shows
 * which reaction runs, its current action, the memories and a journal.
 */
export interface ReactionsPanelHost {
  room(): Room | undefined;
  editing(): boolean;
  report(text: string): void;
  /** Commits a room through the editor: one undo step; false when refused. */
  commit(candidate: Room): boolean;
  /** The object selected in the 3D view or the tree. */
  selected(): string | undefined;
  /** Selects an object in the 3D view (to show what a field names). */
  select(id: string | undefined): void;
  world(): World;
}

type ListKey = 'steps' | 'then' | 'else';
/** Where a list of actions is in a reaction: the top list, or inside « Répéter » / « Si ». */
type ListPath = readonly (number | ListKey)[];
type Chosen = { readonly kind: 'reaction' | 'memory'; readonly id: string } | undefined;

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<Record<string, string>> = {}, ...children: (Node | string | undefined)[]) => {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (value === undefined) continue;
    if (name === 'text') node.textContent = value;
    else if (name === 'class') node.className = value;
    else node.setAttribute(name, value);
  }
  for (const child of children) if (child !== undefined) node.append(child);
  return node;
};
const button = (text: string, props: Partial<Record<string, string>> = {}, onclick?: () => void) => {
  const node = el('button', { type: 'button', ...props, text });
  if (onclick) node.onclick = onclick;
  return node;
};
function select(key: string, options: readonly (readonly [string, string] | { readonly group: string; readonly options: readonly (readonly [string, string])[] })[], value: string, onchange: (value: string) => void, label?: string) {
  const node = el('select', { 'data-key': key, ...(label ? { 'aria-label': label } : {}) });
  for (const option of options) {
    if ('group' in option) {
      if (!option.options.length) continue;
      const group = el('optgroup', { label: option.group });
      for (const [optionValue, text] of option.options) group.append(new Option(text, optionValue));
      node.append(group);
    } else node.append(new Option(option[1], option[0]));
  }
  node.value = value;
  // A value no longer offered (an object deleted…) stays visible as it is, so nothing changes by itself.
  if (node.value !== value) { node.prepend(new Option(`(${value || 'à choisir'})`, value)); node.value = value; }
  node.onchange = () => onchange(node.value);
  return node;
}
function numberField(key: string, value: number, onchange: (value: number) => void, props: { min?: number; max?: number; step?: number; label?: string } = {}) {
  const node = el('input', { type: 'number', 'data-key': key, class: 'rx-number', ...(props.label ? { 'aria-label': props.label } : {}) });
  if (props.min !== undefined) node.min = String(props.min);
  if (props.max !== undefined) node.max = String(props.max);
  node.step = String(props.step ?? 'any');
  node.value = String(value);
  node.onchange = () => { const next = Number(node.value.replace(',', '.')); if (Number.isFinite(next)) onchange(next); };
  return node;
}
function textField(key: string, value: string, onchange: (value: string) => void, props: { label?: string; list?: string; max?: number; placeholder?: string } = {}) {
  const node = el('input', { type: 'text', 'data-key': key, ...(props.label ? { 'aria-label': props.label } : {}), ...(props.list ? { list: props.list } : {}), ...(props.placeholder ? { placeholder: props.placeholder } : {}) });
  node.maxLength = props.max ?? 80;
  node.value = value;
  node.onchange = () => onchange(node.value.trim());
  return node;
}

/** The list at `path` in `steps`, replaced by what `change` makes of it (immutably). */
function editList(steps: readonly Step[], path: ListPath, change: (list: Step[]) => Step[]): Step[] {
  if (!path.length) return change([...steps]);
  const [index, key, ...rest] = path as [number, ListKey, ...ListPath];
  return steps.map((step, at) => {
    if (at !== index) return step;
    if (step.do === 'repeat' && key === 'steps') return { ...step, steps: editList(step.steps, rest, change) };
    if (step.do === 'if' && (key === 'then' || key === 'else')) return { ...step, [key]: editList(step[key] ?? [], rest, change) };
    return step;
  });
}
const depthOf = (path: ListPath) => path.length / 2 + 1;
/** The name of a list in the `data-key` of its fields: `do`, `do.2.steps`, `do.3.else`. */
const listKey = (path: ListPath) => ['do', ...path].join('.');
/** The key of `target` among `steps` (by identity, as the runner holds the stored steps): `do.1.steps.0`. */
function keyOf(steps: readonly Step[], target: Step, prefix = 'do'): string | undefined {
  for (const [index, step] of steps.entries()) {
    const key = `${prefix}.${index}`;
    if (step === target) return key;
    const inner = step.do === 'repeat' ? keyOf(step.steps, target, `${key}.steps`)
      : step.do === 'if' ? keyOf(step.then, target, `${key}.then`) ?? (step.else && keyOf(step.else, target, `${key}.else`)) : undefined;
    if (inner) return inner;
  }
  return undefined;
}
/** A copy of `item` without `key` (an optional field set back to absent). */
function without<T extends object, K extends keyof T>(item: T, key: K): Omit<T, K> {
  const copy = { ...item };
  delete copy[key];
  return copy;
}

export function mountReactionsPanel(root: HTMLElement, host: ReactionsPanelHost, signal: AbortSignal) {
  root.innerHTML = `
    <aside class="rx-side" aria-label="Réactions et mémoires de la salle">
      <div class="rx-side-head">
        <button type="button" class="rx-primary" data-rx-new title="Nouvelle réaction : « Quand… faire… »">+ Réaction</button>
        <button type="button" data-rx-models-toggle aria-haspopup="true" aria-expanded="false" title="Écrire une énigme courante, prête à être réglée">Modèles…</button>
        <input type="search" data-rx-find placeholder="Chercher…" aria-label="Chercher une réaction ou une mémoire">
      </div>
      <div class="rx-models" data-rx-models hidden></div>
      <div class="rx-list" data-rx-list role="list" aria-label="Réactions"></div>
      <div class="rx-side-title"><span>Mémoires</span><button type="button" class="auto-drop" data-rx-new-memory aria-label="Nouvelle mémoire" title="Nouvelle mémoire : un drapeau, un compteur ou des étapes nommées">+</button></div>
      <div class="rx-memories" data-rx-memories role="list" aria-label="Mémoires"></div>
      <div class="rx-warnings" data-rx-warnings></div>
    </aside>
    <section class="rx-card" data-rx-card aria-label="Fiche"></section>
    <aside class="rx-journal" data-rx-journal aria-label="Journal du test" hidden>
      <div class="rx-side-title"><span>Journal</span><button type="button" class="auto-drop" data-rx-clear aria-label="Vider le journal" title="Vider le journal">⌫</button></div>
      <ol data-rx-log></ol>
    </aside>`;
  const q = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const list = q('[data-rx-list]');
  const memoriesBox = q('[data-rx-memories]');
  const card = q('[data-rx-card]');
  const models = q('[data-rx-models]');
  const find = q<HTMLInputElement>('[data-rx-find]');
  const journal = q('[data-rx-journal]');
  const log = q('[data-rx-log]');
  const warningsBox = q('[data-rx-warnings]');

  let room: Room | undefined;
  let chosen: Chosen;
  /** The card being written: the stored reaction, or a change not valid yet. */
  let draft: Reaction | undefined;
  let draftMemory: Memory | undefined;
  /** What was stored when the draft was taken: another value means an undo or a change from elsewhere. */
  let stored = '';
  let issue = '';
  /** The field waiting for an object picked in the view (« ⌖ »). */
  let pipette: { readonly key: string; readonly apply: (id: string) => boolean } | undefined;
  let lastSelected: string | undefined;
  let testing = false;
  let liveKey = '';
  let logShown = 0;
  /** The world whose journal is shown: a test started again makes a new one. */
  let traced: World | undefined;
  function follow() {
    const world = host.world();
    if (world === traced) return;
    traced = world;
    world.reactions?.trace(true);
    log.replaceChildren();
    logShown = 0;
  }

  const editing = () => host.editing() && !testing;
  const reactions = () => room?.reactions ?? [];
  const memories = () => room?.memories ?? [];
  const objects = () => (room ? reactionObjects(room) : []);
  const label = (id: string) => room?.entities.find(item => item.id === id)?.label ?? id;

  // ---- Committing --------------------------------------------------------------------------------

  /** The room with the draft in place; validated by the schema, then committed by the editor. */
  function save(candidate: Room, what: string): boolean {
    const parsed = roomSchema.safeParse(candidate);
    if (!parsed.success) {
      // Only what concerns the card is said; an older problem of the room is the editor's to tell.
      const mine = parsed.error.issues.filter(item => item.path[0] === 'reactions' || item.path[0] === 'memories');
      issue = `À compléter — ${describeError({ issues: mine.length ? mine : parsed.error.issues })}`;
      renderCard();
      return false;
    }
    issue = '';
    if (!host.commit(parsed.data)) { issue = 'Refusé par l’éditeur.'; renderCard(); return false; }
    // The editor tells its listeners later: the card reads the room as committed right away.
    room = host.room() ?? parsed.data;
    if (take()) renderCard();
    renderList();
    host.report(what);
    return true;
  }
  function changeReaction(change: (reaction: Reaction) => Reaction, what = 'Réaction modifiée (Ctrl+Z pour revenir).') {
    if (!draft || !room || !editing()) return;
    draft = change(draft);
    const id = draft.id;
    const candidate: Room = { ...room, reactions: reactions().map(item => (item.id === id ? draft! : item)) };
    renderCard();
    save(candidate, what);
  }
  function changeMemory(change: (memory: Memory) => Memory) {
    if (!draftMemory || !room || !editing()) return;
    draftMemory = change(draftMemory);
    const id = draftMemory.id;
    renderCard();
    save({ ...room, memories: memories().map(item => (item.id === id ? draftMemory! : item)) }, 'Mémoire modifiée (Ctrl+Z pour revenir).');
  }
  const changeSteps = (path: ListPath, change: (steps: Step[]) => Step[]) => changeReaction(reaction => ({ ...reaction, do: editList(reaction.do, path, change) }));

  function choose(next: Chosen) {
    chosen = next;
    draft = undefined;
    draftMemory = undefined;
    issue = '';
    pipette = undefined;
    take();
    renderList();
    renderCard();
  }
  /** Takes the stored reaction or memory into the card, when it changed outside the card (undo, deletion…). */
  function take() {
    if (chosen?.kind === 'reaction') {
      const found = reactions().find(item => item.id === chosen!.id);
      const json = JSON.stringify(found ?? null);
      if (!found) { chosen = undefined; draft = undefined; return true; }
      if (json === stored && draft) return false;
      stored = json;
      draft = structuredClone(found);
      issue = '';
      return true;
    }
    if (chosen?.kind === 'memory') {
      const found = memories().find(item => item.id === chosen!.id);
      const json = JSON.stringify(found ?? null);
      if (!found) { chosen = undefined; draftMemory = undefined; return true; }
      if (json === stored && draftMemory) return false;
      stored = json;
      draftMemory = structuredClone(found);
      issue = '';
      return true;
    }
    return false;
  }

  // ---- Creating ----------------------------------------------------------------------------------

  /** A first trigger and a first action from what is selected in the view, when it suits. */
  function newReaction() {
    if (!room || !editing()) return;
    if (reactions().length >= REACTION_LIMITS.reactions) return host.report(`Une salle compte au plus ${REACTION_LIMITS.reactions} réactions.`);
    const picked = room.entities.find(item => item.id === host.selected());
    const when: Trigger = (picked && objectTriggers(picked)[0]?.make()) ?? defaultTrigger();
    const target = objects().find(item => item.id !== picked?.id && objectActions(room!, item).length);
    const first: Step = (target && objectActions(room, target)[0]?.make()) ?? { do: 'wait', seconds: 1 };
    const name = picked ? `Quand ${picked.label}` : 'Nouvelle réaction';
    const id = freshId(name, roomIds(room));
    const reaction: Reaction = { id, label: name.slice(0, 80), when: [when], do: [first], rerun: 'ignore' };
    if (save({ ...room, reactions: [...reactions(), reaction] }, `Réaction « ${reaction.label} » créée : réglez « Quand » et « Faire » dans la fiche.`)) choose({ kind: 'reaction', id });
  }
  function newMemory() {
    if (!room || !editing()) return;
    if (memories().length >= REACTION_LIMITS.memories) return host.report(`Une salle compte au plus ${REACTION_LIMITS.memories} mémoires.`);
    const id = freshId('memoire', roomIds(room));
    const memory: Memory = { id, label: `Mémoire ${memories().length + 1}`, kind: 'counter', min: 0, max: 9, initial: 0 };
    if (save({ ...room, memories: [...memories(), memory] }, 'Mémoire créée : un compteur de 0 à 9. Changez sa sorte et son nom dans la fiche.')) choose({ kind: 'memory', id });
  }
  function useModel(index: number) {
    const model = reactionModels[index];
    if (!room || !model || !editing()) return;
    const result = applyModel(room, model, [host.selected() ?? '']);
    models.hidden = true;
    q('[data-rx-models-toggle]').setAttribute('aria-expanded', 'false');
    if ('refusal' in result) return host.report(result.refusal);
    if (save(result.room, result.text)) choose({ kind: 'reaction', id: result.reactions[0]!.id });
  }
  function removeReaction(id: string) {
    if (!room || !editing()) return;
    const reaction = reactions().find(item => item.id === id);
    const callers = reactions().filter(item => item.id !== id && [...walkSteps(item.do)].some(({ step }) => step.do === 'stop-reaction' && step.reaction === id));
    if (callers.length) return host.report(`« ${reaction?.label} » est arrêtée par ${callers.map(item => `« ${item.label} »`).join(', ')} : retirez d’abord cette action.`);
    const rest = reactions().filter(item => item.id !== id);
    if (save({ ...room, reactions: rest }, `Réaction « ${reaction?.label} » supprimée (Ctrl+Z pour revenir).`)) choose(undefined);
  }
  function duplicateReaction(id: string) {
    const reaction = reactions().find(item => item.id === id);
    if (!room || !reaction || !editing()) return;
    const copy: Reaction = { ...structuredClone(reaction), id: freshId(reaction.id, roomIds(room)), label: `${reaction.label} (copie)`.slice(0, 80) };
    if (save({ ...room, reactions: [...reactions(), copy] }, `Réaction copiée : « ${copy.label} ».`)) choose({ kind: 'reaction', id: copy.id });
  }
  function removeMemory(id: string) {
    if (!room || !editing()) return;
    const memory = memories().find(item => item.id === id);
    const users = reactions().filter(item => reactionMemories(item).has(id));
    if (users.length) return host.report(`« ${memory?.label} » est utilisée par ${users.map(item => `« ${item.label} »`).join(', ')} : retirez-la d’abord de ces réactions.`);
    if (room.objectives?.steps.some(step => step.signal === id)) return host.report(`« ${memory?.label} » est observée par un objectif du niveau : retirez d’abord cette étape.`);
    if (save({ ...room, memories: memories().filter(item => item.id !== id) }, `Mémoire « ${memory?.label} » supprimée (Ctrl+Z pour revenir).`)) choose(undefined);
  }

  // ---- Defaults ----------------------------------------------------------------------------------

  function defaultTrigger(): Trigger {
    const object = objects().find(item => objectTriggers(item).length);
    return object ? objectTriggers(object)[0]!.make() : { on: 'level-starts' };
  }
  function defaultTerm(): Term | undefined {
    const picked = objects().find(item => item.id === host.selected() && objectTerms(item).length) ?? objects().find(item => objectTerms(item).length);
    if (picked) return objectTerms(picked)[0]!.make();
    const memory = memories()[0];
    return memory ? memoryTerm(memory) : undefined;
  }
  const memoryTerm = (memory: Memory): Term =>
    memory.kind === 'flag' ? { memory: memory.id, is: true } : memory.kind === 'steps' ? { memory: memory.id, step: memory.values[0]! } : { memory: memory.id, compare: 'equal', value: memory.max };
  function newStep(): Step {
    const picked = objects().find(item => item.id === host.selected());
    return (room && picked && objectActions(room, picked)[0]?.make()) ?? { do: 'wait', seconds: 1 };
  }
  const knownMessages = () => [...new Set(reactions().flatMap(reaction => [
    ...reaction.when.flatMap(trigger => (trigger.on === 'message' ? [trigger.message] : [])),
    ...[...walkSteps(reaction.do)].flatMap(({ step }) => (step.do === 'send' ? [step.message] : [])),
  ]))];

  // ---- The pipette ------------------------------------------------------------------------------

  /** The pointer next to a list of objects (« ⌖ » in docs/45): the next object picked in the view fills it, if it suits. */
  function pipetteButton(key: string, apply: (id: string) => boolean) {
    const node = button('', { class: 'rx-pipette has-icon', 'data-key': `${key}:pipette`, 'aria-pressed': String(pipette?.key === key), 'aria-label': 'Désigner l’objet dans la vue 3D', title: 'Désigner l’objet : cliquez ici, puis sur l’objet dans la vue 3D ou l’arborescence (Échap annule)' });
    node.innerHTML = icon('pointer');
    node.onclick = () => {
      if (pipette?.key === key) { pipette = undefined; renderCard(); return host.report('Désignation annulée.'); }
      pipette = { key, apply };
      lastSelected = host.selected();
      renderCard();
      host.report('Cliquez l’objet voulu dans la vue 3D ou dans l’arborescence (Échap annule).');
    };
    return node;
  }

  // ---- Fields of the card -----------------------------------------------------------------------

  const objectOptions = (filter: (entity: Room['entities'][number]) => boolean) => objects().filter(filter).map(item => [`e:${item.id}`, item.label] as const);
  const memoryOptions = () => memories().map(item => [`m:${item.id}`, item.label] as const);
  const clipOptions = () => (room?.animations?.clips ?? []).map(clip => [`c:${clip.id}`, clip.label] as const);

  function triggerSubject(trigger: Trigger) {
    if ('entity' in trigger) return `e:${trigger.entity}`;
    if ('memory' in trigger) return `m:${trigger.memory}`;
    if ('clip' in trigger) return `c:${trigger.clip}`;
    return trigger.on === 'message' ? 'msg' : trigger.on === 'every' ? 'time' : 'level';
  }
  function memoryTriggers(memory: Memory): [string, string, () => Trigger][] {
    const id = memory.id;
    const out: [string, string, () => Trigger][] = [['memory-changes', 'change', () => ({ on: 'memory-changes', memory: id })]];
    if (memory.kind !== 'flag') out.push(['memory-reaches', 'atteint…', () => ({ on: 'memory-reaches', memory: id, compare: 'equal', value: memory.kind === 'counter' ? memory.max : 2 })]);
    if (memory.kind === 'steps') out.push(['memory-step', 'passe à l’étape…', () => ({ on: 'memory-step', memory: id, step: memory.values[0]! })]);
    return out;
  }
  function triggerEvents(subject: string): [string, string, () => Trigger][] {
    const [kind, id = ''] = subject.split(/:(.*)/s) as [string, string?];
    if (kind === 'e') { const entity = room?.entities.find(item => item.id === id); return entity ? objectTriggers(entity).map(choice => [choice.value, choice.label, choice.make]) : []; }
    if (kind === 'm') { const memory = memories().find(item => item.id === id); return memory ? memoryTriggers(memory) : []; }
    if (kind === 'c') return [['clip-starts', 'commence', () => ({ on: 'clip-starts', clip: id })], ['clip-ends', 'se termine', () => ({ on: 'clip-ends', clip: id })]];
    if (kind === 'msg') return [['message', 'est envoyé', () => ({ on: 'message', message: knownMessages()[0] ?? 'signal' })]];
    if (kind === 'time') return [['every', 'toutes les…', () => ({ on: 'every', seconds: 2 })]];
    return [['level-starts', 'commence', () => ({ on: 'level-starts' })], ['objectives-done', 'est résolu (tous les objectifs)', () => ({ on: 'objectives-done' })]];
  }
  function triggerRow(trigger: Trigger, index: number, count: number) {
    const key = `when.${index}`;
    const set = (next: Trigger) => changeReaction(reaction => ({ ...reaction, when: reaction.when.map((item, at) => (at === index ? next : item)) }));
    const subject = triggerSubject(trigger);
    const row = el('li', { class: 'rx-row', 'data-rx-trigger': String(index) });
    row.append(el('span', { class: 'rx-lead', text: index ? 'ou quand' : 'Quand' }));
    row.append(select(`${key}.subject`, [
      { group: 'Objets', options: objectOptions(item => objectTriggers(item).length > 0) },
      { group: 'Mémoires', options: memoryOptions() },
      { group: 'Animations', options: clipOptions() },
      { group: 'Autres', options: [['level', 'le niveau'], ['msg', 'un message'], ['time', 'le temps qui passe']] },
    ], subject, value => { const first = triggerEvents(value)[0]; if (first) set(first[2]()); }, 'Ce qui déclenche'));
    if ('entity' in trigger) row.append(pipetteButton(`${key}.subject`, id => { const entity = room?.entities.find(item => item.id === id); const made = entity ? objectTriggers(entity).find(choice => choice.value === trigger.on) ?? objectTriggers(entity)[0] : undefined; if (!made) return false; set(made.make()); return true; }));
    const events = triggerEvents(subject);
    row.append(select(`${key}.event`, events.map(([value, text]) => [value, text] as const), trigger.on, value => { const made = events.find(([item]) => item === value); if (made) set(made[2]()); }, 'Ce qui arrive'));
    if (trigger.on === 'held' || trigger.on === 'every') row.append(numberField(`${key}.seconds`, trigger.seconds, seconds => set({ ...trigger, seconds }), { min: 0.1, max: REACTION_LIMITS.wait, step: 0.1, label: 'Secondes' }), ' s');
    if (trigger.on === 'reaches' || trigger.on === 'memory-reaches') {
      row.append(select(`${key}.compare`, comparisons.map(mode => [mode, mode === 'equal' ? 'exactement' : comparisonWords[mode].replace('vaut ', '')] as const), trigger.compare, compare => set({ ...trigger, compare: compare as Comparison }), 'Comparaison'));
      row.append(numberField(`${key}.value`, trigger.value, value => set({ ...trigger, value }), { label: 'Valeur' }));
    }
    if (trigger.on === 'memory-step') {
      const memory = memories().find(item => item.id === trigger.memory);
      row.append(select(`${key}.step`, (memory?.kind === 'steps' ? memory.values : []).map(name => [name, name] as const), trigger.step, step => set({ ...trigger, step }), 'Étape'));
    }
    if (trigger.on === 'message') row.append(textField(`${key}.message`, trigger.message, text => set({ ...trigger, message: toId(text) }), { label: 'Nom du message', list: 'rx-messages', max: 60 }));
    if (count > 1) row.append(button('×', { class: 'auto-drop', 'data-key': `${key}.remove`, 'aria-label': 'Retirer ce déclencheur' }, () => changeReaction(reaction => ({ ...reaction, when: reaction.when.filter((_, at) => at !== index) }))));
    return row;
  }

  function termSubject(term: Term) { return 'entity' in term ? `e:${term.entity}` : 'memory' in term ? `m:${term.memory}` : `c:${term.clip}`; }
  function termChoices(subject: string): [string, string, () => Term][] {
    const [kind, id = ''] = subject.split(/:(.*)/s) as [string, string?];
    if (kind === 'e') { const entity = room?.entities.find(item => item.id === id); return entity ? objectTerms(entity).map(choice => [choice.value, choice.label, choice.make]) : []; }
    if (kind === 'c') return (['running', 'done', 'idle'] as const).map(is => [is, is === 'running' ? 'est en cours' : is === 'done' ? 'est terminée' : 'est au repos', () => ({ clip: id, is })]);
    const memory = memories().find(item => item.id === id);
    if (!memory) return [];
    if (memory.kind === 'flag') return [['yes', 'est à oui', () => ({ memory: id, is: true })], ['no', 'est à non', () => ({ memory: id, is: false })]];
    const compare = comparisons.map(mode => [mode, `${comparisonWords[mode]}…`, () => ({ memory: id, compare: mode, value: memory.kind === 'counter' ? memory.max : 1 })] as [string, string, () => Term]);
    return memory.kind === 'steps' ? [['step', 'est à l’étape…', () => ({ memory: id, step: memory.values[0]! })], ...compare] : compare;
  }
  const termKey = (term: Term) => ('is' in term ? (typeof term.is === 'boolean' ? (term.is ? 'yes' : 'no') : term.is) : 'step' in term ? 'step' : term.compare);
  /** A condition: its terms, how they combine, and « + condition ». */
  function conditionBox(key: string, condition: Condition, set: (next: Condition | undefined) => void, optional: boolean) {
    const box = el('div', { class: 'rx-condition' });
    if (condition.terms.length > 1) {
      box.append(el('span', { class: 'rx-lead', text: 'il faut' }), select(`${key}.mode`, [['all', 'toutes'], ['any', 'au moins une'], ['at-least', 'au moins N']], condition.mode,
        mode => set({ ...condition, mode: mode as Condition['mode'], ...(mode === 'at-least' ? { count: Math.min(2, condition.terms.length) } : { count: undefined }) }), 'Combien'));
      if (condition.mode === 'at-least') box.append(numberField(`${key}.count`, condition.count ?? 1, count => set({ ...condition, count: Math.max(1, Math.min(condition.terms.length, Math.round(count))) }), { min: 1, max: condition.terms.length, step: 1, label: 'Nombre' }));
    }
    const terms = el('ul', { class: 'rx-terms' });
    condition.terms.forEach((term, index) => {
      const termKeyPath = `${key}.${index}`;
      const put = (next: Term) => set({ ...condition, terms: condition.terms.map((item, at) => (at === index ? next : item)) });
      const row = el('li', { class: 'rx-row' });
      const subject = termSubject(term);
      row.append(select(`${termKeyPath}.subject`, [
        { group: 'Objets', options: objectOptions(item => objectTerms(item).length > 0) },
        { group: 'Mémoires', options: memoryOptions() },
        { group: 'Animations', options: clipOptions() },
      ], subject, value => { const first = termChoices(value)[0]; if (first) put(first[2]()); }, 'Ce qui est lu'));
      if ('entity' in term) row.append(pipetteButton(`${termKeyPath}.subject`, id => { const entity = room?.entities.find(item => item.id === id); const first = entity && objectTerms(entity)[0]; if (!first) return false; put(first.make()); return true; }));
      const choices = termChoices(subject);
      row.append(select(`${termKeyPath}.is`, choices.map(([value, text]) => [value, text] as const), termKey(term), value => { const made = choices.find(([item]) => item === value); if (made) put(made[2]()); }, 'État'));
      if ('compare' in term) row.append(numberField(`${termKeyPath}.value`, term.value, value => put({ ...term, value }), { label: 'Valeur' }));
      if ('step' in term) {
        const memory = memories().find(item => item.id === term.memory);
        row.append(select(`${termKeyPath}.step`, (memory?.kind === 'steps' ? memory.values : []).map(name => [name, name] as const), term.step, step => put({ ...term, step }), 'Étape'));
      }
      if (optional || condition.terms.length > 1) {
        row.append(button('×', { class: 'auto-drop', 'data-key': `${termKeyPath}.remove`, 'aria-label': 'Retirer cette condition' }, () => {
          const rest = condition.terms.filter((_, at) => at !== index);
          set(rest.length ? { ...condition, terms: rest, ...(condition.count ? { count: Math.min(condition.count, rest.length) } : {}) } : undefined);
        }));
      }
      terms.append(row);
    });
    box.append(terms);
    if (condition.terms.length < REACTION_LIMITS.terms) {
      box.append(button('+ condition', { class: 'rx-add', 'data-key': `${key}.add` }, () => {
        const term = defaultTerm();
        if (term) set({ ...condition, terms: [...condition.terms, term] });
      }));
    }
    return box;
  }

  function stepSubject(step: Step): string {
    if ('entity' in step) return `e:${step.entity}`;
    if ('memory' in step) return `m:${step.memory}`;
    if ('clip' in step) return `c:${step.clip}`;
    return step.do;
  }
  function stepVerbs(subject: string): [string, string, () => Step][] {
    const [kind, id = ''] = subject.split(/:(.*)/s) as [string, string?];
    if (kind === 'e') {
      const entity = room?.entities.find(item => item.id === id);
      return entity && room ? objectActions(room, entity).map(choice => [choice.value, choice.label, choice.make]) : [];
    }
    if (kind === 'c') {
      const verbs = [['play', 'Jouer'], ['wait-clip', 'Attendre la fin de'], ['stop', 'Arrêter'], ['pause', 'Mettre en pause'], ['resume', 'Reprendre'], ['rewind', 'Remettre au début']] as const;
      return verbs.map(([verb, text]) => [verb, text, () => ({ do: verb, clip: id }) as Step]);
    }
    if (kind === 'm') {
      const memory = memories().find(item => item.id === id);
      if (!memory) return [];
      if (memory.kind === 'flag') return [['on', 'Mettre à oui', () => ({ do: 'set-memory', memory: id, value: true })], ['off', 'Mettre à non', () => ({ do: 'set-memory', memory: id, value: false })], ['toggle-memory', 'Basculer', () => ({ do: 'toggle-memory', memory: id })]];
      if (memory.kind === 'steps') return [['set-memory', 'Passer à l’étape…', () => ({ do: 'set-memory', memory: id, value: memory.values[0]! })]];
      return [['add', 'Ajouter…', () => ({ do: 'add-memory', memory: id, value: 1 })], ['remove', 'Retirer…', () => ({ do: 'add-memory', memory: id, value: -1 })], ['set-memory', 'Mettre à…', () => ({ do: 'set-memory', memory: id, value: memory.min })]];
    }
    return [];
  }
  function verbKey(step: Step): string {
    if ('entity' in step) return actionKey(step);
    if (step.do === 'set-memory') return typeof step.value === 'boolean' ? (step.value ? 'on' : 'off') : 'set-memory';
    if (step.do === 'add-memory') return step.value < 0 ? 'remove' : 'add';
    return step.do;
  }
  /** What a new subject of an action starts as. */
  function subjectStep(subject: string): Step | undefined {
    const verbs = stepVerbs(subject);
    if (verbs.length) return verbs[0]![2]();
    switch (subject) {
      case 'wait': return { do: 'wait', seconds: 1 };
      case 'wait-until': { const term = defaultTerm(); return term ? { do: 'wait-until', until: { mode: 'all', terms: [term] } } : undefined; }
      case 'sound': return { do: 'sound', cue: 'click' };
      case 'say': return { do: 'say', text: 'Message au joueur', seconds: 4 };
      case 'send': return { do: 'send', message: knownMessages()[0] ?? 'signal' };
      case 'repeat': return { do: 'repeat', times: 2, steps: [{ do: 'wait', seconds: 1 }] };
      case 'if': { const term = defaultTerm(); return term ? { do: 'if', if: { mode: 'all', terms: [term] }, then: [{ do: 'wait', seconds: 1 }] } : undefined; }
      case 'stop-reaction': return { do: 'stop-reaction' };
      default: return undefined;
    }
  }

  /** The list of actions at `path`, numbered, with « + action ». */
  function stepsBox(path: ListPath, steps: readonly Step[], now: string | undefined) {
    const box = el('ol', { class: 'rx-steps', 'data-depth': String(depthOf(path)) });
    steps.forEach((step, index) => box.append(stepRow(path, step, index, steps.length, now)));
    const add = el('li', { class: 'rx-step-add' });
    add.append(button('+ action', { class: 'rx-add', 'data-key': `${listKey(path)}.add`, title: 'Ajouter une action (l’objet sélectionné dans la vue, sinon « Attendre »)' }, () => changeSteps(path, list => [...list, newStep()])));
    box.append(add);
    return box;
  }
  function stepRow(path: ListPath, step: Step, index: number, count: number, now: string | undefined) {
    const key = `${listKey(path)}.${index}`;
    const put = (next: Step) => changeSteps(path, list => list.map((item, at) => (at === index ? next : item)));
    const row = el('li', { class: 'rx-step', 'data-rx-step': key, ...(key === now ? { 'data-now': '' } : {}) });
    const line = el('div', { class: 'rx-row' });
    const subject = stepSubject(step);
    const depth = depthOf(path);
    const control = depth < REACTION_LIMITS.depth ? [['repeat', 'Répéter…'], ['if', 'Si… sinon…']] as const : [];
    line.append(select(`${key}.subject`, [
      { group: 'Objets', options: objectOptions(item => objectActions(room!, item).length > 0) },
      { group: 'Temps', options: [['wait', 'Attendre'], ['wait-until', 'Attendre que…']] },
      { group: 'Mémoires', options: memoryOptions() },
      { group: 'Animations', options: clipOptions() },
      { group: 'Sons et textes', options: [['sound', 'Jouer un son'], ['say', 'Afficher un message au joueur']] },
      { group: 'Messages', options: [['send', 'Envoyer un message']] },
      { group: 'Contrôle', options: [...control, ['stop-reaction', 'Arrêter une réaction']] },
    ], subject, value => {
      const next = subjectStep(value);
      if (next) put(next); else host.report('Rien à lire dans la salle pour une condition : posez un capteur ou créez une mémoire.');
    }, 'Action'));
    if ('entity' in step) line.append(pipetteButton(`${key}.subject`, id => {
      const entity = room?.entities.find(item => item.id === id);
      if (!entity || !room) return false;
      const verbs = objectActions(room, entity);
      const same = verbs.find(choice => choice.value === actionKey(step)) ?? verbs[0];
      if (!same) {
        const held = linkedInputs(room, entity);
        host.report(held.length ? `« ${entity.label} » suit déjà un fil du câblage avancé : une entrée a un seul maître.` : `« ${entity.label} » ne se commande pas.`);
        return false;
      }
      put(same.make());
      return true;
    }));
    const verbs = stepVerbs(subject);
    if (verbs.length) line.append(select(`${key}.verb`, verbs.map(([value, text]) => [value, text] as const), verbKey(step), value => { const made = verbs.find(([item]) => item === value); if (made) put(made[2]()); }, 'Verbe'));
    switch (step.do) {
      case 'set-number': line.append(numberField(`${key}.value`, step.value, value => put({ ...step, value }), { label: 'Valeur' })); break;
      case 'wait': line.append(numberField(`${key}.seconds`, step.seconds, seconds => put({ ...step, seconds }), { min: 0.05, max: REACTION_LIMITS.wait, step: 0.1, label: 'Secondes' }), ' s'); break;
      case 'sound': line.append(select(`${key}.cue`, animationCues.map(cue => [cue, cueLabels[cue]] as const), step.cue, cue => put({ ...step, cue: cue as (typeof animationCues)[number] }), 'Son')); break;
      case 'say':
        line.append(textField(`${key}.text`, step.text, text => { if (text) put({ ...step, text }); }, { label: 'Texte affiché', max: 200 }));
        line.append(numberField(`${key}.seconds`, step.seconds, seconds => put({ ...step, seconds }), { min: 0.5, max: 30, step: 0.5, label: 'Durée' }), ' s');
        break;
      case 'send': line.append(textField(`${key}.message`, step.message, text => put({ ...step, message: toId(text) }), { label: 'Nom du message', list: 'rx-messages', max: 60 })); break;
      case 'add-memory': line.append(numberField(`${key}.value`, Math.abs(step.value), value => put({ ...step, value: (step.value < 0 ? -1 : 1) * Math.abs(value) }), { min: 0, step: 1, label: 'Combien' })); break;
      case 'set-memory': {
        const memory = memories().find(item => item.id === step.memory);
        if (memory?.kind === 'steps') line.append(select(`${key}.step`, memory.values.map(name => [name, name] as const), String(step.value), value => put({ ...step, value }), 'Étape'));
        else if (memory?.kind === 'counter') line.append(numberField(`${key}.value`, Number(step.value), value => put({ ...step, value: Math.round(value) }), { min: memory.min, max: memory.max, step: 1, label: 'Valeur' }));
        break;
      }
      case 'repeat': {
        const forever = step.times === 'forever';
        if (!forever) line.append(numberField(`${key}.times`, step.times as number, times => put({ ...step, times: Math.max(1, Math.min(99, Math.round(times))) }), { min: 1, max: 99, step: 1, label: 'Nombre de fois' }), ' fois');
        const box = el('input', { type: 'checkbox', 'data-key': `${key}.forever` });
        box.checked = forever;
        box.onchange = () => put({ ...step, times: box.checked ? 'forever' : 2 });
        line.append(el('label', { class: 'rx-check' }, box, 'sans fin'));
        break;
      }
      case 'stop-reaction': {
        const self = draft?.id ?? '';
        line.append(select(`${key}.reaction`, [['', 'cette réaction'], ...reactions().filter(item => item.id !== self).map(item => [item.id, `« ${item.label} »`] as const)], step.reaction ?? '',
          value => put(value ? { do: 'stop-reaction', reaction: value } : { do: 'stop-reaction' }), 'Réaction'));
        break;
      }
      default: break;
    }
    const tools = el('span', { class: 'rx-tools' });
    const move = (by: number) => changeSteps(path, list => { const next = [...list]; const [item] = next.splice(index, 1); next.splice(index + by, 0, item!); return next; });
    tools.append(
      button('↑', { class: 'auto-drop', 'data-key': `${key}.up`, 'aria-label': 'Monter (Alt+↑)', ...(index === 0 ? { disabled: '' } : {}) }, () => move(-1)),
      button('↓', { class: 'auto-drop', 'data-key': `${key}.down`, 'aria-label': 'Descendre (Alt+↓)', ...(index === count - 1 ? { disabled: '' } : {}) }, () => move(1)),
      button('×', { class: 'auto-drop', 'data-key': `${key}.remove`, 'aria-label': 'Retirer cette action' }, () => {
        if (count === 1 && !path.length) return host.report('Une réaction fait au moins une action.');
        if (count === 1) return host.report('Ce bloc garde au moins une action : retirez plutôt le bloc lui-même.');
        changeSteps(path, list => list.filter((_, at) => at !== index));
      }),
    );
    line.append(tools);
    line.onkeydown = event => {
      if (!event.altKey || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return;
      const by = event.key === 'ArrowUp' ? -1 : 1;
      if (index + by < 0 || index + by >= count) return;
      event.preventDefault();
      focusAfter = `${listKey(path)}.${index + by}.subject`;
      move(by);
    };
    row.append(line);
    if (step.do === 'wait-until') row.append(conditionBox(`${key}.until`, step.until, until => { if (until) put({ ...step, until }); }, false));
    if (step.do === 'repeat') row.append(stepsBox([...path, index, 'steps'], step.steps, now));
    if (step.do === 'if') {
      row.append(conditionBox(`${key}.if`, step.if, condition => { if (condition) put({ ...step, if: condition }); }, false));
      row.append(el('div', { class: 'rx-branch', text: 'alors' }), stepsBox([...path, index, 'then'], step.then, now));
      if (step.else) {
        const head = el('div', { class: 'rx-branch' }, 'sinon ', button('×', { class: 'auto-drop', 'data-key': `${key}.else.remove`, 'aria-label': 'Retirer « sinon »' }, () => { const rest = without(step, 'else'); put(rest); }));
        row.append(head, stepsBox([...path, index, 'else'], step.else, now));
      } else row.append(button('+ sinon', { class: 'rx-add', 'data-key': `${key}.else.add` }, () => put({ ...step, else: [{ do: 'wait', seconds: 1 }] })));
    }
    return row;
  }

  // ---- Rendering --------------------------------------------------------------------------------

  let focusAfter: string | undefined;
  function renderCard() {
    const active = document.activeElement instanceof HTMLElement && card.contains(document.activeElement) ? document.activeElement.dataset.key : undefined;
    const wanted = focusAfter ?? active;
    focusAfter = undefined;
    card.replaceChildren();
    if (!room) return;
    if (chosen?.kind === 'memory' && draftMemory) card.append(memoryCard(draftMemory));
    else if (chosen?.kind === 'reaction' && draft) card.append(reactionCard(draft));
    else card.append(emptyCard());
    if (wanted) card.querySelector<HTMLElement>(`[data-key="${CSS.escape(wanted)}"]`)?.focus();
  }
  function emptyCard() {
    const box = el('div', { class: 'rx-empty' });
    if (!reactions().length) {
      box.append(el('p', { text: 'Une réaction dit ce qui se passe : « Quand on actionne le bouton, ouvrir la porte. » Commencez par un exemple :' }));
      const examples = el('div', { class: 'rx-examples' });
      reactionModels.slice(0, 3).forEach((model, index) => examples.append(button(model.label, { 'data-rx-example': model.id, title: model.hint }, () => useModel(index))));
      box.append(examples, el('p', { class: 'rx-hint', text: '« + Réaction » part de l’objet sélectionné dans la vue. Le câblage existant reste dans « Câblage avancé ».' }));
    } else box.append(el('p', { text: 'Choisissez une réaction ou une mémoire à gauche pour voir sa fiche.' }));
    return box;
  }
  function reactionCard(reaction: Reaction) {
    const box = el('div', { class: 'rx-reaction', 'data-rx-card-of': reaction.id });
    const fieldset = el('fieldset', { class: 'rx-fields' });
    if (!editing()) fieldset.disabled = true;
    const head = el('div', { class: 'rx-head' });
    head.append(textField('label', reaction.label, text => { if (text) changeReaction(item => ({ ...item, label: text.slice(0, 80) })); }, { label: 'Nom de la réaction', max: 80 }));
    head.append(el('label', { class: 'auto-field' }, 'Énigme ', textField('group', reaction.group ?? '', text => changeReaction(item => { const rest = without(item, 'group'); return text ? { ...rest, group: text.slice(0, 40) } : rest; }), { label: 'Énigme', list: 'rx-groups', max: 40, placeholder: '(aucune)' })));
    head.append(button('Dupliquer', { 'data-key': 'duplicate' }, () => duplicateReaction(reaction.id)), button('Supprimer', { 'data-key': 'delete', class: 'rx-danger' }, () => removeReaction(reaction.id)));
    fieldset.append(head);
    fieldset.append(el('p', { class: 'rx-sentence', 'data-rx-sentence': '', text: room ? reactionSentence(room, reaction) : '' }));
    if (issue) fieldset.append(el('p', { class: 'rx-issue', role: 'alert', text: issue }));
    // Quand
    const when = el('section', { class: 'rx-section' }, el('h5', { text: 'Quand' }));
    const triggers = el('ul', { class: 'rx-terms' });
    reaction.when.forEach((trigger, index) => triggers.append(triggerRow(trigger, index, reaction.when.length)));
    when.append(triggers);
    if (reaction.when.length < REACTION_LIMITS.triggers) when.append(button('+ ou quand…', { class: 'rx-add', 'data-key': 'when.add', title: 'Un autre déclencheur : l’un ou l’autre lance la réaction' }, () => changeReaction(item => ({ ...item, when: [...item.when, defaultTrigger()] }))));
    fieldset.append(when);
    // Seulement si
    const only = el('section', { class: 'rx-section' }, el('h5', { text: 'Seulement si' }));
    if (reaction.if) only.append(conditionBox('if', reaction.if, condition => changeReaction(item => { const rest = without(item, 'if'); return condition ? { ...rest, if: condition } : rest; }), true));
    else {
      only.append(button('+ condition (facultatif)', { class: 'rx-add', 'data-key': 'if.add', title: 'Un état lu au moment du déclenchement : la réaction ne fait rien s’il n’est pas vrai' }, () => {
        const term = defaultTerm();
        if (!term) return host.report('Rien à lire dans la salle pour une condition : posez un capteur ou créez une mémoire.');
        changeReaction(item => ({ ...item, if: { mode: 'all', terms: [term] } }));
      }));
    }
    fieldset.append(only);
    // Faire
    // The action in progress, found in the stored reaction the runner plays (the card shows a copy).
    const playing = testing ? host.world().reactions?.progress(reaction.id)?.step : undefined;
    const storedReaction = reactions().find(item => item.id === reaction.id);
    const now = playing && storedReaction ? keyOf(storedReaction.do, playing) : undefined;
    const doing = el('section', { class: 'rx-section' }, el('h5', { text: 'Faire' }), stepsBox([], reaction.do, now));
    fieldset.append(doing);
    // Options
    const options = el('section', { class: 'rx-section rx-options' }, el('h5', { text: 'Options' }));
    options.append(el('label', { class: 'auto-field' }, 'Relancée pendant qu’elle se déroule : ',
      select('rerun', rerunModes.map(mode => [mode, mode === 'ignore' ? 'l’ignorer' : mode === 'restart' ? 'la recommencer' : 'la rejouer ensuite'] as const), reaction.rerun, rerun => changeReaction(item => ({ ...item, rerun: rerun as Rerun })), 'Relance')));
    const once = el('input', { type: 'checkbox', 'data-key': 'once' });
    once.checked = reaction.once === true;
    once.onchange = () => changeReaction(item => { const rest = without(item, 'once'); return once.checked ? { ...rest, once: true } : rest; });
    const off = el('input', { type: 'checkbox', 'data-key': 'enabled' });
    off.checked = reaction.enabled === false;
    off.onchange = () => changeReaction(item => { const rest = without(item, 'enabled'); return off.checked ? { ...rest, enabled: false } : rest; });
    options.append(el('label', { class: 'rx-check' }, once, 'une seule fois par partie'), el('label', { class: 'rx-check' }, off, 'désactivée'));
    fieldset.append(options);
    box.append(fieldset);
    if (testing) {
      const world = host.world();
      const running = world.reactions?.running.includes(reaction.id) === true;
      const progress = world.reactions?.progress(reaction.id);
      const status = el('p', { class: 'rx-live', 'data-rx-live': '' },
        running ? `En cours${progress?.step ? ` : ${stepText(room!, progress.step)}` : ''}${progress && progress.wait > 0 ? ` (encore ${progress.wait.toFixed(1).replace('.', ',')} s)` : ''}` : 'En attente de son déclencheur.');
      const tools = el('div', { class: 'rx-test-tools' },
        button('▶ Lancer maintenant', { 'data-rx-launch': '', title: 'Lance la réaction au pas suivant, sans attendre son déclencheur ni lire sa condition' }, () => { world.reactions?.launch(reaction.id); host.report(`« ${reaction.label} » lancée à la main.`); }),
        button('■ Arrêter', { 'data-rx-halt': '', ...(running ? {} : { disabled: '' }) }, () => { world.reactions?.halt(reaction.id); refreshLive(true); }));
      box.prepend(status, tools);
    }
    return box;
  }
  function memoryCard(memory: Memory) {
    const box = el('div', { class: 'rx-reaction', 'data-rx-card-of': memory.id });
    const fieldset = el('fieldset', { class: 'rx-fields' });
    if (!editing()) fieldset.disabled = true;
    const head = el('div', { class: 'rx-head' });
    head.append(textField('label', memory.label, text => { if (text) changeMemory(item => ({ ...item, label: text.slice(0, 60) })); }, { label: 'Nom de la mémoire', max: 60 }));
    head.append(button('Supprimer', { 'data-key': 'delete', class: 'rx-danger' }, () => removeMemory(memory.id)));
    fieldset.append(head);
    if (issue) fieldset.append(el('p', { class: 'rx-issue', role: 'alert', text: issue }));
    const kind = el('section', { class: 'rx-section' }, el('h5', { text: 'Sorte' }));
    kind.append(select('kind', (['flag', 'counter', 'steps'] as const).map(item => [item, memoryKindNames[item]] as const), memory.kind, value => changeMemory(item => (
      value === 'flag' ? { id: item.id, label: item.label, kind: 'flag', initial: false }
        : value === 'counter' ? { id: item.id, label: item.label, kind: 'counter', min: 0, max: 9, initial: 0 }
          : { id: item.id, label: item.label, kind: 'steps', values: ['début', 'milieu', 'fin'] })), 'Sorte'));
    fieldset.append(kind);
    const start = el('section', { class: 'rx-section' }, el('h5', { text: 'Valeurs' }));
    if (memory.kind === 'flag') {
      const box2 = el('input', { type: 'checkbox', 'data-key': 'initial' });
      box2.checked = memory.initial;
      box2.onchange = () => changeMemory(item => ({ ...item, initial: box2.checked }) as Memory);
      start.append(el('label', { class: 'rx-check' }, box2, 'à oui au début du niveau'));
    } else if (memory.kind === 'counter') {
      start.append(
        el('label', { class: 'auto-field' }, 'de ', numberField('min', memory.min, min => changeMemory(item => ({ ...item, min: Math.round(min) }) as Memory), { step: 1, label: 'Minimum' })),
        el('label', { class: 'auto-field' }, ' à ', numberField('max', memory.max, max => changeMemory(item => ({ ...item, max: Math.round(max) }) as Memory), { step: 1, label: 'Maximum' })),
        el('label', { class: 'auto-field' }, ' ; au début : ', numberField('initial', memory.initial, initial => changeMemory(item => ({ ...item, initial: Math.round(initial) }) as Memory), { step: 1, label: 'Valeur de départ' })),
      );
    } else {
      start.append(el('label', { class: 'auto-field' }, 'Étapes, dans l’ordre (séparées par des virgules) : ',
        textField('values', memory.values.join(', '), text => {
          const values = [...new Set(text.split(',').map(item => item.trim()).filter(Boolean).map(item => item.slice(0, 30)))].slice(0, REACTION_LIMITS.stepNames);
          changeMemory(item => (item.kind === 'steps' ? { ...item, values, ...(item.initial && values.includes(item.initial) ? {} : { initial: undefined }) } : item));
        }, { label: 'Étapes', max: 400 })));
      start.append(el('label', { class: 'auto-field' }, ' au début : ', select('initial', memory.values.map(name => [name, name] as const), memory.initial ?? memory.values[0]!, value => changeMemory(item => ({ ...item, initial: value }) as Memory), 'Étape de départ')));
    }
    fieldset.append(start);
    const users = reactions().filter(item => reactionMemories(item).has(memory.id));
    const used = el('section', { class: 'rx-section' }, el('h5', { text: 'Utilisée par' }));
    if (users.length) users.forEach(item => used.append(button(item.label, { class: 'rx-link' }, () => choose({ kind: 'reaction', id: item.id }))));
    else used.append(el('p', { class: 'rx-hint', text: 'Aucune réaction pour l’instant. Un objectif du niveau peut aussi l’observer (Réglages niveau, Objectifs).' }));
    fieldset.append(used);
    box.append(fieldset);
    if (testing) box.prepend(el('p', { class: 'rx-live', 'data-rx-live': '', text: `Valeur maintenant : ${memoryText(memory, host.world().reactions?.memory(memory.id) as boolean | number | undefined)}` }));
    return box;
  }

  function renderList() {
    if (!room) return;
    const text = find.value.trim().toLowerCase();
    const matches = (value: string) => !text || value.toLowerCase().includes(text);
    const selectedObject = editing() ? host.selected() : undefined;
    const world = testing ? host.world() : undefined;
    const groups = new Map<string, Reaction[]>();
    for (const reaction of reactions()) {
      if (!matches(`${reaction.label} ${reaction.group ?? ''} ${reactionSentence(room, reaction)}`)) continue;
      const name = reaction.group ?? '';
      groups.set(name, [...groups.get(name) ?? [], reaction]);
    }
    list.replaceChildren();
    const datalist = el('datalist', { id: 'rx-groups' });
    for (const name of new Set(reactions().flatMap(item => (item.group ? [item.group] : [])))) datalist.append(new Option(name));
    const messages = el('datalist', { id: 'rx-messages' });
    for (const name of knownMessages()) messages.append(new Option(name));
    list.append(datalist, messages);
    if (!reactions().length) list.append(el('p', { class: 'rx-hint', text: 'Aucune réaction : « + Réaction » ou « Modèles… ».' }));
    else if (!groups.size) list.append(el('p', { class: 'rx-hint', text: 'Aucune réaction ne correspond.' }));
    for (const [name, items] of [...groups].sort(([a], [b]) => (a === '' ? 1 : b === '' ? -1 : a.localeCompare(b)))) {
      if (groups.size > 1 || name) list.append(el('div', { class: 'rx-group', text: `${name || 'Sans énigme'} (${items.length})` }));
      for (const reaction of items) {
        const running = world?.reactions?.running.includes(reaction.id) === true;
        const uses = selectedObject !== undefined && [...reaction.when.flatMap(trigger => ('entity' in trigger ? [trigger.entity] : [])), ...[...walkSteps(reaction.do)].flatMap(({ step }) => ('entity' in step ? [step.entity] : []))].includes(selectedObject);
        const row = button('', {
          class: 'rx-item', role: 'listitem', 'data-rx-reaction': reaction.id, 'aria-current': String(chosen?.kind === 'reaction' && chosen.id === reaction.id),
          ...(running ? { 'data-running': '' } : {}), ...(reaction.enabled === false ? { 'data-off': '' } : {}), ...(uses ? { 'data-uses': '' } : {}),
          title: reactionSentence(room, reaction),
        }, () => choose({ kind: 'reaction', id: reaction.id }));
        const progress = running ? world?.reactions?.progress(reaction.id) : undefined;
        row.append(el('strong', { text: reaction.label }), el('span', { text: progress?.step ? `▶ ${stepText(room, progress.step)}` : reactionSummary(room, reaction) }));
        list.append(row);
      }
    }
    memoriesBox.replaceChildren();
    for (const memory of memories()) {
      if (!matches(memory.label)) continue;
      const value = world?.reactions?.memory(memory.id) as boolean | number | undefined;
      const row = button('', { class: 'rx-item rx-memory', role: 'listitem', 'data-rx-memory': memory.id, 'aria-current': String(chosen?.kind === 'memory' && chosen.id === memory.id) }, () => choose({ kind: 'memory', id: memory.id }));
      row.append(el('strong', { text: memory.label }), el('span', { text: world ? memoryText(memory, value) : memoryKindNames[memory.kind] }));
      memoriesBox.append(row);
    }
    if (!memories().length) memoriesBox.append(el('p', { class: 'rx-hint', text: 'Une mémoire retient un oui/non, un nombre ou une étape (« fermé », « armé », « ouvert »).' }));
    const warnings = reactionWarnings(room);
    warningsBox.replaceChildren(...(warnings.length ? [el('div', { class: 'rx-side-title' }, el('span', { text: `À vérifier (${warnings.length})` }))] : []),
      ...warnings.slice(0, 8).map(item => button(item.text, { class: 'rx-warning' }, () => (item.reaction ? choose({ kind: 'reaction', id: item.reaction }) : item.memory ? choose({ kind: 'memory', id: item.memory }) : undefined))));
    q<HTMLButtonElement>('[data-rx-new]').disabled = q<HTMLButtonElement>('[data-rx-models-toggle]').disabled = q<HTMLButtonElement>('[data-rx-new-memory]').disabled = !editing();
  }

  /** Commands of the test: the running reactions, the current action, the memories, the journal. */
  function refreshLive(force = false) {
    if (!testing || !room) return;
    follow();
    const reactionsNow = host.world().reactions;
    const key = `${reactionsNow?.revision ?? 0}|${Math.round((reactionsNow?.progress(chosen?.id ?? '')?.wait ?? 0) * 5)}`;
    if (!force && key === liveKey) return;
    liveKey = key;
    renderList();
    renderCard();
    const entries = reactionsNow?.log ?? [];
    if (entries.length < logShown) { log.replaceChildren(); logShown = 0; }
    for (const entry of entries.slice(logShown)) {
      const reaction = entry.reaction ? reactions().find(item => item.id === entry.reaction) : undefined;
      const text = entry.step ? stepText(room, entry.step) : entry.text;
      const line = el('li', { 'data-rx-log-of': entry.reaction ?? '' }, el('time', { text: `${entry.time.toFixed(1).replace('.', ',')} s` }), ` ${reaction ? `« ${reaction.label} » ` : ''}${entry.step ? '· ' : ''}${text}`);
      if (reaction) line.onclick = () => choose({ kind: 'reaction', id: reaction.id });
      log.append(line);
    }
    logShown = entries.length;
    while (log.childElementCount > 200) log.firstElementChild?.remove();
    log.lastElementChild?.scrollIntoView({ block: 'nearest' });
  }

  // ---- Controls ---------------------------------------------------------------------------------

  q<HTMLButtonElement>('[data-rx-new]').onclick = newReaction;
  q<HTMLButtonElement>('[data-rx-new-memory]').onclick = newMemory;
  q<HTMLButtonElement>('[data-rx-clear]').onclick = () => { const entries = host.world().reactions?.log; if (entries) entries.length = 0; log.replaceChildren(); logShown = 0; };
  const modelsToggle = q<HTMLButtonElement>('[data-rx-models-toggle]');
  modelsToggle.onclick = () => {
    models.hidden = !models.hidden;
    modelsToggle.setAttribute('aria-expanded', String(!models.hidden));
    if (models.hidden) return;
    models.replaceChildren(...reactionModels.map((model, index) => {
      const item = button('', { class: 'rx-model', 'data-rx-model': model.id }, () => useModel(index));
      item.append(el('strong', { text: model.label }), el('span', { text: model.hint }));
      return item;
    }));
    models.querySelector<HTMLButtonElement>('button')?.focus();
  };
  models.addEventListener('keydown', event => { if (event.key === 'Escape') { event.stopPropagation(); models.hidden = true; modelsToggle.setAttribute('aria-expanded', 'false'); modelsToggle.focus(); } }, { signal });
  find.oninput = () => renderList();
  root.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !pipette) return;
    event.stopPropagation();
    pipette = undefined;
    renderCard();
    host.report('Désignation annulée.');
  }, { signal });

  return {
    /** The room changed (or the mode): the list again, and the card when what it shows changed elsewhere. */
    fill(next: Room) {
      const changed = next !== room;
      room = next;
      if (!changed) return;
      const retaken = take();
      renderList();
      if (retaken || !card.childElementCount) renderCard();
      // The sentence follows labels changed elsewhere (an object renamed in « Construire »).
      else if (draft) { const sentence = card.querySelector('[data-rx-sentence]'); if (sentence) sentence.textContent = reactionSentence(room, draft); }
    },
    /** The object selected in the view changed: a waiting « ⌖ » takes it; the list marks the reactions that name it. */
    selection(id: string | undefined) {
      if (id === lastSelected) return;
      lastSelected = id;
      if (pipette && id !== undefined) {
        const armed = pipette;
        pipette = undefined;
        if (armed.apply(id)) host.report(`« ${label(id)} » désigné.`);
        else { renderCard(); host.report(`« ${label(id)} » ne convient pas à ce champ : rien n’a changé.`); }
        return;
      }
      if (room) renderList();
    },
    /** Échap: a waiting « ⌖ » gives up first. */
    cancel() {
      if (!pipette) return false;
      pipette = undefined;
      renderCard();
      host.report('Désignation annulée.');
      return true;
    },
    /** The level starts or stops being tested in the atelier. */
    test(on: boolean) {
      if (on === testing) return;
      testing = on;
      journal.hidden = !on;
      pipette = undefined;
      liveKey = '';
      log.replaceChildren();
      logShown = 0;
      traced = undefined;
      if (on) follow();
      // The world of the test is the room as edited: the same ids, the card stays on what it showed.
      renderList();
      renderCard();
    },
    live: () => refreshLive(),
    /** Opens the card of a reaction (from elsewhere: an inspector, a sentence). */
    open(id: string) { if (reactions().some(item => item.id === id)) choose({ kind: 'reaction', id }); },
    /** Starts a new reaction from the object selected. */
    create: newReaction,
  };
}
export type ReactionsPanel = ReturnType<typeof mountReactionsPanel>;
