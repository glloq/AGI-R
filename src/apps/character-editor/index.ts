import './character-editor.css';
import { momentSections, natureSections, natureWord, onlySet, type BehaviourHost } from './behaviour';
import { clipStarters } from '../../content/animation/clip-starters';
import { addClip, duplicateClip, newClip, updateClip } from '../../content/animation/edit';
import type { AnimationClip } from '../../content/animation/schema';
import { aroundCharacter, characterOf, moveRole, moveRoles, movesCharacter, ownClips, rolesOf, type MoveRole } from '../../content/characters';
import { CARRIED_KEY, parseCarried } from '../../content/player-history';
import { addMode, carriedAs, carryMode, MODE_NAME, modePlay, modesOf, readyModes, removeMode, renameMode, setModePlay, startMode, withTraits, type ModePlay, type ReadyModes } from '../../content/character-modes';
import { addVariant, amplify, amplitude, builtMoves, castable, extraGestures, FADE, groupOf, moveClip, moveGroups, ownVersion, placeNear, roleGroup, setOwnMove, standsFor, type MoveGroup } from '../../content/built-moves';
import { ENDS, layMoods, setEnd, type End } from '../../content/character-ends';
import { copyCharacter, copyMood, copyMove, twins } from '../../content/character-copy';
import { lives } from '../../content/character-life';
import { layTemper, temperOf, tempersOf, type TemperId } from '../../content/character-tempers';
import { bodyPartAt } from '../animation-editor/body-regions';
import { clipUses } from '../../content/clip-uses';
import { movesIn, standIns } from '../../content/own-moves';
import { moveKeys, readyGesture, readyOf, readyOptions } from '../move-keys';
import { entityMotions } from '../../content/clerk-copy';
import type { LogicOpen } from '../../content/level-logic';
import { limitsIn } from '../../content/mode-traits';
import { mobileRobot } from '../../content/mobile-robots';
import { knownModel } from '../../content/model-pieces';
import { robotModeIds, robotModeLabels } from '../../content/robot-modes';
import type { Entity, Room } from '../../content/room';
import type { AnimationEditor } from '../animation-editor';
import { removeMove } from '../../content/character-plays';
import { modeChips, passagesInto, pickMode } from '../character-modes';
import { withLaser } from '../robot-settings';
import { robotBody } from './robot';
import { costOf, costSection, costWord } from './cost';
import { fights, fightSheet, fightWord } from './fight';
import { lifeSheet, lifeWord } from './life';
import { moodMap } from './mood-map';
import { sensesSection } from './senses';
import { trialPanel } from './trial';
import { button, el, hint } from '../dom';
import { robotSettings } from '../robot-settings';
import type { mountSandboxEditor } from '../sandbox-editor';

/** The sheets at the right that are no movement: how it behaves, what it plays at each moment, its fights, its moods drawn. */
const NATURE = '@nature', MOMENTS = '@moments', FIGHT = '@fight', MAP = '@map';
const SHEETS: ReadonlySet<string | undefined> = new Set([NATURE, MOMENTS, FIGHT, MAP]);
/** More movements than this are folded by group, with a field to look for one. */
const MANY = 16;
/** docs/238 § 2: the compact R-01 is only seen through its own eyes: it has no movement to look at. */
const seenShapes = robotModeIds.filter(id => id !== 'compact');
type Editor = ReturnType<typeof mountSandboxEditor>;
/** Fewer characters than this are all in sight: nothing to look for. */
const FEW = 8;
/** Two « Robot chien » of one level each keep their own mood. */
const freeName = ({ memories = [] }: Room, label: string) => { let name = label; for (let k = 2; memories.some(item => item.carry === name); k++) name = `${label} ${k}`; return name; };
/** SOUVENIR-1: what the last plays on this machine left to the levels. */
const sharedNow = () => { try { return parseCarried(localStorage.getItem(CARRIED_KEY)); } catch { return {}; } };
const SPEEDS: readonly (readonly [number, string])[] = [[0, 'Immobile'], [0.6, 'Lente (× 0,6)'], [1, 'Celle de sa fiche'], [1.4, 'Rapide (× 1,4)'], [1.6, 'Plus rapide (× 1,6)'], [1.8, 'Très rapide (× 1,8)'], [2.5, 'À fond (× 2,5)']];
export interface CharacterEditorHost {
  readonly host: HTMLElement;
  readonly editor: Editor;
  openLogic(target: LogicOpen): void;
  /** « Animer », on an animation of the level (the settings of R-01). */
  animate(clip?: string): void;
  /** The editor of « Animer », lent: the character alone over its timeline. */
  animation(): Promise<AnimationEditor | undefined>;
  /** « Construire », on the settings of R-01 in the level. */
  buildRobot(): void;
}
export type CharacterEditor = ReturnType<typeof mountCharacterEditor>;

/**
 * The atelier « Personnages » (docs/238): the character itself, whatever the level around it (greg, 2026-12-29 and 30).
 * On the left every character, its moods, then everything its body does; on the right the movement chosen, its pace
 * and its pose, over the timeline of « Animer », lent and kept to its joints. It never moves in the level here:
 * its ways and what starts it are set in « Construire ». Everything is the document of the level and its one history.
 */
export function mountCharacterEditor({ host, editor, openLogic, animate: openAnimate, animation: lend, buildRobot }: CharacterEditorHost) {
  const shell = host.querySelector<HTMLElement>('[data-studio]')!;
  const toggle = host.querySelector<HTMLButtonElement>('[data-characters-mode]')!;
  let on = false;
  /** The movement of the model shown (its id in `built-moves.ts`); its author's version, when it has one, is the clip open. */
  let move: string | undefined;
  /** How wide each movement was to start with: what its « Ampleur » compares to. */
  const widths = new Map<string, number>();
  /** What was open on each character: it is found again on the way back (a movement of its model, or an animation). */
  const seen = new Map<string, { readonly move?: string | undefined; readonly clip?: string | undefined }>();
  /** The folds of the sheet the author opened. */
  const folds = new Set<string>();
  /** The last request for a character wins: the editor of « Animer » loads on first use. */
  let asked = 0;
  let animation: AnimationEditor | undefined;
  /** The character shown alone (undefined: R-01). */
  let subject: string | undefined;
  /** The mode shown (undefined: what holds in every one). */
  let mode: string | undefined;
  let refusal: string | undefined;

  const search = el('input', { type: 'search', placeholder: 'Chercher un personnage…' });
  search.setAttribute('aria-label', 'Chercher un personnage');
  search.dataset.characterSearch = '';
  search.oninput = () => renderList();
  const list = el('div', { className: 'char-list' });
  list.dataset.characterList = '';
  /** The animations of the character chosen. */
  const moves = el('div', { className: 'char-moves' });
  moves.dataset.characterMoves = '';
  const find = el('input', { type: 'search', placeholder: 'Chercher un mouvement…' });
  find.setAttribute('aria-label', 'Chercher un mouvement');
  find.dataset.characterMoveSearch = '';
  find.oninput = () => { renderMoves(); find.focus({ preventScroll: true }); };
  const left = el('section', { className: 'char-left', hidden: true }, el('h2', {}, 'Personnages'), search, list, moves);
  left.setAttribute('aria-label', 'Personnages du niveau');
  // The two classes give it the look of Construire's inspector: these are the same settings.
  const right = el('section', { className: 'char-right sandbox-editor object-settings', hidden: true });
  right.setAttribute('aria-label', 'Réglages du personnage');
  right.dataset.characterSheet = '';
  /** Over the sheet: the movement chosen, or one of the sheets of the character. */
  const tabs = el('nav', { className: 'char-tabs', hidden: true });
  tabs.setAttribute('aria-label', 'Fiches du personnage');
  /** Under the pose of « Animer »: its mood, how far its joints go. */
  const more = el('section', { className: 'char-right char-more sandbox-editor object-settings', hidden: true });
  more.dataset.characterMore = '';
  host.querySelector('[data-panel="left"]')!.prepend(left);
  host.querySelector('[data-panel="right"]')!.prepend(tabs, right);
  host.querySelector('[data-panel="right"]')!.append(more);

  // ---- The list ----
  const short = (label: string) => label.split(' (')[0]!.split(', ')[0]!;
  function chip(label: string, title: string, chosen: boolean, choose: () => void, id: string) {
    const item = button(label, choose, title);
    item.className = 'char-who';
    item.dataset.character = id;
    item.setAttribute('aria-pressed', String(chosen));
    return item;
  }

  /** « + Ajouter… » is open: the characters the level does not have yet. */
  let adding = false;
  /** Every character of the level, then « + Ajouter… » for those of the kit it does not have yet. */
  function renderList() {
    const room = editor.document;
    if (!room) return;
    const cast = room.entities.flatMap(entity => { const character = characterOf(entity); return character ? [{ entity, character }] : []; });
    search.hidden = cast.length <= FEW && search.value === '';
    const words = search.value.trim().toLowerCase();
    const kept = (...texts: string[]) => !words || texts.some(text => text.toLowerCase().includes(words));
    const focused = list.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.character : undefined;
    const here = el('div', { className: 'char-cast' });
    if (kept('R-01', 'Joueur')) here.append(chip('R-01', 'Le robot du joueur', editor.robotSelected, () => editor.selectRobot(), '@robot'));
    for (const { entity, character } of cast) if (kept(entity.label, character.name)) {
      here.append(chip(short(entity.label), entity.label === character.name ? entity.label : `${entity.label} · ${character.name}`, editor.selection?.id === entity.id, () => { editor.select(entity.id); editor.frame(); }, entity.id));
    }
    const shown: HTMLElement[] = [here.childElementCount ? here : hint('Aucun personnage ne correspond.')];
    const others = castable.filter(({ is, name }) => kept(name) && !room.entities.some(is));
    if (others.length && !words) {
      const add = button('+ Ajouter…', () => { adding = !adding; renderList(); list.querySelector<HTMLElement>('[data-character-add]')?.focus({ preventScroll: true }); }, 'Poser dans ce niveau un personnage qu’il n’a pas encore');
      add.className = 'char-who char-add';
      add.dataset.characterAdd = '';
      add.setAttribute('aria-expanded', String(adding));
      here.append(add);
      shown[0] = here;
    }
    const model = !words && cast.find(({ entity }) => entity.id === subject)?.entity;
    if (model) {
      const twin = button('Dupliquer', () => duplicate(model), `Un autre ${short(model.label)} à côté de lui, avec ses humeurs, ses mouvements et ses réactions`);
      twin.className = 'char-who char-add';
      twin.dataset.characterDuplicate = '';
      here.append(twin);
    }
    if (others.length && (adding || words)) {
      const more = el('div', { className: 'char-cast char-others' }, ...others.map(({ choice, name }) => {
        const item = button(name, () => void enlist(choice, name), `${name} n’est pas encore dans ce niveau : le poser près du départ de R-01, puis régler ses mouvements`);
        item.className = 'char-who';
        item.dataset.characterCast = choice;
        return item;
      }));
      if (words) shown.push(el('h3', {}, 'À ajouter'));
      shown.push(more);
    }
    list.replaceChildren(...shown);
    if (focused) list.querySelector<HTMLElement>(`[data-character="${CSS.escape(focused)}"]`)?.focus({ preventScroll: true });
  }
  /** Puts a character of the kit in the level, to set its movements at once. */
  async function enlist(choice: string, name: string) {
    const { createPiece } = await import('../../content/pieces');
    const room = editor.document;
    if (!room || !on) return;
    const fresh = createPiece(room, choice, room.spawn[0], room.spawn[2]), at = placeNear(room, fresh);
    if (!at) return say(`Pas de place libre près du départ pour ${name} : posez-le dans Construire, outil « Personnages ».`);
    const made = { ...fresh, position: at };
    adding = false;
    search.value = '';
    if (!editor.commit({ ...room, entities: [...room.entities, made] }, made.id)) return;
    editor.select(made.id);
    editor.frame();
    say(`${name} est posé près du départ de R-01 : sa place se change dans Construire.`);
  }
  /** The whole character once more, beside the first one (docs/238 § 2). */
  function duplicate(entity: Entity) {
    const room = editor.document, made = room && copyCharacter(room, entity.id);
    if (!made) return;
    if ('refusal' in made) return say(made.refusal);
    if (!editor.commit(made.room, made.id)) return;
    editor.select(made.id);
    editor.frame();
    const left = made.skipped.slice(0, 3).map(label => `« ${label} »`).join(', ');
    say(`${short(made.room.entities.find(item => item.id === made.id)!.label)} est posé à côté, avec ses humeurs et ses réactions.${left ? ` Restent au premier, car autre chose y sert aussi : ${left}${made.skipped.length > 3 ? '…' : ''}.` : ''}`);
  }
  function say(text: string) {
    left.querySelector('[data-character-said]')?.remove();
    const line = hint(text);
    line.dataset.characterSaid = '';
    list.after(line);
  }

  // ---- The character alone, and its movements ----
  const chosen = () => (editor.robotSelected ? '@robot' : editor.selection?.id);
  /** Shows what is chosen alone (R-01 without any character), on this animation or on its first one. */
  async function show(clip?: string) {
    const request = ++asked;
    trial.stop();
    if (!editor.document) return;
    const entity = editor.robotSelected ? undefined : editor.selection;
    if (!editor.robotSelected && !(entity && characterOf(entity))) editor.selectRobot();
    const next = editor.robotSelected ? undefined : entity?.id;
    const played = clip === undefined ? undefined : editor.document.animations?.clips.find(item => item.id === clip)?.mode;
    if (next !== subject || played !== undefined) mode = played;
    if (next !== subject || clip !== undefined) move = undefined;
    subject = next;
    refusal = undefined;
    const loaded = await lend();
    if (!loaded || request !== asked || !on) return;
    animation = loaded;
    editor.previewOnly(true);
    // Its first movement is shown at once: its way of moving.
    const before = clip === undefined && move === undefined && subject !== undefined ? seen.get(subject) : undefined;
    if (before?.clip && editor.document.animations?.clips.some(item => item.id === before.clip && movesCharacter(item, subject))) clip = before.clip;
    const first = clip === undefined && subject !== undefined ? move ?? before?.move ?? builtMoves(entity!)[0]?.id : undefined;
    const own = first === undefined ? undefined : ownOf(entity!, first);
    await loaded.visit({ subject }, clip ?? own);
    if (request !== asked) return;
    if (subject === undefined && clip === undefined) robot.show();
    // Its steps are chosen under it: its pose follows here.
    loaded.gestures.watch(() => { if (on && subject === undefined) robotSteps(); });
    move = clip === undefined ? first : subject === undefined ? undefined : standsFor(entity!, clip, mode)[0]?.id;
    render();
  }
  /** R-01 comes in the view during a trial. */
  let company = false;
  function mask() {
    const room = editor.document;
    editor.previewMode(on && subject !== undefined ? { entity: subject, mode } : undefined);
    const away = on && room ? aroundCharacter(room, subject) : undefined;
    if (company) away?.delete('@robot');
    editor.previewMask(away);
  }
  /** From a state or an animation of the sheet of R-01: its keys, here. The route of an object stays in « Animer ». */
  function animate(clip?: string) {
    if (clip?.startsWith('~')) return openAnimate(clip);
    if (clip) robot.forget();
    const entity = editor.document?.entities.find(item => item.id === subject);
    if (clip) {
      move = entity && standsFor(entity, clip, mode)[0]?.id;
      animation?.open(clip);
    }
    render();
  }
  /** The version of the movement shown, when it is not its first one (docs/238 § 4). */
  let variant: string | undefined;
  const traitsOf = (entity: Entity) => (mode === undefined ? undefined : entity.modeTraits?.[mode]);
  /** The author's version of a movement in the mode shown; undefined: the original. */
  const ownOf = (entity: Entity, id: string) => movesIn(entity, traitsOf(entity))?.[id];
  function chooseMove(entity: Entity, id: string) {
    move = id;
    variant = undefined;
    refusal = undefined;
    const own = ownOf(entity, id);
    if (own) animation?.open(own); else animation?.close();
    render();
    void tryMove(entity, id);
  }
  /** Plays a clip once over the character, whatever is open: nothing is written. A short loop goes round a few times. */
  function tryClip(clip: AnimationClip, room = editor.document) {
    if (!room || !on) return;
    const { repeat: _repeat, ...rest } = clip;
    void _repeat;
    const shown = clip.loop === 'none' ? { ...rest, end: 'reset' as const } : { ...rest, end: 'reset' as const, repeat: Math.max(1, Math.ceil(3 / clip.duration * clip.speed)) };
    animation?.demo({ ...room, animations: { ...room.animations, clips: [shown], cameras: [] } }, shown.id);
  }
  async function tryMove(entity: Entity, id: string) {
    const own = ownOf(entity, id), room = editor.document, clip = room?.animations?.clips.find(item => item.id === own);
    if (clip) return tryClip(clip);
    const built = builtMoves(entity).find(item => item.id === id), keys = built && await moveKeys(entity, id);
    if (!built || !keys?.length || !room || subject !== entity.id) return;
    const made = moveClip(room, entity, built, keys);
    if (made) tryClip(made);
  }
  /** Its author's version of the movement chosen, made on the first change: from the original, or from that of every mode. */
  async function modify(entity: Entity, id: string, change: (clip: AnimationClip) => AnimationClip = clip => clip) {
    const built = builtMoves(entity).find(item => item.id === id);
    if (!built) return;
    const keys = await moveKeys(entity, id), room = editor.document, now = room?.entities.find(item => item.id === entity.id);
    if (!room || !now) return;
    const common = mode === undefined ? undefined : now.moves?.[id];
    const copied = common !== undefined && room.animations ? duplicateClip(room.animations, common) : undefined;
    let made = copied ? { room: setOwnMove({ ...room, animations: updateClip(copied.animations, copied.id, clip => ({ ...clip, mode: mode! })) }, entity.id, id, copied.id, mode), clip: copied.id } : ownVersion(room, now, built, keys, mode);
    if (!made) return;
    made = { ...made, room: { ...made.room, animations: updateClip(made.room.animations!, made.clip, change) } };
    if (editor.commit(made.room, entity.id)) { move = id; animation?.open(made.clip); render(); }
  }

  /** Moves one of its joints from one end of its travel to the other and back, nothing written. */
  function sweep(entity: Entity, part: string) {
    const room = editor.document;
    const [low, high] = spanOf(entity, part);
    if (!room || !on || subject !== entity.id) return;
    const made = newClip(undefined, 'course', { duration: 2, end: 'reset', tracks: [{ type: 'keys', id: 'course', enabled: true, targets: [entity.id], property: 'model.part', part, keys: [{ t: 0, v: low }, { t: 1, v: high, ease: 'ease-in-out' }, { t: 2, v: low, ease: 'ease-in-out' }] }] });
    animation?.demo({ ...room, animations: { clips: [made], cameras: [] } }, made.id);
  }
  /** « Utilisé dans »: every place that plays an animation, each opened where it is set (docs/238 § 8). */
  function usesSection(entity: Entity, room: Room, clip: string, but?: string): HTMLElement | undefined {
    const uses = clipUses(room, clip).filter(({ at, id, entity: of }) => !(at === 'move' && id === but && of === entity.id));
    if (but !== undefined && !uses.length) return undefined;
    const box = el('div', { className: 'char-uses' }, el('p', { className: 'char-sub' }, but === undefined ? 'Utilisé dans' : 'Utilisé aussi dans'));
    box.dataset.characterMoveStarts = String(uses.length);
    if (!uses.length) box.append(hint('Rien ne le joue encore.'));
    for (const use of uses.slice(0, 8)) {
      const go = () => {
        if (use.at === 'reaction') return openLogic({ at: 'reaction', id: use.id });
        if (use.at === 'object') return openLogic({ at: 'object', entity: use.id });
        if (use.at === 'clip') return openAnimate(use.id);
        if (use.entity !== entity.id) { editor.select(use.entity!); return; }
        if (use.at === 'mood') { folds.add('mode'); return chooseMode(use.id); }
        if (use.at === 'route') return build(entity.id, 'plays');
        if (use.at === 'life') { mode = use.id || undefined; folds.add('life'); return openSheet(NATURE); }
        chooseMove(entity, use.id);
      };
      const line = button(use.text, go, 'Ouvrir l’endroit où cela se règle');
      line.className = 'link-button';
      line.dataset.characterUse = use.at;
      if (use.at === 'terminal') line.disabled = true;
      box.append(line);
    }
    if (uses.length > 8) box.append(hint(`Et ${uses.length - 8} autres.`));
    return box;
  }
  /** « Copier vers… »: the other characters of the level with the same parts, or of the kit in the same place. */
  function copyTo(entity: Entity, room: Room, what: string, key: string, give: (room: Room, to: Entity) => Room | undefined): HTMLElement | undefined {
    const others = twins(room, entity);
    if (!others.length) return undefined;
    const pick = el('select', {}, new Option(`${what} vers…`, ''), ...others.map(({ id, label }) => new Option(label, id)));
    pick.dataset.characterCopy = key;
    pick.setAttribute('aria-label', `${what} vers un autre personnage`);
    pick.title = 'Un autre personnage du niveau, fait des mêmes pièces : sa copie se change ensuite à part';
    pick.onchange = () => {
      const now = editor.document, to = now?.entities.find(item => item.id === pick.value), next = now && to && give(now, to);
      if (next && editor.commit(next, entity.id)) say(`Copié vers ${to.label}.`);
      else { if (to) say(`Pas de place pour cette copie sur ${to.label}.`); pick.value = ''; }
    };
    return pick;
  }
  /** The modes of the character shown: its own, or the shapes of R-01. */
  function modeNames(room: Room): readonly (readonly [id: string, label: string])[] {
    const entity = room.entities.find(item => item.id === subject);
    const names = subject === undefined ? seenShapes.map(id => [id, robotModeLabels[id]] as const) : (modesOf(room, entity)?.names ?? []).map(name => [name, name] as const);
    // Taken away elsewhere (« Annuler », Orchestrer).
    if (mode !== undefined && !names.some(([id]) => id === mode)) mode = undefined;
    return names;
  }
  function chooseMode(id: string | undefined) {
    mode = id;
    variant = undefined;
    refusal = undefined;
    const room = editor.document, entity = room?.entities.find(item => item.id === subject), modes = room && modesOf(room, entity);
    const open = room?.animations?.clips.find(clip => clip.id === animation?.clip);
    if (room && id !== undefined && move === undefined && open?.mode !== id) {
      // An animation of this mode to look at: what it does there, else the first made for it.
      const play = modes ? modePlay(room, modes.memory, id) : {};
      const own = play.stay ?? play.enter ?? room.animations?.clips.find(clip => clip.mode === id && movesCharacter(clip, subject))?.id;
      if (own) animation?.open(own);
    }
    if (room && entity && move !== undefined) {
      const own = ownOf(entity, move);
      if (own) animation?.open(own); else animation?.close();
    }
    if (subject === undefined) robot.reshape();
    render();
  }
  function newMode() {
    const room = editor.document, made = room && subject !== undefined ? addMode(room, subject) : undefined;
    if (!made) return;
    mode = made.mode;
    folds.add('mode');
    // What is its own first of all: its name, its pace, what brings it there.
    move = NATURE;
    animation?.close();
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
    const made = newClip(room.animations, label, { end: 'reset', fade: FADE, role, owner: subject ?? '@robot', ...(mode === undefined ? {} : { mode }) });
    if (editor.commit({ ...room, animations: addClip(room.animations, made) })) animate(made.id);
  };
  /** A line of the list: tried by its ▶, opened by its name. */
  function row(label: string, tag: string, chosen: boolean, open: () => void, tryIt: () => void, title: string) {
    const see = button('▶', tryIt, `Voir « ${label} »`), name = button('', open, title);
    see.setAttribute('aria-label', `Voir « ${label} »`);
    see.className = 'char-see';
    name.className = 'char-row';
    name.setAttribute('aria-pressed', String(chosen));
    name.append(el('strong', {}, label), ...(tag ? [el('small', {}, tag)] : []));
    return { line: el('div', { className: 'char-line' }, see, name), name };
  }
  const robot = robotBody({
    room: () => editor.document,
    shape: () => (subject === undefined ? robotModeIds.find(id => id === mode) : undefined),
    commit: room => {
      const done = editor.commit(room);
      if (done && !editor.robotSelected) editor.selectRobot();
      return done;
    },
    animation: () => animation,
    openLogic, row,
    figure: (...args) => figure(...args),
    render: () => render(),
  });
  const trial = trialPanel({
    follow: entity => { host.dispatchEvent(new CustomEvent('agi-follow-character', { detail: entity.id })); },
    room: () => editor.document,
    animation: () => animation,
    sight: robot => { company = robot; mask(); },
    render: () => { if (on) render(); },
    open(kind, id) {
      const entity = editor.selection;
      if (kind === 'reaction') { trial.stop(); return openLogic({ at: 'reaction', id }); }
      if (kind === 'mood') { trial.stop(); return chooseMode(id); }
      if (kind === 'clip') return animate(id);
      if (entity && builtMoves(entity).some(item => item.id === id)) chooseMove(entity, id);
    },
  });
  /** The movement each character was left on, for the tab « Mouvement ». */
  const lastMove = new Map<string, { readonly move?: string | undefined; readonly clip?: string | undefined; readonly robot?: string | undefined }>();
  const who = () => subject ?? '@robot';
  function openSheet(id: string) {
    if (trial.on) trial.stop();
    move = id;
    variant = undefined;
    refusal = undefined;
    animation?.close();
    render();
  }
  /** Back to the movement it was left on, or to its first one: shown, not played. */
  function openMovement() {
    if (trial.on) trial.stop();
    const last = lastMove.get(who()), room = editor.document, entity = room?.entities.find(item => item.id === subject);
    if (subject === undefined) return last?.clip ? animate(last.clip) : robot.choose(last?.robot ?? robot.first);
    const clip = last?.clip !== undefined && room?.animations?.clips.some(item => item.id === last.clip) ? last.clip : undefined;
    const back = clip === undefined ? last?.move ?? (entity && builtMoves(entity)[0]?.id) : undefined, own = clip ?? (back === undefined ? undefined : ownOf(entity!, back));
    move = back;
    variant = undefined;
    refusal = undefined;
    if (own) animation?.open(own); else animation?.close();
    render();
  }
  /** The sheets of the character, side by side over the one shown. */
  function renderTabs(room: Room) {
    const entity = room.entities.find(item => item.id === subject);
    const settings = subject === undefined && robot.open === undefined && !animation?.clip;
    const sheets: (readonly [id: string, label: string, title: string, pressed: boolean, open: () => void])[] = [['@move', 'Mouvement', 'Le mouvement choisi à gauche : son rythme, son ampleur, ses étapes', subject === undefined ? !settings : !SHEETS.has(move), openMovement]];
    if (subject === undefined) sheets.push(['@settings', 'Réglages', 'Formes, conduite, capacités', settings, () => { if (animation?.clip) animation.close(); robot.choose(undefined); }]);
    else if (entity) {
      sheets.push([NATURE, 'Caractère', `Ce qu’il fait de lui-même, ce qu’il voit et entend, son regard et son repos : ${[natureWord(entity), ...(lives(entity) ? [lifeWord(entity, mode)] : [])].join(', ')}`, move === NATURE, () => openSheet(NATURE)]);
      if (momentSections(entity, room, behaviours(entity), momentMode(room, entity)).length) sheets.push([MOMENTS, 'Réactions', 'Le mouvement qu’il joue à chaque moment : à l’arrivée de R-01, quand on le touche…', move === MOMENTS, () => openSheet(MOMENTS)]);
      if (fights(entity)) sheets.push([FIGHT, 'Combat', `Ses tirs, ses points faibles, combien de tirs il encaisse : ${fightWord(entity, mode)}`, move === FIGHT, () => openSheet(FIGHT)]);
    }
    const focused = tabs.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.characterBehaviour : undefined;
    tabs.replaceChildren(...sheets.map(([id, label, title, pressed, open]) => {
      const tab = button(label, open, title);
      tab.dataset.characterBehaviour = id;
      tab.setAttribute('aria-pressed', String(pressed && !trial.on));
      return tab;
    }));
    if (focused) tabs.querySelector<HTMLElement>(`[data-character-behaviour="${focused}"]`)?.focus({ preventScroll: true });
  }
  // A part of the body touched in the view opens its sliders (docs/238 § 2): a click, never a drag.
  let pressed: { readonly x: number; readonly y: number } | undefined;
  const lifetime = new AbortController();
  const inView = (event: PointerEvent) => on && event.button === 0 && event.target instanceof HTMLCanvasElement && event.target.closest('.stage') !== null;
  shell.addEventListener('pointerdown', event => { pressed = inView(event) ? { x: event.clientX, y: event.clientY } : undefined; }, { capture: true, signal: lifetime.signal });
  shell.addEventListener('pointerup', event => {
    const from = pressed;
    pressed = undefined;
    if (!from || !inView(event) || Math.hypot(event.clientX - from.x, event.clientY - from.y) > 4 || trial.on || SHEETS.has(move)) return;
    // The editor of the level answers the click first.
    requestAnimationFrame(() => { if (on) touch(from.x, from.y); });
  }, { capture: true, signal: lifetime.signal });
  function touch(x: number, y: number) {
    const entity = editor.document?.entities.find(item => item.id === subject);
    let words: string | undefined, open = false;
    if (subject === undefined) {
      const found = robot.touch(x, y);
      if (found) { ({ words, open } = found); if (found.find) more.querySelector(found.find)?.scrollIntoView({ block: 'nearest' }); }
    } else if (entity && animation) {
      const { origin, direction } = animation.ray(x, y);
      words = bodyPartAt(entity, origin, direction);
      if (words) open = animation.body(words);
    }
    if (words === undefined) return;
    shell.dataset.characterTouched = words;
    if (!open) {
      const make = right.querySelector<HTMLButtonElement>('[data-character-modify]');
      animation?.say(make ? `${words} : « ${make.textContent} », à droite, ouvre ses curseurs.` : `${words} : choisissez un mouvement, puis une de ses étapes.`);
    }
  }
  let stepShown = '';
  function robotSteps() {
    robot.follow();
    const at = animation?.gestures.at, now = `${robot.open}|${at?.id}|${at?.key}`;
    if (now === stepShown) return;
    stepShown = now;
    renderSheet();
  }
  /** The groups of movements open or folded, by character; whose list was last looked through. */
  const groupsOpen = new Map<string, { readonly open: boolean; readonly chosen: boolean }>();
  let found: string | undefined;
  /** Its moods, then everything its body does, the original movements and those of the author together. */
  function renderMoves() {
    const room = editor.document;
    if (!room || !on) return;
    const entity = room.entities.find(item => item.id === subject);
    const names = modeNames(room);
    const chips = names.length ? modeChips(names, mode, chooseMode) : el('div', { className: 'char-modes' });
    if (entity) {
      const plus = button('+ Humeur', newMode, 'Une humeur de plus : en colère, fatigué, deuxième phase… Chacune a ses mouvements');
      plus.dataset.characterModeAdd = '';
      chips.append(plus);
      if (names.length) {
        const map = button('Schéma', () => openSheet(MAP), 'Ses humeurs et ce qui le fait passer de l’une à l’autre, d’un coup d’œil');
        map.dataset.characterBehaviour = MAP;
        map.setAttribute('aria-pressed', String(move === MAP));
        chips.append(map);
      }
      if (!names.length) {
        const ready = el('select', {}, new Option('Toutes prêtes…', ''), ...Object.entries(readyModes).map(([id, { label, title }]) => { const option = new Option(label, id); option.title = title; return option; }));
        ready.dataset.characterModeReady = '';
        ready.setAttribute('aria-label', 'Humeurs toutes prêtes');
        ready.onchange = () => {
          const now = editor.document;
          folds.add('mode');
          if (now && ready.value && editor.commit(layMoods(ready.value !== 'angry' ? withLaser(now) : now, entity.id, ready.value as ReadyModes), entity.id)) chooseMode(modesOf(editor.document!, editor.document!.entities.find(item => item.id === entity.id))?.names[1]);
        };
        chips.append(ready);
      }
    }
    const parts: Node[] = [el('h3', {}, subject === undefined ? 'Ses formes' : 'Humeur'), chips];
    const starters = clipStarters(room), built = entity ? builtMoves(entity) : [];
    const own = new Set(built.map(({ id }) => ownOf(entity!, id)));
    const stands = entity ? standIns(entity) : new Set<string>();
    const clips = (room.animations?.clips ?? []).filter(clip => !own.has(clip.id) && !stands.has(clip.id) && movesCharacter(clip, subject) && (mode === undefined || clip.mode === undefined || clip.mode === mode));
    const groups: { readonly group: MoveGroup; readonly plus?: HTMLElement; readonly lines: HTMLElement[] }[] = [];
    for (const group of Object.keys(moveGroups) as MoveGroup[]) {
      const [label, role] = moveGroups[group];
      const lines: HTMLElement[] = entity ? [] : robot.lines(room, group);
      for (const item of built.filter(other => groupOf(other) === group)) {
        const mine = ownOf(entity!, item.id);
        const { line, name } = row(item.label, entity!.variants?.[item.id] ? `${entity!.variants[item.id]!.length + 1} au hasard` : mine ? 'modifié' : '', move === item.id, () => chooseMove(entity!, item.id), () => void tryMove(entity!, item.id), `${item.label}\n${item.when}`);
        name.dataset.characterBuilt = item.id;
        if (mine) name.dataset.own = mine;
        lines.push(line);
      }
      for (const clip of group === 'look' ? [] : clips.filter(other => roleGroup(moveRole(other, starters.get(other.id))) === group)) {
        const { line, name } = row(clip.label, clip.tracks.length ? 'ajouté' : 'vide', move === undefined && clip.id === animation?.clip, () => animate(clip.id), () => tryClip(clip), clip.label);
        name.dataset.characterMove = clip.id;
        lines.push(line);
      }
      const adds = entity ? group !== 'look' && (lines.length > 0 || rolesOf(entity).includes(role)) : group === 'gesture' || (group === 'move' && lines.length > 0);
      if (!adds) { if (lines.length) groups.push({ group, lines }); continue; }
      const plus = button('+', () => (entity ? newMove(role) : robot.add()), `Ajouter : ${label.toLowerCase()}`);
      plus.dataset.characterMoveNew = role;
      plus.setAttribute('aria-label', `Ajouter : ${label.toLowerCase()}`);
      groups.push({ group, plus, lines });
    }
    const many = groups.reduce((sum, { lines }) => sum + lines.length, 0) > MANY;
    if (!many || found !== who()) { find.value = ''; found = who(); }
    if (many) parts.push(find);
    const words = find.value.trim().toLowerCase();
    for (const { group, plus, lines } of groups) {
      const [label] = moveGroups[group], kept = words ? lines.filter(line => line.textContent!.toLowerCase().includes(words)) : lines;
      if (words && !kept.length) continue;
      if (!many) { parts.push(el('h3', { className: 'char-role' }, label, ...(plus ? [plus] : [])), ...lines); continue; }
      const key = `${who()}:${group}`, chosen = lines.some(line => line.querySelector('[aria-pressed="true"]')), held = groupsOpen.get(key);
      // The group of the movement chosen opens with it; the author folds and unfolds the others.
      const open = Boolean(words) || (held?.chosen === chosen ? held.open : chosen || (held?.open ?? group === groups[0]!.group));
      if (!words) groupsOpen.set(key, { open, chosen });
      const head = button('', () => { groupsOpen.set(key, { open: !open, chosen }); renderMoves(); moves.querySelector<HTMLElement>(`[data-character-group="${group}"]`)?.focus({ preventScroll: true }); }, open ? 'Replier' : 'Déplier');
      head.className = 'char-group';
      head.dataset.characterGroup = group;
      head.setAttribute('aria-expanded', String(open));
      head.append(el('span', {}, label), el('small', {}, String(kept.length)));
      const fold = el('div', { className: 'char-group-lines', hidden: !open }, ...kept);
      parts.push(el('div', { className: 'char-group-head' }, head, ...(plus ? [plus] : [])), fold);
    }
    if (words && !groups.some(({ lines }) => lines.some(line => line.textContent!.toLowerCase().includes(words)))) parts.push(hint('Aucun mouvement ne correspond.'));
    const extras = entity ? extraGestures(entity) : [];
    if (entity && extras.length) {
      const pick = el('select', { hidden: Boolean(words) }, new Option('+ Ajouter un geste tout fait…', ''), ...extras.map(([id, { label }]) => new Option(label, id)));
      pick.setAttribute('aria-label', 'Ajouter un geste tout fait');
      pick.dataset.characterMoveFrom = '';
      pick.onchange = () => void (async () => {
        const id = pick.value;
        pick.value = '';
        const make = await readyGesture(entity, id, 'action', mode), now = editor.document;
        const made = now && make(now);
        if (made && editor.commit({ ...now, animations: addClip(now.animations, made) }, entity.id)) { animate(made.id); tryClip(made); }
      })();
      parts.push(pick);
    }
    moves.replaceChildren(...parts);
    if (!SHEETS.has(move)) lastMove.set(who(), subject !== undefined ? (move === undefined ? { clip: animation?.clip } : { move }) : animation?.clip ? { clip: animation.clip } : robot.open ? { robot: robot.open } : lastMove.get('@robot') ?? {});
    renderTabs(room);
    // Under the view, beside what it shows.
    animation?.under(entity && characterOf(entity) ? trial.line(entity, room, mode) : undefined);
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
    const section = el('section', { className: 'char-mode' }, el('h3', {}, `Humeur « ${name} »`));
    section.dataset.characterModeSheet = name;
    const change = (next: (room: Room) => Room) => { const now = editor.document; if (now) editor.commit(next(now), entity.id); };
    const title = el('input', { type: 'text', value: name, maxLength: MODE_NAME });
    title.dataset.characterModeName = '';
    title.setAttribute('aria-label', 'Nom de l’humeur');
    title.onchange = () => {
      const typed = title.value.trim();
      if (!typed || typed === name || modes.names.includes(typed)) { title.value = name; return; }
      mode = typed;
      change(now => renameMode(now, entity.id, name, typed));
    };
    const start = el('input', { type: 'checkbox', checked: modes.start === name, disabled: modes.start === name });
    start.dataset.characterModeStart = '';
    start.onchange = () => change(now => startMode(now, entity.id, name));
    section.append(el('label', { className: 'char-field' }, 'Nom', title), el('label', { className: 'inline' }, start, ' Il commence dans cette humeur'));
    // SOUVENIR-1: the mood he leaves with is the one he has in the next level.
    const shared = carriedAs(room, entity), carry = el('input', { type: 'checkbox', checked: shared !== undefined });
    carry.dataset.characterModeCarry = '';
    carry.onchange = () => change(now => carryMode(now, entity.id, carry.checked ? freeName(now, entity.label.slice(0, 57)) : undefined));
    const carryLabel = el('label', { className: 'inline' }, carry, ' Il garde son humeur au niveau suivant');
    carryLabel.title = 'Pour toutes ses humeurs. Dans l’autre niveau, cochez aussi la case et donnez le même nom : l’humeur du même nom revient.';
    section.append(carryLabel);
    if (shared !== undefined) {
      const known = el('input', { type: 'text', value: shared, maxLength: 60 });
      known.dataset.characterModeCarryName = '';
      known.setAttribute('aria-label', 'Nom commun aux niveaux');
      known.title = 'Le même dans chaque niveau où c’est lui';
      known.onchange = () => { const typed = known.value.trim(); if (typed && typed !== shared) change(now => carryMode(now, entity.id, typed)); else known.value = shared; };
      section.append(el('label', { className: 'char-field' }, 'Connu sous le nom', known));
      // The tests of the Lab leave a memory too: the author starts again from nothing here.
      const left = sharedNow()[shared];
      if (left !== undefined) {
        const forget = el('button', { type: 'button' }, 'Oublier');
        forget.dataset.characterModeForget = '';
        forget.title = 'Le prochain test repart de l’humeur de départ';
        const line = el('p', { className: 'char-sub' }, `Souvenir du dernier test : ${String(left)}. `, forget);
        forget.onclick = () => { const { [shared]: _gone, ...rest } = sharedNow(); void _gone; try { localStorage.setItem(CARRIED_KEY, JSON.stringify(rest)); } catch { /* storage refused */ } line.remove(); };
        section.append(line);
      }
    }
    const play = modePlay(room, modes.memory, name);
    const clips = ownClips(room, entity.id);
    for (const [key, words] of [['enter', 'En y passant'], ['stay', 'Tant qu’il y reste']] as const) {
      const pick = el('select', {}, new Option('Rien', ''), ...clips.map(clip => new Option(clip.label, clip.id)), new Option('+ Nouveau mouvement…', '+'), ...readyOptions(entity));
      pick.value = clips.some(clip => clip.id === play[key]) ? play[key]! : '';
      pick.dataset.characterModePlay = key;
      pick.setAttribute('aria-label', words);
      pick.title = key === 'enter' ? 'Joué une fois, dès qu’il passe dans cette humeur' : 'Joué en boucle, jusqu’à ce qu’il change d’humeur';
      pick.onchange = () => {
        const set = (now: Room, clip: string | undefined) => setModePlay(now, entity.id, name, { ...play, [key]: clip } satisfies ModePlay);
        const ready = readyOf(pick.value);
        if (ready) return void readyGesture(entity, ready, key === 'enter' ? 'reaction' : 'behaviour', name).then(make => change(now => { const made = make(now); return made ? set({ ...now, animations: addClip(now.animations, made) }, made.id) : now; }));
        if (pick.value !== '+') return change(now => set(now, pick.value || undefined));
        const made = newClip(room.animations, `${name} : ${key === 'enter' ? 'arrivée' : 'attente'}`, { end: 'reset', role: key === 'enter' ? 'reaction' : 'behaviour', mode: name });
        change(now => set({ ...now, animations: addClip(now.animations, made) }, made.id));
        animate(made.id);
      };
      section.append(el('label', { className: 'char-field' }, words, pick));
    }
    // Its own ways of the mode: only what this character can do.
    const traits = entity.modeTraits?.[name];
    const state = el('select', {}, new Option('En action', ''), ...Object.entries(ENDS).map(([id, { label, title }]) => { const option = new Option(label, id); option.title = title; return option; }));
    state.value = traits?.out ?? '';
    state.dataset.characterModeEnd = '';
    state.title = 'Hors d’action, il ne voit plus R-01, ne bouge plus et ne tire plus, jusqu’à ce qu’il change d’humeur';
    state.onchange = () => change(now => setEnd(now, entity.id, name, (state.value || undefined) as End | undefined));
    section.append(el('label', { className: 'char-field' }, 'Il est', state));
    const own = (next: Parameters<typeof withTraits>[2]) => update(entity.id, item => withTraits(item, name, next));
    if (!traits?.out && (mobileRobot(entity) || entity.slime)) {
      const speed = el('select', {}, ...SPEEDS.map(([value, label]) => new Option(label, String(value))));
      const now = traits?.speed ?? 1;
      if (!SPEEDS.some(([value]) => value === now)) speed.append(new Option(`× ${String(now).replace('.', ',')}`, String(now)));
      speed.value = String(now);
      speed.dataset.characterModeSpeed = '';
      speed.title = 'Sur son trajet, ou quand il suit R-01, par rapport à la vitesse de sa fiche dans Construire';
      speed.onchange = () => own({ speed: speed.value === '1' ? undefined : Number(speed.value) });
      section.append(el('label', { className: 'char-field' }, 'Vitesse', speed));
    }
    if (!traits?.out && entity.slime) {
      const temper = el('select', {}, new Option('Comme dans sa fiche', ''), new Option('Curieux : suit R-01 et le regarde', 'curious'), new Option('Chasseur : va toucher R-01', 'hunter'));
      temper.value = traits?.temper ?? '';
      temper.dataset.characterModeTemper = '';
      temper.onchange = () => own({ temper: (temper.value || undefined) as 'curious' | 'hunter' | undefined });
      section.append(el('label', { className: 'char-field' }, 'Comportement', temper));
    }
    const list = passagesInto(entity, room, name, { edit: change, redraw: render, openLogic });
    const settle = button(entity.slime || (mobileRobot(entity) && !entity.courier) ? 'Tous ses passages et son trajet ›' : 'Tous ses passages ›', () => build(entity.id, 'modes'), 'Ce qui le fait changer d’humeur, dans l’inspecteur de Construire');
    settle.dataset.characterModeBuild = '';
    const remove = button(modes.names.length <= 2 ? 'Retirer ses humeurs' : 'Supprimer cette humeur', () => {
      const now = editor.document, done = now && removeMode(now, entity.id, name);
      if (!done) return;
      if ('uses' in done) refusal = `Encore utilisé dans Orchestrer : ${done.uses.slice(0, 3).map(use => `« ${use} »`).join(', ')}.`;
      else { refusal = undefined; mode = undefined; editor.commit(done.room, entity.id); }
      render();
    }, modes.names.length <= 2 ? 'Il n’aurait plus qu’une humeur : ses mouvements restent, valables tout le temps' : 'Ses mouvements restent, valables dans toutes ses humeurs');
    remove.dataset.characterModeRemove = '';
    const give = copyTo(entity, room, 'Copier cette humeur', 'mood', (now, to) => copyMood(now, entity.id, to.id, name));
    section.append(list, settle, ...(give ? [give] : []), remove, ...(refusal ? [hint(refusal)] : []));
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
    section.append(hint(mine ? `Jusqu’où va chaque pièce${mode === undefined ? '' : ` en « ${mode} » ; le reste comme dans toutes ses humeurs`}. Ses gestes et ses animations s’arrêtent à ces limites. ▶ montre la course.`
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
      const reset = button(mode === undefined ? 'Remettre toutes les limites du modèle' : 'Remettre les limites de toutes ses humeurs', () => update(entity.id, item => withLimits(item, {})));
      reset.dataset.characterLimitReset = '';
      section.append(reset);
    }
    return section;
  }

  const figure = (label: string, key: string, [min, max, step]: readonly [number, number, number], value: number, show: (value: number) => string, change: (value: number) => void) => {
    const slider = el('input', { type: 'range', min: String(min), max: String(max), step: String(step), value: String(Math.min(max, Math.max(min, value))) }), reading = el('output', {}, show(value));
    slider.dataset.characterFigure = key;
    slider.setAttribute('aria-label', label);
    slider.oninput = () => { reading.textContent = show(Number(slider.value)); };
    slider.onchange = () => change(Number(slider.value));
    return el('label', { className: 'char-figure' }, el('span', {}, label), slider, reading);
  };
  const restsOf = (entity: Entity) => new Map((jointsOf(entity) ?? []).map(({ id, rest = 0 }) => [id, rest]));
  /** The movement chosen: when it is played, its pace, its width; its pose follows, by part of its body. */
  function moveSection(entity: Entity, room: Room): Node[] {
    const built = builtMoves(entity).find(item => item.id === move), first = built && ownOf(entity, built.id), others = built ? entity.variants?.[built.id] ?? [] : [];
    if (variant !== undefined && !others.includes(variant)) variant = undefined;
    const own = variant ?? first;
    const open = built ? room.animations?.clips.find(item => item.id === own) : room.animations?.clips.find(item => item.id === animation?.clip && movesCharacter(item, entity.id));
    if (!built && !open) return [hint('Choisissez un mouvement à gauche : ▶ le montre, son nom l’ouvre.')];
    const box = el('section', { className: 'char-move' });
    box.dataset.characterMoveSheet = built?.id ?? open!.id;
    const change = (next: (clip: AnimationClip) => AnimationClip) => { const now = editor.document; if (now?.animations && open) editor.commit({ ...now, animations: updateClip(now.animations, open.id, next) }, entity.id); };
    const starters = clipStarters(room).get(open?.id ?? '') ?? [], names = modeNames(room);
    if (built) {
      const elsewhere = variant === undefined && own !== undefined && mode !== undefined && traitsOf(entity)?.moves?.[built.id] === undefined;
      box.append(el('h2', {}, `${built.label}${mode === undefined ? '' : `, « ${mode} »`}`), hint(`${built.when}. ${variant !== undefined ? 'Une de ses variantes.' : !open ? 'Mouvement d’origine.' : elsewhere ? 'Votre version, la même dans toutes ses humeurs.' : 'Votre version.'}`));
      const make = !open ? ['Modifier ce mouvement', built.keys ? 'Ouvre ses étapes dans la timeline : vous partez du mouvement d’origine' : 'Son corps ne bouge pas à ce moment-là : vous partez d’une timeline vide'] as const
        : elsewhere ? [`Une version pour « ${mode} »`, 'Elle ne change que dans cette humeur, à partir de celle de toutes ses humeurs'] as const : undefined;
      if (make) {
        const modifyIt = button(make[0], () => void modify(entity, built.id), make[1]);
        modifyIt.className = 'primary';
        modifyIt.dataset.characterModify = '';
        box.append(modifyIt);
      }
      box.append(variantsLine(entity, built.id, first, others));
    } else {
      const label = el('input', { type: 'text', value: open!.label, maxLength: 60 });
      label.dataset.characterMoveName = '';
      label.setAttribute('aria-label', 'Nom du mouvement');
      label.onchange = () => { const typed = label.value.trim(); if (typed) change(clip => ({ ...clip, label: typed })); else label.value = open!.label; };
      const role = el('select', {}, ...Object.entries(moveRoles).map(([id, [text]]) => new Option(text, id)));
      role.value = moveRole(open!, starters);
      role.dataset.characterMoveRole = '';
      role.setAttribute('aria-label', 'Type du mouvement');
      role.onchange = () => change(clip => ({ ...clip, role: role.value as MoveRole }));
      box.append(label, role);
      if (names.length) {
        const of = el('select', {}, new Option('Dans toutes ses humeurs', ''), ...names.map(([id, text]) => new Option(`En « ${text} »`, id)));
        of.value = names.some(([id]) => id === open!.mode) ? open!.mode! : '';
        of.dataset.characterMoveMode = '';
        of.setAttribute('aria-label', 'Humeur du mouvement');
        of.onchange = () => change(({ mode: _mode, ...clip }) => { void _mode; return of.value ? { ...clip, mode: of.value } : clip; });
        box.append(of);
      }
      box.append(usesSection(entity, room, open!.id)!);
      const when = button('Choisir quand il le joue ›', () => build(entity.id, 'plays'), 'Ce qui le déclenche, dans l’inspecteur de Construire');
      when.className = 'link-button';
      when.dataset.characterMoveWhen = '';
      box.append(when);
    }
    // Its pace and its width: on an original, the first change makes the author's version.
    if (open || built?.keys) {
      const pace = open?.speed ?? 1;
      box.append(figure('Rythme', 'pace', [0.25, 3, 0.05], pace, value => `× ${String(Math.round(value * 100) / 100).replace('.', ',')}`, value => (open ? change(clip => ({ ...clip, speed: value })) : void modify(entity, built!.id, clip => ({ ...clip, speed: value })))));
      const rests = restsOf(entity), wide = open ? amplitude(open, entity.id, rests) : undefined;
      if (open && wide && !widths.has(open.id)) {
        widths.set(open.id, wide);
        // Against the original, when it has one.
        if (built?.keys) void moveKeys(entity, built.id).then(keys => {
          const made = moveClip(room, entity, built, keys), first = made && amplitude(made, entity.id, rests);
          const ratio = first ? wide / first : 0;
          // Of another nature than the original (a boss that trembles where it breathed): compared with itself.
          if (first && ratio >= 0.2 && ratio <= 2 && Math.abs(ratio - 1) > 1e-3) { widths.set(open.id, first); if (on) renderSheet(); }
        });
      }
      if (!open || wide) box.append(figure('Ampleur', 'width', [20, 200, 5], open ? Math.round(wide! / widths.get(open.id)! * 100) : 100, value => `${value} %`, value => (open
        ? change(clip => amplify(clip, entity.id, rests, value / 100 * widths.get(open.id)! / wide!)) : void modify(entity, built!.id, clip => amplify(clip, entity.id, rests, value / 100)))));
    }
    if (open) {
      const loop = el('input', { type: 'checkbox', checked: open.loop !== 'none' });
      loop.dataset.characterMoveLoop = '';
      loop.onchange = () => change(clip => ({ ...clip, loop: loop.checked ? 'loop' : 'none' }));
      box.append(el('label', { className: 'char-check' }, loop, 'En boucle'), blendFold(open, change));
      const elsewhere = built && usesSection(entity, room, open.id, built.id);
      if (elsewhere) box.append(elsewhere);
      const actions = el('div', { className: 'char-open-actions' });
      const copy = button('Dupliquer', () => {
        const now = editor.document, copied = now?.animations && duplicateClip(now.animations, open.id);
        if (copied && editor.commit({ ...now, animations: updateClip(copied.animations, copied.id, clip => ({ ...clip, role: clip.role ?? 'action' })) }, entity.id)) animate(copied.id);
      }, 'Un mouvement de plus à partir de celui-ci, que rien ne joue encore');
      copy.dataset.characterMoveCopy = '';
      const remove = button(variant !== undefined ? 'Retirer cette variante' : built ? 'Revenir à l’original' : 'Supprimer', () => {
        const now = editor.document, one = now?.entities.find(item => item.id === entity.id);
        if (!now || !one) return;
        const back = variant !== undefined ? now : built ? setOwnMove(now, entity.id, built.id, undefined, elsewhereMode(one, built.id)) : now;
        const done = removeMove(back, back.entities.find(item => item.id === entity.id)!, open.id);
        if ('uses' in done && (!built || variant !== undefined)) { refusal = `Encore utilisé : ${done.uses.slice(0, 3).map(use => `« ${use} »`).join(', ')}.`; return render(); }
        // Used elsewhere too: it stays among the animations, out of this movement.
        if (editor.commit('uses' in done ? back : done.room, entity.id)) {
          refusal = undefined;
          const left_ = editor.document!.entities.find(item => item.id === entity.id)!, now_ = move === undefined ? undefined : ownOf(left_, move);
          if (now_) animation?.open(now_); else animation?.close();
          render();
        }
      }, variant !== undefined ? 'Il ne la tire plus au hasard' : built ? 'Le personnage refait ce mouvement comme avant' : 'Avec ce que Construire et ses humeurs ont réglé pour le jouer');
      remove.dataset.characterMoveRemove = '';
      actions.append(copy, remove);
      box.append(actions);
      const give = copyTo(entity, room, 'Copier ce mouvement', 'move', (now, to) => copyMove(now, entity.id, to.id, open.id, variant === undefined ? built?.id : undefined, mode)?.room);
      if (give) box.append(give);
    }
    if (refusal) box.append(hint(refusal));
    return [box];
  }
  /** « Enchaînement »: how it comes from the movement before, and which one wins when two want the same part. */
  function blendFold(open: AnimationClip, change: (next: (clip: AnimationClip) => AnimationClip) => void) {
    const first = el('select', {}, new Option('Après les autres', '-1'), new Option('Comme les autres', '0'), new Option('Avant les autres', '1'));
    const rank = Math.sign(open.priority);
    first.value = String(rank);
    first.dataset.characterMovePriority = '';
    first.title = 'Quand deux mouvements veulent bouger la même pièce au même moment ; à égalité, le dernier lancé l’emporte';
    first.onchange = () => change(clip => ({ ...clip, priority: Number(first.value) }));
    return fold('blend', 'Enchaînement', figure('Fondu', 'fade', [0, 1, 0.05], open.fade ?? 0, value => (value ? `${String(Math.round(value * 100) / 100).replace('.', ',')} s` : 'net'), value => change(({ fade: _fade, ...clip }) => { void _fade; return value ? { ...clip, fade: Math.round(value * 100) / 100 } : clip; })),
      el('label', { className: 'char-field' }, 'Il passe', first), hint('Le fondu l’amène en douceur depuis la pose d’avant. Il se voit avec « Essayer ici » et en jeu.'));
  }
  /** « Variantes »: its versions, numbered, the one shown pressed; one of them is drawn each time it does it. */
  function variantsLine(entity: Entity, id: string, first: string | undefined, others: readonly string[]) {
    const line = el('div', { className: 'char-variants' }, el('span', { title: 'Chaque fois qu’il fait ce mouvement, une de ses versions est tirée au hasard' }, others.length ? 'Au hasard' : 'Variantes'));
    line.dataset.characterVariants = String(others.length);
    if (others.length) [undefined, ...others].forEach((clip, index) => {
      const item = button(String(index + 1), () => {
        variant = clip;
        const shown = clip ?? first;
        if (shown) animation?.open(shown); else animation?.close();
        render();
        const one = editor.document?.animations?.clips.find(other => other.id === shown);
        if (one) tryClip(one); else void tryMove(entity, id);
      }, index ? `Variante ${index + 1}` : first ? 'Votre première version' : 'Le mouvement d’origine');
      item.dataset.characterVariant = String(index);
      item.setAttribute('aria-pressed', String(variant === clip));
      line.append(item);
    });
    const plus = button('+ Variante', () => void more_(), 'Une autre façon de le faire, à partir de celle-ci : le personnage tire au hasard entre elles');
    plus.dataset.characterVariantAdd = '';
    plus.disabled = others.length >= 4;
    const more_ = async () => {
      const built = builtMoves(entity).find(item => item.id === id)!, keys = await moveKeys(entity, id), now = editor.document;
      if (!now) return;
      const from = variant ?? first, copied = from !== undefined && now.animations ? duplicateClip(now.animations, from) : undefined;
      const made = copied ? undefined : moveClip(now, entity, { ...built, label: `${built.label}, variante` }, keys);
      if (!copied && !made) return;
      const clip = copied?.id ?? made!.id, animations = copied ? updateClip(copied.animations, clip, ({ mode: _mode, ...rest }) => { void _mode; return rest; }) : addClip(now.animations, made!);
      const next = addVariant({ ...now, animations }, entity.id, id, clip);
      if (next && editor.commit(next, entity.id)) { variant = clip; animation?.open(clip); render(); }
    };
    line.append(plus);
    return line;
  }
  /** Where the version shown is written: in the mode, when it has its own there. */
  const elsewhereMode = (entity: Entity, id: string) => (mode !== undefined && entity.modeTraits?.[mode]?.moves?.[id] !== undefined ? mode : undefined);
  function fold(key: string, title: string, ...content: Node[]) {
    const box = el('details', { className: 'char-fold', open: folds.has(key) }, el('summary', {}, title), ...content);
    box.dataset.characterFold = key;
    box.ontoggle = () => { if (box.open) folds.add(key); else folds.delete(key); };
    return box;
  }

  const behaviours = (entity: Entity): BehaviourHost => ({
    update,
    edit: change => { const now = editor.document; if (now) editor.commit(change(now), entity.id); },
    open: clip => animate(clip),
  });
  /** The mode its reactions are chosen for. */
  const momentMode = (room: Room, entity: Entity) => { const modes = mode === undefined ? undefined : modesOf(room, entity); return modes && { memory: modes.memory, name: mode! }; };
  /** « Comportement »: the settings of « Construire » that place nothing in the level. */
  function behaviourSheet(entity: Entity, room: Room): Node[] {
    const host = behaviours(entity), nature = move === NATURE;
    const box = el('div', { className: 'char-behaviour' });
    box.dataset.characterBehaviourSheet = move!;
    const sections = nature ? natureSections(entity, room, host) : momentSections(entity, room, host, momentMode(room, entity));
    const own = nature && mode !== undefined && modesOf(room, entity) ? [modeSection(entity, room, mode)] : [];
    const life = nature && lives(entity) ? [fold('life', `Regard et repos : ${lifeWord(entity, mode)}`, lifeSheet(entity, room, mode, { update, figure, watch: () => trial.start(entity, room, mode, 'calm') }))] : [];
    if (!nature) return [momentsSheet(box, sections, entity)];
    const senses = nature ? sensesSection(entity, room, { update, figure }) : undefined;
    if (senses) sections.unshift(senses);
    const tempers = nature ? tempersOf(entity) : [];
    if (tempers.length) {
      const now = temperOf(room, entity.id), pick = el('select', {}, new Option(now ? 'À votre façon' : 'Choisir un modèle…', ''), ...tempers.map(([id, { label, title }]) => { const option = new Option(label, id); option.title = title; return option; }));
      pick.value = now ?? '';
      pick.dataset.characterTemper = '';
      pick.setAttribute('aria-label', 'Modèle de caractère');
      pick.onchange = () => { if (pick.value) host.edit(room => layTemper(room, entity.id, pick.value as TemperId)); };
      sections.unshift(el('section', { className: 'form-settings' }, el('label', { className: 'char-field' }, 'Modèle', pick), hint(now ? `${tempers.find(([id]) => id === now)![1].title}. Tout se change ensuite.` : 'Un modèle règle d’un coup sa vue, son allure et ses réactions ; tout se change ensuite.')));
    }
    // A mood is shown: what holds in every one of them waits under it, never mixed with its own.
    box.append(title('Son caractère'), ...own, ...(own.length ? [...life, ...(sections.length ? [fold('shared', 'Dans toutes ses humeurs', ...sections)] : [])] : [...sections, ...life]), ...(sections.length || own.length ? [] : [hint('Il ne fait rien de lui-même : ajoutez-lui un mouvement, puis choisissez dans Construire ce qui le déclenche.')]));
    return [box];
  }

  const title = (words: string) => el('h2', {}, `${words}${mode === undefined ? '' : `, « ${mode} »`}`);
  /** « Ses réactions »: the moments that play something, one more asked for by « + Ajouter ». */
  const wanted = new Set<string>();
  function momentsSheet(box: HTMLElement, sections: readonly HTMLElement[], entity: Entity) {
    const of = (moment: string) => `${entity.id}|${mode ?? ''}|${moment}`;
    const { left: others, shown } = onlySet(sections, moment => wanted.has(of(moment)));
    box.append(title('Ses réactions'), ...(shown.length ? [] : [hint('Aucun moment réglé : il fait tout à sa façon.')]), ...shown);
    if (others.length) {
      const add = el('select', {}, new Option('+ Ajouter un moment…', ''), ...others.map(({ moment, words }) => new Option(words, moment)));
      add.dataset.characterMomentAdd = '';
      add.setAttribute('aria-label', 'Ajouter un moment');
      add.onchange = () => {
        const moment = add.value;
        wanted.add(of(moment));
        renderSheet();
        right.querySelector<HTMLElement>(`[data-character-moment="${CSS.escape(moment)}"], [data-puppet-moment="${CSS.escape(moment)}"]`)?.focus();
      };
      box.append(add);
    }
    return box;
  }

  function sheetOf(entity: Entity): Node[] {
    const character = characterOf(entity), room = editor.document!;
    if (!character) return [el('h2', {}, entity.label), hint('Cet objet n’est pas un personnage : il se règle dans Construire.')];
    if (move === FIGHT) return [title('Combat'), fightSheet(entity, room, mode, { update, figure, everywhere: () => { mode = undefined; render(); }, laser: () => { const now = editor.document; if (now) editor.commit(withLaser(now), entity.id); }, beaten: () => { const now = editor.document; if (now) editor.commit(layMoods(withLaser(now), entity.id, 'beaten'), entity.id); }, move: id => chooseMove(entity, id), reactions: () => openSheet(MOMENTS) })];
    if (move === MAP && modesOf(room, entity)) return [moodMap(entity, room, mode, { mood: name => { mode = name; openSheet(NATURE); }, passages: () => build(entity.id, 'modes'), reaction: id => openLogic({ at: 'reaction', id }) })];
    return SHEETS.has(move) ? behaviourSheet(entity, room) : moveSection(entity, room);
  }
  /** Under its pose: what is set once for the character. */
  function moreOf(entity: Entity): Node[] {
    const room = editor.document!, mesh = host.querySelector<HTMLButtonElement>('[data-open-meshes]');
    const ways = button('Ses trajets et ce qui le déclenche : Construire ›', () => build(entity.id, 'plays'), 'Ses points de déplacement et ce qui joue chaque mouvement, dans l’inspecteur de Construire');
    ways.className = 'link-button';
    ways.dataset.characterBuild = '';
    const form = button('Son mesh ›', () => mesh?.click(), 'Changer sa forme et ses pièces dans Meshs');
    form.className = 'link-button';
    form.dataset.characterMesh = '';
    if (move === FIGHT) return [];
    if (move === MOMENTS) return [ways];
    return [
      ...(mode !== undefined && !SHEETS.has(move) && modesOf(room, entity) ? [fold('mode', `Humeur « ${mode} »`, modeSection(entity, room, mode))] : []),
      fold('freedom', 'Jusqu’où vont ses pièces', freedomSection(entity)),
      fold('cost', `Son coût : ${costWord(costOf(entity, room))}`, costSection(entity, room)),
      ways, ...(mesh && !mesh.hidden ? [form] : []),
    ];
  }

  let shown: string | undefined;
  const signature = (node: Element) => `${node.tagName}|${node.getAttribute('aria-label') ?? node.textContent}|${JSON.stringify((node as HTMLElement).dataset)}`;
  function renderSheet() {
    const room = editor.document;
    if (!room) return;
    const entity = editor.robotSelected ? undefined : editor.selection;
    const key = editor.robotSelected ? '@robot' : entity?.id ?? '';
    const same = key === shown;
    const active = right.contains(document.activeElement) || more.contains(document.activeElement) ? document.activeElement : null;
    // A figure being typed keeps its field: its own section already follows the change.
    if (same && editor.robotSelected && robot.open === undefined && active instanceof HTMLInputElement && (active.type === 'number' || active.type === 'text')) return;
    const focus = same && active ? signature(active) : undefined;
    const kept = new Map(same ? [...(editor.robotSelected ? right.querySelectorAll('details') : [])].map(fold => [fold.querySelector('summary')?.textContent ?? '', fold.open] as const) : []);
    const scroll = same ? right.scrollTop : 0;
    shown = key;
    const body = editor.robotSelected ? robot.sheet(room) : undefined;
    more.hidden = !on || (editor.robotSelected && !body);
    if (on) shell.dataset.characters = body || trial.on || (editor.robotSelected && !animation?.clip) ? 'body' : 'sheet';
    shell.toggleAttribute('data-characters-tab', on && !trial.on && SHEETS.has(move));
    if (body) { right.replaceChildren(...body); more.replaceChildren(...robot.pose(room)); }
    else if (editor.robotSelected) right.replaceChildren(robotSettings(room, {
      document: () => editor.document,
      commit: next => {
        const done = editor.commit(next);
        if (done && !editor.robotSelected) editor.selectRobot();
        return done;
      },
      select: id => editor.select(id),
      refresh: () => renderSheet(),
      animate,
      build: buildRobot,
      addGesture: () => robot.add(),
    }));
    else if (entity && trial.on) { right.replaceChildren(...trial.sheet()); more.hidden = true; }
    else if (entity) { right.replaceChildren(...sheetOf(entity)); more.replaceChildren(...(characterOf(entity) ? moreOf(entity) : [])); }
    else {
      const count = room.entities.filter(item => characterOf(item)).length;
      right.replaceChildren(el('h2', {}, 'Personnages'), hint(count ? 'Choisissez un personnage dans la liste ou dans la vue pour régler ses gestes et ses réactions.' : 'Ce niveau n’a pas encore d’autre personnage que R-01. « + Personnage… » en pose un.'));
    }
    for (const fold of right.querySelectorAll('details')) {
      const open = kept.get(fold.querySelector('summary')?.textContent ?? '');
      if (open !== undefined) fold.open = open;
    }
    right.scrollTop = scroll;
    if (focus) [right, more].flatMap(box => [...box.querySelectorAll<HTMLElement>('button, input, select, summary')]).find(node => signature(node) === focus)?.focus({ preventScroll: true });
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
    if (subject !== undefined && animation) seen.set(subject, move === undefined ? { clip: animation.clip } : { move });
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
      trial.stop();
      animation?.under(undefined);
      if (animation?.visiting) await animation.setOn(false);
      animation = undefined;
      editor.previewOnly(false);
      editor.previewMask(undefined);
    }
    toggle.setAttribute('aria-pressed', String(on));
    left.hidden = right.hidden = tabs.hidden = !on;
    more.hidden = !on || (editor.robotSelected && robot.open === undefined);
    if (on) shell.dataset.characters = 'sheet'; else { delete shell.dataset.characters; shell.removeAttribute('data-characters-tab'); }
    if (on) await show(clip);
    // « Construire » is back: so are the ways in its view.
    else editor.refreshAids();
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
      if (clip) animate(clip);
    },
    dispose() {
      lifetime.abort();
      modeWatch.disconnect();
      void setOn(false);
      stop();
      left.remove();
      right.remove();
      tabs.remove();
      more.remove();
    },
  };
}
