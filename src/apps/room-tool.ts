/**
 * « Pièces », a tool of « Outils › Architecture » (lot PIECES-1, note 19 of greg, 2026-12-16): the
 * rooms of the floor plan created, reshaped and moved in the 3D view, where the author sees them.
 * Same data (`floorPlan`) and same operations as the plan's window (floor-plan-ops.ts,
 * floor-plan.ts), so the plan keeps showing and editing everything (q. 840: its editing stays until
 * this tool does it all).
 *
 * - « Choisir » : a click on a floor chooses its room; dragging the floor moves the room (its doors,
 *   pillars, lamps go with it), dragging a wall moves that wall (both rooms grow or shrink), dragging
 *   a pillar moves it. Nothing is rebuilt while dragging: an outline shows where it goes; the room is
 *   rebuilt once on release (one step of undo).
 * - « Nouvelle pièce » : a drag on the ground draws a rectangle (the plan's pen: from inside a room
 *   outwards it grows, from outside into it it is notched, wall to wall it is split).
 * - « Pilier » : a click in a room adds a pillar.
 */
import type { Entity, FloorPlan, Room } from '../content/room';
import { floorPlanSchema } from '../content/room';
import { applyFloorPlan, applyRoomTheme, checkFloorPlan, moveRoom, movePillar, moveWall, partitionRoom, roomAt, ROOM_HEIGHTS, ROOM_THEMES, roomHeight, roomRects, wallAt, withRoomHeight, type RoomTheme, type WallRun } from '../content/floor-plan';
import { interpretPartition, interpretStroke, nextId } from '../content/floor-plan-ops';
import { storeyCount, storeyElevation, storeyLabel, storeyPlan, withStorey } from '../content/floor-plan-storeys';
import { hatchProblems } from '../content/floor-plan-hatches';
import { pickHit } from '../runtime/editor-pick';

type Vec3 = readonly [number, number, number];
type Point = readonly [number, number];
type Guide = { readonly points: readonly number[]; readonly color: readonly [number, number, number] };
type Rect = { readonly x: number; readonly z: number; readonly width: number; readonly depth: number };

export interface RoomHost {
  room(): Room | undefined;
  /** Records a room rebuilt from its plan (one step of undo); false when refused (the editor says why). */
  commitPlan(room: Room): boolean;
  ray(x: number, y: number): { origin: readonly number[]; direction: readonly number[] };
  grid(): number;
  guides(segments: readonly Guide[]): void;
  project(point: Vec3): readonly [number, number];
  /** The handles drawn as balls over everything (the Lab's 3D points, lot POINTS-1). */
  handles?(list: readonly { readonly at: Vec3; readonly color: readonly [number, number, number]; readonly size: number }[]): void;
}

export type RoomMode = 'pick' | 'room' | 'partition' | 'pillar' | 'stairs' | 'hatch';

const CHOSEN = [0.95, 0.76, 0.19] as const;
const DRAFT = [0.3, 0.85, 0.55] as const;
const BAD = [0.95, 0.3, 0.25] as const;
const LIFT = 0.03;
const EPS = 1e-6;
const PILLAR = 0.3;
/** Pixels around the chosen room's handle that still grab it. */
const GRAB = 16;
const HANDLE = [0.3, 0.9, 0.55] as const;
const escape = (text: string) => text.replace(/[&<>"]/g, char => `&#${char.charCodeAt(0)};`);
const snapTo = (value: number, step: number) => (step > 0 ? Math.round(value / step) * step : value);
const fixed = (value: number) => Math.round(value * 1000) / 1000;

/** The outline of rectangles at a height: four sides each. */
export function rectOutline(rects: readonly Rect[], y: number, color: Guide['color']): Guide[] {
  return rects.map(item => {
    const [x0, z0, x1, z1] = [item.x, item.z, item.x + item.width, item.z + item.depth];
    return { color, points: [x0, y, z0, x1, y, z0, x1, y, z0, x1, y, z1, x1, y, z1, x0, y, z1, x0, y, z1, x0, y, z0] };
  });
}

/** A new plan only when it adds no problem to the plan's check: else the problem it adds. */
export function checked(before: FloorPlan, after: FloorPlan): { plan: FloorPlan } | { reason: string } {
  const old = new Set(checkFloorPlan({ ...before, stairs: [] }));
  const added = checkFloorPlan({ ...after, stairs: [] }).filter(issue => !old.has(issue));
  return added.length ? { reason: added[0]! } : { plan: after };
}

/** Removes a room of a storey's plan, with its pillars, interior walls and lamps (as the plan's « Suppr »). */
export function removeRoom(plan: FloorPlan, roomId: string): { plan: FloorPlan } | { reason: string } {
  const gone = plan.rooms.find(item => item.id === roomId);
  if (!gone) return { reason: 'Cette pièce n’existe plus.' };
  if (plan.rooms.length < 2) return { reason: 'Un étage garde au moins une pièce.' };
  return { plan: floorPlanSchema.parse({ ...plan, rooms: plan.rooms.filter(item => item !== gone), pillars: plan.pillars.filter(item => roomAt(plan, item.x, item.z) !== gone),
    partitions: plan.partitions.filter(item => partitionRoom(plan, item) !== gone), lamps: plan.lamps.filter(item => roomAt(plan, item.x, item.z) !== gone),
    doors: plan.doors.filter(door => plan.rooms.some(item => item !== gone && roomRects(item).some(part => door.x >= part.x - 0.05 && door.x <= part.x + part.width + 0.05 && door.z >= part.z - 0.05 && door.z <= part.z + part.depth + 0.05))) }) };
}

/**
 * Adds a floor hatch at (x, z) of storey `storey` of the whole plan (lot PIECES-2): down to the
 * storey below; refused on the ground storey, outside a room or over no room.
 */
export function addHatch(plan: FloorPlan, storey: number, x: number, z: number): { plan: FloorPlan; id: string } | { reason: string } {
  if (storey < 1) return { reason: 'Une trappe de sol mène à l’étage du dessous : posez-la à un étage.' };
  const hatches = plan.hatches ?? [];
  const id = nextId('trappe', hatches);
  const next = floorPlanSchema.parse({ ...plan, hatches: [...hatches, { id, storey, x: fixed(x), z: fixed(z) }] });
  const issue = hatchProblems(next).find(item => item.startsWith(`Trappe ${id} `));
  return issue ? { reason: issue } : { plan: next, id };
}

/**
 * Stairs up to the storey above (note 22, as the plan's stairs tool PL-6a): in the room clicked,
 * along its longer side, rising towards its middle, 1 m wide. Refused on the top storey, outside a
 * room, or where the plan's check finds a problem with them.
 */
export function addStairs(whole: FloorPlan, storey: number, storeyOnly: FloorPlan, x: number, z: number): { plan: FloorPlan; id: string } | { reason: string } {
  if (storey + 1 >= storeyCount(whole)) return { reason: 'Escalier : ajoutez d’abord un étage au-dessus (plan 2D, « Ajouter un étage »).' };
  const inside = roomAt(storeyOnly, x, z);
  if (!inside) return { reason: 'Escalier : cliquez dans une pièce.' };
  const alongX = inside.width >= inside.depth;
  const centre = alongX ? inside.x + inside.width / 2 : inside.z + inside.depth / 2;
  const direction = alongX ? (x <= centre ? '+x' : '-x') : (z <= centre ? '+z' : '-z');
  const id = nextId('escalier', [...whole.stairs, ...storeyOnly.stairs]);
  const next = floorPlanSchema.parse({ ...storeyOnly, stairs: [...storeyOnly.stairs, { id, x: fixed(x), z: fixed(z), direction, width: 1, steps: 'human' }] });
  const issue = checkFloorPlan(withStorey(whole, storey, next)).find(problem => problem.startsWith('Escalier'));
  return issue ? { reason: issue } : { plan: next, id };
}

/**
 * An interior wall dragged straight in a room (note 22): along X or Z, whichever the drag follows
 * most. Wall to wall it cuts the room in two (as the plan's walls tool).
 */
export function addPartition(storeyOnly: FloorPlan, from: Point, to: Point): { plan: FloorPlan; id: string; split: boolean } | { reason: string } {
  const end: Point = Math.abs(to[0] - from[0]) >= Math.abs(to[1] - from[1]) ? [to[0], from[1]] : [from[0], to[1]];
  if (Math.hypot(end[0] - from[0], end[1] - from[1]) < 0.3) return { reason: 'Cloison : glissez au moins 30 cm dans une pièce.' };
  const made = interpretPartition(storeyOnly, [from, end]);
  if (made.kind === 'interior') return { plan: made.plan, id: made.id, split: false };
  if (made.kind === 'split') return { plan: made.plan, id: made.id, split: true };
  return { reason: made.kind === 'invalid' ? made.reason : 'Cloison impossible ici.' };
}

/** Adds a square pillar of `size` m at (x, z) of a storey's plan, refused outside a room. */
export function addPillar(plan: FloorPlan, x: number, z: number, size = PILLAR): { plan: FloorPlan; id: string } | { reason: string } {
  if (!roomAt(plan, x, z)) return { reason: 'Un pilier se pose dans une pièce.' };
  const id = nextId('pilier', plan.pillars);
  const made = checked(plan, floorPlanSchema.parse({ ...plan, pillars: [...plan.pillars, { id, x: fixed(x), z: fixed(z), size }] }));
  return 'reason' in made ? made : { plan: made.plan, id };
}

export function mountRoomTool(stage: HTMLElement, host: RoomHost) {
  let open = false;
  let mode: RoomMode = 'pick';
  let selected: string | undefined;
  let storey = 0;
  let message: string | undefined;
  let messageKind: 'error' | 'info' = 'info';
  /** A drag: what it moves, the height of its plane, where it started and where it is now. */
  let drag: { pointer: number; what: 'room' | 'wall' | 'pillar' | 'draw'; id?: string; run?: WallRun; y: number; start: Point; to: Point; moved: boolean } | undefined;

  const element = document.createElement('div');
  element.className = 'room-side';
  element.dataset.roomSide = '';
  element.hidden = true;
  element.innerHTML = `
    <p class="route-equipment-help">Les pièces du niveau dans la vue : cliquez un sol pour choisir sa pièce, glissez le sol pour la déplacer, glissez un mur pour l’avancer ou le reculer, glissez un pilier pour le déplacer.</p>
    <div class="room-free" role="group" aria-label="Action de la souris">
      <button type="button" data-room-mode="pick" title="Choisir, déplacer une pièce, un mur ou un pilier">✥ Choisir</button>
      <button type="button" data-room-mode="room" title="Glisser sur le sol : une pièce (depuis une pièce vers l’extérieur : elle s’agrandit ; d’un mur au mur d’en face : une cloison)">▭ Nouvelle pièce</button>
      <button type="button" data-room-mode="partition" title="Glisser dans une pièce : une cloison droite (d’un mur au mur d’en face : la pièce est coupée en deux)">┃ Cloison</button>
      <button type="button" data-room-mode="pillar" title="Un clic dans une pièce : un pilier de 30 cm">▪ Pilier</button>
      <button type="button" data-room-mode="stairs" title="Un clic dans une pièce : un escalier vers l’étage du dessus">▤ Escalier</button>
      <button type="button" data-room-mode="hatch" title="Un clic dans une pièce d’un étage : une trappe de sol vers la pièce du dessous">⊡ Trappe</button>
    </div>
    <label class="room-storey" data-room-storey-box hidden>Étage <select data-room-storey></select></label>
    <p class="route-message" data-room-message hidden></p>
    <section class="room-chosen" data-room-chosen hidden>
      <h4>Pièce choisie</h4>
      <label>Nom <input type="text" maxlength="40" data-room-name></label>
      <label>Style <select data-room-theme><option value="">—</option>${Object.entries(ROOM_THEMES).map(([key, item]) => `<option value="${key}">${escape(item.label)}</option>`).join('')}</select></label>
      <label>Hauteur <select data-room-height>${ROOM_HEIGHTS.map(value => `<option value="${value}">${String(value).replace('.', ',')} m</option>`).join('')}</select></label>
      <p class="room-size" data-room-size></p>
      <div class="room-free"><button type="button" data-room-remove title="Supprimer la pièce, ses piliers, cloisons et lampes">Supprimer la pièce</button></div>
    </section>
    <section class="route-list"><h4 data-room-title></h4><ul data-room-list></ul></section>
    <section class="route-list" data-room-hatches-box hidden><h4>Trappes vers l’étage du dessous</h4><ul data-room-hatches></ul></section>`;
  const q = <T extends Element>(selector: string) => element.querySelector<T>(selector)!;

  const plan = (): FloorPlan | undefined => {
    const current = host.room()?.floorPlan;
    return current ? floorPlanSchema.parse(current) : undefined;
  };
  const step = () => Math.max(0.05, host.grid());
  const level = () => {
    const whole = plan();
    return whole ? storeyPlan(whole, storey) : undefined;
  };
  const chosenRoom = () => level()?.rooms.find(item => item.id === selected);
  const canvas = () => stage.querySelector('canvas');

  function say(text: string | undefined, kind: 'error' | 'info' = 'error') {
    message = text;
    messageKind = kind;
  }

  /** A storey's plan operation, the room rebuilt and recorded (one step of undo). */
  function edit(make: (storeyOnly: FloorPlan) => { plan: FloorPlan } | { reason: string }): boolean {
    const whole = plan();
    const room = host.room();
    if (!whole || !room) {
      say('Ce niveau n’a pas de plan d’étage : créez-le avec « Nouvelle scène » ou le plan 2D.');
      return false;
    }
    let made: { plan: FloorPlan } | { reason: string };
    try {
      made = make(storeyPlan(whole, storey));
    } catch (error) {
      made = { reason: error instanceof Error ? error.message : String(error) };
    }
    if ('reason' in made) {
      say(made.reason);
      return false;
    }
    try {
      if (!host.commitPlan(applyFloorPlan(room, withStorey(whole, storey, made.plan)))) return false;
    } catch (error) {
      say(error instanceof Error ? error.message : String(error));
      return false;
    }
    return true;
  }

  /** A change of the whole plan (floor hatches join two storeys), the room rebuilt and recorded. */
  function editWhole(make: (whole: FloorPlan) => { plan: FloorPlan } | { reason: string }): boolean {
    const whole = plan();
    const room = host.room();
    if (!whole || !room) return false;
    const made = make(whole);
    if ('reason' in made) {
      say(made.reason);
      return false;
    }
    try {
      return host.commitPlan(applyFloorPlan(room, made.plan));
    } catch (error) {
      say(error instanceof Error ? error.message : String(error));
      return false;
    }
  }

  function ray(x: number, y: number) {
    return host.ray(x, y) as { origin: Vec3; direction: Vec3 };
  }
  /** Where the pointer's ray meets the horizontal plane at `y`. */
  function onPlane(x: number, y: number, height: number): Point | undefined {
    const { origin, direction } = ray(x, y);
    if (Math.abs(direction[1]) < EPS) return undefined;
    const t = (height - origin[1]) / direction[1];
    if (t <= 0) return undefined;
    return [origin[0] + direction[0] * t, origin[2] + direction[2] * t];
  }
  /** The floor, wall or pillar of the plan under the pointer, and the storey it stands on. */
  function hitAt(x: number, y: number): { entity: Entity; point: Vec3; storey: number } | undefined {
    const room = host.room();
    const whole = plan();
    if (!room || !whole) return undefined;
    const { origin, direction } = ray(x, y);
    const parts = room.entities.filter(entity => entity.structure === 'wall' || entity.structure === 'door' || entity.structure === 'lintel' || entity.structure === 'pillar' || entity.structure === 'floor');
    const hit = pickHit({ entities: parts }, origin as [number, number, number], direction as [number, number, number]);
    if (!hit) return undefined;
    let found = 0;
    for (let next = 1; next < storeyCount(whole); next++) if (hit.point[1] >= storeyElevation(whole, next) - 0.01) found = next;
    return { entity: hit.entity, point: hit.point, storey: found };
  }

  /** The chosen room's handle (moved with the drag): at the middle of its main rectangle, 40 cm up. */
  function handleAt(): Vec3 | undefined {
    const whole = plan();
    const room = chosenRoom();
    if (!whole || !room) return undefined;
    const [dx, dz] = drag?.what === 'room' && drag.moved ? delta(drag) : [0, 0];
    return [room.x + room.width / 2 + dx, storeyElevation(whole, storey) + (room.raise ?? 0) + 0.4, room.z + room.depth / 2 + dz];
  }
  function guides() {
    const whole = plan();
    const handle = open ? handleAt() : undefined;
    host.handles?.(handle ? [{ at: handle, color: HANDLE, size: 0.22 }] : []);
    if (!open || !whole) {
      host.guides([]);
      return;
    }
    const sp = storeyPlan(whole, storey);
    const base = storeyElevation(whole, storey) + LIFT;
    const out: Guide[] = [];
    const room = chosenRoom();
    if (drag?.what === 'room' && room && drag.moved) {
      const [dx, dz] = delta(drag);
      out.push(...rectOutline(roomRects(room).map(item => ({ ...item, x: item.x + dx, z: item.z + dz })), base, DRAFT));
    }
    if (room) out.push(...rectOutline(roomRects(room), base, CHOSEN));
    if (drag?.what === 'wall' && drag.run && drag.moved) {
      const line = wallLine(drag);
      const { run } = drag;
      const top = base + roomHeight(sp) - LIFT;
      out.push({ color: DRAFT, points: run.axis === 'x'
        ? [run.from, base, line, run.to, base, line, run.from, top, line, run.to, top, line]
        : [line, base, run.from, line, base, run.to, line, top, run.from, line, top, run.to] });
    }
    if (drag?.what === 'pillar' && drag.moved) {
      const [x, z] = snapped(drag.to);
      out.push(...rectOutline([{ x: x - PILLAR / 2, z: z - PILLAR / 2, width: PILLAR, depth: PILLAR }], drag.y + LIFT, DRAFT));
    }
    if (drag?.what === 'draw' && drag.moved && mode === 'partition') {
      const [a, b] = [snapped(drag.start), snapped(drag.to)];
      const end = Math.abs(b[0] - a[0]) >= Math.abs(b[1] - a[1]) ? [b[0], a[1]] : [a[0], b[1]];
      const top = base + roomHeight(sp) - LIFT;
      out.push({ color: DRAFT, points: [a[0], base + LIFT, a[1], end[0]!, base + LIFT, end[1]!, a[0], top, a[1], end[0]!, top, end[1]!, a[0], base + LIFT, a[1], a[0], top, a[1], end[0]!, base + LIFT, end[1]!, end[0]!, top, end[1]!] });
    } else if (drag?.what === 'draw' && drag.moved) {
      const [a, b] = [snapped(drag.start), snapped(drag.to)];
      const rect = { x: Math.min(a[0], b[0]), z: Math.min(a[1], b[1]), width: Math.abs(b[0] - a[0]), depth: Math.abs(b[1] - a[1]) };
      out.push(...rectOutline([rect], base, rect.width >= 1 - EPS && rect.depth >= 1 - EPS ? DRAFT : BAD));
    }
    host.guides(out);
  }

  const snapped = (point: Point): Point => [fixed(snapTo(point[0], step())), fixed(snapTo(point[1], step()))];
  function delta(current: NonNullable<typeof drag>): Point {
    return [fixed(snapTo(current.to[0] - current.start[0], step())), fixed(snapTo(current.to[1] - current.start[1], step()))];
  }
  function wallLine(current: NonNullable<typeof drag>) {
    const run = current.run!;
    const moved = run.axis === 'x' ? current.to[1] - current.start[1] : current.to[0] - current.start[0];
    return fixed(snapTo(run.line + moved, step()));
  }

  function refresh() {
    if (!open) return;
    const whole = plan();
    for (const button of element.querySelectorAll<HTMLButtonElement>('[data-room-mode]')) button.setAttribute('aria-pressed', String(button.dataset.roomMode === mode));
    const count = whole ? storeyCount(whole) : 1;
    if (storey >= count) storey = 0;
    q<HTMLElement>('[data-room-storey-box]').hidden = count < 2;
    const pick = q<HTMLSelectElement>('[data-room-storey]');
    if (whole && count > 1) {
      pick.innerHTML = Array.from({ length: count }, (_, index) => `<option value="${index}">${escape(storeyLabel(whole, index))}</option>`).join('');
      pick.value = String(storey);
    }
    const note = q<HTMLElement>('[data-room-message]');
    note.hidden = !message;
    note.textContent = message ?? '';
    note.dataset.kind = messageKind;
    const sp = level();
    const room = chosenRoom();
    if (!room) selected = undefined;
    const box = q<HTMLElement>('[data-room-chosen]');
    box.hidden = !room;
    if (room && sp) {
      const name = q<HTMLInputElement>('[data-room-name]');
      if (document.activeElement !== name) name.value = room.label;
      q<HTMLSelectElement>('[data-room-theme]').value = room.theme ?? '';
      const height = q<HTMLSelectElement>('[data-room-height]');
      const value = roomHeight(sp, room);
      if (![...height.options].some(option => Number(option.value) === value)) height.insertAdjacentHTML('beforeend', `<option value="${value}">${String(value).replace('.', ',')} m</option>`);
      height.value = String(value);
      const area = roomRects(room).reduce((sum, item) => sum + item.width * item.depth, 0);
      q<HTMLElement>('[data-room-size]').textContent = `${String(room.width).replace('.', ',')} × ${String(room.depth).replace('.', ',')} m${room.parts?.length ? ` (+ ${room.parts.length} partie(s))` : ''} · ${String(Math.round(area * 10) / 10).replace('.', ',')} m²`;
    }
    const rooms = sp?.rooms ?? [];
    q<HTMLElement>('[data-room-title]').textContent = `Pièces de l’étage (${rooms.length})`;
    const list = q<HTMLUListElement>('[data-room-list]');
    list.innerHTML = whole ? rooms.map(item => `<li><button type="button" class="route-item" data-room-item="${escape(item.id)}" aria-pressed="${item.id === selected}"><span class="route-item-name">${escape(item.label)}<small>${String(item.width).replace('.', ',')} × ${String(item.depth).replace('.', ',')} m</small></span></button></li>`).join('')
      : '<li class="route-empty">Ce niveau n’a pas de plan d’étage.</li>';
    for (const button of list.querySelectorAll<HTMLButtonElement>('[data-room-item]')) button.onclick = () => {
      selected = button.dataset.roomItem;
      say(undefined);
      refresh();
    };
    // The floor hatches of the plan (PIECES-2), each with its way out.
    const hatches = whole?.hatches ?? [];
    q<HTMLElement>('[data-room-hatches-box]').hidden = !hatches.length;
    const hatchList = q<HTMLUListElement>('[data-room-hatches]');
    hatchList.innerHTML = hatches.map(item => `<li class="room-hatch"><span>${escape(item.id)} <small>${escape(storeyLabel(whole!, item.storey))} · ${String(item.x).replace('.', ',')} ; ${String(item.z).replace('.', ',')}</small></span> <button type="button" data-room-hatch-remove="${escape(item.id)}" title="Retirer la trappe">Retirer</button></li>`).join('');
    for (const button of hatchList.querySelectorAll<HTMLButtonElement>('[data-room-hatch-remove]')) button.onclick = () => {
      const id = button.dataset.roomHatchRemove;
      if (editWhole(whole => ({ plan: floorPlanSchema.parse({ ...whole, hatches: (whole.hatches ?? []).filter(item => item.id !== id) }) }))) say('Trappe retirée (Ctrl+Z pour revenir).', 'info');
      refresh();
    };
    const view = canvas();
    if (view) {
      view.dataset.roomTool = open ? mode : '';
      view.dataset.roomSelected = selected ?? '';
      // The storey's rooms for tests: « id x z largeur profondeur » (main rectangle).
      view.dataset.roomBoxes = open ? rooms.map(item => `${item.id} ${item.x} ${item.z} ${item.width} ${item.depth}`).join(';') : '';
      view.dataset.roomPillars = open ? (sp?.pillars ?? []).map(item => `${item.id} ${item.x} ${item.z}`).join(';') : '';
      view.dataset.roomPartitions = open ? (sp?.partitions ?? []).map(item => item.id).join(';') : '';
      view.dataset.roomStairs = open ? (whole?.stairs ?? []).map(item => `${item.id} ${item.storey ?? 0}`).join(';') : '';
      view.dataset.roomHatches = open ? (whole?.hatches ?? []).map(item => `${item.id} ${item.storey} ${item.x} ${item.z}`).join(';') : '';
    }
    guides();
  }

  for (const button of element.querySelectorAll<HTMLButtonElement>('[data-room-mode]')) button.onclick = () => {
    mode = button.dataset.roomMode as RoomMode;
    say(mode === 'room' ? 'Glissez sur le sol de la vue : le rectangle devient une pièce (au moins 1 m de côté).' : mode === 'pillar' ? 'Cliquez dans une pièce : un pilier s’y pose.'
      : mode === 'hatch' ? 'Cliquez dans une pièce d’un étage : une trappe s’y pose, elle s’ouvre quand R-01 reste dessus et le laisse tomber dans la pièce du dessous.'
        : mode === 'partition' ? 'Glissez dans une pièce : une cloison droite ; d’un mur au mur d’en face, la pièce est coupée en deux.'
          : mode === 'stairs' ? 'Cliquez dans une pièce : un escalier y monte vers l’étage du dessus (le plan 2D le tourne et le règle).' : undefined, 'info');
    refresh();
  };
  q<HTMLSelectElement>('[data-room-storey]').onchange = event => {
    storey = Number((event.target as HTMLSelectElement).value);
    selected = undefined;
    refresh();
  };
  q<HTMLInputElement>('[data-room-name]').onchange = event => {
    const label = (event.target as HTMLInputElement).value.trim().slice(0, 40);
    const id = selected;
    if (!label || !id) return refresh();
    edit(sp => ({ plan: floorPlanSchema.parse({ ...sp, rooms: sp.rooms.map(item => item.id === id ? { ...item, label } : item) }) }));
    refresh();
  };
  q<HTMLSelectElement>('[data-room-theme]').onchange = event => {
    const theme = (event.target as HTMLSelectElement).value as RoomTheme | '';
    const id = selected;
    if (theme && id) edit(sp => ({ plan: applyRoomTheme(sp, id, theme) }));
    refresh();
  };
  q<HTMLSelectElement>('[data-room-height]').onchange = event => {
    const value = Number((event.target as HTMLSelectElement).value);
    const id = selected;
    if (id) edit(sp => checked(sp, floorPlanSchema.parse({ ...sp, rooms: sp.rooms.map(item => item.id === id ? withRoomHeight(sp, item, value) : item) })));
    refresh();
  };
  q<HTMLButtonElement>('[data-room-remove]').onclick = () => {
    const id = selected;
    if (!id) return;
    if (edit(sp => removeRoom(sp, id))) {
      selected = undefined;
      say('Pièce supprimée (Ctrl+Z pour revenir).', 'info');
    }
    refresh();
  };

  /** Ends a drag: the change is made once, the room rebuilt (one step of undo). */
  function finish(done: NonNullable<typeof drag>) {
    if (done.what === 'draw' && mode === 'partition') {
      const [a, b] = [snapped(done.start), snapped(done.to)];
      let split = false;
      if (edit(sp => {
        const made = addPartition(sp, a, b);
        if ('plan' in made) split = made.split;
        return made;
      })) say(split ? 'Pièce coupée en deux par la cloison.' : 'Cloison posée : elle se règle et se déplace dans le plan 2D.', 'info');
      return;
    }
    if (done.what === 'draw') {
      const [a, b] = [done.start, done.to];
      const result = (sp: FloorPlan) => interpretStroke(sp, a, b, { step: step(), reach: 0.3, click: 0.3, opening: 'passage', width: 0.9 });
      const sp = level();
      if (!sp) return;
      const made = result(sp);
      if (made.kind === 'invalid') return say(made.reason);
      if (made.kind !== 'room' && made.kind !== 'grow' && made.kind !== 'notch' && made.kind !== 'partition') return say('Glissez un rectangle d’au moins 1 m sur le sol.');
      if (edit(() => ({ plan: made.plan }))) {
        selected = made.kind === 'room' || made.kind === 'partition' ? made.id : made.room;
        const words = { room: 'Pièce créée', grow: 'Pièce agrandie', notch: 'Pièce entaillée', partition: 'Pièce coupée en deux' } as const;
        say(`${words[made.kind]} : réglez-la ci-dessous, ou tracez la suivante.`, 'info');
      }
      return;
    }
    if (!done.moved) return;
    if (done.what === 'room' && done.id) {
      const [dx, dz] = delta(done);
      if (Math.abs(dx) < EPS && Math.abs(dz) < EPS) return;
      const id = done.id;
      if (edit(sp => {
        const room = sp.rooms.find(item => item.id === id);
        if (!room) return { reason: 'Cette pièce n’existe plus.' };
        return checked(sp, moveRoom(sp, id, room.x + dx, room.z + dz));
      })) say('Pièce déplacée avec ses portes, piliers et lampes.', 'info');
    } else if (done.what === 'wall' && done.run) {
      const line = wallLine(done);
      const run = done.run;
      if (Math.abs(line - run.line) < EPS) return;
      if (edit(sp => checked(sp, moveWall(sp, run, line)))) say('Mur déplacé : les deux côtés suivent.', 'info');
    } else if (done.what === 'pillar' && done.id) {
      const [x, z] = snapped(done.to);
      const id = done.id;
      edit(sp => roomAt(sp, x, z) ? checked(sp, movePillar(sp, id, x, z)) : { reason: 'Un pilier reste dans une pièce.' });
    }
  }

  return {
    element,
    setOpen(value: boolean) {
      if (open === value) return;
      open = value;
      element.hidden = !value;
      drag = undefined;
      if (!value) {
        host.guides([]);
        host.handles?.([]);
        const view = canvas();
        if (view) view.dataset.roomTool = '';
      }
      refresh();
    },
    get open() { return open; },
    get mode() { return mode; },
    get selected() { return selected; },
    roomChanged() { refresh(); },
    pointerDown(event: PointerEvent): boolean {
      if (!open || event.button !== 0 || !(event.target instanceof HTMLCanvasElement) || event.altKey || event.shiftKey || event.ctrlKey) return false;
      const whole = plan();
      if (!whole) {
        say('Ce niveau n’a pas de plan d’étage : créez-le avec « Nouvelle scène » ou le plan 2D.');
        refresh();
        return true;
      }
      const start = (what: NonNullable<typeof drag>['what'], at: Point, y: number, extra: Partial<NonNullable<typeof drag>> = {}) => {
        drag = { pointer: event.pointerId, what, y, start: at, to: at, moved: false, ...extra };
        (event.target as HTMLCanvasElement).setPointerCapture?.(event.pointerId);
      };
      if (mode === 'room' || mode === 'pillar' || mode === 'hatch' || mode === 'partition' || mode === 'stairs') {
        const hit = hitAt(event.clientX, event.clientY);
        if (hit) storey = hit.storey;
        const y = storeyElevation(whole, storey);
        const at = onPlane(event.clientX, event.clientY, y);
        if (!at) return true;
        if (mode === 'hatch') {
          const [x, z] = snapped(at);
          const level = storey;
          if (editWhole(whole => addHatch(whole, level, x, z))) say('Trappe posée : R-01 qui reste 1 s dessus tombe à l’étage du dessous.', 'info');
          refresh();
          return true;
        }
        if (mode === 'stairs') {
          const [x, z] = [fixed(snapTo(at[0], step() / 2)), fixed(snapTo(at[1], step() / 2))];
          const level = storey;
          const all = whole;
          if (edit(sp => addStairs(all, level, sp, x, z))) say('Escalier posé : il monte à l’étage du dessus.', 'info');
          refresh();
          return true;
        }
        if (mode === 'pillar') {
          const [x, z] = snapped(at);
          if (edit(sp => addPillar(sp, x, z))) say('Pilier posé : glissez-le avec « Choisir ».', 'info');
          refresh();
          return true;
        }
        start('draw', at, y);
        say(undefined);
        refresh();
        return true;
      }
      // The chosen room's handle first: it shows over the walls that hide its floor.
      const handle = handleAt();
      if (handle && selected) {
        const [sx, sy] = host.project(handle);
        if (Math.hypot(sx - event.clientX, sy - event.clientY) <= GRAB) {
          const at = onPlane(event.clientX, event.clientY, handle[1]);
          if (at) {
            start('room', at, handle[1], { id: selected });
            refresh();
            return true;
          }
        }
      }
      const hit = hitAt(event.clientX, event.clientY);
      if (!hit) {
        selected = undefined;
        say(undefined);
        refresh();
        return false;
      }
      storey = hit.storey;
      const sp = storeyPlan(whole, storey);
      const at: Point = [hit.point[0], hit.point[2]];
      if (hit.entity.structure === 'pillar') {
        const id = hit.entity.id.replace(/^plan-pillar-/, '');
        if (sp.pillars.some(item => item.id === id)) {
          start('pillar', at, hit.point[1], { id });
          refresh();
          return true;
        }
      }
      if (hit.entity.structure === 'wall' || hit.entity.structure === 'door' || hit.entity.structure === 'lintel') {
        const run = wallAt(sp, at[0], at[1], 0.35);
        if (run) {
          start('wall', at, hit.point[1], { run });
          say('Glissez pour avancer ou reculer ce mur.', 'info');
          refresh();
          return true;
        }
      }
      const room = roomAt(sp, at[0], at[1]);
      if (!room) {
        selected = undefined;
        refresh();
        return false;
      }
      selected = room.id;
      start('room', at, hit.point[1], { id: room.id });
      say(undefined);
      refresh();
      return true;
    },
    pointerMove(event: PointerEvent): boolean {
      if (!drag || event.pointerId !== drag.pointer) return false;
      const at = onPlane(event.clientX, event.clientY, drag.y);
      if (at) {
        drag.to = at;
        if (Math.hypot(at[0] - drag.start[0], at[1] - drag.start[1]) > Math.min(0.1, step() / 2)) drag.moved = true;
      }
      guides();
      return true;
    },
    pointerUp(event: PointerEvent, keep: boolean): boolean {
      if (!drag || event.pointerId !== drag.pointer) return false;
      const done = drag;
      drag = undefined;
      if (keep) finish(done);
      refresh();
      return true;
    },
    keyDown(event: KeyboardEvent): boolean {
      if (!open) return false;
      if (event.key === 'Escape' && (drag || mode !== 'pick' || selected)) {
        if (drag) drag = undefined;
        else if (mode !== 'pick') mode = 'pick';
        else selected = undefined;
        say(undefined);
        refresh();
        return true;
      }
      return false;
    },
    /** For tests: chooses a room by its id. */
    choose(id: string | undefined) {
      selected = id;
      refresh();
    },
  };
}
