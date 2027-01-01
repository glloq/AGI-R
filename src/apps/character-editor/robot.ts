import { gestureChannels, type RobotGesture } from '../../content/animation/gesture';
import { copyArm, duplicateGesture, gestureTemplates, gestureUses, retimeGesture, setKeyChannel, updateGesture } from '../../content/animation/gesture-edit';
import type { MoveGroup } from '../../content/built-moves';
import type { LogicOpen } from '../../content/level-logic';
import { gestureDuration, gestureWidth, moodKeys, moodsOf, newGesture, ownMood, playGesture, removeGesture, robotMoves, setMood, setSide, sided, widenGesture, type RobotMove } from './robot-moves';
import { moodGesture, moodSide, type MoodSide, type StandingMoodId } from '../../content/robot-moods';
import type { RobotModeId } from '../../content/robot-modes';
import type { Room } from '../../content/room';
import type { AnimationEditor } from '../animation-editor';
import { button, el, hint } from '../dom';

/*
 * R-01 in « Personnages » (docs/238 § 4): its reactions, its fidgets and its gestures, listed and set like the
 * movements of every other character. A gesture of the level is its version of a movement: name, length, width,
 * steps and pose; the pane « Gestes » of « Animer » keeps what is finer.
 */
type Open = { readonly mood?: RobotMove; readonly template?: string; readonly gesture?: string | undefined; readonly shared?: RobotGesture | undefined };
export interface RobotHost {
  room(): Room | undefined;
  /** The one of « Ses formes » chosen; none: all of them. */
  shape(): RobotModeId | undefined;
  commit(room: Room): boolean;
  animation(): AnimationEditor | undefined;
  openLogic(target: LogicOpen): void;
  render(): void;
  row(label: string, tag: string, chosen: boolean, open: () => void, tryIt: () => void, title: string): { readonly line: HTMLElement; readonly name: HTMLElement };
  figure(label: string, key: string, bounds: readonly [number, number, number], value: number, show: (value: number) => string, change: (value: number) => void): HTMLElement;
}
const PARTS = [['head', 'Tête et cou'], ['hull', 'Coque'], ['tracks', 'Chenilles'], ['leftArm', 'Bras et main gauches'], ['rightArm', 'Bras et main droits'], ['legs', 'Jambes']] as const;
const WHERE: Partial<Record<typeof PARTS[number][0], string>> = {
  legs: 'Les genoux debout et en humanoïde, les pieds en humanoïde seulement.',
};
const SIDES: readonly (readonly [MoodSide, string])[] = [['random', 'Au hasard, l’un ou l’autre'], ['same', 'Toujours à l’endroit'], ['mirror', 'Toujours en miroir']];
const tidy = (value: number) => String(Math.round(value * 100) / 100).replace('.', ',');

export function robotBody(host: RobotHost) {
  /** What is open: « mood:yes », « template:salut », « gesture:mon-geste »; nothing: its settings. */
  let open: string | undefined;
  let refusal: string | undefined;
  /** How wide each gesture was when first seen: what « Ampleur » compares to. */
  const widths = new Map<string, number>();
  const folds = new Map<string, boolean>();

  function read(room: Room): Open | undefined {
    const [kind, id] = open === undefined ? [] : [open.slice(0, open.indexOf(':')), open.slice(open.indexOf(':') + 1)];
    if (kind === 'mood') { const mood = robotMoves.find(item => item.id === id); const version = mood && versionOf(room, mood); return mood && { mood, gesture: version && !version.shared ? version.gesture.id : undefined, shared: version?.shared ? version.gesture : undefined }; }
    if (kind === 'template') return { template: id! };
    if (kind === 'gesture' && gesturesOf(room).some(item => item.id === id)) return { gesture: id };
    return undefined;
  }
  const gesturesOf = (room: Room) => room.animations?.gestures ?? [];
  /** docs/245: the humanoid has its own movements, read and written apart when it is the shape chosen. */
  const stands = (mood: RobotMove) => mood.standing === true || host.shape() === 'humanoid';
  /** What the level plays in place of a movement, in the shape chosen; `shared`: that of all its shapes, seen from the humanoid. */
  function versionOf(room: Room, mood: RobotMove) {
    const id = moodGesture(room.settings, mood.id, stands(mood)), gesture = id === undefined ? undefined : gesturesOf(room).find(item => item.id === id);
    return gesture && { gesture, shared: stands(mood) && room.settings?.robotMoodsStanding?.[mood.id] === undefined };
  }
  const gestures = () => host.animation()?.gestures;
  const say = (made: { readonly room: Room } | string): made is { readonly room: Room } => {
    refusal = typeof made === 'string' ? made : undefined;
    if (typeof made !== 'string') return true;
    host.render();
    return false;
  };
  function choose(next: string | undefined, key = 0) {
    open = next;
    refusal = undefined;
    const room = host.room();
    gestures()?.open(room && read(room)?.gesture, key);
    host.render();
  }
  function change(id: string, next: (gesture: RobotGesture) => RobotGesture | string) {
    const room = host.room(), now = room && gesturesOf(room).find(item => item.id === id), made = now && next(now);
    if (!room || !made) return;
    const list = typeof made === 'string' ? made : updateGesture(gesturesOf(room), id, () => made);
    if (typeof list === 'string') { refusal = list; return host.render(); }
    refusal = undefined;
    host.commit({ ...room, animations: { clips: [], cameras: [], ...room.animations, gestures: list } });
  }
  /** Its author's version of one of its reactions, with a first change made at once. */
  function own(mood: RobotMove, first?: (gesture: RobotGesture) => RobotGesture | string) {
    const room = host.room(), made = room && ownMood(room, mood.id, stands(mood));
    if (!made || !say(made) || typeof made === 'string') return;
    const changed = first ? updateGesture(gesturesOf(made.room), made.id, gesture => { const next = first(gesture); return typeof next === 'string' ? gesture : next; }) : undefined;
    widths.set(made.id, gestureWidth(gesturesOf(made.room).find(({ id }) => id === made.id)!));
    if (host.commit(typeof changed === 'object' ? { ...made.room, animations: { ...made.room.animations!, gestures: changed } } : made.room)) choose(`mood:${mood.id}`);
  }
  function add(template?: string) {
    const room = host.room(), made = room && newGesture(room, template);
    if (made && say(made) && typeof made !== 'string' && host.commit(made.room)) choose(`gesture:${made.id}`, 1);
  }
  const demo = (template: string) => { const model = gestureTemplates.find(({ id }) => id === template); if (model) gestures()?.demo({ id: model.id, label: model.label, keys: model.keys.map(key => ({ ...key })) }); };

  /** Its lines in one group of the list. */
  function lines(room: Room, group: MoveGroup): HTMLElement[] {
    const found: HTMLElement[] = [];
    for (const mood of robotMoves.filter(item => item.group === group && (!item.standing || (host.shape() ?? 'humanoid') === 'humanoid'))) {
      const version = versionOf(room, mood), mine = version?.gesture;
      const { line, name } = host.row(mood.label, mine ? (version!.shared ? 'modifié, toutes formes' : 'modifié') : mood.standing && !host.shape() ? 'humanoïde' : '', open === `mood:${mood.id}`, () => { choose(`mood:${mood.id}`); gestures()?.react(mood.id); }, () => gestures()?.react(mood.id), `${mood.label}\n${mood.when}`);
      name.dataset.characterBuilt = mood.id;
      if (mine) name.dataset.own = mine.id;
      found.push(line);
    }
    if (group !== 'gesture') return found;
    for (const gesture of gesturesOf(room)) {
      if (moodsOf(room, gesture.id).length) continue;
      const { line, name } = host.row(gesture.label, 'ajouté', open === `gesture:${gesture.id}`, () => choose(`gesture:${gesture.id}`), () => gestures()?.demo(gesture), gesture.label);
      name.dataset.characterGesture = gesture.id;
      found.push(line);
    }
    const taken = new Set(gesturesOf(room).map(({ label }) => label));
    for (const { id, label } of gestureTemplates) {
      if (taken.has(label)) continue;
      const { line, name } = host.row(label, 'tout fait', open === `template:${id}`, () => { choose(`template:${id}`); demo(id); }, () => demo(id), `${label}\nUn geste tout fait, à ajouter au niveau`);
      name.dataset.characterTemplate = id;
      found.push(line);
    }
    return found;
  }

  /** docs/245: the side it is played on, where the other one shows; ▶ and the game follow it. */
  function side(room: Room, mood: RobotMove, modified: boolean): HTMLElement[] {
    const standing = stands(mood), shape = host.shape();
    // For all its shapes at once, the humanoid counts when the level has it and it has no version of its own.
    const also = !standing && !shape && room.settings?.robotModes?.allowed.includes('humanoid') && !room.settings.robotMoodsStanding?.[mood.id];
    if (!sided(room, mood.id, standing) && !(also && sided(room, mood.id, true))) return [];
    const pick = el('select', {}, ...SIDES.map(([id, label]) => new Option(id === 'same' && modified ? 'Comme vos étapes' : label, id)));
    pick.value = moodSide(room.settings, mood.id, standing);
    pick.dataset.characterMoveSide = '';
    pick.title = 'En miroir, ce qu’il fait à gauche se fait à droite. ▶ et le jeu suivent ce choix ; les étapes se montrent toujours telles qu’elles sont écrites.';
    pick.onchange = () => { const latest = host.room(); if (latest && host.commit(setSide(latest, mood.id, pick.value as MoodSide, standing))) gestures()?.react(mood.id); };
    return [el('label', { className: 'char-field' }, 'Côté', pick)];
  }

  /** The movement open: what it is, when it is played, its length and its width. */
  function sheet(room: Room): HTMLElement[] | undefined {
    gestures()?.stand(host.shape());
    const now = read(room);
    if (!now) return undefined;
    const { mood, template, shared, gesture: id } = now, gesture = gesturesOf(room).find(item => item.id === id);
    const box = el('section', { className: 'char-move' });
    box.dataset.characterMoveSheet = open!;
    const primary = (label: string, title: string, act: () => void) => { const node = button(label, act, title); node.className = 'primary'; node.dataset.characterModify = ''; box.append(node); };
    if (mood) {
      box.append(el('h2', {}, mood.label), hint(`${mood.when}. ${gesture ? 'Votre version.' : shared ? 'Votre version de toutes ses formes.' : 'Mouvement d’origine.'}`),
        hint(stands(mood) ? 'Vaut pour l’humanoïde seul.' : 'Vaut pour toutes ses formes, sauf si l’humanoïde a sa version : choisissez « Humanoïde » dans « Ses formes ».'));
      if (!gesture) primary('Modifier ce mouvement', 'Ouvre ses étapes : vous partez du mouvement d’origine', () => own(mood));
    } else if (template) {
      box.append(el('h2', {}, gestureTemplates.find(item => item.id === template)?.label ?? ''), hint('Un geste tout fait : ajoutez-le au niveau pour le régler et choisir quand R-01 le joue.'));
      primary('Ajouter ce geste', 'Il rejoint les gestes de R-01 dans ce niveau', () => add(template));
    } else if (gesture) {
      const label = el('input', { type: 'text', value: gesture.label, maxLength: 40 });
      label.dataset.characterMoveName = '';
      label.setAttribute('aria-label', 'Nom du geste');
      label.onchange = () => { const typed = label.value.trim(); if (typed) change(gesture.id, item => ({ ...item, label: typed })); else label.value = gesture.label; };
      box.append(label, ...when(room, gesture));
    }
    const shown = gesture ?? (mood && { id: '', label: mood.label, keys: shared?.keys ?? moodKeys(mood.id, stands(mood)) });
    if (shown) {
      const length = gestureDuration(shown), wide = gestureWidth(shown);
      if (gesture && wide && !widths.has(gesture.id)) widths.set(gesture.id, mood ? gestureWidth({ keys: moodKeys(mood.id, stands(mood)) }) || wide : wide);
      const base = gesture ? widths.get(gesture.id) ?? wide : wide;
      const write = (next: (item: RobotGesture) => RobotGesture | string) => (gesture ? change(gesture.id, next) : own(mood!, next));
      if (length) box.append(host.figure('Durée', 'length', [0.2, Math.max(4, length), 0.1], length, value => `${tidy(value)} s`, value => write(item => retimeGesture(item, value))));
      if (wide) box.append(host.figure('Ampleur', 'width', [20, 200, 5], Math.round(wide / base * 100), value => `${value} %`, value => write(item => widenGesture(item, value / 100 * base / (gestureWidth(item) || 1)))));
    }
    if (mood) box.append(...side(room, mood, Boolean(gesture ?? shared)));
    if (gesture) {
      const copy = button('Dupliquer', () => {
        const latest = host.room(), made = latest && duplicateGesture(gesturesOf(latest), gesture.id);
        if (typeof made === 'string') { refusal = made; return host.render(); }
        if (made && host.commit({ ...latest!, animations: { ...latest!.animations!, gestures: made.gestures } })) choose(`gesture:${made.id}`);
      }, 'Un geste de plus à partir de celui-ci');
      copy.dataset.characterMoveCopy = '';
      const remove = button(mood ? 'Revenir à l’original' : 'Supprimer', () => {
        const latest = host.room();
        if (!latest) return;
        const freed = mood ? setMood(latest, mood.id, undefined, stands(mood)) : latest, done = moodsOf(freed, gesture.id).length && mood ? { uses: [] } : removeGesture(freed, gesture.id);
        if ('uses' in done && !mood) { refusal = `Encore joué par : ${done.uses.slice(0, 3).join(', ')}.`; return host.render(); }
        // Played elsewhere too: it stays among his gestures.
        if (host.commit('uses' in done ? freed : done.room)) choose(mood ? open : undefined);
      }, mood ? 'R-01 refait ce mouvement comme avant' : 'Le retire du niveau');
      remove.dataset.characterMoveRemove = '';
      box.append(el('div', { className: 'char-open-actions' }, copy, remove));
    }
    if (refusal) box.append(hint(refusal));
    return [box];
  }
  /** When a gesture is played: in place of a reaction, or in a reaction of « Orchestrer ». */
  function when(room: Room, gesture: RobotGesture): HTMLElement[] {
    const uses = gestureUses(room, gesture.id), says = hint(uses.length ? `Joué par : ${uses.join(', ')}.` : 'Rien ne le joue encore.');
    says.dataset.characterMoveStarts = String(uses.length);
    const free = robotMoves.filter(item => (!item.standing || (host.shape() ?? 'humanoid') === 'humanoid') && !(stands(item) ? room.settings?.robotMoodsStanding : room.settings?.robotMoods as Partial<Record<StandingMoodId, string>> | undefined)?.[item.id]);
    const instead = el('select', {}, new Option('Le jouer à la place de…', ''), ...free.map(({ id, label }) => new Option(label, id)));
    instead.setAttribute('aria-label', 'Le jouer à la place d’une réaction');
    instead.dataset.characterInstead = '';
    instead.onchange = () => { const latest = host.room(), mood = robotMoves.find(({ id }) => id === instead.value); if (latest && mood && host.commit(setMood(latest, mood.id, gesture.id, stands(mood)))) choose(`mood:${instead.value}`); };
    const by = room.reactions?.find(reaction => JSON.stringify(reaction.do).includes(`"gesture":"${gesture.id}"`));
    const link = button(by ? `Voir « ${by.label} » ›` : 'À un autre moment ›', () => {
      if (by) return host.openLogic({ at: 'reaction', id: by.id });
      const latest = host.room(), made = latest && playGesture(latest, gesture.id);
      if (!made) { refusal = 'Posez d’abord un objet qui se manipule (bouton, porte, zone) : c’est lui qui le déclenchera.'; return host.render(); }
      if (host.commit(made.room)) host.openLogic({ at: 'reaction', id: made.reaction });
    }, by ? 'Dans Orchestrer' : 'Crée une réaction dans Orchestrer : bouton, porte, zone…');
    link.className = 'link-button';
    link.dataset.characterMoveWhen = '';
    return [says, instead, link];
  }

  /** The pose of the step chosen, by part of its body. */
  function pose(room: Room): HTMLElement[] {
    const gesture = gesturesOf(room).find(item => item.id === read(room)?.gesture), stage = gestures();
    if (!gesture || !stage) return [];
    const index = Math.min(stage.at.key, gesture.keys.length - 1), at = gesture.keys[index]!;
    const box = el('section', { className: 'char-pose' }, el('h3', {}, `Pose de l’étape ${index + 1}, à ${tidy(at.t)} s`));
    box.dataset.characterPose = String(index);
    const withKey = (key: typeof at): RobotGesture => ({ ...gesture, keys: gesture.keys.map((item, k) => (k === index ? key : item)) });
    for (const [part, title] of PARTS) {
      const channels = gestureChannels.filter(({ group }) => group === part);
      const used = gesture.keys.some(key => channels.some(({ id }) => key[id]));
      const fold = el('details', { className: 'char-fold', open: folds.get(part) ?? (used || part === 'head') }, el('summary', {}, title));
      fold.dataset.characterPart = part;
      fold.querySelector('summary')!.onclick = () => { folds.set(part, !fold.open); };
      if (WHERE[part]) fold.append(hint(WHERE[part]));
      for (const { id, label, unit, min, max, step } of channels) {
        const name = label.replace(/^(Tête|Cou|Yeux|Coque|Chenille (gauche|droite)|Bras (gauche|droit)|Genoux) : /, (_, whole: string, side?: string) => (whole === 'Cou' ? 'cou, ' : whole === 'Yeux' ? 'yeux, ' : side ? `${side}, ` : '')).replace(/^Main (gauche|droite) : /, 'main, ');
        const short = name.replace(/ \(.*\)$/, '');
        const value = at[id] ?? 0, reading = el('output', {}, `${tidy(value)} ${unit}`);
        const slider = el('input', { type: 'range', min: String(min), max: String(max), step: String(step), value: String(value) });
        slider.dataset.characterChannel = id;
        slider.setAttribute('aria-label', label);
        slider.title = label;
        slider.oninput = () => { reading.textContent = `${tidy(slider.valueAsNumber)} ${unit}`; stage.pose(withKey(setKeyChannel(at, id, slider.valueAsNumber)), index); };
        slider.onchange = () => change(gesture.id, item => ({ ...item, keys: item.keys.map((key, k) => (k === index ? setKeyChannel(key, id, slider.valueAsNumber) : key)) }));
        fold.append(el('label', { className: 'char-figure' }, el('span', { title: label }, short[0]!.toUpperCase() + short.slice(1)), slider, reading));
      }
      if (part === 'leftArm' || part === 'rightArm') {
        const same = button(part === 'leftArm' ? 'Pareil à droite' : 'Pareil à gauche', () => change(gesture.id, item => ({ ...item, keys: item.keys.map((key, k) => (k === index ? copyArm(key, part === 'leftArm' ? 'left' : 'right') : key)) })), 'Donne à l’autre bras la pose de celui-ci');
        same.dataset.characterSame = part;
        fold.append(same);
      }
      box.append(fold);
    }
    return [box];
  }

  return {
    lines, sheet, pose, add,
    choose,
    get open() { return open; },
    first: `mood:${robotMoves[0]!.id}`,
    /** Another gesture was chosen, or made, in the pane « Gestes ». */
    follow() {
      const room = host.room(), id = gestures()?.at.id, now = room && read(room);
      if (!room || id === undefined || id === now?.gesture || !gesturesOf(room).some(item => item.id === id)) return;
      const mood = moodsOf(room, id).find(item => item.standing === (host.shape() === 'humanoid' || robotMoves.find(({ id: move }) => move === item.mood)?.standing === true));
      open = mood ? `mood:${mood.mood}` : `gesture:${id}`;
      refusal = undefined;
    },
    /** A part of R-01 touched in the view: its sliders alone; false: no step is open to move. */
    touch(x: number, y: number) {
      const part = gestures()?.partAt(x, y), room = host.room(), id = room && read(room)?.gesture;
      if (!part) return undefined;
      const key = part === 'head' || part === 'hull' ? part : part === 'leftHand' ? 'leftArm' : part === 'rightHand' ? 'rightArm' : part.endsWith('Foot') ? 'legs' : 'tracks';
      const words = PARTS.find(([name]) => name === key)![1];
      if (id === undefined) return { words, open: false };
      for (const [name] of PARTS) folds.set(name, name === key);
      host.render();
      return { words, open: true, find: `[data-character-part="${key}"]` };
    },
    /** An animation of the level is opened in its place. */
    forget() { open = undefined; },
    /** The gesture found on the way back to R-01. */
    show() { const room = host.room(); gestures()?.stand(host.shape()); gestures()?.open(room && read(room)?.gesture, gestures()?.at.key ?? 0); },
    /** Another of its shapes is looked at: it takes it in the view, and the same movement shows its version there. */
    reshape() { gestures()?.stand(host.shape()); if (open !== undefined) choose(open); },
  };
}
