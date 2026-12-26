import { CLERK_EXITS, clerkEventWords, clerkExits, exitCondition, exitLetter, isClerk } from '../content/clerk';
import { addExit, exitConditions, freeExits, removeExit, setExitCondition } from '../content/clerk-exits';
import { CLERK_GESTURES, clerkGestures } from '../content/clerk-gestures';
import { gestureKeysFor } from '../content/clerk-copy';
import { knownModel } from '../content/model-pieces';
import { clerkClips, clerkMoments, gestureClip, momentChoice, momentGesture, setMoment, type MomentChoice } from '../content/clerk-moments';
import type { Entity, Room } from '../content/room';
import { el } from './dom';

/**
 * « Sorties » of a counter (lot CLERK-1, docs/197): the doors and hatches CLERK opens, A to D, and
 * what each asks for besides the file. They are wires of the level: « Liens » and Orchestrer show
 * the same ones.
 */
export function clerkExitsSection(entity: Entity, room: Room, edit: (change: (room: Room) => Room) => void): HTMLElement | undefined {
  if (!isClerk(entity)) return undefined;
  const { id, mechanism } = entity;
  const names = new Map(room.entities.map(item => [item.id, item.label]));
  const doors = clerkExits(id, room.links);
  const section = el('section', {}, el('h3', {}, 'Sorties'));
  section.dataset.clerkExits = String(doors.length);
  doors.forEach((door, index) => {
    const name = names.get(door) ?? door;
    const remove = el('button', { type: 'button', className: 'platform-point-remove', title: `CLERK n’ouvre plus « ${name} »` }, '×');
    remove.dataset.clerkExitRemove = door;
    remove.setAttribute('aria-label', `Retirer la sortie ${exitLetter(index)}`);
    remove.onclick = () => edit(current => removeExit(current, id, door));
    const when = el('select', {}, new Option('Dès que le dossier est validé', ''), ...exitConditions(room, id, door).map(item => new Option(`Et si « ${item.label} » est actif`, item.id)));
    when.value = exitCondition(mechanism, door) ?? '';
    when.dataset.clerkExitWhen = door;
    when.setAttribute('aria-label', `Quand ouvrir la sortie ${exitLetter(index)}`);
    when.onchange = () => edit(current => setExitCondition(current, id, door, when.value || undefined));
    section.append(el('div', { className: 'clerk-exit' }, el('b', {}, exitLetter(index)), el('span', { title: name }, name), remove, when));
  });
  const free = freeExits(room, id);
  if (doors.length < CLERK_EXITS && free.length) {
    const add = el('select', {}, new Option('+ Sortie…', ''), ...free.map(item => new Option(item.label, item.id)));
    add.dataset.clerkExitAdd = '';
    add.setAttribute('aria-label', 'Ajouter une sortie');
    add.onchange = () => { if (add.value) edit(current => addExit(current, id, add.value)); };
    section.append(add);
  }
  if (!doors.length) section.append(el('p', { className: 'hint' }, free.length ? 'CLERK contrôle, mais n’ouvre rien encore : choisissez une porte, une trappe de conduit ou une sortie du niveau.' : 'Aucune porte libre dans le niveau : posez une porte ou une trappe, sans autre commande.'));
  return section;
}

/**
 * « Gestes » of a counter (lot CLERK-2): what CLERK does at each moment, its own way, a ready-made
 * gesture or an animation of the level. ✎ copies the gesture into « Animer », joint by joint.
 */
export function clerkGesturesSection(entity: Entity, room: Room, edit: (change: (room: Room) => Room) => void, animate?: (clip: string) => void): HTMLElement | undefined {
  if (!isClerk(entity)) return undefined;
  const { id } = entity;
  const section = el('section', {}, el('h3', {}, 'Gestes'));
  section.dataset.clerkGestures = '';
  const clips = clerkClips(room, id);
  for (const event of clerkMoments) {
    const chosen = momentChoice(room, id, event);
    const pick = el('select', {}, new Option('À sa façon', ''));
    pick.append(el('optgroup', { label: 'Gestes tout faits' }, ...clerkGestures.map(gesture => new Option(CLERK_GESTURES[gesture].label, `g:${gesture}`))));
    const listed = [...clips, ...(room.animations?.clips ?? []).filter(clip => chosen === `c:${clip.id}` && !clips.includes(clip))];
    if (listed.length) pick.append(el('optgroup', { label: 'Animations du niveau' }, ...listed.map(clip => new Option(clip.label, `c:${clip.id}`))));
    pick.value = chosen ?? '';
    pick.dataset.clerkMoment = event;
    const words = `Quand il ${clerkEventWords[event]}`;
    pick.setAttribute('aria-label', words);
    pick.onchange = () => edit(current => setMoment(current, id, event, (pick.value || undefined) as MomentChoice | undefined));
    const row = el('div', { className: 'clerk-gesture' }, el('span', {}, words), pick);
    if (animate) {
      const open = el('button', { type: 'button', title: chosen?.startsWith('c:') ? 'Ouvrir cette animation dans Animer' : 'En faire une animation à vous, modifiable dans Animer' }, '✎');
      open.dataset.clerkAnimate = event;
      open.setAttribute('aria-label', `${words} : modifier dans Animer`);
      open.onclick = () => void (async () => {
        if (chosen?.startsWith('c:')) { animate(chosen.slice(2)); return; }
        const gesture = chosen ? chosen.slice(2) as (typeof clerkGestures)[number] : momentGesture[event];
        const { clerkGestureKeys } = await import('../rendering/kit/assets-decor-40');
        let clip: string | undefined;
        edit(current => {
          const made = gestureClip(current, entity, gesture, gestureKeysFor(clerkGestureKeys(gesture), entity.importedModel ? knownModel(entity.importedModel)?.manifest : undefined));
          clip = made?.clip;
          return made ? setMoment(made.room, id, event, `c:${made.clip}`) : current;
        });
        if (clip) animate(clip);
      })();
      row.append(open);
    }
    section.append(row);
  }
  section.append(el('p', { className: 'hint' }, 'Chaque choix est une réaction visible dans Orchestrer. ✎ copie le geste dans Animer : buste, tête, bras et pinces y ont chacun leur curseur.'));
  return section;
}
