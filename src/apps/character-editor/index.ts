import './character-editor.css';
import { clipStarters, type ClipStarter } from '../../content/animation/clip-starters';
import { addClip, newClip, updateClip } from '../../content/animation/edit';
import { aroundCharacter, characterFamilies, characterOf, charactersByRoom, moveRole, moveRoles, movesCharacter, type CharacterFamily, type MoveRole } from '../../content/characters';
import { entityMotions, gestureKeysFor } from '../../content/clerk-copy';
import { gestureClip } from '../../content/clerk-moments';
import type { LogicOpen } from '../../content/level-logic';
import { canCompanion } from '../../content/companion';
import { knownModel } from '../../content/model-pieces';
import { puppetOf, type Puppet } from '../../content/puppets';
import type { Entity, Room } from '../../content/room';
import type { AnimationEditor } from '../animation-editor';
import { button, el, hint } from '../dom';
import { puppetGestureKeys } from '../puppet-keys';
import { robotSettings } from '../robot-settings';
import type { mountSandboxEditor } from '../sandbox-editor';

type Editor = ReturnType<typeof mountSandboxEditor>;
type Family = CharacterFamily | 'all';
/** The right panel: what it does and when, or the joints and the keys of the movement open. */
type Tab = 'sheet' | 'joints';
const TABS: readonly (readonly [Tab, string, string])[] = [
  ['sheet', 'Degrés de liberté', 'Jusqu’où va chaque pièce du personnage ; pour R-01, ses réglages'],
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
  const left = el('section', { className: 'char-left', hidden: true }, el('h2', {}, 'Personnages'), search, filter, list, add, moves);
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
    subject = editor.robotSelected ? undefined : entity?.id;
    const loaded = await lend();
    if (!loaded || request !== asked || !on) return;
    animation = loaded;
    await loaded.visit({ subject }, clip);
    if (request !== asked) return;
    render();
  }
  function mask() {
    const room = editor.document;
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
  const newMove = (role: MoveRole) => {
    const room = editor.document;
    if (!room) return;
    const made = newClip(room.animations, `${moveRoles[role][0]} ${(room.animations?.clips.length ?? 0) + 1}`, { end: 'reset', role });
    if (editor.commit({ ...room, animations: addClip(room.animations, made) })) animate(made.id);
  };
  /** Its animations by role, each with its « + »; what starts them is chosen in « Construire ». */
  function renderMoves() {
    const room = editor.document;
    if (!room || !on) return;
    const entity = room.entities.find(item => item.id === subject);
    const clips = (room.animations?.clips ?? []).filter(clip => movesCharacter(clip, subject) || clip.id === animation?.clip);
    const starters = clipStarters(room);
    const open = clips.find(clip => clip.id === animation?.clip);
    const parts: Node[] = [el('h2', {}, 'Ses animations')];
    for (const [id, [label, description]] of Object.entries(moveRoles)) {
      const role = id as MoveRole;
      const plus = button('+', () => newMove(role), `Nouvelle animation « ${label} ». ${description}`);
      plus.dataset.characterMoveNew = role;
      plus.setAttribute('aria-label', `Nouvelle animation : ${label}`);
      parts.push(el('h3', { className: 'char-role', title: description }, label, plus));
      for (const clip of clips.filter(item => moveRole(item, starters.get(item.id)) === role)) {
        const by = startedBy(room, clip.id, starters.get(clip.id) ?? []);
        const item = button('', () => animate(clip.id), `Ouvrir « ${clip.label} »${by.length ? `\nJouée ${by.join(', ')}` : '\nRien ne la joue encore'}`);
        item.className = 'char-row';
        item.dataset.characterMove = clip.id;
        item.setAttribute('aria-pressed', String(clip === open));
        item.append(el('strong', {}, clip.label), el('small', {}, `${clip.tracks.length ? `${String(Math.round(clip.duration * 10) / 10).replace('.', ',')} s` : 'vide'}${by.length ? ' ⚡' : ''}`));
        parts.push(item);
      }
    }
    if (open && entity) {
      const by = startedBy(room, open.id, starters.get(open.id) ?? []);
      const role = el('select', {}, ...Object.entries(moveRoles).map(([id, [label]]) => new Option(label, id)));
      role.value = moveRole(open, starters.get(open.id));
      role.dataset.characterMoveRole = '';
      role.setAttribute('aria-label', 'Type de l’animation');
      role.onchange = () => { const now = editor.document; if (now?.animations) editor.commit({ ...now, animations: updateClip(now.animations, open.id, clip => ({ ...clip, role: role.value as MoveRole })) }); };
      const says = hint(by.length ? `Jouée ${by.join(', ')}.` : 'Rien ne la joue encore.');
      says.dataset.characterMoveStarts = String(by.length);
      parts.push(el('div', { className: 'char-open' }, role, says));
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
      const when = button('Quand il les joue ›', () => openLogic({ at: 'object', entity: entity.id }), 'Ses points de déplacement et ce qui déclenche chaque animation, dans l’inspecteur de Construire');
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
    const range = jointsOf(entity)?.find(({ id }) => id === part)?.range, own = entity.limits?.[part];
    return range && own ? [(own[0] - range.from) / (range.to - range.from), (own[1] - range.from) / (range.to - range.from)] : [0, 1];
  }
  /** « Degrés de liberté »: how far each joint goes. The robot dog of the kit keeps its own here; a model made in Meshs has them there. */
  function freedomSection(entity: Entity) {
    const section = el('section', { className: 'char-freedom' }, el('h3', {}, 'Degrés de liberté'));
    section.dataset.characterFreedom = '';
    const joints = jointsOf(entity) ?? [];
    if (!joints.length) {
      section.append(hint('Ce modèle n’a pas de pièce mobile : ses animations le bougent d’un bloc (taille, rotation, couleur). Donnez-lui des pièces dans Meshs.'));
      return section;
    }
    const mine = canCompanion(entity) && !entity.importedModel;
    section.append(hint(mine ? 'Jusqu’où va chaque pièce. Ses gestes, sa marche et ses animations s’arrêtent à ces limites. ▶ montre la course.'
      : entity.importedModel ? 'Jusqu’où va chaque pièce. Ces limites se règlent dans Meshs. ▶ montre la course.' : 'Jusqu’où va chaque pièce de ce modèle. ▶ montre la course.'));
    const write = (part: string, ends: [number, number] | undefined) => update(entity.id, item => {
      const { limits, ...rest } = item;
      const { [part]: _old, ...others } = limits ?? {};
      void _old;
      const next = ends ? { ...others, [part]: ends } : others;
      return Object.keys(next).length ? { ...rest, limits: next } : rest;
    });
    let group: string | undefined;
    for (const joint of joints) {
      if (joint.group !== group) section.append(el('p', { className: 'char-sub' }, group = joint.group ?? ''));
      const { from, to, unit } = joint.range!;
      const own = entity.limits?.[joint.id], ends = own ?? [from, to];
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
          write(joint.id, next[0] <= from && next[1] >= to ? undefined : next);
        };
        line.append(input);
      } else line.append(el('small', {}, `${ends[0]} à ${ends[1]}`));
      line.append(el('small', {}, unit), see);
      section.append(line);
    }
    if (mine && entity.limits) {
      const reset = button('Remettre toutes les limites du modèle', () => update(entity.id, ({ limits: _limits, ...rest }) => { void _limits; return rest; }));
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
    return [el('h2', {}, entity.label), el('p', { className: 'hint' }, `${character.name}. `, ...(mesh && !mesh.hidden ? [form] : [])), freedomSection(entity)];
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
