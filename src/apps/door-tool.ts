/**
 * « Portes et trappes » (lot AC-3, docs/93): the first tool of « Outils ». The author picks, in
 * pictures, the size (an opening for people or a low passage for R-01), the look and how it opens,
 * then clicks a wall in the 3D view: the opening is added to the floor plan there (the same rule as
 * the plan's pen), the room rebuilt at once, the new door chosen in the inspector. Every setting
 * stays in the plan; the plan's window keeps them all.
 */
import type { Entity, FloorPlan, Room } from '../content/room';
import { floorPlanSchema } from '../content/room';
import { applyFloorPlan, DOOR_MOTION_LABELS, doorLook, doorMotion, OPENING_DEFAULTS, type OpeningKind } from '../content/floor-plan';
import { interpretStroke } from '../content/floor-plan-ops';
import { storeyCount, storeyElevation, storeyPlan, withStorey } from '../content/floor-plan-storeys';
import { pickHit } from '../runtime/editor-pick';
import { doorPicker, type DoorPick } from './plan/door-picker';

export interface DoorHost {
  room(): Room | undefined;
  /** Records a room rebuilt from its plan (one step of undo); false when refused (the editor says why). */
  commitPlan(room: Room): boolean;
  ray(x: number, y: number): { origin: readonly number[]; direction: readonly number[] };
  grid(): number;
  /** Chooses an object in the view and the inspector. */
  select?(id: string): void;
}

type Vec3 = [number, number, number];
const escape = (text: string) => text.replace(/[&<>"]/g, char => `&#${char.charCodeAt(0)};`);

/** The words of a door of the plan in the list: its kind, look and motion. */
function doorWords(door: FloorPlan['doors'][number]): string {
  const kind = OPENING_DEFAULTS[door.kind].label;
  if (door.kind !== 'door' && door.kind !== 'sliding') return kind;
  return `${kind} · ${DOOR_MOTION_LABELS[doorMotion(door, doorLook(door, false))].toLowerCase()}${door.auto ? ', automatique' : ', sur signal'}`;
}

export function mountDoorTool(stage: HTMLElement, host: DoorHost) {
  let open = false;
  let pick: DoorPick = { kind: 'door' };
  let message: string | undefined;
  let messageKind: 'error' | 'info' = 'info';

  const element = document.createElement('div');
  element.className = 'door-side';
  element.dataset.doorSide = '';
  element.hidden = true;
  element.innerHTML = `
    <p class="route-equipment-help">Choisissez la porte en images, puis cliquez sur un mur dans la vue : elle s’y pose, entre deux pièces ou fermée sur un mur extérieur. Taille humaine : automatique par défaut. Passage bas : pour R-01.</p>
    <div data-door-tool-picker></div>
    <p class="route-message" data-door-tool-message hidden></p>
    <section class="route-list"><h4 data-door-tool-title></h4><ul data-door-tool-list></ul></section>`;
  // Built on the first opening: its pictures are rendered then, not with the catalogue's (OP-11).
  let picker: ReturnType<typeof doorPicker> | undefined;
  function ensurePicker() {
    if (picker) return;
    picker = doorPicker(next => {
      pick = next;
      say('Cliquez sur un mur dans la vue pour poser cette ouverture.', 'info');
      refresh();
    }, { label: 'Taille et type d’ouverture' });
    picker.set(pick, undefined);
    element.querySelector('[data-door-tool-picker]')!.append(picker.element);
  }

  const plan = (): FloorPlan | undefined => {
    const current = host.room()?.floorPlan;
    return current ? floorPlanSchema.parse(current) : undefined;
  };

  function say(text: string | undefined, kind: 'error' | 'info' = 'error') {
    message = text;
    messageKind = kind;
  }

  function refresh() {
    if (!open) return;
    const note = element.querySelector<HTMLElement>('[data-door-tool-message]')!;
    note.hidden = !message;
    note.textContent = message ?? '';
    note.dataset.kind = messageKind;
    const doors = plan()?.doors ?? [];
    element.querySelector('[data-door-tool-title]')!.textContent = `Portes et ouvertures du niveau (${doors.length})`;
    const list = element.querySelector<HTMLUListElement>('[data-door-tool-list]')!;
    list.innerHTML = doors.length ? doors.map(door => `<li><button type="button" class="route-item" data-door-tool-item="${escape(door.id)}" title="Choisir « ${escape(door.id)} » dans la vue"><span class="route-item-name">${escape(door.id)}<small>${escape(doorWords(door))}</small></span></button></li>`).join('')
      : '<li class="route-empty">Aucune encore : cliquez sur un mur.</li>';
    for (const button of list.querySelectorAll<HTMLButtonElement>('[data-door-tool-item]')) {
      button.onclick = () => {
        const id = button.dataset.doorToolItem!;
        const entity = host.room()?.entities.find(item => item.id === `plan-door-${id}`) ? `plan-door-${id}` : undefined;
        if (entity) host.select?.(entity);
        else say('Ce passage n’a pas de vantail à choisir : réglez-le dans « Plan ».', 'info');
        refresh();
      };
    }
  }

  /** The wall (or door) of the plan under the pointer, and the storey it stands on. */
  function wallAt(x: number, y: number): { at: [number, number]; storey: number } | undefined {
    const room = host.room();
    const whole = plan();
    if (!room || !whole) return undefined;
    const { origin, direction } = host.ray(x, y);
    const walls = room.entities.filter((entity: Entity) => entity.structure === 'wall' || entity.structure === 'door' || entity.structure === 'lintel');
    const hit = pickHit({ entities: walls }, origin as Vec3, direction as Vec3);
    if (!hit) return undefined;
    let storey = 0;
    for (let next = 1; next < storeyCount(whole); next++) if (hit.point[1] >= storeyElevation(whole, next) - 0.01) storey = next;
    return { at: [hit.point[0], hit.point[2]], storey };
  }

  /** Adds the chosen opening on the wall clicked, the room rebuilt; the new door chosen. */
  function place(x: number, y: number) {
    const whole = plan();
    const room = host.room();
    if (!whole || !room) {
      say('Ce niveau n’a pas de plan d’étage : créez ses pièces dans « Plan » d’abord.');
      return;
    }
    const found = wallAt(x, y);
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
    const posed = withStorey(whole, found.storey, result.plan);
    const before = new Set(whole.doors.map(door => door.id));
    // AC-5: the colour chosen for a robot flap or grille goes with it.
    const next = pick.tint && pick.kind === 'crawl' ? { ...posed, doors: posed.doors.map(door => (before.has(door.id) || !door.look ? door : { ...door, tint: pick.tint })) } : posed;
    const added = next.doors.find(door => !before.has(door.id));
    try {
      if (!host.commitPlan(applyFloorPlan(room, next))) return;
    } catch (error) {
      say(error instanceof Error ? error.message : String(error));
      return;
    }
    say(result.note ? `${result.note}.` : 'Porte posée : réglez-la dans l’inspecteur (aspect, ouverture), glissez-la le long du mur.', result.note ? 'info' : 'info');
    if (added && host.room()?.entities.some(entity => entity.id === `plan-door-${added.id}`)) host.select?.(`plan-door-${added.id}`);
  }

  return {
    element,
    setOpen(value: boolean) {
      open = value;
      element.hidden = !value;
      if (value) ensurePicker();
      if (value) refresh();
      const canvas = stage.querySelector('canvas');
      if (canvas) canvas.dataset.doorTool = value ? 'on' : '';
    },
    get open() { return open; },
    roomChanged() { refresh(); },
    pointerDown(event: PointerEvent): boolean {
      if (!open || event.button !== 0 || !(event.target instanceof HTMLCanvasElement) || event.altKey || event.shiftKey) return false;
      place(event.clientX, event.clientY);
      refresh();
      return true;
    },
    /** For tests and the plan: the choice of the next opening. */
    get pick() { return pick; },
  };
}
