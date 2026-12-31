import {
  FITTING_HINTS, FITTING_LABELS, fittingsFor, fixedPorts, isPort, needPorts, otherEnd, plug, plugsOf, plugTargets, SIDE_LABELS, sidesFor, unplug, WAY_LABELS, wayOf, withFitting, type FittingKind, type FittingSide, type PortKind, type Way,
} from '../content/fittings';
import { sideOf } from '../content/fitting-place';
import { cuts, supplied, withoutSupply, withSupply } from '../content/fitting-supply';
import { usualPorts } from '../content/fitting-usual';
import { plugCount, wirable, wire, wiringNote } from '../content/fitting-wiring';
import { lacksSource, withPost } from '../content/post-place';
import { CABINET_SLOT_LABELS, CABINET_SLOTS, hasInside, insideOf, withCabinet, withInside, withoutInside, withoutSlot, withSlot, type CabinetSlot } from '../content/cabinet-inside';
import { FAULT_AFTER, faultButton, withFault } from '../content/line-fault';
import { withDrop } from '../content/line-drop';
import { isStopper, withStopper } from '../content/line-stopper';
import { withGuard } from '../content/line-guard';
import { cycleOf, withCycleTable } from '../content/line-table';
import { lineMembers, withLineStop } from '../content/line-stop';
import { additionsOf, withoutAddition, type Addition } from '../content/machine-additions';
import { SENSOR_ENDS, withCounter, withSensor, type SensorEnd } from '../content/part-sensors';
import type { Entity, Room } from '../content/room';
import { el } from './dom';

const INSIDE_HINTS: Record<CabinetSlot, string> = {
  main: 'R-01 coupe la machine et la remet en marche ici. Le lien se lit et se change dans « Orchestrer ».',
  fuse: 'La machine attend son fusible, posé au sol devant elle : déplacez-le où R-01 devra le trouver.',
  reset: 'Le bouton qui relance la machine après sa panne passe derrière la porte. Il faut « Panne à réparer ».',
  spare: 'Un disjoncteur que rien ne suit encore : reliez-le à une lampe, une porte ou une ligne dans « Orchestrer ».',
};
/** An option on or off: a cabinet goes with what is in it. */
const set = (room: Room, id: string, kind: FittingKind, on: boolean, side?: FittingSide) => (kind === 'cabinet' ? withCabinet(room, id, on, side) : withFitting(room, id, kind, on, side));

type RoomEdit = (change: (room: Room) => Room, select?: string) => void;
/** The way chosen for the last tube, kept for the next one. */
let way: Way = 'high';
/** The points a machine seldom has, shown or not, kept from one machine to the next. */
let othersOpen = false;
/** The section itself, folded at first: a machine works without a tube. */
let plugsOpen = false;
/** What the last change did, on which object: the section is made again after each, and says it still. */
let said: { readonly id: string; readonly text: string } | undefined;

/**
 * « Options et branchements » of a machine (lot USINE-3, docs/172): a closed cabinet and the points
 * its cables and pipes plug in, on or off, on which side; and for each point, what it is plugged to.
 * One click lays the tube, one takes it off, each in one step of undo.
 */
export function fittingsSection(entity: Entity, room: Room, edit: RoomEdit): HTMLElement {
  const own = plugCount(room, [entity.id]);
  // A post, a printer: its plugs are all there is to set, never folded.
  const always = fixedPorts(entity.model ?? '').length > 0;
  const box = el('details', { className: 'platform-group fittings', open: always || plugsOpen }, el('summary', {}, always ? 'Branchements' : 'Options et branchements',
    ...(own.points ? [el('span', { className: 'summary-detail' }, ` · ${own.plugged} sur ${own.points}`)] : [])));
  if (!always) box.ontoggle = () => { plugsOpen = box.open; };
  box.dataset.fittings = entity.id;
  const status = el('p', { className: 'hint' }, said?.id === entity.id ? said.text : '');
  status.setAttribute('role', 'status');
  let now = room;
  const change = (make: (room: Room) => Room | string, note = '') => {
    const tried = make(now);
    if (typeof tried === 'string') { status.textContent = tried; return; }
    said = note ? { id: entity.id, text: note } : undefined;
    edit(current => {
      const next = make(current);
      return typeof next === 'string' ? current : (now = next);
    }, entity.id);
    const kept = now.entities.find(item => item.id === entity.id);
    if (kept) box.replaceWith(fittingsSection(kept, now, edit));
  };
  /** « 2 sur 5 branchés »: of this object, and of all that is plugged in on the level. */
  const counted = () => {
    const own = plugCount(room, [entity.id]), all = plugCount(room, wirable(room));
    if (!all.points) return [];
    const line = el('p', { className: 'hint' }, `${own.points ? `Points branchés : ${own.plugged} sur ${own.points}. ` : ''}Dans le niveau : ${all.plugged} sur ${all.points}.`);
    line.dataset.plugCount = `${own.plugged}/${own.points}`;
    return [line];
  };
  /** Plugs all these machines in; the room is touched only if something is laid or added. */
  const plugAll = (ids: (room: Room) => readonly string[]) => {
    const made = wire(now, ids(now), way);
    if (made.room === now) { status.textContent = wiringNote(made); return; }
    change(current => wire(current, ids(current), way).room, wiringNote(made));
  };
  const line = (kind: FittingKind) => {
    const fitting = entity.fittings?.find(item => item.kind === kind);
    const check = el('input', { type: 'checkbox', checked: !!fitting });
    check.dataset.fitting = kind;
    check.onchange = () => change(current => set(current, entity.id, kind, check.checked));
    const row = el('div', { className: 'fitting-row' }, el('label', FITTING_HINTS[kind] ? { title: FITTING_HINTS[kind] } : {}, check, ` ${FITTING_LABELS[kind]}`));
    if (!fitting) return row;
    const side = el('select', {}, ...sidesFor(kind, entity).map(value => el('option', { value, selected: value === sideOf(fitting) }, SIDE_LABELS[value])));
    side.setAttribute('aria-label', `Côté : ${FITTING_LABELS[kind]}`);
    side.dataset.fittingSide = kind;
    side.onchange = () => change(current => set(current, entity.id, kind, true, side.value as FittingSide));
    row.append(side);
    if (isPort(kind)) row.append(plugRow(kind));
    if (kind === 'cabinet') row.append(insideRow());
    return row;
  };
  /** The door of the cabinet and what is behind it, each on or off in one click. */
  const insideRow = () => {
    const opens = hasInside(entity), held = insideOf(room, entity);
    const check = el('input', { type: 'checkbox', checked: opens });
    check.dataset.cabinetInside = '';
    check.onchange = () => change(current => (check.checked ? withInside : withoutInside)(current, entity.id), check.checked ? 'R-01 ouvre la porte avec sa poignée ; le disjoncteur général coupe la machine.' : 'Armoire refermée, son contenu retiré.');
    const inside = el('div', { className: 'fitting-inside' }, el('label', { title: 'Une vraie porte, que R-01 ouvre et ferme. Ce qu’il y a derrière n’est pas dessiné en jeu tant qu’elle est fermée.' }, check, ' S’ouvre'));
    if (!opens) return inside;
    const slot = (key: CabinetSlot) => {
      const there = held[key] !== undefined;
      const button = el('button', { type: 'button', className: 'platform-choice', title: `${INSIDE_HINTS[key]}${there ? ' Cliquez pour le retirer.' : ''}` }, `${there ? '✓' : '+'} ${CABINET_SLOT_LABELS[key]}`);
      button.setAttribute('aria-pressed', String(there));
      button.dataset.cabinetSlot = key;
      button.disabled = key === 'reset' && !faultButton(room, entity.id);
      button.onclick = () => change(current => (there ? withoutSlot : withSlot)(current, entity.id, key), there ? `${CABINET_SLOT_LABELS[key]} : retiré.` : INSIDE_HINTS[key]);
      return button;
    };
    const devices = el('div', { className: 'platform-choices', role: 'group' }, ...CABINET_SLOTS.map(slot));
    devices.setAttribute('aria-label', 'Dans l’armoire');
    inside.append(devices);
    return inside;
  };
  /** Where something this machine needs has no source: one click sets a post by it. */
  const postRow = () => {
    if (!lacksSource(room, entity)) return [];
    const post = el('button', { type: 'button', className: 'platform-choice', title: 'Une borne de branchement près de cette machine, sur le même sol, et tout ce qu’il lui faut relié à elle. Une seule étape d’annulation.' }, '+ Borne, et tout brancher');
    post.dataset.plugPost = '';
    post.onclick = () => {
      const made = withPost(now, entity.id, way);
      if (typeof made === 'string') { status.textContent = made; return; }
      change(current => { const next = withPost(current, entity.id, way); return typeof next === 'string' ? next : next.room; }, `Une borne posée. ${wiringNote(made)}`);
    };
    return [post];
  };
  const wayRow = () => {
    const choice = el('select', {}, ...(['high', 'floor'] as const).map(value => el('option', { value, selected: value === way }, WAY_LABELS[value])));
    choice.dataset.plugWay = '';
    choice.onchange = () => { way = choice.value as Way; };
    return el('label', { className: 'settings-slider' }, 'Les tuyaux passent', choice);
  };
  const plugRow = (kind: PortKind) => {
    const plugs = plugsOf(room, entity, kind);
    if (plugs.length) {
      const names = [...new Set(plugs.map(tube => otherEnd(room, tube, entity.id)?.label ?? 'un tracé'))].join(', ');
      const off = el('button', { type: 'button' }, 'Débrancher');
      off.dataset.unplug = kind;
      off.onclick = () => change(current => {
        // What it was cut by goes with the last tube to it.
        const post = plugs.map(tube => otherEnd(current, tube, entity.id)).find(item => item && supplied(current, entity.id, item.id));
        const free = post ? withoutSupply(current, entity.id, post.id) : current;
        return typeof free === 'string' ? free : unplug(free, entity, kind);
      });
      return el('div', { className: 'fitting-plug' }, el('span', { className: 'fitting-to', title: `Relié à ${names}` }, `→ ${names}`), off);
    }
    const targets = plugTargets(room, entity, kind).slice(0, 12);
    if (!targets.length) return el('p', { className: 'hint' }, 'Rien à brancher ici : « + Borne, et tout brancher », ou cochez ce point sur une autre machine.');
    const to = el('select', {}, ...targets.map(({ entity: item, distance }) => el('option', { value: item.id }, `${item.label} (${distance.toFixed(1).replace('.', ',')} m)`)));
    to.setAttribute('aria-label', `Relier à : ${FITTING_LABELS[kind]}`);
    to.dataset.plugTo = kind;
    const on = el('button', { type: 'button' }, 'Brancher');
    on.dataset.plug = kind;
    on.onclick = () => change(current => plug(current, entity.id, kind, to.value, wayOf(kind, way)));
    return el('div', { className: 'fitting-plug' }, to, on);
  };
  // An object whose points are always there, given or taken: only what each is plugged to (lot 26).
  const fixed = fixedPorts(entity.model ?? '');
  if (fixed.length) {
    box.append(...fixed.map(({ kind }) => el('div', { className: 'fitting-row' }, el('span', {}, FITTING_LABELS[kind]), plugRow(kind))));
    if (needPorts(entity.model!).length) {
      const every = el('button', { type: 'button', className: 'platform-choice', title: 'Chaque point va à la source la plus proche.' }, 'Tout brancher');
      every.dataset.plugAll = 'one';
      every.onclick = () => plugAll(() => [entity.id]);
      box.append(el('div', { className: 'platform-choices' }, every, ...postRow()));
    }
    box.append(...counted(), wayRow(), status);
    return box;
  }
  const one = el('button', { type: 'button', className: 'platform-choice', title: 'Chaque point de cette machine va à la source la plus proche ; si elle n’en a aucun, ceux qu’il lui faut d’habitude sont ajoutés.' }, 'Tout brancher');
  one.dataset.plugAll = 'one';
  one.onclick = () => plugAll(() => [entity.id]);
  const all = el('button', { type: 'button', className: 'platform-choice', title: 'La même chose pour toutes les machines du niveau, en une seule étape d’annulation.' }, 'Toutes les machines');
  all.dataset.plugAll = 'room';
  all.onclick = () => plugAll(wirable);
  const quick = el('div', { className: 'platform-choices', role: 'group' }, one, all, ...postRow());
  quick.setAttribute('aria-label', 'Brancher en un clic');
  // First what this machine has and what it usually runs on; the rest is one click away.
  const belt = entity.mechanism?.type === 'conveyor';
  const usual = usualPorts(entity);
  const near = (kind: FittingKind) => belt || !isPort(kind) || usual.includes(kind) || !!entity.fittings?.some(item => item.kind === kind);
  const kinds = fittingsFor(entity), others = kinds.filter(kind => !near(kind));
  box.append(quick, ...counted(), ...kinds.filter(near).map(line));
  if (others.length) {
    const more = el('details', { className: 'fitting-more', open: othersOpen }, el('summary', {}, `Autres branchements (${others.length})`), ...others.map(line));
    more.ontoggle = () => { othersOpen = more.open; };
    box.append(more);
  }
  // One line for each source that can cut the machine, whatever the number of its tubes.
  const sources = new Map<string, { readonly kind: PortKind; readonly label: string }>();
  for (const { kind } of entity.fittings ?? []) if (isPort(kind)) for (const tube of plugsOf(room, entity, kind)) {
    const post = otherEnd(room, tube, entity.id);
    if (post && cuts(post) && !sources.has(post.id)) sources.set(post.id, { kind, label: post.label });
  }
  for (const [post, { kind, label }] of sources) {
    const check = el('input', { type: 'checkbox', checked: supplied(room, entity.id, post) });
    check.dataset.supply = kind;
    check.onchange = () => change(current => (check.checked ? withSupply : withoutSupply)(current, entity.id, post));
    box.append(el('label', { className: 'fitting-supply', title: 'La machine ne marche que tant que cette source est en marche ; R-01 peut la couper. Le lien se lit et se change dans « Orchestrer ».' }, check, ` S’arrête quand on coupe « ${label} »`));
  }
  if (entity.fittings?.some(item => isPort(item.kind))) box.append(wayRow());
  // What is added at the ends of a machine goes along its belt, not on it.
  if (belt) { box.append(status); return box; }
  box.append(el('span', { className: 'platform-label' }, 'Ajouter à cette machine'));
  const has = additionsOf(room, entity);
  /** One button for each: it adds it, or takes it off when the machine has it. */
  const toggle = (addition: Addition, label: string, title: string, data: readonly [string, string], make: (current: Room) => Room | string, note: string | ((current: Room) => string) = '') => {
    const there = has[addition] !== undefined;
    const button = el('button', { type: 'button', className: 'platform-choice', title: there ? `${title} Cliquez pour le retirer.` : title }, `${there ? '✓' : '+'} ${label}`);
    button.setAttribute('aria-pressed', String(there));
    button.dataset[data[0]] = data[1];
    button.onclick = () => (there ? change(current => withoutAddition(current, entity, addition), `${label} : retiré.`) : change(make, typeof note === 'string' ? note : note(now)));
    return button;
  };
  const guard = toggle('guard', 'Tapis de sécurité', 'Un tapis au sol devant la machine : elle s’arrête tant que R-01 est dessus, et repart seule. Le lien se lit et se change dans « Orchestrer ».', ['addGuard', ''],
      current => { const made = withGuard(current, entity.id); return typeof made === 'string' ? made : made.room; }, 'S’arrête tant que R-01 est sur son tapis.');
  // The others stand at the end of a machine, along its belt, or on its front: an arm has neither.
  if (entity.mechanism?.type === 'part-arm') { box.append(el('div', { className: 'platform-choices' }, guard), status); return box; }
  const sensors = el('div', { className: 'platform-choices', role: 'group' },
    ...(Object.keys(SENSOR_ENDS) as SensorEnd[]).map(end => toggle(end, `Capteur ${SENSOR_ENDS[end]}`, 'Deux têtes de chaque côté du tapis, qui voient passer les pièces.', ['addSensor', end],
      current => { const made = withSensor(current, entity.id, end); return typeof made === 'string' ? made : made.room; })),
    ...(isStopper(entity) ? [] : [toggle('stopper', 'Vérin stoppeur', 'Un vérin sur le tapis avant la machine : il retient les pièces, et en laisse passer une seule quand la machine est prête. Il se règle dans sa propre fiche et se lit dans « Orchestrer ».', ['addStopper', ''],
      current => { const made = withStopper(current, entity.id); return typeof made === 'string' ? made : made.room; }, 'Laisse passer une pièce à chaque appel de la machine.')]),
    ...(isStopper(entity) ? [] : [toggle('drop', 'Arrivée en hauteur', 'Le tapis monte avant la machine, et les pièces tombent de son bout : dans la trémie du broyeur, ou juste devant une autre machine.', ['addDrop', ''],
      current => withDrop(current, entity.id), 'Le tapis monte, et les pièces tombent du haut.')]),
    toggle('counter', 'Compteur', 'Un compteur sur la machine, et le capteur de sortie qui le fait avancer. Son nombre sert aussi dans « Orchestrer ».', ['addCounter', ''],
      current => { const made = withCounter(current, entity.id); return typeof made === 'string' ? made : made.room; }),
    toggle('stop', 'Arrêt de la ligne', 'Un bouton rouge sur cette machine : R-01 arrête, puis remet en marche, les tapis, les arrivées, les machines et les bras de sa ligne. Les liens se lisent dans « Orchestrer ».', ['addStop', ''],
      current => { const made = withLineStop(current, entity.id); return typeof made === 'string' ? made : made.room; }, current => `Un bouton arrête ${lineMembers(current, entity.id).length} éléments de la ligne.`),
    toggle('fault', 'Panne à réparer', `La machine s’arrête après ${FAULT_AFTER} pièces, sa colonne passe au rouge, et R-01 la relance avec le bouton vert posé dessus. Le nombre se change dans « Orchestrer ».`, ['addFault', ''],
      current => { const made = withFault(current, entity.id); return typeof made === 'string' ? made : made.room; }, `S’arrête après ${FAULT_AFTER} pièces, jusqu’à ce que R-01 la relance.`),
    guard,
    ...(cycleOf(entity) ? [toggle('table', 'Table Grafcet', 'Une table d’énigme devant la machine : R-01 y écrit le cycle de cette machine, et la machine démarre quand il est juste. Le lien se lit et se change dans « Orchestrer ».', ['addTable', ''],
      current => { const made = withCycleTable(current, entity.id); return typeof made === 'string' ? made : made.room; }, 'Ne marche qu’une fois son cycle écrit par R-01. La difficulté se règle dans la fiche de la table.')] : []));
  sensors.setAttribute('aria-label', 'Capteurs, compteur, arrêt, panne, sécurité et énigme');
  box.append(sensors, status);
  return box;
}
