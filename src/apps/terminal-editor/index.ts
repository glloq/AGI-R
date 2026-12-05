import './terminal-editor.css';
import { faceIds } from '../../content/console-faces';
import type { Room } from '../../content/room';
import { lintCounts, lintTerminals, type LintItem } from '../../content/terminal-lint';
import {
  addElement, addNode, addProgram, connectNodes, copyProgram, duplicateElement, elementWords, faceTable, freeTerminalEntities,
  importProgram, messageTable, moveElement, moveNodeTo, nodeTypes, placeOf, removeElement, removeNode, removeProgram,
  replaceElement, setProgram, usesOf, type ElementKind, type Place,
} from '../../content/terminal-edit';
import { terminalTemplates } from '../../content/terminal-templates';
import {
  helpModes, hintLevels, inboundStrategies, programConditions, terminalModes, terminalModeWords, terminalsSchema, variableScopes,
  type Dialogue, type DialogueNode, type NodeType, type TerminalProgram,
} from '../../content/terminals';
import type { mountSandboxEditor } from '../sandbox-editor';
import type { startSession } from '../session';
import { DialogueGraph } from './graph';
import { mountTestPanel } from './test-panel';

type Editor = ReturnType<typeof mountSandboxEditor>;
type Session = ReturnType<typeof startSession>;

export interface TerminalEditorHost {
  readonly host: HTMLElement;
  readonly editor: Editor;
  session(): Session;
}
export type TerminalEditor = ReturnType<typeof mountTerminalEditor>;

type Tab = 'general' | ElementKind | 'conditions' | 'signals' | 'animations' | 'test';
const tabs: readonly { id: Tab; label: string }[] = [
  { id: 'general', label: 'Général' }, { id: 'dialogues', label: 'Dialogues' }, { id: 'commands', label: 'Commandes' },
  { id: 'conditions', label: 'Conditions' }, { id: 'hints', label: 'Indices' }, { id: 'inbound', label: 'Réactions' },
  { id: 'signals', label: 'Signaux' }, { id: 'animations', label: 'Animations' }, { id: 'variables', label: 'Variables' }, { id: 'test', label: 'Test' },
];

const h = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> & { dataset?: Record<string, string> } = {}, ...children: (Node | string)[]) => {
  const node = document.createElement(tag);
  const { dataset, ...rest } = props;
  Object.assign(node, rest);
  if (dataset) Object.assign(node.dataset, dataset);
  node.append(...children);
  return node;
};
const button = (text: string, onclick: () => void, title?: string, data?: Record<string, string>) => h('button', { type: 'button', textContent: text, onclick, ...(title ? { title } : {}), ...(data ? { dataset: data } : {}) });
const options = (select: HTMLSelectElement, items: readonly (readonly [string, string])[], value?: string) => {
  select.replaceChildren(...items.map(([key, label]) => h('option', { value: key, textContent: label })));
  if (value !== undefined) select.value = value;
  return select;
};

/** One field of a fiche: a label and a control that applies its change at once. */
function field(label: string, control: HTMLElement) {
  return h('label', { className: 'term-field' }, h('span', { textContent: label }), control);
}

/**
 * The « Terminaux » page of the Lab (docs/46 § 12): every terminal program of the room, edited as
 * data, in the same document and the same undo history as the rest of the editor. Left, the tree
 * of the room's terminals and their elements; centre, the tabs (a fiche of common fields and the
 * element's whole JSON, checked by the room schema when applied; the dialogue graph; the
 * simulator); right, the inspector: where the element is used, what the checker says about it,
 * and pickers that insert an existing id. A page of the Studio: loaded on first use only.
 */
export function mountTerminalEditor(lab: TerminalEditorHost) {
  const { host, editor } = lab;
  const shell = host.querySelector<HTMLElement>('[data-studio]')!;
  const dock = host.querySelector<HTMLElement>('[data-term-dock]')!;
  const toggle = host.querySelector<HTMLButtonElement>('[data-terminals-mode]')!;
  let on = false;
  let current: string | undefined;
  let tab: Tab = 'general';
  const selection: Partial<Record<ElementKind, number>> = {};
  let node: string | undefined;
  let search = '';
  let clipboard: { kind: ElementKind; item: unknown } | undefined;
  let lastJson: HTMLTextAreaElement | undefined;
  /** The JSON detail stays open from one element to the next once the author opened it. */
  let jsonOpen = false;

  const programSelect = h('select');
  programSelect.setAttribute('aria-label', 'Terminal édité');
  programSelect.dataset.termProgram = '';
  const badge = h('button', { type: 'button', className: 'term-badge', title: 'Validation : ouvrir la liste (onglet Test)' });
  badge.dataset.termBadge = '';
  const message = h('span', { role: 'status' });
  message.dataset.termMessage = '';
  const tree = h('nav', { className: 'term-tree', ariaLabel: 'Terminaux de la salle' });
  tree.dataset.termTree = '';
  const filter = h('input', { type: 'search', placeholder: 'Chercher…' });
  filter.setAttribute('aria-label', 'Chercher un élément');
  const tabBar = h('div', { className: 'term-tabs', role: 'tablist', ariaLabel: 'Parties du terminal' });
  const panel = h('section', { className: 'term-panel', role: 'tabpanel' });
  panel.dataset.termPanel = '';
  const inspector = h('aside', { className: 'term-inspector', ariaLabel: 'Inspecteur du terminal' });
  inspector.dataset.termInspector = '';
  const testHost = h('div', { className: 'term-test' });
  const report = (text: string) => { message.textContent = text; };
  const graph = new DialogueGraph({
    select: id => { node = id; render(); },
    move: (id, at) => updateDialogue(dialogue => moveNodeTo(dialogue, id, at), 'Nœud déplacé.'),
    connect: (from, to) => {
      try { updateDialogue(dialogue => connectNodes(dialogue, from, to), `« ${from} » mène maintenant à « ${to} ».`); } catch (error) { report(String((error as Error).message)); }
    },
    hint: report,
  });
  const test = mountTestPanel(testHost, {
    room: () => editor.document ?? undefined,
    program: () => program(),
    commit: candidate => commitRoom(candidate),
    navigate: path => navigate(path),
    report,
  });

  // Add a terminal: a model on a free console or terminal.
  const templateSelect = options(h('select'), terminalTemplates.map(template => [template.key, template.label] as const));
  templateSelect.setAttribute('aria-label', 'Modèle');
  templateSelect.dataset.termTemplate = '';
  const entitySelect = h('select');
  entitySelect.setAttribute('aria-label', 'Console ou terminal');
  entitySelect.dataset.termEntity = '';
  const importInput = h('input', { type: 'file', accept: '.json,application/json', hidden: true });

  dock.replaceChildren(
    h('div', { className: 'term-head' },
      h('strong', { textContent: 'Terminaux' }), programSelect, badge,
      h('span', { className: 'term-sep' }),
      templateSelect, entitySelect,
      button('+ Terminal', () => createProgram(), 'Nouveau programme depuis le modèle choisi, sur la console ou le terminal choisi', { termAdd: '' }),
      button('Dupliquer', () => duplicateProgramTo(), 'Copie indépendante sur la console ou le terminal choisi'),
      button('Supprimer', () => deleteProgram(), 'Retire ce programme (l’objet garde son comportement d’origine)'),
      button('Exporter', () => exportProgram(), 'Télécharger ce programme (bibliothèque partageable)'),
      button('Importer…', () => importInput.click(), 'Ajouter un programme depuis un fichier, sur la console ou le terminal choisi'),
      importInput,
      h('span', { className: 'term-spring' }),
      button('↶', () => editor.undo(), 'Annuler (Ctrl+Z)'), button('↷', () => editor.redo(), 'Rétablir (Ctrl+Y)'),
      button('Tester dans la salle', () => void playRoom(), 'Ferme la page et joue la salle avec ce programme'),
      button('Fermer', () => void setOn(false))),
    h('div', { className: 'term-columns' }, h('div', { className: 'term-left' }, filter, tree), h('div', { className: 'term-main' }, tabBar, panel), inspector),
    h('p', { className: 'term-status' }, message));

  for (const item of tabs) {
    const tabButton = button(item.label, () => { tab = item.id; render(); }, undefined, { termTab: item.id });
    tabButton.setAttribute('role', 'tab');
    tabBar.append(tabButton);
  }
  programSelect.onchange = () => { current = programSelect.value || undefined; node = undefined; render(); };
  badge.onclick = () => { tab = 'test'; render(); };
  filter.oninput = () => { search = filter.value; renderTree(); if (tab === 'dialogues') renderPanel(); };
  importInput.onchange = () => void importFile();

  // ---- Document --------------------------------------------------------------------------------
  const room = () => editor.document ?? undefined;
  function program() {
    const document = room();
    return document?.terminals?.find(item => item.id === current) ?? document?.terminals?.[0];
  }
  function commitRoom(candidate: Room) {
    if (editor.commit(candidate)) return true;
    report(`Refusé — ${host.querySelector('[data-edit-message]')?.textContent || 'la salle ne serait plus valide.'}`);
    return false;
  }
  /** One change of the current program, one undo step. */
  function update(change: (program: TerminalProgram) => TerminalProgram, done?: string) {
    const document = room();
    const before = program();
    if (!document || !before) return false;
    let next: TerminalProgram;
    try { next = change(before); } catch (error) { report((error as Error).message); return false; }
    if (!commitRoom(setProgram(document, next, before.id))) return false;
    current = next.id;
    if (done) report(done);
    return true;
  }
  function currentDialogueIndex() {
    const list = program()?.dialogues ?? [];
    return Math.min(selection.dialogues ?? 0, Math.max(0, list.length - 1));
  }
  function updateDialogue(change: (dialogue: Dialogue) => Dialogue, done?: string) {
    const index = currentDialogueIndex();
    return update(item => {
      const dialogue = item.dialogues[index];
      if (!dialogue) throw new Error('Aucun dialogue choisi.');
      return replaceElement(item, 'dialogues', index, change(dialogue));
    }, done);
  }

  function createProgram() {
    const document = room();
    if (!document) return;
    if (!entitySelect.value) return report('Aucune console AGI-R ni aucun terminal libre dans la salle : ajoutez-en un dans « Construire ».');
    try {
      const result = addProgram(document, templateSelect.value, entitySelect.value);
      if (commitRoom(result.room)) {
        current = result.id;
        tab = 'general';
        report(`Programme « ${result.id} » créé depuis le modèle « ${terminalTemplates.find(item => item.key === templateSelect.value)!.label} ».`);
      }
    } catch (error) { report((error as Error).message); }
  }
  function duplicateProgramTo() {
    const document = room();
    const source = program();
    if (!document || !source) return;
    try {
      const result = copyProgram(document, source.id, entitySelect.value);
      if (commitRoom(result.room)) { current = result.id; report(`Copie indépendante « ${result.id} » créée.`); }
    } catch (error) { report((error as Error).message); }
  }
  function deleteProgram() {
    const document = room();
    const target = program();
    if (!document || !target) return;
    if (commitRoom(removeProgram(document, target.id))) { current = undefined; report(`Programme « ${target.label} » retiré (Ctrl+Z pour revenir).`); }
  }
  function exportProgram() {
    const target = program();
    if (!target) return;
    const blob = new Blob([JSON.stringify({ format: 'agi-r-terminal', version: 1, program: target }, null, 2)], { type: 'application/json' });
    const link = h('a', { href: URL.createObjectURL(blob), download: `terminal-${target.id}.json` });
    link.click();
    URL.revokeObjectURL(link.href);
    report(`Programme exporté : terminal-${target.id}.json (les réponses restent lisibles par qui ouvre le fichier).`);
  }
  async function importFile() {
    const file = importInput.files?.[0];
    importInput.value = '';
    const document = room();
    if (!file || !document) return;
    try {
      const data = JSON.parse(await file.text()) as { format?: string; program?: unknown };
      if (data.format !== 'agi-r-terminal' || !data.program) throw new Error('Ce fichier n’est pas un programme de terminal AGI-R.');
      const parsed = terminalsSchema.safeParse([data.program]);
      if (!parsed.success) throw new Error(`Programme invalide : ${parsed.error.issues[0]?.message ?? ''}`);
      const result = importProgram(document, parsed.data[0]!, entitySelect.value);
      if (commitRoom(result.room)) { current = result.id; report(`Programme importé sous « ${result.id} ».`); }
    } catch (error) { report((error as Error).message); }
  }
  async function playRoom() {
    await setOn(false);
    if (editor.editing) host.querySelector<HTMLButtonElement>('[data-edit-mode]')?.click();
  }

  /** From a checker item (or a path) to its tab and element. */
  function navigate(path: readonly (string | number)[]) {
    const document = room();
    if (!document) return;
    const place: Place = placeOf(document, path);
    if (place.terminal) current = place.terminal;
    tab = place.tab;
    if (place.tab !== 'general' && place.tab !== 'test' && place.index !== undefined) selection[place.tab] = place.index;
    if (place.tab === 'dialogues' && place.node !== undefined) node = program()?.dialogues[place.index ?? 0]?.nodes[place.node]?.id;
    render();
    panel.querySelector<HTMLElement>('.term-fiche textarea, .term-fiche input, .term-fiche select')?.focus();
  }

  // ---- Rendering --------------------------------------------------------------------------------
  function lint(): LintItem[] {
    const document = room();
    return document ? lintTerminals(document) : [];
  }

  function renderHead(items: readonly LintItem[]) {
    const document = room();
    const list = document?.terminals ?? [];
    options(programSelect, list.map(item => [item.id, `${item.label} (${item.id})`] as const), program()?.id);
    programSelect.disabled = !list.length;
    const free = document ? freeTerminalEntities(document) : [];
    options(entitySelect, free.length ? free.map(entity => [entity.id, entity.label] as const) : [['', '— aucune console libre —'] as const]);
    entitySelect.disabled = !free.length;
    const counts = lintCounts(items);
    badge.textContent = `${counts.errors} ✖ · ${counts.warnings} ⚠ · ${counts.suggestions} ✎`;
    badge.dataset.level = counts.errors ? 'error' : counts.warnings ? 'warning' : 'ok';
    for (const item of tabBar.children as HTMLCollectionOf<HTMLElement>) item.setAttribute('aria-selected', String(item.dataset.termTab === tab));
  }

  function renderTree() {
    const document = room();
    const needle = search.trim().toLowerCase();
    const matches = (text: string) => !needle || text.toLowerCase().includes(needle);
    tree.replaceChildren();
    for (const item of document?.terminals ?? []) {
      const entity = document!.entities.find(entry => entry.id === item.entity);
      const block = h('details', { open: item.id === program()?.id });
      block.append(h('summary', {}, button(`${item.label}`, () => { current = item.id; tab = 'general'; render(); }, `${entity?.label ?? item.entity} — ${item.id}`, { termTreeProgram: item.id })));
      for (const kind of ['dialogues', 'commands', 'hints', 'inbound', 'variables'] as const) {
        const elements = item[kind] as readonly { id: string; label?: string; name?: string }[];
        const shown = elements.map((element, index) => ({ element, index })).filter(({ element }) => matches(`${element.id} ${element.label ?? ''} ${element.name ?? ''}`));
        if (needle && !shown.length) continue;
        const group = h('details', { open: Boolean(needle) || (item.id === program()?.id && tab === kind) });
        group.append(h('summary', { textContent: `${elementWords[kind].many} (${elements.length})` }));
        const ul = h('ul');
        for (const { element, index } of shown) {
          const entry = button(element.label ?? element.name ?? element.id, () => { current = item.id; tab = kind; selection[kind] = index; node = undefined; render(); }, element.id, { termTreeItem: `${kind}:${element.id}` });
          if (item.id === program()?.id && tab === kind && (selection[kind] ?? 0) === index) entry.setAttribute('aria-current', 'true');
          ul.append(h('li', {}, entry));
        }
        group.append(ul);
        block.append(group);
      }
      tree.append(block);
    }
    if (!document?.terminals?.length) tree.append(h('p', { textContent: 'Aucun terminal programmé. Choisissez un modèle et une console ou un terminal libres, puis « + Terminal ».' }));
  }

  /** The JSON of an element, applied as a whole (the room schema checks it). */
  function jsonEditor(value: unknown, apply: (parsed: unknown) => void, label = 'Données de l’élément (JSON)') {
    const area = h('textarea', { className: 'term-json', spellcheck: false, value: JSON.stringify(value, null, 2), rows: 14 });
    area.setAttribute('aria-label', label);
    area.dataset.termJson = '';
    area.addEventListener('focus', () => { lastJson = area; });
    const applyButton = button('Appliquer le JSON', () => {
      try { apply(JSON.parse(area.value)); } catch (error) { report(`JSON illisible : ${(error as Error).message}`); }
    }, 'Remplace l’élément par ce texte, s’il est valide', { termApplyJson: '' });
    const box = h('details', { className: 'term-json-box', open: jsonOpen }, h('summary', { textContent: 'Tout le détail (JSON)' }), area, applyButton);
    box.addEventListener('toggle', () => { jsonOpen = box.open; });
    return box;
  }

  function input(value: string | number | undefined, change: (value: string) => void, type = 'text', label?: string) {
    const control = h('input', { type, value: value === undefined ? '' : String(value) });
    if (label) control.setAttribute('aria-label', label);
    control.onchange = () => change(control.value);
    return control;
  }
  function area(value: string, change: (value: string) => void, rows = 3) {
    const control = h('textarea', { value, rows });
    control.onchange = () => change(control.value);
    return control;
  }
  function check(value: boolean, change: (value: boolean) => void) {
    const control = h('input', { type: 'checkbox', checked: value });
    control.onchange = () => change(control.checked);
    return control;
  }
  function choice(items: readonly (readonly [string, string])[], value: string | undefined, change: (value: string) => void) {
    const control = options(h('select'), items, value ?? '');
    control.onchange = () => change(control.value);
    return control;
  }
  const numberOr = (text: string) => (text.trim() === '' ? undefined : Number(text.replace(',', '.')));
  const without = <T extends object>(item: T, key: string, value: unknown) => {
    const copy = { ...item } as Record<string, unknown>;
    if (value === undefined || value === '') delete copy[key];
    else copy[key] = value;
    return copy as T;
  };

  function renderGeneral(target: TerminalProgram) {
    const set = (key: string, value: unknown, done = 'Programme modifié.') => update(item => without(item, key, value), done);
    const dialogues = [['', '— aucun —'] as const, ...target.dialogues.map(item => [item.id, item.label] as const)];
    const { commands: _c, dialogues: _d, hints: _h, inbound: _i, variables: _v, ...rest } = target;
    void _c; void _d; void _h; void _i; void _v;
    panel.append(h('div', { className: 'term-fiche' },
      field('Nom', input(target.label, value => set('label', value))),
      field('Identifiant', input(target.id, value => set('id', value, `Identifiant changé : les scénarios et les réactions qui le nomment suivent.`))),
      field('Mode', choice(terminalModes.map(mode => [mode, terminalModeWords[mode]] as const), target.mode, value => set('mode', value))),
      field('Invite', input(target.prompt, value => set('prompt', value))),
      field('Dialogue de départ', choice(dialogues, target.start, value => set('start', value || undefined))),
      field('Expression au repos', choice([['', '— celle de la console —'], ...faceIds.map(face => [face, face] as const)], target.idleFace, value => set('idleFace', value || undefined))),
      field('Défilement lettre par lettre', check(target.typing, value => set('typing', value))),
      field('Allumé au départ', check(target.power, value => set('power', value))),
      field('Aide', choice(helpModes.map(mode => [mode, { auto: 'générée', custom: 'écrite', mixed: 'texte puis liste', partial: 'incomplète (secteur illisible)', off: 'aucune' }[mode]] as const), target.help.mode, value => update(item => ({ ...item, help: { ...item.help, mode: value as TerminalProgram['help']['mode'] } })))),
      field('Texte de l’aide', area(target.help.text ?? '', value => update(item => ({ ...item, help: without(item.help, 'text', value || undefined) })))),
      field('Hors tension', input(target.offText, value => set('offText', value || undefined))),
      field('Verrouillé', input(target.lockedText, value => set('lockedText', value || undefined))),
      jsonEditor(rest, parsed => update(item => ({ ...item, ...(parsed as object), commands: item.commands, dialogues: item.dialogues, hints: item.hints, inbound: item.inbound, variables: item.variables } as TerminalProgram), 'Programme modifié.'), 'Programme sans ses listes (accueil, commande inconnue, approche, comparaison…)')));
  }

  /** The toolbar of a list: add, duplicate, move, copy, paste, delete — each one undo step. */
  function listBar(kind: ElementKind, index: number, count: number) {
    const select = (at: number) => { selection[kind] = at; node = undefined; };
    return h('div', { className: 'term-listbar', role: 'toolbar' },
      button(`+ ${elementWords[kind].one}`, () => { const done = update(item => { const result = addElement(item, kind); select(item[kind].length); return result.program; }, `Nouveau ${elementWords[kind].one}.`); if (done) render(); }, undefined, { termAddElement: kind }),
      button('Dupliquer', () => { if (update(item => duplicateElement(item, kind, index).program, 'Copie ajoutée.')) select(index + 1); }, undefined),
      button('↑', () => { if (update(item => moveElement(item, kind, index, -1))) select(Math.max(0, index - 1)); }, 'Monter (l’ordre départage les priorités égales)'),
      button('↓', () => { if (update(item => moveElement(item, kind, index, 1))) select(Math.min(count - 1, index + 1)); }, 'Descendre'),
      button('Copier', () => { const item = (program()?.[kind] as readonly unknown[] | undefined)?.[index]; if (item) { clipboard = { kind, item: structuredClone(item) }; report('Copié.'); } }),
      button('Coller', () => {
        if (!clipboard || clipboard.kind !== kind) return report(`Rien à coller ici : copiez d’abord un(e) ${elementWords[kind].one}.`);
        if (update(item => addElement(item, kind, clipboard!.item as { id: string }, index + 1).program, 'Collé (copie indépendante).')) select(index + 1);
      }),
      button('Supprimer', () => { if (update(item => removeElement(item, kind, index), 'Supprimé (Ctrl+Z pour revenir).')) select(Math.max(0, index - 1)); }, undefined, { termRemoveElement: kind }));
  }

  function renderElements(target: TerminalProgram, kind: ElementKind) {
    const list = target[kind] as readonly { id: string }[];
    const index = Math.min(selection[kind] ?? 0, Math.max(0, list.length - 1));
    selection[kind] = index;
    panel.append(listBar(kind, index, list.length));
    const element = list[index];
    if (!element) { panel.append(h('p', { textContent: `Aucun(e) ${elementWords[kind].one}.` })); return; }
    const set = (key: string, value: unknown) => update(item => replaceElement(item, kind, index, without(element, key, value)), 'Modifié.');
    const fiche = h('div', { className: 'term-fiche', dataset: { termFiche: `${kind}:${element.id}` } });
    fiche.append(field('Identifiant', input(element.id, value => set('id', value))));
    if (kind === 'commands') {
      const command = target.commands[index]!;
      fiche.append(
        field('Commande', input(command.name, value => set('name', value))),
        field('Alias (virgules)', input(command.aliases.join(', '), value => set('aliases', value.split(',').map(word => word.trim()).filter(Boolean)))),
        field('Description', input(command.description, value => set('description', value || undefined))),
        field('Dans l’aide', choice([['visible', 'visible'], ['hidden', 'secrète']], command.help, value => set('help', value))),
        field('Active au départ', check(command.enabled, value => set('enabled', value))),
        field('Priorité', input(command.priority, value => set('priority', Number(value) || 0), 'number')),
        field('Utilisations max.', input(command.maxUses, value => set('maxUses', numberOr(value)), 'number')),
        field('Réponse si verrouillée', input(command.lockedText, value => set('lockedText', value || undefined))),
        h('p', { className: 'term-note', textContent: `${command.responses.length} réponse(s)${command.otherwise ? ' et une réponse de secours' : ''} : conditions, variantes, effets, demande à confirmer — dans le détail ci-dessous.` }));
    } else if (kind === 'hints') {
      const hint = target.hints[index]!;
      fiche.append(
        field('Niveau', choice(hintLevels.map((level, at) => [String(at + 1), `${at + 1} — ${level}`] as const), String(hint.level), value => set('level', Number(value)))),
        field('Texte', area(hint.text, value => set('text', value))),
        field('Énigme', input(hint.puzzle, value => set('puzzle', value || undefined))),
        field('Après (s)', input(hint.after, value => set('after', numberOr(value)), 'number')),
        field('Après N erreurs', input(hint.afterAttempts, value => set('afterAttempts', numberOr(value)), 'number')),
        field('Verrouillé', check(hint.locked === true, value => set('locked', value || undefined))));
    } else if (kind === 'inbound') {
      const inbound = target.inbound[index]!;
      fiche.append(
        field('Nom', input(inbound.label, value => set('label', value || undefined))),
        field('Stratégie', choice(inboundStrategies.map(strategy => [strategy, strategy] as const), inbound.strategy, value => set('strategy', value))),
        field('Priorité', input(inbound.priority, value => set('priority', Number(value) || 0), 'number')),
        field('Expire après (s)', input(inbound.expires, value => set('expires', numberOr(value)), 'number')),
        field('Délai minimal (s)', input(inbound.cooldown, value => set('cooldown', numberOr(value)), 'number')),
        field('Une seule fois', check(inbound.once === true, value => set('once', value || undefined))),
        field('Réévaluer à la livraison', check(inbound.reevaluate, value => set('reevaluate', value))));
    } else if (kind === 'variables') {
      const variable = target.variables[index]!;
      fiche.append(
        field('Nom', input(variable.label, value => set('label', value))),
        field('Type', choice([['flag', 'oui/non'], ['number', 'nombre'], ['text', 'texte']], variable.kind, value => update(item => replaceElement(item, kind, index, { ...variable, kind: value as typeof variable.kind, initial: value === 'flag' ? false : value === 'number' ? 0 : '' } as { id: string })))),
        field('Portée', choice(variableScopes.map(scope => [scope, { session: 'session', terminal: 'terminal', game: 'toute la partie' }[scope]] as const), variable.scope, value => set('scope', value))));
    }
    fiche.append(jsonEditor(element, parsed => update(item => replaceElement(item, kind, index, parsed as { id: string }), 'Élément remplacé.')));
    panel.append(fiche);
  }

  function renderDialogues(target: TerminalProgram, items: readonly LintItem[]) {
    const index = currentDialogueIndex();
    selection.dialogues = index;
    panel.append(listBar('dialogues', index, target.dialogues.length));
    const dialogue = target.dialogues[index];
    if (!dialogue) { panel.append(h('p', { textContent: 'Aucun dialogue.' })); return; }
    if (!dialogue.nodes.some(item => item.id === node)) node = dialogue.nodes[0]!.id;
    const typeSelect = options(h('select'), nodeTypes.map(type => [type, type] as const), 'message');
    typeSelect.setAttribute('aria-label', 'Type du nouveau nœud');
    const zoomLabel = h('span', { textContent: `${Math.round(graph.zoomLevel * 100)} %` });
    const bar = h('div', { className: 'term-listbar', role: 'toolbar' },
      h('label', { className: 'term-inline' }, 'Dialogue ', input(dialogue.label, value => updateDialogue(item => ({ ...item, label: value }), 'Renommé.'), 'text', 'Nom du dialogue')),
      typeSelect,
      button('+ Nœud', () => { let made = ''; if (updateDialogue(item => { const result = addNode(item, typeSelect.value as NodeType, node); made = result.id; return result.dialogue; }, 'Nœud ajouté après le nœud choisi.')) { node = made; render(); } }, undefined, { termAddNode: '' }),
      button('Retirer le nœud', () => { const gone = node; if (gone && updateDialogue(item => removeNode(item, gone), `Nœud « ${gone} » retiré ; les flèches vers lui sont effacées.`)) node = undefined; }),
      button('Relier', () => graph.startLinking(), 'Puis cliquez le nœud de départ et celui qui suit'),
      button('−', () => { graph.zoom(1 / 1.2); zoomLabel.textContent = `${Math.round(graph.zoomLevel * 100)} %`; }, 'Dézoomer'),
      zoomLabel,
      button('+', () => { graph.zoom(1.2); zoomLabel.textContent = `${Math.round(graph.zoomLevel * 100)} %`; }, 'Zoomer'),
      button('Recentrer', () => graph.resetView()));
    const flagged = items.filter(item => item.terminal === target.id && item.path[2] === 'dialogues' && item.path[3] === index && item.path[4] === 'nodes').map(item => dialogue.nodes[item.path[5] as number]?.id).filter((id): id is string => id !== undefined);
    graph.show(dialogue, node, flagged, search);
    const nodeIndex = dialogue.nodes.findIndex(item => item.id === node);
    const chosen = dialogue.nodes[nodeIndex]!;
    const setNode = (change: (item: DialogueNode) => DialogueNode, done = 'Nœud modifié.') => updateDialogue(item => ({ ...item, nodes: item.nodes.map(entry => (entry.id === chosen.id ? change(entry) : entry)) }), done);
    const targets = [['', '— le suivant dans la liste —'] as const, ...dialogue.nodes.filter(item => item.id !== chosen.id).map(item => [item.id, `${item.id} (${item.type})`] as const)];
    const fiche = h('div', { className: 'term-fiche', dataset: { termFiche: `node:${chosen.id}` } },
      h('h4', { textContent: `Nœud « ${chosen.id} » — ${chosen.type}` }),
      field('Identifiant', input(chosen.id, value => setNode(item => ({ ...item, id: value })))));
    if (chosen.type === 'message') {
      fiche.append(
        field('Texte (une variante par ligne)', area(chosen.text.join('\n'), value => setNode(item => ({ ...item, text: value.split('\n').filter(Boolean) } as DialogueNode)), 4)),
        field('Interlocuteur', choice([['terminal', 'terminal'], ['system', 'système'], ['error', 'erreur']], chosen.as, value => setNode(item => ({ ...item, as: value } as DialogueNode)))),
        field('Expression', choice([['', '—'], ...faceIds.map(face => [face, face] as const)], chosen.face, value => setNode(item => without(item, 'face', value || undefined)))));
    }
    if (chosen.type === 'choice' || chosen.type === 'input') fiche.append(field('Question', input(chosen.text, value => setNode(item => without(item, 'text', value || undefined)))));
    if ('next' in chosen || chosen.type === 'message' || chosen.type === 'action') {
      const current = (chosen as { next?: string }).next;
      fiche.append(field('Ensuite', choice(targets, current, value => setNode(item => without(item, 'next', value || undefined)))));
    }
    fiche.append(jsonEditor(chosen, parsed => setNode(() => parsed as DialogueNode, 'Nœud remplacé.')));
    panel.append(bar, h('div', { className: 'term-graph-box' }, graph.element), fiche);
  }

  function renderConditions(target: TerminalProgram) {
    const rows = [...programConditions(target)];
    panel.append(h('p', { className: 'term-note', textContent: 'Toutes les conditions du terminal, à l’endroit où elles sont écrites (mêmes termes qu’Automatiser : objets, mémoires, animations ; plus les variables, compteurs, commandes, dialogues, indices, objets portés, disquette, capacité, mode, messages reçus, arguments).' }));
    const table = h('ol', { className: 'term-table' });
    for (const { condition, path } of rows) {
      table.append(h('li', {}, button(path.join(' › '), () => navigate(['terminals', (room()?.terminals ?? []).indexOf(target), ...path])), h('code', { textContent: JSON.stringify(condition) })));
    }
    if (!rows.length) table.append(h('li', { textContent: 'Aucune condition.' }));
    panel.append(table);
  }

  function renderSignals() {
    const document = room();
    if (!document) return;
    panel.append(h('p', { className: 'term-note', textContent: 'Les messages de la salle : qui les envoie, qui les écoute. Un terminal envoie des demandes ; les réactions d’Automatiser agissent puis confirment.' }));
    const table = h('table', { className: 'term-table' }, h('tr', {}, h('th', { textContent: 'Message' }), h('th', { textContent: 'Envoyé par' }), h('th', { textContent: 'Écouté par' })));
    for (const entry of messageTable(document)) {
      table.append(h('tr', { dataset: { termMessage: entry.message } }, h('td', { textContent: entry.message }), h('td', { textContent: entry.senders.join(', ') || '— personne —' }), h('td', { textContent: entry.listeners.join(', ') || '— personne —' })));
    }
    panel.append(table);
  }

  function renderAnimations(target: TerminalProgram) {
    const document = room();
    if (!document) return;
    panel.append(h('p', { className: 'term-note', textContent: 'Expressions demandées par ce terminal. Une console AGI-R ne dessine que les visages de sa liste : ajoutez-y ceux qui manquent (talk-a, talk-o, talk-closed animent la bouche pendant qu’il parle).' }));
    const table = h('table', { className: 'term-table' }, h('tr', {}, h('th', { textContent: 'Visage' }), h('th', { textContent: 'Dessiné' }), h('th', { textContent: 'Où' })));
    for (const entry of faceTable(document, target)) table.append(h('tr', {}, h('td', { textContent: entry.face }), h('td', { textContent: entry.drawn === undefined ? '—' : entry.drawn ? 'oui' : 'NON' }), h('td', { textContent: entry.where.join(' ; ') })));
    panel.append(table);
  }

  function renderPanel() {
    panel.replaceChildren();
    const target = program();
    if (tab === 'test') { panel.append(testHost); test.show(); return; }
    test.hide();
    if (!target) { panel.append(h('p', { textContent: 'Aucun terminal programmé dans cette salle.' })); return; }
    const items = lint();
    if (tab === 'general') renderGeneral(target);
    else if (tab === 'dialogues') renderDialogues(target, items);
    else if (tab === 'conditions') renderConditions(target);
    else if (tab === 'signals') renderSignals();
    else if (tab === 'animations') renderAnimations(target);
    else renderElements(target, tab);
  }

  function renderInspector(items: readonly LintItem[]) {
    inspector.replaceChildren(h('h3', { textContent: 'Inspecteur' }));
    const target = program();
    const document = room();
    if (!target || !document) return;
    const index = (document.terminals ?? []).indexOf(target);
    const kind = (['dialogues', 'commands', 'hints', 'inbound', 'variables'] as const).find(item => item === tab);
    const element = kind ? (target[kind] as readonly { id: string }[])[selection[kind] ?? 0] : undefined;
    if (kind && element) {
      inspector.append(h('p', {}, h('b', { textContent: `${elementWords[kind].one} « ${element.id} »` })));
      const uses = usesOf(target, kind, element.id);
      inspector.append(h('h4', { textContent: 'Utilisé par' }), h('ul', {}, ...(uses.length ? uses.map(use => h('li', { textContent: use })) : [h('li', { textContent: '— rien dans ce terminal —' })])));
    }
    const prefix = kind && element ? ['terminals', index, kind, selection[kind] ?? 0] : ['terminals', index];
    const mine = items.filter(item => prefix.every((part, at) => item.path[at] === part));
    inspector.append(h('h4', { textContent: 'À vérifier' }), h('ul', { className: 'term-checks' }, ...(mine.length ? mine.map(item => h('li', { dataset: { level: item.level } }, button(item.message, () => navigate(item.path)))) : [h('li', { textContent: 'Rien à signaler.' })])));
    // Pickers: an existing id goes into the JSON being edited (no id typed by hand).
    const pick = (label: string, items: readonly (readonly [string, string])[]) => {
      const select = options(h('select'), [['', label] as const, ...items]);
      select.setAttribute('aria-label', label);
      select.onchange = () => {
        if (!select.value) return;
        const text = `"${select.value}"`;
        if (lastJson?.isConnected) {
          const { selectionStart, selectionEnd, value } = lastJson;
          lastJson.value = value.slice(0, selectionStart) + text + value.slice(selectionEnd);
          lastJson.focus();
          lastJson.setSelectionRange(selectionStart + text.length, selectionStart + text.length);
          report(`${text} inséré dans le détail JSON.`);
        } else void navigator.clipboard?.writeText(text).then(() => report(`${text} copié.`), () => report(text));
        select.value = '';
      };
      return select;
    };
    inspector.append(h('h4', { textContent: 'Insérer une référence' }), h('div', { className: 'term-pickers' },
      pick('Mémoire…', (document.memories ?? []).map(memory => [memory.id, memory.label] as const)),
      pick('Objet…', document.entities.filter(entity => entity.mechanism && entity.mechanism.type !== 'decal').map(entity => [entity.id, entity.label] as const)),
      pick('Message…', messageTable(document).map(entry => [entry.message, entry.message] as const)),
      pick('Visage…', faceIds.map(face => [face, face] as const)),
      pick('Animation…', (document.animations?.clips ?? []).map(clip => [clip.id, clip.id] as const)),
      pick('Commande…', target.commands.map(command => [command.id, command.name] as const)),
      pick('Dialogue…', target.dialogues.map(dialogue => [dialogue.id, dialogue.label] as const)),
      pick('Indice…', target.hints.map(hint => [hint.id, hint.id] as const)),
      pick('Variable…', target.variables.map(variable => [variable.id, variable.label] as const))));
  }

  function render() {
    if (!on) return;
    const items = lint();
    renderHead(items);
    renderTree();
    renderPanel();
    renderInspector(items);
  }

  const stop = editor.onChange(() => {
    if (!on) return;
    test.changed();
    render();
  });

  async function setOn(value: boolean) {
    if (value === on) return;
    if (value) {
      if (!editor.editing) await editor.edit();
      on = true;
      toggle.setAttribute('aria-pressed', 'true');
      dock.hidden = false;
      shell.dataset.terminals = 'edit';
      const document = room();
      if (!document?.terminals?.length) tab = 'general';
      render();
      report(document?.terminals?.length ? 'Page « Terminaux » : les programmes de la salle, leurs dialogues, commandes, indices et réactions. « Test » les joue sans la salle 3D.'
        : 'Aucun terminal programmé : choisissez un modèle et une console ou un terminal libres, puis « + Terminal ».');
      return;
    }
    on = false;
    test.hide();
    graph.cancelLinking();
    toggle.setAttribute('aria-pressed', 'false');
    dock.hidden = true;
    delete shell.dataset.terminals;
  }

  dock.addEventListener('keydown', event => {
    if (event.key === 'Escape' && graph.isLinking) { graph.cancelLinking(); report('Liaison annulée.'); }
    // The editor's own shortcuts (Suppr, arrows…) must not act on the 3D selection from here.
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLSelectElement) event.stopPropagation();
    if ((event.ctrlKey || event.metaKey) && !event.altKey && (event.key === 'z' || event.key === 'y') && !(event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLInputElement)) {
      event.preventDefault();
      event.stopPropagation();
      if (event.key === 'z') editor.undo(); else editor.redo();
    }
  });

  return {
    get on() { return on; },
    toggle: () => setOn(!on),
    setOn,
    /** Opens the page on a terminal (from the inspector of « Construire »). */
    async open(entity: string) {
      await setOn(true);
      const target = room()?.terminals?.find(item => item.entity === entity);
      if (target) { current = target.id; tab = 'general'; render(); }
    },
    dispose() {
      void setOn(false);
      stop();
      test.dispose();
    },
  };
}
