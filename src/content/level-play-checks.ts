import { roomRects } from './floor-plan';
import { ductFootprint } from './floor-plan-ducts';
import { stairsShape } from './floor-plan-storeys';
import { levelPassages, startRoom } from './level-passages';
import { ports, type Entity, type FloorPlan, type Mechanism, type Room } from './room';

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

/** The rooms of the plan that no opening, stairs, lift, duct, hatch or teleport joins to the start's room. */
export function roomsOutOfReach(room: Pick<Room, 'entities' | 'spawn' | 'floorPlan'>): FloorPlan['rooms'] {
  const plan = room.floorPlan;
  if (!plan || plan.rooms.length < 2) return [];
  const start = startRoom(room);
  if (start === undefined) return [];
  const above = new Map<string, string>();
  const root = (id: string): string => { let at = id; while (above.has(at)) at = above.get(at)!; return at; };
  // Any passage counts as a way in, whichever way it goes and even in doubt, but those R-01 surely never takes back.
  const passages = levelPassages(room);
  for (const { from, to, noReturn } of passages) { const [a, b] = [root(from), root(to)]; if (!noReturn && a !== b) above.set(b, a); }
  const reached = new Set([root(start)]);
  for (let before = 0; before < reached.size;) {
    before = reached.size;
    for (const { from, to, noReturn } of passages) if (noReturn && reached.has(root(from))) reached.add(root(to));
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

/** Whether anything ends the level: an exit, or objectives to prove, or the table of scores. */
export function levelEnds(room: Pick<Room, 'entities' | 'objectives' | 'reactions'>): boolean {
  return room.entities.some(entity => entity.mechanism?.type === 'exit') || Boolean(room.objectives?.steps.length)
    || JSON.stringify(room.reactions ?? []).includes('"do":"scores"');
}
