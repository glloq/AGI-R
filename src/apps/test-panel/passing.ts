import { playedReactions } from '../../content/reaction-blocks';
import { roomAtPoint, roomRects } from '../../content/floor-plan';
import { storeyElevation } from '../../content/floor-plan-storeys';
import { innerLists, triggerObjects, walkSteps, type Condition, type Reaction, type Step } from '../../content/reactions';
import type { Entity, Room } from '../../content/room';
import type { World } from '../../runtime/world';

/**
 * Passing a step of a level while it is tested (lot TEST-1, docs/203). A step is an objective: a
 * signal and the value it must take. It is passed the way the level itself passes it whenever that
 * is possible: the reaction that gives this value is launched, so its messages, sounds and doors
 * follow. Otherwise the memory is written, or the object held, and the doors the step opens are held open.
 */

type Position = [number, number, number];
type Objective = NonNullable<Room['objectives']>['steps'][number];
export type StepRoute =
  /** The level's own reaction does it. */
  | { readonly by: 'reaction'; readonly reaction: string }
  /** No reaction would do it from here: the memory is written. */
  | { readonly by: 'memory' }
  /** An object of the level: its signal is held. */
  | { readonly by: 'force' };

const proves = (step: Step, objective: Objective) => step.do === 'set-memory' && step.memory === objective.signal && step.value === objective.expected;

/** Whether running `steps` from the present state gives the objective its value; only what is sure counts. */
function reaches(steps: readonly Step[], objective: Objective, holds: (condition: Condition) => boolean): boolean {
  for (const step of steps) {
    if (proves(step, objective)) return true;
    if (step.do === 'if') {
      if (reaches(holds(step.if) ? step.then : step.else ?? [], objective, holds)) return true;
    } else if (step.do === 'choose' && step.by === 'first') {
      const taken = step.cases.find(item => !item.if || holds(item.if));
      if (reaches(taken?.steps ?? step.else ?? [], objective, holds)) return true;
    } else if (step.do === 'wait-until' && !holds(step.until)) return false;
  }
  return false;
}

/** How the step would be passed now. */
export function stepRoute(world: World, objective: Objective): StepRoute {
  if (!world.room.memories?.some(memory => memory.id === objective.signal)) return { by: 'force' };
  const reactions = (world.room.reactions ?? []).filter(reaction => reaction.enabled !== false);
  // One that does it whatever the state comes first.
  const found = reactions.find(reaction => reaction.do.some(step => proves(step, objective)) && reaches(reaction.do, objective, () => false))
    ?? reactions.find(reaction => reaches(reaction.do, objective, condition => world.reactions?.condition(condition) === true));
  return found ? { by: 'reaction', reaction: found.id } : { by: 'memory' };
}

/** The doors these steps open, those of the blocks they call included. */
function doorsOpened(room: Room, steps: readonly Step[], seen = new Set<string>()): string[] {
  const doors: string[] = [];
  for (const { step } of walkSteps(steps)) {
    if (step.do === 'set' && step.value) {
      doors.push(...[step.entity, ...(step.also ?? [])].filter(id => room.entities.find(entity => entity.id === id)?.mechanism?.type === 'door'));
    } else if (step.do === 'call' && !seen.has(step.reaction)) {
      seen.add(step.reaction);
      doors.push(...doorsOpened(room, playedReactions(room.reactions ?? []).reactions.find(item => item.id === step.reaction)?.do ?? [], seen));
    }
  }
  return doors;
}

const hears = (reaction: Reaction, signal: string) => reaction.when.some(trigger =>
  (trigger.on === 'becomes-true' && JSON.stringify(trigger.if).includes(`"${signal}"`))
  || ('memory' in trigger && trigger.memory === signal) || triggerObjects(trigger).includes(signal));

/** The doors passing this step opens: by the reactions that give its value, by those it starts, by a link. */
export function stepDoors(room: Room, objective: Objective): string[] {
  const gives = (steps: readonly Step[]): boolean => steps.some(step => proves(step, objective) || innerLists(step).some(([, inner]) => gives(inner)));
  const doors = playedReactions(room.reactions ?? []).reactions.filter(reaction => gives(reaction.do) || hears(reaction, objective.signal)).flatMap(reaction => doorsOpened(room, reaction.do));
  for (const link of room.links) {
    if (link.from === objective.signal && room.entities.find(entity => entity.id === link.to)?.mechanism?.type === 'door') doors.push(link.to);
  }
  return [...new Set(doors)];
}

/** The door that leads on: one of the plan's rather than a gate the step also opens. */
export const mainDoor = (room: Room, doors: readonly string[]) =>
  room.entities.find(entity => entity.id === (doors.filter(id => id.startsWith('plan-door-')).at(-1) ?? doors.at(-1)));

/** Every door of the level (hatches of the ducts and curtains included). */
export const doorsOf = (room: Room) => room.entities.filter(entity => entity.mechanism?.type === 'door');

/** Passes one step. `doors`: those it opens, held open when the level would not open them itself. */
export function passStep(world: World, objective: Objective): { readonly route: StepRoute; readonly doors: readonly string[] } {
  const route = stepRoute(world, objective);
  const doors = stepDoors(world.room, objective);
  if (route.by === 'reaction') world.reactions!.launch(route.reaction);
  else {
    if (route.by === 'memory') world.reactions!.writeMemory(objective.signal, objective.expected, 'set');
    else world.force(objective.signal, objective.expected);
    for (const id of doors) world.force(id, true);
  }
  return { route, doors };
}

export interface Place { readonly position: Position; readonly heading: number }

const inPit = (room: Room, [x, y, z]: Position) => room.entities.some(({ mechanism, position, size }) => mechanism?.type === 'zone' && mechanism.pit
  && Math.abs(x - position[0]) <= size[0] / 2 + 0.2 && Math.abs(z - position[2]) <= size[2] / 2 + 0.2 && Math.abs(y - position[1]) < 1);
const free = (world: World, position: Position) => world.canSpawn(position) && !inPit(world.room, position);

/** In front of a door, on the side R-01 comes from, facing it. */
export function beforeDoor(world: World, door: Entity): Place | undefined {
  const [x, y, z] = door.position;
  const alongX = door.size[0] >= door.size[2];
  const near = (alongX ? world.player[2] - z : world.player[0] - x) >= 0 ? 1 : -1;
  for (const side of [near, -near]) for (const away of [0.8, 1, 1.3, 1.7]) for (const aside of [0, 0.4, -0.4, 0.8, -0.8]) {
    const at: Position = [x + (alongX ? aside : side * away), y - door.size[1] / 2 + 0.02, z + (alongX ? side * away : aside)];
    // Heading 0 faces −Z and grows to the left.
    if (free(world, at)) return { position: at, heading: Math.atan2(at[0] - x, at[2] - z) };
  }
  return undefined;
}

/** As if R-01 had just come in by the nearest door of the room, looking in; else the free place nearest its middle. */
export function insideRoom(world: World, id: string): Place | undefined {
  const plan = world.room.floorPlan;
  const room = plan?.rooms.find(item => item.id === id);
  if (!plan || !room) return undefined;
  const range = (entity: Entity) => Math.hypot(entity.position[0] - world.player[0], (entity.position[1] - world.player[1]) * 3, entity.position[2] - world.player[2]);
  const y = storeyElevation(plan, room.storey ?? 0) + (room.raise ?? 0) + 0.02;
  const cx = room.x + room.width / 2;
  const cz = room.z + room.depth / 2;
  for (const door of doorsOf(world.room).sort((a, b) => range(a) - range(b))) {
    const [x, middle, z] = door.position;
    if (Math.abs(middle - door.size[1] / 2 - y) > 0.3) continue;
    const alongX = door.size[0] >= door.size[2];
    for (const side of [1, -1]) for (const away of [0.8, 1.1, 1.5]) {
      const at: Position = [x + (alongX ? 0 : side * away), y, z + (alongX ? side * away : 0)];
      // Heading 0 faces −Z and grows to the left: away from the door.
      if (roomAtPoint(plan, ...at)?.id === id && free(world, at)) return { position: at, heading: Math.atan2(x - at[0], z - at[2]) };
    }
  }
  const places: Position[] = [];
  for (const rect of roomRects(room)) {
    for (let x = rect.x + 0.4; x <= rect.x + rect.width - 0.4 + 1e-6; x += 0.4) {
      for (let z = rect.z + 0.4; z <= rect.z + rect.depth - 0.4 + 1e-6; z += 0.4) places.push([x, y, z]);
    }
  }
  const away = ([x, , z]: Position) => Math.hypot(x - cx, z - cz);
  const position = places.sort((a, b) => away(a) - away(b)).find(place => free(world, place));
  return position && { position, heading: world.heading };
}
