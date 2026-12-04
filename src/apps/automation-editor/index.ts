import './automation-editor.css';
import { logicMechanisms } from '../../content/asset-kit';
import { createPiece } from '../../content/pieces';
import type { Entity, Room } from '../../content/room';
import { combine, connect, disconnect, inputName, refusal, wireText, wiringGraph, type WiringGraph } from '../../content/wiring-graph';
import type { PoseHooks, mountSandboxEditor } from '../sandbox-editor';
import type { startSession } from '../session';
import { signalText } from '../signal-text';
import { icon } from '../icons';
import { GraphView, type LiveValues } from './graph-view';

type Editor = ReturnType<typeof mountSandboxEditor>;
type Session = ReturnType<typeof startSession>;

/** What the Lab gives the atelier « Automatiser »: its editor and its running session. */
export interface AutomationEditorHost {
  readonly host: HTMLElement;
  readonly editor: Editor;
  session(): Session;
}
export type AutomationEditor = ReturnType<typeof mountAutomationEditor>;

interface Prefs { share: number; collapsed: boolean; fit: boolean }
const PREFS_KEY = 'agi-r.automation-editor.v1';
const SHARE = { min: 0.3, max: 0.78, fallback: 0.58 } as const;
const VIEW_MIN = 200;
const DOCK_MIN = 180;

const markup = `
  <div class="auto-grip" data-auto-resize role="separator" aria-orientation="horizontal" tabindex="0" aria-label="Hauteur du graphe (flèches haut et bas)" title="Glisser pour régler la hauteur du graphe"></div>
  <div class="auto-bar">
    <label class="auto-field">Énigme <select data-auto-group title="Montrer tout le câblage, une seule énigme (des objets reliés entre eux), ou ce qui n’est relié à rien"></select></label>
    <span class="auto-rule" data-auto-rule role="group" aria-label="Relier par une règle">
      <label class="auto-field">Quand <select data-auto-from title="La source : un capteur, un bouton, un bloc logique"></select></label>
      <label class="auto-field">alors <select data-auto-to title="Ce qu’elle commande : une entrée d’un actionneur ou d’un bloc logique"></select></label>
      <select data-auto-gate aria-label="Avec ce qui commande déjà cette entrée" title="Cette entrée est déjà commandée : les deux à la fois (ET), l’un ou l’autre (OU), ou à la place" hidden>
        <option value="and">ET ce qui la commande déjà</option><option value="or">OU ce qui la commande déjà</option><option value="replace">à la place</option>
      </select>
      <button type="button" class="primary" data-auto-link title="Crée le fil (et la porte ET ou OU, en coulisses, s’il en faut une)">Relier</button>
    </span>
    <select data-auto-add aria-label="Ajouter un bloc logique" title="Ajouter un bloc logique : il naît en coulisses, calculé mais jamais dessiné en jeu"></select>
    <button type="button" class="has-icon" data-auto-cut disabled title="Couper le fil sélectionné (Suppr)">${icon('chainOff')}<span>Couper le fil</span></button>
    <span class="auto-spring"></span>
    <button type="button" class="has-icon" data-auto-fit aria-pressed="false" aria-label="Ajuster à la largeur" title="Ajuster le graphe à la largeur du panneau">${icon('fit')}</button>
    <button type="button" class="has-icon" data-auto-collapse aria-pressed="false" aria-label="Replier le panneau" title="Replier ou déplier le panneau">${icon('down')}</button>
  </div>
  <div class="auto-body"><canvas class="auto-graph" data-auto-graph tabindex="0" aria-label="Graphe du câblage : capteurs à gauche, logique au milieu, actionneurs à droite. La barre « Quand… alors… » relie au clavier."></canvas>
    <p class="auto-empty" data-auto-empty hidden></p></div>
  <p class="auto-status"><span data-auto-message role="status"></span><span class="auto-count" data-auto-count></span></p>`;

function loadPrefs(): Prefs {
  const prefs: Prefs = { share: SHARE.fallback, collapsed: false, fit: false };
  try {
    const stored = JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}') as Partial<Prefs>;
    if (typeof stored.share === 'number') prefs.share = Math.max(SHARE.min, Math.min(SHARE.max, stored.share));
    prefs.collapsed = stored.collapsed === true;
    prefs.fit = stored.fit === true;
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
  const toSelect = q<HTMLSelectElement>('[data-auto-to]');
  const gateSelect = q<HTMLSelectElement>('[data-auto-gate]');
  const linkButton = q<HTMLButtonElement>('[data-auto-link]');
  const addSelect = q<HTMLSelectElement>('[data-auto-add]');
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
        report(`Fil « ${wireText(current, edge)} » sélectionné : « Couper le fil » ou Suppr le retire.`);
      }
    },
    connect(from, to, input) { link(from, to, input, 'replace'); },
    refusal: (from, to, input) => { const current = room(); return current ? refusal(current, from, to, input) : 'Aucune salle.'; },
    hint: report,
  }, signal);

  // ---- Changes: all of them ordinary changes of the room, one undo step each -------------------
  function link(from: string, to: string, input: string, mode: 'replace' | 'and' | 'or') {
    const current = room();
    if (!current || !editor.editing) return;
    const why = refusal(current, from, to, input);
    if (why) return report(why);
    const before = current.links.find(item => item.to === to && item.input === input);
    if (before?.from === from) return report('Ce fil existe déjà.');
    const target = entity(to)!;
    if (before && mode !== 'replace') {
      const piece = createPiece(current, mode, Number((target.position[0] + 0.3).toFixed(2)), Number((target.position[2] + 0.3).toFixed(2)));
      const gate = { ...piece, label: `${label(before.from)} ${mode === 'and' ? 'ET' : 'OU'} ${label(from)}`.slice(0, 80), backstage: true } as Entity;
      if (editor.commit(combine(current, from, to, input, gate), to)) {
        editor.setHidden([gate.id], true);
        report(`« ${target.label} » attend maintenant « ${label(before.from)} » ${mode === 'and' ? 'et' : 'ou'} « ${label(from)} » : une porte ${mode === 'and' ? 'ET' : 'OU'} a été ajoutée en coulisses (Ctrl+Z pour revenir).`);
      }
      return;
    }
    if (editor.commit(connect(current, from, to, input), to)) {
      const port = input === 'in' ? '' : ` (${inputName(input)})`;
      report(before ? `« ${label(from)} » commande « ${target.label} »${port}, à la place de « ${label(before.from)} » (Ctrl+Z pour revenir).` : `« ${label(from)} » commande « ${target.label} »${port}.`);
    }
  }
  function cut() {
    const edge = view.wire;
    const current = room();
    if (!edge || !current || !editor.editing) return false;
    const text = wireText(current, edge);
    if (editor.commit(disconnect(current, edge.to, edge.input))) {
      view.selectWire(undefined);
      cutButton.disabled = true;
      report(`Fil « ${text} » coupé (Ctrl+Z pour revenir).`);
    }
    return true;
  }
  function addBlock(kind: string) {
    const current = room();
    if (!current || !editor.editing) return;
    const near = editor.selection?.position ?? current.spawn;
    const piece = createPiece(current, kind, Number((near[0] + 0.3).toFixed(2)), Number((near[2] + 0.3).toFixed(2)));
    const block = { ...piece, backstage: true } as Entity;
    if (!editor.commit({ ...current, entities: [...current.entities, block] }, block.id)) return;
    if (choice !== 'all' && choice !== 'free') choice = 'all';
    render();
    view.select(block.id, true);
    report(`« ${block.label} » ajouté en coulisses, dans « Non reliés » : tirez un fil vers ses entrées, puis de sa sortie. Ses réglages sont à droite.`);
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
  /** A node pressed while the level plays: a yes/no output is forced the other way, a second press releases it. */
  function press(id: string | undefined) {
    if (!id) return;
    const world = lab.session().world;
    const value = world.signalValue(id);
    if (world.forcedSignals.has(id)) {
      world.force(id, undefined);
      report(`« ${label(id)} » relâché : il suit de nouveau le jeu.`);
    } else if (typeof value === 'boolean') {
      world.force(id, !value);
      report(`« ${label(id)} » forcé à ${!value ? 'oui' : 'non'} (⚑) : un second clic le relâche. Rien n’est enregistré dans la salle.`);
    } else report(value === undefined ? `« ${label(id)} » n’émet pas de signal : il reçoit.` : `« ${label(id)} » émet un nombre : il ne se force pas d’un clic.`);
    watch();
  }
  function watch() {
    const key = full.nodes.map(node => `${String(lab.session().world.signalValue(node.id))}${live.forced(node.id) ? '!' : ''}`).join('|');
    if (key === liveKey) return;
    liveKey = key;
    view.setLive(live);
  }

  // ---- Showing ---------------------------------------------------------------------------------
  const option = (text: string, value: string, disabled = false) => { const item = new Option(text, value); item.disabled = disabled; return item; };
  function fillRule(current: Room) {
    const kept = fromSelect.value;
    const sources = full.nodes.filter(node => node.output);
    fromSelect.replaceChildren(option(sources.length ? 'Choisir une source…' : 'Aucune source', ''), ...sources.map(node => option(node.label, node.id)));
    const chosen = editor.selection?.id;
    // The selection proposes itself as the source; a choice already made is kept.
    fromSelect.value = sources.some(node => node.id === kept) ? kept : sources.some(node => node.id === chosen) ? chosen! : '';
    fillTargets(current);
  }
  function fillTargets(current: Room) {
    const from = fromSelect.value;
    const kept = toSelect.value;
    const targets = from ? full.nodes.flatMap(node => node.inputs.filter(input => !refusal(current, from, node.id, input.name) && input.from !== from).map(input => ({ node, input }))) : [];
    toSelect.replaceChildren(option(!from ? '…' : targets.length ? 'Choisir ce qu’elle commande…' : 'Aucune entrée compatible', ''), ...targets.map(({ node, input }) =>
      option(`${node.label}${input.name === 'in' ? '' : ` (${inputName(input.name)})`}${input.from ? ` — déjà : ${label(input.from)}` : ''}`, `${node.id}/${input.name}`)));
    toSelect.disabled = !targets.length;
    if ([...toSelect.options].some(item => item.value === kept)) toSelect.value = kept;
    syncRule();
  }
  function syncRule() {
    const [to, input] = toSelect.value.split('/');
    const target = to && input ? full.nodes.find(node => node.id === to)?.inputs.find(item => item.name === input) : undefined;
    // Two yes/no sources on one input: both, either, or the new one alone.
    gateSelect.hidden = !(target?.from && target.type === 'boolean');
    linkButton.disabled = !target || !editor.editing;
    linkButton.textContent = target?.from && gateSelect.hidden ? 'Remplacer' : 'Relier';
  }
  function fillBlocks(current: Room) {
    const kinds = logicMechanisms.flatMap(kind => {
      // The blocks of an animation are made from the animation itself (atelier « Animer »).
      if (kind.startsWith('animation')) return [];
      try { return [[kind, createPiece(current, kind).label] as const]; } catch { return []; }
    });
    addSelect.replaceChildren(option('+ Bloc logique…', ''), ...kinds.map(([kind, name]) => option(name, kind)));
  }

  function render() {
    const current = room();
    const editing = editor.editing;
    if (!current) return;
    if (current !== shownRoom || editing !== wasEditing || choice !== shownChoice) {
      full = wiringGraph(current);
      if (choice !== 'all' && !full.groups.some(group => group.id === choice)) choice = 'all';
      const puzzles = full.groups.filter(group => group.id !== 'free');
      groupSelect.replaceChildren(option(`Tout (${puzzles.length} énigme${puzzles.length > 1 ? 's' : ''})`, 'all'), ...full.groups.map(group => option(`${group.label} (${group.nodes.length})`, group.id)));
      groupSelect.value = choice;
      view.set(choice === 'all' ? full : wiringGraph(current, choice), editing);
      fillRule(current);
      if (current.entities !== shownRoom?.entities) fillBlocks(current);
      count.textContent = `${full.nodes.length} nœud${full.nodes.length > 1 ? 's' : ''} · ${full.edges.length} fil${full.edges.length > 1 ? 's' : ''}`;
      empty.hidden = full.nodes.length > 0;
      empty.textContent = full.nodes.length ? '' : 'Cette salle n’a encore ni capteur ni actionneur. Posez-en depuis « Construire » (interrupteur, plaque, porte, lampe…) : ils apparaîtront ici, prêts à être reliés.';
      shownRoom = current;
      shownChoice = choice;
      wasEditing = editing;
      liveKey = '';
    }
    for (const control of [fromSelect, addSelect]) control.disabled = !editing;
    if (!editing) { toSelect.disabled = true; cutButton.disabled = true; }
    q('[data-auto-rule]').hidden = addSelect.hidden = cutButton.hidden = !editing;
    syncRule();
    const chosen = editing ? editor.selection?.id : undefined;
    // A selection made in the 3D view or in the tree shows where it stands in the graph.
    if (chosen && choice !== 'all' && !full.groups.find(group => group.id === choice)?.nodes.includes(chosen) && full.nodes.some(node => node.id === chosen)) {
      choice = 'all';
      return render();
    }
    view.select(chosen, true);
    if (editing) view.setLive(undefined);
    else watch();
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
  fromSelect.onchange = () => { const current = room(); if (current) fillTargets(current); };
  toSelect.onchange = syncRule;
  linkButton.onclick = () => {
    const [to, input] = toSelect.value.split('/');
    if (!fromSelect.value || !to || !input) return report('Choisissez la source (« Quand »), puis ce qu’elle commande (« alors »).');
    link(fromSelect.value, to, input, gateSelect.hidden ? 'replace' : gateSelect.value as 'replace' | 'and' | 'or');
  };
  addSelect.onchange = () => { const kind = addSelect.value; addSelect.value = ''; if (kind) addBlock(kind); };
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
      shell.dataset.automate = mode;
      applyLayout();
      if (editing) editor.setPose(hooks);
      report(editing ? '' : 'Le niveau joue : les fils allumés portent un signal. Cliquez un capteur pour le forcer (⚑), recliquez pour le relâcher. « Éditer » revient à l’atelier.');
    }
    clearInterval(poll);
    // The values follow the game four times a second; the graph is redrawn only when one changed.
    poll = editing ? 0 : window.setInterval(() => { if (lab.session().world.room !== shownRoom) render(); else watch(); }, 250);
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
    else for (const key of [...session.world.forcedSignals.keys()]) session.world.force(key, undefined);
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
