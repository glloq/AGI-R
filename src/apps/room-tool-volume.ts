/**
 * The chosen room on its storeys (lot PIECES-25, docs/205, model approved by greg on 2026-12-28): one
 * storey, one tall volume or a pile, its number of storeys, and the wall it shares with each room beside
 * it, solid, open or with a door at every storey. In the inspector, and in the view: « Étages − 3 + »
 * over the room, a green « + » on the shared wall wherever an opening can go.
 */
import type { FloorPlan } from '../content/room';
import { roomCeilingY, roomRects } from '../content/room-rects';
import { MAX_STOREYS, type RoomLink } from '../content/rooms-in-view';
import { storeyElevation, storeyLabel, storeyPlan } from '../content/floor-plan-storeys';
import { pileLabel, pileOf, sharedOpenings, volumeOf, type RoomVolume } from '../content/room-pile';
import { el } from './dom';

type Vec3 = readonly [number, number, number];

export interface RoomVolumeHost {
  project(point: Vec3): readonly [number, number];
  setVolume(kind: RoomVolume, count: number): void;
  /** Whether the gestures take the whole pile, or the storey chosen only. */
  setAlone(alone: boolean): void;
  open(side: string, storeys: readonly number[], kind: RoomLink): void;
}

const VOLUMES: readonly (readonly [RoomVolume, string, string])[] = [
  ['one', '1 étage', 'Une pièce sur son étage'],
  ['tall', 'Haute', 'Un seul volume sur plusieurs étages : les pièces de chaque étage donnent dessus'],
  ['pile', 'Empilée', 'La même pièce à chaque étage, avec un sol entre elles'],
];
const LINKS: readonly (readonly [RoomLink, string])[] = [['none', 'Mur'], ['passage', 'Passage'], ['door', 'Porte']];
/** At most this many « + » in the view: a big room has many neighbours. */
const MARKS = 24;
/** Under the bar of the view. */
const TOP_BAR = 62;

export function mountRoomVolume(stage: HTMLElement, host: RoomVolumeHost) {
  const element = el('div', { className: 'room-volume' });
  element.dataset.roomVolume = '';
  // Apart (PIECES-29): what the gestures take in a pile, and the openings onto each room beside, each in its own fold.
  const scope = el('div', { className: 'room-volume' });
  const openings = el('div', { className: 'room-volume' });
  const overlay = el('div', { className: 'room-marks' });
  overlay.dataset.roomMarks = '';
  overlay.hidden = true;
  stage.append(overlay);
  let anchors: { node: HTMLElement; at: Vec3; keep?: boolean }[] = [];
  let frame: number | undefined;
  let shown = '';
  // The counter over the room stays under the pointer while it is clicked again and again, the camera moving back.
  const chip = el('div', { className: 'room-chip', role: 'group' });
  let held = false;
  chip.onpointerenter = () => { held = true; };
  chip.onpointerleave = () => { held = false; };

  const pick = (label: string, title: string, pressed: boolean, click: () => void, data: Record<string, string>) => {
    const node = el('button', { type: 'button', title }, label);
    node.setAttribute('aria-pressed', String(pressed));
    Object.assign(node.dataset, data);
    node.onclick = click;
    return node;
  };
  const row = (label: string, ...children: HTMLElement[]) => el('div', { className: 'room-volume-row', role: 'group', ariaLabel: label }, el('span', {}, label), el('div', { className: 'room-free' }, ...children));

  /** « − 3 + », in the inspector and over the room. */
  function counter(kind: RoomVolume, count: number, most: number, where: 'panel' | 'view') {
    const less = pick('−', 'Un étage de moins', false, () => host.setVolume(count - 1 < 2 ? 'one' : kind, count - 1), { roomFewer: where });
    const more = pick('+', kind === 'tall' ? 'Un étage de plus, d’un seul volume' : 'La même pièce à l’étage du dessus', false, () => host.setVolume(kind === 'tall' ? 'tall' : 'pile', count + 1), { roomMore: where });
    less.disabled = count < 2;
    more.disabled = count >= most;
    less.ariaLabel = 'Un étage de moins';
    more.ariaLabel = 'Un étage de plus';
    const value = el('span', { className: 'room-count' }, String(count));
    value.dataset.roomCount = where;
    return [less, value, more];
  }

  /** The marks follow the camera, whatever moves it. */
  function follow() {
    frame = undefined;
    if (overlay.hidden || !overlay.isConnected) return;
    const box = stage.getBoundingClientRect();
    for (const { node, at, keep } of anchors) {
      if (node === chip && held && chip.style.transform) continue;
      let [x, y] = host.project(at);
      if (keep && Number.isFinite(x)) {
        // The number of storeys stays at hand, against the edge of the view when the room's top is out of it.
        const half = node.offsetWidth / 2 + 8;
        x = Math.min(Math.max(x, box.left + half), box.right - half);
        y = Math.min(Math.max(y, box.top + TOP_BAR), box.bottom - 30);
      }
      const inside = Number.isFinite(x) && x > box.left && x < box.right && y > box.top && y < box.bottom;
      node.style.visibility = inside ? '' : 'hidden';
      if (inside) node.style.transform = `translate(${(x - box.left).toFixed(1)}px, ${(y - box.top).toFixed(1)}px) translate(-50%, -50%)`;
    }
    frame = requestAnimationFrame(follow);
  }

  function hide() {
    overlay.hidden = true;
    held = false;
    if (frame !== undefined) cancelAnimationFrame(frame);
    frame = undefined;
  }

  /** Draws both for the room chosen; `marks`: whether the view shows its own (never while something is dragged). */
  function show(whole: FloorPlan | undefined, id: string | undefined, alone: boolean, marks: boolean) {
    const room = whole?.rooms.find(item => item.id === id);
    if (!whole || !room || room.core) {
      for (const part of [element, scope, openings]) part.replaceChildren();
      shown = '';
      return hide();
    }
    const { kind, count } = volumeOf(whole, room.id);
    const pile = pileOf(whole, room.id);
    const base = whole.rooms.find(item => item.id === pile[0])!;
    const from = base.storey ?? 0;
    const sides = sharedOpenings(whole, room.id);
    const key = JSON.stringify([id, kind, count, alone, marks, sides, room, whole.storeys]);
    if (key !== shown) {
      shown = key;
      const most = MAX_STOREYS - from;
      const names = (storey: number) => (storey ? storeyLabel(whole, storey) : 'RDC');
      element.replaceChildren(
        el('b', {}, 'Volume'),
        el('div', { className: 'room-free', role: 'group', ariaLabel: 'Volume de la pièce' }, ...VOLUMES.map(([value, label, title]) =>
          pick(label, title, value === kind, () => { if (value !== kind) host.setVolume(value, value === 'one' ? 1 : Math.max(2, count)); }, { roomVolumeKind: value }))),
        ...(kind === 'one' ? [] : [row('Étages', ...counter(kind, count, most, 'panel'))]),
      );
      scope.replaceChildren(...(kind === 'pile' ? [row('Agir sur',
          pick('Toute la pile', 'Déplacer, agrandir, habiller ou supprimer prend tous les étages', !alone, () => host.setAlone(false), { roomAlone: 'false' }),
          pick('Cet étage', 'Seul l’étage choisi change ; sa forme changée, il quitte la pile', alone, () => host.setAlone(true), { roomAlone: 'true' }))] : []));
      openings.replaceChildren(...sides.map(side => {
          const box = el('div', { className: 'room-side-openings' }, el('b', {}, `Ouvre sur « ${side.label} »`),
            ...(side.rows.length > 1 ? [row('Partout', ...LINKS.map(([value, label]) => pick(label, `${label} à chaque étage`, side.rows.every(item => item.kind === value), () => host.open(side.id, side.rows.map(item => item.storey), value), { roomOpenAll: value })))] : []),
            ...side.rows.map(item => {
              const line = row(names(item.storey), ...LINKS.map(([value, label]) => pick(label, item.low && value !== 'none' ? `${label} : la pièce la plus basse des deux monte jusque-là` : label, item.kind === value, () => { if (item.kind !== value) host.open(side.id, [item.storey], value); }, { roomOpenKind: value })));
              line.dataset.roomOpenStorey = String(item.storey);
              return line;
            }));
          box.dataset.roomOpenSide = side.id;
          return box;
        }));
      overlay.replaceChildren();
      anchors = [];
      if (marks) {
        const rects = roomRects(base);
        const [cx, cz] = [Math.max(...rects.map(item => item.x + item.width)), rects[0]!.z + rects[0]!.depth / 2];
        const last = whole.rooms.find(item => item.id === pile.at(-1))!;
        chip.ariaLabel = `Étages de « ${pileLabel(base)} »`;
        chip.replaceChildren(el('span', {}, 'Étages'), ...counter(kind, count, most, 'view'));
        overlay.append(chip);
        anchors.push({ node: chip, at: [cx, storeyElevation(whole, last.storey ?? 0) + roomCeilingY(storeyPlan(whole, last.storey ?? 0), last) + 0.7, cz], keep: true });
        for (const { side, item } of sides.flatMap(side => side.rows.map(item => ({ side, item }))).filter(({ item }) => item.kind === 'none').slice(0, MARKS)) {
          const plus = pick('+', `Ouvrir sur « ${side.label} » (${names(item.storey)})`, false, () => host.open(side.id, [item.storey], 'passage'), { roomOpenHere: `${side.id}:${item.storey}` });
          plus.className = 'room-plus';
          plus.ariaLabel = plus.title;
          overlay.append(plus);
          anchors.push({ node: plus, at: [item.at[0], storeyElevation(whole, item.storey) + 1.2, item.at[1]] });
        }
      }
    }
    if (!marks) return hide();
    overlay.hidden = false;
    frame ??= requestAnimationFrame(follow);
  }

  return { element, scope, openings, show };
}
