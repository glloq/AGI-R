import './character-editor.css';
import { clipStarters, type ClipStarter } from '../../content/animation/clip-starters';
import { addClip, duplicateClip, newClip, updateClip } from '../../content/animation/edit';
import type { AnimationClip } from '../../content/animation/schema';
import { abilitiesOf, aroundCharacter, characterFamilies, characterOf, charactersByRoom, moveRole, moveRoles, movesCharacter, ownClips, rolesOf, type CharacterFamily, type MoveRole } from '../../content/characters';
import { addMode, layModes, MODE_NAME, modePassages, modePlay, modesOf, readyModes, removeMode, renameMode, setModePlay, startMode, withTraits, type ModePlay, type ReadyModes } from '../../content/character-modes';
import { entityMotions, gestureKeysFor } from '../../content/clerk-copy';
import { gestureClip } from '../../content/clerk-moments';
import type { LogicOpen } from '../../content/level-logic';
import { limitsIn } from '../../content/mode-traits';
import { mobileRobot } from '../../content/mobile-robots';
import { knownModel } from '../../content/model-pieces';
import { triggerText } from '../../content/reaction-words';
import { robotModeIds, robotModeLabels, type RobotModeId } from '../../content/robot-modes';
import { puppetOf, type Puppet } from '../../content/puppets';
import type { Entity, Room } from '../../content/room';
import type { AnimationEditor } from '../animation-editor';
import { removeMove } from '../../content/character-plays';
import { modeChips, pickMode } from '../character-modes';
import { withLaser } from '../robot-settings';
import { button, el, hint } from '../dom';
import { puppetGestureKeys } from '../puppet-keys';
import { robotSettings } from '../robot-settings';
import type { mountSandboxEditor } from '../sandbox-editor';

type Editor = ReturnType<typeof mountSandboxEditor>;
type Family = CharacterFamily | 'all';
/** The right panel: what it does and when, or the joints and the keys of the movement open. */
const FEW = 8;
const SPEEDS: readonly (readonly [number, string])[] = [[0, 'Immobile'], [0.6, 'Lente (× 0,6)'], [1, 'Celle de sa fiche'], [1.4, 'Rapide (× 1,4)'], [1.6, 'Plus rapide (× 1,6)'], [1.8, 'Très rapide (× 1,8)'], [2.5, 'À fond (× 2,5)']];
type Tab = 'sheet' | 'joints';
const TABS: readonly (readonly [Tab, string, string])[] = [
  ['sheet', 'Réglages', 'Ses modes et ses degrés de liberté ; pour R-01, tous ses réglages'],
  ['joints', 'Animer ses pièces', 'Bouger ses pièces à la tête de lecture : chaque curseur relâché pose une clé'],
];

export interface CharacterEditorHost {
  readonly host: HTMLElement;
  readonly editor: Editor;
  openLogic(target: LogicOpen): void;
  /** « Animer », on an animation of the level (the settings of R-01). */
  animate(clip?: string): void;
  /** The editor of « Animer », lent: the character alone over its timeline. */
  animation(): Promise<AnimationEditor | undefined>;
  /** Outils › Personnages of « Construire », to put one in the level. */
  addCharacter(): void;
  addStation(): void;
}
export type CharacterEditor = ReturnType<typeof mountCharacterEditor>;

/**
 * The atelier « Personnages » (docs/238): the character itself, whatever the level around it (greg, 2026-12-29).
 * Alone in the view, over the timeline of « Animer », lent: its degrees of freedom, and its animations by role.
 * What starts them, and the points it goes through, are set in the inspector of « Construire ». Everything is
 * the document of the level and its one history: nothing is copied, nothing is stored apart.
 */
export function mountCharacterEditor({ host, editor, openLogic, animate: openAnimate, animation: lend, addCharacter, addStation }: CharacterEditorHost) {
  const shell = host.querySelector<HTMLElement>('[data-studio]')!;
  const toggle = host.querySelector<HTMLButtonElement>('[data-characters-mode]')!;
  let on = false;
  let family: Family = 'all';
  let tab: Tab = 'sheet';
  /** The last request for a character wins: the editor of « Animer » loads on first use. */
  let asked = 0;
  let animation: AnimationEditor | undefined;
  /** The character shown alone (undefined: R-01). */
  let subject: string | undefined;
  let scenery = false;
  /** The mode shown (undefined: what holds in every one). */
  let mode: string | undefined;
  let refusal: string | undefined;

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
  const add = button('+', addCharacter, 'Choisir un personnage dans les outils de Construire, puis le poser dans la vue');
  add.dataset.characterAdd = '';
  add.setAttribute('aria-label', 'Ajouter un personnage');
  const tabBar = el('div', { className: 'char-tabs', role: 'tablist', hidden: true }, ...TABS.map(([id, label, title]) => {
    const choose = button(label, () => showTab(id), title);
    choose.setAttribute('role', 'tab');
    choose.dataset.characterTab = id;
    return choose;
  }));
  tabBar.setAttribute('aria-label', 'Réglages du personnage');
  /** The animations of the character chosen. */
  const moves = el('div', { className: 'char-moves' });
  moves.dataset.characterMoves = '';
  const left = el('section', { className: 'char-left', hidden: true }, el('div', { className: 'char-head' }, el('h2', {}, 'Personnages'), add), search, filter, list, moves);
  left.setAttribute('aria-label', 'Personnages du niveau');
  // The two classes give it the look of Construire's inspector: these are the same settings.
  const right = el('section', { className: 'char-right sandbox-editor object-settings', hidden: true });
  right.setAttribute('aria-label', 'Réglages du personnage');
  right.dataset.characterSheet = '';
  host.querySelector('[data-panel="left"]')!.prepend(left);
  host.querySelector('[data-panel="right"]')!.prepend(tabBar, right);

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
    // A few characters are all in sight: nothing to look for.
    const many = room.entities.filter(entity => characterOf(entity)).length > FEW || search.value !== '' || family !== 'all';
    search.hidden = filter.hidden = !many;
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

  // ---- The character alone, and its movements ----
  const chosen = () => (editor.robotSelected ? '@robot' : editor.selection?.id);
  /** Shows what is chosen alone (R-01 without any character), on this animation or on its first one. */
  async function show(clip?: string) {
    const request = ++asked;
    if (!editor.document) return;
    const entity = editor.robotSelected ? undefined : editor.selection;
    if (!editor.robotSelected && !(entity && characterOf(entity))) editor.selectRobot();
    const next = editor.robotSelected ? undefined : entity?.id;
    const played = clip === undefined ? undefined : editor.document.animations?.clips.find(item => item.id === clip)?.mode;
    if (next !== subject || played !== undefined) mode = played;
    subject = next;
    refusal = undefined;
    const loaded = await lend();
    if (!loaded || request !== asked || !on) return;
    animation = loaded;
    await loaded.visit({ subject }, clip);
    if (request !== asked) return;
    render();
  }
  function mask() {
    const room = editor.document;
    editor.previewMode(on && subject !== undefined ? { entity: subject, mode } : undefined);
    editor.previewMask(on && !scenery && room ? aroundCharacter(room, subject) : undefined);
  }
  function showTab(next: Tab) {
    tab = next;
    if (on) shell.dataset.characters = tab;
    right.hidden = !on || tab !== 'sheet';
    for (const choose of tabBar.querySelectorAll('button')) choose.setAttribute('aria-selected', String(choose.dataset.characterTab === tab));
  }
  /** From a state or an animation of the sheet: its keys, here. The route of an object stays in « Animer ». */
  function animate(clip?: string) {
    if (clip?.startsWith('~')) return openAnimate(clip);
    showTab('joints');
    if (clip) animation?.open(clip);
    renderMoves();
  }
  /** Moves one of its joints from one end of its travel to the other and back, nothing written. */
  function sweep(entity: Entity, part: string) {
    const room = editor.document;
    const [low, high] = spanOf(entity, part);
    if (!room || !on || subject !== entity.id) return;
    const made = newClip(undefined, 'course', { duration: 2, end: 'reset', tracks: [{ type: 'keys', id: 'course', enabled: true, targets: [entity.id], property: 'model.part', part, keys: [{ t: 0, v: low }, { t: 1, v: high, ease: 'ease-in-out' }, { t: 2, v: low, ease: 'ease-in-out' }] }] });
    animation?.demo({ ...room, animations: { clips: [made], cameras: [] } }, made.id);
  }
  const gestureKeys = async (entity: Entity, puppet: Puppet, gesture: string) => gestureKeysFor(await puppetGestureKeys(puppet, gesture), entity.importedModel ? knownModel(entity.importedModel)?.manifest : undefined);

  /** What starts an animation, in a few words. */
  function startedBy(room: Room, clip: string, starters: readonly ClipStarter[]) {
    const route = room.entities.find(item => item.id === subject)?.route;
    const steps = route ? [...(route.move === clip ? ['quand il avance'] : []), ...(route.play === clip ? ['à son départ'] : []), ...(route.legs ?? []).flatMap((leg, index) => (leg.play === clip ? [`au point ${index + 1}`] : []))] : [];
    return [...steps, ...starters.filter(({ kind }) => kind !== 'route').map(({ label }) => `« ${label} »`)];
  }
  /** The modes of the character shown: its own, or the shapes of R-01. */
  function modeNames(room: Room): readonly (readonly [id: string, label: string])[] {
    const entity = room.entities.find(item => item.id === subject);
    const names = subject === undefined ? robotModeIds.map(id => [id, robotModeLabels[id]] as const) : (modesOf(room, entity)?.names ?? []).map(name => [name, name] as const);
    // Taken away elsewhere (« Annuler », Orchestrer).
    if (mode !== undefined && !names.some(([id]) => id === mode)) mode = undefined;
    return names;
  }
  const wordOf = (id: string) => (subject === undefined ? robotModeLabels[id as RobotModeId] ?? id : id);
  function chooseMode(id: string | undefined) {
    mode = id;
    refusal = undefined;
    const room = editor.document, entity = room?.entities.find(item => item.id === subject), modes = room && modesOf(room, entity);
    const open = room?.animations?.clips.find(clip => clip.id === animation?.clip);
    if (room && id !== undefined && open?.mode !== id) {
      // An animation of this mode to look at: what it does there, else the first made for it.
      const play = modes ? modePlay(room, modes.memory, id) : {};
      const own = play.stay ?? play.enter ?? room.animations?.clips.find(clip => clip.mode === id && movesCharacter(clip, subject))?.id;
      if (own) animation?.open(own);
    }
    render();
    showTab('sheet');
    // R-01: what the level allows of this shape is among its settings.
    if (subject === undefined && id) {
      const setting = right.querySelector<HTMLElement>(`[data-robot-mode-allowed="${id}"]`), fold = setting?.closest('details');
      if (fold) fold.open = true;
      setting?.scrollIntoView({ block: 'center' });
    }
  }
  function newMode() {
    const room = editor.document, made = room && subject !== undefined ? addMode(room, subject) : undefined;
    if (!made) return;
    mode = made.mode;
    if (!editor.commit(made.room, subject)) return;
    chooseMode(made.mode);
    const name = right.querySelector<HTMLInputElement>('[data-character-mode-name]');
    name?.focus();
    name?.select();
  }
  /** Its lines in the inspector of « Construire », about the mode shown here. */
  const build = (id: string, part: 'modes' | 'plays') => { pickMode(id, mode); openLogic({ at: 'object', entity: id, part }); };
  const newMove = (role: MoveRole) => {
    const room = editor.document;
    if (!room) return;
    const who = room.entities.find(item => item.id === subject)?.label.split(' (')[0]!.slice(0, 40) ?? 'R-01', words = `${who} : ${moveRoles[role][0].toLowerCase()}`;
    let label = words;
    for (let k = 2; room.animations?.clips.some(clip => clip.label === label); k++) label = `${words} ${k}`;
    const made = newClip(room.animations, label, { end: 'reset', role, owner: subject ?? '@robot', ...(mode === undefined ? {} : { mode }) });
    if (editor.commit({ ...room, animations: addClip(room.animations, made) })) animate(made.id);
  };
  /** Its animations by role, each with its « + »; what starts them is chosen in « Construire ». */
  function renderMoves() {
    const room = editor.document;
    if (!room || !on) return;
    const entity = room.entities.find(item => item.id === subject);
    const names = modeNames(room);
    const clips = (room.animations?.clips ?? []).filter(clip => clip.id === animation?.clip || (movesCharacter(clip, subject) && (mode === undefined || clip.mode === undefined || clip.mode === mode)));
    const starters = clipStarters(room);
    const open = clips.find(clip => clip.id === animation?.clip);
    const chips = names.length ? modeChips(names, mode, chooseMode) : el('div', { className: 'char-modes' });
    if (entity) {
      const plus = button('+ Mode', newMode, 'Un mode de plus : en colère, déplié, deuxième phase… Chacun a ses animations et ses degrés de liberté');
      plus.dataset.characterModeAdd = '';
      chips.append(plus);
      if (!names.length) {
        const ready = el('select', {}, new Option('Modes tout prêts…', ''), ...Object.entries(readyModes).map(([id, { label, title }]) => { const option = new Option(label, id); option.title = title; return option; }));
        ready.dataset.characterModeReady = '';
        ready.setAttribute('aria-label', 'Modes tout prêts');
        ready.onchange = () => {
          const now = editor.document;
          if (now && ready.value && editor.commit(layModes(ready.value === 'boss' ? withLaser(now) : now, entity.id, ready.value as ReadyModes), entity.id)) chooseMode(modesOf(editor.document!, editor.document!.entities.find(item => item.id === entity.id))?.names[1]);
        };
        chips.append(ready);
      }
    }
    /** The animation open, under its line: its name, what it is for, what plays it. */
    const openSheet = (open: AnimationClip) => {
      const by = startedBy(room, open.id, starters.get(open.id) ?? []);
      const role = el('select', {}, ...Object.entries(moveRoles).map(([id, [label]]) => new Option(label, id)));
      role.value = moveRole(open, starters.get(open.id));
      role.dataset.characterMoveRole = '';
      role.setAttribute('aria-label', 'Type de l’animation');
      role.onchange = () => { const now = editor.document; if (now?.animations) editor.commit({ ...now, animations: updateClip(now.animations, open.id, clip => ({ ...clip, role: role.value as MoveRole })) }); };
      const label = el('input', { type: 'text', value: open.label, maxLength: 60 });
      label.dataset.characterMoveName = '';
      label.setAttribute('aria-label', 'Nom de l’animation');
      label.onchange = () => { const now = editor.document, typed = label.value.trim(); if (now?.animations && typed) editor.commit({ ...now, animations: updateClip(now.animations, open.id, clip => ({ ...clip, label: typed })) }); else label.value = open.label; };
      const kind = el('div', { className: 'char-open' }, label, role);
      if (names.length) {
        const of = el('select', {}, new Option('Dans tous ses modes', ''), ...names.map(([id, label]) => new Option(`En « ${label} »`, id)));
        of.value = names.some(([id]) => id === open.mode) ? open.mode! : '';
        of.dataset.characterMoveMode = '';
        of.setAttribute('aria-label', 'Mode de l’animation');
        of.onchange = () => {
          const now = editor.document;
          if (now?.animations) editor.commit({ ...now, animations: updateClip(now.animations, open.id, ({ mode: _mode, ...clip }) => { void _mode; return of.value ? { ...clip, mode: of.value } : clip; }) });
        };
        kind.append(of);
      }
      const says = hint(by.length ? `Jouée ${by.join(', ')}.` : 'Rien ne la joue encore.');
      says.dataset.characterMoveStarts = String(by.length);
      kind.append(says);
      if (entity && !by.length) {
        const choose = button('Choisir quand il la joue ›', () => build(entity.id, 'plays'), 'Ce qui la déclenche, dans l’inspecteur de Construire');
        choose.className = 'link-button';
        choose.dataset.characterMoveWhen = '';
        kind.append(choose);
      }
      if (entity) {
        const actions = el('div', { className: 'char-open-actions' });
        const copy = button('Dupliquer', () => {
          const now = editor.document, copied = now?.animations && duplicateClip(now.animations, open.id);
          if (copied && editor.commit({ ...now, animations: copied.animations })) animate(copied.id);
        }, 'Une copie à changer, que rien ne joue encore');
        copy.dataset.characterMoveCopy = '';
        const remove = button('Supprimer', () => {
          const now = editor.document, own = now?.entities.find(item => item.id === entity.id), done = now && own && removeMove(now, own, open.id);
          if (!done) return;
          if ('uses' in done) {
            kind.querySelector('[data-character-move-refused]')?.remove();
            const why = hint(`Encore utilisée : ${done.uses.slice(0, 3).map(use => `« ${use} »`).join(', ')}.`);
            why.dataset.characterMoveRefused = '';
            kind.append(why);
          } else editor.commit(done.room, entity.id);
        }, 'Avec ce que Construire et ses modes ont réglé pour la jouer');
        remove.dataset.characterMoveRemove = '';
        actions.append(copy, remove);
        kind.append(actions);
      }
      return kind;
    };
    const parts: Node[] = [el('h2', {}, subject === undefined ? 'Ses formes' : 'Ses modes'), chips, el('h2', {}, 'Ses animations')];
    const roles = rolesOf(entity);
    for (const role of Object.keys(moveRoles) as MoveRole[]) {
      const [label, description] = moveRoles[role];
      const listed = clips.filter(item => moveRole(item, starters.get(item.id)) === role);
      if (!listed.length && !roles.includes(role)) continue;
      const plus = button('+', () => newMove(role), `Nouvelle animation « ${label} ». ${description}`);
      plus.dataset.characterMoveNew = role;
      plus.setAttribute('aria-label', `Nouvelle animation : ${label}`);
      parts.push(el('h3', { className: 'char-role', title: description }, label, plus));
      for (const clip of listed) {
        const by = startedBy(room, clip.id, starters.get(clip.id) ?? []);
        const item = button('', () => animate(clip.id), `Ouvrir « ${clip.label} »${by.length ? `\nJouée ${by.join(', ')}` : '\nRien ne la joue encore'}`);
        item.className = 'char-row';
        item.dataset.characterMove = clip.id;
        item.setAttribute('aria-pressed', String(clip === open));
        item.append(el('strong', {}, clip.label), el('small', {}, `${clip.mode !== undefined && mode === undefined ? `${wordOf(clip.mode)} · ` : ''}${clip.tracks.length ? `${String(Math.round(clip.duration * 10) / 10).replace('.', ',')} s` : 'vide'}${by.length ? ' ⚡' : ''}`));
        parts.push(item);
        if (clip === open && (entity || names.length)) parts.push(openSheet(clip));
      }
    }
    const made: Node[] = [];
    const puppet = entity && puppetOf(entity);
    if (entity && puppet) {
      const pick = el('select', {}, new Option('+ D’un geste tout fait…', ''), ...Object.entries(puppet.gestures).map(([id, gesture]) => new Option(gesture.label, id)));
      pick.setAttribute('aria-label', 'Partir d’un geste tout fait');
      pick.dataset.characterMoveFrom = '';
      pick.onchange = () => void (async () => {
        const gesture = pick.value;
        pick.value = '';
        const keys = await gestureKeys(entity, puppet, gesture);
        const now = editor.document;
        const copy = now && gestureClip(now, entity, gesture, keys, puppet);
        if (copy && editor.commit(copy.room)) animate(copy.clip);
      })();
      made.push(pick);
    }
    if (entity) {
      const when = button('Quand il les joue ›', () => build(entity.id, 'plays'), 'Ses points de déplacement et ce qui déclenche chaque animation, dans l’inspecteur de Construire');
      when.dataset.characterBuild = '';
      made.push(when);
    }
    const around = el('input', { type: 'checkbox', checked: scenery });
    around.dataset.characterScenery = '';
    around.onchange = () => { scenery = around.checked; mask(); };
    moves.replaceChildren(...parts, el('div', { className: 'char-make' }, ...made), el('label', { className: 'char-scenery' }, around, 'Montrer le décor'));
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
  const jointsOf = (entity: Entity) => entityMotions(entity, entity.importedModel ? knownModel(entity.importedModel)?.manifest : undefined)?.filter(motion => motion.kind === 'part' && motion.range);
  /** The travel of a joint of this character, as shares of that of its model. */
  function spanOf(entity: Entity, part: string): [number, number] {
    const range = jointsOf(entity)?.find(({ id }) => id === part)?.range, own = limitsIn(entity, mode)?.[part];
    return range && own ? [(own[0] - range.from) / (range.to - range.from), (own[1] - range.from) / (range.to - range.from)] : [0, 1];
  }
  /** The limits of the mode shown, or those of every mode; none is no field at all. */
  function withLimits(item: Entity, limits: NonNullable<Entity['limits']>): Entity {
    const none = !Object.keys(limits).length;
    if (mode === undefined) {
      const { limits: _old, ...rest } = item;
      void _old;
      return none ? rest : { ...rest, limits };
    }
    return withTraits(item, mode, { limits: none ? undefined : limits });
  }
  /** One mode of the character: its name, what it plays there; what brings it there is said, and set in « Construire ». */
  function modeSection(entity: Entity, room: Room, name: string) {
    const modes = modesOf(room, entity)!;
    const section = el('section', { className: 'char-mode' }, el('h3', {}, `Mode « ${name} »`));
    section.dataset.characterModeSheet = name;
    const change = (next: (room: Room) => Room) => { const now = editor.document; if (now) editor.commit(next(now), entity.id); };
    const title = el('input', { type: 'text', value: name, maxLength: MODE_NAME });
    title.dataset.characterModeName = '';
    title.setAttribute('aria-label', 'Nom du mode');
    title.onchange = () => {
      const typed = title.value.trim();
      if (!typed || typed === name || modes.names.includes(typed)) { title.value = name; return; }
      mode = typed;
      change(now => renameMode(now, entity.id, name, typed));
    };
    const start = el('input', { type: 'checkbox', checked: modes.start === name, disabled: modes.start === name });
    start.dataset.characterModeStart = '';
    start.onchange = () => change(now => startMode(now, entity.id, name));
    section.append(el('label', { className: 'char-field' }, 'Nom', title), el('label', { className: 'inline' }, start, ' Il commence dans ce mode'));
    const play = modePlay(room, modes.memory, name);
    const clips = ownClips(room, entity.id);
    for (const [key, words] of [['enter', 'En y passant'], ['stay', 'Tant qu’il y reste']] as const) {
      const pick = el('select', {}, new Option('Rien', ''), ...clips.map(clip => new Option(clip.label, clip.id)), new Option('+ Nouvelle animation…', '+'));
      pick.value = clips.some(clip => clip.id === play[key]) ? play[key]! : '';
      pick.dataset.characterModePlay = key;
      pick.setAttribute('aria-label', words);
      pick.title = key === 'enter' ? 'Jouée une fois, dès qu’il passe dans ce mode' : 'Jouée en boucle, jusqu’à ce qu’il change de mode';
      pick.onchange = () => {
        const set = (now: Room, clip: string | undefined) => setModePlay(now, entity.id, name, { ...play, [key]: clip } satisfies ModePlay);
        if (pick.value !== '+') return change(now => set(now, pick.value || undefined));
        const made = newClip(room.animations, `${name} : ${key === 'enter' ? 'arrivée' : 'attente'}`, { end: 'reset', role: key === 'enter' ? 'reaction' : 'behaviour', mode: name });
        change(now => set({ ...now, animations: addClip(now.animations, made) }, made.id));
        animate(made.id);
      };
      section.append(el('label', { className: 'char-field' }, words, pick));
    }
    // Its own ways of the mode: only what this character can do.
    const traits = entity.modeTraits?.[name];
    const own = (next: Parameters<typeof withTraits>[2]) => update(entity.id, item => withTraits(item, name, next));
    if (mobileRobot(entity) || entity.slime) {
      const speed = el('select', {}, ...SPEEDS.map(([value, label]) => new Option(label, String(value))));
      const now = traits?.speed ?? 1;
      if (!SPEEDS.some(([value]) => value === now)) speed.append(new Option(`× ${String(now).replace('.', ',')}`, String(now)));
      speed.value = String(now);
      speed.dataset.characterModeSpeed = '';
      speed.title = 'Sur son trajet, ou quand il suit R-01, par rapport à la vitesse de sa fiche dans Construire';
      speed.onchange = () => own({ speed: speed.value === '1' ? undefined : Number(speed.value) });
      section.append(el('label', { className: 'char-field' }, 'Vitesse', speed));
    }
    if (entity.slime) {
      const temper = el('select', {}, new Option('Comme dans sa fiche', ''), new Option('Curieux : suit R-01 et le regarde', 'curious'), new Option('Chasseur : va toucher R-01', 'hunter'));
      temper.value = traits?.temper ?? '';
      temper.dataset.characterModeTemper = '';
      temper.onchange = () => own({ temper: (temper.value || undefined) as 'curious' | 'hunter' | undefined });
      section.append(el('label', { className: 'char-field' }, 'Comportement', temper));
      if (entity.slime.laser) {
        const laser = el('input', { type: 'checkbox', checked: traits?.laser !== false });
        laser.dataset.characterModeLaser = '';
        laser.onchange = () => own({ laser: laser.checked ? undefined : false });
        section.append(el('label', { className: 'inline' }, laser, ' Tire au laser dans ce mode'));
      }
    }
    const { passages, others } = modePassages(room, modes.memory);
    const ways = passages.filter(({ to }) => to === name).map(({ from, when }) => `${'after' in when ? `au bout de ${String(when.after).replace('.', ',')} s` : triggerText(room, when).replace(`« ${entity.label} » `, 'quand il ')}${from === undefined ? '' : `, depuis « ${from} »`}`);
    const list = el('div', { className: 'char-ways' }, el('p', { className: 'char-sub' }, 'Il y passe'), ...ways.map(way => el('p', {}, `• ${way}`)));
    if (!ways.length) list.append(hint(others.length ? 'Selon une réaction d’Orchestrer.' : name === modes.start ? 'Au début du niveau.' : 'Rien ne l’y amène encore.'));
    list.dataset.characterModeWays = String(ways.length);
    const settle = button(entity.slime || (mobileRobot(entity) && !entity.courier) ? 'Régler ses passages et son trajet ›' : 'Régler ses passages ›', () => build(entity.id, 'modes'), 'Ce qui le fait changer de mode, dans l’inspecteur de Construire');
    settle.dataset.characterModeBuild = '';
    const remove = button(modes.names.length <= 2 ? 'Retirer les modes' : 'Supprimer ce mode', () => {
      const now = editor.document, done = now && removeMode(now, entity.id, name);
      if (!done) return;
      if ('uses' in done) refusal = `Encore utilisé dans Orchestrer : ${done.uses.slice(0, 3).map(use => `« ${use} »`).join(', ')}.`;
      else { refusal = undefined; mode = undefined; editor.commit(done.room, entity.id); }
      render();
    }, modes.names.length <= 2 ? 'Il n’aurait plus qu’un mode : ses animations restent, valables tout le temps' : 'Ses animations restent, valables dans tous les modes');
    remove.dataset.characterModeRemove = '';
    section.append(list, settle, remove, ...(refusal ? [hint(refusal)] : []));
    return section;
  }
  /** « Degrés de liberté »: how far each joint goes, in every mode or in the one shown. A model made in Meshs has them there. */
  function freedomSection(entity: Entity) {
    const section = el('section', { className: 'char-freedom' }, el('h3', {}, 'Degrés de liberté'));
    section.dataset.characterFreedom = '';
    const joints = jointsOf(entity) ?? [];
    if (!joints.length) {
      section.append(hint(entity.slime ? 'Un slime n’a pas de pièce mobile : ses animations changent sa place, sa taille et sa visibilité.' : 'Ce modèle n’a pas de pièce mobile : ses animations le bougent d’un bloc (taille, rotation, couleur). Donnez-lui des pièces dans Meshs.'));
      return section;
    }
    const mine = !entity.importedModel;
    const limits = mode === undefined ? entity.limits : entity.modeTraits?.[mode]?.limits;
    section.append(hint(mine ? `Jusqu’où va chaque pièce${mode === undefined ? '' : ` en « ${mode} » ; le reste comme dans tous ses modes`}. Ses gestes et ses animations s’arrêtent à ces limites. ▶ montre la course.`
      : entity.importedModel ? 'Jusqu’où va chaque pièce. Ces limites se règlent dans Meshs. ▶ montre la course.' : 'Jusqu’où va chaque pièce de ce modèle. ▶ montre la course.'));
    const write = (part: string, ends: [number, number] | undefined) => update(entity.id, item => {
      const { [part]: _old, ...others } = (mode === undefined ? item.limits : item.modeTraits?.[mode]?.limits) ?? {};
      void _old;
      return withLimits(item, ends ? { ...others, [part]: ends } : others);
    });
    let group: string | undefined;
    for (const joint of joints) {
      if (joint.group !== group) section.append(el('p', { className: 'char-sub' }, group = joint.group ?? ''));
      const { from, to, unit } = joint.range!;
      const own = limits?.[joint.id], ends = limitsIn(entity, mode)?.[joint.id] ?? [from, to];
      const name = joint.name ?? joint.id;
      const see = button('▶', () => sweep(entity, joint.id), 'La bouger d’un bout à l’autre');
      see.dataset.characterSweep = joint.id;
      see.setAttribute('aria-label', `${name} : voir sa course`);
      const line = el('div', { className: 'char-joint' }, el('span', { title: joint.label }, name));
      line.dataset.characterJoint = joint.id;
      if (own) line.dataset.limited = '';
      if (mine) for (const end of [0, 1] as const) {
        const input = el('input', { type: 'number', min: String(from), max: String(to), step: unit === 'm' ? '0.01' : '1', value: String(ends[end]) });
        input.setAttribute('aria-label', `${name}, ${end ? 'au plus' : 'au moins'} (${unit})`);
        input.dataset.characterLimit = `${joint.id}:${end ? 'to' : 'from'}`;
        input.onchange = () => {
          const typed = Number.isFinite(input.valueAsNumber) ? input.valueAsNumber : end ? to : from;
          // Its pose at rest stays within its travel.
          const rest = from + (to - from) * (joint.rest ?? 0);
          const kept = end ? Math.min(to, Math.max(rest, typed)) : Math.max(from, Math.min(rest, typed));
          const next: [number, number] = end ? [ends[0], kept] : [kept, ends[1]];
          input.value = String(kept);
          write(joint.id, next[0] <= from && next[1] >= to && (mode === undefined || !entity.limits?.[joint.id]) ? undefined : next);
        };
        line.append(input);
      } else line.append(el('small', {}, `${ends[0]} à ${ends[1]}`));
      line.append(el('small', {}, unit), see);
      section.append(line);
    }
    if (mine && limits) {
      const reset = button(mode === undefined ? 'Remettre toutes les limites du modèle' : 'Remettre les limites de tous ses modes', () => update(entity.id, item => withLimits(item, {})));
      reset.dataset.characterLimitReset = '';
      section.append(reset);
    }
    return section;
  }

  function sheetOf(entity: Entity): Node[] {
    const character = characterOf(entity);
    if (!character) return [el('h2', {}, entity.label), hint('Cet objet n’est pas un personnage : il se règle dans Construire.')];
    const mesh = host.querySelector<HTMLButtonElement>('[data-open-meshes]');
    const form = button('Son mesh ›', () => mesh?.click(), 'Changer sa forme et ses pièces dans Meshs');
    form.className = 'link-button';
    form.dataset.characterMesh = '';
    const can = el('p', { className: 'hint' }, `${character.name} : ${abilitiesOf(entity, jointsOf(entity)?.length ?? 0).join(', ')}. `, ...(mesh && !mesh.hidden ? [form] : []));
    can.dataset.characterAbilities = '';
    return [el('h2', {}, entity.label), can, ...(mode !== undefined && modesOf(editor.document!, entity) ? [modeSection(entity, editor.document!, mode)] : []), freedomSection(entity)];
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
    if (same && editor.robotSelected && active instanceof HTMLInputElement && (active.type === 'number' || active.type === 'text')) return;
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
    else if (entity) right.replaceChildren(...sheetOf(entity));
    else {
      const count = room.entities.filter(item => characterOf(item)).length;
      right.replaceChildren(el('h2', {}, 'Personnages'), hint(count ? 'Choisissez un personnage dans la liste ou dans la vue pour régler ses gestes et ses réactions.' : 'Ce niveau n’a pas encore d’autre personnage que R-01. « + Personnage… » en pose un.'));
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
    const now = chosen();
    if (animation && now !== (subject ?? '@robot')) {
      const entity = editor.selection;
      // Another character of the list; a click beside it keeps the one shown.
      if (now === '@robot' || (entity && characterOf(entity))) return void show();
      if (subject !== undefined && editor.document?.entities.some(item => item.id === subject)) editor.select(subject);
      else editor.selectRobot();
      return;
    }
    mask();
    renderMoves();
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

  async function setOn(value: boolean, clip?: string) {
    if (value === on) return;
    if (value) {
      if (!editor.editing) await editor.edit();
      on = true;
      shown = undefined;
      // A room or a tool chosen in « Construire » has its own sheet: this one is about objects.
      editor.releaseTool();
    } else {
      flush();
      on = false;
      asked++;
      if (animation?.visiting) await animation.setOn(false);
      animation = undefined;
      editor.previewMask(undefined);
    }
    toggle.setAttribute('aria-pressed', String(on));
    left.hidden = tabBar.hidden = !on;
    if (!on) delete shell.dataset.characters;
    showTab(tab);
    if (on) await show(clip);
  }

  return {
    get on() { return on; },
    setOn: (value: boolean) => setOn(value),
    toggle: () => setOn(!on),
    /** Opens on a character, or on R-01. */
    async open(entity?: string, clip?: string) {
      if (entity === undefined) editor.selectRobot();
      else editor.select(entity);
      if (on) await show(clip);
      else await setOn(true, clip);
      if (clip) animate(clip); else showTab('sheet');
    },
    dispose() {
      modeWatch.disconnect();
      void setOn(false);
      stop();
      left.remove();
      right.remove();
      tabBar.remove();
    },
  };
}
