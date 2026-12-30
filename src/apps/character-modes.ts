import './character-modes.css';
import { addMode, firstPassage, modePassages, nextPassage, modesOf, setPassage, withTraits, type ModePassage, type Passage } from '../content/character-modes';
import { clipStarters } from '../content/animation/clip-starters';
import { firstPlay, playsOf, playTriggers, setPlay, type Play } from '../content/character-plays';
import { ownClips } from '../content/characters';
import { mobileRobot } from '../content/mobile-robots';
import type { LogicOpen } from '../content/level-logic';
import { firesLaser, objectTriggers, reactionObjects, triggerChoice, triggerText } from '../content/reaction-words';
import type { Trigger } from '../content/reactions';
import type { Entity, Room } from '../content/room';
import { button, el, hint } from './dom';
import { withLaser } from './robot-settings';
import { wayTracing } from './way-tool';

/*
 * « Humeurs » of a character in the inspector of « Construire » (docs/238 § 4): what makes it pass from one to
 * another, and the mode its gestures and animations below are chosen for. The modes themselves (their names, their
 * joints, what they play) are made in « Personnages ».
 */
export interface ModesHost {
  edit(change: (room: Room) => Room): void;
  /** Draws the inspector again: another mode is chosen. */
  redraw(): void;
  openLogic?: ((target: LogicOpen) => void) | undefined;
}
/** The mode the inspector is about, by character; kept as long as the page. */
const picked = new Map<string, string>();
/** Draws the sheet that shows them again: it stays as it was while another atelier is open. */
let redraw: (() => void) | undefined;
/** Told when another mode is picked: the view shows the way of this one. */
export const modePicked = new Set<() => void>();
export function pickedMode(room: Room, entity: Entity) {
  const modes = modesOf(room, entity), name = picked.get(entity.id);
  return modes && name !== undefined && modes.names.includes(name) ? { memory: modes.memory, name } : undefined;
}

/** The inspector opens about this mode (undefined: all of them), as « Personnages » showed it. */
export function pickMode(entity: string, name: string | undefined) {
  if (picked.get(entity) === name) return;
  if (name === undefined) picked.delete(entity); else picked.set(entity, name);
  redraw?.();
  for (const tell of modePicked) tell();
}

/** One chip by mode, « Toutes » first. */
export function modeChips(names: readonly (readonly [id: string, label: string])[], chosen: string | undefined, choose: (id: string | undefined) => void) {
  const bar = el('div', { className: 'char-modes', role: 'group' });
  bar.setAttribute('aria-label', 'Humeur ou forme');
  for (const [id, label] of [['', 'Toutes'] as const, ...names]) {
    const chip = button(label, () => choose(id || undefined), id ? `Ce qui est propre à « ${label} »` : 'Ce qui vaut pour toutes');
    chip.dataset.characterMode = id;
    chip.setAttribute('aria-pressed', String((chosen ?? '') === id));
    bar.append(chip);
  }
  return bar;
}

const TIME = '~time', CLIPS = '~clips';
type When = Passage['when'];
/** A select of a card, named for the tests and the screen readers. */
type Picker = (key: string, label: string, options: readonly (readonly [string, string])[], value: string, set: (value: string) => void) => HTMLSelectElement;
const picker = (card: string, name: string): Picker => (key, label, options, value, set) => {
  const select = el('select', {}, ...options.map(([id, words]) => new Option(words, id)));
  select.value = value;
  select.dataset[card] = key;
  select.setAttribute('aria-label', `${name}, ${label}`);
  select.onchange = () => set(select.value);
  return select;
};
/** What this character tells, and the shot it could take: chosen in a level without a laser, R-01 is given it. */
function passageTriggers(entity: Entity, room: Room): ReturnType<typeof objectTriggers> {
  const own = objectTriggers(entity, room);
  return entity.solid && !own.some(({ value }) => value === 'shot') ? [...own, { value: 'shot', label: 'reçoit un tir laser (donne ce tir à R-01)', make: () => ({ on: 'shot', entity: entity.id }) }] : own;
}
const line = (words: string, ...nodes: Node[]) => el('label', { className: 'char-passage-line' }, el('span', {}, words), ...nodes);

/** « quand… »: who (the character, another object, one of its animations, the time), what, and the figure that goes with it. */
function whenLines(entity: Entity, room: Room, when: When, own: ReturnType<typeof objectTriggers>, time: boolean, card: string, name: string, write: (when: When) => void): Node[] {
  const lines: Node[] = [], pick = picker(card, name);
  const timed = 'after' in when;
  const others = reactionObjects(room).filter(item => item.id !== entity.id && objectTriggers(item, room).length);
  const clips = ownClips(room, entity.id);
  const source = timed ? TIME : when.on === 'clip-ends' && clips.some(clip => clip.id === when.clip) ? CLIPS : 'entity' in when && !when.also ? when.entity : '';
  const other = others.find(item => item.id === source);
  const choices = source === entity.id ? own : other ? objectTriggers(other, room) : [];
  const known = source === TIME || source === CLIPS || (!timed && choices.some(choice => choice.value === triggerChoice(when)));
  if (!known && !timed) return [line('quand', el('small', {}, triggerText(room, when)))];
  const who = el('select', {}, ...(own.length ? [new Option('lui-même', entity.id)] : []), ...(time ? [new Option('le temps passe', TIME)] : []), ...(clips.length ? [new Option('un de ses mouvements', CLIPS)] : []));
  // The objects of a big level, by kind: what one handles first.
  const [handled, rest] = [others.filter(item => item.mechanism), others.filter(item => !item.mechanism)];
  for (const [label, items] of [['Mécanismes', handled], ['Autres objets', rest]] as const) if (items.length) who.append(el('optgroup', { label }, ...items.map(item => new Option(item.label, item.id))));
  who.value = source;
  who.dataset[card] = 'who';
  who.setAttribute('aria-label', `${name}, ce qui le déclenche`);
  who.onchange = () => write(who.value === TIME ? { after: 5 } : who.value === CLIPS ? { on: 'clip-ends', clip: clips[0]!.id } : (who.value === entity.id ? own : objectTriggers(others.find(item => item.id === who.value)!, room))[0]!.make());
  lines.push(line('quand', who));
  if (source === CLIPS && !timed) lines.push(line('se termine', pick('what', 'mouvement', clips.map(clip => [clip.id, clip.label]), (when as Extract<Trigger, { clip: string }>).clip, clip => write({ on: 'clip-ends', clip }))));
  else if (!timed) lines.push(line('', pick('what', 'événement', choices.map(choice => [choice.value, choice.label]), triggerChoice(when), value => write(choices.find(choice => choice.value === value)!.make()))));
  // The figure of the trigger: how long, or the value to reach.
  const seconds = timed || 'seconds' in when, figure = timed ? when.after : 'seconds' in when ? when.seconds : 'value' in when ? when.value : undefined;
  if (figure !== undefined) {
    const input = el('input', { type: 'number', value: String(figure), step: 'any', ...(seconds ? { min: '0.1', max: '600' } : {}) });
    input.dataset[card] = 'figure';
    input.setAttribute('aria-label', `${name}, ${seconds ? 'secondes' : 'valeur'}`);
    input.onchange = () => {
      const value = input.valueAsNumber;
      if (!Number.isFinite(value)) { input.value = String(figure); return; }
      const held = Math.max(0.1, Math.min(600, value));
      write(timed ? { after: held } : { ...when, ...('seconds' in when ? { seconds: held } : { value }) } as Trigger);
    };
    lines.push(line(seconds ? 'pendant' : 'valeur', el('span', { className: 'char-passage-figure' }, input, seconds ? ' secondes' : '')));
  }
  return lines;
}

function passageCard(entity: Entity, room: Room, names: readonly string[], passage: ModePassage, index: number, host: ModesHost, fixed = false) {
  const { reaction, when, from, to } = passage, name = `Passage ${index + 1}`;
  const card = el('div', { className: 'char-passage' });
  card.dataset.characterPassage = reaction.id;
  const write = (next: Partial<Passage>) => host.edit(current => setPassage(next.when && 'on' in next.when && next.when.on === 'shot' && !firesLaser(current) ? withLaser(current) : current, entity.id, { from, to, when, ...next }, reaction.id));
  const pick = picker('characterPassageField', name);
  const remove = button('✕', () => host.edit(current => setPassage(current, entity.id, undefined, reaction.id)), 'Retirer ce passage');
  remove.setAttribute('aria-label', `Retirer le passage ${index + 1}`);
  remove.dataset.characterPassageRemove = reaction.id;
  const start = line('depuis', pick('from', 'humeur de départ', [...('after' in when ? [] : [['', 'n’importe quelle humeur'] as const]), ...names.filter(name => name !== to).map(name => [name, name] as const)], from ?? '', value => write({ from: value || undefined })));
  const reached = fixed ? [] : [line('Devient', pick('to', 'humeur d’arrivée', names.map(name => [name, name]), to, value => write({ to: value, ...(from === value ? { from: names.find(name => name !== value) } : {}) })))];
  card.append(el('div', { className: 'char-passage-head' }, reached[0] ?? start, remove), ...(fixed ? [] : [start]),
    ...whenLines(entity, room, when, passageTriggers(entity, room), true, 'characterPassageField', name, next => write({ when: next })));
  return card;
}

/** What brings it to one of its moods, in its sheet of « Personnages »: the same cards as here, for that mood alone. */
export function passagesInto(entity: Entity, room: Room, name: string, host: ModesHost): HTMLElement {
  const modes = modesOf(room, entity)!, { passages, others } = modePassages(room, modes.memory), into = passages.filter(({ to }) => to === name);
  const section = el('div', { className: 'char-ways' }, el('p', { className: 'char-sub' }, 'Il y passe'));
  section.dataset.characterModeWays = String(into.length);
  if (!into.length) section.append(hint(others.length ? 'Selon une réaction d’Orchestrer.' : name === modes.start ? 'Au début du niveau.' : 'Rien ne l’y amène encore.'));
  section.append(...into.map((passage, index) => passageCard(entity, room, modes.names, passage, index, host, true)));
  const add = button('+ Ce qui l’y amène', () => host.edit(current => {
    const now = current.entities.find(item => item.id === entity.id), own = now && modesOf(current, now);
    return own ? setPassage(current, entity.id, nextPassage(current, now!, own, name)) : current;
  }), 'Un tir reçu, R-01 qui approche, un bouton du niveau, quelques secondes…');
  add.dataset.characterPassageAdd = '';
  section.append(add);
  return section;
}

/** « Autres déclenchements »: any of its animations, at any instant of the level (docs/238 § 3). */
export function playsSection(entity: Entity, room: Room, host: ModesHost & { open(clip: string): void }): HTMLElement {
  const section = el('section', {}, el('h3', {}, 'Autres déclenchements'));
  section.dataset.characterTriggers = '';
  const clips = ownClips(room, entity.id), mode = pickedMode(room, entity)?.name;
  const plays = playsOf(room, entity).filter(play => mode === undefined || play.mode === undefined || play.mode === mode);
  if (!clips.length) {
    section.append(hint('Il n’a pas encore de mouvement à lui.'), button('Créer un mouvement dans Personnages ›', () => host.openLogic?.({ at: 'character', entity: entity.id })));
    return section;
  }
  for (const [index, { reaction, clip, when, mode: only }] of plays.entries()) {
    const name = `Déclenchement ${index + 1}`, card = el('div', { className: 'char-passage' });
    card.dataset.characterPlay = reaction.id;
    const write = (next: Partial<Play>) => host.edit(current => setPlay(current, entity.id, { clip, when, mode: only, ...next }, reaction.id));
    const open = button('✎', () => host.open(clip), 'Modifier ce mouvement dans Personnages');
    open.setAttribute('aria-label', `${name} : modifier le mouvement`);
    const remove = button('✕', () => host.edit(current => setPlay(current, entity.id, undefined, reaction.id)), 'Retirer ce déclenchement');
    remove.setAttribute('aria-label', `Retirer le déclenchement ${index + 1}`);
    remove.dataset.characterPlayRemove = reaction.id;
    card.append(el('div', { className: 'char-passage-head' }, line('Joue', picker('characterPlayField', name)('clip', 'mouvement', clips.map(item => [item.id, item.label]), clip, value => write({ clip: value }))), el('span', { className: 'char-passage-buttons' }, open, remove)),
      ...whenLines(entity, room, when, playTriggers(entity, room), false, 'characterPlayField', name, next => { if (!('after' in next)) write({ when: next }); }),
      ...(only === undefined ? [] : [line('en humeur', el('small', {}, only))]));
    section.append(card);
  }
  const starters = clipStarters(room), first = firstPlay(room, entity, id => !starters.has(id), mode);
  if (first) {
    const add = button('+ Déclenchement', () => host.edit(current => setPlay(current, entity.id, first)), 'Un de ses mouvements, quand un bouton, une porte, une zone ou un autre objet du niveau fait quelque chose');
    add.dataset.characterPlayAdd = '';
    section.append(add);
  } else section.append(hint('Posez d’abord un bouton, une zone ou un autre objet qui puisse la déclencher.'));
  if (plays.length) section.append(hint('Chacun est une réaction visible dans Orchestrer, où l’on peut lui ajouter des conditions.'));
  return section;
}

/** The way it takes in this mode, its points in the view like those of the common one. */
function waySection(entity: Entity, mode: string, host: ModesHost): Node[] {
  const { route, slime, courier } = entity, robot = mobileRobot(entity);
  if (!slime && (!robot || courier)) return [];
  if (!slime && route?.mode !== 'cycle') return [hint(`Pour qu’une humeur ait son propre trajet, donnez-lui d’abord un « Déplacement » « Tout seul ».`)];
  const way = entity.modeTraits?.[mode]?.way;
  const pick = el('select', {}, new Option('Comme dans toutes ses humeurs', ''), new Option('Le sien, aller et retour', 'back'), new Option('Le sien, en boucle', 'closed'), ...(slime ? [] : [new Option('Il reste à sa place', 'home')]));
  pick.value = !way ? '' : !way.points.length ? 'home' : way.closed ? 'closed' : 'back';
  pick.dataset.characterModeWay = '';
  pick.setAttribute('aria-label', `Trajet en « ${mode} »`);
  const common = route?.points ?? slime?.patrol?.points.map(([x, z]): [number, number, number] => [x, 0, z]) ?? [[2, 0, 0] as [number, number, number]];
  pick.onchange = () => host.edit(current => ({ ...current, entities: current.entities.map(item => (item.id === entity.id ? withTraits(item, mode, { way: !pick.value ? undefined
    : { points: pick.value === 'home' ? [] : way?.points.length ? way.points : common.map(point => [...point]), ...(pick.value === 'closed' ? { closed: true as const } : {}) } }) : item)) }));
  const nodes: Node[] = [line('trajet', pick)];
  if (way?.points.length) {
    const trace = button('Tracer dans la vue', () => wayTracing.start?.(entity.id), 'Un clic par point dans la vue ; Entrée pour finir, Échap pour annuler');
    trace.dataset.characterModeTrace = '';
    nodes.push(trace, hint(`Les points bleus de la vue sont ceux de « ${mode} ». ${slime ? '' : 'Il finit d’abord son tour, puis prend ce trajet.'}`));
  }
  return nodes;
}

export function modesSection(entity: Entity, room: Room, host: ModesHost): HTMLElement {
  const modes = modesOf(room, entity);
  redraw = host.redraw;
  const section = el('section', {}, el('h3', {}, 'Humeurs'));
  section.dataset.characterModes = entity.id;
  if (!modes) {
    const add = button('+ Humeur…', () => host.edit(current => addMode(current, entity.id)?.room ?? current), 'Lui donner une deuxième humeur : en colère, déplié, deuxième phase…');
    add.dataset.characterModeAdd = '';
    section.append(hint('Un personnage peut changer de comportement : calme puis en colère, plié puis debout, phases d’un boss.'), add);
    return section;
  }
  const { passages, others } = modePassages(room, modes.memory);
  section.append(hint(`Il commence en « ${modes.start} ». Il passe d’une humeur à l’autre ainsi :`), ...passages.map((passage, index) => passageCard(entity, room, modes.names, passage, index, host)));
  const add = button('+ Passage', () => host.edit(current => {
    const now = current.entities.find(item => item.id === entity.id), own = now && modesOf(current, now);
    if (!own) return current;
    const reached = new Set(modePassages(current, own.memory).passages.map(({ to }) => to));
    return setPassage(current, entity.id, firstPassage(current, now!, own, own.names.find(name => name !== own.start && !reached.has(name)) ?? own.start));
  }), 'Ce qui le fait passer d’une humeur à une autre');
  add.dataset.characterPassageAdd = '';
  section.append(add);
  for (const reaction of others) {
    const link = button(`Aussi : « ${reaction.label} » ›`, () => host.openLogic?.({ at: 'reaction', id: reaction.id }), 'Cette réaction change aussi son humeur : elle se règle dans Orchestrer');
    link.className = 'link-button';
    section.append(link);
  }
  const chosen = pickedMode(room, entity)?.name;
  section.append(el('p', { className: 'char-sub' }, 'Trajet, gestes et mouvements ci-dessous, pour :'), modeChips(modes.names.map(name => [name, name]), chosen, name => {
    pickMode(entity.id, name);
  }), ...(chosen === undefined ? [] : waySection(entity, chosen, host)));
  return section;
}
