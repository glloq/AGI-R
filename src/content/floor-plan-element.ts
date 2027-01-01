import { ductName } from './duct-name';
import { doorRooms, planLamps, roomAt, wallAt, type WallRun } from './floor-plan';
import { storeyCount, storeyElevation, storeyPlan, tallRoomOf } from './floor-plan-storeys';
import type { Entity, FloorPlan } from './room';
import { stairsOfEntity } from './stairs-in-view';
import { numberedName } from './numbered-name';

/**
 * What an entity built by the floor plan comes from (PL-12, docs/57 § 2.4): a room (its floor,
 * ceiling, or a wall that bounds it), a pillar, an interior wall, an opening, a duct, a teleport or
 * a lamp. The inspector shows that element's settings, the same ones as the plan's context bar,
 * and « Modifier dans le plan » opens the plan on it. Pure: the entity id says most of it; a wall
 * is found by its place.
 */
export type PlanElement =
  | { readonly kind: 'room' | 'pillar' | 'partition' | 'door' | 'duct' | 'portal' | 'lamp' | 'stairs' | 'lift' | 'hatch'; readonly id: string; readonly part?: 'floor' | 'ceiling' | 'skirting' | 'wall-base' | 'floor-zone' }
  | { readonly kind: 'wall'; readonly run: WallRun; readonly rooms: readonly string[]; /** Where along it, and the storey it stands on. */ readonly along: number; readonly storey: number };

const exists = (list: readonly { id: string }[], id: string | undefined) => (id !== undefined && list.some(item => item.id === id) ? id : undefined);

export function planElementOf(plan: FloorPlan, entity: Pick<Entity, 'id' | 'position' | 'structure'>): PlanElement | undefined {
  const id = entity.id;
  const take = (pattern: RegExp) => pattern.exec(id)?.[1];
  // Floors and ceilings: `plan-floor-<room>` (or `-p2`… for the pieces of a room of any shape).
  const floor = take(/^plan-floor-(.+?)(?:-p\d+)?(?:-[cbdof]\d+|-g\d+-\d+)*$/);
  // The upper part of a tall room (PIECES-23) is that room.
  const whole = (room: string | undefined) => (room && !exists(plan.rooms, room) ? tallRoomOf(plan, room)?.id : room);
  if (exists(plan.rooms, floor)) return { kind: 'room', id: floor!, part: 'floor' };
  const ceiling = whole(take(/^plan-ceiling-(.+?)(?:-p\d+)?(?:-[of]\d+|-g\d+-\d+)*$/));
  if (exists(plan.rooms, ceiling)) return { kind: 'room', id: ceiling!, part: 'ceiling' };
  // The skirting boards of a room, chosen in the view: its settings (PLINTHES-1).
  const skirting = take(/^plan-skirting-(.+)-\d+$/);
  if (exists(plan.rooms, skirting)) return { kind: 'room', id: skirting!, part: 'skirting' };
  // A covering of the foot of its walls (question 3191), or its line.
  const wallBase = take(/^plan-wallbase-(.+?)-\d+(?:-line)?-\d+$/);
  if (exists(plan.rooms, wallBase)) return { kind: 'room', id: wallBase!, part: 'wall-base' };
  // A zone of its floor (question 3193), or its border.
  const zone = take(/^plan-floorzone-(.+?)-\d+(?:-border)?$/);
  if (exists(plan.rooms, zone)) return { kind: 'room', id: zone!, part: 'floor-zone' };
  const pillar = take(/^plan-pillar-(.+)$/);
  if (exists(plan.pillars, pillar)) return { kind: 'pillar', id: pillar! };
  const partition = take(/^plan-partition-(.+)-\d+$/);
  if (exists(plan.partitions, partition)) return { kind: 'partition', id: partition! };
  const door = take(/^plan-(?:door|leaf|frame|lintel|zone|sill)-(.+)$/) ?? take(/^plan-step-(.+)-\d$/);
  if (exists(plan.doors, door)) return { kind: 'door', id: door! };
  const portal = take(/^plan-portal-(.+?)(?:-back)?$/);
  if (exists(plan.portals, portal)) return { kind: 'portal', id: portal! };
  // A duct's pieces: `plan-duct-<duct>-<n>`, `-hatch-<n>`, `-zone-<n>`, `-ramp-<n>` (duct ids may hold dashes).
  const duct = plan.ducts.find(item => id.startsWith(`plan-duct-${item.id}-`) && /^(?:\d+|hatch-\d+|approach-\d+|reader-\d+|zone-\d+|ramp-\d+|stairs-\d+|light-\d+|climb-\d+|fan-\d+|roof-\d+|belt-\d+|curve-\d+|bank-\d+|gate(?:zone|box)?-\d+)$/.test(id.slice(`plan-duct-${item.id}-`.length)));
  if (duct) return { kind: 'duct', id: duct.id };
  // The ways between storeys (CONTROLE-1): stairs, a lift with its cabin, doors and call posts, a floor hatch.
  const stairs = stairsOfEntity(plan, id);
  if (stairs) return { kind: 'stairs', id: stairs.id };
  const lift = [...plan.lifts ?? []].sort((a, b) => b.id.length - a.id.length).find(item => id === `plan-lift-${item.id}` || id.startsWith(`plan-lift-${item.id}-`));
  if (lift) return { kind: 'lift', id: lift.id };
  const hatch = take(/^plan-hatch-(.+)$/);
  if (exists(plan.hatches ?? [], hatch)) return { kind: 'hatch', id: hatch! };
  if (entity.structure === 'light' && planLamps(plan).some(item => item.entity === id)) return { kind: 'lamp', id };
  if (/^plan-wall-\d+(?:-e\d+)?$/.test(id) || /^plan-void-.+-\d+$/.test(id)) {
    const [x, y, z] = entity.position;
    // On its own storey: the rooms of the others share the same ground.
    let storey = 0;
    for (let next = 1; next < storeyCount(plan); next++) if (y >= storeyElevation(plan, next) - 0.01) storey = next;
    const level = storeyPlan(plan, storey);
    const run = wallAt(level, x, z, plan.wall);
    if (!run) return undefined;
    const reach = plan.wall / 2 + 0.05;
    const sides = run.axis === 'x' ? [roomAt(level, x, z - reach), roomAt(level, x, z + reach)] : [roomAt(level, x - reach, z), roomAt(level, x + reach, z)];
    return { kind: 'wall', run, along: run.axis === 'x' ? x : z, storey, rooms: [...new Set(sides.filter(Boolean).map(room => whole(room!.id)!))] };
  }
  return undefined;
}

/** A short name of the element, for the inspector's title line. */
export function planElementLabel(plan: FloorPlan, element: PlanElement): string {
  if (element.kind === 'wall') return `Mur · ${element.rooms.map(id => plan.rooms.find(room => room.id === id)?.label ?? id).join(' / ')}`;
  if (element.kind === 'room') {
    const room = plan.rooms.find(item => item.id === element.id);
    return `${element.part === 'ceiling' ? 'Plafond' : element.part === 'skirting' ? 'Plinthes' : element.part === 'wall-base' ? 'Bas de mur' : element.part === 'floor-zone' ? 'Zone de sol' : 'Sol'} · ${room?.label ?? element.id}`;
  }
  if (element.kind === 'door') {
    const door = plan.doors.find(item => item.id === element.id);
    return `Ouverture · ${door ? doorRooms(plan, door) : element.id}`;
  }
  if (element.kind === 'duct') return `Conduit ${ductName(element.id)}`;
  if (element.kind === 'portal') return 'Téléportation entre conduits';
  if (element.kind === 'stairs' || element.kind === 'lift' || element.kind === 'hatch') return numberedName({ stairs: 'Escalier', lift: 'Ascenseur', hatch: 'Trappe' }[element.kind], element.id);
  const names = { pillar: 'Pilier', partition: 'Mur intérieur', lamp: 'Lampe' } as const;
  const item = element.kind === 'pillar' ? plan.pillars.find(one => one.id === element.id) : element.kind === 'lamp' ? plan.lamps.find(one => one.id === element.id) : undefined;
  const room = item && roomAt(plan, item.x, item.z);
  return room ? `${names[element.kind]} · ${room.label}` : names[element.kind];
}
