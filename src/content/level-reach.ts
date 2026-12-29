import { roomRects } from './floor-plan';
import { roomFloorY } from './room-rects';
import { storeyElevation } from './floor-plan-storeys';
import { framingCamera } from './reaction-clips';
import { eachTrigger, walkSteps, type Condition, type Reaction, type Term, type Trigger } from './reactions';
import { Air, boxOf, overlap, type Box, type Vec3 } from './sealed-air';
import { playsLoop } from './sound-loops';
import type { Entity, Room } from './room';

/**
 * What a player can ever reach, see or hear of a level, and what is left behind closed walls for
 * good (docs/157, lot PORTEE-1): « Exporter pour le jeu » leaves that out.
 *
 * Every answer leans to « keep ». Two things grow together until nothing changes, from nothing:
 * - the air that can be filled from R-01's start (and where a camera or a teleport may be), closed
 *   only by opaque boxes that never move and by doors that nothing can ever open;
 * - what may act: a control needs that air, a gate its inputs, a reaction one of its triggers and its
 *   condition, a flag somebody to raise it. What this file does not know may always act.
 *
 * Out of the growth: a room whose door waits for an authorisation the level never gives. The door
 * itself, seen from this side, stays. Pure: read from the room, never stored.
 */

/** Kit models that fill their box and let nothing through (frosted panes are painted on them). */
const OPAQUE_MODELS: ReadonlySet<string> = new Set(['blast-door', 'wooden-door', 'swing-door', 'fire-door', 'airlock-door', 'cold-room-door', 'elevator-doors', 'rollup-door', 'robot-flap']);
/** A box touches what lies within this distance (m). */
const TOUCH = 0.02;
/** Step along a camera's way from one shot to the next (m). */
const CAMERA_STEP = 0.2;

export interface SealedRoom {
  readonly id: string;
  readonly label: string;
  /** Why nobody ever sees it, as the Lab says it. */
  readonly reason: string;
  /** What the export leaves out of it (ids), its own walls aside. */
  readonly objects: readonly string[];
}

export interface LevelReach {
  /** The rooms of the plan nobody ever sees. */
  readonly rooms: readonly SealedRoom[];
  /** Objects, reactions, animations, terminal programs and traces left out of the game. */
  readonly entities: ReadonlySet<string>;
  readonly reactions: ReadonlySet<string>;
  readonly clips: ReadonlySet<string>;
  readonly terminals: ReadonlySet<string>;
  readonly routes: ReadonlySet<string>;
}

export interface ReachOptions {
  /** Other places R-01 may arrive at: the routes of a campaign that lead to this level. */
  readonly arrivals?: readonly Vec3[];
}

const NOTHING: LevelReach = { rooms: [], entities: new Set(), reactions: new Set(), clips: new Set(), terminals: new Set(), routes: new Set() };

/** Every string of a value. */
function strings(value: unknown, into: Set<string> = new Set()) {
  if (typeof value === 'string') into.add(value);
  else if (Array.isArray(value)) for (const item of value) strings(item, into);
  else if (value && typeof value === 'object') for (const item of Object.values(value)) strings(item, into);
  return into;
}

const pointBox = (point: readonly number[], margin = 0.05): Box => ({
  min: point.map(value => value - margin) as unknown as Vec3, max: point.map(value => value + margin) as unknown as Vec3,
});

/** Where an object may be: its box, stretched over what its own mechanism or route does to it. */
function sweptBox(entity: Entity): Box {
  const box = boxOf(entity, TOUCH);
  const min = [...box.min] as [number, number, number];
  const max = [...box.max] as [number, number, number];
  const stretch = (offset: readonly number[]) => offset.forEach((value, axis) => {
    min[axis] = Math.min(min[axis]!, box.min[axis]! + value);
    max[axis] = Math.max(max[axis]!, box.max[axis]! + value);
  });
  const { mechanism, route } = entity;
  for (const point of route?.points ?? []) stretch(point);
  if (mechanism?.type === 'elevator') stretch([0, Math.max(mechanism.travel, ...mechanism.stops ?? []), 0]);
  if (mechanism?.type === 'slider' || mechanism?.type === 'door') stretch(mechanism.travel);
  if (entity.angle || entity.tilt || (mechanism?.type === 'door' && mechanism.swing)) {
    const radius = Math.max(...entity.size);
    for (const offset of [[radius, 0, radius], [-radius, 0, -radius]]) stretch(offset);
  }
  return { min, max };
}

/** The volumes of a room of the plan: a slab of air at mid-height over each of its rectangles. */
function roomAir(plan: NonNullable<Room['floorPlan']>, room: NonNullable<Room['floorPlan']>['rooms'][number]): Box[] {
  const floor = storeyElevation(plan, room.storey ?? 0) + roomFloorY(room);
  const middle = floor + (room.height ?? plan.height) / 2;
  return roomRects(room).map(rect => ({
    min: [rect.x + 0.3, middle - 0.05, rect.z + 0.3], max: [rect.x + rect.width - 0.3, middle + 0.05, rect.z + rect.depth - 0.3],
  }));
}

export function levelReach(room: Room, options: ReachOptions = {}): LevelReach {
  if (!room.entities.length) return NOTHING;
  const entities = new Map(room.entities.map(entity => [entity.id, entity]));
  const reactions = (room.reactions ?? []).filter(reaction => reaction.enabled !== false);
  const memories = new Map((room.memories ?? []).map(memory => [memory.id, memory]));
  const terminals = room.terminals ?? [];
  const forced = new Set(room.settings?.exportKeep ?? []);
  const linksTo = new Map<string, Room['links']>();
  for (const link of room.links) linksTo.set(link.to, [...linksTo.get(link.to) ?? [], link]);
  const boxes = new Map(room.entities.map(entity => [entity.id, sweptBox(entity)]));

  // ---- What closes the air --------------------------------------------------------------------------
  // Anything an animation, a reaction or a terminal names may move: it closes nothing.
  const animated = strings([room.animations, room.reactions, room.motions, room.terminals]);
  const still = (entity: Entity) => entity.solid && !entity.shape && !entity.angle && !entity.tilt && !entity.shear && !entity.colliders && !entity.importedModel
    && !entity.form && !entity.route && !entity.trap && !entity.spin && !entity.jacks && !entity.spring && !entity.slime && !entity.companion && !entity.courier && !entity.grippable && !entity.mount && !entity.backstage
    && Object.keys(entity.mesh ?? {}).every(key => key === 'lock' || key === 'outline' || key === 'receiveShadow')
    // A wall of a lift's cabin rides it.
    // (An opened file hangs each lintel under its door in the tree: the wall over a door never moves.)
    && !(entity.parent !== undefined && entity.structure !== 'lintel' && (entities.get(entity.parent)?.mechanism || entities.get(entity.parent)?.route));
  const walls = room.entities.filter(entity => still(entity) && !entity.mechanism && !entity.model && !animated.has(entity.id));
  const doors = room.entities.filter(entity => still(entity) && entity.mechanism?.type === 'door' && (!entity.model || OPAQUE_MODELS.has(entity.model)));

  // ---- Where the air is filled from ----------------------------------------------------------------
  const body = (point: Vec3) => ({ min: [point[0] - 0.05, point[1] + 0.1, point[2] - 0.05], max: [point[0] + 0.05, point[1] + 0.3, point[2] + 0.05] }) as Box;
  /** Where a body or a camera may stand: a box around such a point hides nothing from it. */
  const eyes: Box[] = [body(room.spawn as Vec3), ...(options.arrivals ?? []).map(body)];
  const starts: Box[] = [];
  for (const entity of room.entities) if ((entity.mechanism?.type === 'capsule' && entity.mechanism.start) || forced.has(entity.id)) starts.push(boxes.get(entity.id)!);
  const plan = room.floorPlan;
  for (const item of plan?.rooms ?? []) if (forced.has(item.id)) starts.push(...roomAir(plan!, item));
  const cameras = new Map((room.animations?.cameras ?? []).map(camera => [camera.id, camera]));
  const clips = room.animations?.clips ?? [];

  // ---- What may act -----------------------------------------------------------------------------------
  const opened = new Set<string>();
  const touched = new Set<string>();
  const live = new Set<string>();
  const firing = new Set<Reaction>();
  const playing = new Set<Clip>();
  const filmed = new Set<string>();
  const glided = new Set<Clip>();
  let commanded = new Set<string>();
  /** Names in every place that may send a message or raise a flag besides the reactions. */
  const elsewhere = strings([room.dialogues, room.ziaKeywords, room.ziaReplies, room.entities.map(entity => entity.mechanism)]);
  const inReactions = strings(reactions.map(reaction => reaction.do));
  const inTerminals = strings(terminals);
  let said = new Set<string>();

  const acts = (id: string) => !entities.has(id) || live.has(id);
  const isSaid = (id: string) => said.has(id) || elsewhere.has(id);
  const raised = (id: string) => {
    const memory = memories.get(id);
    return !memory || memory.kind !== 'flag' || memory.initial || memory.keep === true || isSaid(id);
  };
  const termMay = (term: Term): boolean => 'group' in term ? !term.is || conditionMay(term.group) : 'is' in term && term.is === true
    ? 'entity' in term ? acts(term.entity) : 'memory' in term ? raised(term.memory) : true
    : true;
  const conditionMay = (condition: Pick<Condition, 'mode' | 'count' | 'terms'> | undefined): boolean => {
    if (!condition) return true;
    const may = condition.terms.filter(termMay).length;
    return condition.mode === 'any' ? may > 0 : may >= (condition.mode === 'at-least' ? condition.count ?? 1 : condition.terms.length);
  };
  /** GROUPES-2: one of the objects is enough, or each must be able to. */
  const triggerMay = (whole: Trigger): boolean => ('all' in whole && whole.all ? eachTrigger(whole).every(oneMay) : eachTrigger(whole).some(oneMay));
  const oneMay = (trigger: Trigger): boolean => {
    switch (trigger.on) {
      case 'activated': return touched.has(trigger.entity) || commanded.has(trigger.entity) || !entities.has(trigger.entity);
      case 'turns-on': case 'turns-off': case 'held': return acts(trigger.entity) && raised(trigger.entity);
      // A message nobody writes in the level may come from the engine.
      case 'message': return isSaid(trigger.message) || !(inReactions.has(trigger.message) || inTerminals.has(trigger.message));
      case 'terminal': {
        const program = terminals.find(item => item.id === trigger.terminal || item.entity === trigger.terminal);
        return !program || touched.has(program.entity) || commanded.has(program.entity) || commanded.has(program.id);
      }
      default: return true;
    }
  };
  /** Whether the output of an object may ever be something else than its rest « no ». */
  const mayAct = (entity: Entity): boolean => {
    const { id, mechanism } = entity;
    if (!mechanism || commanded.has(id)) return true;
    const links = linksTo.get(id) ?? [];
    const input = (port: string) => links.some(link => (link.input ?? 'in') === port && acts(link.from));
    const wired = (port: string) => links.some(link => (link.input ?? 'in') === port);
    switch (mechanism.type) {
      case 'switch': return mechanism.initial || touched.has(id);
      case 'timed-button': case 'terminal': case 'counter': case 'ai-console': case 'zone': case 'facing-sensor': case 'security-camera': return touched.has(id);
      case 'speaker': return touched.has(id) || input('in');
      case 'socket': {
        const item = entities.get(mechanism.item);
        return touched.has(id) && (!item || touched.has(item.id) || commanded.has(item.id) || (item.mechanism?.type === 'item' && item.mechanism.carry !== undefined));
      }
      case 'door': return input('in');
      case 'and': return ['a', 'b', 'c', 'd'].every(port => port === 'a' || port === 'b' ? input(port) : !wired(port) || input(port));
      case 'or': case 'xor': return ['a', 'b', 'c', 'd'].some(input);
      case 'boolean-select': return input('a') || input('b');
      case 'signal-timer': return input('in') || (mechanism.mode === 'repeat' && !wired('in'));
      case 'tick-delay': return mechanism.initial || input('in');
      case 'latch': return mechanism.initial || input('set') || input('toggle');
      default: return true;
    }
  };

  const everything = [...boxes.values(), ...starts, ...eyes, ...[...cameras.values()].flatMap(camera => cameraBoxes(camera.position, camera.target, camera.orbit))];
  let air: Air | undefined;
  let changed = true;
  let refill = true;
  const seeds = [...starts];
  const outside = (box: Box) => !eyes.some(eye => overlap(eye, box));
  while (changed) {
    changed = false;
    if (refill) {
      air = Air.of([...walls, ...doors.filter(door => !opened.has(door.id))].map(entity => boxOf(entity)).filter(outside), everything);
      if (!air) return NOTHING;
      air.fill([...eyes, ...seeds]);
      refill = false;
      for (const entity of room.entities) {
        if (touched.has(entity.id) || !air.touches(boxes.get(entity.id)!)) continue;
        touched.add(entity.id);
        changed = true;
        if (entity.mechanism?.type === 'teleport' && !entity.mechanism.lost) { eyes.push(body(entity.mechanism.target as Vec3)); refill = true; }
      }
    }
    // A block has no trigger of its own: it runs when what may act names it (« Appeler un bloc », docs/173).
    for (const reaction of reactions) if (!firing.has(reaction) && conditionMay(reaction.if) && (isSaid(reaction.id) || reaction.when.some(triggerMay))) {
      firing.add(reaction);
      changed = true;
      for (const { step } of walkSteps(reaction.do)) if (step.do === 'shot' && step.of !== undefined) {
        const subject = entities.get(step.of);
        if (!subject) continue;
        const camera = framingCamera('shot', room, subject, step.framing);
        eyes.push(...cameraBoxes(camera.position, camera.target, camera.orbit));
        seeds.push(boxes.get(subject.id)!);
        refill = true;
      }
    }
    // Whatever these name may move, light up, be raised or be said.
    const doing = [[...firing].map(reaction => reaction.do), terminals.filter(program => touched.has(program.entity) || commanded.has(program.entity) || commanded.has(program.id))];
    said = strings(doing);
    const wanted = strings([[...playing].map(ownNames), room.dialogues, room.entities.map(entity => entity.mechanism)], new Set(said));
    for (const clip of clips) if (!playing.has(clip) && (clip.autoplay || wanted.has(clip.id))) { playing.add(clip); changed = true; }
    for (const [id, camera] of cameras) if (!filmed.has(id) && wanted.has(id)) {
      filmed.add(id);
      eyes.push(...cameraBoxes(camera.position, camera.target, camera.orbit));
      refill = true;
    }
    // A camera that glides from one shot to the next may cross a wall on its way.
    for (const clip of playing) if (!glided.has(clip)) { glided.add(clip); eyes.push(...glides(clip, cameras)); refill = true; }
    commanded = strings([[...playing].map(ownNames), room.dialogues, room.entities.flatMap(entity => entity.mechanism?.type === 'elevator' ? [entity.mechanism.landings] : [])], new Set(said));
    for (const entity of room.entities) if (!live.has(entity.id) && mayAct(entity)) { live.add(entity.id); changed = true; }
    for (const door of doors) if (!opened.has(door.id) && live.has(door.id)) { opened.add(door.id); refill = true; }
    changed ||= refill;
  }
  if (!air) return NOTHING;
  return leftOut(room, { air, touched, live, commanded, forced, firing, playing, boxes, doors: doors.filter(door => !opened.has(door.id)), linksTo });
}

type Clip = NonNullable<Room['animations']>['clips'][number];
type Camera = NonNullable<Room['animations']>['cameras'][number];
/** What an item names besides itself. */
const ownNames = (item: { readonly id: string; readonly label: string }) => ({ ...item, id: undefined, label: undefined });

/** The way of the camera between the shots of a clip. */
function glides(clip: Clip, cameras: ReadonlyMap<string, Camera>): Box[] {
  return clip.tracks.flatMap(track => track.type !== 'camera' ? [] : track.shots.flatMap((shot, index) => {
    const [from, to] = [cameras.get(track.shots[index - 1]?.camera ?? ''), cameras.get(shot.camera)];
    if (!from || !to) return [];
    const steps = Math.ceil(Math.hypot(...from.position.map((value, axis) => to.position[axis]! - value)) / CAMERA_STEP);
    return Array.from({ length: steps }, (_, step) => pointBox(from.position.map((value, axis) => value + (to.position[axis]! - value) * step / steps)));
  }));
}

/** The places of a virtual camera: its own, or the circle it follows. */
function cameraBoxes(position: readonly number[], target: readonly number[], orbit = 0): Box[] {
  if (!orbit) return [pointBox(position)];
  const [dx, dz] = [position[0]! - target[0]!, position[2]! - target[2]!];
  const count = Math.max(8, Math.ceil(2 * Math.PI * Math.hypot(dx, dz) / CAMERA_STEP));
  return Array.from({ length: count }, (_, index) => {
    const angle = 2 * Math.PI * index / count;
    return pointBox([target[0]! + dx * Math.cos(angle) - dz * Math.sin(angle), position[1]!, target[2]! + dx * Math.sin(angle) + dz * Math.cos(angle)]);
  });
}

interface Grown {
  readonly air: Air;
  readonly touched: ReadonlySet<string>;
  readonly live: ReadonlySet<string>;
  readonly commanded: ReadonlySet<string>;
  readonly forced: ReadonlySet<string>;
  readonly firing: ReadonlySet<Reaction>;
  readonly playing: ReadonlySet<Clip>;
  readonly boxes: ReadonlyMap<string, Box>;
  /** The doors nothing ever opens. */
  readonly doors: readonly Entity[];
  readonly linksTo: ReadonlyMap<string, Room['links']>;
}

/** From what may be reached to what goes: nothing kept may need what is left out. */
function leftOut(room: Room, { air, touched, live, commanded, forced, firing, playing, boxes, doors, linksTo }: Grown): LevelReach {
  const plan = room.floorPlan;
  const entities = new Map(room.entities.map(entity => [entity.id, entity]));
  const heard = (entity: Entity) => playsLoop(entity) || entity.soundClue || entity.soundEvents || entity.slime || entity.route || entity.courier
    || entity.mechanism?.type === 'speaker' || entity.mechanism?.type === 'elevator'
    // It changes by itself behind the wall: its sound may come through.
    || (entity.mechanism !== undefined && (linksTo.get(entity.id) ?? []).some(link => live.has(link.from)));
  const planned = plan?.rooms.flatMap(item => roomRects(item)) ?? [];
  // Without a plan, or outside its rooms, a lamp lights through walls (docs/engine: the room mask).
  const lightsAcross = (entity: Entity) => entity.mechanism?.type === 'light' && !planned.some(rect =>
    entity.position[0] > rect.x && entity.position[0] < rect.x + rect.width && entity.position[2] > rect.z && entity.position[2] < rect.z + rect.depth);

  const kept = new Set(room.entities.filter(entity => touched.has(entity.id) || forced.has(entity.id) || !air.touchesClosed(boxes.get(entity.id)!) || heard(entity) || lightsAcross(entity)).map(entity => entity.id));
  const keptReactions = new Set((room.reactions ?? []).filter(reaction => firing.has(reaction)));
  const clips = room.animations?.clips ?? [];
  const keptClips = new Set(playing);
  // A door that stays shut needs nothing of what will never open it, when only doors read it.
  const shut = new Set(room.entities.filter(entity => entity.mechanism?.type === 'door' && !live.has(entity.id)).map(entity => entity.id));
  for (let before = -1; before !== shut.size;) {
    before = shut.size;
    for (const id of shut) if (room.links.some(link => link.from === id && !shut.has(link.to))) shut.delete(id);
  }
  const { entities: _entities, links: _links, reactions: _reactions, terminals: _terminals, floorPlan: _plan, routes: _routes, conveyorLines: _lines, logicSheets: _sheets, authorNotes: _notes, animations: _animations, settings, ...rest } = room;
  void [_entities, _links, _reactions, _terminals, _plan, _routes, _lines, _sheets, _notes, _animations];
  const base = strings([rest, { ...settings, exportKeep: undefined }]);
  const programs = room.terminals ?? [];
  const keptPrograms = new Set<(typeof programs)[number]>();
  for (let grown = true; grown;) {
    grown = false;
    const names = new Set(base);
    for (const id of kept) { strings(ownNames(entities.get(id)!), names); }
    for (const item of [...keptReactions, ...keptClips]) strings(ownNames(item), names);
    for (const program of keptPrograms) strings(program, names);
    for (const link of room.links) if (kept.has(link.to) && !(shut.has(link.to) && !live.has(link.from))) names.add(link.from);
    for (const camera of room.animations?.cameras ?? []) if (names.has(camera.id)) strings(ownNames(camera), names);
    for (const clip of clips) if (!keptClips.has(clip) && names.has(clip.id)) { keptClips.add(clip); grown = true; }
    for (const program of programs) if (!keptPrograms.has(program) && (kept.has(program.entity) || names.has(program.id))) { keptPrograms.add(program); names.add(program.entity); grown = true; }
    for (const reaction of room.reactions ?? []) if (!keptReactions.has(reaction) && names.has(reaction.id)) { keptReactions.add(reaction); grown = true; }
    for (const entity of room.entities) if (!kept.has(entity.id) && names.has(entity.id)) { kept.add(entity.id); grown = true; }
    if (grown) continue;
    // What is kept behind a wall keeps what it stands on, runs into or is muffled by.
    for (const id of [...kept]) {
      const entity = entities.get(id)!;
      if (touched.has(id) || entity.backstage) continue;
      const moves = entity.slime || entity.route || entity.courier || entity.grippable || entity.mechanism?.type === 'push-block' || entity.mechanism?.type === 'conveyor' || entity.mechanism?.type === 'elevator' || commanded.has(id);
      if (!moves && !heard(entity)) continue;
      const pocket = air.pocket([boxes.get(id)!]);
      for (const other of room.entities) if (!kept.has(other.id) && (moves || other.structure) && pocket.holds(boxes.get(other.id)!)) { kept.add(other.id); grown = true; }
    }
  }

  const rooms: SealedRoom[] = [];
  for (const item of plan?.rooms ?? []) {
    const volume = roomAir(plan!, item);
    if (volume.some(box => air.touches(box))) continue;
    const pocket = air.pocket(volume);
    // The author's own things in there: is any of them still needed?
    const inside = room.entities.filter(entity => !touched.has(entity.id) && pocket.holds(boxOf(entity)));
    if (!inside.some(entity => !kept.has(entity.id))) continue;
    const way = doors.filter(door => touched.has(door.id) && pocket.holds(boxes.get(door.id)!) && !entities.get(door.id)!.id.startsWith('plan-leaf-'));
    const names = way.map(door => `« ${door.label} »`).join(', ');
    const waits = way.some(door => (linksTo.get(door.id) ?? []).length || commandedSomewhere(room, door.id));
    rooms.push({
      id: item.id, label: item.label, objects: inside.filter(entity => !kept.has(entity.id) && !entity.structure).map(entity => entity.id),
      reason: !way.length ? 'aucun passage n’y mène depuis le départ.'
        : waits ? `${names} reste fermée : ce qui la commande est hors d’atteinte ou n’est jamais accordé.` : `${names} reste fermée : rien ne l’ouvre.`,
    });
  }
  const routes = (room.routes ?? []).filter(route => !base.has(route.id) && !routeBoxes(route).some(box => air.touches(box)));
  const gone = new Set(room.entities.filter(entity => !kept.has(entity.id)).map(entity => entity.id));
  // A reaction turned off or an animation nothing starts goes by its own rule (`withoutUnused`),
  // unless it names what is left out.
  const orphan = (item: { readonly id: string; readonly label: string }) => [...strings(ownNames(item))].some(name => gone.has(name));
  return {
    rooms, entities: gone,
    reactions: new Set((room.reactions ?? []).filter(reaction => !keptReactions.has(reaction) && (reaction.enabled !== false || orphan(reaction))).map(reaction => reaction.id)),
    clips: new Set(clips.filter(clip => !keptClips.has(clip) && orphan(clip)).map(clip => clip.id)),
    terminals: new Set(programs.filter(program => !keptPrograms.has(program)).map(program => program.id)),
    routes: new Set(routes.map(route => route.id)),
  };
}

const commandedSomewhere = (room: Room, id: string) => (room.reactions ?? []).some(reaction => strings(reaction.do).has(id));

/** Boxes along a trace (docs/54, 55), wide enough for its thickness; an unknown shape touches everything. */
function routeBoxes(route: NonNullable<Room['routes']>[number]): Box[] {
  const everywhere: Box = { min: [-1e6, -1e6, -1e6], max: [1e6, 1e6, 1e6] };
  const points = (route as { points?: unknown }).points;
  if (!Array.isArray(points) || !points.length || !points.every(point => Array.isArray(point) && point.length === 3 && point.every(value => typeof value === 'number'))) return [everywhere];
  const list = points as [number, number, number][];
  const boxes = (route.bodies ?? []).map(item => boxOf(item, TOUCH));
  list.forEach((point, index) => {
    const from = list[index - 1] ?? point;
    const steps = Math.max(1, Math.ceil(Math.hypot(...point.map((value, axis) => value - from[axis]!)) / 0.1));
    for (let step = 0; step <= steps; step++) boxes.push(pointBox(from.map((value, axis) => value + (point[axis]! - value) * step / steps), 0.15));
  });
  return boxes;
}

/** The level without what nobody ever reaches, sees or hears. The author's document is never changed. */
export function withinReach(room: Room, reach: LevelReach): Room {
  if (!reach.entities.size && !reach.reactions.size && !reach.clips.size && !reach.terminals.size && !reach.routes.size) return room;
  const next: Room = {
    ...room,
    entities: room.entities.filter(entity => !reach.entities.has(entity.id)),
    links: room.links.filter(link => !reach.entities.has(link.from) && !reach.entities.has(link.to)),
  };
  if (room.reactions) next.reactions = room.reactions.filter(reaction => !reach.reactions.has(reaction.id));
  if (room.animations && (reach.clips.size || reach.entities.size)) next.animations = {
    ...room.animations,
    clips: room.animations.clips.filter(clip => !reach.clips.has(clip.id)),
    cameras: room.animations.cameras.filter(camera => !(camera.follow !== undefined && reach.entities.has(camera.follow))),
  };
  if (room.terminals) next.terminals = room.terminals.filter(program => !reach.terminals.has(program.id));
  if (room.routes) next.routes = room.routes.filter(route => !reach.routes.has(route.id));
  return next;
}
