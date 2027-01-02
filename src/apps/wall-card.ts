/**
 * The card of a wall (PIECES-27, docs/253), the same in the « Pièces » tool and in the inspector: how
 * it opens, the covering of each of its sides, its skirting boards, the foot of the wall, its place.
 * Before, half of it showed in the tool and the other half only outside of it.
 */
import type { FloorPlan, Room } from '../content/room';
import { OPENING_DEFAULTS, type WallRun } from '../content/floor-plan';
import { openingCommanded, OPENING_NEEDS_LEAF } from '../content/plan-openings';
import { openPan, panKind, panRooms, setPan, type PanOpening, type WallPan } from '../content/wall-pans';
import { ownFinish, ownWalls, roomWallAt, withoutWallFinishes, withWallFinish } from '../content/wall-finishes';
import { skirtingFields, skirtingText } from './skirting-fields';
import { surfacePresetPicker } from './surface-preset-picker';
import { wallBaseFields, wallBaseText } from './wall-base-fields';
import { el } from './dom';

type PlanRoom = FloorPlan['rooms'][number];
export type WallScope = 'pan' | 'line';

export interface WallCardHost {
  level(): Room | undefined;
  /** Changes the storey's plan (one step of undo); false when refused. */
  edit(make: (storeyOnly: FloorPlan) => { plan: FloorPlan } | { reason: string }, done: string): boolean;
  /** Changes a room the wall bounds. */
  editRoom(id: string, make: (room: PlanRoom) => PlanRoom, done: string): boolean;
  place(wall: WallRun, line: number): void;
  remove(pan: WallPan): void;
  /** Shows the settings of an opening. */
  choose(door: string): void;
  /** Said, not done. */
  refuse(reason: string): void;
  setScope(scope: WallScope): void;
  setSide(room: string): void;
}
export interface WallShown {
  readonly run: WallRun;
  readonly pan: WallPan;
  readonly scope: WallScope;
  /** Where the author clicked along the wall: a new opening goes there. */
  readonly along: number;
  /** The room whose side is set. */
  readonly side: string | undefined;
}

const metres = (value: number) => String(Math.round(value * 100) / 100).replace('.', ',');
/** The folds the author left open, from one wall to the next. */
const opened = new Set<string>();

/** « Bureau 2 / Couloir », or « Bureau 2, mur extérieur ». */
export const wallName = (pan: WallPan) => {
  const rooms = panRooms(pan);
  return rooms.length > 1 ? rooms.map(room => room.label).join(' / ') : `${rooms[0]?.label ?? ''}, mur extérieur`;
};

const WALL_NAMES = { north: 'nord', south: 'sud', west: 'ouest', east: 'est' } as const;

/** Under the covering of a room's walls: how many keep their own, and the way back (nothing when none does). */
export function ownWallsNote(room: PlanRoom, edit: (make: (room: PlanRoom) => PlanRoom, done: string) => void): HTMLElement[] {
  const count = ownWalls(room);
  if (!count) return [];
  const all = el('button', { type: 'button', className: 'link-button', title: 'Retirer le revêtement propre à ces murs' }, 'Tous comme la pièce');
  all.dataset.wallFinishReset = room.id;
  all.onclick = () => edit(withoutWallFinishes, 'Tous les murs ont le revêtement de la pièce');
  return [el('p', { className: 'hint' }, count > 1 ? `${count} murs gardent leur propre revêtement. ` : 'Un mur garde son propre revêtement. ', all)];
}

/** An opening added to the pan, said; the same for the card and the « + » of the view. */
export function addToPan(host: Pick<WallCardHost, 'edit'>, shown: Pick<WallShown, 'pan' | 'along'>, kind: PanOpening) {
  const outside = panRooms(shown.pan).length < 2;
  return host.edit(plan => openPan(plan, shown.pan, shown.along, kind), outside ? 'Porte fermée posée : aucune pièce derrière ce mur' : kind === 'door' ? 'Porte posée dans le mur' : 'Passage ouvert dans le mur');
}

export function wallCard(host: WallCardHost, shown: WallShown): HTMLElement {
  const { run, pan, scope } = shown;
  const rooms = panRooms(pan);
  const root = el('div', { className: 'wall-card' });
  root.dataset.wallCard = `${pan.axis} ${pan.line} ${pan.from} ${pan.to}`;
  const pick = (label: string, title: string, pressed: boolean | undefined, data: Record<string, string>, click: () => void) => {
    const node = el('button', { type: 'button', title }, label);
    if (pressed !== undefined) node.setAttribute('aria-pressed', String(pressed));
    Object.assign(node.dataset, data);
    node.onclick = click;
    return node;
  };
  const row = (label: string, ...children: HTMLElement[]) => el('div', { className: 'wall-card-row', role: 'group', ariaLabel: label }, ...children);
  const fold = (key: string, title: string, state: string, data: Record<string, string>, ...children: HTMLElement[]) => {
    const box = el('details', { className: 'plan-room-light', open: opened.has(key) }, el('summary', {}, `${title} `, el('small', {}, state)), ...children);
    Object.assign(box.dataset, data);
    box.ontoggle = () => { if (box.isConnected) { if (box.open) opened.add(key); else opened.delete(key); } };
    return box;
  };

  // What the card acts on, when the line goes past the wall of this room.
  const [own, whole] = [pan.to - pan.from, run.to - run.from];
  if (whole - own > 0.01) root.append(el('b', {}, 'Déplacer'), row('Déplacer',
    pick(`Ce pan · ${metres(own)} m`, 'Seul ce mur bouge : les pièces d’à côté gardent le leur', scope === 'pan', { wallScope: 'pan' }, () => host.setScope('pan')),
    pick(`Toute la ligne · ${metres(whole)} m`, 'Tout le mur droit bouge, avec chaque pièce qu’il longe (Maj pendant le glisser)', scope === 'line', { wallScope: 'line' }, () => host.setScope('line'))));

  // How it opens.
  const kind = panKind(pan);
  const outside = rooms.length < 2;
  const set = (next: 'none' | PanOpening) => {
    if (next === kind) return;
    const level = host.level();
    if (next !== 'door' && level && pan.doors.some(door => openingCommanded(level, door.id))) return host.refuse(OPENING_NEEDS_LEAF);
    if (!pan.doors.length && next !== 'none') return void addToPan(host, shown, next);
    host.edit(plan => setPan(plan, pan, next, shown.along), next === 'none' ? 'Mur plein' : next === 'door' ? 'Porte dans ce mur' : 'Passage dans ce mur');
  };
  root.append(el('b', {}, 'Ouverture'), row('Ouverture',
    pick('Mur plein', 'Aucune ouverture dans ce mur', kind === 'none', { wallOpen: 'none' }, () => set('none')),
    ...(outside ? [] : [pick('Passage', 'Une ouverture libre, là où vous avez cliqué', kind === 'passage', { wallOpen: 'passage' }, () => set('passage'))]),
    pick(outside ? 'Porte fermée' : 'Porte', outside ? 'Aucune pièce derrière ce mur : la porte reste fermée' : 'Une porte battante, là où vous avez cliqué', kind === 'door', { wallOpen: 'door' }, () => set('door'))));
  for (const door of pan.doors) {
    const item = pick(`${OPENING_DEFAULTS[door.kind].label} · ${metres(door.width)} m`, 'Modèle, largeur, hauteur, encadrement, suppression', undefined, { wallDoor: door.id }, () => host.choose(door.id));
    item.append(el('small', {}, 'Régler ›'));
    item.className = 'wall-card-door';
    root.append(item);
  }
  if (pan.doors.length) {
    const more = pick('+ Autre ouverture', 'Une ouverture de plus dans ce mur', undefined, { wallOpenMore: '' }, () => addToPan(host, shown, kind === 'door' || outside ? 'door' : 'passage'));
    more.className = 'link-button';
    root.append(more);
  }

  // Its covering, on each side: the room's, or its own (PIECES-32).
  const side = rooms.find(room => room.id === shown.side) ?? rooms[0];
  if (side) {
    root.append(el('b', {}, 'Revêtement'));
    if (rooms.length > 1) root.append(row('Côté du mur', ...rooms.map(room => pick(`Côté « ${room.label} »`, `Régler ce mur vu de « ${room.label} »`, room === side, { wallSide: room.id }, () => host.setSide(room.id)))));
    const level = { room: () => host.level() };
    const after = side.id === pan.after?.id;
    const wall = roomWallAt(side, pan.axis === 'x' ? (after ? 'north' : 'south') : after ? 'west' : 'east', pan.line);
    const own = wall && ownFinish(side, wall);
    const others = ownWalls(side);
    if (wall) root.append(row('Revêtement pour',
      pick('Toute la pièce', own ? 'Ce mur reprend le revêtement des autres murs de la pièce' : 'Le revêtement choisi va sur les murs de la pièce', !own, { wallFinish: 'room' }, () => {
        if (own) host.editRoom(side.id, room => withWallFinish(room, wall, undefined), 'Ce mur reprend le revêtement de la pièce');
      }),
      pick('Ce mur seul', 'Ce mur garde son propre revêtement, de ce côté ; les autres murs ne changent pas', Boolean(own), { wallFinish: 'own' }, () => {
        if (!own) host.editRoom(side.id, room => withWallFinish(room, wall, room.walls), 'Ce mur a son propre revêtement : choisissez-le');
      })));
    root.append(
      el('p', { className: 'hint' }, own ? `Seulement le mur ${WALL_NAMES[wall!.side]} de « ${side.label} », de ce côté.` : `Sur ${others ? 'les autres' : 'tous les'} murs de « ${side.label} ».`),
      surfacePresetPicker('walls', own ?? side.walls, next => host.editRoom(side.id, room => {
        if (own) return withWallFinish(room, wall!, next);
        const custom = { ...room, walls: next };
        delete custom.theme;
        return custom;
      }, own ? 'Revêtement de ce mur changé' : 'Murs de la pièce changés'), level),
      ...(own ? [] : ownWallsNote(side, (make, done) => host.editRoom(side.id, make, done))),
      fold('skirting', 'Plinthes', skirtingText(side), { planRoomSkirtings: side.id }, skirtingFields(side, (make, done) => {
        opened.add('skirting');
        host.editRoom(side.id, make, done);
      }, level)),
      fold('base', 'Bas de mur', wallBaseText(side), { planRoomWallBases: side.id }, wallBaseFields(side, (make, done) => {
        opened.add('base');
        host.editRoom(side.id, make, done);
      }, level)));
  }

  const line = el('input', { type: 'number', step: '0.05', value: String(Math.round(run.line * 1000) / 1000), ariaLabel: 'Position du mur (m)' });
  line.dataset.roomWallLine = '';
  line.onchange = () => {
    const value = Number(line.value.replace(',', '.'));
    if (Number.isFinite(value) && line.value.trim()) host.place(scope === 'pan' ? pan : run, value);
  };
  const axis = run.axis === 'x' ? 'z' : 'x';
  root.append(fold('place', 'Position', `${axis} ${metres(run.line)} m`, { wallPlace: '' }, el('label', {}, `Ligne ${axis} (m) `, line), el('p', { className: 'hint' }, 'Avec l’outil Pièces, le mur se glisse aussi dans la vue.')));
  const remove = pick(outside ? 'Supprimer le mur' : 'Supprimer le mur : réunir les 2 pièces', outside ? 'Un mur extérieur reste : glissez-le pour changer la pièce' : `« ${rooms[0]!.label} » et « ${rooms[1]!.label} » n’en font plus qu’une (Suppr)`, undefined, { roomWallRemove: '' }, () => host.remove(pan));
  remove.disabled = outside;
  root.append(remove);
  return root;
}
