import {
  FITTING_LABELS, fittingsFor, otherEnd, plug, plugsOf, plugTargets, SIDE_LABELS, sidesFor, unplug, WAY_LABELS, withFitting, type FittingKind, type FittingSide, type PortKind, type Way,
} from '../content/fittings';
import { sideOf } from '../content/fitting-place';
import { cuts, supplied, withoutSupply, withSupply } from '../content/fitting-supply';
import { SENSOR_ENDS, withCounter, withSensor, type SensorEnd } from '../content/part-sensors';
import type { Entity, Room } from '../content/room';
import { el } from './dom';

type RoomEdit = (change: (room: Room) => Room, select?: string) => void;
/** The way chosen for the last tube, kept for the next one. */
let way: Way = 'high';

/**
 * « Options et branchements » of a machine (lot USINE-3, docs/172): a closed cabinet and the points
 * its cables and pipes plug in, on or off, on which side; and for each point, what it is plugged to.
 * One click lays the tube, one takes it off, each in one step of undo.
 */
export function fittingsSection(entity: Entity, room: Room, edit: RoomEdit): HTMLElement {
  const box = el('div', { className: 'platform-group fittings' }, el('span', { className: 'platform-label' }, 'Options et branchements'));
  box.dataset.fittings = entity.id;
  const status = el('p', { className: 'hint' });
  status.setAttribute('role', 'status');
  let now = room;
  const change = (make: (room: Room) => Room | string) => {
    const tried = make(now);
    if (typeof tried === 'string') { status.textContent = tried; return; }
    edit(current => {
      const next = make(current);
      return typeof next === 'string' ? current : (now = next);
    }, entity.id);
    const kept = now.entities.find(item => item.id === entity.id);
    if (kept) box.replaceWith(fittingsSection(kept, now, edit));
  };
  const line = (kind: FittingKind) => {
    const fitting = entity.fittings?.find(item => item.kind === kind);
    const check = el('input', { type: 'checkbox', checked: !!fitting });
    check.dataset.fitting = kind;
    check.onchange = () => change(current => withFitting(current, entity.id, kind, check.checked));
    const row = el('div', { className: 'fitting-row' }, el('label', {}, check, ` ${FITTING_LABELS[kind]}`));
    if (!fitting) return row;
    const side = el('select', {}, ...sidesFor(kind, entity).map(value => el('option', { value, selected: value === sideOf(fitting) }, SIDE_LABELS[value])));
    side.setAttribute('aria-label', `Côté : ${FITTING_LABELS[kind]}`);
    side.dataset.fittingSide = kind;
    side.onchange = () => change(current => withFitting(current, entity.id, kind, true, side.value as FittingSide));
    row.append(side);
    if (kind !== 'cabinet') row.append(plugRow(kind));
    return row;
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
      const row = el('div', { className: 'fitting-plug' }, el('span', {}, `Relié à ${names}`), off);
      const post = plugs.map(tube => otherEnd(room, tube, entity.id)).find(item => item && cuts(item));
      if (post) {
        const check = el('input', { type: 'checkbox', checked: supplied(room, entity.id, post.id) });
        check.dataset.supply = kind;
        check.onchange = () => change(current => (check.checked ? withSupply : withoutSupply)(current, entity.id, post.id));
        row.append(el('label', { title: 'La machine ne marche que tant que cette borne est en marche ; R-01 peut la couper. Le lien se lit et se change dans « Orchestrer ».' }, check, ' S’arrête quand on la coupe'));
      }
      return row;
    }
    const targets = plugTargets(room, entity, kind).slice(0, 12);
    if (!targets.length) return el('p', { className: 'hint' }, 'Rien à brancher ici : posez une « Borne de branchement », ou cochez ce point sur une autre machine.');
    const to = el('select', {}, ...targets.map(({ entity: item, distance }) => el('option', { value: item.id }, `${item.label} (${distance.toFixed(1).replace('.', ',')} m)`)));
    to.setAttribute('aria-label', `Relier à : ${FITTING_LABELS[kind]}`);
    to.dataset.plugTo = kind;
    const on = el('button', { type: 'button' }, 'Brancher');
    on.dataset.plug = kind;
    on.onclick = () => change(current => plug(current, entity.id, kind, to.value, way));
    return el('div', { className: 'fitting-plug' }, to, on);
  };
  box.append(...fittingsFor(entity).map(line));
  if (entity.fittings?.some(item => item.kind !== 'cabinet')) {
    const choice = el('select', {}, ...(['high', 'floor'] as const).map(value => el('option', { value, selected: value === way }, WAY_LABELS[value])));
    choice.dataset.plugWay = '';
    choice.onchange = () => { way = choice.value as Way; };
    box.append(el('label', { className: 'settings-slider' }, 'Les tuyaux passent', choice));
  }
  // A sensor stands at the end of a machine, along its belt: an arm has none.
  if (entity.mechanism?.type === 'part-arm') { box.append(status); return box; }
  const sensors = el('div', { className: 'platform-choices', role: 'group' }, ...(Object.keys(SENSOR_ENDS) as SensorEnd[]).map(end => {
    const add = el('button', { type: 'button', className: 'platform-choice' }, `+ Capteur ${SENSOR_ENDS[end]}`);
    add.dataset.addSensor = end;
    add.onclick = () => change(current => { const made = withSensor(current, entity.id, end); return typeof made === 'string' ? made : made.room; });
    return add;
  }));
  const count = el('button', { type: 'button', className: 'platform-choice', title: 'Un compteur sur la machine, et le capteur de sortie qui le fait avancer. Son nombre sert aussi dans « Orchestrer ».' }, '+ Compteur');
  count.dataset.addCounter = '';
  count.onclick = () => change(current => { const made = withCounter(current, entity.id); return typeof made === 'string' ? made : made.room; });
  sensors.append(count);
  sensors.setAttribute('aria-label', 'Capteurs et compteur de pièces');
  box.append(sensors, status);
  return box;
}
