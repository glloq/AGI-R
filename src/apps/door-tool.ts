/**
 * « Portes et trappes » (lot AC-3, docs/93): the first tool of « Outils ». The author picks, in
 * pictures, the size (an opening for people or a low passage for R-01), the look and how it opens,
 * then clicks a wall in the 3D view: the opening is added to the floor plan there (the same rule as
 * the plan's pen), the room rebuilt at once, the new door chosen in the inspector. An opening already
 * there is chosen by a click and taken elsewhere by a drag, on any storey (PIECES-24).
 */
import type { Entity, FloorPlan, Room } from '../content/room';
import { parsedPlan } from '../content/parsed-plan';
import { DOOR_LOOK_SPECS } from '../content/floor-plan-data';
import { rebuiltByPlan, doorBase, doorRooms, planSegments, leadsNowhere, restyleDoor, DOOR_MOTION_LABELS, doorLook, doorMotion, OPENING_DEFAULTS, type OpeningKind } from '../content/floor-plan';
import { interpretStroke } from '../content/floor-plan-ops';
import { storeyCount, storeyElevation, storeyLabel, storeyPlan, withStorey } from '../content/floor-plan-storeys';
import { withFloorPlan } from '../content/plan-from-shell';
import { moveOpening } from '../content/room-stack';
import { openingPart, openingThrough, planDoorOf, withoutOpening } from '../content/plan-openings';
import { surfaceHit } from '../content/tube-route';
import { pickHit } from '../runtime/editor-pick';
import { spotWords, wallGlow, wallSpot, type WallSpot } from '../content/duct-walls';
import type { FloorLineHost } from './floor-line-tool';
import type { DoorPick } from './plan/door-picker';
import { doorTabs } from './plan/door-tabs';
import { windowPicker, type WindowChoice } from './plan/window-picker';
import { DEFAULT_VIEW, DEFAULT_WINDOW, isWindow, SILL, sillOf, WINDOW_LOOK_SPECS, WINDOW_VIEW_SPECS, windowLook } from '../content/windows';
import { roomCeilingY, roomFloorY } from '../content/room-rects';

type Guide = Parameters<FloorLineHost['guides']>[0][number];

export interface DoorHost {
  /** Says a refusal over the view too, where the author is clicking (docs/190). */
  refused?(text: string): void;
  room(): Room | undefined;
  /** Records a room rebuilt from its plan (one step of undo); false when refused (the editor says why). */
  commitPlan(room: Room): boolean;
  ray(x: number, y: number): { origin: readonly number[]; direction: readonly number[] };
  grid(): number;
  /** Chooses an object in the view and the inspector. */
  select?(id: string): void;
  /** Lines drawn over the view: where the opening dragged would go. */
  guides?(segments: readonly Guide[]): void;
  /** Whether the view draws this object: what its controls hide or cut away lets the click through (PORTES-2). */
  shown?(id: string): boolean;
  /** Whether the storey at that height is shown (« Étage seul »). */
  inSight?(y: number): boolean;
}

type Vec3 = [number, number, number];
const escape = (text: string) => text.replace(/[&<>"]/g, char => `&#${char.charCodeAt(0)};`);

/** The words of a door of the plan in the list: its kind, look and motion. */
function doorWords(door: FloorPlan['doors'][number], nowhere: boolean): string {
  const kind = OPENING_DEFAULTS[door.kind].label;
  if (isWindow(door)) return `${WINDOW_LOOK_SPECS[windowLook(door)].label}${nowhere ? ` · vue : ${WINDOW_VIEW_SPECS[door.view ?? DEFAULT_VIEW].label.toLowerCase()}` : ' · entre deux pièces'}`;
  if (door.kind !== 'door' && door.kind !== 'sliding') return kind;
  // Nothing behind its wall: it never opens, whatever it asks for (docs/200).
  if (nowhere) return `${kind} · condamnée`;
  return `${kind} · ${DOOR_MOTION_LABELS[doorMotion(door, doorLook(door, false))].toLowerCase()}${door.auto ? ', automatique' : ', sur signal'}`;
}

/** `windows`: the « Fenêtres » tool (docs/259), the same gestures on the same walls: what is posed has a height too. */
export function mountDoorTool(stage: HTMLElement, host: DoorHost, windows = false) {
  let open = false;
  let pick: DoorPick = { kind: 'door', motion: 'swing' };
  /** An opening chosen that nothing stands for in the view (an arch): the pictures change it. */
  let chosen: string | undefined;
  /** The next window: what it is made of, its view, its glass. */
  let pane: WindowChoice = { pane: DEFAULT_WINDOW, view: DEFAULT_VIEW, tint: '' };
  let message: string | undefined;
  let messageKind: 'error' | 'info' = 'info';
  /** An opening held since the press: a drag takes it elsewhere on the walls. */
  let drag: { readonly pointer: number; readonly id: string; readonly from: readonly [number, number]; moved: boolean } | undefined;

  const element = document.createElement('div');
  element.className = 'door-side';
  if (windows) element.dataset.windowSide = '';
  else element.dataset.doorSide = '';
  element.hidden = true;
  element.innerHTML = `
    <p class="route-equipment-help" title="${windows ? 'Entre deux pièces, on voit l’autre ; sur un mur extérieur, on voit la vue choisie' : 'Une famille, puis un modèle : chaque modèle ne s’ouvre que comme il se doit'}">${windows ? 'Choisissez un modèle, puis cliquez sur un mur dans la vue, à la hauteur voulue. Glissez une fenêtre pour la déplacer.' : 'Choisissez un modèle, puis cliquez sur un mur dans la vue, à la hauteur de l’étage voulu. Glissez une ouverture pour la déplacer.'}</p>
    <div data-door-tool-picker></div>
    <p class="route-message" data-door-tool-message hidden></p>
    <section class="route-list"><h4 data-door-tool-title></h4><ul data-door-tool-list></ul></section>`;
  // Built on the first opening: its pictures are rendered then, not with the catalogue's (OP-11).
  let picker: ReturnType<typeof doorTabs> | undefined;
  let panes: ReturnType<typeof windowPicker> | undefined;
  function ensurePicker() {
    if (picker || panes) return;
    if (windows) {
      panes = windowPicker(next => {
        pane = next;
        say('Cliquez sur un mur dans la vue pour poser cette fenêtre.', 'info');
        refresh();
      });
      element.querySelector('[data-door-tool-picker]')!.append(panes.element);
      return;
    }
    picker = doorTabs(next => {
      pick = next;
      if (chosen) {
        if (change(all => restyleDoor(all, chosen!, next), 'Ouverture changée (Ctrl+Z pour revenir).')) return choose(chosen);
        // Refused: the reason stays said, the pictures show the opening as it is.
        const door = plan()?.doors.find(item => item.id === chosen);
        if (door) {
          pick = { kind: door.kind, look: door.look };
          picker!.set(pick, leadsNowhere(plan()!, door));
          return refresh();
        }
      }
      chosen = undefined;
      say('Cliquez sur un mur dans la vue pour poser cette ouverture.', 'info');
      refresh();
    }, { label: 'Familles de portes' });
    picker.set(pick, undefined);
    element.querySelector('[data-door-tool-picker]')!.append(picker.element);
  }

  const plan = (): FloorPlan | undefined => {
    const current = host.room()?.floorPlan;
    return current ? parsedPlan(current) : undefined;
  };

  function say(text: string | undefined, kind: 'error' | 'info' = 'error') {
    message = text;
    messageKind = kind;
    if (text && kind === 'error') host.refused?.(text);
  }

  /** The plan changed in one step of undo; false when refused (the reason is said). */
  function change(make: (whole: FloorPlan) => FloorPlan, done: string): boolean {
    const whole = plan();
    const room = host.room();
    if (!whole || !room) return false;
    try {
      if (!host.commitPlan(rebuiltByPlan(room, make(whole)))) return false;
      say(done, 'info');
      return true;
    } catch (error) {
      say(error instanceof Error ? error.message : String(error));
      return false;
    }
  }

  /** An opening chosen (PIECES-21): its settings in the inspector, or, for an arch, the pictures above. */
  function choose(id: string) {
    const part = openingPart(host.room()?.entities ?? [], id);
    chosen = part ? undefined : id;
    if (part) host.select?.(part);
    else {
      const whole = plan();
      const door = whole?.doors.find(item => item.id === id);
      if (whole && door) picker?.set({ kind: door.kind, look: door.look }, leadsNowhere(whole, door));
      say(`${whole && door ? `${OPENING_DEFAULTS[door.kind].label} · ${doorRooms(whole, door)}` : 'Ouverture'} : un modèle ci-dessus la remplace, ✕ la supprime.`, 'info');
    }
    refresh();
  }

  function refresh() {
    if (!open) return;
    const note = element.querySelector<HTMLElement>('[data-door-tool-message]')!;
    note.hidden = !message;
    note.textContent = message ?? '';
    note.dataset.kind = messageKind;
    const whole = plan();
    const doors = (whole?.doors ?? []).filter(door => isWindow(door) === windows);
    const names = new Map(doors.map(door => [door.id, doorRooms(whole!, door)]));
    const name = (id: string) => escape(names.get(id)!);
    element.querySelector('[data-door-tool-title]')!.textContent = `${windows ? 'Fenêtres' : 'Portes et ouvertures'} du niveau (${doors.length})`;
    const list = element.querySelector<HTMLUListElement>('[data-door-tool-list]')!;
    list.innerHTML = doors.length ? doors.map(door => `<li${door.id === chosen ? ' aria-current="true"' : ''}><button type="button" class="route-item" data-door-tool-item="${escape(door.id)}" title="Choisir « ${name(door.id)} » dans la vue"><span class="route-item-name">${name(door.id)}<small>${escape(doorWords(door, leadsNowhere(whole!, door)))}</small></span></button><button type="button" class="route-item-remove" data-door-tool-remove="${escape(door.id)}" title="Supprimer « ${name(door.id)} » : le mur redevient plein" aria-label="Supprimer ${name(door.id)}">✕</button></li>`).join('')
      : '<li class="route-empty">Aucune encore : cliquez sur un mur.</li>';
    for (const button of list.querySelectorAll<HTMLButtonElement>('[data-door-tool-item]')) {
      button.onclick = () => choose(button.dataset.doorToolItem!);
    }
    for (const button of list.querySelectorAll<HTMLButtonElement>('[data-door-tool-remove]')) {
      button.onclick = () => {
        const id = button.dataset.doorToolRemove!;
        if (change(whole => withoutOpening(whole, id), `${windows ? 'Fenêtre' : 'Ouverture'} supprimée : le mur est plein (Ctrl+Z pour revenir).`) && chosen === id) chosen = undefined;
        refresh();
      };
    }
  }

  /** The walls and openings the author sees, with the floors in front of them when asked: a hidden one takes no click. */
  const seen = (room: Room, ...kinds: NonNullable<Entity['structure']>[]) => room.entities.filter(entity => entity.structure !== undefined && kinds.includes(entity.structure) && host.shown?.(entity.id) !== false);
  const storeySeen = (whole: FloorPlan, storey: number) => host.inSight?.(storeyElevation(whole, storey)) !== false;
  /** An opening goes with its parts: all of them hidden or cut away, its hole is not there either. */
  const openingSeen = (room: Room, whole: FloorPlan, id: string) => {
    const parts = room.entities.filter(entity => planDoorOf(whole, entity.id)?.id === id && entity.structure !== 'trigger');
    return !parts.length || parts.some(entity => host.shown?.(entity.id) !== false);
  };
  /** The wall (or door) of the plan under the pointer, and the storey it stands on. */
  function wallAt(x: number, y: number): { at: [number, number]; storey: number; height: number } | undefined {
    const room = host.room();
    const whole = plan();
    if (!room || !whole) return undefined;
    const { origin, direction } = host.ray(x, y);
    const hit = pickHit({ entities: seen(room, 'wall', 'door', 'lintel') }, origin as Vec3, direction as Vec3);
    if (!hit) return undefined;
    let storey = 0;
    for (let next = 1; next < storeyCount(whole); next++) if (hit.point[1] >= storeyElevation(whole, next) - 0.01) storey = next;
    return { at: [hit.point[0], hit.point[2]], storey, height: hit.point[1] };
  }

  /** A low passage is brought onto what is there (CONDUITS-22): in line with a duct, or the wall's middle. */
  function lowSpot(x: number, y: number): WallSpot | undefined {
    const room = host.room();
    const whole = !windows && pick.kind === 'crawl' ? plan() : undefined;
    if (!room || !whole || openingUnder(x, y)) return undefined;
    const { origin, direction } = host.ray(x, y);
    const hit = surfaceHit(seen(room, 'wall', 'lintel'), origin as Vec3, direction as Vec3);
    return hit && wallSpot(whole, hit, { ...lowSize, grid: Math.max(0.05, host.grid()) });
  }
  const lowSize = { width: OPENING_DEFAULTS.crawl.width, height: OPENING_DEFAULTS.crawl.height };
  /**
   * The plan with the window where the pointer is, or why it cannot be there; nothing off the walls. It is
   * centred on the pointer, its foot brought onto those of its model and of the windows beside it.
   */
  function windowAt(x: number, y: number) {
    const whole = plan(), found = whole && wallAt(x, y);
    if (!whole || !found) return undefined;
    const own = storeyPlan(whole, found.storey), spec = WINDOW_LOOK_SPECS[pane.pane];
    const room = planSegments(own).filter(item => Math.hypot(item.axis === 'x' ? 0 : item.line - found.at[0], item.axis === 'x' ? item.line - found.at[1] : 0) < 0.3
      && found.at[item.axis === 'x' ? 0 : 1] >= item.from && found.at[item.axis === 'x' ? 0 : 1] <= item.to).flatMap(item => [item.before, item.after]).filter(item => item !== undefined);
    const floor = Math.max(0, ...room.map(roomFloorY)), ceiling = Math.min(own.height, ...room.map(item => roomCeilingY(own, item)));
    const height = Math.min(spec.height, Math.max(0.3, ceiling - floor - 0.3));
    const most = Math.max(0, ceiling - floor - height - 0.1);
    const wanted = found.height - storeyElevation(whole, found.storey) - floor - height / 2;
    const near = [spec.sill, ...own.doors.filter(isWindow).map(sillOf)].filter(sill => Math.abs(sill - wanted) < 0.15).sort((a, b) => Math.abs(a - wanted) - Math.abs(b - wanted))[0];
    const sill = Math.min(most, Math.max(0, near ?? Math.round(wanted * 20) / 20));
    const result = interpretStroke(own, found.at, found.at, {
      step: Math.max(0.05, host.grid()), reach: 0.4, click: 0.1, opening: 'window', width: spec.width,
      window: { height, sill, pane: pane.pane, frame: spec.frame, ...(pane.view !== DEFAULT_VIEW ? { view: pane.view } : {}), ...(pane.tint ? { tint: pane.tint } : {}) },
    });
    if (result.kind === 'invalid') return { reason: result.reason, plan: undefined };
    return result.kind === 'opening' ? { plan: withStorey(whole, found.storey, result.plan), note: result.note } : undefined;
  }
  function placeWindow(x: number, y: number) {
    const room = host.room(), whole = plan();
    if (!room || !whole) return false;
    const made = windowAt(x, y);
    if (!made) say('Cliquez sur un mur de pièce : la fenêtre se pose dans le mur.');
    else if (!made.plan) say(made.reason);
    else {
      const { plan: next } = made;
      if (!change(() => next, '')) return true;
      const before = new Set(whole.doors.map(door => door.id)), added = next.doors.find(door => !before.has(door.id));
      say(`${made.note ? `${made.note}.` : 'Fenêtre posée : on voit la pièce derrière.'} Réglez-la dans l’inspecteur, glissez-la sur le mur.`, 'info');
      if (added) host.select?.(`plan-door-${added.id}`);
    }
    return true;
  }
  /** The low passage, or the window, lit where a click would put it; taken away off the walls. */
  function hoverLow(x: number, y: number) {
    if (windows) {
      const made = openingUnder(x, y) ? undefined : windowAt(x, y);
      if (!made && !lit) return;
      lit = Boolean(made);
      return made?.plan ? drawAt(made.plan.doors.find(door => !plan()!.doors.some(item => item.id === door.id))!.id, made) : host.guides?.([]);
    }
    const spot = lowSpot(x, y);
    const whole = spot && plan();
    if (!spot && !lit) return;
    lit = Boolean(spot);
    // A low passage always stands on the floor, wherever the pointer is up the wall.
    host.guides?.(spot && whole ? wallGlow(whole, { ...spot, level: 0 }, lowSize.width, lowSize.height, [0.3, 0.85, 0.55], [0.4, 0.75, 0.6]) : []);
    if (!spot) return;
    const note = element.querySelector<HTMLElement>('[data-door-tool-message]')!;
    note.hidden = false;
    note.dataset.kind = 'info';
    note.textContent = `Cliquez pour poser le passage bas ici, ${spotWords({ ...spot, level: 0 })}.`;
  }
  let lit = false;

  /** The opening already there under the pointer: one of its parts, or its hole before anything solid. */
  function openingUnder(x: number, y: number): string | undefined {
    const room = host.room();
    const whole = plan();
    if (!room || !whole) return undefined;
    const { origin, direction } = host.ray(x, y);
    const hit = pickHit({ entities: seen(room, 'wall', 'door', 'lintel', 'floor') }, origin as Vec3, direction as Vec3);
    const far = hit ? Math.hypot(...hit.point.map((value, axis) => value - origin[axis]!)) : Infinity;
    const hole = openingThrough(whole, origin, direction, (storey, id) => storeySeen(whole, storey) && (id === undefined || openingSeen(room, whole, id)));
    if (hole && hole.distance * Math.hypot(...direction) < far) return hole.door;
    return hit && planDoorOf(whole, hit.entity.id)?.id;
  }

  /** Adds the chosen opening on the wall clicked, the room rebuilt; the new door chosen. */
  function place(x: number, y: number) {
    const whole = plan();
    const room = host.room();
    if (!room) return;
    if (!whole) {
      // An old level without floor plan: its walls become rooms, no detour by the plan 2D.
      try {
        if (host.commitPlan(withFloorPlan(room))) say('Les murs de ce niveau sont maintenant modifiables (Ctrl+Z pour revenir) : cliquez à nouveau sur le mur.', 'info');
      } catch (error) {
        say(error instanceof Error ? error.message : String(error));
      }
      return;
    }
    if (windows && placeWindow(x, y)) return;
    const low = lowSpot(x, y);
    const found = low ? { storey: low.storey, at: (low.axis === 'x' ? [low.along, low.line] : [low.line, low.along]) as [number, number] } : wallAt(x, y);
    if (!found) {
      say('Cliquez sur un mur de pièce : la porte se pose dans le mur.');
      return;
    }
    const step = Math.max(0.05, host.grid());
    const result = interpretStroke(storeyPlan(whole, found.storey), found.at, found.at, {
      step, reach: 0.4, click: 0.1, opening: pick.kind, look: pick.look, motion: pick.motion, flip: pick.flip,
      width: OPENING_DEFAULTS[pick.kind as OpeningKind].width,
    });
    if (result.kind === 'invalid') {
      say(result.reason);
      return;
    }
    if (result.kind !== 'opening') {
      say('Cliquez plus près du milieu d’un mur.');
      return;
    }
    // « Murée », « Trappe basculante »: they never open, so only on a wall with nothing behind (docs/190).
    const spec = pick.look && DOOR_LOOK_SPECS[pick.look];
    const made = result.plan.doors.find(door => door.id === result.id);
    if (spec?.nowhere && made && !leadsNowhere(result.plan, made)) {
      say(`« ${spec.label} » ne s’ouvre jamais : posez-la sur un mur sans pièce derrière. Ici, une pièce est derrière le mur.`);
      return;
    }
    const posed = withStorey(whole, found.storey, result.plan);
    const before = new Set(whole.doors.map(door => door.id));
    // AC-5: the colour chosen for a robot flap or grille goes with it.
    const next = pick.tint && pick.kind === 'crawl' ? { ...posed, doors: posed.doors.map(door => (before.has(door.id) || !door.look ? door : { ...door, tint: pick.tint })) } : posed;
    const added = next.doors.find(door => !before.has(door.id));
    try {
      if (!host.commitPlan(rebuiltByPlan(room, next))) return;
    } catch (error) {
      say(error instanceof Error ? error.message : String(error));
      return;
    }
    const leaf = added && host.room()?.entities.some(entity => entity.id === `plan-door-${added.id}`);
    say(result.note ? `${result.note}.` : leaf ? 'Porte posée : réglez-la dans l’inspecteur (aspect, ouverture), glissez-la le long du mur.'
      : 'Ouverture posée : elle est dans la liste ci-dessous, où un clic la choisit pour changer de modèle.', 'info');
    // An opening with no leaf is chosen by its frame, or as in the list below.
    if (leaf) host.select?.(`plan-door-${added.id}`);
    else if (added) choose(added.id);
  }

  /** The plan with the opening dragged where the pointer is, or why not; nothing off the walls. */
  function moved(id: string, x: number, y: number) {
    const whole = plan();
    if (!whole) return undefined;
    const step = Math.max(0.05, host.grid());
    // Its own wall first, at any storey: another one that stands in front of it does not take the opening.
    const door = whole.doors.find(item => item.id === id);
    const own = door && planSegments(storeyPlan(whole, door.storey ?? 0)).find(item => item.door?.id === id);
    // A window follows the pointer up and down its wall too; a door stands on the floor.
    const sillAt = (storey: number, height: number) => {
      if (!door || !isWindow(door)) return undefined;
      const level = storeyPlan(whole, door.storey ?? 0), floor = doorBase(level.doors.find(item => item.id === id)!, planSegments(level)) - sillOf(door);
      const room = Math.round((height - storeyElevation(whole, storey) - floor - door.height / 2) * 20) / 20;
      return Math.min(SILL.max, Math.max(0, Math.abs(room - sillOf(door)) < 0.1 ? sillOf(door) : room));
    };
    if (own) {
      const { origin, direction } = host.ray(x, y);
      const across = own.axis === 'x' ? 2 : 0;
      const reach = Math.abs(direction[across]!) < 1e-6 ? -1 : (own.line - origin[across]!) / direction[across]!;
      const height = origin[1]! + direction[1]! * reach;
      if (reach > 0 && height >= 0) {
        let storey = 0;
        for (let next = 1; next < storeyCount(whole); next++) if (height >= storeyElevation(whole, next) - 0.01) storey = next;
        const made = storeySeen(whole, storey) ? moveOpening(whole, id, storey, [origin[0]! + direction[0]! * reach, origin[2]! + direction[2]! * reach], step, sillAt(storey, height)) : undefined;
        if (made && 'plan' in made) return made;
      }
    }
    const found = wallAt(x, y);
    return found && moveOpening(whole, id, found.storey, found.at, step, sillAt(found.storey, found.height));
  }
  /** The outline of the opening where it would go. */
  function drawAt(id: string, made: { readonly plan: FloorPlan } | { readonly reason: string } | undefined) {
    const door = made && 'plan' in made ? made.plan.doors.find(item => item.id === id) : undefined;
    if (!made || !('plan' in made) || !door) return host.guides?.([]);
    const sp = storeyPlan(made.plan, door.storey ?? 0);
    const segments = planSegments(sp);
    const segment = segments.find(item => item.door?.id === id);
    if (!segment) return host.guides?.([]);
    const low = storeyElevation(made.plan, door.storey ?? 0) + doorBase(segment.door!, segments);
    const at = (along: number, up: number): Vec3 => (segment.axis === 'x' ? [along, low + up, segment.line] : [segment.line, low + up, along]);
    const corners = [at(segment.from, 0), at(segment.to, 0), at(segment.to, door.height), at(segment.from, door.height)];
    host.guides?.([{ points: corners.flatMap((from, index) => [...from, ...corners[(index + 1) % 4]!]), color: [0.3, 0.85, 0.55] }]);
  }

  return {
    element,
    setOpen(value: boolean) {
      open = value;
      if (!value && (drag || lit)) {
        drag = undefined;
        lit = false;
        host.guides?.([]);
      }
      element.hidden = !value;
      if (value) ensurePicker();
      if (value) refresh();
      const canvas = stage.querySelector('canvas');
      if (canvas) canvas.dataset[windows ? 'windowTool' : 'doorTool'] = value ? 'on' : '';
    },
    get open() { return open; },
    roomChanged() { refresh(); },
    /** From the scene tree: this opening, its settings or the pictures that change it (INSPECTEUR-8). */
    choose,
    pointerDown(event: PointerEvent): boolean {
      if (!open || event.button !== 0 || !(event.target instanceof HTMLCanvasElement) || event.altKey || event.shiftKey) return false;
      const there = openingUnder(event.clientX, event.clientY);
      if (lit) {
        lit = false;
        host.guides?.([]);
      }
      if (there) {
        choose(there);
        drag = { pointer: event.pointerId, id: there, from: [event.clientX, event.clientY], moved: false };
        event.target.setPointerCapture?.(event.pointerId);
      } else {
        chosen = undefined;
        place(event.clientX, event.clientY);
      }
      refresh();
      return true;
    },
    pointerMove(event: PointerEvent): boolean {
      if (open && !drag && event.buttons === 0 && event.target instanceof HTMLCanvasElement) hoverLow(event.clientX, event.clientY);
      if (!drag || event.pointerId !== drag.pointer) return false;
      if (!drag.moved && Math.hypot(event.clientX - drag.from[0], event.clientY - drag.from[1]) < 6) return true;
      drag.moved = true;
      const made = moved(drag.id, event.clientX, event.clientY);
      drawAt(drag.id, made);
      const note = element.querySelector<HTMLElement>('[data-door-tool-message]')!;
      note.hidden = false;
      note.dataset.kind = 'info';
      note.textContent = made && 'plan' in made ? `Lâchez pour poser ${windows ? 'la fenêtre' : 'l’ouverture'} ici${storeyCount(made.plan) > 1 ? ` (${storeyLabel(made.plan, made.plan.doors.find(door => door.id === drag!.id)?.storey ?? 0)})` : ''}.`
        : made?.reason ?? `Amenez ${windows ? 'la fenêtre sur un mur, à la hauteur voulue' : 'l’ouverture sur un mur, à l’étage voulu'}.`;
      return true;
    },
    pointerUp(event: PointerEvent, keep: boolean): boolean {
      if (!drag || event.pointerId !== drag.pointer) return false;
      const done = drag;
      drag = undefined;
      host.guides?.([]);
      if (keep && done.moved) {
        const made = moved(done.id, event.clientX, event.clientY);
        if (!made) say(`Lâchez ${windows ? 'la fenêtre' : 'l’ouverture'} sur un mur de pièce : elle est restée à sa place.`);
        else if ('reason' in made) say(`${made.reason} Elle est restée à sa place.`);
        else if (change(() => made.plan, `${windows ? 'Fenêtre' : 'Ouverture'} déplacée (Ctrl+Z pour revenir).`)) {
          choose(done.id);
          say(`${windows ? 'Fenêtre' : 'Ouverture'} déplacée (Ctrl+Z pour revenir).`, 'info');
        }
      }
      refresh();
      return true;
    },
    /** For tests and the plan: the choice of the next opening. */
    get pick() { return pick; },
  };
}
