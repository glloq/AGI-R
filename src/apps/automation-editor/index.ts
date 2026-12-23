import { foldMontage, montageView } from './boundary';
import { testSnapshot } from './test-snapshot';
import { reviewCopy, showBoundary } from './boundary-dialog';
import { levelPaletteFields } from '../palette-fields';
import './automation-editor.css';
import { ROOM_LIMITS, type Entity, type Room } from '../../content/room';
import { disconnect, findNodes, refusal, wireText, wiringGraph, type WiringGraph } from '../../content/wiring-graph';
import { mechanismNames } from '../../content/inspector-profile';
import { copiedLogic, copiedLogicText, withCopiedLogic } from '../../content/logic-copy';
import { duplicateMontage, removeBlocks, type Duplicated } from '../../content/wiring-copy';
import { isGate, isLogicBlock, palette, paletteBlocks, placeBlock, placement, removeBlock, switchGate, type GateKind, type PaletteBlock, type PaletteTarget } from '../../content/wiring-palette';
import { nodeHelp } from '../../content/wiring-walk';
import type { Sentence } from '../../content/wiring-reading';
import { ruleText, writeRule, type Rule } from '../../content/wiring-rules';
import { readStack } from '../../content/wiring-stack';
import { rewriteStack, STACK_KEY, writeStack } from '../../content/wiring-stack-write';
import type { PoseHooks, mountSandboxEditor } from '../sandbox-editor';
import type { startSession } from '../session';
import { signalText } from '../signal-text';
import { icon } from '../icons';
import { markSvg } from './family-marks';
import { mountGraphGestures } from './graph-gestures';
import { GraphView, ZOOM, type DropTarget, type LiveValues } from './graph-view';
import { mountRuleBar } from './rule-bar';
import { mountStackEditor } from './stack-editor';
import { mountRulesView } from './rules-view';
import { mountTestTools } from './test-tools';
import { mountReactionsPanel } from './reactions-panel';
import { mountViewMenu } from './view-menu';
import { presentationIndex } from './presentation-index';
import { isMachine, machineSettings } from '../machine-settings';
import '../machine-settings.css';
import { cycleClipId, motionCycle } from '../../content/motion-cycle';
import { mountMixed } from './mixed-view';
import { mountLogicSummary } from './logic-sommaire';
import { confirmWire } from './confirm-wire';
import { mountLogicIndex } from './logic-index';
import type { LogicOpen } from '../../content/level-logic';
import type { Reaction } from '../../content/reactions';
import { roomPreview } from './room-preview';
import { mountAbilities } from './abilities-panel';

type Editor = ReturnType<typeof mountSandboxEditor>;
type Session = ReturnType<typeof startSession>;

/** What the Lab gives the atelier « Orchestrer »: its editor and its running session. */
export interface AutomationEditorHost {
  readonly host: HTMLElement;
  readonly editor: Editor;
  session(): Session;
  /** Leaves for the mode « Animer », on this animation when one is named. */
  animate(clip?: string): void;
  /** Leaves for the page « ZIA », on the terminal driven by this object (docs/62, PM-1). */
  terminal?(entity: string): void;
  /** A dialogue of ZIA's tab (DG-1), opened there. */
  dialogue?(id: string): void;
  /** The sounds the sequences play, in « Sons » (docs/140, LIENS-10). */
  scriptedSounds?(): void;
  /** The words ZIA listens to, in her tab (docs/140). */
  keywords?(): void;
  /** Opens the objectives of the level (« Réglages du niveau »). */
  objectives?(): void;
}
export type AutomationEditor = ReturnType<typeof mountAutomationEditor>;

/** `view`: « Réactions » (docs/45) or « Câblage avancé » (the graph); absent until the author chose one. */
type View = 'reactions' | 'wiring' | 'mixed';
/** `share`: the panel's part of the height for the graph; `rxShare` for « Réactions », where the card needs more. */
interface Prefs { share: number; rxShare: number; collapsed: boolean; wide: boolean; fit: boolean; all: boolean; big: boolean; zoom: number; view?: Exclude<View, 'mixed'>; classic?: boolean; left?: 'logic' | 'tree' | 'abilities' }
const PREFS_KEY = 'agi-r.automation-editor.v1';
/** Narrower than this, the dock takes the width under the settings whatever the choice (q. 580). */
const WIDE_BELOW = 1280;
const SHARE = { min: 0.3, max: 0.78, fallback: 0.58, reactions: 0.66 } as const;
const VIEW_MIN = 200;
/** « Graphe en grand »: the 3D view is a thumbnail, and the graph keeps most of the height while the level plays. */
const BIG = { view: 110, test: 0.62 } as const;
const DOCK_MIN = 180;

const markup = `
  <div class="auto-grip" data-auto-resize role="separator" aria-orientation="horizontal" tabindex="0" aria-label="Hauteur du panneau (flèches haut et bas, Début et Fin)" title="Glisser pour régler la hauteur du panneau"></div>
  <div class="auto-head">
    <button type="button" data-auto-back aria-label="Retour à la vue précédente" title="Retour à la vue précédente" disabled>←</button>
    <span class="auto-views" role="tablist" aria-label="Vue de l’atelier">
      <button type="button" role="tab" data-auto-view="mixed" aria-selected="false" title="Graphe de toute la logique du niveau : objets, réactions, fils, mémoires, messages">Graphe</button>
      <button type="button" role="tab" data-auto-view="reactions" aria-selected="false" hidden title="Réactions : « Quand… seulement si… faire… », écrites comme une liste d’actions, et les mémoires de la salle">Réactions</button>
      <button type="button" role="tab" data-auto-view="wiring" aria-selected="false" hidden title="Câblage avancé : le circuit des signaux en graphe (fils, blocs logiques, règles en phrase)">Câblage avancé</button>
    </span>
    <span class="auto-spring"></span>
    <button type="button" data-auto-snapshot hidden title="Lire les objectifs, commandes, capacités et forçages du test">Bilan</button>
    <button type="button" data-auto-focus aria-pressed="false" title="Focus · agrandir la zone de travail et masquer les colonnes temporairement">Focus</button>
    <button type="button" class="has-icon" data-auto-wide aria-pressed="false" aria-label="Élargir le panneau" title="Élargir : le panneau passe aussi sous les réglages (les réglages raccourcissent). Sinon, trois colonnes : liste, travail, réglages sur toute la hauteur">${icon('panelRight')}</button>
    <button type="button" class="has-icon" data-auto-big aria-pressed="false" aria-label="Atelier en grand" title="Atelier en grand : la vue 3D devient une vignette, et le panneau garde la hauteur pendant le test">${icon('scale')}</button>
    <button type="button" class="has-icon" data-auto-collapse aria-pressed="false" aria-label="Replier le panneau" title="Replier ou déplier le panneau">${icon('down')}</button>
  </div>
  <div class="auto-bar">
    <button type="button" data-auto-fold hidden>Replier</button>
    <button type="button" data-auto-unisolate hidden>Quitter le montage</button>
    <label class="auto-field" data-wiring-only>Énigme <select data-auto-group title="Montrer tout le câblage, une seule énigme (des objets reliés entre eux), ou ce qui n’est relié à rien"></select></label>
    <span class="auto-rule" data-wiring-only data-auto-rule role="group" aria-label="Relier par une règle"></span>
    <span class="auto-test" data-auto-test role="group" aria-label="Commandes du test" hidden></span>
    <span class="auto-palette" data-wiring-only data-auto-palette role="toolbar" aria-label="Blocs à poser entre une action et une réaction">
      ${palette.map(family => `<button type="button" data-auto-family="${family.id}" aria-haspopup="menu" aria-expanded="false" title="${family.label} : ${family.hint.toLowerCase()}. Le bloc s’insère sur le fil sélectionné, ou se branche à la sortie du nœud sélectionné">${markSvg(family.id)}${family.label}</button>`).join('')}
      <button type="button" class="has-icon" data-auto-family="" aria-haspopup="menu" aria-expanded="false" aria-label="Ajouter un bloc" title="Ajouter un bloc logique : conditions, mémoire, temps, nombres">${icon('plus')}<span>Bloc</span></button>
    </span>
    <div class="auto-menu" data-wiring-only data-auto-menu role="menu" aria-label="Blocs" hidden></div>
    <select data-wiring-only data-auto-combine aria-label="Ce bloc est actif quand" title="Ce bloc « Combiner » est actif quand : toutes ses entrées, au moins une, au moins deux ou trois, ou une seule" hidden>
      <option value="and">Toutes (ET)</option><option value="or">Au moins une (OU)</option><option value="or:2">Au moins 2</option><option value="or:3">Au moins 3</option><option value="xor">Une seule</option>
    </select>
    <button type="button" class="has-icon" data-wiring-only data-auto-cut disabled title="Couper le fil sélectionné (Suppr)">${icon('chainOff')}<span>Couper le fil</span></button>
    <button type="button" class="has-icon" data-wiring-only data-auto-copy disabled aria-label="Dupliquer" title="Dupliquer les nœuds sélectionnés avec leurs fils (Ctrl+D). Maj+clic sélectionne plusieurs nœuds, Maj+glisser les encadre">${icon('copy')}</button>
    <span class="auto-spring"></span>
    <button type="button" class="has-icon" data-wiring-only data-auto-why aria-pressed="false" aria-label="Pourquoi ce nœud ?" title="Pourquoi ce nœud ? Cliquez ensuite un nœud du graphe : son état est expliqué, et tant que ce bouton est enfoncé un clic ne force rien" hidden>${icon('help')}</button>
    <button type="button" data-wiring-only data-auto-read aria-pressed="false" title="Relire le câblage en phrases, énigme par énigme ; ce qui semble inachevé est en tête">Règles<b data-auto-warnings hidden></b></button>
    <button type="button" class="has-icon" data-wiring-only data-auto-all aria-pressed="false" aria-label="Toutes les entrées" title="Montrer toutes les entrées des nœuds, y compris les commandes rarement reliées d’une animation (pause, sens inverse, vitesse…)">${icon('sliders')}</button>
    <button type="button" class="has-icon" data-wiring-only data-auto-fit aria-pressed="false" aria-label="Ajuster à la largeur" title="Ajuster le graphe à la largeur du panneau">${icon('fit')}</button>
  </div>
  <div class="auto-body"><section data-auto-mixed aria-label="Synthèse du niveau"></section><div class="auto-reactions" data-auto-reactions data-reactions-only></div><canvas class="auto-graph" data-wiring-only data-auto-graph tabindex="0" aria-label="Graphe du câblage : capteurs à gauche, logique au milieu, actionneurs à droite. Port rond pour oui ou non, carré pour un nombre. La barre « Quand… alors… » relie au clavier. Au clavier : les flèches vont de nœud en nœud (avec Maj, elles ajoutent à la sélection), Entrée parcourt les fils du nœud, L tire un fil vers une entrée choisie aux flèches, F2 renomme, la touche Menu ou Maj+F10 liste ce qui peut se faire. Touches + et − pour zoomer, 0 pour revenir à 100 %. Ctrl+D duplique la sélection avec ses fils."></canvas>
    <p class="auto-empty" data-wiring-only data-auto-empty hidden></p>
    <div class="auto-rules" data-wiring-only data-auto-rules aria-label="Règles de la salle, en phrases" hidden></div>
    <div class="auto-stack" data-wiring-only data-auto-stack role="region" aria-label="Suite d’actions" hidden></div>
    <div class="auto-why" data-wiring-only data-auto-why-box role="region" aria-label="Pourquoi ?" hidden><button type="button" class="auto-drop" data-auto-why-close aria-label="Fermer">×</button><div data-auto-why-body></div></div></div>
  <p class="auto-status"><span data-auto-message role="status"></span>
    <span class="auto-tools" data-wiring-only data-auto-tools role="group" aria-label="Chercher un nœud et zoomer"> <input type="search" data-auto-find placeholder="Chercher…" aria-label="Chercher un nœud (Ctrl+F)" title="Chercher un nœud par son nom, son réglage ou son type (Ctrl+F). Entrée : le suivant ; Maj+Entrée : le précédent ; Échap : effacer"> <span data-auto-found role="status"></span> <button type="button" data-auto-zoom="out" aria-label="Dézoomer" title="Dézoomer (Ctrl + molette, ou touche − sur le graphe)">−</button> <button type="button" data-auto-zoom="reset" title="Taille du dessin. Un clic revient à 100 % (touche 0 sur le graphe)">100 %</button> <button type="button" data-auto-zoom="in" aria-label="Zoomer" title="Zoomer (Ctrl + molette, ou touche + sur le graphe)">+</button> </span>
    <span class="auto-count" data-auto-count title="Une salle contient au plus ${ROOM_LIMITS.entities} objets et ${ROOM_LIMITS.links} fils, blocs en coulisses compris"></span></p>`;

function loadPrefs(): Prefs {
  const prefs: Prefs = { share: SHARE.fallback, rxShare: SHARE.reactions, collapsed: false, wide: false, fit: false, all: false, big: false, zoom: 1 };
  try {
    const stored = JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}') as Partial<Prefs>;
    if (typeof stored.share === 'number') prefs.share = Math.max(SHARE.min, Math.min(SHARE.max, stored.share));
    if (typeof stored.rxShare === 'number') prefs.rxShare = Math.max(SHARE.min, Math.min(SHARE.max, stored.rxShare));
    prefs.collapsed = stored.collapsed === true;
    prefs.fit = stored.fit === true;
    prefs.all = stored.all === true;
    prefs.big = stored.big === true;
    prefs.wide = stored.wide === true;
    if (typeof stored.zoom === 'number' && Number.isFinite(stored.zoom)) prefs.zoom = Math.max(ZOOM.min, Math.min(ZOOM.max, stored.zoom));
    if (stored.view === 'reactions' || stored.view === 'wiring') prefs.view = stored.view;
    if (stored.classic === true) prefs.classic = true;
    if (stored.left === 'logic' || stored.left === 'tree' || stored.left === 'abilities') prefs.left = stored.left;
  } catch { /* Private browsing or a damaged entry: the default layout. */ }
  return prefs;
}

/**
 * Atelier « Orchestrer » of the Studio (docs/41 § 5): the wiring of the room as a graph. Same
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
  const combineSelect = q<HTMLSelectElement>('[data-auto-combine]');
  const readButton = q<HTMLButtonElement>('[data-auto-read]');
  const whyButton = q<HTMLButtonElement>('[data-auto-why]');
  const whyBox = q('[data-auto-why-box]');
  const paletteBar = q('[data-auto-palette]');
  const menu = q('[data-auto-menu]');
  const cutButton = q<HTMLButtonElement>('[data-auto-cut]');
  const copyButton = q<HTMLButtonElement>('[data-auto-copy]');
  const canvas = q<HTMLCanvasElement>('[data-auto-graph]');
  const findInput = q<HTMLInputElement>('[data-auto-find]');
  const foundText = q('[data-auto-found]');
  const zoomLabel = q<HTMLButtonElement>('[data-auto-zoom="reset"]');
  const fitButton = q<HTMLButtonElement>('[data-auto-fit]');
  const lifetime = new AbortController();
  const { signal } = lifetime;
  const prefs = loadPrefs();
  const savePrefs = () => { try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch { /* The panel still works, with its default layout next time. */ } };

  let on = false;
  let choice = 'all';
  let full: WiringGraph = wiringGraph({ entities: [], links: [] });
  /** The graph drawn: `full`, or one puzzle of it. */
  let shown = full;
  const leaveMontage = q<HTMLButtonElement>('[data-auto-unisolate]');
  const fold = q<HTMLButtonElement>('[data-auto-fold]');
  fold.onclick = () => {
    if (!isolation) return;
    const previous = isolation.detail;
    if (previous) delete isolation.detail;
    else isolation.detail = view.snapshot();
    shownRoom = undefined;
    render();
    if (previous) view.restore(previous);
    canvas.focus();
  };
  let isolation: { detail?: ReturnType<GraphView['snapshot']>; ids: readonly string[]; framing: ReturnType<GraphView['snapshot']> } | undefined;
  function endIsolation(restore: boolean) {
    const previous = isolation;
    if (!previous) return;
    isolation = undefined;
    shownRoom = undefined;
    render();
    if (restore) {
      view.restore(previous.framing);
      canvas.focus();
    }
  }
  leaveMontage.onclick = () => endIsolation(true);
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
  /** The animation a block commands or reads. */
  const clipId = (id: string) => {
    const mechanism = entity(id)?.mechanism;
    return mechanism?.type === 'animation' || mechanism?.type === 'animation-state' || mechanism?.type === 'animation-value' ? mechanism.clip : undefined;
  };
  /** The nodes of the graph that are selected, the active one first (docs/44, B13). */
  const picked = () => (editor.editing ? editor.selectedIds.filter(id => full.nodes.some(node => node.id === id)) : []);
  const blocksAmong = (ids: readonly string[]) => ids.filter(id => { const item = entity(id); return item !== undefined && isLogicBlock(item); });
  /** Says what a multiple selection is good for, where the author looks. */
  function tellPicked() {
    const ids = picked();
    if (ids.length < 2) return report(ids.length ? `« ${label(ids[0]!)} » reste sélectionné. Maj+clic en ajoute d’autres ; Ctrl+D le duplique avec ses fils.` : 'Plus rien n’est sélectionné.');
    const blocks = blocksAmong(ids).length;
    report(`${ids.length} nœuds sélectionnés : Ctrl+D les duplique avec leurs fils${blocks ? ` ; Suppr retire ${blocks > 1 ? `les ${blocks} blocs logiques` : 'le bloc logique'}` : ''}. Maj+clic ajoute ou retire un nœud, Maj+glisser encadre.`);
  }

  /** A node picked in the graph, by a click or from the keyboard (undefined: the background). */
  function pickNode(id: string | undefined, add = false) {
    view.selectWire(undefined);
    if (id && add) {
      // Maj or Ctrl: the node joins the selection, or leaves it; the last one added is the active one.
      editor.toggle(id);
      syncCut();
      return tellPicked();
    }
    editor.select(id);
    syncCut();
    const at = id ? entity(id)?.position : undefined;
    // The small view looks at what was picked in the graph.
    if (at) lab.session().edit.focus([at[0], at[1], at[2]]);
  }
  /** A wire picked in the graph, by a click or from the keyboard. */
  function pickWire(edge: DropTarget['edge']) {
    if (!editor.editing) return;
    view.selectWire(edge);
    const current = room();
    if (edge && current) {
      // Nothing selected in the room: « Suppr » then cuts the wire, not an object.
      editor.select(undefined);
      report(`Fil sélectionné — ${ruleText(current, edge)}. Suppr le coupe${rules.sentence(edge) ? ' ; Entrée ouvre sa règle pour la modifier' : ''}.`);
    }
    syncCut();
  }
  const view = new GraphView(canvas, {
    node(id, add) {
      if (!editor.editing) return press(id);
      pickNode(id, add);
    },
    wire: pickWire,
    menu: (target, x, y) => gestures.openMenu(target, x, y),
    rename: id => gestures.rename(id),
    describe(id) {
      const node = full.nodes.find(item => item.id === id);
      return node ? `${nodeHelp(node, mechanismNames[node.type])}${editor.editing ? ' — clic droit : ce qui peut se faire.' : ''}` : '';
    },
    frame(ids) {
      if (!editor.editing) return;
      if (!ids.length) return report('Aucun nœud dans le cadre : la sélection n’a pas changé.');
      view.selectWire(undefined);
      // Added in one go: the active node stays the active one, and the editor refreshes once.
      const had = editor.selectedIds;
      editor.selectGroup([...had, ...ids.filter(id => !had.includes(id))]);
      syncCut();
      tellPicked();
    },
    connect(from, to, input) { wire(from, to, input); },
    refusal: (from, to, input) => { const current = room(); return current ? refusal(current, from, to, input) : 'Aucune salle.'; },
    hint: report,
    scaled(scale, fit) {
      zoomLabel.textContent = `${Math.round(scale * 100)} %`;
      if (fit === prefs.fit && (fit || scale === prefs.zoom)) return;
      // A zoom chosen by hand leaves « Ajuster »; both are kept for the next visit.
      prefs.fit = fit;
      if (!fit) prefs.zoom = scale;
      savePrefs();
      fitButton.setAttribute('aria-pressed', String(fit));
    },
  }, signal);

  // ---- Changes: all of them ordinary changes of the room, one undo step each -------------------
  /** Commits a change of the room; a change the validation refuses says why here, where the author looks. */
  function commit(candidate: Room, select?: string) {
    if (select === undefined ? editor.commit(candidate) : editor.commit(candidate, select)) return true;
    report(`Refusé — ${host.querySelector('[data-edit-message]')?.textContent || 'la salle ne serait plus valide.'}`);
    return false;
  }
  /** Writes a rule: the links and the backstage blocks it needs, as one undo step. */
  function write(rule: Rule) {
    const current = room();
    if (!current || !editor.editing) return false;
    // « alors une suite d’actions… » (docs/44, A13): the steps typed in the panel are written with the rule.
    const stacked = [...rule.steps, ...(rule.otherwise ?? [])].some(step => step.action.key === STACK_KEY);
    const stack = stacked ? stackPanel.read() : undefined;
    if (typeof stack === 'string') { report(stack); return false; }
    const result = stack ? writeStack(current, rule, stack) : writeRule(current, rule);
    if ('refusal' in result) { report(result.refusal); return false; }
    if (!commit(result.room, result.focus)) return false;
    if (stack) stackPanel.close();
    // Backstage blocks stay out of the 3D view: the graph is where they are seen.
    if (result.made.length) {
      editor.setHidden(result.made.map(item => item.id), true);
      // Hiding drops the selection: what the rule commands stays picked, its settings on the right.
      editor.select(result.focus);
    }
    report(result.text);
    return true;
  }
  /** A wire pulled in the graph: the same rule, from an output to the input it was dropped on. */
  function wire(from: string, to: string, input: string) {
    const source = bar.sources.find(item => item.entity === from);
    const target = full.nodes.find(node => node.id === to);
    // The folded inputs count too: a wire dropped on a gate opens its next one.
    const type = [...target?.inputs ?? [], ...target?.spare ?? []].find(item => item.name === input)?.type;
    if (!source || !type) return report(type ? 'Cet objet n’émet pas de signal.' : 'Cet objet n’a pas cette entrée.');
    const current = room();
    if (!current || !editor.editing) return;
    const why = refusal(current, from, to, input);
    if (why) return report(why);
    const apply = () => {
      if (!on || !editor.editing || room() !== current) return report('La salle a changé. Recommencez le câblage.');
      write({ conditions: [{ source }], steps: [{ action: { key: `${to}/${input}`, label: '', group: 'object', type, entity: to, input } }] });
    };
    const before = current.links.find(link => link.to === to && link.input === input);
    if (before && before.from !== from) confirmWire(host, label(before.from), label(from), label(to), input, apply);
    else apply();
  }
  /** « Couper le fil » cuts the wire picked; with a logic block picked instead, it removes the block. */
  const cutLabel = cutButton.querySelector('span')!;
  function syncCut() {
    const ids = picked();
    copyButton.disabled = !ids.length;
    const active = editor.editing && !view.wire ? editor.selection : undefined;
    // Several nodes selected: the button takes out every logic block among them.
    const several = !view.wire && ids.length > 1 ? blocksAmong(ids).length : 0;
    const block = active && isLogicBlock(active) ? active : undefined;
    cutButton.disabled = !editor.editing || (!view.wire && !block && !several);
    cutButton.dataset.autoCut = block || several ? 'block' : 'wire';
    cutLabel.textContent = several > 1 ? `Retirer ${several} blocs` : block || several ? 'Retirer le bloc' : 'Couper le fil';
    cutButton.title = several ? 'Retirer du câblage les blocs logiques sélectionnés (Suppr) ; les objets de la salle restent'
      : block ? `Retirer « ${block.label} » du câblage (Suppr) : si une seule source y entrait, elle commande de nouveau ce qu’il commandait` : 'Couper le fil sélectionné (Suppr)';
  }
  /** Removes the logic blocks of a multiple selection, each one as alone; objects of the room are left to « Construire ». */
  function removePicked() {
    const current = room();
    const ids = picked();
    if (!current || !editor.editing || ids.length < 2) return false;
    const result = removeBlocks(current, ids);
    // Only objects of the room: the editor's own « Suppr » answers, with its checks.
    if ('refusal' in result) return false;
    if (commit(result.room)) report(result.text);
    return true;
  }
  /** Duplicates nodes with their wiring (the selection, or what « Copier » holds), as one undo step. */
  function duplicate(ids: readonly string[] = picked(), offset = 0.25, preview = false) {
    const current = room();
    if (!current || !editor.editing) return;
    const result = duplicateMontage(current, ids, offset);
    if ('refusal' in result) return report(result.refusal);
    if (!preview) {
      // LIENS-18 (docs/140): the reactions of these objects come too, as « Coller » does in « Construire ».
      const logic = { ...copiedLogic(current, result.room, result.ids), links: [] };
      const said = logic.reactions.length || logic.skipped.length ? ` La copie est faite${copiedLogicText(logic)}` : '';
      return applyCopy({ ...result, room: withCopiedLogic(result.room, logic), text: `${result.text}${said}` }, ids);
    }
    const session = editor.documentSession;
    reviewCopy(host, result, candidate => {
      if (!editor.editing || current !== room() || session !== editor.documentSession) {
        return report('La salle a changé. Relancez l’aperçu de la copie.');
      }
      applyCopy(candidate, ids);
    });
  }
  function applyCopy(result: Duplicated<Room>, ids: readonly string[]) {
    const heads = ids.flatMap(id => result.ids.get(id) ?? []);
    if (!commit(result.room, heads[0])) return;
    // A copy stays out of the 3D view when its model does: backstage blocks, and what the author hid.
    const unseen = result.copies.filter(copy => copy.backstage || [...result.ids].some(([from, to]) => to === copy.id && editor.isHidden(from))).map(copy => copy.id);
    if (unseen.length) editor.setHidden(unseen, true);
    // The copies are selected, ready to be moved or wired; the copy of the active node is the active one.
    editor.selectGroup(heads);
    view.selectWire(undefined);
    syncCut();
    report(result.text);
  }
  /** Removes the logic block picked, sewing back the wire it stood on. */
  function removeChosen() {
    const current = room();
    const picked = editor.selection;
    if (!current || !picked || !editor.editing || !isLogicBlock(picked)) return false;
    const result = removeBlock(current, picked.id);
    if ('refusal' in result) report(result.refusal);
    else if (commit(result.room)) report(`${result.text} Ctrl+Z pour revenir.`);
    return true;
  }
  function cut() {
    const edge = view.wire;
    const current = room();
    if (!edge || !current || !editor.editing) return false;
    const text = wireText(current, edge);
    if (commit(disconnect(current, edge.to, edge.input))) {
      view.selectWire(undefined);
      syncCut();
      report(`Fil « ${text} » coupé (Ctrl+Z pour revenir).`);
    }
    return true;
  }
  /** What a new block would be placed on: the wire picked in the graph, else the node selected. */
  const target = (): PaletteTarget => (view.wire ? { edge: view.wire } : { node: editor.selection?.id });
  function addBlock(block: PaletteBlock, dropped?: PaletteTarget) {
    const current = room();
    if (!current || !editor.editing) return;
    const where = dropped ?? target();
    // The new block is put in the room near what it is wired to.
    const near = (dropped ? undefined : editor.selection?.position) ?? (where.edge && entity(where.edge.to)?.position)
      ?? (where.node !== undefined ? entity(where.node)?.position : undefined) ?? current.spawn;
    const placed = placeBlock(current, block, where, near);
    if (!commit(placed.room, placed.block.id)) return;
    view.selectWire(undefined);
    if (placed.how === 'free' && choice !== 'all' && choice !== 'free') choice = 'all';
    render();
    view.select(placed.block.id, true);
    report(`${placed.text} Ses réglages sont à droite.`);
  }
  /**
   * A block dragged from the palette to the graph (docs/44, B4): dropped on a wire it is inserted
   * there, on a node that emits it is fed by its output, elsewhere it waits in « Non reliés ».
   * A press without a move stays a click: the block goes by what is selected, as before.
   */
  let cancelDrag: (() => void) | undefined;
  function dragBlock(event: PointerEvent, block: PaletteBlock) {
    if (event.button !== 0 || event.pointerType === 'touch') return;
    const origin = [event.clientX, event.clientY] as const;
    const stop = new AbortController();
    let ghost: HTMLElement | undefined;
    let where: PaletteTarget | undefined;
    const end = (drop: boolean) => {
      stop.abort();
      cancelDrag = undefined;
      view.setDrop(undefined);
      if (!ghost) return;
      ghost.remove();
      if (drop && where) addBlock(block, where);
      else report(`« ${block.name} » relâché hors du graphe : rien n’est changé.`);
    };
    document.addEventListener('pointermove', move => {
      if (!ghost) {
        if (Math.hypot(move.clientX - origin[0], move.clientY - origin[1]) < 6) return;
        ghost = document.createElement('div');
        ghost.className = 'auto-ghost';
        ghost.dataset.autoGhost = block.id;
        ghost.textContent = block.name;
        // On the page itself: the dock is a size container, which would hold a fixed box inside it.
        document.body.append(ghost);
        closeMenu();
      }
      ghost.style.transform = `translate(${move.clientX + 12}px, ${move.clientY + 10}px)`;
      const current = room();
      const over: DropTarget | undefined = view.targetAt(move.clientX, move.clientY);
      if (!current || !over) {
        where = undefined;
        view.setDrop(undefined);
        return report(`Glissez « ${block.name} » sur le graphe : sur un fil pour l’y insérer, sur un nœud pour le brancher à sa sortie.`);
      }
      const how = placement(current, block.kind, over).how;
      // What does not suit the wire or the node under the pointer is placed loose, and says so.
      where = how === 'free' ? {} : over;
      view.setDrop(how === 'insert' ? { edge: over.edge! } : how === 'append' ? { node: over.edge?.from ?? over.node! } : {});
      report(how === 'insert' ? `Relâchez : « ${block.name} » s’insère sur le fil « ${wireText(current, over.edge!)} ».`
        : how === 'append' ? `Relâchez : « ${block.name} » se branche à la sortie de « ${label(over.edge?.from ?? over.node!)} ».`
          : over.edge || over.node !== undefined ? `« ${block.name} » ne convient pas ici : relâché, il attendra dans « Non reliés ».`
            : `Relâchez : « ${block.name} » attendra dans « Non reliés », prêt à être relié.`);
    }, { capture: true, signal: stop.signal });
    document.addEventListener('pointerup', () => end(true), { capture: true, signal: stop.signal });
    document.addEventListener('pointercancel', () => end(false), { capture: true, signal: stop.signal });
    // Échap gives up. From the page it reaches the editor first, which asks `hooks.key`; from a button it comes here.
    cancelDrag = () => end(false);
    window.addEventListener('keydown', key => { if (key.key === 'Escape') { key.preventDefault(); key.stopPropagation(); end(false); } }, { capture: true, signal: stop.signal });
    signal.addEventListener('abort', () => end(false), { signal: stop.signal });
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
          item.title = `${words(item.dataset.how) || 'attendra dans « Non reliés »'} — ou glissez-le sur le graphe`;
          // A press that moves is a drag to the graph; the press itself must not start a text selection.
          item.onpointerdown = event => dragBlock(event, block);
          item.onmousedown = event => event.preventDefault();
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
    // A sequence — do, wait, do — is not a block (docs/44, F4): the sentence writes it as a stack of actions (A13),
    // « Animer » writes the rest.
    if (families.some(family => family.id === 'time')) {
      const foot = document.createElement('p');
      foot.className = 'auto-menu-foot';
      foot.textContent = 'Un enchaînement — faire, attendre, faire — n’est pas un bloc : dans la phrase, choisissez « alors une suite d’actions… ». Un mouvement s’écrit dans « Animer ». ';
      const go = document.createElement('button');
      go.type = 'button';
      go.setAttribute('role', 'menuitem');
      go.dataset.autoToAnimate = '';
      // With a block of an animation selected, the way leads to that animation.
      const clip = where.node === undefined ? undefined : clipId(where.node);
      const name = clip === undefined ? undefined : current.animations?.clips.find(item => item.id === clip)?.label;
      go.textContent = name === undefined ? 'Ouvrir « Animer »' : `Ouvrir « ${name} » dans « Animer »`;
      go.onclick = () => { closeMenu(); lab.animate(clip); };
      foot.append(go);
      menu.append(foot);
    }
    const bar = dock.getBoundingClientRect();
    // Asked from a menu of the graph while « + Bloc » is folded away: the menu hangs under the palette.
    const box = (button.offsetParent ? button : paletteBar).getBoundingClientRect();
    menu.hidden = false;
    menu.style.top = `${Math.round(box.bottom - bar.top + 3)}px`;
    menu.style.left = `${Math.round(Math.max(4, Math.min(box.left - bar.left, bar.width - menu.offsetWidth - 4)))}px`;
    menu.style.maxHeight = `${Math.max(120, Math.round(bar.bottom - box.bottom - 10))}px`;
    // The menu must not cover the wire or the node the block will go to (docs/44, B18): it moves
    // to the side of the panel that leaves it in sight.
    const aimed = where.edge ? view.wirePoint(where.edge) : undefined;
    const spot = aimed ? { left: aimed[0] - 60, top: aimed[1] - 18, width: 120, height: 36 } : where.node !== undefined ? view.nodeBox(where.node) : undefined;
    if (spot) {
      const width = menu.offsetWidth;
      const covers = (left: number) => {
        const shape = { left: bar.left + left, top: box.bottom + 3, right: bar.left + left + width, bottom: box.bottom + 3 + menu.offsetHeight };
        return spot.left < shape.right && spot.left + spot.width > shape.left && spot.top < shape.bottom && spot.top + spot.height > shape.top;
      };
      const clear = [parseFloat(menu.style.left), bar.width - width - 4, 4].find(left => !covers(left));
      if (clear !== undefined) menu.style.left = `${Math.round(clear)}px`;
      menu.dataset.clear = String(clear !== undefined);
    } else delete menu.dataset.clear;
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
  function press(id: string | undefined, force = true) {
    view.select(id);
    tools.show(id);
    const item = id ? entity(id) : undefined;
    if (!id || !item) return;
    if (whyOn) {
      void why(id);
      return report(`« ${item.label} » : son état est expliqué à droite. Fermez « Pourquoi ce nœud ? » pour le commander d’un clic.`);
    }
    if (!force) return report(`« ${item.label} » : ses commandes sont dans la barre ; « Pourquoi ce nœud ? » explique son état.`);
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
    rules.live(live.active);
    // The explanation open follows the game: it is read again when a value changed.
    if (whyOn && whyFor !== undefined) void why(whyFor);
  }

  // ---- Reading back: the rules in sentences, and why a node is as it is -------------------------
  /** The steps of a stack of actions: a new one written with the sentence, or one of the room opened again. */
  const stackPanel = mountStackEditor(q('[data-auto-stack]'), {
    room,
    editing: () => editor.editing,
    report,
    save(clip, stack) {
      const current = room();
      if (!current || !editor.editing) return false;
      const result = rewriteStack(current, clip, stack);
      if ('refusal' in result) { report(result.refusal); return false; }
      if (!commit(result.room)) return false;
      if (result.made.length) editor.setHidden(result.made.map(item => item.id), true);
      report(result.text);
      return true;
    },
    dropped: () => bar.unstack(),
  });
  const bar = mountRuleBar(q('[data-auto-rule]'), {
    room,
    editing: () => editor.editing,
    selected: () => editor.selection?.id,
    label,
    report,
    write,
    stack(wanted) {
      if (wanted) { if (!stackPanel.open) stackPanel.create(); } else if (stackPanel.open && stackPanel.clip === undefined) stackPanel.close();
    },
  }, signal);
  /** Opens the stack carried by a clip in its panel, over the graph. */
  function editStack(clip: string | undefined) {
    if (!editor.editing) return report('Le niveau joue : « Éditer » revient à l’atelier, où la suite se modifie.');
    setRead(false);
    // A new stack half written in the sentence leaves its place.
    bar.unstack();
    if (clip === undefined || !stackPanel.edit(clip)) return report('Cette animation n’est pas (ou plus) une suite d’actions : elle se règle dans « Animer ».');
    report('Suite ouverte : changez ses étapes, leur ordre, ses attentes ou le nombre de tours, puis « Enregistrer la suite ». Échap referme sans rien changer.');
  }
  /** Shows a node of the graph, whatever puzzle is listed. */
  function reveal(id: string) {
    if (choice !== 'all' && !full.groups.find(group => group.id === choice)?.nodes.includes(id)) { choice = 'all'; render(); }
    view.select(id, true);
  }
  function setRead(value: boolean) {
    rules.show(value);
    // Search and zoom act on the drawing: they leave with it.
    q('[data-auto-tools]').hidden = value;
    readButton.setAttribute('aria-pressed', String(value));
    if (value) rules.live(editor.editing ? undefined : live.active);
  }
  const rules = mountRulesView(q('[data-auto-rules]'), {
    pick(sentence: Sentence) {
      setRead(false);
      const edge = full.edges.find(item => item.to === sentence.edge.to && item.input === (sentence.edge.input ?? 'in'));
      reveal(sentence.edge.to);
      if (!editor.editing) return press(sentence.edge.to, false);
      // The wire of the rule is picked, as if it had been clicked in the graph.
      editor.select(undefined);
      view.select(undefined);
      view.selectWire(edge);
      syncCut();
      report(`Règle — ${sentence.text}. Son fil est sélectionné dans le graphe.`);
    },
    node(id) {
      setRead(false);
      reveal(id);
      if (editor.editing) editor.select(id);
      report(`« ${label(id)} » : ${rules.warnings.filter(item => item.id === id).map(item => item.text.replace(/^« [^»]* » :? ?/, '')).join(' ')}`);
    },
    editing: () => editor.editing,
    // A rule retouched from its sentence (docs/44, A8): an ordinary change of the room, one undo step.
    commit(result) {
      if ('refusal' in result) { report(result.refusal); return false; }
      if (!editor.editing || !commit(result.room)) return false;
      view.selectWire(undefined);
      // A controller made for an animation is a backstage block like the others: out of the 3D view.
      if (result.made?.length) editor.setHidden(result.made.map(item => item.id), true);
      report(result.text);
      return true;
    },
    stack: editStack,
    reaction: id => { setRead(false); showView('reactions'); const current = room(); if (current) reactionsPanel.fill(current); reactionsPanel.open(id); },
  });
  /** The rule that ends at a wire, opened in « Règles » to be changed there. */
  function openRule(edge: { readonly to: string; readonly input: string }) {
    if (!rules.sentence(edge)) return report('Ce fil relie deux blocs à l’intérieur d’une règle : ouvrez « Règles » pour modifier la règle qu’il sert.');
    setRead(true);
    rules.edit(edge);
    report('Règle ouverte : changez ses réglages ou ce qu’elle commande, ou supprimez-la. Échap ou « Terminé » referme.');
  }
  /** « Pourquoi ce nœud ? » is a way of clicking: while it is on, a click explains a node and forces nothing. */
  let whyOn = false;
  let whyFor: string | undefined;
  let whyBlock: typeof import('../why-dialog').whyBlock | undefined;
  function closeWhy() {
    whyOn = false;
    whyFor = undefined;
    whyBox.hidden = true;
    whyButton.setAttribute('aria-pressed', 'false');
  }
  /** The explanation of the Studio for one node, next to the graph, read from the game as it is. */
  async function why(id: string | undefined) {
    whyBlock ??= (await import('../why-dialog')).whyBlock;
    if (!on || editor.editing) return closeWhy();
    whyOn = true;
    whyFor = id !== undefined && entity(id) ? id : undefined;
    const title = document.createElement('h4');
    title.textContent = whyFor === undefined ? 'Pourquoi ce nœud ?' : `Pourquoi « ${label(whyFor)} » ?`;
    const hint = document.createElement('p');
    hint.textContent = 'Cliquez un nœud du graphe : son état est expliqué ici. Tant que ce panneau est ouvert, un clic ne force rien.';
    q('[data-auto-why-body]').replaceChildren(title, whyFor === undefined ? hint : whyBlock(lab.session().world, whyFor, next => { reveal(next); tools.show(next); void why(next); }));
    whyBox.hidden = false;
    whyButton.setAttribute('aria-pressed', 'true');
  }

  // ---- The graph without a pointer, its menus, a name changed in place (docs/44, B11, B16, B17) ---
  const gestures = mountGraphGestures({
    canvas,
    layer: q('.auto-body'),
    view,
    graph: () => shown,
    editing: () => editor.editing,
    selected: picked,
    label,
    report,
    pick: (id, quiet = false) => (editor.editing ? pickNode(id) : press(id, !quiet)),
    pickAll(ids) { view.selectWire(undefined); editor.selectGroup(ids); syncCut(); },
    pickWire,
    refusal: (from, to, input) => { const current = room(); return current ? refusal(current, from, to, input) : 'Aucune salle.'; },
    connect: wire,
    rename(id, name) {
      const current = room();
      const before = label(id);
      if (!current || !editor.editing) return;
      if (commit({ ...current, entities: current.entities.map(item => (item.id === id ? { ...item, label: name } : item)) }, id)) report(`« ${before} » s’appelle maintenant « ${name} » (Ctrl+Z pour revenir).`);
    },
    isBlock: id => isLogicBlock(entity(id)),
    hasRule: edge => rules.sentence(edge) !== undefined,
    openRule,
    remove: () => void (cut() || removePicked() || removeChosen()),
    duplicate: () => duplicate(),
    previewCopy: () => duplicate(picked(), 0.25, true),
    isolate() {
      isolation = { ids: picked(), framing: isolation?.framing ?? view.snapshot() };
      shownRoom = undefined;
      render();
      canvas.focus();
    },
    previewBoundary: () => showBoundary(host, full, picked()),
    blocks(where) {
      // The palette goes by what is selected: the wire or the node the menu was opened on.
      if (where.edge) pickWire(where.edge);
      else if (where.node !== undefined) pickNode(where.node);
      closeMenu();
      openMenu(paletteBar.querySelector<HTMLButtonElement>('[data-auto-family=""]')!);
    },
    invert: edge => addBlock(paletteBlocks.get('not')!, { edge }),
    locate(id) {
      const at = entity(id)?.position;
      if (at) lab.session().edit.focus([at[0], at[1], at[2]]);
      report(`« ${label(id)} » est au centre de la vue 3D.`);
    },
    clipOf(id) {
      const clip = clipId(id);
      return clip === undefined ? undefined : room()?.animations?.clips.find(item => item.id === clip)?.label ?? clip;
    },
    animate: id => lab.animate(clipId(id)),
    isStack: id => { const current = room(); return current !== undefined && readStack(current, clipId(id)) !== undefined; },
    editStack: id => editStack(clipId(id)),
    find() { findInput.focus(); findInput.select(); },
    why: id => void why(id),
    forced: id => live.forced(id),
  }, signal);

  // ---- Reactions (docs/45): « Quand… seulement si… faire… », the first view of the atelier --------
  // The level's palette under the surface colours of the mouvements (docs/53 § 7.5 quater).
  const paletteFields = levelPaletteFields(dock, room);
  signal.addEventListener('abort', () => paletteFields.dispose());
  /** The reaction the card shows (lot PV-2): the plan shows its objects and who starts what. */
  let shownReaction: Reaction | undefined;
  const reactionsPanel = mountReactionsPanel(q('[data-auto-reactions]'), {
    shown: reaction => { shownReaction = reaction; },
    room,
    editing: () => editor.editing,
    report,
    commit: candidate => commit(candidate),
    undo: () => editor.undo(),
    redo: () => editor.redo(),
    selected: () => (editor.editing ? editor.selection?.id : undefined),
    select: id => editor.select(id),
    // « Essayer »: the same as « Tester » in the header; the level is rebuilt at once.
    play: () => editor.test(),
    world: () => lab.session().world,
    // The card's timeline shows the reaction at its play head in the edit view (docs/46 § 6.3).
    preview: engine => { lab.session().edit.animation(engine); editor.refreshSelection(); },
    camera: pose => lab.session().edit.camera(pose),
    openRule: edge => { showView('wiring'); openRule(edge); },
  }, signal);
  /**
   * « Logique » in the left panel (docs/62, PM-1): every system that programs the level in one
   * list; a line opens in the view, the atelier or the dialog that edits it.
   */
  const showView = (wanted: View) => { if (currentView() !== wanted || (editor.editing && prefs.collapsed)) dock.querySelector<HTMLButtonElement>(`[data-auto-view="${wanted}"]`)!.click(); };
  const index = presentationIndex();
  const createReaction = (mode?: 'when' | 'do', chosen?: Parameters<typeof reactionsPanel.create>[1]) => {
    // In the graph (AUTO-4c): the new reaction's card opens at the right, the graph kept.
    if (currentView() === 'mixed' && rightBelow.isConnected) { reactionsPanel.create(mode, chosen); dockReaction(undefined); return; }
    showView('reactions');
    reactionsPanel.create(mode, chosen);
  };
  const buildObject = (entity: string) => { editor.select(entity); (lab.host.querySelector<HTMLElement>('[data-atelier-build]') ?? document.querySelector<HTMLElement>('[data-atelier-build]'))?.click(); };
  // AUTO-2 (docs/97): the right panel shows the 3D view, then what the selected object does.
  const objectSheet = document.createElement('section');
  objectSheet.className = 'auto-object';
  objectSheet.setAttribute('aria-label', 'Logique de l’objet choisi');
  // AUTO-4b (docs/97): a reaction chosen in the graph is edited here, under the 3D view, the graph kept in the centre.
  const reactionSlot = document.createElement('section');
  reactionSlot.className = 'auto-reaction-slot';
  reactionSlot.setAttribute('aria-label', 'Fiche de la réaction choisie');
  reactionSlot.hidden = true;
  const slotHead = document.createElement('div');
  slotHead.className = 'auto-reaction-head';
  const slotTitle = document.createElement('strong');
  slotTitle.textContent = 'Réaction';
  const slotWide = document.createElement('button');
  slotWide.type = 'button';
  slotWide.dataset.autoReactionWide = '';
  slotWide.textContent = 'En grand';
  slotWide.title = 'La même fiche en grand, avec la liste des réactions';
  const slotClose = document.createElement('button');
  slotClose.type = 'button';
  slotClose.dataset.autoReactionClose = '';
  slotClose.textContent = 'Fermer';
  slotClose.title = 'Revenir à l’objet choisi';
  // ORCH-G2 (docs/131): « Quand / Faire », the card of a reaction in a large window over the graph,
  // in three columns; the tree, the 3D view and its « désigner » stay at hand around it.
  const slotBig = document.createElement('button');
  slotBig.type = 'button';
  slotBig.dataset.autoReactionBig = '';
  slotBig.textContent = '⤢ Quand / Faire';
  slotBig.title = 'La fiche en grand, en trois colonnes : ce qui la lance, ce qui doit être vrai, ce qu’elle fait (double clic sur la réaction dans le graphe)';
  slotHead.append(slotTitle, slotBig, slotWide, slotClose);
  const slotBody = document.createElement('div');
  slotBody.className = 'auto-reaction-body';
  const slotAway = document.createElement('p');
  slotAway.className = 'auto-reaction-away';
  slotAway.textContent = 'Ouverte en grand dans « Quand / Faire ».';
  slotAway.hidden = true;
  reactionSlot.append(slotHead, slotAway, slotBody);
  const bigWindow = document.createElement('section');
  bigWindow.className = 'auto-quand-faire';
  bigWindow.dataset.quandFaire = '';
  bigWindow.setAttribute('role', 'dialog');
  bigWindow.setAttribute('aria-label', 'Quand / Faire');
  bigWindow.hidden = true;
  const bigHead = document.createElement('div');
  bigHead.className = 'auto-quand-faire-head';
  const bigTitle = document.createElement('strong');
  bigTitle.textContent = 'Quand / Faire';
  const bigHint = document.createElement('span');
  bigHint.textContent = 'Se lit de gauche à droite : ce qui la lance, ce qui doit être vrai à cet instant, puis ce qu’elle fait de haut en bas.';
  const bigClose = document.createElement('button');
  bigClose.type = 'button';
  bigClose.dataset.quandFaireClose = '';
  bigClose.textContent = 'Fermer';
  bigClose.title = 'Revenir au graphe (Échap) ; la fiche reste à droite';
  bigHead.append(bigTitle, bigHint, bigClose);
  const bigBody = document.createElement('div');
  bigBody.className = 'auto-quand-faire-body';
  bigWindow.append(bigHead, bigBody);
  function openBig() {
    if (docked?.kind !== 'reaction' || !bigWindow.isConnected && !mountBig()) return;
    reactionsPanel.dock(bigBody);
    bigWindow.hidden = false;
    slotAway.hidden = false;
    slotBody.hidden = true;
    slotBig.hidden = true;
    bigWindow.querySelector<HTMLElement>('[data-rx-jump="label"], .rx-title')?.focus({ preventScroll: true });
  }
  function closeBig(back = true) {
    if (bigWindow.hidden) return;
    bigWindow.hidden = true;
    slotAway.hidden = true;
    slotBody.hidden = false;
    slotBig.hidden = false;
    if (back && docked && docked.kind !== 'rule') reactionsPanel.dock(slotBody);
  }
  /** The window lies over the graph, in the atelier's body. */
  function mountBig() {
    const body = q('[data-auto-mixed]').parentElement;
    if (!body) return false;
    body.append(bigWindow);
    return true;
  }
  slotBig.onclick = openBig;
  bigClose.onclick = () => closeBig();
  bigWindow.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    const target = event.target as HTMLElement;
    if (target.closest('[data-rx-picker], select, dialog')) return;
    event.stopPropagation();
    closeBig();
  });
  const rightBelow = document.createElement('div');
  rightBelow.className = 'auto-below';
  // LOGIQUE-1 (docs/163): the settings of a machine of a production line, where its logic is read.
  const machineSlot = document.createElement('section');
  machineSlot.className = 'auto-machine';
  machineSlot.setAttribute('aria-label', 'Réglages de la machine choisie');
  let machineShown: Entity | undefined;
  function fillMachine() {
    const chosen = editor.editing ? editor.selection : undefined;
    if (chosen === machineShown) return;
    machineShown = chosen;
    const current = room();
    machineSlot.replaceChildren();
    if (!chosen || !current) return;
    if (isMachine(chosen)) machineSlot.append(machineSettings(chosen, current, next => { commit(next); }, room));
    if (motionCycle(current, chosen)) {
      const go = document.createElement('button');
      go.type = 'button';
      go.dataset.autoCycle = '';
      go.textContent = '↗ Ses étapes dans Animer';
      go.title = 'Son cycle, étape par étape, avec ce qu’il attend';
      go.onclick = () => lab.animate(cycleClipId(chosen.id));
      machineSlot.append(go);
    }
  }
  rightBelow.append(reactionSlot, machineSlot, objectSheet);
  // A rule « tant que » of the graph (AUTO-4e.2): the form of « Règles » docked the same way.
  const rulesRoot = q('[data-auto-rules]');
  const rulesHome = document.createComment('Règles');
  rulesRoot.before(rulesHome);
  function undockReaction() {
    if (reactionSlot.hidden) return;
    closeBig(false);
    if (docked?.kind === 'rule') { rulesHome.after(rulesRoot); rules.show(false); }
    else reactionsPanel.dock(undefined);
    reactionSlot.hidden = true;
    rightBelow.removeAttribute('data-reaction');
    docked = undefined;
  }
  /** In the graph: the card at the right, under the 3D view (false: the right panel is not shown). */
  let docked: { kind: 'reaction' | 'memory' | 'link' | 'rule'; id: string; input?: string } | undefined;
  /** `id` undefined: the card shown now (a reaction just created; a state link chosen in the panel). */
  function dockReaction(id: string | undefined, kind: 'reaction' | 'memory' | 'link' = 'reaction') {
    if (!rightBelow.isConnected) return false;
    if (docked?.kind === 'rule') undockReaction();
    if (id === undefined) id = kind === 'reaction' ? shownReaction?.id ?? '' : '';
    else if (kind === 'memory') reactionsPanel.openMemory(id); else if (kind === 'reaction') reactionsPanel.open(id);
    reactionsPanel.dock(bigWindow.hidden ? slotBody : bigBody);
    docked = { kind, id };
    if (kind !== 'reaction') closeBig();
    slotBig.hidden = kind !== 'reaction' || !bigWindow.hidden;
    slotTitle.textContent = kind === 'memory' ? `Mémoire · ${editor.document?.memories?.find(item => item.id === id)?.label ?? id}`
      : kind === 'link' ? 'Lien d’état'
      : shownReaction?.id === id ? shownReaction.label : 'Réaction';
    bigTitle.textContent = 'Quand / Faire · ' + slotTitle.textContent;
    reactionSlot.hidden = false;
    rightBelow.setAttribute('data-reaction', '');
    return true;
  }
  slotClose.onclick = undockReaction;
  /** The rule that ends at `edge`, its form at the right, the graph kept (false: not possible here). */
  function dockRule(edge: { readonly to: string; readonly input: string }) {
    if (!rightBelow.isConnected || !editor.editing || !rules.sentence(edge)) return false;
    undockReaction();
    slotBody.append(rulesRoot);
    rules.show(true);
    rules.edit(edge);
    docked = { kind: 'rule', id: edge.to, input: edge.input };
    slotTitle.textContent = `Règle « tant que » · ${label(edge.to)}`;
    reactionSlot.hidden = false;
    rightBelow.setAttribute('data-reaction', '');
    return true;
  }
  slotWide.onclick = () => {
    const was = docked;
    undockReaction();
    if (was?.kind === 'rule') { showView('wiring'); openRule({ to: was.id, input: was.input ?? 'in' }); return; }
    showView('reactions');
    if (was?.kind === 'memory') reactionsPanel.openMemory(was.id);
    else if (was?.kind === 'link') reactionsPanel.showList(true);
    else if (was) { reactionsPanel.open(shownReaction?.id ?? was.id); reactionsPanel.showList(false); }
  };
  const logicIndex = mountLogicIndex(host.querySelector<HTMLElement>('[data-logic-index]')!, {
    index, room, wire,
    selected: () => editor.selection?.id,
    create: createReaction,
    guided(revision, selectionId, reaction) {
      if (!editor.editing || editor.document !== revision || editor.selection?.id !== selectionId) {
        report('Le niveau ou la sélection a changé. Reprenez la création depuis Logique.');
        return;
      }
      showView('reactions');
      reactionsPanel.fill(revision);
      if (reactionsPanel.insertReaction(reaction)) {
        reactionsPanel.showList(false);
        q('[data-rx-jump="label"]').focus();
      }
    },
    open: (target, keyboard) => openLine(target, keyboard),
  }, signal, objectSheet);
  /** Shows a line of the level's logic where it is edited (this atelier's list, or another atelier's « À vérifier »). */
  function openLine(target: LogicOpen, keyboard?: boolean) {
    if (target.at === 'reaction') {
      if (currentView() === 'mixed' && dockReaction(target.id)) {
        if (keyboard) reactionSlot.querySelector<HTMLElement>('[data-rx-jump="label"]')?.focus();
        return;
      }
      showView('reactions');
      reactionsPanel.open(target.id);
      if (shell.hasAttribute('data-auto-central')) reactionsPanel.showList(false);
      if (keyboard && shownReaction?.id === target.id) q('[data-rx-jump="label"]').focus();
    }
    else if (target.at === 'memory') { if (!(currentView() === 'mixed' && dockReaction(target.id, 'memory'))) { showView('reactions'); reactionsPanel.openMemory(target.id); } }
    else if (target.at === 'rule') { if (!(currentView() === 'mixed' && dockRule(target))) { showView('wiring'); openRule(target); } }
    else if (target.at === 'animation') lab.animate(target.clip);
    else if (target.at === 'terminal') lab.terminal?.(target.entity);
    else if (target.at === 'object') buildObject(target.entity);
    else if (target.at === 'dialogue') lab.dialogue?.(target.id);
    else if (target.at === 'keywords') lab.keywords?.();
    else lab.objectives?.();
  }
  const mixedRoot = q('[data-auto-mixed]');
  // ORCH-G2: a second click on the same reaction of the graph opens « Quand / Faire » (the first one
  // redraws the graph, so the browser's dblclick may not reach the node).
  let lastPress: { id: string; at: number } | undefined;
  mixedRoot.addEventListener('click', event => {
    const node = (event.target as HTMLElement).closest<HTMLElement>('[data-mixed-line^="reaction:"]');
    if (!node || event.shiftKey) { lastPress = undefined; return; }
    const id = node.dataset.mixedLine!, at = event.timeStamp;
    const again = lastPress?.id === id && at - lastPress.at < 600;
    lastPress = again ? undefined : { id, at };
    if (again) setTimeout(openBig);
  }, { capture: true, signal });
  let mixed: ReturnType<typeof mountMixed> | undefined;
  let summaryBound = false;
  // ORCH-G1 (docs/131): the summary above the lines of the left panel; it drives the graph's filters.
  const summaryPanel = mountLogicSummary(host.querySelector<HTMLElement>('[data-logic-sommaire]')!, {
    show: target => mixed?.show(target),
    newSheet: () => mixed?.newSheet(),
  });
  let documentSession = editor.documentSession;
  // AUTO-4e.5/4e.7 (docs/97): « Orchestrer » opens on the graph. « Réactions » and « Câblage » have no
  // tab any more: they open « En grand » from the card at the right. `classic` (tests of those views
  // only, never written by the atelier) opens on them as before.
  const opensOnGraph = () => prefs.classic !== true;
  let overview = opensOnGraph();
  // A right click on an object of the view: what can be programmed with it (docs/62, PM-6).
  mountViewMenu(host, {
    active: () => on && editor.editing,
    room,
    ray: (x, y) => lab.session().edit.ray(x, y),
    pickable: id => !editor.previewMasked(id) && !editor.isHidden(id) && !editor.isLocked(id) && !lab.session().edit.cutaway.has(id),
    select: id => editor.select(id),
    create: createReaction,
    logic: () => { host.querySelector<HTMLButtonElement>('[data-left-tab="logic"]')?.click(); logicIndex.focus(); },
  }, signal);
  // « Capacités » (AUTO-3, docs/97): what the selected object can signal and do, one click to a reaction.
  const abilities = mountAbilities(host.querySelector<HTMLElement>('[data-auto-abilities]')!, {
    room, selected: () => editor.selection?.id,
    create: (mode, chosen) => createReaction(mode, chosen),
    build: buildObject,
  }, signal);
  for (const tab of host.querySelectorAll<HTMLButtonElement>('[data-left-tab="logic"], [data-left-tab="tree"], [data-left-tab="abilities"]')) {
    tab.addEventListener('click', () => {
      if (!on) return;
      prefs.left = tab.dataset.leftTab as 'logic' | 'tree' | 'abilities';
      savePrefs();
      logicIndex.fill(true);
      if (prefs.left === 'abilities') abilities.fill(true);
    }, { signal });
  }
  /** The view shown: the author's choice; before any, the wiring for a room built with wires only. */
  const currentView = (): View => {
    const current = room();
    if (overview && editor.editing) return 'mixed';
    return prefs.view ?? (current?.links.length && !current.reactions?.length && !current.memories?.length ? 'wiring' : 'reactions');
  };
  q<HTMLButtonElement>('[data-auto-snapshot]').onclick = () => {
    if (on && !editor.editing) testSnapshot(host, lab.session().world, tools.chosen);
  };
  const focusButton = q<HTMLButtonElement>('[data-auto-focus]');
  /** Where « Focus » goes back to in the head (before « Élargir »). */
  const headHome = q<HTMLButtonElement>('[data-auto-wide]');
  function focusColumns(enabled: boolean) {
    shell.toggleAttribute('data-auto-focus', enabled);
    focusButton.setAttribute('aria-pressed', String(enabled));
  }
  focusButton.onclick = () => {
    if (prefs.collapsed) { prefs.collapsed = false; savePrefs(); }
    focusColumns(!shell.hasAttribute('data-auto-focus'));
    applyLayout();
  };

  const back = q<HTMLButtonElement>('[data-auto-back]');
  const history: { mode: View; graph: ReturnType<GraphView['snapshot']> }[] = [];
  let returning = false;
  function resetNavigation() {
    overview = opensOnGraph();
    mixedRoot.replaceChildren();
    mixed = undefined;
    summaryBound = false;
    summaryPanel.fill(undefined);
    logicIndex.clearTabs();
    history.length = 0;
    back.disabled = true;
    focusColumns(false);
  }
  back.onclick = () => {
    const previous = history.pop();
    if (!previous) return;
    returning = true;
    try {
      showView(previous.mode);
      if (previous.mode === 'wiring') view.restore(previous.graph);
      back.disabled = !history.length;
      q<HTMLButtonElement>(`[data-auto-view="${previous.mode}"]`).focus();
    } finally { returning = false; }
  };
  // ORCH-7 (docs/125): on the graph the head would hold « Focus » alone; it goes to the end of the
  // graph's first bar and the head folds away, a row more for the graph.
  function placeFocus(shownView = currentView()) {
    const onGraph = shownView === 'mixed' && editor.editing && !!mixed;
    if (onGraph && focusButton.parentElement !== mixed!.bar) mixed!.bar.append(focusButton);
    else if (!onGraph && focusButton.parentElement !== headHome.parentElement) headHome.before(focusButton);
    q('.auto-head').toggleAttribute('data-empty', onGraph);
  }
  function applyView() {
    const shownView = currentView();
    dock.dataset.view = shownView;
    for (const tab of dock.querySelectorAll<HTMLButtonElement>('[data-auto-view]')) {
      tab.setAttribute('aria-selected', String(tab.dataset.autoView === shownView));
      // AUTO-4e.7: one graph. « Réactions » and « Câblage » show their tab only while open (« En grand », the test).
      tab.hidden = tab.dataset.autoView !== 'mixed' && tab.dataset.autoView !== shownView;
      tab.tabIndex = tab.dataset.autoView === shownView ? 0 : -1;
    }
    // ORCH-1 (docs/125): the graph is the atelier; its tab and « ← » show only while « Réactions » or « Câblage » is open in large, to come back.
    q<HTMLElement>('.auto-views').hidden = back.hidden = shownView === 'mixed';
    placeFocus(shownView);
  }
  for (const tab of dock.querySelectorAll<HTMLButtonElement>('[data-auto-view]')) {
    tab.onclick = () => {
      const next = tab.dataset.autoView as View;
      if (editor.editing && prefs.collapsed) { prefs.collapsed = false; savePrefs(); }
      if (!returning && currentView() !== next) {
        if (history.length >= 16) history.shift();
        history.push({ mode: currentView(), graph: view.snapshot() });
        back.disabled = false;
      }
      overview = next === 'mixed';
      if (next !== 'mixed') { prefs.view = next; savePrefs(); }
      if (next !== 'wiring') { setRead(false); stackPanel.close(); closeWhy(); closeMenu(); }
      undockReaction();
      if (next !== 'reactions') reactionsPanel.release();
      applyView();
      applyLayout();
      // The graph was hidden: drawn again at its size.
      shownRoom = undefined;
      render();
      view.invalidate();
      if (overview) return report('Graphe : choisissez un nœud pour ouvrir son atelier. Ctrl+F pour chercher dans le niveau.');
      report(next === 'reactions' ? 'Réactions : choisissez-en une à gauche, ou « + Réaction ». Chaque changement de la fiche est enregistré (Ctrl+Z pour revenir).'
        : 'Câblage avancé : le circuit des signaux, fil par fil. Les réactions s’écrivent dans l’onglet « Réactions ».');
    };
  }

  // ---- Showing ---------------------------------------------------------------------------------
  const option = (text: string, value: string) => new Option(text, value);
  const plural = (count: number, word: string) => `${count} ${word}${count > 1 ? 's' : ''}`;
  function render(): void {
    const current = room();
    const editing = editor.editing;
    if (!current) return;
    reactionsPanel.fill(current);
    applyView();
    if (current !== shownRoom || editing !== wasEditing || choice !== shownChoice) {
      full = wiringGraph(current, undefined, prefs.all);
      if (choice !== 'all' && !full.groups.some(group => group.id === choice)) choice = 'all';
      const puzzles = full.groups.filter(group => group.id !== 'free');
      groupSelect.replaceChildren(option(`Tout (${puzzles.length} énigme${puzzles.length > 1 ? 's' : ''})`, 'all'), ...full.groups.map(group => option(`${group.label} (${group.nodes.length})`, group.id)));
      groupSelect.value = choice;
      const isolated = isolation && editing && currentView() === 'wiring' ? montageView(full, isolation.ids) : undefined;
      if (!isolated) isolation = undefined;
      fold.hidden = leaveMontage.hidden = !isolated;
      fold.textContent = isolation?.detail ? 'Déplier' : 'Replier';
      fold.setAttribute('aria-pressed', String(!!isolation?.detail));
      groupSelect.parentElement!.hidden = !!isolated;
      shown = isolated && isolation?.detail ? foldMontage(isolated, isolation.ids) : isolated ?? (choice === 'all' ? full : wiringGraph(current, choice, prefs.all));
      // The wiring changed: a wire being pulled from the keyboard aimed at inputs of the old one.
      gestures.reset();
      view.set(shown, editing);
      if (findInput.value.trim()) search(0, false);
      bar.fill(current);
      rules.set(current);
      stackPanel.fill(current);
      const pending = rules.warnings.length;
      const badge = q('[data-auto-warnings]');
      badge.hidden = !pending;
      badge.textContent = String(pending);
      badge.title = pending ? `${plural(pending, 'point')} à vérifier : ouvrez « Règles »` : '';
      // The budget of the format, to see the ceiling come (backstage blocks count as objects).
      // (Its first half leaves the line in a narrow panel: the message and the search need the room.)
      const sizes = document.createElement('span');
      sizes.textContent = currentView() === 'reactions' ? `${plural(current.reactions?.length ?? 0, 'réaction')} · ${plural(current.memories?.length ?? 0, 'mémoire')} · salle `
        : `${plural(full.nodes.length, 'nœud')} · ${plural(full.edges.length, 'fil')} · salle `;
      count.replaceChildren(sizes, `${current.entities.length}/${ROOM_LIMITS.entities} objets, ${current.links.length}/${ROOM_LIMITS.links} fils`);
      count.toggleAttribute('data-near', current.entities.length >= ROOM_LIMITS.entities * 0.9 || current.links.length >= ROOM_LIMITS.links * 0.9);
      empty.hidden = full.nodes.length > 0;
      empty.textContent = full.nodes.length ? '' : 'Cette salle n’a encore ni capteur ni actionneur. Posez-en depuis « Construire » (interrupteur, plaque, porte, lampe…) : ils apparaîtront ici, prêts à être reliés.';
      shownRoom = current;
      shownChoice = choice;
      wasEditing = editing;
      liveKey = '';
    }
    if (!editing) closeMenu();
    q('[data-auto-rule]').hidden = paletteBar.hidden = cutButton.hidden = copyButton.hidden = !editing;
    q('[data-auto-snapshot]').hidden = q('[data-auto-test]').hidden = whyButton.hidden = editing;
    // « Toutes les entrées » serves the wiring: it leaves its place to the commands of the test.
    allButton.hidden = !editing;
    // An object picked in the view or in the tree takes the place of the wire picked.
    if (editing && editor.selection && view.wire) view.selectWire(undefined);
    if (editing) closeWhy();
    else if (stackPanel.open) stackPanel.close();
    const gate = editing ? editor.selection?.mechanism?.type : undefined;
    combineSelect.hidden = !isGate(gate);
    // The list takes the place of the families of the palette: the bar must not grow under the pointer.
    q('.auto-bar').toggleAttribute('data-gate', isGate(gate));
    if (isGate(gate)) {
      const least = editor.selection?.mechanism?.type === 'or' ? editor.selection.mechanism.atLeast ?? 1 : 1;
      combineSelect.value = gate === 'or' && least > 1 ? `or:${Math.min(3, least)}` : gate;
    }
    bar.sync();
    syncCut();
    const chosen = editing ? editor.selection?.id : undefined;
    // A selection made in the 3D view or in the tree shows where it stands in the graph.
    if (isolation && chosen && !isolation.ids.includes(chosen) && !shown.nodes.some(node => node.id === chosen) && full.nodes.some(node => node.id === chosen)) return endIsolation(false);
    if (!isolation && chosen && choice !== 'all' && !full.groups.find(group => group.id === choice)?.nodes.includes(chosen) && full.nodes.some(node => node.id === chosen)) {
      choice = 'all';
      return render();
    }
    logicIndex.fill();
    fillMachine();
    abilities.fill();
    if (currentView() === 'mixed') {
      mixed ??= mountMixed(mixedRoot, logicIndex.visit, commit, createReaction, id => editor.select(id), wire, id => {
        const block = paletteBlocks.get(id);
        if (!block) return;
        addBlock(block, { node: editor.selection?.id });
        // Chosen in the room too: the graph shows it as a node, with its port to pull from.
        const made = editor.selection?.id;
        if (made) editor.select(made);
      }, what => {
        // AUTO-4e.3 (docs/97): created from the graph, its card at the right.
        if (!editor.editing) return;
        reactionsPanel.fill(editor.document!);
        if (what === 'reaction') createReaction();
        else if (what === 'memory') { const id = reactionsPanel.newMemory(); if (id) dockReaction(id, 'memory'); }
        else if (what === 'link') { if (reactionsPanel.newLink()) dockReaction(undefined, 'link'); }
        else if (what.startsWith('model:')) { const id = reactionsPanel.useModel(Number(what.slice(6))); if (id) dockReaction(id); }
      }, {
        // AUTO-4e.6 (docs/97): Maj+clic adds or removes an object of the montage; the room's selection holds it.
        pick(id) {
          const ids = editor.selectedIds;
          editor.selectGroup(ids.includes(id) ? ids.filter(item => item !== id) : [...ids, id]);
        },
        duplicate: ids => duplicate(ids),
      }, jump => {
        // ORCH-3 (docs/125): a node's ↗ opens the atelier that holds what it names, on it.
        if (jump.tab === 'construire' && jump.entity) buildObject(jump.entity);
        else if (jump.tab === 'animer') { if (jump.entity) editor.select(jump.entity); lab.animate(jump.clip); }
        else if (jump.tab === 'zia') {
          if (jump.dialogue && lab.dialogue) lab.dialogue(jump.dialogue);
          else if (jump.entity && lab.terminal) lab.terminal(jump.entity);
          else (lab.host.querySelector<HTMLElement>('[data-terminals-mode]'))?.click();
        } else if (jump.tab === 'sons') {
          if (!jump.entity && lab.scriptedSounds) lab.scriptedSounds();
          else {
            if (jump.entity) editor.select(jump.entity);
            lab.host.querySelector<HTMLElement>('[data-sounds-mode]')?.click();
          }
        }
      });
      if (!summaryBound) { summaryBound = true; mixed.listen(() => summaryPanel.fill(mixed?.summary())); }
      mixed.fill(current, index(current), chosen, editing ? editor.selectedIds : []);
      placeFocus();
    }
    if (editing) {
      reactionsPanel.selection(chosen);
      view.select(chosen, true);
      view.setExtra(picked().filter(id => id !== chosen));
      view.setLive(undefined);
      rules.live(undefined);
    } else {
      // While the level plays, the node picked in the graph keeps its commands in the bar.
      view.select(tools.chosen && full.nodes.some(node => node.id === tools.chosen) ? tools.chosen : undefined);
      view.setExtra([]);
      watch();
      tools.refresh();
    }
  }

  // ---- Layout: the same grid as the editor, rearranged (as the atelier « Animer ») --------------
  // While the level plays the game comes first: the panel starts folded (its bar stays, to unfold
  // the test tools on demand); the author's own folding applies to editing only.
  let testOpen = false;
  // Only grouped controls own these keys. Native form fields and the canvas keep theirs.
  dock.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.defaultPrevented) return;
    const target = event.target;
    if (!(target instanceof HTMLButtonElement)) return;
    if (event.key === 'Escape' && target.closest('.rx-jumps') && shownReaction) {
      if (reactionsPanel.cancel() || logicIndex.returnToReaction(shownReaction.id)) {
        event.preventDefault();
        event.stopPropagation();
      }
      return;
    }
    if (!target.matches('[data-auto-view], [data-rx-tab], [data-rx-do-view]')) return;
    const items = [...target.parentElement!.querySelectorAll('button')].filter(item => !item.disabled && item.getClientRects().length);
    const at = items.indexOf(target);
    if (at < 0) return;
    let next: number;
    if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = items.length - 1;
    else if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') next = (at + (event.key === 'ArrowRight' ? 1 : -1) + items.length) % items.length;
    else return;
    event.preventDefault();
    event.stopPropagation();
    items[next]!.focus();
    items[next]!.click();
  }, { signal });

  const preview = roomPreview(shell, lab, signal, rightBelow);
  const grip = q('[data-auto-resize]');
  let visibleShare = 0;
  const maxShare = () => editor.editing ? SHARE.max : 0.38;
  const dockFolded = () => editor.editing ? false : !testOpen;
  const applyLayout = () => {
    const top = Math.round(body.getBoundingClientRect().top + window.scrollY);
    // 22: the page’s foot and the Lab’s own bar, which covered the last line (LIENS-13).
    const available = Math.max(VIEW_MIN + DOCK_MIN, window.innerHeight - top - 22);
    // While the level plays the view comes first — unless the graph was asked in large.
    const own = dock.dataset.view === 'wiring' ? prefs.share : prefs.rxShare;
    const focused = editor.editing && shell.hasAttribute('data-auto-focus');
    // ORCH-1 (docs/125, greg 2026-12-20): while editing, the graph always takes the centre; the 3D view lives only in the inspector.
    const central = editor.editing;
    shell.toggleAttribute('data-auto-central', central);
    // The right panel goes away (plan, dock folded, test): the card goes back to its view.
    if (!central) undockReaction();
    preview(central);
    const large = !central && prefs.big;
    const share = large ? (editor.editing ? 1 : BIG.test) : Math.min(own, maxShare());
    const viewMin = large && editor.editing ? BIG.view : VIEW_MIN;
    // The row of the views (« Réactions », « Câblage avancé ») is added to the panel, not taken from the graph.
    const head = q('.auto-head').offsetHeight;
    const heightAt = (value: number) => Math.max(DOCK_MIN, Math.min(available - viewMin - 6, Math.round(available * value) + head));
    const dockHeight = central ? available : dockFolded() ? 44 : heightAt(share);
    visibleShare = (dockHeight - head) / available;
    shell.style.setProperty('--auto-dock', `${dockHeight}px`);
    shell.style.setProperty('--auto-view', `${available - dockHeight - 6}px`);
    shell.style.setProperty('--auto-all', `${available}px`);
    dock.dataset.collapsed = String(dockFolded());
    shell.toggleAttribute('data-auto-large', large && !dockFolded());
    grip.hidden = central || large || dockFolded();
    const max = heightAt(maxShare());
    grip.setAttribute('aria-valuemin', String(heightAt(SHARE.min)));
    grip.setAttribute('aria-valuemax', String(max));
    grip.setAttribute('aria-valuenow', String(dockHeight));
    grip.setAttribute('aria-valuetext', dockHeight + ' pixels');
    grip.tabIndex = heightAt(SHARE.min) < max ? 0 : -1;
    // Three columns (NL-4, q. 580): the settings keep the whole height, unless the panel is widened
    // (or the atelier is in large, whose graph takes the whole width).
    // Under 1280 px the middle column is too narrow for the graph and the card: the panel keeps the width.
    const forced = prefs.big || window.innerWidth < WIDE_BELOW;
    shell.toggleAttribute('data-auto-wide', !central && (prefs.wide || forced));
    const wide = q<HTMLButtonElement>('[data-auto-wide]');
    wide.setAttribute('aria-pressed', String(prefs.wide || forced));
    wide.disabled = forced || focused;
    wide.hidden = bigButton.hidden = focused || central;
    wide.setAttribute('aria-label', prefs.wide ? 'Rétrécir le panneau' : 'Élargir le panneau');
    const collapse = q<HTMLButtonElement>('[data-auto-collapse]');
    // ORCH-1: nothing to fold while editing (the 3D view stays in the inspector); the arrow folds the panel under the test.
    collapse.hidden = editor.editing;
    collapse.innerHTML = icon(dockFolded() ? 'up' : 'down');
    collapse.setAttribute('aria-pressed', String(dockFolded()));
    collapse.setAttribute('aria-label', dockFolded() ? 'Déplier le panneau' : 'Replier le panneau');
    view.invalidate();
    return available;
  };
  q<HTMLButtonElement>('[data-auto-collapse]').onclick = () => {
    if (editor.editing) { prefs.collapsed = !prefs.collapsed; if (prefs.collapsed) focusColumns(false); savePrefs(); } else testOpen = !testOpen;
    applyLayout();
  };
  q<HTMLButtonElement>('[data-auto-wide]').onclick = () => { prefs.wide = !prefs.wide; savePrefs(); applyLayout(); };
  const bigButton = q<HTMLButtonElement>('[data-auto-big]');
  bigButton.setAttribute('aria-pressed', String(prefs.big));
  bigButton.onclick = () => { prefs.big = !prefs.big; savePrefs(); bigButton.setAttribute('aria-pressed', String(prefs.big)); applyLayout(); };
  const applyFit = () => { fitButton.setAttribute('aria-pressed', String(prefs.fit)); view.setFit(prefs.fit); };
  fitButton.onclick = () => { prefs.fit = !prefs.fit; savePrefs(); applyFit(); };
  if (!prefs.fit && prefs.zoom !== 1) view.zoomTo(prefs.zoom);
  for (const button of host.querySelectorAll<HTMLButtonElement>('[data-auto-zoom]')) {
    button.onclick = () => {
      if (button.dataset.autoZoom === 'reset') view.zoomTo(1);
      else view.zoomBy(button.dataset.autoZoom === 'in' ? ZOOM.step : 1 / ZOOM.step);
    };
  }

  // ---- Search: the nodes found stand out, Entrée walks through them (docs/44, B15) ---------------
  let matches: string[] = [];
  let matchAt = 0;
  let walked = false;
  /** Runs the search again; `step` moves to the next (1) or previous (−1) node found, `show` brings it into view. */
  function search(step = 0, show = true) {
    const text = findInput.value.trim();
    if (!text) {
      matches = [];
      foundText.textContent = '';
      return view.setFound(undefined);
    }
    matches = findNodes(shown, text, type => mechanismNames[type]);
    matchAt = matches.length ? (Math.min(matchAt, matches.length - 1) + step + matches.length) % matches.length : 0;
    foundText.textContent = matches.length ? `${matchAt + 1}/${matches.length}` : 'aucun';
    view.setFound(matches, show ? matches[matchAt] : undefined);
  }
  findInput.oninput = () => { matchAt = 0; walked = false; search(); };
  findInput.onkeydown = event => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      findInput.value = '';
      search();
      return canvas.focus();
    }
    if (event.key !== 'Enter') return;
    event.preventDefault();
    // The first Entrée picks the node already shown; the next ones walk on.
    search(walked ? (event.shiftKey ? -1 : 1) : 0);
    walked = true;
    const id = matches[matchAt];
    if (!id) return;
    if (editor.editing) { view.selectWire(undefined); editor.select(id); syncCut(); } else view.select(id, true);
    report(`${matchAt + 1}/${matches.length} — « ${label(id)} ».`);
  };
  // Ctrl+F from the graph or from the page goes to this search: the browser's own finds nothing in a drawing.
  window.addEventListener('keydown', event => {
    if (!on || rules.shown || !(event.ctrlKey || event.metaKey) || event.altKey || event.key.toLowerCase() !== 'f') return;
    if (event.target !== document.body && !dock.contains(event.target as Node)) return;
    event.preventDefault();
    event.stopPropagation();
    if (dockFolded()) q<HTMLButtonElement>('[data-auto-collapse]').click();
    if (dock.dataset.view === 'reactions') reactionsPanel.showList();
    const field = overview && mixed ? mixed.search : dock.dataset.view === 'reactions' ? q<HTMLInputElement>('[data-rx-find]') : findInput;
    field.focus();
    field.select();
  }, { capture: true, signal });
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
  const clampShare = (value: number) => Math.max(SHARE.min, Math.min(maxShare(), value));
  grip.addEventListener('pointerdown', event => {
    if (grip.hidden || grip.tabIndex < 0 || event.button !== 0) return;
    grip.setPointerCapture(event.pointerId);
    const startY = event.clientY;
    const key = dock.dataset.view === 'wiring' ? 'share' : 'rxShare';
    const startShare = prefs[key];
    const available = applyLayout();
    const startVisible = visibleShare;
    const move = (moveEvent: PointerEvent) => { prefs[key] = clampShare(startVisible + (startY - moveEvent.clientY) / available); applyLayout(); };
    grip.addEventListener('pointermove', move, { signal });
    const finish = (end: PointerEvent) => {
      grip.removeEventListener('pointermove', move);
      grip.removeEventListener('pointerup', finish);
      grip.removeEventListener('pointercancel', finish);
      if (end.type === 'pointercancel') { prefs[key] = startShare; applyLayout(); }
      else savePrefs();
    };
    grip.addEventListener('pointerup', finish, { signal });
    grip.addEventListener('pointercancel', finish, { signal });
  }, { signal });
  grip.addEventListener('keydown', event => {
    if (grip.hidden || grip.tabIndex < 0 || !['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    const key = dock.dataset.view === 'wiring' ? 'share' : 'rxShare';
    prefs[key] = event.key === 'Home' ? SHARE.min : event.key === 'End' ? maxShare()
      : clampShare(visibleShare + (event.key === 'ArrowUp' ? 0.04 : -0.04));
    savePrefs();
    applyLayout();
  }, { signal });
  window.addEventListener('resize', () => { if (on) applyLayout(); }, { signal });
  const topWatch = new ResizeObserver(() => { if (on) applyLayout(); });
  const topBar = host.querySelector<HTMLElement>('.studio-top');
  if (topBar) topWatch.observe(topBar);

  // ---- Controls --------------------------------------------------------------------------------
  groupSelect.onchange = () => { choice = groupSelect.value; render(); };
  readButton.onclick = () => setRead(!rules.shown);
  whyButton.onclick = () => { if (whyOn) closeWhy(); else void why(tools.chosen); };
  q<HTMLButtonElement>('[data-auto-why-close]').onclick = closeWhy;
  // A « Combiner » block picked in the graph changes its rule in place: same inputs, same wires.
  combineSelect.onchange = () => {
    const current = room();
    const picked = editor.selection;
    if (!current || !picked || !editor.editing || !isGate(picked.mechanism?.type)) return;
    const [kind, count] = combineSelect.value.split(':') as [GateKind, string | undefined];
    const least = Number(count ?? 1);
    const says = kind === 'and' ? 'toutes ses entrées le sont' : kind === 'xor' ? 'une seule de ses entrées l’est' : least > 1 ? `au moins ${least} de ses entrées le sont` : 'au moins une de ses entrées l’est';
    if (commit(switchGate(current, picked.id, kind, least), picked.id)) report(`« ${label(picked.id)} » est maintenant actif quand ${says}. Ses fils n’ont pas changé.`);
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
  cutButton.onclick = () => void (cut() || removePicked() || removeChosen());
  copyButton.onclick = () => duplicate();
  /** How many times the same copy was pasted: each paste stands 25 cm further, as in « Construire ». */
  let pasted = { key: '', count: 0 };

  // Keys pressed on the graph come here before the 3D editor's own shortcuts.
  const hooks: PoseHooks = {
    // Keys posed on an object for a mouvement of a reaction (docs/46 § 6.5): the card decides.
    offset: id => reactionsPanel.offset(id),
    record: (candidate, current) => reactionsPanel.record(candidate, current),
    turn: (axis, degrees, ids) => reactionsPanel.turn(axis, degrees, ids),
    previewTarget: reactionsPanel.poseTarget,
    key(event) {
      if (reactionsPanel.keyDown(event)) return true;
      // A block being dragged from the palette: Échap drops the gesture, not the selection.
      if (event.key === 'Escape' && cancelDrag) { cancelDrag(); return true; }
      // « ⌖ » waiting for an object: Échap gives up the designation, not the selection.
      if (event.key === 'Escape' && reactionsPanel.cancel()) return true;
      const ctrl = (event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey;
      const letter = ctrl ? event.key.toLowerCase() : '';
      // A new « Copier », from the graph or from the view: the next paste starts 25 cm away again.
      if (letter === 'c') pasted = { key: '', count: 0 };
      if (document.activeElement !== canvas) return false;
      // Arrows, Entrée, L, F2, the menu key: the graph without a pointer.
      if (gestures.key(event)) return true;
      if (letter === 'd') { duplicate(); return true; }
      if (letter === 'c') {
        // The editor copies as it always does; here is said what « Coller » will do on the graph.
        const count = picked().length;
        if (count) report(`${count > 1 ? `${count} nœuds copiés` : `« ${label(picked()[0]!)} » copié`} : Ctrl+V sur le graphe ${count > 1 ? 'les' : 'le'} colle avec ${count > 1 ? 'leurs' : 'ses'} fils.`);
        return false;
      }
      if (letter === 'v') {
        // What was copied and is a node of the graph is pasted with its wiring; anything else is left to the editor.
        const ids = editor.copiedIds.filter(id => full.nodes.some(node => node.id === id));
        if (!ids.length) return false;
        const key = ids.join(' ');
        pasted = { key, count: pasted.key === key ? pasted.count + 1 : 1 };
        duplicate(ids, 0.25 * pasted.count);
        return true;
      }
      // Entrée on the wire picked opens its rule, to change it where it is said.
      if (event.key === 'Enter' && view.wire) { openRule(view.wire); return true; }
      if (event.key !== 'Delete' && event.key !== 'Backspace') return false;
      // The wire picked, else the logic blocks of a multiple selection, else the logic block picked; a room object is left to the editor.
      if (cut() || removePicked() || removeChosen()) return true;
      // Objects of the room: the editor answers. What it refuses is said here too, where the author looks.
      const before = room();
      if (picked().length) queueMicrotask(() => { if (on && room() === before) report(host.querySelector('[data-edit-message]')?.textContent ?? ''); });
      return false;
    },
  };

  function sync() {
    if (!on) return;
    const editing = editor.editing;
    const mode = editing ? 'edit' : 'test';
    if (documentSession !== editor.documentSession) {
      documentSession = editor.documentSession;
      isolation = undefined;
      shownRoom = undefined;
      resetNavigation();
      logicIndex.reset();
    }
    if (shell.dataset.automate !== mode) {
      // Back from a test: its speed and its forced signals end with it.
      if (shell.dataset.automate === 'test') tools.leave();
      resetNavigation();
      shell.dataset.automate = mode;
      testOpen = false;
      reactionsPanel.test(!editing);
      applyLayout();
      editor.previewOnly(editing);
      if (editing) editor.setPose(hooks);
      else tools.enter();
      report(editing ? '' : 'Le niveau joue : les fils allumés portent un signal. Cliquez un nœud pour le commander (⚑ : forcé), « Lancer… » fait partir une animation. « Éditer » revient à l’atelier.');
    }
    clearInterval(poll);
    // The values follow the game four times a second; the graph is redrawn only when one changed.
    // In « Réactions » the graph is hidden: only the panel follows the game.
    poll = editing ? 0 : window.setInterval(() => {
      if (lab.session().world.room !== shownRoom) render();
      else { if (dock.dataset.view === 'wiring') watch(); tools.refresh(); }
      reactionsPanel.live();
    }, 250);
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
      // ORCH-G1: the selection found on arrival is the one of « Construire »; it waits in the summary.
      mixed?.arrive();
      leftBefore = host.querySelector<HTMLElement>('[data-left-tab][aria-selected="true"]');
      host.querySelector<HTMLElement>(`[data-left-tab="${prefs.left ?? 'logic'}"]`)?.click();
      shownRoom = undefined;
      wasEditing = undefined;
      sync();
      applyLayout();
      const links = full.edges.length;
      if (currentView() === 'reactions') {
        report(room()?.reactions?.length ? 'Atelier « Orchestrer » : les réactions de la salle sont à gauche ; un clic ouvre leur fiche. Le circuit des signaux reste dans « Câblage avancé ».'
          : 'Atelier « Orchestrer » : « + Réaction » écrit « Quand… faire… » à partir de l’objet sélectionné, « Modèles… » une énigme courante. Le circuit reste dans « Câblage avancé ».');
        return;
      }
      report(links ? 'Atelier « Orchestrer » : tirez un fil d’une sortie (à droite d’un nœud) vers une entrée, ou utilisez « Quand… alors… ». Un clic sur un nœud le sélectionne dans la vue.'
        : 'Atelier « Orchestrer » : rien n’est encore relié. Choisissez une source après « Quand », ce qu’elle commande après « alors », puis « Relier » — ou tirez un fil d’un nœud à l’autre.');
      return;
    }
    on = false;
    editor.previewOnly(false);
    clearInterval(poll);
    poll = 0;
    undockReaction();
    reactionsPanel.release();
    const session = lab.session();
    if (editor.editing) editor.setPose(undefined);
    else {
      tools.leave();
      // The game goes on once the atelier is closed: a pause set here would freeze it for good.
      session.setPaused(false);
    }
    toggle.setAttribute('aria-pressed', 'false');
    dock.hidden = true;
    resetNavigation();
    preview(false);
    shell.removeAttribute('data-auto-central');
    delete shell.dataset.automate;
    shell.removeAttribute('data-auto-large');
    shell.removeAttribute('data-auto-wide');
    closeWhy();
    stackPanel.close();
    for (const name of ['--auto-dock', '--auto-view', '--auto-all']) shell.style.removeProperty(name);
    if (leftBefore?.isConnected && leftBefore.dataset.leftTab !== 'animations' && leftBefore.dataset.leftTab !== 'logic') leftBefore.click();
    else host.querySelector<HTMLElement>('[data-left-tab="tree"]')?.click();
    leftBefore = null;
  }

  return {
    get on() { return on; },
    /** Turns the atelier on or off (the header segment « Orchestrer »). */
    toggle: () => setOn(!on),
    setOn,
    /** LIENS-1 (docs/140): opens the atelier on a line of the logic (from « À vérifier » or ZIA). */
    async showLine(target: LogicOpen) {
      await setOn(true);
      openLine(target, true);
    },
    /** « Réactions » on a reaction, or a new one from the selection (from the inspector of « Construire »). */
    async reactions(request: { readonly open: string } | { readonly create: 'when' | 'do' }) {
      await setOn(true);
      // The same place as a click in the graph: its sheet at the right, the graph kept (docs/140).
      if ('open' in request) { openLine({ at: 'reaction', id: request.open }); return; }
      createReaction(request.create);
    },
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
