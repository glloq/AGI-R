import './automation-editor.css';
import type { Room } from '../../content/room';
import { disconnect, refusal, wireText, wiringGraph, type WiringGraph } from '../../content/wiring-graph';
import { isGate, palette, placeBlock, placement, switchGate, type GateKind, type PaletteBlock, type PaletteTarget } from '../../content/wiring-palette';
import { applyRule, ruleActions, ruleGroupLabels, ruleSources, ruleText, type RuleAction, type RuleGroup, type RuleMode, type RuleOptions, type RuleSource } from '../../content/wiring-rules';
import type { PoseHooks, mountSandboxEditor } from '../sandbox-editor';
import type { startSession } from '../session';
import { signalText } from '../signal-text';
import { icon } from '../icons';
import { GraphView, type LiveValues } from './graph-view';
import { mountTestTools } from './test-tools';

type Editor = ReturnType<typeof mountSandboxEditor>;
type Session = ReturnType<typeof startSession>;

/** What the Lab gives the atelier « Automatiser »: its editor and its running session. */
export interface AutomationEditorHost {
  readonly host: HTMLElement;
  readonly editor: Editor;
  session(): Session;
}
export type AutomationEditor = ReturnType<typeof mountAutomationEditor>;

/** What stands after « Quand »: an object or an animation, then the condition said about it. */
interface Subject { readonly key: string; readonly label: string; readonly group: RuleGroup; readonly conditions: { readonly value: string; readonly text: string; readonly source: RuleSource; readonly negate: boolean }[] }

interface Prefs { share: number; collapsed: boolean; fit: boolean; all: boolean }
const PREFS_KEY = 'agi-r.automation-editor.v1';
const SHARE = { min: 0.3, max: 0.78, fallback: 0.58 } as const;
const VIEW_MIN = 200;
const DOCK_MIN = 180;

const markup = `
  <div class="auto-grip" data-auto-resize role="separator" aria-orientation="horizontal" tabindex="0" aria-label="Hauteur du graphe (flèches haut et bas)" title="Glisser pour régler la hauteur du graphe"></div>
  <div class="auto-bar">
    <label class="auto-field">Énigme <select data-auto-group title="Montrer tout le câblage, une seule énigme (des objets reliés entre eux), ou ce qui n’est relié à rien"></select></label>
    <span class="auto-rule" data-auto-rule role="group" aria-label="Relier par une règle">
      <label class="auto-field">Quand <select data-auto-from title="La source : un bouton, un capteur, l’état d’une animation, un bloc logique"></select></label>
      <select data-auto-when aria-label="Condition" title="La condition : « est inactif » et « n’est pas… » passent par un inverseur, créé en coulisses une fois par source" hidden></select>
      <label class="auto-field auto-amount" data-auto-timed hidden>depuis <input type="number" data-auto-since min="0" max="120" step="0.5" placeholder="0" title="La condition doit avoir duré ce temps (vide ou 0 : tout de suite). Une minuterie est créée en coulisses"> s</label>
      <label class="auto-field">alors <select data-auto-to title="L’action : ouvrir, allumer, lancer une animation, une cinématique, une action du robot…"></select></label>
      <label class="auto-field auto-amount" data-auto-timed hidden>pendant <input type="number" data-auto-during min="0" max="120" step="0.5" placeholder="∞" title="L’action dure ce temps à chaque déclenchement (vide ou 0 : tant que la condition tient). Une minuterie est créée en coulisses"> s</label>
      <label class="auto-field auto-amount" data-auto-valued hidden>à <input type="number" data-auto-high step="any" value="1" title="Valeur donnée quand la condition est vraie"> sinon <input type="number" data-auto-low step="any" value="0" title="Valeur donnée le reste du temps"></label>
      <button type="button" data-auto-time aria-pressed="false" title="Ajouter une durée à la règle : « depuis 3 s », « pendant 5 s »">Durée</button>
      <select data-auto-gate aria-label="Avec ce qui commande déjà cette entrée" title="Cette entrée est déjà commandée : les deux à la fois (ET), l’un ou l’autre (OU), ou à la place" hidden>
        <option value="and">ET ce qui la commande déjà</option><option value="or">OU ce qui la commande déjà</option><option value="replace">à la place</option>
      </select>
      <button type="button" class="primary" data-auto-link title="Écrit la règle : le fil, et en coulisses les blocs qu’il lui faut (inverseur, porte ET ou OU, contrôleur d’animation)">Relier</button>
    </span>
    <span class="auto-test" data-auto-test role="group" aria-label="Commandes du test" hidden></span>
    <span class="auto-palette" data-auto-palette role="toolbar" aria-label="Blocs à poser entre une action et une réaction">
      ${palette.map(family => `<button type="button" data-auto-family="${family.id}" aria-haspopup="menu" aria-expanded="false" title="${family.label} : ${family.hint.toLowerCase()}. Le bloc s’insère sur le fil sélectionné, ou se branche à la sortie du nœud sélectionné">${family.label}</button>`).join('')}
      <button type="button" class="has-icon" data-auto-family="" aria-haspopup="menu" aria-expanded="false" aria-label="Ajouter un bloc" title="Ajouter un bloc logique : conditions, mémoire, temps, nombres">${icon('plus')}<span>Bloc</span></button>
    </span>
    <div class="auto-menu" data-auto-menu role="menu" aria-label="Blocs" hidden></div>
    <select data-auto-combine aria-label="Ce bloc est actif quand" title="Ce bloc « Combiner » est actif quand : toutes ses entrées, au moins une, ou une seule" hidden>
      <option value="and">Toutes (ET)</option><option value="or">Au moins une (OU)</option><option value="xor">Une seule</option>
    </select>
    <button type="button" class="has-icon" data-auto-cut disabled title="Couper le fil sélectionné (Suppr)">${icon('chainOff')}<span>Couper le fil</span></button>
    <span class="auto-spring"></span>
    <button type="button" class="has-icon" data-auto-all aria-pressed="false" aria-label="Toutes les entrées" title="Montrer toutes les entrées des nœuds, y compris les commandes rarement reliées d’une animation (pause, sens inverse, vitesse…)">${icon('sliders')}</button>
    <button type="button" class="has-icon" data-auto-fit aria-pressed="false" aria-label="Ajuster à la largeur" title="Ajuster le graphe à la largeur du panneau">${icon('fit')}</button>
    <button type="button" class="has-icon" data-auto-collapse aria-pressed="false" aria-label="Replier le panneau" title="Replier ou déplier le panneau">${icon('down')}</button>
  </div>
  <div class="auto-body"><canvas class="auto-graph" data-auto-graph tabindex="0" aria-label="Graphe du câblage : capteurs à gauche, logique au milieu, actionneurs à droite. La barre « Quand… alors… » relie au clavier."></canvas>
    <p class="auto-empty" data-auto-empty hidden></p></div>
  <p class="auto-status"><span data-auto-message role="status"></span><span class="auto-count" data-auto-count></span></p>`;

function loadPrefs(): Prefs {
  const prefs: Prefs = { share: SHARE.fallback, collapsed: false, fit: false, all: false };
  try {
    const stored = JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}') as Partial<Prefs>;
    if (typeof stored.share === 'number') prefs.share = Math.max(SHARE.min, Math.min(SHARE.max, stored.share));
    prefs.collapsed = stored.collapsed === true;
    prefs.fit = stored.fit === true;
    prefs.all = stored.all === true;
  } catch { /* Private browsing or a damaged entry: the default layout. */ }
  return prefs;
}

/**
 * Atelier « Automatiser » of the Studio (docs/41 § 5): the wiring of the room as a graph. Same
 * document, same undo history and same 3D view as the editor; the window is rearranged around
 * the graph. Everything done here is an ordinary change of `links` or of a logic block. While the
 * level plays, the graph stays under it with the live values.
 */
export function mountAutomationEditor(lab: AutomationEditorHost) {
  const { host, editor } = lab;
  const shell = host.querySelector<HTMLElement>('[data-studio]')!;
  const body = host.querySelector<HTMLElement>('[data-studio-body]')!;
  const dock = host.querySelector<HTMLElement>('[data-auto-dock]')!;
  const toggle = host.querySelector<HTMLButtonElement>('[data-automate-mode]')!;
  dock.innerHTML = markup;
  const q = <T extends HTMLElement>(selector: string) => dock.querySelector<T>(selector)!;
  const message = q('[data-auto-message]');
  const count = q('[data-auto-count]');
  const empty = q('[data-auto-empty]');
  const groupSelect = q<HTMLSelectElement>('[data-auto-group]');
  const fromSelect = q<HTMLSelectElement>('[data-auto-from]');
  const whenSelect = q<HTMLSelectElement>('[data-auto-when]');
  const toSelect = q<HTMLSelectElement>('[data-auto-to]');
  const gateSelect = q<HTMLSelectElement>('[data-auto-gate]');
  const linkButton = q<HTMLButtonElement>('[data-auto-link]');
  const timeButton = q<HTMLButtonElement>('[data-auto-time]');
  const sinceInput = q<HTMLInputElement>('[data-auto-since]');
  const duringInput = q<HTMLInputElement>('[data-auto-during]');
  const highInput = q<HTMLInputElement>('[data-auto-high]');
  const lowInput = q<HTMLInputElement>('[data-auto-low]');
  const combineSelect = q<HTMLSelectElement>('[data-auto-combine]');
  let timed = false;
  const paletteBar = q('[data-auto-palette]');
  const menu = q('[data-auto-menu]');
  const cutButton = q<HTMLButtonElement>('[data-auto-cut]');
  const canvas = q<HTMLCanvasElement>('[data-auto-graph]');
  const lifetime = new AbortController();
  const { signal } = lifetime;
  const prefs = loadPrefs();
  const savePrefs = () => { try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch { /* The panel still works, with its default layout next time. */ } };

  let on = false;
  let choice = 'all';
  let full: WiringGraph = wiringGraph({ entities: [], links: [] });
  let shownRoom: Room | undefined;
  let shownChoice = '';
  let wasEditing: boolean | undefined;
  let leftBefore: HTMLElement | null = null;
  let poll = 0;
  let liveKey = '';
  let sources: RuleSource[] = [];
  let subjects: Subject[] = [];
  let actions: RuleAction[] = [];

  const report = (text: string) => { message.textContent = text; };
  /** The document while editing, the playing room while the level is tested. */
  const room = () => (editor.editing ? editor.document : lab.session().world.room);
  const entity = (id: string) => room()?.entities.find(item => item.id === id);
  const label = (id: string) => entity(id)?.label ?? id;

  const view = new GraphView(canvas, {
    node(id) {
      if (!editor.editing) return press(id);
      view.selectWire(undefined);
      cutButton.disabled = true;
      editor.select(id);
      const at = id ? entity(id)?.position : undefined;
      // The small view looks at what was picked in the graph.
      if (at) lab.session().edit.focus([at[0], at[1], at[2]]);
    },
    wire(edge) {
      if (!editor.editing) return;
      view.selectWire(edge);
      cutButton.disabled = !edge;
      const current = room();
      if (edge && current) {
        // Nothing selected in the room: « Suppr » then cuts the wire, not an object.
        editor.select(undefined);
        report(`Fil sélectionné — ${ruleText(current, edge)}. « Couper le fil » ou Suppr le retire.`);
      }
    },
    connect(from, to, input) { wire(from, to, input); },
    refusal: (from, to, input) => { const current = room(); return current ? refusal(current, from, to, input) : 'Aucune salle.'; },
    hint: report,
  }, signal);

  // ---- Changes: all of them ordinary changes of the room, one undo step each -------------------
  /** Commits a change of the room; a change the validation refuses says why here, where the author looks. */
  function commit(candidate: Room, select?: string) {
    if (select === undefined ? editor.commit(candidate) : editor.commit(candidate, select)) return true;
    report(`Refusé — ${host.querySelector('[data-edit-message]')?.textContent || 'la salle ne serait plus valide.'}`);
    return false;
  }
  /** Writes a rule: the links and the backstage blocks it needs, as one undo step. */
  function write(source: RuleSource, action: RuleAction, options: RuleOptions = {}) {
    const current = room();
    if (!current || !editor.editing) return;
    const result = applyRule(current, source, action, options);
    if ('refusal' in result) return report(result.refusal);
    if (!commit(result.room, result.focus)) return;
    // Backstage blocks stay out of the 3D view: the graph is where they are seen.
    if (result.made.length) {
      editor.setHidden(result.made.map(item => item.id), true);
      // Hiding drops the selection: what the rule commands stays picked, its settings on the right.
      editor.select(result.focus);
    }
    report(result.text);
  }
  /** A wire pulled in the graph: the same rule, from an output to the input it was dropped on. */
  function wire(from: string, to: string, input: string) {
    const source = sources.find(item => item.entity === from);
    const type = full.nodes.find(node => node.id === to)?.inputs.find(item => item.name === input)?.type;
    if (!source || !type) return report(type ? 'Cet objet n’émet pas de signal.' : 'Cet objet n’a pas cette entrée.');
    write(source, { key: `${to}/${input}`, label: '', group: 'object', type, entity: to, input });
  }
  function cut() {
    const edge = view.wire;
    const current = room();
    if (!edge || !current || !editor.editing) return false;
    const text = wireText(current, edge);
    if (commit(disconnect(current, edge.to, edge.input))) {
      view.selectWire(undefined);
      cutButton.disabled = true;
      report(`Fil « ${text} » coupé (Ctrl+Z pour revenir).`);
    }
    return true;
  }
  /** What a new block would be placed on: the wire picked in the graph, else the node selected. */
  const target = (): PaletteTarget => (view.wire ? { edge: view.wire } : { node: editor.selection?.id });
  function addBlock(block: PaletteBlock) {
    const current = room();
    if (!current || !editor.editing) return;
    const where = target();
    const near = editor.selection?.position ?? (where.edge && entity(where.edge.to)?.position) ?? current.spawn;
    const placed = placeBlock(current, block, where, near);
    if (!commit(placed.room, placed.block.id)) return;
    view.selectWire(undefined);
    cutButton.disabled = true;
    if (placed.how === 'free' && choice !== 'all' && choice !== 'free') choice = 'all';
    render();
    view.select(placed.block.id, true);
    report(`${placed.text} Ses réglages sont à droite.`);
  }
  /** The menu of a family (or of all of them, `''`), under its button; each block says where it would go. */
  let opened: HTMLButtonElement | undefined;
  function closeMenu(focus = false) {
    if (!opened) return;
    opened.setAttribute('aria-expanded', 'false');
    if (focus) opened.focus();
    opened = undefined;
    menu.hidden = true;
    menu.replaceChildren();
  }
  function openMenu(button: HTMLButtonElement) {
    const current = room();
    const again = opened === button;
    closeMenu();
    if (again || !current || !editor.editing) return;
    const where = target();
    const families = palette.filter(family => !button.dataset.autoFamily || family.id === button.dataset.autoFamily);
    const line = document.createElement('p');
    line.className = 'auto-menu-where';
    line.dataset.autoWhere = '';
    line.textContent = where.edge ? `Fil « ${wireText(current, where.edge)} » sélectionné : le bloc s’y insère s’il convient.`
      : where.node !== undefined && entity(where.node)?.mechanism && placement(current, 'not', where).how + placement(current, 'compare', where).how !== 'freefree'
        ? `« ${label(where.node)} » sélectionné : le bloc se branche à sa sortie s’il convient.`
        : 'Rien à quoi le brancher n’est sélectionné : le bloc attendra dans « Non reliés ».';
    menu.append(line);
    for (const family of families) {
      if (families.length > 1) {
        const title = document.createElement('p');
        title.className = 'auto-menu-family';
        title.textContent = family.label;
        menu.append(title);
      }
      for (const entry of [...family.entries].sort((a, b) => Number(a.advanced ?? false) - Number(b.advanced ?? false))) {
        const words = (how: string) => (how === 'insert' ? 's’insère sur le fil' : how === 'append' ? 'se branche à la sortie' : '');
        const button = (block: PaletteBlock, text: string) => {
          const item = document.createElement('button');
          item.type = 'button';
          item.setAttribute('role', 'menuitem');
          item.dataset.autoBlock = block.id;
          item.dataset.how = placement(current, block.kind, where).how;
          item.title = words(item.dataset.how) || 'attendra dans « Non reliés »';
          const name = document.createElement('strong');
          name.textContent = text;
          item.append(name);
          item.onclick = () => { closeMenu(); addBlock(block); };
          return item;
        };
        const hint = document.createElement('span');
        hint.textContent = entry.hint;
        const tag = document.createElement('em');
        if (entry.blocks.length === 1) {
          // One block: the whole row is the button.
          const item = button(entry.blocks[0]!, entry.name);
          tag.textContent = words(item.dataset.how!) || (entry.advanced ? 'avancé' : '');
          item.append(tag, hint);
          menu.append(item);
        } else {
          // Variants of one idea: its name and what it is for, then one button per variant.
          const row = document.createElement('div');
          row.className = 'auto-menu-entry';
          row.dataset.autoEntry = entry.name;
          const name = document.createElement('strong');
          name.textContent = entry.name;
          const items = entry.blocks.map(block => button(block, block.name));
          tag.textContent = words(items[0]!.dataset.how!);
          const choices = document.createElement('div');
          choices.className = 'auto-menu-variants';
          choices.append(...items);
          row.append(name, tag, hint, choices);
          menu.append(row);
        }
      }
    }
    const bar = dock.getBoundingClientRect();
    const box = button.getBoundingClientRect();
    menu.hidden = false;
    menu.style.top = `${Math.round(box.bottom - bar.top + 3)}px`;
    menu.style.left = `${Math.round(Math.max(4, Math.min(box.left - bar.left, bar.width - menu.offsetWidth - 4)))}px`;
    menu.style.maxHeight = `${Math.max(120, Math.round(bar.bottom - box.bottom - 10))}px`;
    button.setAttribute('aria-expanded', 'true');
    opened = button;
    menu.querySelector<HTMLButtonElement>('button')?.focus();
  }

  // ---- While the level plays -------------------------------------------------------------------
  const live: LiveValues = {
    text(id) {
      const value = lab.session().world.signalValue(id);
      return value === undefined ? undefined : signalText(entity(id), value);
    },
    active(id) {
      const value = lab.session().world.signalValue(id);
      return value === true || (typeof value === 'number' && value !== 0);
    },
    forced: id => lab.session().world.forcedSignals.has(id),
  };
  const tools = mountTestTools(q('[data-auto-test]'), {
    session: () => lab.session(),
    room,
    report,
    changed: () => watch(),
  });
  /**
   * A node pressed while the level plays: its commands come in the bar, and a yes/no signal is
   * forced the other way at once (a second press releases it). An animation is commanded from
   * the bar: forcing the output of its controller would not play it.
   */
  function press(id: string | undefined) {
    view.select(id);
    tools.show(id);
    const item = id ? entity(id) : undefined;
    if (!id || !item) return;
    const world = lab.session().world;
    const value = world.signalValue(id);
    if (item.mechanism?.type === 'animation') report(`« ${item.label} » : « Lancer », « Arrêter », « Pause » et « Début » sont dans la barre.`);
    else if (world.forcedSignals.has(id)) {
      world.force(id, undefined);
      report(`« ${label(id)} » relâché : il suit de nouveau le jeu.`);
    } else if (typeof value === 'boolean') {
      world.force(id, !value);
      report(`« ${label(id)} » forcé à ${!value ? 'oui' : 'non'} (⚑) : un second clic le relâche. Rien n’est enregistré dans la salle.`);
    } else report(value === undefined ? `« ${label(id)} » n’émet pas de signal : il reçoit.` : `« ${label(id)} » émet un nombre : entrez la valeur à tenir dans la barre, puis « Tenir ».`);
    watch();
    tools.refresh();
  }
  function watch() {
    const key = full.nodes.map(node => `${String(lab.session().world.signalValue(node.id))}${live.forced(node.id) ? '!' : ''}`).join('|');
    if (key === liveKey) return;
    liveKey = key;
    view.setLive(live);
  }

  // ---- Showing ---------------------------------------------------------------------------------
  const option = (text: string, value: string, disabled = false) => { const item = new Option(text, value); item.disabled = disabled; return item; };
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
  function fillRule(current: Room) {
    const kept = fromSelect.value;
    sources = ruleSources(current);
    const byKey = new Map<string, Subject>();
    for (const source of sources) {
      // The states of one animation are one subject: « est terminée », « est en cours » are its conditions.
      const key = source.clip && source.state ? `@${source.clip}` : source.key;
      let subject = byKey.get(key);
      if (!subject) byKey.set(key, subject = { key, label: source.subject, group: source.group, conditions: [] });
      if (source.state) subject.conditions.push({ value: source.read!, text: `est ${source.state}`, source, negate: false }, { value: `!${source.read!}`, text: `n’est pas ${source.state}`, source, negate: true });
      else if (source.type === 'boolean') subject.conditions.push({ value: 'on', text: 'est actif', source, negate: false }, { value: 'off', text: 'est inactif', source, negate: true });
      else subject.conditions.push({ value: 'on', text: '', source, negate: false });
    }
    subjects = [...byKey.values()];
    fill(fromSelect, subjects.length ? 'Choisir une source…' : 'Aucune source', subjects, index => subjects[index]!.label, 0);
    const chosen = editor.selection?.id;
    // The selection proposes itself as the source; a choice already made is kept.
    fromSelect.value = subjects.some(item => item.key === kept) ? kept : subjects.find(item => item.conditions.some(condition => condition.source.entity === chosen))?.key ?? '';
    fillConditions();
    fillTargets(current);
  }
  /** The conditions of the chosen subject; a number has none (it commands by its value). */
  function fillConditions() {
    const subject = subjects.find(item => item.key === fromSelect.value);
    const kept = whenSelect.value;
    const conditions = subject?.conditions.filter(condition => condition.text) ?? [];
    whenSelect.replaceChildren(...conditions.map(condition => option(condition.text, condition.value)));
    whenSelect.hidden = !conditions.length;
    if (conditions.some(condition => condition.value === kept)) whenSelect.value = kept;
  }
  const condition = () => {
    const subject = subjects.find(item => item.key === fromSelect.value);
    return subject?.conditions.find(item => item.value === whenSelect.value) ?? subject?.conditions[0];
  };
  function fillTargets(current: Room) {
    const chosen = condition();
    const kept = toSelect.value;
    actions = chosen ? ruleActions(current, chosen.source, { negate: chosen.negate }) : [];
    fill(toSelect, !chosen ? '…' : actions.length ? 'Choisir l’action…' : 'Aucune action compatible', actions,
      index => `${actions[index]!.label}${actions[index]!.taken ? ` — déjà : ${label(actions[index]!.taken!)}` : ''}`, 1);
    toSelect.disabled = !actions.length;
    if (actions.some(item => item.key === kept)) toSelect.value = kept;
    syncRule();
  }
  function syncRule() {
    const action = actions.find(item => item.key === toSelect.value);
    // Two yes/no sources on one input: both, either, or the new one alone.
    gateSelect.hidden = !(action?.taken && action.type === 'boolean');
    // Durations belong to a yes/no rule; a number set by a yes/no asks for its two values.
    const chosen = condition();
    const yesNo = chosen?.source.type === 'boolean';
    timeButton.hidden = !yesNo;
    timeButton.setAttribute('aria-pressed', String(timed));
    q('[data-auto-rule]').toggleAttribute('data-timed', timed && yesNo);
    for (const field of dock.querySelectorAll<HTMLElement>('[data-auto-timed]')) field.hidden = !(timed && yesNo);
    q('[data-auto-valued]').hidden = !action?.convert;
    linkButton.disabled = !action || !editor.editing;
    linkButton.textContent = action?.taken && gateSelect.hidden ? 'Remplacer' : 'Relier';
  }

  function render() {
    const current = room();
    const editing = editor.editing;
    if (!current) return;
    if (current !== shownRoom || editing !== wasEditing || choice !== shownChoice) {
      full = wiringGraph(current, undefined, prefs.all);
      if (choice !== 'all' && !full.groups.some(group => group.id === choice)) choice = 'all';
      const puzzles = full.groups.filter(group => group.id !== 'free');
      groupSelect.replaceChildren(option(`Tout (${puzzles.length} énigme${puzzles.length > 1 ? 's' : ''})`, 'all'), ...full.groups.map(group => option(`${group.label} (${group.nodes.length})`, group.id)));
      groupSelect.value = choice;
      view.set(choice === 'all' ? full : wiringGraph(current, choice, prefs.all), editing);
      fillRule(current);
      count.textContent = `${full.nodes.length} nœud${full.nodes.length > 1 ? 's' : ''} · ${full.edges.length} fil${full.edges.length > 1 ? 's' : ''}`;
      empty.hidden = full.nodes.length > 0;
      empty.textContent = full.nodes.length ? '' : 'Cette salle n’a encore ni capteur ni actionneur. Posez-en depuis « Construire » (interrupteur, plaque, porte, lampe…) : ils apparaîtront ici, prêts à être reliés.';
      shownRoom = current;
      shownChoice = choice;
      wasEditing = editing;
      liveKey = '';
    }
    fromSelect.disabled = !editing;
    if (!editing) closeMenu();
    if (!editing) { toSelect.disabled = true; cutButton.disabled = true; }
    q('[data-auto-rule]').hidden = paletteBar.hidden = cutButton.hidden = !editing;
    q('[data-auto-test]').hidden = editing;
    const gate = editing ? editor.selection?.mechanism?.type : undefined;
    combineSelect.hidden = !isGate(gate);
    if (isGate(gate)) combineSelect.value = gate;
    syncRule();
    const chosen = editing ? editor.selection?.id : undefined;
    // A selection made in the 3D view or in the tree shows where it stands in the graph.
    if (chosen && choice !== 'all' && !full.groups.find(group => group.id === choice)?.nodes.includes(chosen) && full.nodes.some(node => node.id === chosen)) {
      choice = 'all';
      return render();
    }
    if (editing) {
      view.select(chosen, true);
      view.setLive(undefined);
    } else {
      // While the level plays, the node picked in the graph keeps its commands in the bar.
      view.select(tools.chosen && full.nodes.some(node => node.id === tools.chosen) ? tools.chosen : undefined);
      watch();
      tools.refresh();
    }
  }

  // ---- Layout: the same grid as the editor, rearranged (as the atelier « Animer ») --------------
  const applyLayout = () => {
    const top = Math.round(body.getBoundingClientRect().top + window.scrollY);
    const available = Math.max(VIEW_MIN + DOCK_MIN, window.innerHeight - top - 12);
    // While the level plays the view comes first.
    const share = editor.editing ? prefs.share : Math.min(prefs.share, 0.38);
    const dockHeight = prefs.collapsed ? 44 : Math.max(DOCK_MIN, Math.min(available - VIEW_MIN - 6, Math.round(available * share)));
    shell.style.setProperty('--auto-dock', `${dockHeight}px`);
    shell.style.setProperty('--auto-view', `${available - dockHeight - 6}px`);
    shell.style.setProperty('--auto-all', `${available}px`);
    dock.dataset.collapsed = String(prefs.collapsed);
    const collapse = q<HTMLButtonElement>('[data-auto-collapse]');
    collapse.innerHTML = icon(prefs.collapsed ? 'up' : 'down');
    collapse.setAttribute('aria-pressed', String(prefs.collapsed));
    collapse.setAttribute('aria-label', prefs.collapsed ? 'Déplier le panneau' : 'Replier le panneau');
    view.invalidate();
    return available;
  };
  q<HTMLButtonElement>('[data-auto-collapse]').onclick = () => { prefs.collapsed = !prefs.collapsed; savePrefs(); applyLayout(); };
  const fitButton = q<HTMLButtonElement>('[data-auto-fit]');
  const applyFit = () => { fitButton.setAttribute('aria-pressed', String(prefs.fit)); view.setFit(prefs.fit); };
  fitButton.onclick = () => { prefs.fit = !prefs.fit; savePrefs(); applyFit(); };
  applyFit();
  const allButton = q<HTMLButtonElement>('[data-auto-all]');
  allButton.setAttribute('aria-pressed', String(prefs.all));
  allButton.onclick = () => {
    prefs.all = !prefs.all;
    savePrefs();
    allButton.setAttribute('aria-pressed', String(prefs.all));
    shownRoom = undefined;
    render();
  };
  const clampShare = (value: number) => Math.max(SHARE.min, Math.min(SHARE.max, value));
  const grip = q('[data-auto-resize]');
  grip.addEventListener('pointerdown', event => {
    if (prefs.collapsed) return;
    grip.setPointerCapture(event.pointerId);
    const startY = event.clientY;
    const startShare = prefs.share;
    const available = applyLayout();
    const move = (moveEvent: PointerEvent) => { prefs.share = clampShare(startShare + (startY - moveEvent.clientY) / available); applyLayout(); };
    grip.addEventListener('pointermove', move, { signal });
    grip.addEventListener('pointerup', () => { grip.removeEventListener('pointermove', move); savePrefs(); }, { once: true, signal });
  }, { signal });
  grip.addEventListener('keydown', event => {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    event.preventDefault();
    prefs.share = clampShare(prefs.share + (event.key === 'ArrowUp' ? 0.04 : -0.04));
    savePrefs();
    applyLayout();
  }, { signal });
  window.addEventListener('resize', () => { if (on) applyLayout(); }, { signal });
  const topWatch = new ResizeObserver(() => { if (on) applyLayout(); });
  const topBar = host.querySelector<HTMLElement>('.studio-top');
  if (topBar) topWatch.observe(topBar);

  // ---- Controls --------------------------------------------------------------------------------
  groupSelect.onchange = () => { choice = groupSelect.value; render(); };
  fromSelect.onchange = () => { const current = room(); fillConditions(); if (current) fillTargets(current); };
  whenSelect.onchange = () => { const current = room(); if (current) fillTargets(current); };
  toSelect.onchange = syncRule;
  linkButton.onclick = () => {
    const chosen = condition();
    const action = actions.find(item => item.key === toSelect.value);
    if (!chosen || !action) return report('Choisissez la source (« Quand »), puis l’action (« alors »).');
    const amount = (input: HTMLInputElement) => (timed && Number(input.value) > 0 ? Math.min(120, Math.max(0.1, Number(input.value))) : undefined);
    const since = amount(sinceInput), during = amount(duringInput);
    const high = Number(highInput.value), low = Number(lowInput.value);
    if (action.convert && !(Number.isFinite(high) && Number.isFinite(low) && highInput.value !== '' && lowInput.value !== '')) return report('Donnez les deux valeurs : celle quand la condition est vraie (« à »), et l’autre (« sinon »).');
    write(chosen.source, action, {
      negate: chosen.negate, mode: gateSelect.hidden ? 'replace' : gateSelect.value as RuleMode,
      ...(since ? { since } : {}), ...(during ? { during } : {}), ...(action.convert ? { value: { high, low } } : {}),
    });
  };
  timeButton.onclick = () => { timed = !timed; syncRule(); if (timed) sinceInput.focus(); };
  // A « Combiner » block picked in the graph changes its rule in place: same inputs, same wires.
  combineSelect.onchange = () => {
    const current = room();
    const picked = editor.selection;
    if (!current || !picked || !editor.editing || !isGate(picked.mechanism?.type)) return;
    const kind = combineSelect.value as GateKind;
    if (commit(switchGate(current, picked.id, kind), picked.id)) report(`« ${label(picked.id)} » est maintenant actif quand ${kind === 'and' ? 'toutes ses entrées le sont' : kind === 'or' ? 'au moins une de ses entrées l’est' : 'une seule de ses entrées l’est'}. Ses fils n’ont pas changé.`);
  };
  for (const button of paletteBar.querySelectorAll<HTMLButtonElement>('button')) button.onclick = () => openMenu(button);
  menu.onkeydown = event => {
    if (event.key === 'Escape') { event.stopPropagation(); return closeMenu(true); }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const items = [...menu.querySelectorAll<HTMLButtonElement>('button')];
    items[(items.indexOf(document.activeElement as HTMLButtonElement) + (event.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length]?.focus();
  };
  // A press anywhere else closes the menu (the press itself goes on: it may select a node).
  const outside = (event: PointerEvent) => {
    if (opened && !menu.contains(event.target as Node) && !paletteBar.contains(event.target as Node)) closeMenu();
  };
  document.addEventListener('pointerdown', outside, { capture: true, signal });
  cutButton.onclick = () => void cut();

  // Keys pressed on the graph come here before the 3D editor's own shortcuts.
  const hooks: PoseHooks = {
    offset: () => undefined,
    record: candidate => candidate,
    turn: () => false,
    key(event) {
      if (document.activeElement !== canvas || (event.key !== 'Delete' && event.key !== 'Backspace')) return false;
      return cut();
    },
  };

  function sync() {
    if (!on) return;
    const editing = editor.editing;
    const mode = editing ? 'edit' : 'test';
    if (shell.dataset.automate !== mode) {
      // Back from a test: its speed and its forced signals end with it.
      if (shell.dataset.automate === 'test') tools.leave();
      shell.dataset.automate = mode;
      applyLayout();
      if (editing) editor.setPose(hooks);
      else tools.enter();
      report(editing ? '' : 'Le niveau joue : les fils allumés portent un signal. Cliquez un nœud pour le commander (⚑ : forcé), « Lancer… » fait partir une animation. « Éditer » revient à l’atelier.');
    }
    clearInterval(poll);
    // The values follow the game four times a second; the graph is redrawn only when one changed.
    poll = editing ? 0 : window.setInterval(() => { if (lab.session().world.room !== shownRoom) render(); else { watch(); tools.refresh(); } }, 250);
    render();
  }
  const stopWatching = editor.onChange(() => sync());
  const modeWatch = new MutationObserver(() => sync());
  modeWatch.observe(host.querySelector('[data-edit-mode]')!, { attributes: true, attributeFilter: ['aria-pressed'] });

  async function setOn(value: boolean) {
    if (value === on) return;
    if (value) {
      if (!editor.editing) await editor.edit();
      on = true;
      toggle.setAttribute('aria-pressed', 'true');
      dock.hidden = false;
      // The catalogue belongs to « Construire »: the tree stays, to pick objects by name.
      leftBefore = host.querySelector<HTMLElement>('[data-left-tab][aria-selected="true"]');
      host.querySelector<HTMLElement>('[data-left-tab="tree"]')?.click();
      shownRoom = undefined;
      wasEditing = undefined;
      sync();
      applyLayout();
      const links = full.edges.length;
      report(links ? 'Atelier « Automatiser » : tirez un fil d’une sortie (à droite d’un nœud) vers une entrée, ou utilisez « Quand… alors… ». Un clic sur un nœud le sélectionne dans la vue.'
        : 'Atelier « Automatiser » : rien n’est encore relié. Choisissez une source après « Quand », ce qu’elle commande après « alors », puis « Relier » — ou tirez un fil d’un nœud à l’autre.');
      return;
    }
    on = false;
    clearInterval(poll);
    poll = 0;
    const session = lab.session();
    if (editor.editing) editor.setPose(undefined);
    else {
      tools.leave();
      // The game goes on once the atelier is closed: a pause set here would freeze it for good.
      session.setPaused(false);
    }
    toggle.setAttribute('aria-pressed', 'false');
    dock.hidden = true;
    delete shell.dataset.automate;
    for (const name of ['--auto-dock', '--auto-view', '--auto-all']) shell.style.removeProperty(name);
    if (leftBefore?.isConnected && leftBefore.dataset.leftTab !== 'animations') leftBefore.click();
    leftBefore = null;
  }

  return {
    get on() { return on; },
    /** Turns the atelier on or off (the header segment « Automatiser »). */
    toggle: () => setOn(!on),
    setOn,
    dispose() {
      void setOn(false);
      stopWatching();
      modeWatch.disconnect();
      topWatch.disconnect();
      view.dispose();
      lifetime.abort();
      dock.replaceChildren();
    },
  };
}
