import './character-modes.css';
import { addMode, firstPassage, modePassages, modesOf, setPassage, type ModePassage, type Passage } from '../content/character-modes';
import { movesCharacter } from '../content/characters';
import type { LogicOpen } from '../content/level-logic';
import { objectTriggers, reactionObjects, triggerChoice, triggerText } from '../content/reaction-words';
import type { Trigger } from '../content/reactions';
import type { Entity, Room } from '../content/room';
import { button, el, hint } from './dom';

/*
 * « Modes » of a character in the inspector of « Construire » (docs/238 § 4): what makes it pass from one to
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
export function pickedMode(room: Room, entity: Entity) {
  const modes = modesOf(room, entity), name = picked.get(entity.id);
  return modes && name !== undefined && modes.names.includes(name) ? { memory: modes.memory, name } : undefined;
}

/** One chip by mode, « Tous » first. */
export function modeChips(names: readonly (readonly [id: string, label: string])[], chosen: string | undefined, choose: (id: string | undefined) => void) {
  const bar = el('div', { className: 'char-modes', role: 'group' });
  bar.setAttribute('aria-label', 'Mode du personnage');
  for (const [id, label] of [['', 'Tous'] as const, ...names]) {
    const chip = button(label, () => choose(id || undefined), id ? `Ce qui est propre au mode « ${label} »` : 'Ce qui vaut dans tous ses modes');
    chip.dataset.characterMode = id;
    chip.setAttribute('aria-pressed', String((chosen ?? '') === id));
    bar.append(chip);
  }
  return bar;
}

const TIME = '~time', CLIPS = '~clips';
function passageCard(entity: Entity, room: Room, names: readonly string[], passage: ModePassage, index: number, host: ModesHost) {
  const { reaction, when, from, to } = passage;
  const card = el('div', { className: 'char-passage' });
  card.dataset.characterPassage = reaction.id;
  const write = (next: Partial<Passage>) => host.edit(current => setPassage(current, entity.id, { from, to, when, ...next }, reaction.id));
  const pick = (key: string, label: string, options: readonly (readonly [string, string])[], value: string, set: (value: string) => void) => {
    const select = el('select', {}, ...options.map(([id, words]) => new Option(words, id)));
    select.value = value;
    select.dataset.characterPassageField = key;
    select.setAttribute('aria-label', `Passage ${index + 1}, ${label}`);
    select.onchange = () => set(select.value);
    return select;
  };
  const line = (words: string, ...nodes: Node[]) => el('label', { className: 'char-passage-line' }, el('span', {}, words), ...nodes);
  const remove = button('✕', () => host.edit(current => setPassage(current, entity.id, undefined, reaction.id)), 'Retirer ce passage');
  remove.setAttribute('aria-label', `Retirer le passage ${index + 1}`);
  remove.dataset.characterPassageRemove = reaction.id;
  const timed = 'after' in when;
  card.append(el('div', { className: 'char-passage-head' }, line('Devient', pick('to', 'mode d’arrivée', names.map(name => [name, name]), to, value => write({ to: value, ...(from === value ? { from: names.find(name => name !== value) } : {}) }))), remove),
    line('depuis', pick('from', 'mode de départ', [...(timed ? [] : [['', 'n’importe quel mode'] as const]), ...names.filter(name => name !== to).map(name => [name, name] as const)], from ?? '', value => write({ from: value || undefined }))));
  const others = reactionObjects(room).filter(item => item.id !== entity.id && objectTriggers(item, room).length);
  const clips = (room.animations?.clips ?? []).filter(clip => clip.tracks.length && movesCharacter(clip, entity.id));
  const source = timed ? TIME : when.on === 'clip-ends' && clips.some(clip => clip.id === when.clip) ? CLIPS : 'entity' in when && !when.also ? when.entity : '';
  const own = objectTriggers(entity, room);
  const other = others.find(item => item.id === source);
  const choices = source === entity.id ? own : other ? objectTriggers(other, room) : [];
  const known = source === TIME || source === CLIPS || (!timed && choices.some(choice => choice.value === triggerChoice(when)));
  if (!known && !timed) card.append(line('quand', el('small', {}, triggerText(room, when))));
  else {
    const who = el('select', {}, ...(own.length ? [new Option('lui-même', entity.id)] : []), new Option('le temps passe', TIME), ...(clips.length ? [new Option('une de ses animations', CLIPS)] : []),
      el('optgroup', { label: 'Autres objets' }, ...others.map(item => new Option(item.label, item.id))));
    who.value = source;
    who.dataset.characterPassageField = 'who';
    who.setAttribute('aria-label', `Passage ${index + 1}, ce qui le déclenche`);
    who.onchange = () => write({ when: who.value === TIME ? { after: 5 } : who.value === CLIPS ? { on: 'clip-ends', clip: clips[0]!.id } : objectTriggers(who.value === entity.id ? entity : others.find(item => item.id === who.value)!, room)[0]!.make() });
    card.append(line('quand', who));
    if (source === CLIPS && !timed) card.append(line('se termine', pick('what', 'animation', clips.map(clip => [clip.id, clip.label]), (when as Extract<Trigger, { clip: string }>).clip, clip => write({ when: { on: 'clip-ends', clip } }))));
    else if (!timed) card.append(line('', pick('what', 'événement', choices.map(choice => [choice.value, choice.label]), triggerChoice(when), value => write({ when: choices.find(choice => choice.value === value)!.make() }))));
  }
  // The figure of the trigger: how long, or the value to reach.
  const figure = timed ? when.after : 'seconds' in when ? when.seconds : 'value' in when ? when.value : undefined;
  if (figure !== undefined && known) {
    const input = el('input', { type: 'number', value: String(figure), step: 'any', ...(timed || 'seconds' in when ? { min: '0.1', max: '600' } : {}) });
    input.dataset.characterPassageField = 'figure';
    input.setAttribute('aria-label', `Passage ${index + 1}, ${timed || 'seconds' in when ? 'secondes' : 'valeur'}`);
    input.onchange = () => {
      const value = input.valueAsNumber;
      if (!Number.isFinite(value)) { input.value = String(figure); return; }
      const seconds = Math.max(0.1, Math.min(600, value));
      write({ when: timed ? { after: seconds } : { ...when, ...('seconds' in when ? { seconds } : { value }) } as Trigger });
    };
    card.append(line(timed ? 'pendant' : 'seconds' in when ? 'pendant' : 'valeur', el('span', { className: 'char-passage-figure' }, input, timed || 'seconds' in when ? ' secondes' : '')));
  }
  return card;
}

export function modesSection(entity: Entity, room: Room, host: ModesHost): HTMLElement {
  const modes = modesOf(room, entity);
  const section = el('section', {}, el('h3', {}, 'Modes'));
  section.dataset.characterModes = String(modes?.names.length ?? 0);
  if (!modes) {
    const add = button('+ Mode…', () => host.edit(current => addMode(current, entity.id)?.room ?? current), 'Lui donner un deuxième mode : en colère, déplié, deuxième phase…');
    add.dataset.characterModeAdd = '';
    section.append(hint('Un personnage peut changer de comportement : calme puis en colère, plié puis debout, phases d’un boss.'), add);
    return section;
  }
  const { passages, others } = modePassages(room, modes.memory);
  section.append(hint(`Il commence en « ${modes.start} ». Il passe d’un mode à l’autre ainsi :`), ...passages.map((passage, index) => passageCard(entity, room, modes.names, passage, index, host)));
  const add = button('+ Passage', () => host.edit(current => {
    const now = current.entities.find(item => item.id === entity.id), own = now && modesOf(current, now);
    if (!own) return current;
    const reached = new Set(modePassages(current, own.memory).passages.map(({ to }) => to));
    return setPassage(current, entity.id, firstPassage(current, now!, own, own.names.find(name => name !== own.start && !reached.has(name)) ?? own.start));
  }), 'Ce qui le fait passer d’un mode à un autre');
  add.dataset.characterPassageAdd = '';
  section.append(add);
  for (const reaction of others) {
    const link = button(`Aussi : « ${reaction.label} » ›`, () => host.openLogic?.({ at: 'reaction', id: reaction.id }), 'Cette réaction change aussi son mode : elle se règle dans Orchestrer');
    link.className = 'link-button';
    section.append(link);
  }
  const chosen = pickedMode(room, entity)?.name;
  section.append(el('p', { className: 'char-sub' }, 'Les gestes et animations ci-dessous valent pour :'), modeChips(modes.names.map(name => [name, name]), chosen, name => {
    if (name === undefined) picked.delete(entity.id); else picked.set(entity.id, name);
    host.redraw();
  }));
  return section;
}
