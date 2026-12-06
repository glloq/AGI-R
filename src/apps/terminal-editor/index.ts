import './terminal-editor.css';
import { consoleFaces, faceIds } from '../../content/console-faces';
import type { Room } from '../../content/room';
import { lintCounts, lintTerminals, type LintItem } from '../../content/terminal-lint';
import {
  addConsoleFaces, addElement, addNode, addProgram, copyProgram, duplicateElement, elementWords, faceTable, freeTerminalEntities, getIn,
  importProgram, layoutDialogue, messageTable, moveElement, moveNodeTo, nodeTypes, placeOf, removeElement, removeProgram,
  renameMessage, replaceElement, setIn, setProgram, usesOf, type ElementKind, type Place,
} from '../../content/terminal-edit';
import { copyNodes, linkNodes, moveNodesBy, pasteNodes, removeNodes, renameNode } from '../../content/terminal-nodes';
import { knownMessages, type PartsContext } from '../../content/terminal-parts';
import { terminalTemplates } from '../../content/terminal-templates';
import { programConditions, terminalsSchema, type Dialogue, type DialogueNode, type NodeType, type TerminalProgram } from '../../content/terminals';
import { paintFace } from '../../rendering/console/face-painter';
import type { mountSandboxEditor } from '../sandbox-editor';
import type { startSession } from '../session';
import { button, field, h, input, options } from './dom';
import { commandFiche, generalFiche, hintFiche, inboundFiche, variableFiche, type FichePage } from './fiches';
import { conditionForm } from './forms';
import { DialogueGraph } from './graph';
import { nodeFiche, type NodePage } from './node-fiche';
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

/**
 * The « Terminaux » page of the Lab (docs/47 § 12): every terminal program of the room, edited as
 * data, in the same document and the same undo history as the rest of the editor. Left, the tree
 * of the room's terminals and their elements; centre, the tabs (fiches whose forms cover every
 * field — effects, conditions, responses, triggers, node outputs — with the element's JSON folded
 * below; the dialogue graph; the simulator and its scenarios); right, the inspector: where the
 * element is used, what the checker says about it, and pickers that insert an existing id into
 * the JSON. A page of the Studio: loaded on first use only.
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
  /** Nodes picked together in the graph (Ctrl / Maj + clic): copied, pasted, removed, moved at once. */
  let picked = new Set<string>();
  let nodeClipboard: DialogueNode[] = [];
  let search = '';
  let clipboard: { kind: ElementKind; item: unknown } | undefined;
  /** Folded parts the author opened (responses, choices, approach…), kept across redraws. */
  const open = new Set<string>();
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
  const messageList = h('datalist', { id: 'term-messages' });
  const report = (text: string) => { message.textContent = text; };
  const graph = new DialogueGraph({
    select: (id, add) => {
      if (add) {
        if (picked.has(id) && picked.size > 1) picked.delete(id); else picked.add(id);
      } else picked = new Set([id]);
      node = id;
      render();
    },
    move: (id, at) => updateDialogue(dialogue => moveNodeTo(dialogue, id, at), 'Nœud déplacé.'),
    moveMany: (ids, delta) => updateDialogue(dialogue => moveNodesBy(dialogue, ids, delta, layoutDialogue(dialogue)), `${ids.length} nœuds déplacés.`),
    connect: (from, to, output) => {
      let words = '';
      if (updateDialogue(dialogue => { const result = linkNodes(dialogue, from, to, output); words = result.output.label; return result.dialogue; })) {
        report(`« ${from} » (${words}) mène maintenant à « ${to} ».`);
      }
    },
    hint: report,
  });
  const forms: FichePage & NodePage = {
    parts: (): PartsContext => ({ room: room()!, program: program()! }),
    report,
    messages: 'term-messages',
    open,
    update: (change, done) => update(change, done),
    json: (value, apply, label) => jsonEditor(value, apply, label),
    setNode: (change, done = 'Nœud modifié.') => {
      const id = node;
      return updateDialogue(item => ({ ...item, nodes: item.nodes.map(entry => (entry.id === id ? change(entry) : entry)) }), done);
    },
    renameNode: (from, to) => {
      if (from === to) return true;
      const before = node;
      node = to;
      if (updateDialogue(item => renameNode(item, from, to), `Nœud renommé « ${to} » ; les flèches suivent.`)) { picked = new Set([to]); render(); return true; }
      node = before;
      return false;
    },
    link: (from, output, label) => graph.startLinking(from, output, label),
  };
  const test = mountTestPanel(testHost, {
    room: () => editor.document ?? undefined,
    program: () => program(),
    commit: candidate => commitRoom(candidate),
    navigate: path => navigate(path),
    report,
    forms,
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
    h('p', { className: 'term-status' }, message), messageList);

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
    if (editor.editing) {
      resume = true;
      host.querySelector<HTMLButtonElement>('[data-edit-mode]')?.click();
    }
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

  function renderGeneral(target: TerminalProgram) {
    panel.append(generalFiche(forms, target));
  }

  function renderElements(target: TerminalProgram, kind: ElementKind) {
    const list = target[kind] as readonly { id: string }[];
    const index = Math.min(selection[kind] ?? 0, Math.max(0, list.length - 1));
    selection[kind] = index;
    panel.append(listBar(kind, index, list.length));
    const element = list[index];
    if (!element) { panel.append(h('p', { textContent: `Aucun(e) ${elementWords[kind].one}.` })); return; }
    const fiche = h('div', { className: 'term-fiche', dataset: { termFiche: `${kind}:${element.id}` } });
    fiche.append(field('Identifiant', input(element.id, value => update(item => replaceElement(item, kind, index, { ...element, id: value.trim() }), 'Identifiant changé.'), 'text', undefined, `${kind}.${index}.id`)));
    if (kind === 'commands') fiche.append(...commandFiche(forms, target.commands[index]!, index));
    else if (kind === 'hints') fiche.append(...hintFiche(forms, target.hints[index]!, index));
    else if (kind === 'inbound') fiche.append(...inboundFiche(forms, target.inbound[index]!, index));
    else if (kind === 'variables') fiche.append(...variableFiche(forms, target.variables[index]!, index));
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
    picked = new Set([...picked].filter(id => dialogue.nodes.some(item => item.id === id)));
    if (!picked.size) picked.add(node!);
    const typeSelect = options(h('select'), nodeTypes.map(type => [type, type] as const), 'message');
    typeSelect.setAttribute('aria-label', 'Type du nouveau nœud');
    const zoomLabel = h('span', { textContent: `${Math.round(graph.zoomLevel * 100)} %` });
    const many = picked.size;
    const setGroup = (value: string) => updateDialogue(item => { const copy = { ...item }; if (value.trim()) copy.group = value.trim(); else delete copy.group; return copy; }, 'Groupe changé.');
    const bar = h('div', { className: 'term-listbar', role: 'toolbar' },
      h('label', { className: 'term-inline' }, 'Dialogue ', input(dialogue.label, value => updateDialogue(item => ({ ...item, label: value }), 'Renommé.'), 'text', 'Nom du dialogue', 'dialogue.label')),
      h('label', { className: 'term-inline' }, 'Groupe ', input(dialogue.group, setGroup, 'text', 'Groupe du dialogue', 'dialogue.group')),
      typeSelect,
      button('+ Nœud', () => { let made = ''; if (updateDialogue(item => { const result = addNode(item, typeSelect.value as NodeType, node, program()); made = result.id; return result.dialogue; }, 'Nœud ajouté après le nœud choisi.')) { node = made; picked = new Set([made]); render(); } }, undefined, { termAddNode: '' }),
      button(many > 1 ? `Retirer ${many} nœuds` : 'Retirer le nœud', () => removePicked(), 'Suppr dans le graphe', { termRemoveNodes: '' }),
      button(many > 1 ? `Copier ${many} nœuds` : 'Copier le nœud', () => copyPicked(), 'Ctrl+C dans le graphe', { termCopyNodes: '' }),
      button('Coller', () => pastePicked(), 'Ctrl+V dans le graphe : après le nœud choisi, liens internes conservés', { termPasteNodes: '' }),
      button('Dupliquer', () => { copyPicked(); pastePicked(); }, 'Copier puis coller', { termDuplicateNodes: '' }),
      button('Relier', () => graph.startLinking(), 'Puis cliquez le nœud de départ et celui qui suit'),
      button('−', () => { graph.zoom(1 / 1.2); zoomLabel.textContent = `${Math.round(graph.zoomLevel * 100)} %`; }, 'Dézoomer'),
      zoomLabel,
      button('+', () => { graph.zoom(1.2); zoomLabel.textContent = `${Math.round(graph.zoomLevel * 100)} %`; }, 'Zoomer'),
      button('Recentrer', () => graph.resetView()));
    const flagged = items.filter(item => item.terminal === target.id && item.path[2] === 'dialogues' && item.path[3] === index && item.path[4] === 'nodes').map(item => dialogue.nodes[item.path[5] as number]?.id).filter((id): id is string => id !== undefined);
    graph.show(dialogue, node, flagged, search, picked);
    const chosen = dialogue.nodes.find(item => item.id === node)!;
    const note = h('p', { className: 'term-note', textContent: 'Ctrl ou Maj + clic : choisir plusieurs nœuds (les glisser ensemble, Ctrl+C, Ctrl+V, Suppr). Alt + flèches : déplacer le nœud.' });
    panel.append(bar, h('div', { className: 'term-graph-box' }, graph.element), note, nodeFiche(forms, dialogue, chosen));
    graph.fitOnce(`${target.id}/${dialogue.id}`);
  }

  function copyPicked() {
    const dialogue = program()?.dialogues[currentDialogueIndex()];
    if (!dialogue) return;
    nodeClipboard = copyNodes(dialogue, [...picked]);
    report(`${nodeClipboard.length} nœud(s) copié(s).`);
  }
  function pastePicked() {
    if (!nodeClipboard.length) return report('Rien à coller : copiez d’abord des nœuds.');
    let ids: string[] = [];
    const count = nodeClipboard.length;
    if (updateDialogue(item => { const result = pasteNodes(item, nodeClipboard, node); ids = result.ids; return result.dialogue; }, `${count} nœud(s) collé(s) ; les liens entre eux suivent.`) && ids.length) {
      node = ids[0];
      picked = new Set(ids);
      render();
    }
  }
  function removePicked() {
    const ids = [...picked];
    if (!ids.length) return;
    if (updateDialogue(item => removeNodes(item, ids), ids.length > 1 ? `${ids.length} nœuds retirés ; les flèches vers eux sont effacées.` : `Nœud « ${ids[0]} » retiré ; les flèches vers lui sont effacées.`)) {
      node = undefined;
      picked = new Set();
      render();
    }
  }

  function renderConditions(target: TerminalProgram) {
    const rows = [...programConditions(target)];
    panel.append(h('p', { className: 'term-note', textContent: 'Toutes les conditions du terminal, à l’endroit où elles sont écrites, modifiables ici (mêmes termes qu’Automatiser : objets, mémoires, animations ; plus les variables, compteurs, commandes, dialogues, indices, objets portés, disquette, capacité, mode, messages reçus, arguments). Une condition s’ajoute dans l’élément qui la porte.' }));
    const list = h('ol', { className: 'term-table term-conditions' });
    for (const { condition, path } of rows) {
      const place = ['terminals', (room()?.terminals ?? []).indexOf(target), ...path];
      const where = button(path.join(' › '), () => navigate(place), 'Ouvrir l’élément');
      const edit = conditionForm(forms, condition, value => update(item => {
        const owner = getIn(item, path.slice(0, -1)) as { type?: string } | undefined;
        if (value === undefined && (owner?.type === 'condition' || path.includes('branches'))) throw new Error('Ce nœud garde une condition.');
        return setIn(item, path, value);
      }, 'Condition modifiée.'), `conditions.${path.join('.')}`);
      list.append(h('li', {}, where, edit));
    }
    if (!rows.length) list.append(h('li', { textContent: 'Aucune condition. Elles s’ajoutent dans les commandes, indices, réactions, choix et nœuds « condition ».' }));
    panel.append(list);
  }

  function renderSignals() {
    const document = room();
    if (!document) return;
    panel.append(h('p', { className: 'term-note', textContent: 'Les messages de la salle : qui les envoie, qui les écoute. Un terminal envoie des demandes ; les réactions d’Automatiser agissent puis confirment. Renommer un message le change partout (terminaux, réactions, scénarios).' }));
    const table = h('table', { className: 'term-table' }, h('tr', {}, h('th', { textContent: 'Message' }), h('th', { textContent: 'Envoyé par' }), h('th', { textContent: 'Écouté par' })));
    for (const entry of messageTable(document)) {
      const name = input(entry.message, value => {
        const current = room();
        const next = value.trim();
        if (!current || next === entry.message) return;
        try {
          if (commitRoom(renameMessage(current, entry.message, next))) report(`Message « ${entry.message} » renommé « ${next} » partout.`);
        } catch (error) { report((error as Error).message); }
      }, 'text', `Message ${entry.message}`, `signals.${entry.message}`);
      const warn = !entry.senders.length ? ' ⚠ jamais envoyé' : !entry.listeners.length ? ' ⚠ personne n’écoute' : '';
      table.append(h('tr', { dataset: { termSignal: entry.message } }, h('td', {}, name, warn), h('td', { textContent: entry.senders.join(', ') || '— personne —' }), h('td', { textContent: entry.listeners.join(', ') || '— personne —' })));
    }
    panel.append(table);
  }

  function renderAnimations(target: TerminalProgram) {
    const document = room();
    if (!document) return;
    const entity = document.entities.find(item => item.id === target.entity);
    const isConsole = entity?.mechanism?.type === 'ai-console';
    panel.append(h('p', { className: 'term-note', textContent: isConsole
      ? 'Expressions demandées par ce terminal. La console ne dessine que les visages de sa liste : « Ajouter » complète la liste (16 au plus). talk-a, talk-o, talk-closed animent la bouche pendant qu’il parle.'
      : 'Expressions demandées par ce terminal. Un terminal simple n’a pas de visage : elles ne servent qu’aux consoles AGI-R.' }));
    const rows = faceTable(document, target);
    const missing = rows.filter(entry => entry.drawn === false).map(entry => entry.face);
    const addFaces = (faces: readonly string[]) => {
      const current = room();
      if (!current) return;
      try {
        if (commitRoom(addConsoleFaces(current, target.entity, faces))) report(`${faces.length} visage(s) ajouté(s) à la console.`);
      } catch (error) { report((error as Error).message); }
    };
    if (isConsole && missing.length) panel.append(button(`Ajouter les ${missing.length} visage(s) manquant(s) à la console`, () => addFaces(missing), undefined, { termAddFaces: '' }));
    const table = h('table', { className: 'term-table' }, h('tr', {}, h('th', { textContent: 'Visage' }), h('th', { textContent: 'Dessiné' }), h('th', { textContent: 'Où' })));
    for (const entry of rows) {
      const canvas = h('canvas', { width: 48, height: 36, className: 'term-face' });
      const g = canvas.getContext('2d');
      const face = consoleFaces[entry.face as keyof typeof consoleFaces];
      if (g && face) {
        g.fillStyle = '#041a0b';
        g.fillRect(0, 0, 48, 36);
        paintFace(g, face, 24, 18, 14, '#a6ff3a');
      }
      const drawn = entry.drawn === undefined ? h('span', { textContent: '—' }) : entry.drawn ? h('span', { textContent: 'oui' })
        : h('span', {}, 'NON ', button('Ajouter', () => addFaces([entry.face]), `Ajouter « ${entry.face} » aux visages de la console`));
      table.append(h('tr', {}, h('td', {}, canvas, ` ${entry.face}`), h('td', {}, drawn), h('td', { textContent: entry.where.join(' ; ') })));
    }
    if (!rows.length) table.append(h('tr', {}, h('td', { colSpan: 3, textContent: 'Aucune expression demandée.' })));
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
    // The control that had the focus gets it back after the redraw (same key).
    const focused = document.activeElement instanceof HTMLElement && dock.contains(document.activeElement) ? document.activeElement.dataset.termKey : undefined;
    const scroll = panel.scrollTop;
    const items = lint();
    const current_ = room();
    const target = program();
    messageList.replaceChildren(...(current_ && target ? knownMessages({ room: current_, program: target }) : []).map(name => h('option', { value: name })));
    renderHead(items);
    renderTree();
    renderPanel();
    renderInspector(items);
    panel.scrollTop = scroll;
    if (focused) dock.querySelector<HTMLElement>(`[data-term-key="${CSS.escape(focused)}"]`)?.focus({ preventScroll: true });
  }

  const stop = editor.onChange(() => {
    if (!on) return;
    test.changed();
    render();
  });

  // « Tester » (or « Tester dans la salle »): the page steps aside while the level plays — it would
  // cover the whole game — and comes back with « Éditer ».
  let resume = false;
  const modeWatch = new MutationObserver(() => {
    if (!editor.editing && on) { resume = true; void setOn(false); }
    else if (editor.editing && resume && !on) { resume = false; void setOn(true); }
  });
  const modeButton = host.querySelector('[data-edit-mode]');
  if (modeButton) modeWatch.observe(modeButton, { attributes: true, attributeFilter: ['aria-pressed'] });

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
    picked = new Set();
    toggle.setAttribute('aria-pressed', 'false');
    dock.hidden = true;
    delete shell.dataset.terminals;
  }

  dock.addEventListener('keydown', event => {
    if (event.key === 'Escape' && graph.isLinking) { graph.cancelLinking(); report('Liaison annulée.'); }
    // In the graph: copy, paste, remove the nodes picked.
    if (event.target instanceof Element && graph.element.contains(event.target)) {
      if ((event.ctrlKey || event.metaKey) && event.key === 'c') { event.preventDefault(); copyPicked(); return; }
      if ((event.ctrlKey || event.metaKey) && event.key === 'v') { event.preventDefault(); pastePicked(); return; }
      if (event.key === 'Delete') { event.preventDefault(); event.stopPropagation(); removePicked(); return; }
    }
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
      modeWatch.disconnect();
      void setOn(false);
      stop();
      test.dispose();
    },
  };
}
