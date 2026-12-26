import { CLERK_EXITS, clerkExits, exitCondition, exitLetter, isClerk } from '../content/clerk';
import { addExit, exitConditions, freeExits, removeExit, setExitCondition } from '../content/clerk-exits';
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
