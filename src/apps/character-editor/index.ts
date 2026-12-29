import './character-editor.css';
import { characterFamilies, characterOf, charactersByRoom, type CharacterFamily } from '../../content/characters';
import { levelLogic, objectLogic, type LogicLine, type LogicOpen } from '../../content/level-logic';
import type { Entity, Room } from '../../content/room';
import { clerkExitsSection, puppetGesturesSection } from '../clerk-panel';
import { companionSection } from '../companion-panel';
import { button, el, hint } from '../dom';
import { robotSection } from '../platform-panel';
import { robotSettings } from '../robot-settings';
import type { mountSandboxEditor } from '../sandbox-editor';
import { slimeSection } from '../slime-panel';

type Editor = ReturnType<typeof mountSandboxEditor>;
type Family = CharacterFamily | 'all';

export interface CharacterEditorHost {
  readonly host: HTMLElement;
  readonly editor: Editor;
  openLogic(target: LogicOpen): void;
  /** « Animer », on this animation (or on its library). */
  animate(clip?: string): void;
  /** Outils › Personnages of « Construire », to put one in the level. */
  addCharacter(): void;
  addStation(): void;
}
export type CharacterEditor = ReturnType<typeof mountCharacterEditor>;

/**
 * The atelier « Personnages » (docs/238): the characters of the level at the left, R-01 first; the
 * 3D view of « Construire » stays at the centre, with its selection and its tools; the settings of
 * the chosen one at the right. Every setting is the very section « Construire » shows, on the same
 * document and the same history: nothing is copied, nothing is stored apart.
 */
export function mountCharacterEditor({ host, editor, openLogic, animate, addCharacter, addStation }: CharacterEditorHost) {
  const shell = host.querySelector<HTMLElement>('[data-studio]')!;
  const toggle = host.querySelector<HTMLButtonElement>('[data-characters-mode]')!;
  let on = false;
  let family: Family = 'all';

  const search = el('input', { type: 'search', placeholder: 'Chercher un personnage…' });
  search.setAttribute('aria-label', 'Chercher un personnage');
  search.dataset.characterSearch = '';
  search.oninput = () => renderList();
  const filter = el('select', {}, new Option('Toutes les familles', 'all'), ...Object.entries(characterFamilies).map(([id, label]) => new Option(label, id)));
  filter.setAttribute('aria-label', 'Famille');
  filter.dataset.characterFamily = '';
  filter.onchange = () => { family = filter.value as Family; renderList(); };
  const list = el('div', { className: 'char-list' });
  list.dataset.characterList = '';
  const add = button('+ Personnage…', addCharacter, 'Choisir un personnage dans les outils de Construire, puis le poser dans la vue');
  add.dataset.characterAdd = '';
  const left = el('section', { className: 'char-left', hidden: true }, el('h2', {}, 'Personnages'), search, filter, list, add);
  left.setAttribute('aria-label', 'Personnages du niveau');
  // The two classes give it the look of Construire's inspector: these are the same settings.
  const right = el('section', { className: 'char-right sandbox-editor object-settings', hidden: true });
  right.setAttribute('aria-label', 'Réglages du personnage');
  right.dataset.characterSheet = '';
  host.querySelector('[data-panel="left"]')!.prepend(left);
  host.querySelector('[data-panel="right"]')!.prepend(right);

  // ---- The list ----
  function row(label: string, what: string, chosen: boolean, choose: () => void, id: string) {
    const item = button('', choose, `Régler ${label}`);
    item.className = 'char-row';
    item.dataset.character = id;
    item.setAttribute('aria-pressed', String(chosen));
    item.append(el('strong', {}, label), ...(what && what !== label ? [el('small', {}, what)] : []));
    return item;
  }

  function renderList() {
    const room = editor.document;
    if (!room) return;
    const words = search.value.trim().toLowerCase();
    const kept = (...texts: string[]) => !words || texts.some(text => text.toLowerCase().includes(words));
    const focused = list.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.character : undefined;
    const shown: HTMLElement[] = [];
    if (family === 'all' && kept('R-01', 'Joueur')) shown.push(el('h3', {}, 'Joueur'), row('R-01', '', editor.robotSelected, () => editor.selectRobot(), '@robot'));
    for (const group of charactersByRoom(room)) {
      const members = group.characters.filter(({ entity, character }) => (family === 'all' || character.family === family) && kept(entity.label, character.name, group.label));
      if (members.length) shown.push(el('h3', {}, group.label),
        ...members.map(({ entity, character }) => row(entity.label, character.name, editor.selection?.id === entity.id, () => { editor.select(entity.id); editor.frame(); }, entity.id)));
    }
    if (!shown.length) shown.push(hint('Aucun personnage ne correspond.'));
    list.replaceChildren(...shown);
    if (focused) list.querySelector<HTMLElement>(`[data-character="${CSS.escape(focused)}"]`)?.focus({ preventScroll: true });
  }

  // ---- The sheet ----
  let timer: ReturnType<typeof setTimeout> | undefined;
  let pending: (() => void) | undefined;
  /** A change of a slider under the pointer: its sheet stays as it is until it is let go. */
  let live = false;
  function flush() {
    if (timer) clearTimeout(timer);
    timer = undefined;
    const run = pending;
    pending = undefined;
    run?.();
  }
  function update(id: string, change: (entity: Entity) => Entity, sliding = false) {
    const apply = () => {
      const room = editor.document;
      if (room?.entities.some(entity => entity.id === id)) editor.commit({ ...room, entities: room.entities.map(entity => entity.id === id ? change(entity) : entity) }, id);
    };
    if (sliding) {
      if (timer) clearTimeout(timer);
      pending = () => {
        live = true;
        apply();
        // The editor tells its listeners in a microtask queued by the change itself.
        queueMicrotask(() => { live = false; });
      };
      timer = setTimeout(flush, 250);
      return;
    }
    flush();
    apply();
  }
  const edit = (change: (room: Room) => Room) => {
    flush();
    const room = editor.document;
    if (room) editor.commit(change(room));
  };

  const openWords: Partial<Record<LogicOpen['at'], string>> = { reaction: 'Orchestrer', rule: 'Orchestrer', memory: 'Orchestrer', animation: 'Animer', dialogue: 'ZIA', keywords: 'ZIA', reply: 'ZIA', terminal: 'ZIA', objectives: 'Réglages du niveau' };
  /** What the level does with it, whoever wrote it: the lines of « Orchestrer », each opened where it is edited. */
  function logicSection(room: Room, id: string) {
    const found = objectLogic(levelLogic(room), id);
    const section = el('section', { className: 'char-logic' }, el('h3', {}, 'Dans la logique du niveau'));
    section.dataset.characterLogic = '';
    const own = [...new Set([...found.commanded, ...found.starts, ...found.read])];
    const builtin = own.filter(line => line.system === 'builtin' && line.key === id);
    if (builtin.length) section.append(el('p', { className: 'char-sub' }, 'De lui-même'), el('ul', {}, ...builtin.flatMap(line => line.detail.split(' · ').map(text => el('li', {}, text)))));
    const linesOf = (title: string, lines: readonly LogicLine[]) => {
      const others = lines.filter(line => !builtin.includes(line));
      if (!others.length) return;
      section.append(el('p', { className: 'char-sub' }, title), el('ul', {}, ...others.map(line => {
        const open = button(`${line.label} ›`, () => openLogic(line.open), `${line.detail}\nOuvrir dans ${openWords[line.open.at] ?? 'Construire'}`);
        open.className = 'link-button';
        open.dataset.characterLine = `${line.system}:${line.key}`;
        return el('li', {}, open);
      })));
    };
    linesOf('Ce qui part de lui', found.starts);
    linesOf('Ce qui le commande', found.commanded.filter(line => !found.starts.includes(line)));
    linesOf('Ce qui le lit', found.read);
    if (!own.length) section.append(hint('Rien ne le commande et rien ne part de lui pour l’instant.'));
    return section;
  }

  function sheetOf(room: Room, entity: Entity): Node[] {
    const character = characterOf(entity);
    const build = button('Voir dans Construire ›', () => openLogic({ at: 'object', entity: entity.id }), 'Sa place, sa taille, son modèle, ses collisions');
    build.className = 'link-button';
    build.dataset.characterBuild = '';
    if (!character) return [el('h2', {}, entity.label), hint('Cet objet n’est pas un personnage : il se règle dans Construire.'), build];
    const redraw = (change: (room: Room) => Room) => edit(change);
    const sections = [
      entity.slime ? slimeSection(entity, update) : robotSection(entity, update, room, animate),
      clerkExitsSection(entity, room, redraw),
      companionSection(entity, room, redraw),
      puppetGesturesSection(entity, room, redraw, animate),
    ].filter(section => section !== undefined);
    return [el('h2', {}, entity.label), el('p', { className: 'hint' }, `${character.name}. `, build), ...sections, logicSection(room, entity.id)];
  }

  let shown: string | undefined;
  const signature = (node: Element) => `${node.tagName}|${node.getAttribute('aria-label') ?? node.textContent}|${JSON.stringify((node as HTMLElement).dataset)}`;
  function renderSheet() {
    const room = editor.document;
    if (!room) return;
    const entity = editor.robotSelected ? undefined : editor.selection;
    const key = editor.robotSelected ? '@robot' : entity?.id ?? '';
    const same = key === shown;
    const active = right.contains(document.activeElement) ? document.activeElement : null;
    // A figure being typed keeps its field: its own section already follows the change.
    if (same && active instanceof HTMLInputElement && (active.type === 'number' || active.type === 'text')) {
      right.querySelector('[data-character-logic]')?.replaceWith(key && entity ? logicSection(room, key) : '');
      return;
    }
    const focus = same && active ? signature(active) : undefined;
    const folds = new Map(same ? [...right.querySelectorAll('details')].map(fold => [fold.querySelector('summary')?.textContent ?? '', fold.open] as const) : []);
    const scroll = same ? right.scrollTop : 0;
    shown = key;
    if (editor.robotSelected) right.replaceChildren(robotSettings(room, {
      document: () => editor.document,
      commit: next => {
        const done = editor.commit(next);
        if (done && !editor.robotSelected) editor.selectRobot();
        return done;
      },
      select: id => editor.select(id),
      refresh: () => renderSheet(),
      addStation,
      animate,
    }));
    else if (entity) right.replaceChildren(...sheetOf(room, entity));
    else {
      const count = room.entities.filter(item => characterOf(item)).length;
      right.replaceChildren(el('h2', {}, 'Personnages'), hint(count ? 'Choisissez un personnage dans la liste ou dans la vue pour régler ses déplacements, ses gestes et ses réactions.' : 'Ce niveau n’a pas encore d’autre personnage que R-01. « + Personnage… » en pose un.'));
    }
    for (const fold of right.querySelectorAll('details')) {
      const open = folds.get(fold.querySelector('summary')?.textContent ?? '');
      if (open !== undefined) fold.open = open;
    }
    right.scrollTop = scroll;
    if (focus) [...right.querySelectorAll<HTMLElement>('button, input, select, summary')].find(node => signature(node) === focus)?.focus({ preventScroll: true });
  }

  function render() {
    renderList();
    if (!live) renderSheet();
  }
  const stop = editor.onChange(() => { if (on && editor.editing) render(); });

  // « Tester » gives the page to the game; « Éditer » brings the atelier back.
  let resume = false;
  const modeWatch = new MutationObserver(() => {
    if (!editor.editing && on) { resume = true; void setOn(false); }
    else if (editor.editing && resume && !on) { resume = false; void setOn(true); }
  });
  modeWatch.observe(host.querySelector('[data-edit-mode]')!, { attributes: true, attributeFilter: ['aria-pressed'] });

  async function setOn(value: boolean) {
    if (value === on) return;
    if (value) {
      if (!editor.editing) await editor.edit();
      on = true;
      shown = undefined;
      // A room or a tool chosen in « Construire » has its own sheet: this one is about objects.
      editor.releaseTool();
      render();
    } else {
      flush();
      on = false;
    }
    toggle.setAttribute('aria-pressed', String(on));
    left.hidden = right.hidden = !on;
    if (on) shell.dataset.characters = 'edit';
    else delete shell.dataset.characters;
  }

  return {
    get on() { return on; },
    setOn,
    toggle: () => setOn(!on),
    /** Opens on a character, or on R-01. */
    async open(entity?: string) {
      await setOn(true);
      if (entity === undefined) editor.selectRobot();
      else editor.select(entity);
    },
    dispose() {
      modeWatch.disconnect();
      void setOn(false);
      stop();
      left.remove();
      right.remove();
    },
  };
}
