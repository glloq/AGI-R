import { CLERK_EXITS, clerkExits, exitCondition, exitLetter, isClerk } from '../content/clerk';
import { addExit, exitConditions, freeExits, removeExit, setExitCondition } from '../content/clerk-exits';
import { gestureKeysFor } from '../content/clerk-copy';
import { knownModel } from '../content/model-pieces';
import { gestureClip, momentChoice, puppetClips, setMoment, type MomentChoice, type MomentMode } from '../content/clerk-moments';
import { puppetIn, puppetOf, type Puppet } from '../content/puppets';
import { puppetGestureKeys } from './puppet-keys';
import type { Entity, Room } from '../content/room';
import { choiceFold } from './choice-fold';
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

/** A character with no more moments than this shows them all (the Z-PET, the slime). */
const MOMENTS_IN_SIGHT = 5;

/**
 * « Gestes » of a character of the kit (lot CLERK-2; the Z-PET, docs/199): what it does at each moment,
 * its own way, a ready-made gesture or an animation of the level. ✎ copies the gesture into « Animer »,
 * joint by joint.
 */
export function puppetGesturesSection(entity: Entity, room: Room, edit: (change: (room: Room) => Room) => void, animate?: (clip: string) => void, mode?: MomentMode): HTMLElement | undefined {
  const puppet: Puppet | undefined = puppetOf(entity);
  // A quadruped that does not mind R-01 has no moment (lot CHIEN-1).
  if (!puppet || (puppet.id === 'companion' && !entity.companion)) return undefined;
  const { id } = entity;
  const section = el('section', {}, el('h3', {}, 'Gestes'));
  section.dataset.puppetGestures = puppet.id;
  // A model of its author, or a copy of the quadruped made before it had all its joints (docs/201 § 8).
  const worn = entity.importedModel ? knownModel(entity.importedModel)?.manifest : undefined;
  if (worn && puppet.mark && !puppetIn(worn.parts)) section.append(el('p', { className: 'hint' }, `Ce modèle n’a pas les articulations du ${puppet.name.toLowerCase()} : ses gestes ne s’y voient pas. Remettez le modèle d’origine, puis refaites la copie dans Meshs.`));
  const clips = puppetClips(room, id);
  const rows: { readonly row: HTMLElement; readonly made: boolean }[] = [];
  for (const { event, words: what, gesture: usual, route, knock } of puppet.moments) {
    if ((route && !entity.route) || (knock && !entity.companion?.knock)) continue;
    const chosen = momentChoice(room, id, event, puppet, mode);
    const pick = el('select', {}, new Option(mode ? 'Comme dans toutes les humeurs' : usual ? 'À sa façon' : 'Rien', ''));
    pick.append(el('optgroup', { label: 'Gestes tout faits' }, ...Object.entries(puppet.gestures).map(([gesture, { label }]) => new Option(label, `g:${gesture}`))));
    const listed = [...clips, ...(room.animations?.clips ?? []).filter(clip => chosen === `c:${clip.id}` && !clips.includes(clip))];
    if (listed.length) pick.append(el('optgroup', { label: 'Animations du niveau' }, ...listed.map(clip => new Option(clip.label, `c:${clip.id}`))));
    pick.value = chosen ?? '';
    pick.dataset.puppetMoment = event;
    const words = `Quand il ${what}`;
    pick.setAttribute('aria-label', words);
    pick.onchange = () => edit(current => setMoment(current, id, event, (pick.value || undefined) as MomentChoice | undefined, puppet, mode));
    const row = el('div', { className: 'clerk-gesture' }, el('span', {}, words), pick);
    if (animate && (chosen ?? usual)) {
      const open = el('button', { type: 'button', title: chosen?.startsWith('c:') ? 'Ouvrir ce mouvement dans Personnages' : 'En faire un mouvement à vous, modifiable dans Personnages' }, '✎');
      open.dataset.puppetAnimate = event;
      open.setAttribute('aria-label', `${words} : modifier dans Personnages`);
      open.onclick = () => void (async () => {
        if (chosen?.startsWith('c:')) { animate(chosen.slice(2)); return; }
        const gesture = chosen ? chosen.slice(2) : usual!;
        const keys = gestureKeysFor(await puppetGestureKeys(puppet, gesture), entity.importedModel ? knownModel(entity.importedModel)?.manifest : undefined);
        let clip: string | undefined;
        edit(current => {
          const made = gestureClip(current, entity, gesture, keys, puppet);
          clip = made?.clip;
          // The gesture chosen first keeps its voice under its new moves.
          return made ? setMoment(setMoment(made.room, id, event, `g:${gesture}`, puppet, mode), id, event, `c:${made.clip}`, puppet, mode) : current;
        });
        if (clip) animate(clip);
      })();
      row.append(open);
    }
    rows.push({ row, made: Boolean(chosen) });
  }
  // A long list keeps in sight what the author chose; the moments it plays its own way wait under it (docs/246).
  const own = rows.length > MOMENTS_IN_SIGHT ? rows.filter(({ made }) => !made).map(({ row }) => row) : [];
  section.append(...rows.map(({ row }) => row).filter(row => !own.includes(row)));
  if (own.length) section.append(choiceFold('moments', own.length === rows.length ? 'Choisir un geste' : 'Autres moments', `${own.length} à sa façon`, ...own));
  section.append(el('p', { className: 'hint' }, `Chaque choix est une réaction visible dans Orchestrer. ✎ copie le geste dans Personnages : ${puppet.joints} y ont chacun leur curseur${puppet.voiced ? ', et la voix du geste reste' : ''}.${puppet.note ? ` ${puppet.note}` : ''}`));
  return section;
}
