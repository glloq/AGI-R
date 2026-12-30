import './level-dialog.css';
import { normalizeAnswer } from '../content/answers';
import { versionText, withAuthors } from '../content/level-identity';
import type { LevelIssue } from '../content/level-checks';
import { levelReview, reviewCount, withHold, withLowered } from '../content/level-review';
import type { LogicOpen } from '../content/level-logic';
import { snapToPalette } from '../content/palette-check';
import { GIVEN, withCapability, withSettings } from './robot-settings';
import { browserStyles, ports, type Room } from '../content/room';
import { resizeRoom, roomSize } from '../content/room-edit';
import { applyRoomStyle, roomStyles, type RoomStyleId } from '../content/room-styles';
import { describeError } from '../content/validation-messages';
import { bootTransmissions, shuffleBag } from '../loading/transmissions';
import { levelSequence } from '../loading/boot-screen';
import { neuralBootControls } from './level-boot-tab';
import { robotBootControls } from './level-robot-boot-tab';
import { GHOST_MESSAGE } from '../runtime/world';
import type { EditLight } from '../rendering/view';
import type { mountSandboxEditor } from './sandbox-editor';
import { ambienceControls, shadowSummary, type LightPart } from './lighting-panel';
import {
  BROWSER_STYLES, browserStyleLabels, clearGameCookies, createBrowserProtocol, gameCookies, gamePath,
  type BrowserCookie, type BrowserMessage, type BrowserProtocol,
} from './browser-protocol';
import { button, el, field, hint, tabStep } from './dom';
import { darkRoom } from '../content/engine-settings';
import { blinks, LANGUAGE_COLORS, NIGHT_GLOW, nightGlow } from '../content/light-language';
import { engineTab } from './level-engine-tab';
import { objectivesTab, without } from './level-objectives-tab';
import { mountLevelTexts } from './level-texts-tab';
import type { AiCastId } from '../content/ai-cast';
import { statsTab } from './level-stats-tab';

type Editor = ReturnType<typeof mountSandboxEditor>;
type Settings = NonNullable<Room['settings']>;
type Loading = NonNullable<Settings['loading']>;

const severityWords = { error: 'Erreur', warning: 'Avertissement', todo: 'À finir' } as const;

export type LevelTab = 'general' | 'ambience' | 'ghost' | 'browser' | 'loading' | 'engine' | 'objectives' | 'texts' | 'stats' | 'checks';

// Order of the norm (docs/103): what the level is (Général, Ambiance, Objectifs, Chargement),
// then its two protocols, then the control tabs, set apart by a thin line.
const TABS: readonly { id: LevelTab; label: string; hint: string; control?: boolean }[] = [
  { id: 'general', label: 'Général', hint: 'Titre, consigne, sortie du niveau' },
  { id: 'ambience', label: 'Ambiance', hint: 'Lumière, sons et vue de l’éditeur' },
  { id: 'objectives', label: 'Objectifs', hint: 'Étapes que le joueur doit prouver' },
  { id: 'texts', label: 'Textes', hint: 'Tout ce que le joueur lit ou entend, à relire et corriger au même endroit' },
  { id: 'loading', label: 'Chargement', hint: 'Écran de chargement et transmissions' },
  { id: 'ghost', label: 'Ghost Protocol', hint: 'Anciens codes d’archives reconnus par les terminaux' },
  { id: 'browser', label: 'Browser Protocol', hint: 'Messages de la console du navigateur et cookies du jeu' },
  { id: 'engine', label: 'Moteur & performances', hint: 'Ombres, profils, budget de rendu', control: true },
  { id: 'stats', label: 'Statistiques', hint: 'Ce que le jeu compte pendant une partie', control: true },
  { id: 'checks', label: 'Vérification', hint: 'Problèmes trouvés dans le niveau', control: true },
];

export type LevelDialogActions = {
  /** « Pièces » of the « Outils » tab: the rooms shaped in the 3D view. */
  openPlan(): void;
  /** Floating panel of every light of the room. */
  openLights(): void;
  /** Leaves edit mode and plays the edited room (same runtime). */
  test(): void;
  /** The export dialog (JSON, or with its images). */
  export(): void;
  /** How the edit view is lit (editor tool, no effect in play). */
  view: { get(): EditLight; set(mode: EditLight): void };
  /** The Resource Monitor's modal (docs/51). */
  resources?(): void;
  /** R-01's settings, in the inspector (its row of the scene tree, greg 2026-12-11). */
  openRobot?(): void;
  /** Opens a line of the level's logic in the atelier that edits it (docs/140). */
  openLogic?(target: LogicOpen): void;
  /** Adds a piece of the catalogue at the centre of the view (« Poser une sortie »). */
  addPiece?(piece: string): void;
};


/**
 * « Réglages niveau » (docs/33-modal-reglages-niveau.md): every setting of the level that is not
 * building, placing or dressing objects, in one modal with tabs. Each change goes through the
 * editor like the inspector (validated, one undo step, draft); the footer tests or exports the
 * level. Loaded on the first click: nothing at the Lab start, nothing per frame.
 */
export function mountLevelDialog(host: HTMLElement, editor: Editor, actions: LevelDialogActions) {
  const dialog = el('dialog', { className: 'studio-modal level-dialog' });
  dialog.dataset.levelDialog = '';
  dialog.setAttribute('aria-labelledby', 'level-dialog-title');
  const heading = el('h2', { id: 'level-dialog-title' }, 'Réglages du niveau');
  const close = button('Fermer', () => dialog.close(), 'Fermer les réglages du niveau (Échap)');
  close.dataset.levelClose = '';
  close.dataset.close = '';
  const tablist = el('div', { className: 'level-tabs' });
  tablist.setAttribute('role', 'tablist');
  tablist.setAttribute('aria-label', 'Réglages du niveau');
  const panel = el('div', { className: 'level-panel' });
  panel.setAttribute('role', 'tabpanel');
  panel.tabIndex = 0;
  const count = el('button', { type: 'button', className: 'level-count' });
  count.onclick = () => show('checks');
  const message = el('output', { className: 'level-message' });
  // « Aperçu dans la vue » : the modal becomes a side panel, so the 3D view shows the ambience.
  // Docked in the inspector (lot CONSTRUIRE-3, note 16): the same button gives the large window back.
  const peek = button('Aperçu dans la vue', () => {
    if (docked) placeOpen(false);
    else setPeek(!dialog.classList.contains('level-peek'));
  }, 'Réduit les réglages sur le côté pour voir la vue 3D');
  peek.setAttribute('aria-pressed', 'false');
  peek.dataset.levelPeek = '';
  const setPeek = (on: boolean) => {
    dialog.classList.toggle('level-peek', on);
    peek.setAttribute('aria-pressed', String(on));
    peek.textContent = on ? 'Agrandir les réglages' : 'Aperçu dans la vue';
  };
  const test = button('Tester le niveau', () => { dialog.close(); actions.test(); }, 'Ferme les réglages et joue le niveau édité');
  const exporter = button('Exporter…', () => { dialog.close(); actions.export(); }, 'Niveau en JSON, ou avec ses images');
  test.dataset.levelTest = '';
  exporter.dataset.levelExport = '';
  dialog.append(
    // « Fermer » at the bottom right, the red cross in the top right corner (lot LAB-1).
    el('header', { className: 'level-head' }, heading),
    tablist, panel,
    el('footer', { className: 'level-foot' }, count, message, el('span', { className: 'level-foot-actions' }, peek, test, exporter, close)),
  );
  host.querySelector('[data-studio]')!.append(dialog);
  /**
   * Opened from the scene tree, the settings take the inspector's place, beside the view, without
   * a modal (lot CONSTRUIRE-3, greg's note 16); the header button keeps the large window.
   */
  let docked = false;
  const inspector = host.querySelector<HTMLElement>('[data-panel="right"]');
  const placeOpen = (dock: boolean) => {
    // A folded inspector: the large window instead.
    const wanted = dock && Boolean(inspector?.getClientRects().length);
    if (dialog.open && wanted === docked) return;
    if (dialog.open) dialog.close();
    docked = wanted;
    dialog.classList.toggle('level-docked', docked);
    if (docked) {
      inspector!.prepend(dialog);
      inspector!.dataset.levelDocked = '';
      inspector!.scrollTop = 0;
      setPeek(true);
      dialog.show();
    } else {
      host.querySelector('[data-studio]')!.append(dialog);
      setPeek(false);
      dialog.showModal();
    }
  };
  dialog.addEventListener('close', () => { if (inspector) delete inspector.dataset.levelDocked; });
  dialog.addEventListener('keydown', event => {
    if (docked && event.key === 'Escape') { event.preventDefault(); dialog.close(); }
  });

  const tabs = new Map<LevelTab, HTMLButtonElement>();
  for (const { id, label, hint: tip, control } of TABS) {
    const tab = el('button', { type: 'button', id: `level-tab-${id}` }, label);
    tab.setAttribute('role', 'tab');
    tab.dataset.levelTab = id;
    tab.title = tip;
    if (control && !TABS.some(other => other.control && tabs.has(other.id))) tab.classList.add('level-tab-control');
    tab.onclick = () => show(id);
    tabs.set(id, tab);
    tablist.append(tab);
  }
  // Arrows move between tabs (WAI-ARIA tabs pattern).
  tablist.addEventListener('keydown', event => {
    const order = TABS.map(tab => tab.id);
    const step = tabStep(event.key, order.indexOf(current), order.length);
    const next = step === undefined ? undefined : order[step];
    if (!next) return;
    event.preventDefault();
    show(next);
    tabs.get(next)!.focus();
  });
  // Undo and redo while the modal has the focus (text fields keep their own undo).
  dialog.addEventListener('keydown', event => {
    const target = event.target as HTMLElement;
    const typing = target instanceof HTMLTextAreaElement || (target instanceof HTMLInputElement && /^(text|search|number|)$/.test(target.type));
    if (!(event.ctrlKey || event.metaKey) || typing) return;
    const key = event.key.toLowerCase();
    if (key !== 'z' && key !== 'y') return;
    event.preventDefault();
    if (key === 'z') editor.undo(); else editor.redo();
    render(true);
  });
  // The editor's messages (refused change, style applied…) are shown in the footer too.
  const editMessage = host.querySelector<HTMLElement>('[data-edit-message]');
  const mirror = editMessage ? new MutationObserver(() => { message.value = editMessage.textContent ?? ''; }) : undefined;
  if (editMessage) mirror!.observe(editMessage, { childList: true, characterData: true, subtree: true });

  let current: LevelTab = 'general';
  try {
    const saved = localStorage.getItem('agi-r-level-tab') as LevelTab | null;
    if (saved && TABS.some(tab => tab.id === saved)) current = saved;
  } catch { /* storage unavailable: first tab */ }
  let focusPart: LightPart | undefined;
  let shown = '';

  function show(tab: LevelTab) {
    current = tab;
    try { localStorage.setItem('agi-r-level-tab', tab); } catch { /* not remembered */ }
    render(true);
  }

  function commit(room: Room) {
    return editor.commit(room);
  }

  function updateCount(room: Room) {
    const issues = levelReview(room);
    const { errors, warnings, text } = reviewCount(issues);
    count.textContent = text;
    count.dataset.severity = errors ? 'error' : warnings ? 'warning' : 'ok';
    tabs.get('checks')!.textContent = errors + warnings ? `Vérification (${errors + warnings})` : 'Vérification';
    return issues;
  }

  /** Rebuilds the active tab after a change of the document; never under a field being typed in. */
  function render(force = false) {
    const room = editor.document;
    if (!room) {
      panel.replaceChildren(hint('Passez en « Éditer » pour régler le niveau.'));
      return;
    }
    const key = JSON.stringify([current, room]);
    updateCount(room);
    // A field being typed in keeps its panel (rebuilt when the focus leaves); buttons do not.
    const typing = document.activeElement instanceof HTMLElement && panel.contains(document.activeElement) && document.activeElement.matches('input, textarea, select');
    if (!force && (key === shown || (typing && current !== 'texts'))) return;
    shown = key;
    // Docked in the inspector, the title stays on one line (the level's name is in the bar above).
    heading.textContent = docked ? 'Réglages du niveau' : `Réglages du niveau — « ${room.title} »`;
    for (const [id, tab] of tabs) {
      tab.setAttribute('aria-selected', String(id === current));
      tab.tabIndex = id === current ? 0 : -1;
    }
    panel.setAttribute('aria-labelledby', `level-tab-${current}`);
    panel.dataset.tab = current;
    if (current === 'texts') {
      // It keeps its nodes, its search and its place in the list from one drawing to the next.
      if (texts.element.parentNode !== panel) panel.replaceChildren(texts.element);
      texts.render();
      return;
    }
    const engine = (level: Room) => engineTab(level, {
      commit: next => commit(withSettings(editor.document!, { engine: next })),
      canvas: () => document.querySelector<HTMLCanvasElement>('canvas[data-robot-model]'),
      target: next => commit(withSettings(editor.document!, { resources: { target: next } })),
      ...(actions.resources ? { resources: () => { dialog.close(); actions.resources!(); } } : {}),
    });
    const objectives = (level: Room) => objectivesTab(level, next => {
      const rest = without(editor.document!, 'objectives');
      return commit(next ? { ...rest, objectives: next } : rest);
    });
    const stats = (level: Room) => statsTab(level, next => {
      const rest = without(editor.document!, 'stats');
      return commit(next ? { ...rest, stats: next } : rest);
    });
    const builders: Record<Exclude<LevelTab, 'texts'>, (room: Room) => Node[]> = { general, objectives, stats, ambience, ghost, browser, loading, engine, checks };
    panel.replaceChildren(...builders[current](room));
    if (current === 'ambience' && focusPart) {
      const part = panel.querySelector<HTMLElement>(`[data-light-part="${focusPart}"]`);
      if (part) {
        part.dataset.focused = 'true';
        part.scrollIntoView({ block: 'nearest' });
      }
    }
  }

  // ---- Général ----
  /** The level's sheet (docs/235): its authors, and what « Exporter le niveau » wrote at each version. */
  function sheet(room: Room): Node[] {
    const authors = el('input', { value: room.identity?.authors?.join(', ') ?? '', placeholder: 'facultatif, séparés par des virgules', autocomplete: 'off' });
    authors.dataset.levelAuthors = '';
    authors.onchange = () => { commit(withAuthors(editor.document!, authors.value.split(','))); };
    const versions = room.identity?.versions ?? [];
    const list = el('ul', { className: 'level-summary' }, ...versions.map(item => {
      const text = versionText(item);
      return el('li', {}, `${text[0]!.toUpperCase()}${text.slice(1)}`);
    }));
    list.dataset.levelVersions = String(versions.length);
    return [field('Auteurs', authors), ...(versions.length ? [list] : []),
      hint(`${versions.length ? '' : 'Pas encore de version. '}« Exporter le niveau » écrit dans le fichier la version, la date et ce qui a changé. Le jeu ne contient ni les noms ni les versions.`)];
  }
  function general(room: Room): Node[] {
    const title = el('input', { maxLength: 80, value: room.title, required: true });
    title.onchange = () => {
      const value = title.value.trim();
      if (value && value !== editor.document!.title) commit({ ...editor.document!, title: value });
    };
    const identifier = el('input', { value: room.id, readOnly: true });
    const copy = button('Copier', () => void navigator.clipboard?.writeText(room.id).catch(() => undefined));
    const nodes: Node[] = [
      el('h3', {}, 'Identité'),
      field('Titre du niveau', title),
      el('div', { className: 'level-inline' }, field('Identifiant (stable)', identifier), copy),
      ...sheet(room),
    ];
    const size = roomSize(room);
    if (size) {
      const inputs = (['width', 'depth', 'height'] as const).map(axis => el('input', {
        type: 'number', min: '2', max: axis === 'height' ? '4' : '12', step: '0.1', value: String(size[axis]),
      }));
      const apply = button('Redimensionner', () => {
        try {
          const [width, depth, height] = inputs.map(input => input.valueAsNumber) as [number, number, number];
          commit(resizeRoom(editor.document!, { width, depth, height }));
        } catch (error) {
          editor.report(describeError(error));
        }
      });
      nodes.push(el('h3', {}, 'Taille'), el('div', { className: 'studio-dimensions' }, field('Largeur (m)', inputs[0]!), field('Profondeur (m)', inputs[1]!), field('Hauteur (m)', inputs[2]!)), apply);
    }
    nodes.push(el('h3', {}, 'Structure'), hint(room.floorPlan
      ? `${room.floorPlan.rooms.length} pièce(s), ${room.floorPlan.doors.length} porte(s). Tout se modifie dans la vue 3D.`
      : 'Les pièces, murs et portes se modifient dans la vue 3D.'),
    button('Modifier les pièces dans la vue 3D', () => { dialog.close(); actions.openPlan(); }));
    const style = el('select');
    for (const [id, preset] of Object.entries(roomStyles)) style.add(new Option(preset.label, id));
    const dress = button('Appliquer le style', () => {
      try {
        if (commit(applyRoomStyle(editor.document!, style.value as RoomStyleId))) editor.report(`Style « ${style.selectedOptions[0]!.text} » appliqué (Ctrl+Z pour revenir).`);
      } catch (error) {
        editor.report(describeError(error));
      }
    }, 'Sol, murs, plafond, lumière et couleur des lampes ; mécanismes, marquages et images conservés');
    nodes.push(el('h3', {}, 'Style du niveau'), field('Style du niveau', style), dress);
    const textures = new Set(JSON.stringify(room.entities).match(/"tex-[a-z0-9-]+"/g) ?? []);
    const lights = room.entities.filter(entity => entity.mechanism?.type === 'light').length;
    const mechanisms = room.entities.filter(entity => entity.mechanism).length;
    const summary = el('ul', { className: 'level-summary' },
      el('li', {}, `${room.entities.length} objet(s), dont ${mechanisms} mécanisme(s), lampes comprises`),
      el('li', {}, `${room.links.length} liaison(s) de signal`),
      el('li', {}, `${lights} lumière(s)`),
      el('li', {}, `${textures.size} texture(s) importée(s)`));
    nodes.push(el('h3', {}, 'Résumé'), summary,
      hint('Le robot (départ, capsule, modes, capacités, batterie) se règle dans l’inspecteur : choisissez « Robot R‑01 » dans l’arborescence.'));
    return nodes;
  }

  // ---- Ambiance ----
  function ambience(room: Room): Node[] {
    const mode = el('select', {},
      el('option', { value: 'work' }, 'Lumière de travail (niveau lisible)'),
      el('option', { value: 'lit' }, 'Éclairage du jeu, toutes les lampes allumées'),
      el('option', { value: 'start' }, 'Éclairage du jeu, comme au départ'));
    mode.value = actions.view.get();
    mode.onchange = () => actions.view.set(mode.value as EditLight);
    const summary = el('ul', { className: 'lighting-summary' }, ...shadowSummary(room).map(({ profile, text }) => {
      const item = el('li', {}, text);
      item.dataset.shadowProfile = profile;
      return item;
    }));
    const lights = room.entities.filter(entity => entity.mechanism?.type === 'light').length;
    return [
      el('div', { className: 'level-columns' },
        el('div', {}, hint('Base de toutes les pièces : une pièce sans réglage propre la copie. Couleur et force de chaque pièce : arborescence › une pièce › « Lumière de la pièce ».'), ...ambienceControls(room, editor)),
        el('div', {},
          el('h3', {}, 'Vue en édition'), field('Vue en édition', mode),
          hint('Outil de l’éditeur seulement : le jeu garde l’éclairage du niveau.'),
          el('h3', {}, 'Ombres portées par profil'), summary,
          hint('L’ombre du spot fonctionnel est un indice : elle reste dans tous les profils.'),
          el('h3', {}, 'Sources lumineuses'),
          hint(`${lights} lumière(s) dans le niveau : intensité, portée, couleur et ombre de chacune.`),
          button('Sources lumineuses du niveau…', () => { dialog.close(); actions.openLights(); }),
          languageBlock(room))),
    ];
  }

  /** « Langage lumineux » (docs/engine/24): night glow of the controls, blink of temporary states. */
  function languageBlock(room: Room) {
    const language = room.settings?.lightLanguage;
    const glow = el('input', {
      type: 'range', min: String(NIGHT_GLOW.min), max: String(NIGHT_GLOW.max), step: String(NIGHT_GLOW.step), value: String(nightGlow(language)),
    });
    glow.dataset.nightGlow = '';
    glow.setAttribute('aria-label', 'Veilleuse des commandes');
    const shown = el('output', {}, nightGlow(language).toFixed(2).replace('.', ','));
    const blink = el('input', { type: 'checkbox', checked: blinks(language) });
    blink.dataset.blink = '';
    const change = () => {
      const value = Number(glow.value);
      // Defaults are written as nothing: a level that changes nothing keeps no block.
      const next = { ...(value === NIGHT_GLOW.default ? {} : { nightGlow: value }), ...(blink.checked ? {} : { blink: false }) };
      commit(withSettings(editor.document!, { lightLanguage: Object.keys(next).length ? next : undefined }));
    };
    glow.oninput = () => { shown.textContent = Number(glow.value).toFixed(2).replace('.', ','); };
    glow.onchange = change;
    blink.onchange = change;
    const dark = darkRoom(room.lighting);
    const swatches = el('p', { className: 'hint level-language-colors' }, 'Couleurs proposées pour les témoins : ',
      ...LANGUAGE_COLORS.flatMap(({ label, color }, index) => {
        const swatch = el('span', { className: 'level-swatch' });
        swatch.style.background = color;
        return [index ? ' · ' : '', swatch, ` ${label} ${color}`];
      }));
    const block = el('div', { className: 'level-language' },
      el('h3', {}, 'Langage lumineux'),
      field('Veilleuse des commandes', el('span', { className: 'inline' }, glow, ' ', shown)),
      hint(dark
        ? 'Lueur du témoin éteint des commandes que le robot actionne (interrupteurs, boutons, terminaux, serrures) : on les trouve dans le noir. 0 : aucune. Les marquages et les indices ne luisent jamais.'
        : 'Sans effet ici : la veilleuse ne s’allume que dans un niveau sombre (sans soleil, ambiance et soleils d’ambiance sous 0,4 au total).'),
      el('label', { className: 'inline' }, blink, ' Un bouton temporisé clignote tant que son délai court'),
      hint('Une fois par seconde, tous ensemble. Fixe avec « animations réduites ».'),
      swatches);
    block.dataset.lightLanguage = '';
    return block;
  }

  function select_(id: string) {
    dialog.close();
    editor.select(id);
  }

  // ---- Ghost Protocol ----
  function ghost(room: Room): Node[] {
    const block = el('div', { className: 'level-ghost' });
    block.dataset.levelGhost = '';
    const settings = room.settings?.ghostProtocol;
    const enabled = el('input', { type: 'checkbox', checked: settings?.enabled ?? false });
    const text = el('input', { maxLength: 240, value: settings?.message ?? '', placeholder: GHOST_MESSAGE });
    const change = () => {
      const latest = editor.document!;
      const ghostProtocol = enabled.checked || text.value.trim() ? { enabled: enabled.checked, message: text.value.trim() || undefined } : undefined;
      commit(withSettings(latest, { ghostProtocol }));
    };
    enabled.onchange = change;
    text.onchange = change;
    const terminals = room.entities.filter(entity => entity.mechanism?.type === 'terminal');
    const configured = terminals.filter(entity => entity.mechanism?.type === 'terminal' && entity.mechanism.ghost);
    const rows = terminals.map(entity => {
      const terminal = entity.mechanism?.type === 'terminal' ? entity.mechanism : undefined;
      return el('tr', {},
        el('td', {}, button(entity.label, () => select_(entity.id), 'Sélectionner ce terminal (ses anciens codes se règlent dans l’inspecteur)')),
        el('td', {}, String(terminal?.answers.length ?? 0)),
        el('td', {}, String(terminal?.ghost?.answers.length ?? 0)),
        el('td', {}, terminal?.ghost?.message ? 'propre' : 'du niveau'));
    });
    block.append(el('h3', {}, 'Ghost Protocol'),
      hint('Anciens codes d’archives fictives reconnus par les terminaux : une réaction humoristique, jamais une solution ni une sanction.'),
      el('label', { className: 'inline' }, enabled, ' Activer pour ce niveau'), field('Message par défaut', text),
      hint(configured.length
        ? `Terminaux configurés : ${configured.map(entity => entity.label).join(', ')}.`
        : 'Aucun terminal n’a d’ancien code : réglez-les dans l’inspecteur d’un terminal.'));
    const nodes: Node[] = [block];
    if (terminals.length) {
      nodes.push(el('h3', {}, 'Terminaux du niveau'), el('table', { className: 'level-table' },
        el('thead', {}, el('tr', {}, el('th', {}, 'Terminal'), el('th', {}, 'Réponses'), el('th', {}, 'Anciens codes'), el('th', {}, 'Message'))),
        el('tbody', {}, ...rows)));
      // Preview: the same normalisation as World.submitAnswer, no game state touched.
      const which = el('select');
      for (const entity of terminals) which.add(new Option(entity.label, entity.id));
      const code = el('input', { maxLength: 80, placeholder: 'Code à essayer' });
      const result = el('output', { className: 'level-preview' });
      result.dataset.ghostPreview = '';
      const tryCode = () => {
        const latest = editor.document!;
        const terminal = latest.entities.find(entity => entity.id === which.value)?.mechanism;
        if (terminal?.type !== 'terminal' || !code.value.trim()) {
          result.value = '';
          return;
        }
        const given = normalizeAnswer(code.value);
        const level = latest.settings?.ghostProtocol;
        if (terminal.answers.some(answer => normalizeAnswer(answer) === given)) result.value = 'Accepté : la sortie du terminal s’active.';
        else if (level?.enabled && terminal.ghost?.answers.some(answer => normalizeAnswer(answer) === given)) result.value = `Ancien code : « ${terminal.ghost.message ?? level.message ?? GHOST_MESSAGE} »`;
        else result.value = terminal.ghost?.answers.some(answer => normalizeAnswer(answer) === given) ? 'Incorrect (ancien code, mais Ghost Protocol est désactivé).' : 'Incorrect.';
      };
      which.onchange = tryCode;
      code.oninput = tryCode;
      nodes.push(el('h3', {}, 'Essayer un code'), el('div', { className: 'level-inline' }, field('Terminal', which), field('Code', code)), result);
    }
    return nodes;
  }

  // ---- Browser Protocol ----
  function browser(room: Room): Node[] {
    const protocol: BrowserProtocol = room.settings?.browserProtocol ?? { console: [], cookies: [] };
    const sources = room.entities.filter(entity => entity.mechanism && ports[entity.mechanism.type].output === 'boolean');
    const save = (next: BrowserProtocol) => {
      const empty = !next.console.length && !next.cookies.length;
      commit(withSettings(editor.document!, { browserProtocol: empty ? undefined : next }));
    };
    const freshId = (prefix: string) => {
      const used = new Set([...protocol.console, ...protocol.cookies].map(item => item.id));
      let index = 1;
      while (used.has(`${prefix}-${index}`)) index++;
      return `${prefix}-${index}`;
    };
    const trigger = (item: BrowserMessage | BrowserCookie, change: (on: BrowserMessage['on']) => void) => {
      const select = el('select');
      select.add(new Option('À l’entrée dans le niveau (niveau jouable)', 'enter'));
      for (const entity of sources) {
        select.add(new Option(`Quand « ${entity.label} » s’active`, `on:${entity.id}`));
        select.add(new Option(`Quand « ${entity.label} » se désactive`, `off:${entity.id}`));
      }
      select.value = item.on.type === 'enter' ? 'enter' : `${item.on.value ? 'on' : 'off'}:${item.on.entity}`;
      select.onchange = () => {
        const [state, entity] = select.value.split(':');
        change(select.value === 'enter' ? { type: 'enter' } : { type: 'signal', entity: entity!, value: state === 'on' });
      };
      return field('Déclencheur', select);
    };
    const preview = createBrowserProtocol(protocol, { path: gamePath(), secure: location.protocol === 'https:' });
    const messages = protocol.console.map((item, index) => {
      const replace = (patch: Partial<BrowserMessage>) => save({ ...protocol, console: protocol.console.map((other, i) => i === index ? { ...other, ...patch } : other) });
      const text = el('textarea', { rows: 2, maxLength: 400, value: item.text });
      text.onchange = () => { if (text.value.trim()) replace({ text: text.value.trim() }); };
      const level = el('select', {}, new Option('log', 'log'), new Option('info', 'info'), new Option('warn (avertissement)', 'warn'));
      level.value = item.level;
      level.onchange = () => replace({ level: level.value as BrowserMessage['level'] });
      const style = el('select');
      for (const value of browserStyles) style.add(new Option(browserStyleLabels[value], value));
      style.value = item.style;
      style.onchange = () => replace({ style: style.value as BrowserMessage['style'] });
      const sample = el('code', { className: 'level-console-sample' }, item.text);
      sample.style.cssText = BROWSER_STYLES[item.style];
      const row = el('fieldset', { className: 'level-row' }, el('legend', {}, `Message ${item.id}`),
        field('Texte', text), el('div', { className: 'level-inline' }, trigger(item, on => replace({ on })), field('Niveau', level), field('Style', style)),
        sample,
        el('div', { className: 'level-inline' },
          button('Émettre maintenant', () => { preview.write(item); editor.report(`Message « ${item.id} » écrit dans la console du navigateur (F12).`); }),
          button('Supprimer', () => save({ ...protocol, console: protocol.console.filter((_, i) => i !== index) }))));
      row.dataset.browserMessage = item.id;
      return row;
    });
    const cookies = protocol.cookies.map((item, index) => {
      const replace = (patch: Partial<BrowserCookie>) => save({ ...protocol, cookies: protocol.cookies.map((other, i) => i === index ? { ...other, ...patch } : other) });
      const name = el('input', { maxLength: 38, value: item.name });
      name.onchange = () => replace({ name: name.value.trim() });
      const value = el('input', { maxLength: 200, value: item.value });
      value.onchange = () => replace({ value: value.value.trim() });
      const age = el('select', {}, new Option('Jusqu’à la fermeture du navigateur', ''));
      for (let days = 1; days <= 7; days++) age.add(new Option(`${days} jour${days > 1 ? 's' : ''}`, String(days)));
      age.value = item.maxAgeDays ? String(item.maxAgeDays) : '';
      age.onchange = () => replace({ maxAgeDays: age.value ? Number(age.value) : undefined });
      const row = el('fieldset', { className: 'level-row' }, el('legend', {}, `Cookie ${item.id}`),
        el('div', { className: 'level-inline' }, field('Nom (agi-r-…)', name), field('Valeur', value)),
        el('div', { className: 'level-inline' }, trigger(item, on => replace({ on })), field('Durée', age)),
        el('div', { className: 'level-inline' },
          button('Poser maintenant', () => { preview.write(item); refreshPresent(); }),
          button('Supprimer', () => save({ ...protocol, cookies: protocol.cookies.filter((_, i) => i !== index) }))));
      row.dataset.browserCookie = item.id;
      return row;
    });
    const addMessage = button('Ajouter un message console', () => save({
      ...protocol, console: [...protocol.console, { id: freshId('message'), on: { type: 'enter' }, level: 'info', style: 'terminal', text: '[R-01/legacy] Journal d’une ancienne installation.' }],
    }));
    addMessage.disabled = protocol.console.length >= 12;
    const addCookie = button('Ajouter un cookie', () => save({
      ...protocol, cookies: [...protocol.cookies, { id: freshId('cookie'), on: { type: 'enter' }, name: `agi-r-${freshId('cookie')}`, value: 'R01-ARCHIVE' }],
    }));
    addCookie.disabled = protocol.cookies.length >= 4;
    const present = el('ul', { className: 'level-summary' });
    present.dataset.gameCookies = '';
    const refreshPresent = () => {
      const list = gameCookies();
      present.replaceChildren(...(list.length ? list.map(cookie => el('li', {}, `${cookie.name} = ${cookie.value}`)) : [el('li', {}, 'Aucun cookie du jeu.')]));
    };
    refreshPresent();
    const clear = button('Effacer les cookies du jeu', () => {
      const removed = clearGameCookies();
      refreshPresent();
      editor.report(`${removed} cookie(s) du jeu effacé(s).`);
    });
    return [
      hint('Journaux fictifs dans la console du navigateur (F12) et cookies de jeu « agi-r-… », écrits quand le niveau devient jouable ou quand un mécanisme change. Le jeu ne les relit jamais : jamais nécessaires pour finir un niveau, sans requête ni suivi. Rien n’est écrit pendant l’édition.'),
      el('div', { className: 'level-columns' },
        el('div', {}, el('h3', {}, `Messages console (${protocol.console.length}/12)`), ...messages, addMessage),
        el('div', {}, el('h3', {}, `Cookies (${protocol.cookies.length}/4)`), ...cookies, addCookie,
          el('h3', {}, 'Cookies présents dans ce navigateur'), present, clear,
          hint(`Limités au chemin du jeu (${gamePath()}), SameSite=Strict, 7 jours au plus. Une valeur ne peut pas être la vraie réponse d’un terminal.`))),
    ];
  }

  // ---- Chargement ----
  function loading(room: Room): Node[] {
    const screen: Loading = room.settings?.loading ?? { mode: 'mix', transmissions: [] };
    const save = (next: Loading) => {
      const empty = !next.title && !next.transmissions.length && !next.boot && !next.robot;
      commit(withSettings(editor.document!, { loading: empty ? undefined : next }));
    };
    const title = el('input', { maxLength: 60, value: screen.title ?? '', placeholder: 'TRANSMISSION INTERNE · R-01' });
    title.onchange = () => save({ ...screen, title: title.value.trim() || undefined });
    const mode = el('select', {},
      new Option('Messages du niveau, puis ceux du jeu', 'mix'),
      new Option('Messages du niveau seulement', 'level'));
    mode.value = screen.mode;
    mode.onchange = () => save({ ...screen, mode: mode.value as Loading['mode'] });
    const texts = el('textarea', { rows: 8, value: screen.transmissions.map(item => item.text).join('\n') });
    texts.dataset.field = 'loading-texts';
    texts.onchange = () => {
      const lines = texts.value.split('\n').map(line => line.trim()).filter(Boolean);
      if (lines.length > 12) {
        editor.report('Au plus 12 messages de chargement.');
        return;
      }
      // Stable ids: a text kept keeps its id, a new one takes the next free number.
      const known = new Map(screen.transmissions.map(item => [item.text, item.id]));
      const used = new Set<string>();
      const transmissions = lines.map(text => {
        let id = known.get(text);
        if (!id || used.has(id)) {
          let index = 1;
          while (used.has(`message-${index}`) || screen.transmissions.some(item => item.id === `message-${index}` && item.text !== text)) index++;
          id = `message-${index}`;
        }
        used.add(id);
        return { id, text };
      });
      save({ ...screen, transmissions });
    };
    // Preview of the loading card, with the very sequence the boot screen will use.
    const card = el('div', { className: 'level-loading-preview' });
    card.dataset.loadingPreview = '';
    const label = el('span', { className: 'level-loading-label' }, screen.title ?? 'TRANSMISSION INTERNE · R-01');
    const line = el('p', {});
    card.append(el('strong', {}, 'Chargement de la scène…'), label, line);
    let next = levelSequence({ title: screen.title, mode: screen.mode, texts: screen.transmissions.map(item => item.text) }, shuffleBag(bootTransmissions()));
    line.textContent = next();
    const step = button('Message suivant', () => { line.textContent = next(); });
    const restart = button('Recommencer', () => {
      next = levelSequence({ title: screen.title, mode: screen.mode, texts: screen.transmissions.map(item => item.text) }, shuffleBag(bootTransmissions()));
      line.textContent = next();
    });
    return [
      hint('Messages affichés pendant le chargement de ce niveau, dans le jeu seulement (panneau Zindustries du Neural Boot, après son propre message ; le Lab a sa petite fenêtre de chargement) : le premier aussitôt, puis un toutes les 6 secondes. Aucune attente n’est ajoutée : un chargement court n’en montre qu’un, brièvement. Un message de chargement ne doit donc jamais être indispensable.'),
      el('div', { className: 'level-columns' },
        el('div', {},
          field('Étiquette (remplace « TRANSMISSION INTERNE · R-01 »)', title),
          field('Ordre', mode),
          field('Messages (un par ligne, 12 au plus, 160 caractères chacun)', texts)),
        el('div', {}, el('h3', {}, 'Aperçu'), card, el('div', { className: 'level-inline' }, step, restart))),
      el('div', { className: 'level-boot' }, ...neuralBootControls(screen.boot, boot => save({ ...screen, boot }), {
        title: room.title, loading: { title: screen.title, mode: screen.mode, texts: screen.transmissions.map(item => item.text) },
      })),
      el('div', { className: 'level-boot level-robot-boot' }, ...robotBootControls(screen.robot, robot => save({ ...screen, robot }))),
    ];
  }

  // ---- Textes ----
  const texts = mountLevelTexts({
    room: () => editor.document ?? undefined,
    commit: (room, plan) => (plan ? editor.commitPlan(room) : commit(room)),
    report: text => editor.report(text),
    open(target) {
      if (target.at === 'tab') { show(target.tab); return; }
      dialog.close();
      if (target.at === 'rooms') actions.openPlan();
      else actions.openLogic?.(target);
    },
  });

  // ---- Vérification ----
  function checks(room: Room): Node[] {
    const issues = levelReview(room);
    if (!issues.length) return [hint('Aucun problème détecté. Ces vérifications ne prouvent pas que le niveau est soluble : testez-le.')];
    const tabNames: Record<NonNullable<LevelIssue['tab']>, string> = {
      general: 'Général', ambience: 'Ambiance', objectives: 'Objectifs', robot: 'Robot', ghost: 'Ghost Protocol', browser: 'Browser Protocol', loading: 'Chargement', engine: 'Moteur & performances',
    };
    const list = el('ul', { className: 'level-issues' }, ...issues.map(issue => {
      const item = el('li', {}, el('span', { className: 'level-severity' }, severityWords[issue.severity]), ` ${issue.text} `);
      item.dataset.severity = issue.severity;
      if (issue.entity) item.append(button('Sélectionner', () => select_(issue.entity!)));
      if (issue.open && actions.openLogic) {
        const target = issue.open;
        const go = button('Ouvrir', () => { dialog.close(); actions.openLogic!(target); }, 'Ouvrir la ligne concernée, dans l’onglet qui la règle');
        go.dataset.reviewOpen = target.at;
        item.append(go);
      }
      if (issue.add && actions.addPiece) {
        const { piece, label } = issue.add;
        const add = button(label, () => { dialog.close(); actions.addPiece!(piece); }, 'Posée dans la dernière pièce où R-01 arrive, et choisie : glissez-la où vous voulez');
        add.dataset.reviewAdd = piece;
        item.append(add);
      }
      // The robot's settings are in the inspector (its row of the scene tree): the dialog closes.
      if (issue.tab === 'robot') {
        if (actions.openRobot) item.append(button('Régler le robot (inspecteur)', () => { dialog.close(); actions.openRobot!(); }));
      } else if (issue.tab) item.append(button(`Ouvrir « ${tabNames[issue.tab]} »`, () => show(issue.tab as LevelTab)));
      if (issue.hold) {
        const { hold } = issue;
        const give = button(`Laisser ${hold.seconds} s`, () => { commit(withHold(editor.document!, hold)); });
        give.dataset.levelFix = 'hold';
        item.append(give);
      }
      if (issue.lower) {
        const { lower } = issue;
        const give = button('Baisser', () => { commit(withLowered(editor.document!, lower)); }, 'À la hauteur des mains de R-01');
        give.dataset.levelFix = 'lower';
        item.append(give);
      }
      if (issue.fix && issue.fix !== 'palette') {
        const { fix } = issue;
        const give = button(GIVEN[fix].label, () => { if (commit(withCapability(editor.document!, fix))) editor.report(GIVEN[fix].done); });
        give.dataset.levelFix = fix;
        item.append(give);
      }
      if (issue.fix === 'palette') {
        const fix = button('Tout ramener à la palette', () => {
          const { room: next, changed, kept } = snapToPalette(editor.document!);
          if (changed && commit(next)) editor.report(`${changed} couleur(s) ramenée(s) à la palette du niveau${kept ? ` ; ${kept} laissée(s) sur des objets à mécanisme` : ''} (Ctrl+Z pour revenir).`);
        });
        fix.dataset.levelFix = 'palette';
        fix.title = 'Chaque couleur hors palette devient la couleur de la palette la plus proche, en une étape. Les témoins et les objets à mécanisme ne changent pas.';
        item.append(fix);
      }
      return item;
    }));
    return [list, hint('Erreur : le niveau ne se joue pas tel quel. Avertissement : erreur probable, à vous de juger (un autre niveau de la campagne peut la régler). À finir : rien de cassé, le niveau n’est pas terminé.')];
  }

  const unsubscribe = editor.onChange(() => { if (dialog.open) render(); });
  // Back in the panel after a change made outside it (undo in the view, selection…).
  // Not when the focus goes to another control of the panel (a button pressed right after a field):
  // rebuilt between its mousedown and mouseup, the button would never get its click.
  panel.addEventListener('focusout', event => {
    if (event.relatedTarget instanceof Node && panel.contains(event.relatedTarget)) return;
    queueMicrotask(() => { if (dialog.open && !panel.contains(document.activeElement)) render(); });
  });

  return {
    /** Opens on a tab (the last one by default), at a light part for the ambience. */
    open(tab?: LevelTab, part?: LightPart, dock = false) {
      if (tab) current = tab;
      focusPart = part;
      render(true);
      placeOpen(dock);
      // The title follows where the settings sit (docked: one short line).
      heading.textContent = docked ? 'Réglages du niveau' : `Réglages du niveau — « ${editor.document?.title ?? ''} »`;
      if (current === 'texts') texts.arrive();
    },
    /** « Textes », on what this AI says (docs/231). */
    openTexts(who: AiCastId) {
      texts.only(who);
      this.open('texts');
    },
    close() { if (dialog.open) dialog.close(); },
    get isOpen() { return dialog.open; },
    dispose() {
      unsubscribe();
      mirror?.disconnect();
      dialog.remove();
    },
  };
}

export type LevelDialog = ReturnType<typeof mountLevelDialog>;
