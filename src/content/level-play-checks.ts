import { planSegments, roomAt, roomRects } from './floor-plan';
import { floorOver, roomHolding } from './duct-floors';
import { climbGrade, downOnly, ductFootprint, ductLevels, junctionAt, sideClimb } from './floor-plan-ducts';
import { servedStoreys, liftFrom } from './floor-plan-lifts';
import { stairsShape, storeyCount, storeyElevation, storeyPlan, tallRoomOf } from './floor-plan-storeys';
import { intersection } from './plan-rects';
import { ports, type Entity, type FloorPlan, type Mechanism, type Room } from './room';
import { roomCeilingY } from './room-rects';

/**
 * « Can this level be played to its end? » (docs/140, lot LIENS-1): what an author forgets between
 * two ateliers. A door nothing opens, a control that commands nothing, a room without any way in,
 * a level that never ends. Every check is cautious: a name found anywhere in the level counts as a
 * use, any passage counts as a way in, open or not. Silent, therefore, does not mean solvable.
 * Pure: read from the room, never stored; the game never imports it.
 */
export interface IdleMechanism { readonly entity: string; readonly text: string }

/** Controls whose only purpose is to command something else. */
const CONTROLS: ReadonlySet<Mechanism['type']> = new Set<Mechanism['type']>([
  'switch', 'timed-button', 'lever', 'crank', 'selector', 'step-button', 'counter', 'plate', 'weight-plate', 'receiver', 'facing-sensor',
]);

type PlayRoom = Pick<Room, 'entities' | 'links'> & Partial<Pick<Room, 'reactions' | 'animations' | 'objectives'>>;

/**
 * Every object named somewhere in the level by something else than itself: a wire, a reaction, an
 * animation, a terminal, an objective, a trap, the floor plan… Read from the whole document, so a
 * new way to name an object counts without being listed here.
 */
export function namedObjects(room: PlayRoom): Set<string> {
  const ids = new Set(room.entities.map(entity => entity.id));
  const named = new Set<string>();
  const read = (value: unknown, own?: string) => {
    if (typeof value === 'string') { if (value !== own && ids.has(value)) named.add(value); return; }
    if (Array.isArray(value)) { for (const item of value) read(item, own); return; }
    if (value && typeof value === 'object') for (const item of Object.values(value)) read(item, own);
  };
  for (const [key, value] of Object.entries(room)) if (key !== 'entities') read(value);
  // An object's own id, name and place in an assembly say nothing about its use.
  for (const entity of room.entities) for (const [key, value] of Object.entries(entity)) if (key !== 'id' && key !== 'label' && key !== 'parent') read(value, entity.id);
  return named;
}

/** Whether something outside the object may move or command it. */
function commandedObjects(room: PlayRoom): Set<string> {
  const commanded = new Set(room.links.map(link => link.to));
  const read = (value: unknown) => {
    if (Array.isArray(value)) { for (const item of value) read(item); return; }
    if (!value || typeof value !== 'object') return;
    const item = value as Record<string, unknown>;
    if (typeof item.do === 'string' && typeof item.entity === 'string') commanded.add(item.entity);
    for (const inner of Object.values(item)) read(inner);
  };
  read(room.reactions);
  for (const clip of room.animations?.clips ?? []) for (const track of clip.tracks) {
    if ('targets' in track) for (const target of track.targets) commanded.add(target);
  }
  // A lift of the plan opens the doors of its landings; another object may name the one it drives.
  for (const entity of room.entities) if (entity.mechanism?.type === 'elevator') {
    for (const landing of entity.mechanism.landings ?? []) for (const id of landing) commanded.add(id);
  }
  return commanded;
}

/** Doors nothing opens and controls that command nothing: one line each, on the object to fix. */
export function idleMechanisms(room: PlayRoom): IdleMechanism[] {
  const idle: IdleMechanism[] = [];
  const commanded = commandedObjects(room);
  let named: Set<string> | undefined;
  for (const { id, label, mechanism, backstage } of room.entities) {
    if (!mechanism || backstage) continue;
    const name = `« ${label} »`;
    if (mechanism.type === 'door' && !commanded.has(id)) idle.push({ entity: id, text: `${name} reste fermée : rien ne l’ouvre.` });
    else if (mechanism.type === 'exit' && mechanism.locked && !commanded.has(id)) idle.push({ entity: id, text: `${name} est verrouillée et rien ne la déverrouille : le niveau ne peut pas se finir par là.` });
    else if (mechanism.type === 'elevator' && mechanism.mode === 'signal' && !commanded.has(id)) idle.push({ entity: id, text: `${name} attend un signal, mais rien ne le commande.` });
    else if (CONTROLS.has(mechanism.type) && !(named ??= namedObjects(room)).has(id)) idle.push({ entity: id, text: `${name} ne commande rien.` });
  }
  return idle;
}

/** R-01's walking speed (m/s) and arm (m) at 100 %, as `robotDimensions` plays them (a test compares). */
export const WALK = { speed: 1.3, reach: 0.85 } as const;
/** Time (s) to let go of the button and turn round. */
const TURN = 1.5;

export interface ShortTimer { readonly entity: string; readonly label: string; readonly target: string; readonly seconds: number; readonly enough: number }

/**
 * LIENS-41 (docs/140): a timed button that locks the exit or shuts the door again before R-01 gets
 * there. Straight line, at R-01's normal speed: a way round takes longer, never less.
 */
export function shortTimers(room: Pick<Room, 'entities' | 'links' | 'robotScale'>): ShortTimer[] {
  const scale = room.robotScale ?? 1;
  return room.links.flatMap(link => {
    if (link.input !== 'in') return [];
    const button = room.entities.find(entity => entity.id === link.from);
    const target = room.entities.find(entity => entity.id === link.to);
    if (button?.mechanism?.type !== 'timed-button' || !(target?.mechanism?.type === 'door' || (target?.mechanism?.type === 'exit' && target.mechanism.locked))) return [];
    const { seconds } = button.mechanism;
    const away = Math.hypot(button.position[0] - target.position[0], button.position[2] - target.position[2]);
    const need = Math.max(0, away - WALK.reach * scale) / (WALK.speed * scale) + TURN;
    return seconds >= need ? [] : [{ entity: button.id, label: button.label, target: target.label, seconds, enough: Math.min(120, Math.ceil(need) + 3) }];
  });
}

/** Above this (m), R-01 does not reach a duct's end from the floor. */
const HANGING = 1.5;
/** What carries R-01 up in a room, placed by hand: platforms, springs, ramps, movers. */
const carries = (entity: Entity) => !entity.structure && (entity.mechanism?.type === 'elevator' || Boolean(entity.route || entity.spring) || entity.shape === 'ramp' || entity.shape === 'stairs' || entity.shape === 'curve');
const under = (entity: Entity) => ({ x: entity.position[0] - entity.size[0] / 2, z: entity.position[2] - entity.size[2] / 2, width: entity.size[0], depth: entity.size[2] });

/** The rooms of the plan that no opening, stairs, lift, duct, hatch or teleport joins to the start's room. */
export function roomsOutOfReach(room: Pick<Room, 'entities' | 'spawn' | 'floorPlan'>): FloorPlan['rooms'] {
  const plan = room.floorPlan;
  if (!plan || plan.rooms.length < 2) return [];
  const above = new Map<string, string>();
  const root = (id: string): string => { let at = id; while (above.has(at)) at = above.get(at)!; return at; };
  const join = (...ids: (string | undefined)[]) => {
    // The upper part of a tall room is that room (PIECES-23).
    const [first, ...others] = ids.filter((id): id is string => id !== undefined).map(id => tallRoomOf(plan, id)?.id ?? id);
    if (first === undefined) return;
    for (const other of others) { const [a, b] = [root(first), root(other)]; if (a !== b) above.set(b, a); }
  };
  // Ways R-01 only goes one way: down a slope too steep to climb, out of a duct that opens high up.
  const oneWay: (readonly [string, string])[] = [];
  const storeys = Array.from({ length: storeyCount(plan) }, (_, storey) => ({ ...plan, rooms: storeyPlan(plan, storey).rooms }));
  const at = (storey: number, x: number, z: number) => storeys[storey] && roomAt(storeys[storey], x, z)?.id;
  const touching = (storey: number, rect: { x: number; z: number; width: number; depth: number }) =>
    (storeys[storey]?.rooms ?? []).filter(item => roomRects(item).some(part => intersection(part, rect))).map(item => item.id);
  for (let storey = 0; storey < storeys.length; storey++) {
    for (const segment of planSegments(storeyPlan(plan, storey))) if (segment.kind === 'door') join(segment.before?.id, segment.after?.id);
  }
  for (const stairs of plan.stairs) {
    const shape = stairsShape(plan, stairs);
    join(...touching(shape.storey, shape.rect), at(shape.storey + 1, shape.top[0], shape.top[1]), ...touching(shape.storey + 1, shape.rect));
  }
  for (const lift of plan.lifts ?? []) join(...[liftFrom(lift), ...servedStoreys(lift), lift.storey].map(storey => at(storey, lift.x, lift.z)));
  for (const hole of [...plan.hatches ?? [], ...plan.wells ?? []]) {
    const rect = { x: hole.x - hole.width / 2, z: hole.z - hole.depth / 2, width: hole.width, depth: hole.depth };
    join(...touching(hole.storey, rect), ...touching(hole.storey - 1, rect));
  }
  // Ducts, their branches and the teleports between them: every room they touch.
  const ductNode = (id: string) => `duct:${id}`;
  // Ducts that lead to other ducts are taken as open both ways: no false alarm.
  const linked = new Set([
    ...plan.portals.flatMap(portal => [portal.from, portal.to]),
    ...plan.ducts.flatMap(duct => {
      const met = [...([0, 1] as const).map(end => junctionAt(duct, end, plan.ducts.filter(item => (item.storey ?? 0) === (duct.storey ?? 0)))?.duct.id), ...(duct.openings ?? []).map(opening => opening.to)].filter((id): id is string => id !== undefined);
      return met.length ? [duct.id, ...met] : [];
    }),
  ]);
  const lifted = new Set(room.entities.filter(carries).flatMap(entity => storeys.flatMap((_, storey) => touching(storey, under(entity)))));
  for (const duct of plan.ducts) {
    const levels = ductLevels(duct);
    const steep = levels.slice(1).map((_, side) => { const climb = sideClimb(duct, side); return climb !== undefined && downOnly(climbGrade(climb)); });
    // Not the rooms it passes over.
    const over = (id: string, side: number) => { const own = plan.rooms.find(item => item.id === id); return Boolean(own) && Math.min(levels[side]!, levels[side + 1]!) >= roomCeilingY(plan, own); };
    if (steep.includes(true) && !linked.has(duct.id)) {
      const storey = duct.storey ?? 0;
      const point = (index: number) => `${ductNode(duct.id)}:${index}`;
      const opens = (id: string | undefined, index: number) => {
        const own = plan.rooms.find(item => item.id === id);
        if (!own) return;
        if (levels[index]! - floorOver(plan, storey, own) > HANGING && !lifted.has(own.id)) oneWay.push([point(index), own.id]);
        else join(point(index), own.id);
      };
      ductFootprint(duct).forEach((rect, side) => {
        const low = levels[side]! <= levels[side + 1]! ? side : side + 1;
        if (steep[side]) oneWay.push([point(low === side ? side + 1 : side), point(low)]);
        else join(point(side), point(side + 1));
        for (const id of touching(storey, rect)) if (!over(id, side)) opens(id, low);
      });
      for (const index of [0, levels.length - 1]) opens(roomHolding(plan, storey, duct.points[index]!, levels[index]!)?.id, index);
      continue;
    }
    join(ductNode(duct.id), ...ductFootprint(duct).flatMap((rect, side) => touching(duct.storey ?? 0, rect).filter(id => !over(id, side))),
      // The rooms upstairs its ends open into (lot CONDUITS-15).
      ...([0, -1] as const).map(end => roomHolding(plan, duct.storey ?? 0, duct.points.at(end)!, levels.at(end)!)?.id));
    for (const end of [0, 1] as const) {
      const parent = junctionAt(duct, end, plan.ducts.filter(item => (item.storey ?? 0) === (duct.storey ?? 0)))?.duct;
      if (parent) join(ductNode(duct.id), ductNode(parent.id));
    }
    for (const opening of duct.openings ?? []) if (opening.shaft !== undefined && opening.to) join(ductNode(duct.id), ductNode(opening.to));
  }
  for (const portal of plan.portals) join(ductNode(portal.from), ductNode(portal.to));
  // Placed by hand: teleports, and whatever carries R-01 (platforms, springs, ramps, movers).
  const spot = (entity: Entity) => [entity.position[0], entity.position[2]] as const;
  for (const entity of room.entities) {
    if (entity.mechanism?.type === 'teleport' && !entity.mechanism.lost) {
      const target = entity.mechanism.target;
      const ends = storeys.flatMap((_, storey) => [at(storey, ...spot(entity)), at(storey, target[0], target[2])]);
      join(...ends);
    } else if (carries(entity)) join(...storeys.flatMap((_, storey) => touching(storey, under(entity))));
  }
  const start = room.entities.length ? startRoom(plan, storeys, room.spawn) : undefined;
  if (start === undefined) return [];
  const reached = new Set([root(start)]);
  for (let before = 0; before < reached.size;) {
    before = reached.size;
    for (const [from, to] of oneWay) if (reached.has(root(from))) reached.add(root(to));
  }
  return plan.rooms.filter(item => !reached.has(root(item.id)));
}

/**
 * What the player must reach, set down outside every room (LIENS-23): a click on the far side of a
 * wall leaves it there, out of sight. A plan of one place only says nothing of what stands around.
 */
export function outsideRooms(room: Pick<Room, 'entities' | 'floorPlan'>): Entity[] {
  const plan = room.floorPlan;
  if (!plan?.rooms.length) return [];
  const inside = [
    ...plan.rooms.flatMap(item => roomRects(item)),
    ...plan.ducts.flatMap(duct => ductFootprint(duct)),
    ...(plan.lifts ?? []).map(lift => ({ x: lift.x - 1.5, z: lift.z - 1.5, width: 3, depth: 3 })),
    ...plan.stairs.map(stairs => stairsShape(plan, stairs).rect),
  ];
  return room.entities.filter(({ mechanism, structure, backstage, position: [x, , z] }) => mechanism && !structure && !backstage
    && (ports[mechanism.type].interactive || CONTROLS.has(mechanism.type) || mechanism.type === 'exit')
    && !inside.some(rect => x >= rect.x && x <= rect.x + rect.width && z >= rect.z && z <= rect.z + rect.depth));
}

export const outsideText = (label: string) => `« ${label} » est hors des pièces : R-01 ne peut pas l’atteindre. Glissez-le dans une pièce, ou posez-le sur le mur vu de l’intérieur.`;

/** The room R-01 starts in: the highest storey whose floor is under it. */
function startRoom(plan: FloorPlan, storeys: readonly FloorPlan[], spawn: Room['spawn']): string | undefined {
  for (let storey = storeys.length - 1; storey >= 0; storey--) {
    const elevation = storey ? storeyElevation(plan, storey) : -Infinity;
    if (elevation > spawn[1] + 0.15) continue;
    const found = roomAt(storeys[storey]!, spawn[0], spawn[2])?.id;
    if (found) return found;
  }
  return undefined;
}

/** Whether anything ends the level: an exit, or objectives to prove, or the table of scores. */
export function levelEnds(room: Pick<Room, 'entities' | 'objectives' | 'reactions'>): boolean {
  return room.entities.some(entity => entity.mechanism?.type === 'exit') || Boolean(room.objectives?.steps.length)
    || JSON.stringify(room.reactions ?? []).includes('"do":"scores"');
}
