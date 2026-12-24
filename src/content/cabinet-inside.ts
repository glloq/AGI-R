import { supplied, withoutSupply, withSupply } from './fitting-supply';
import { cabinetSize, fittingPlace, footed, own, placed, PLATE, round, STRIP } from './fitting-place';
import { withFitting, type FittingSide } from './fittings';
import { withoutEntities } from './entity-uses';
import { faultButton, faultPlace } from './line-fault';
import type { Entity, Room } from './room';
import { visualQuarterTurns } from './room-edit';

/**
 * What is behind the door of a machine's electrical cabinet (lot USINE-3, docs/172): a leaf and the
 * latch that opens it, then up to four devices on the plate: the main breaker, which cuts the
 * machine, a fuse to bring back, the button that starts it again after a breakdown, and a breaker
 * left to the author. Ordinary objects wired to « marche » of the machine, all read and changed in
 * « Orchestrer »; what is behind a shut door is not drawn in play (cabinet-doors.ts). Pure.
 */

type V3 = [number, number, number];
export const CABINET_SLOTS = ['main', 'fuse', 'reset', 'spare'] as const;
export type CabinetSlot = (typeof CABINET_SLOTS)[number];
export const CABINET_SLOT_LABELS: Record<CabinetSlot, string> = {
  main: 'Disjoncteur général', fuse: 'Fusible à remettre', reset: 'Relance de la panne', spare: 'Disjoncteur libre',
};

/** How deep the box of the leaf is, with what stands out of it (m). */
const LEAF = 0.06;
/** Where each device is on the plate: shares of the width of the door and of the height, from its middle. */
const PLACES: Record<CabinetSlot, readonly [number, number]> = { main: [0.25, 0.17], spare: [-0.25, 0.17], fuse: [-0.25, -0.14], reset: [0.25, -0.14] };
const SIZES: Record<CabinetSlot, V3> = { main: [0.1, 0.15, 0.07], spare: [0.1, 0.15, 0.07], fuse: [0.13, 0.17, 0.07], reset: [0.1, 0.1, 0.06] };
/** The narrowest and the lowest cabinet they fit in (m). */
const LEAST = [0.36, 0.44] as const;

const cabinetOf = (machine: Entity) => machine.fittings?.find(item => item.kind === 'cabinet');
export const hasInside = (machine: Entity) => cabinetOf(machine)?.inside === true;

/** A place in the cabinet, in the room: `across` to the right of who looks at it, `up` from its middle, `out` from the machine. */
function inRoom(machine: Entity, across: number, up: number, out: number, size: Readonly<V3>): Pick<Entity, 'position' | 'size'> & { yaw?: number } {
  const local = own(machine);
  const { at, normal } = fittingPlace(cabinetOf(machine)!, local, footed(machine));
  const way = normal[2];
  const { at: position } = placed(machine, [at[0] + way * across, at[1] + up, at[2] + way * out], normal);
  const yaw = (visualQuarterTurns(machine) + (way < 0 ? 2 : 0)) % 4;
  return { position, size: yaw % 2 ? [size[2], size[1], size[0]] : [...size], ...(yaw ? { yaw } : {}) };
}

const sideName = ([x, , z]: Readonly<V3>) => (x > 0.5 ? '+x' : x < -0.5 ? '-x' : z > 0 ? '+z' : '-z');
/** The leaf and its latch, where the cabinet of this machine is now. */
function front(machine: Entity) {
  const [w, h, d] = cabinetSize(own(machine), footed(machine));
  const wide = w - STRIP;
  const leaf = inRoom(machine, -STRIP / 2, 0.03, d + 0.016, [wide - 0.003, h - 0.08, LEAF]);
  const { normal } = placed(machine, [0, 0, 0], fittingPlace(cabinetOf(machine)!, own(machine), footed(machine)).normal);
  // Its hinges are on the left of who looks at it.
  const hinge = sideName([-normal[2], 0, normal[0]]), toward = sideName(normal);
  return {
    door: { ...leaf, mechanism: { type: 'door', travel: [0, 0, 0], swing: { hinge, toward }, seconds: 0.6 } },
    latch: inRoom(machine, w / 2 - STRIP / 2, -0.02, d + 0.02, [0.055, 0.14, 0.04]),
  };
}
/** A device on the plate of the cabinet. */
function slotPlace(machine: Entity, slot: CabinetSlot) {
  const [w, h] = cabinetSize(own(machine), footed(machine));
  const [across, up] = PLACES[slot], size = SIZES[slot];
  return inRoom(machine, across * (w - STRIP) - STRIP / 2, up * h, PLATE + 0.01 + size[2] / 2, size);
}

/** What the cabinet of this machine holds, by what each thing is; the button of the breakdown only once it is in there. */
export function insideOf(room: Pick<Room, 'entities' | 'links'>, machine: Entity): Partial<Record<CabinetSlot | 'door' | 'latch', string>> {
  const found: Partial<Record<CabinetSlot | 'door' | 'latch', string>> = {};
  if (!hasInside(machine)) return found;
  const far = (position: Readonly<V3>, slot: CabinetSlot) => { const at = slotPlace(machine, slot).position; return Math.hypot(...position.map((value, axis) => value - at[axis]!)); };
  for (const { id, parent, model, position } of room.entities) {
    if (parent !== machine.id) continue;
    if (model === 'cabinet-door') found.door = id;
    else if (model === 'cabinet-latch') found.latch = id;
    else if (model === 'fuse-box') found.fuse = id;
    else if (model === 'din-breaker') found[far(position, 'main') < far(position, 'spare') ? 'main' : 'spare'] = id;
  }
  const button = faultButton(room, machine.id);
  // On the front of the machine it is larger.
  if (button && button.size[1] === SIZES.reset[1]) found.reset = button.id;
  return found;
}

function freeId(room: Pick<Room, 'entities'>, wanted: string) {
  const used = new Set(room.entities.map(entity => entity.id));
  const name = wanted.slice(0, 60);
  let id = name;
  for (let k = 2; used.has(id); k++) id = `${name}-${k}`;
  return id;
}
const add = (room: Room, ...entities: object[]): Room => ({ ...room, entities: [...room.entities, ...entities as Entity[]] });
const machineOf = (room: Room, id: string) => room.entities.find(entity => entity.id === id);
/** An object put somewhere else: its turn is the new one, or none. */
const put = (entity: Entity, place: object): Entity => {
  const { yaw: _yaw, ...rest } = entity;
  void _yaw;
  return { ...rest, ...place } as Entity;
};
const withFlag = (room: Room, id: string, inside: boolean): Room => ({
  ...room, entities: room.entities.map(entity => (entity.id !== id ? entity : {
    ...entity, fittings: entity.fittings!.map(({ inside: _inside, ...item }) => (void _inside, item.kind === 'cabinet' && inside ? { ...item, inside: true as const } : item)),
  })),
});

/** The room where the cabinet of this machine opens, its main breaker behind the door; or why not. */
export function withInside(room: Room, id: string): Room | string {
  const machine = machineOf(room, id);
  if (!machine || !cabinetOf(machine)) return 'Cochez d’abord « Armoire électrique ».';
  if (hasInside(machine)) return room;
  if (machine.angle || machine.tilt) return 'Une porte suit les axes de la pièce : tournez la machine par quarts de tour.';
  const [w, h] = cabinetSize(own(machine), footed(machine));
  if (w < LEAST[0] || h < LEAST[1]) return 'Cette machine est trop petite pour une armoire qui s’ouvre.';
  const flagged = withFlag(room, id, true);
  const { door, latch } = front(machineOf(flagged, id)!);
  const leaf = freeId(room, `armoire-porte-${id}`), handle = freeId(room, `armoire-poignee-${id}`);
  const name = (what: string) => `${what} · ${machine.label}`.slice(0, 80);
  const laid = add(flagged,
    { id: leaf, label: name('Porte d’armoire'), model: 'cabinet-door', color: '#eceff0', solid: true, castShadow: false, parent: id, ...door },
    { id: handle, label: name('Poignée d’armoire'), model: 'cabinet-latch', color: '#f2c230', solid: false, castShadow: false, parent: id, ...latch, mechanism: { type: 'switch', initial: false } });
  return withSlot({ ...laid, links: [...laid.links, { from: handle, to: leaf, input: 'in' }] }, id, 'main');
}

/** The room with this device in the cabinet; or why not. */
export function withSlot(room: Room, id: string, slot: CabinetSlot): Room | string {
  const machine = machineOf(room, id);
  if (!machine || !hasInside(machine)) return 'Cette armoire ne s’ouvre pas encore.';
  if (insideOf(room, machine)[slot]) return room;
  const place = slotPlace(machine, slot);
  const name = (what: string) => `${what} · ${machine.label}`.slice(0, 80);
  if (slot === 'reset') {
    const button = faultButton(room, id);
    if (!button) return 'Ajoutez d’abord « Panne à réparer » à cette machine : son bouton vient alors dans l’armoire.';
    return { ...room, entities: room.entities.map(entity => (entity.id === button.id ? put(entity, place) : entity)) };
  }
  if (slot === 'fuse') {
    const box = freeId(room, `porte-fusible-${id}`), fuse = freeId(room, `fusible-${id}`);
    // The fuse lies in front of the machine, for the author to hide where they want.
    const [, , d] = cabinetSize(own(machine), footed(machine));
    const { position } = inRoom(machine, 0.45, 0, d + 0.6, [0.12, 0.04, 0.04]);
    const laid = add(room,
      { id: fuse, label: name('Fusible'), model: 'fuse', color: '#e9e1cf', solid: false, position: [position[0], round(machine.position[1] - machine.size[1] / 2 + 0.02), position[2]], size: [0.12, 0.04, 0.04], mechanism: { type: 'item' } },
      { id: box, label: name('Porte-fusible'), model: 'fuse-box', color: '#8d979e', solid: false, castShadow: false, parent: id, ...place, mechanism: { type: 'socket', item: fuse } });
    return withSupply(laid, id, box);
  }
  const breaker = freeId(room, `${slot === 'main' ? 'disjoncteur' : 'disjoncteur-libre'}-${id}`);
  const laid = add(room, { id: breaker, label: name(CABINET_SLOT_LABELS[slot]), model: 'din-breaker', color: slot === 'main' ? '#35c46a' : '#3a8fd8', solid: false, castShadow: false, parent: id, ...place, mechanism: { type: 'switch', initial: true } });
  return slot === 'main' ? withSupply(laid, id, breaker) : laid;
}

/** The room without this device: what it cut works again, and the button of the breakdown goes back on the front. */
export function withoutSlot(room: Room, id: string, slot: CabinetSlot): Room | string {
  const machine = machineOf(room, id);
  const device = machine && insideOf(room, machine)[slot];
  if (!machine || !device) return room;
  if (slot === 'reset') return { ...room, entities: room.entities.map(entity => (entity.id === device ? put(entity, faultPlace(room, machine)) : entity)) };
  const free = supplied(room, id, device) ? withoutSupply(room, id, device) : room;
  if (typeof free === 'string') return free;
  const mechanism = machineOf(room, device)?.mechanism;
  return withoutEntities(free, new Set([device, ...(mechanism?.type === 'socket' ? [mechanism.item] : [])]));
}

/** The room where the cabinet is closed for good again, and nothing of what was in it is left. */
export function withoutInside(room: Room, id: string): Room | string {
  let now: Room = room;
  for (const slot of CABINET_SLOTS) {
    const next = withoutSlot(now, id, slot);
    if (typeof next === 'string') return next;
    now = next;
  }
  const machine = machineOf(now, id);
  if (!machine || !hasInside(machine)) return now;
  const { door, latch } = insideOf(now, machine);
  const cleared = withoutEntities(now, new Set([door, latch].filter(item => item !== undefined)));
  return typeof cleared === 'string' ? cleared : withFlag(cleared, id, false);
}

/** The cabinet of a machine on or off, on this side; what is in it goes with it. */
export function withCabinet(room: Room, id: string, on: boolean, side?: FittingSide): Room | string {
  const before = machineOf(room, id);
  if (!before || !hasInside(before)) return withFitting(room, id, 'cabinet', on, side);
  if (!on) {
    const emptied = withoutInside(room, id);
    return typeof emptied === 'string' ? emptied : withFitting(emptied, id, 'cabinet', false);
  }
  const held = insideOf(room, before);
  const moved = withFlag(withFitting(room, id, 'cabinet', true, side), id, true);
  const machine = machineOf(moved, id)!;
  const { door, latch } = front(machine);
  const places = new Map<string, object>([[held.door, door], [held.latch, latch], ...CABINET_SLOTS.map(slot => [held[slot], slotPlace(machine, slot)] as const)].flatMap(([key, place]) => (key ? [[key as string, place as object] as const] : [])));
  return { ...moved, entities: moved.entities.map(entity => (places.has(entity.id) ? put(entity, places.get(entity.id)!) : entity)) };
}
