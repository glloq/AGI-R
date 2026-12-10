import './level-dialog.css';
import { normalizeAnswer } from '../content/answers';
import { levelIssues, type LevelIssue } from '../content/level-checks';
import { snapToPalette } from '../content/palette-check';
import { capabilityHudState, capabilityHudStateLabels, capabilityKnownAtStart, capabilityIds, capabilityLabels, capabilityStatus, DEFAULT_CAPABILITY_SOURCES, IDLE_DELAY, type CapabilityId, type CapabilitySource, type CapabilityStart } from '../content/level-settings';
import { capabilityCatalog, robotModeCatalog } from '../content/capability-catalog';
import { allowedRobotModes, DEFAULT_ROBOT_MODE, robotModeIds, startRobotMode, type RobotModeId } from '../content/robot-modes';
import { capabilityGlyph, ensureCapabilitySprite } from './capability-sprite';
import { browserStyles, ports, type Room } from '../content/room';
import { resizeRoom, roomSize } from '../content/room-edit';
import { applyRoomStyle, roomStyles, type RoomStyleId } from '../content/room-styles';
import { describeError } from '../content/validation-messages';
import { bootTransmissions, shuffleBag } from '../loading/transmissions';
import { levelSequence } from '../loading/boot-screen';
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

type Editor = ReturnType<typeof mountSandboxEditor>;
type Settings = NonNullable<Room['settings']>;
type Loading = NonNullable<Settings['loading']>;

export type LevelTab = 'general' | 'ambience' | 'robot' | 'ghost' | 'browser' | 'loading' | 'engine' | 'objectives' | 'checks';

const TABS: readonly { id: LevelTab; label: string }[] = [
  { id: 'general', label: 'Général' },
  { id: 'ambience', label: 'Ambiance' },
  { id: 'robot', label: 'Robot' },
  { id: 'ghost', label: 'Ghost Protocol' },
  { id: 'browser', label: 'Browser Protocol' },
  { id: 'loading', label: 'Chargement' },
  { id: 'engine', label: 'Moteur & performances' },
  { id: 'objectives', label: 'Objectifs' },
  { id: 'checks', label: 'Vérification' },
];

export type LevelDialogActions = {
  /** Floor plan of the room (walls, floors, ceilings). */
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
};

/** Removes empty settings blocks so a level without settings stays without `settings`. */
function withSettings(room: Room, patch: Partial<Settings>): Room {
  const settings: Settings = { ...room.settings, ...patch };
  for (const key of Object.keys(settings) as (keyof Settings)[]) if (settings[key] === undefined) delete settings[key];
  return { ...room, settings: Object.keys(settings).length ? settings : undefined };
}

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
  const peek = button('Aperçu dans la vue', () => setPeek(!dialog.classList.contains('level-peek')), 'Réduit les réglages sur le côté pour voir la vue 3D');
  peek.setAttribute('aria-pressed', 'false');
  peek.dataset.levelPeek = '';
  const setPeek = (on: boolean) => {
    dialog.classList.toggle('level-peek', on);
    peek.setAttribute('aria-pressed', String(on));
    peek.textContent = on ? 'Agrandir les réglages' : 'Aperçu dans la vue';
  };
  const test = button('Tester le niveau', () => { dialog.close(); actions.test(); }, 'Ferme les réglages et joue la salle éditée');
  const exporter = button('Exporter…', () => { dialog.close(); actions.export(); }, 'Salle JSON, ou avec ses images');
  dialog.append(
    el('header', { className: 'level-head' }, heading, close),
    tablist, panel,
    el('footer', { className: 'level-foot' }, count, message, el('span', { className: 'level-foot-actions' }, peek, test, exporter)),
  );
  host.querySelector('[data-studio]')!.append(dialog);

  const tabs = new Map<LevelTab, HTMLButtonElement>();
  for (const { id, label } of TABS) {
    const tab = el('button', { type: 'button', id: `level-tab-${id}` }, label);
    tab.setAttribute('role', 'tab');
    tab.dataset.levelTab = id;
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
    const issues = levelIssues(room);
    const errors = issues.filter(issue => issue.severity === 'error').length;
    const warnings = issues.length - errors;
    count.textContent = !issues.length ? '✓ Aucun problème détecté'
      : [errors ? `${errors} erreur${errors > 1 ? 's' : ''}` : '', warnings ? `${warnings} avertissement${warnings > 1 ? 's' : ''}` : ''].filter(Boolean).join(', ');
    count.dataset.severity = errors ? 'error' : warnings ? 'warning' : 'ok';
    tabs.get('checks')!.textContent = issues.length ? `Vérification (${issues.length})` : 'Vérification';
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
    if (!force && (key === shown || typing)) return;
    shown = key;
    heading.textContent = `Réglages du niveau — « ${room.title} »`;
    for (const [id, tab] of tabs) {
      tab.setAttribute('aria-selected', String(id === current));
      tab.tabIndex = id === current ? 0 : -1;
    }
    panel.setAttribute('aria-labelledby', `level-tab-${current}`);
    panel.dataset.tab = current;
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
    const builders: Record<LevelTab, (room: Room) => Node[]> = { general, objectives, ambience, robot, ghost, browser, loading, engine, checks };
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
      ? `Plan d’étage : ${room.floorPlan.rooms.length} pièce(s), ${room.floorPlan.doors.length} porte(s). Murs, sols et plafonds se modifient dans le plan.`
      : 'Construire ou reconstruire la salle avec un plan d’étage (pièces, murs, portes).'),
    button('Ouvrir le plan d’étage…', () => { dialog.close(); actions.openPlan(); }));
    const style = el('select');
    for (const [id, preset] of Object.entries(roomStyles)) style.add(new Option(preset.label, id));
    const dress = button('Appliquer le style', () => {
      try {
        if (commit(applyRoomStyle(editor.document!, style.value as RoomStyleId))) editor.report(`Style « ${style.selectedOptions[0]!.text} » appliqué (Ctrl+Z pour revenir).`);
      } catch (error) {
        editor.report(describeError(error));
      }
    }, 'Sol, murs, plafond, lumière et couleur des lampes ; mécanismes, marquages et images conservés');
    nodes.push(el('h3', {}, 'Style de salle'), field('Style de la salle', style), dress);
    const textures = new Set(JSON.stringify(room.entities).match(/"tex-[a-z0-9-]+"/g) ?? []);
    const lights = room.entities.filter(entity => entity.mechanism?.type === 'light').length;
    const mechanisms = room.entities.filter(entity => entity.mechanism && entity.mechanism.type !== 'light').length;
    const summary = el('ul', { className: 'level-summary' },
      el('li', {}, `${room.entities.length} objet(s), dont ${mechanisms} mécanisme(s)`),
      el('li', {}, `${room.links.length} liaison(s) de signal`),
      el('li', {}, `${lights} lumière(s)`),
      el('li', {}, `${textures.size} texture(s) importée(s)`));
    nodes.push(el('h3', {}, 'Résumé'), summary,
      hint('Le départ du robot se règle dans la scène : sélectionnez le robot dans l’arborescence, puis cliquez un sol.'));
    return nodes;
  }

  // ---- Ambiance ----
  function ambience(room: Room): Node[] {
    const mode = el('select', {},
      el('option', { value: 'work' }, 'Lumière de travail (salle lisible)'),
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
        el('div', {}, ...ambienceControls(room, editor)),
        el('div', {},
          el('h3', {}, 'Vue en édition'), field('Vue en édition', mode),
          hint('Outil de l’éditeur seulement : le jeu garde l’éclairage de la salle.'),
          el('h3', {}, 'Ombres portées par profil'), summary,
          hint('L’ombre du spot fonctionnel est un indice : elle reste dans tous les profils.'),
          el('h3', {}, 'Sources lumineuses'),
          hint(`${lights} lumière(s) dans la salle : intensité, portée, couleur et ombre de chacune.`),
          button('Sources lumineuses de la salle…', () => { dialog.close(); actions.openLights(); }),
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
        : 'Sans effet ici : la veilleuse ne s’allume que dans une salle sombre (sans soleil, ambiance et soleils d’ambiance sous 0,4 au total).'),
      el('label', { className: 'inline' }, blink, ' Un bouton temporisé clignote tant que son délai court'),
      hint('Une fois par seconde, tous ensemble. Fixe avec « animations réduites ».'),
      swatches);
    block.dataset.lightLanguage = '';
    return block;
  }

  // ---- Robot ----
  function robot(room: Room): Node[] {
    const block = el('div', { className: 'level-capabilities' });
    block.dataset.levelCapabilities = '';
    const names: Record<CapabilitySource, string> = { start: 'Dès le début', disk: 'Par disquette', off: 'Désactivée' };
    const states = { ready: 'prête', locked: 'à installer', off: 'interdite', suspended: 'coupée', faulty: 'en panne' } as const;
    const disks = room.entities.filter(entity => entity.mechanism?.type === 'item' && entity.mechanism.disk?.kind === 'capability');
    const table = el('div', { className: 'level-capability-grid' });
    ensureCapabilitySprite(document);
    for (const id of capabilityIds) {
      const select = el('select');
      const fallback = DEFAULT_CAPABILITY_SOURCES[id];
      select.add(new Option(`Défaut (${names[fallback].toLowerCase()}, hors de la barre)`, ''));
      for (const value of ['start', 'disk', 'off'] as const) select.add(new Option(names[value], value));
      select.value = room.settings?.capabilities?.[id] ?? '';
      select.onchange = () => setCapability(id, select.value as CapabilitySource | '');
      const state = el('span', { className: 'level-state' });
      state.dataset.capabilityState = id;
      // The icon as the HUD will show it when the level starts (same sprite, same states).
      const glyph = el('span', { className: 'level-capability-icon' });
      glyph.dataset.capabilityIcon = id;
      glyph.append(capabilityGlyph(capabilityCatalog.find(item => item.id === id)!.glyph, 'capability-glyph', 24), capabilityGlyph('lock', 'capability-lock', 12));
      /** Painted from the document now, and again at once after a tick box (its panel waits for the focus to leave). */
      const paint = (level: Room) => {
        const start = level.settings?.capabilityStates?.[id];
        const status = capabilityStatus(id, { room: level.settings?.capabilities, faulty: new Set(start?.faulty ? [id] : []) });
        state.textContent = `Au départ : ${states[status]}`;
        state.dataset.state = status;
        const shown = capabilityHudState(status, capabilityKnownAtStart(id, level.settings?.capabilities, undefined, level.settings?.capabilityStates), false);
        glyph.dataset.state = shown;
        glyph.title = `HUD au départ : ${capabilityHudStateLabels[shown].toLowerCase()}`;
      };
      paint(room);
      const flag = (key: 'hidden' | 'faulty', text: string, title: string) => {
        const box = el('input', { type: 'checkbox', checked: Boolean(room.settings?.capabilityStates?.[id]?.[key]), title });
        box.dataset.capabilityFlag = `${id}.${key}`;
        box.onchange = () => {
          setCapabilityStart(id, key, box.checked);
          if (editor.document) paint(editor.document);
        };
        return el('label', { className: 'inline level-capability-flag', title }, box, ` ${text}`);
      };
      const granting = disks.filter(disk => disk.mechanism?.type === 'item' && disk.mechanism.disk?.grants === id);
      const by = granting.length
        ? el('span', { className: 'level-by' }, 'Accordée par : ', ...granting.flatMap((disk, index) => [index ? ', ' : '', button(disk.label, () => select_(disk.id), 'Sélectionner cette disquette')]))
        : el('span', { className: 'level-by' });
      table.append(field(capabilityLabels[id], select), el('span', { className: 'level-capability-start' }, glyph, state),
        flag('hidden', 'Inconnue', 'Absente du HUD jusqu’à ce qu’une réaction la fasse connaître ou que sa disquette l’installe'),
        flag('faulty', 'En panne', 'Refusée jusqu’à ce qu’une réaction la répare ou que sa disquette soit réinstallée'), by);
    }
    block.append(el('h3', {}, 'Capacités du robot'),
      hint('« Par disquette » : la capacité s’installe en insérant une disquette de capacité qui l’accorde dans un terminal de ZIA qui l’accepte. « Désactivée » l’interdit dans ce niveau sans retirer une capacité acquise.'),
      hint('La barre des capacités (en haut à gauche) ne montre que ce que le niveau propose : « Dès le début » ou « Par disquette ». « Défaut » garde la capacité utilisable sans l’afficher ; « Désactivée » la retire. « Inconnue » : proposée mais absente de la barre au départ. « En panne » : refusée et affichée en rouge. Les réactions (action « Capacité du robot ») les changent en jeu : faire connaître, cacher, mettre en panne, réparer, couper, rétablir, installer.'),
      table, modesBlock(room), idleBlock(room));
    const battery = room.battery;
    const enabled = el('input', { type: 'checkbox', checked: Boolean(battery) });
    const numbers = {
      capacity: el('input', { type: 'number', min: '1', max: '100000', step: '1', value: String(battery?.capacity ?? 30) }),
      perMetre: el('input', { type: 'number', min: '0', max: '1000', step: '0.1', value: String(battery?.perMetre ?? 1) }),
      perRadian: el('input', { type: 'number', min: '0', max: '1000', step: '0.05', value: String(battery?.perRadian ?? 0.2) }),
      lampPerSecond: el('input', { type: 'number', min: '0', max: '1000', step: '0.01', value: String(battery?.lampPerSecond ?? 0.02) }),
      perAction: el('input', { type: 'number', min: '0', max: '1000', step: '0.5', value: String(battery?.perAction ?? 2) }),
      idlePerSecond: el('input', { type: 'number', min: '0', max: '1000', step: '0.05', value: String(battery?.idlePerSecond ?? 0) }),
    };
    for (const input of Object.values(numbers)) input.disabled = !battery;
    const change = () => {
      const latest = editor.document!;
      if (!enabled.checked) {
        commit({ ...latest, battery: undefined });
        return;
      }
      const read = Object.fromEntries(Object.entries(numbers).map(([key, input]) => [key, input.valueAsNumber])) as Record<keyof typeof numbers, number>;
      if (Object.values(read).some(value => !Number.isFinite(value))) return;
      commit({ ...latest, battery: read });
    };
    enabled.onchange = change;
    for (const input of Object.values(numbers)) input.onchange = change;
    const reach = battery && battery.perMetre > 0 ? `Autonomie : environ ${Math.round(battery.capacity / battery.perMetre)} m en ligne droite, sans action ni lampe.` : '';
    const batteryBlock = el('div', { className: 'level-battery' },
      el('h3', {}, 'Batterie'),
      el('label', { className: 'inline' }, enabled, ' Exploration à batterie limitée'),
      el('div', { className: 'level-numbers' },
        field('Capacité', numbers.capacity), field('Par mètre parcouru', numbers.perMetre), field('Par radian tourné', numbers.perRadian),
        field('Par seconde de lampe (normale ; faible ×0,5, forte ×2,5)', numbers.lampPerSecond), field('Par action', numbers.perAction), field('Par seconde au repos', numbers.idlePerSecond)),
      hint(reach || 'Batterie vide : l’essai s’arrête et la salle se recommence.'));
    return [el('div', { className: 'level-columns' }, block, batteryBlock)];
  }

  /**
   * Robot modes (ADR 0092): which shapes the player may take here, and the one at the start. Two
   * or more: the selector appears at the upper left of the player's view (M or a click).
   */
  function modesBlock(room: Room) {
    const allowed = allowedRobotModes(room.settings?.robotModes);
    const start = startRobotMode(room.settings?.robotModes);
    const grid = el('div', { className: 'level-robot-modes' });
    for (const mode of robotModeCatalog) {
      const icon = el('span', { className: 'level-capability-icon' });
      icon.dataset.robotModeIcon = mode.id;
      icon.dataset.state = !allowed.includes(mode.id) ? 'hidden' : mode.id === start ? 'active' : 'available';
      icon.append(capabilityGlyph(mode.glyph, 'capability-glyph', 24));
      const box = el('input', { type: 'checkbox', checked: allowed.includes(mode.id) });
      box.dataset.robotModeAllowed = mode.id;
      box.onchange = () => setRobotMode(mode.id, box.checked ? 'allow' : 'forbid');
      const radio = el('input', { type: 'radio', name: 'level-robot-mode-start', checked: mode.id === start, disabled: !allowed.includes(mode.id) });
      radio.dataset.robotModeStart = mode.id;
      radio.onchange = () => { if (radio.checked) setRobotMode(mode.id, 'start'); };
      grid.append(el('span', { className: 'level-robot-mode' }, icon, ` ${mode.label}`),
        el('label', { className: 'inline' }, box, ' Autorisé'), el('label', { className: 'inline' }, radio, ' Au départ'));
    }
    // ES-4 (greg 2026-12-10, q. 166): E folds R-01 in front of a duct or a stairwell; off for a puzzle.
    const fold = el('input', { type: 'checkbox', checked: room.settings?.robotModes?.autoFold !== false, disabled: !allowed.includes('compact') });
    fold.dataset.robotAutoFold = '';
    fold.onchange = () => {
      const latest = editor.document!;
      const modes = latest.settings?.robotModes ?? { allowed: [...allowedRobotModes(undefined)] };
      commit(withSettings(latest, { robotModes: { allowed: modes.allowed, ...(modes.start ? { start: modes.start } : {}), ...(fold.checked ? {} : { autoFold: false as const }) } }));
      render(true);
    };
    const folding = el('label', { className: 'inline', title: 'Devant un conduit ou une cage d’escalier du tank, E replie le robot (tank compact), puis le redresse une fois sorti. À décocher pour une énigme où le joueur doit y penser seul.' },
      fold, ' Repli automatique : E devant un conduit ou une cage d’escalier');
    return el('div', {}, el('h3', {}, 'Modes du robot'), grid, folding,
      hint('Tank compact : tête repliée à l’avant du châssis, le robot passe plus bas ; toujours en vue robot, la tête regarde 30° en bas, 85° en haut et 12° sur les côtés. Tank debout : le robot actuel. Humanoïde : les yeux à hauteur de table. Deux modes ou plus : le sélecteur apparaît en haut à gauche du joueur (touche M ou clic). Un seul : pas de sélecteur. Le modèle 3D définitif de chaque mode reste à faire.'));
  }

  function setRobotMode(id: RobotModeId, change: 'allow' | 'forbid' | 'start') {
    const latest = editor.document!;
    const allowed = new Set(allowedRobotModes(latest.settings?.robotModes));
    let start = startRobotMode(latest.settings?.robotModes);
    if (change === 'allow') allowed.add(id);
    if (change === 'forbid') allowed.delete(id);
    if (change === 'start') start = id;
    // At least one mode: the last one cannot be removed (the panel redraws it checked).
    if (!allowed.size) { render(true); return; }
    const modes = robotModeIds.filter(mode => allowed.has(mode));
    if (!allowed.has(start)) start = modes.includes(DEFAULT_ROBOT_MODE) ? DEFAULT_ROBOT_MODE : modes[0]!;
    const plain = modes.length === 1 && modes[0] === DEFAULT_ROBOT_MODE;
    const autoFold = latest.settings?.robotModes?.autoFold;
    commit(withSettings(latest, { robotModes: plain ? undefined : { allowed: modes, start, ...(autoFold === false ? { autoFold } : {}) } }));
    render(true);
  }

  /** Waiting reactions of R-01 (docs/34 § 5): one delay D, the whole ladder follows it. */
  function idleBlock(room: Room) {
    const reactions = room.settings?.idleReactions;
    const enabled = el('input', { type: 'checkbox', checked: reactions?.enabled ?? true });
    enabled.dataset.idleEnabled = '';
    const delay = el('input', {
      type: 'number', min: String(IDLE_DELAY.min), max: String(IDLE_DELAY.max), step: '5',
      value: String(reactions?.delay ?? IDLE_DELAY.default), disabled: !(reactions?.enabled ?? true),
    });
    delay.dataset.idleDelay = '';
    const change = () => {
      delay.disabled = !enabled.checked;
      const value = Math.round(delay.valueAsNumber);
      if (!Number.isFinite(value) || value < IDLE_DELAY.min || value > IDLE_DELAY.max) return;
      // The default (on, 30 s) is written as nothing: older levels stay unchanged.
      const idleReactions = enabled.checked && value === IDLE_DELAY.default ? undefined : { enabled: enabled.checked, delay: value };
      commit(withSettings(editor.document!, { idleReactions }));
    };
    enabled.onchange = change;
    delay.onchange = change;
    const d = reactions?.delay ?? IDLE_DELAY.default;
    return el('div', { className: 'level-idle' },
      el('h4', {}, 'Réactions d’inactivité'),
      el('label', { className: 'inline' }, enabled, ' Le robot réagit quand le joueur ne touche à rien'),
      field('Délai (s)', delay),
      hint(`Sans touche ni souris pendant ${d} s : coup d’œil alentour, ou vertige face à un vide de plus de 30 cm. Puis regard vers le joueur (${Math.round(d * 1.5)} s), soupirs (${d * 2} s), somnolence (${d * 3} s) et sommeil (${d * 4} s). Présentation seulement : rien ne change dans le jeu.`));
  }

  function setCapabilityStart(id: CapabilityId, key: 'hidden' | 'faulty', on: boolean) {
    const latest = editor.document!;
    const starts: Record<string, NonNullable<CapabilityStart[CapabilityId]>> = { ...latest.settings?.capabilityStates };
    const entry = { ...starts[id] };
    if (on) entry[key] = true;
    else delete entry[key];
    if (Object.keys(entry).length) starts[id] = entry;
    else delete starts[id];
    commit(withSettings(latest, { capabilityStates: Object.keys(starts).length ? starts as CapabilityStart : undefined }));
  }

  function setCapability(id: CapabilityId, value: CapabilitySource | '') {
    const latest = editor.document!;
    const capabilities = { ...latest.settings?.capabilities };
    if (value) capabilities[id] = value;
    else delete capabilities[id];
    commit(withSettings(latest, { capabilities: Object.keys(capabilities).length ? capabilities : undefined }));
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
      nodes.push(el('h3', {}, 'Terminaux de la salle'), el('table', { className: 'level-table' },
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
      select.add(new Option('À l’entrée dans la salle (salle jouable)', 'enter'));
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
      hint('Journaux fictifs dans la console du navigateur (F12) et cookies de jeu « agi-r-… », écrits quand la salle devient jouable ou quand un mécanisme change. Le jeu ne les relit jamais : jamais nécessaires pour finir un niveau, sans requête ni suivi. Rien n’est écrit pendant l’édition.'),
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
      const empty = !next.title && !next.transmissions.length;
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
      hint('Messages affichés pendant le chargement de ce niveau, dès son premier chargement : le premier aussitôt, puis un toutes les 6 secondes. Aucune attente n’est ajoutée : un chargement court n’en montre qu’un, brièvement. Un message de chargement ne doit donc jamais être indispensable.'),
      el('div', { className: 'level-columns' },
        el('div', {},
          field('Étiquette (remplace « TRANSMISSION INTERNE · R-01 »)', title),
          field('Ordre', mode),
          field('Messages (un par ligne, 12 au plus, 160 caractères chacun)', texts)),
        el('div', {}, el('h3', {}, 'Aperçu'), card, el('div', { className: 'level-inline' }, step, restart))),
    ];
  }

  // ---- Vérification ----
  function checks(room: Room): Node[] {
    const issues = levelIssues(room);
    if (!issues.length) return [hint('Aucun problème détecté. Ces vérifications ne prouvent pas que le niveau est soluble : testez-le.')];
    const tabNames: Record<NonNullable<LevelIssue['tab']>, string> = {
      general: 'Général', ambience: 'Ambiance', robot: 'Robot', ghost: 'Ghost Protocol', browser: 'Browser Protocol', loading: 'Chargement', engine: 'Moteur & performances',
    };
    const list = el('ul', { className: 'level-issues' }, ...issues.map(issue => {
      const item = el('li', {}, el('span', { className: 'level-severity' }, issue.severity === 'error' ? 'Erreur' : 'Avertissement'), ` ${issue.text} `);
      item.dataset.severity = issue.severity;
      if (issue.entity) item.append(button('Sélectionner', () => select_(issue.entity!)));
      if (issue.tab) item.append(button(`Ouvrir « ${tabNames[issue.tab]} »`, () => show(issue.tab!)));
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
    return [list, hint('Erreur : le niveau ne se joue pas tel quel. Avertissement : erreur probable, à vous de juger (une autre salle de la campagne peut la régler).')];
  }

  const unsubscribe = editor.onChange(() => { if (dialog.open) render(); });
  // Back in the panel after a change made outside it (undo in the view, selection…).
  panel.addEventListener('focusout', () => queueMicrotask(() => { if (dialog.open && !panel.contains(document.activeElement)) render(); }));

  return {
    /** Opens on a tab (the last one by default), at a light part for the ambience. */
    open(tab?: LevelTab, part?: LightPart) {
      if (tab) current = tab;
      focusPart = part;
      render(true);
      if (!dialog.open) dialog.showModal();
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
