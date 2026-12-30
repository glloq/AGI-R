import { ductFootprint, ductHeight, ductLevels } from './floor-plan-ducts';
import { storeyElevation, tallRoomOf } from './floor-plan-storeys';
import { planRoomGroups } from './room-groups';
import { counterAsks, doable, levelMeans, startedBy, strings, type LevelMeans } from './level-means';
import { ductSidePlace, levelPassages, passageWords, planStoreys, startRoom, type LevelPassage, type PassageGate } from './level-passages';
import { conditionTerms, termNames, triggerObjects, type Reaction, type Step } from './reactions';
import { triggerText } from './reaction-words';
import { ports, type Entity, type Room } from './room';

/**
 * The player's way through a level (docs/230): its rooms in the order R-01 may enter them, what opens
 * each passage, and what never opens because its key lies behind it.
 *
 * R-01 first goes wherever nothing stops him (step 1). What he may touch there opens doors; the
 * rooms behind them are step 2; and so on until nothing new opens. What may act is the rule of the
 * export (level-means.ts), read strictly; the ways are those of « À vérifier » (level-passages.ts).
 *
 * It says what is possible, not what is easy: his size and shape, a jump, a code the player has to
 * find, a battery are not looked at. In doubt a door opens. Pure: read from the room, never stored.
 */
export interface JourneySource {
  /** `object`: the player acts on it or carries it; `talk`: a conversation; `event`: an instant (the start, a timer…). */
  readonly kind: 'object' | 'talk' | 'event';
  readonly id: string;
  readonly label: string;
  /** The room it stands in. */
  readonly room?: string;
}
export interface JourneyGate {
  readonly entity: string;
  readonly label: string;
  /** The step whose rooms hold what opens it; absent: it never opens. */
  readonly step?: number;
  readonly by: readonly JourneySource[];
  /** Why it never opens. */
  readonly why?: string;
  /** What it waits for is behind it, or behind another door that stays shut. */
  readonly lost?: readonly JourneySource[];
}
export interface JourneyWay {
  /** The room R-01 comes from. */
  readonly from: string;
  readonly words: string;
  readonly gates: readonly JourneyGate[];
}
export interface JourneyRoom {
  readonly id: string;
  readonly label: string;
  /** Absent: R-01 never enters it. */
  readonly step?: number;
  /** How many rooms he crosses to get there from the first room of its step. */
  readonly depth: number;
  /** The first way in; absent for the room he starts in, and where no passage leads. */
  readonly way?: JourneyWay;
  /** What the player uses in it to open something, and the names of what each opens. */
  readonly uses: readonly { readonly source: JourneySource; readonly opens: readonly string[] }[];
}
export interface JourneyEnd {
  readonly entity: string;
  readonly label: string;
  readonly room?: string;
  readonly step?: number;
  readonly gates: readonly JourneyGate[];
}
export interface LevelJourney {
  /** In the order R-01 may enter them; those he never enters come last. */
  readonly rooms: readonly JourneyRoom[];
  readonly steps: number;
  readonly ends: readonly JourneyEnd[];
  /** Passages between two rooms already joined another way. */
  readonly others: readonly (JourneyWay & { readonly to: string })[];
  /** Gates that wait for something R-01 can never have. */
  readonly stuck: readonly JourneyGate[];
}

const known = new WeakMap<Room, LevelJourney | undefined>();
/** The journey of a level with a plan of rooms; read once for a document. */
export function levelJourney(room: Room): LevelJourney | undefined {
  if (!known.has(room)) known.set(room, read(room));
  return known.get(room);
}

/** A door of the plan that opens as R-01 comes near stops nobody. */
const opensAlone = (room: Room, gate: PassageGate) => gate.on === undefined && room.links.some(link => link.to === gate.entity && /^plan-(?:zone-.+|duct-.+-approach-\d+)$/.test(link.from));

/** The rooms R-01 enters and what opens, step by step; `lost`: an object nothing ever touches nor loads. */
function explore(room: Room, lost?: string) {
  const plan = room.floorPlan;
  const start = startRoom(room);
  if (!plan?.rooms.length || start === undefined) return undefined;
  const entities = new Map(room.entities.map(entity => [entity.id, entity]));
  const places = placesOf(room);

  // The ways out of each place. A doubtful one only counts for a room with no other way in.
  const all = levelPassages(room);
  const entered = new Set(all.filter(item => !item.unsure).flatMap(item => item.oneWay ? [item.to] : [item.from, item.to]));
  const ways = new Map<string, { to: string; passage: LevelPassage }[]>();
  const out = (from: string, to: string, passage: LevelPassage) => ways.set(from, [...ways.get(from) ?? [], { to, passage }]);
  for (const passage of all) {
    if (passage.unsure && entered.has(passage.from) && entered.has(passage.to)) continue;
    out(passage.from, passage.to, passage);
    if (!passage.oneWay) out(passage.to, passage.from, passage);
  }

  const means = levelMeans(room, { strict: true });
  const reached = new Map<string, { step: number; depth: number; from?: string; passage?: LevelPassage }>([[start, { step: 1, depth: 0 }]]);
  const opened = new Map<string, { step: number; by: JourneySource[] }>();
  const free = (gate: PassageGate) => opensAlone(room, gate) || opened.has(gate.entity);
  const trace = tracer(room, means, places);
  const touch = () => {
    for (const entity of room.entities) {
      if (means.touched.has(entity.id) || entity.id === lost) continue;
      const at = places.get(entity.id);
      // In no room at all: never held against the level.
      if (!at || at.some(id => reached.has(id))) means.touched.add(entity.id);
    }
    while (means.grow());
  };
  const gates = new Map<string, PassageGate>();
  for (const { gates: list } of all) for (const gate of list) gates.set(gate.entity, gate);
  const exits = room.entities.filter(entity => entity.mechanism?.type === 'exit');
  for (const exit of exits) if (exit.mechanism?.type === 'exit' && exit.mechanism.locked) gates.set(exit.id, { entity: exit.id });

  let step = 1;
  for (;;) {
    // Wherever he goes without opening anything more, nearest first.
    const queue = [...reached.keys()];
    const before = reached.size;
    for (const at of queue) for (const { to, passage } of ways.get(at) ?? []) {
      if (reached.has(to) || !passage.gates.every(free)) continue;
      const { step: since, depth } = reached.get(at)!;
      reached.set(to, { step, depth: (since === step ? depth : -1) + (to.startsWith('duct:') ? 0 : 1), from: at, passage });
      queue.push(to);
    }
    if (step > 1 && reached.size === before) step--;
    touch();
    let more = false;
    for (const gate of gates.values()) {
      if (opened.has(gate.entity) || opensAlone(room, gate) || !means.live.has(gate.on ?? gate.entity)) continue;
      opened.set(gate.entity, { step, by: latest(trace(gate.on ?? gate.entity, true), reached, step) });
      more = true;
    }
    if (!more) break;
    step++;
  }
  return { plan, entities, places, all, ways, means, reached, opened, free, trace, gates, exits };
}

/**
 * The level when R-01 never has the use of `lost` (docs/240): whether it still ends, and the way he may
 * take for good while `lost` stays behind. `undefined`: no plan, or a level nothing here can end.
 */
export function levelWithout(room: Room, lost: string): { readonly ends: boolean; readonly leaves?: LevelPassage } | undefined {
  const [whole, less] = [explore(room), explore(room, lost)];
  if (!whole || !less || !ending(room, whole)) return undefined;
  const { reached, free, places, all } = less;
  const home = places.get(lost) ?? [];
  if (!home.some(id => reached.has(id))) return { ends: ending(room, less) };
  /** Whether R-01 may still come back to it: every doubtful way counts, but beside a sure one that goes one way. */
  const ways = all.filter(item => !item.unsure || !all.some(sure => sure.oneWay && !sure.unsure && sure.kind === item.kind && [sure.from, sure.to].sort().join('>') === [item.from, item.to].sort().join('>')));
  const back = (from: string) => {
    const found = new Set([from]);
    for (const at of found) {
      if (home.includes(at)) return true;
      for (const { from: a, to: b, oneWay, gates } of ways) {
        if (!gates.every(free)) continue;
        if (a === at) found.add(b);
        else if (b === at && !oneWay) found.add(a);
      }
    }
    return false;
  };
  // Up a duct is in doubt unless told; a hole with a rail round it is not fallen into.
  const railed = room.floorPlan!.wells?.some(well => well.rail);
  const leaves = all.find(({ kind, from, to, oneWay, noReturn, unsure, gates }) => !unsure && (noReturn || (oneWay && kind !== 'duct' && !(kind === 'hole' && railed))) && reached.has(from) && gates.every(free) && !back(to));
  return { ends: ending(room, less), ...(leaves ? { leaves } : {}) };
}

/** Whether an exit may be taken; without any, whether every objective may be met. */
function ending(room: Room, { exits, places, reached, opened, means }: NonNullable<ReturnType<typeof explore>>): boolean {
  if (exits.length) return exits.some(({ id, mechanism }) => (places.get(id)?.some(at => reached.has(at)) ?? true) && !(mechanism?.type === 'exit' && mechanism.locked && !opened.has(id)));
  const memories = new Set((room.memories ?? []).map(memory => memory.id));
  const wanted = room.objectives?.steps ?? [];
  return wanted.length > 0 && wanted.every(({ signal, expected }) => expected !== true
    || means.conditionMay({ terms: [memories.has(signal) ? { memory: signal, is: true } : { entity: signal, is: true }] } as Parameters<typeof means.conditionMay>[0]));
}

function read(room: Room): LevelJourney | undefined {
  const explored = explore(room);
  if (!explored) return undefined;
  const { plan, entities, places, all, ways, means, reached, opened, free, trace, gates, exits } = explored;
  const rooms = new Map(plan.rooms.map(item => [item.id, item]));
  const steps = Math.max(...[...reached.values()].map(item => item.step));

  // What stays shut, and why.
  const told = new Map<string, JourneyGate>();
  const tell = (gate: PassageGate): JourneyGate => {
    const done = told.get(gate.entity);
    if (done) return done;
    const label = entities.get(gate.entity)?.label ?? gate.entity;
    const open = opened.get(gate.entity);
    const made: JourneyGate = open ? { entity: gate.entity, label, step: open.step, by: open.by }
      : opensAlone(room, gate) ? { entity: gate.entity, label, step: 0, by: [] } : { entity: gate.entity, label, by: [], ...whyShut(gate) };
    told.set(gate.entity, made);
    return made;
  };
  const roomName = (id: string | undefined) => (id === undefined ? undefined : rooms.get(id)?.label);
  const whyShut = (gate: PassageGate): Pick<JourneyGate, 'why' | 'lost'> => {
    const wants = trace(gate.on ?? gate.entity, false);
    if (!wants.length) return { why: 'rien ne l’ouvre' };
    const lost = wants.filter(item => item.kind === 'object' && !means.touched.has(item.id));
    if (!lost.length) return { why: 'ce qui la commande n’arrive jamais' };
    const behind = beyond(gate.entity);
    const [first] = lost;
    const where = roomName(first!.room);
    const others = lost.length > 1 ? ` (et ${lost.length - 1} autre${lost.length > 2 ? 's' : ''})` : '';
    return { lost, why: `« ${first!.label} »${others} est ${first!.room !== undefined && behind.has(first!.room) ? 'derrière elle' : 'hors d’atteinte'}${where ? `, dans « ${where} »` : ''}` };
  };
  /** The places R-01 would find by forcing this gate, the other shut ones left alone. */
  const beyond = (entity: string): Set<string> => {
    const found = new Set<string>();
    const queue = [...reached.keys()];
    for (const at of queue) for (const { to, passage } of ways.get(at) ?? []) {
      if (reached.has(to) || found.has(to) || !passage.gates.every(gate => gate.entity === entity || free(gate))) continue;
      found.add(to);
      queue.push(to);
    }
    return found;
  };

  /** Back along ducts to the room he comes from, with every gate on the way. */
  const wayIn = (from: string, passage: LevelPassage, back: ReadonlyMap<string, { from?: string; passage?: LevelPassage }>): JourneyWay => {
    const taken = [passage];
    let at = from;
    while (at.startsWith('duct:')) {
      const link = back.get(at);
      if (!link?.passage || link.from === undefined || taken.length > 16) break;
      taken.unshift(link.passage);
      at = link.from;
    }
    const named = taken.find(item => item.name)?.name;
    return { from: at, words: named ?? passageWords[taken[0]!.kind], gates: [...new Set(taken.flatMap(item => item.gates))].map(tell).filter(gate => gate.step !== 0) };
  };

  // The rooms never entered: from the shut gate that leads to each, nearest first.
  const shut = new Map<string, { from: string; passage: LevelPassage; depth: number }>();
  const queue = [...reached.keys()];
  for (const at of queue) for (const { to, passage } of ways.get(at) ?? []) {
    if (reached.has(to) || shut.has(to)) continue;
    shut.set(to, { from: at, passage, depth: (shut.get(at)?.depth ?? -1) + (to.startsWith('duct:') ? 0 : 1) });
    queue.push(to);
  }
  const back = new Map<string, { from?: string; passage?: LevelPassage }>([...shut, ...reached]);

  const opens = new Map<string, { source: JourneySource; opens: Set<string> }>();
  for (const [entity, { by }] of opened) for (const source of by) {
    if (source.kind !== 'object' || source.room === undefined) continue;
    const entry = opens.get(source.id) ?? { source, opens: new Set<string>() };
    entry.opens.add(entities.get(entity)?.label ?? entity);
    opens.set(source.id, entry);
  }
  const list = [...reached.keys(), ...shut.keys(), ...plan.rooms.map(item => item.id)].filter((id, index, ids) => rooms.has(id) && ids.indexOf(id) === index && (!rooms.get(id)!.core || reached.has(id)))
    .map((id): JourneyRoom => {
      const found = reached.get(id);
      const link = back.get(id);
      return {
        id, label: rooms.get(id)!.label, ...(found ? { step: found.step } : {}), depth: found?.depth ?? shut.get(id)?.depth ?? 0,
        ...(link?.passage && link.from !== undefined ? { way: wayIn(link.from, link.passage, back) } : {}),
        uses: [...opens.values()].filter(({ source }) => source.room === id).map(({ source, opens: labels }) => ({ source, opens: [...labels] })),
      };
    });

  const used = new Set([...back.values()].map(item => item.passage));
  const others = new Map<string, JourneyWay & { to: string }>();
  for (const passage of all) {
    if (passage.unsure || used.has(passage) || !rooms.has(passage.from) || !rooms.has(passage.to)) continue;
    const key = [passage.from, passage.to].sort().join('>');
    if (!others.has(key) && !list.some(item => item.way && [item.id, item.way.from].sort().join('>') === key)) others.set(key, { from: passage.from, to: passage.to, words: passageWords[passage.kind], gates: passage.gates.map(tell).filter(gate => gate.step !== 0) });
  }

  const ends = exits.map((entity): JourneyEnd => {
    const at = places.get(entity.id) ?? [];
    const here = at.map(id => reached.get(id)?.step).filter((value): value is number => value !== undefined).sort((a, b) => a - b)[0];
    const place = at.find(id => reached.has(id)) ?? at[0];
    // A duct that ends the level: the room it leaves from, with its own hatch.
    const inDuct = place?.startsWith('duct:') ? back.get(place) : undefined;
    const way = inDuct?.passage && inDuct.from !== undefined ? wayIn(inDuct.from, inDuct.passage, back) : undefined;
    const lock = gates.has(entity.id) ? tell({ entity: entity.id }) : undefined;
    const list = [...way?.gates ?? [], ...lock ? [lock] : []];
    const step = at.length && here === undefined || list.some(gate => gate.step === undefined) ? undefined : Math.max(here ?? 1, ...lock?.step !== undefined ? [lock.step] : []);
    const from = way?.from ?? place;
    return { entity: entity.id, label: entity.label, ...(from !== undefined && rooms.has(from) ? { room: from } : {}), ...(step !== undefined ? { step } : {}), gates: list };
  });
  for (const gate of gates.values()) tell(gate);
  return { rooms: list, steps, ends, others: [...others.values()], stuck: [...told.values()].filter(gate => gate.step === undefined && gate.lost) };
}

/** Of what opens a gate, what R-01 finds last says best why it opens now. */
function latest(sources: readonly JourneySource[], reached: ReadonlyMap<string, { step: number }>, step: number): JourneySource[] {
  const fresh = sources.filter(item => item.room !== undefined && reached.get(item.room)?.step === step);
  return fresh.length ? fresh : [...sources];
}

/** The rooms and ducts each object stands in or on the edge of; absent: none. */
function placesOf(room: Room): Map<string, string[]> {
  const plan = room.floorPlan!;
  const places = new Map<string, string[]>();
  for (const group of planRoomGroups(room)?.groups ?? []) for (const id of group.members) places.set(id, [group.id]);
  const { storeys, touching } = planStoreys(plan);
  const inDuct = ductSidePlace(plan);
  const ducts = plan.ducts.flatMap(duct => {
    const levels = ductLevels(duct);
    const base = storeyElevation(plan, duct.storey ?? 0);
    return ductFootprint(duct).map((rect, side) => ({ id: inDuct(duct, side), rect, low: base + Math.min(levels[side]!, levels[side + 1]!) - 0.05, high: base + Math.max(levels[side]!, levels[side + 1]!) + ductHeight(duct) + 0.05 }));
  });
  for (const entity of room.entities) {
    if (entity.structure || !(entity.mechanism || entity.slime || entity.companion || entity.courier)) continue;
    const [x, y, z] = entity.position;
    const duct = ducts.find(({ rect, low, high }) => x > rect.x && x < rect.x + rect.width && z > rect.z && z < rect.z + rect.depth && y > low && y < high);
    if (duct) { places.set(entity.id, [duct.id]); continue; }
    if (places.has(entity.id)) continue;
    // In the thickness of a wall, or a zone over two rooms: whichever R-01 enters first.
    const [w, h, d] = entity.size;
    const rect = { x: x - w / 2 - 0.4, z: z - d / 2 - 0.4, width: w + 0.8, depth: d + 0.8 };
    const near = storeys.flatMap((_, storey) => {
      const floor = storeyElevation(plan, storey);
      return y + h / 2 > floor - 0.2 && (storey + 1 >= storeys.length || y - h / 2 < storeyElevation(plan, storey + 1)) ? touching(storey, rect) : [];
    }).map(id => tallRoomOf(plan, id)?.id ?? id);
    if (near.length) places.set(entity.id, [...new Set(near)]);
  }
  return places;
}

/**
 * Back from an object to what the player does for it: through the wires, the reactions that command
 * it, the messages, memories and conversations between them. `played`: only by what may act now.
 */
function tracer(room: Room, means: LevelMeans & Pick<ReturnType<typeof levelMeans>, 'conditionMay' | 'triggerMay'>, places: ReadonlyMap<string, readonly string[]>) {
  const entities = new Map(room.entities.map(entity => [entity.id, entity]));
  const memories = new Set((room.memories ?? []).map(memory => memory.id));
  const reactions = (room.reactions ?? []).filter(reaction => reaction.enabled !== false);
  const dialogues = room.dialogues ?? [];
  const spoken = new Map(dialogues.map(dialogue => [dialogue.id, strings(dialogue.nodes)]));
  const landings = new Map(room.entities.flatMap(entity => (entity.mechanism?.type === 'elevator' ? (entity.mechanism.landings ?? []).flat().map(id => [id, entity.id] as const) : [])));

  return (goal: string, played: boolean): JourneySource[] => {
    const found = new Map<string, JourneySource>();
    const seen = new Set<string>();
    const may = played ? means.conditionMay : () => true;
    const steps = (reaction: Reaction): Step[] => doable(reaction.do, may);
    const source = (item: JourneySource) => { if (!found.has(item.kind + item.id)) found.set(item.kind + item.id, item); };
    const active = (reaction: Reaction) => !played || means.firing.has(reaction);
    const byHand = (entity: Entity) => { const at = places.get(entity.id)?.find(id => !id.startsWith('duct:')); source({ kind: 'object', id: entity.id, label: entity.label, ...(at !== undefined ? { room: at } : {}) }); };

    function object(id: string, depth: number) {
      if (seen.has(id) || depth > 24) return;
      seen.add(id);
      if (memories.has(id)) { memory(id, depth); return; }
      const entity = entities.get(id);
      if (!entity) return;
      const { mechanism } = entity;
      const size = found.size;
      for (const link of room.links) if (link.to === id && (!played || !entities.has(link.from) || means.live.has(link.from))) {
        object(link.from, depth + 1);
        const asks = counterAsks(entities.get(link.from), id);
        if (asks !== undefined) object(asks, depth + 1);
      }
      for (const reaction of reactions) if (active(reaction) && steps(reaction).some(step => startedBy(step).includes(id))) cause(reaction, depth + 1);
      const lift = landings.get(id);
      if (lift !== undefined) object(lift, depth + 1);
      if (mechanism?.type === 'socket') { const item = entities.get(mechanism.item); if (item) byHand(item); }
      const acted = mechanism ? ports[mechanism.type].interactive === true || (found.size === size && !['door', 'exit'].includes(mechanism.type)) : true;
      if (acted && !isPassive(mechanism?.type)) byHand(entity);
    }
    function memory(id: string, depth: number) {
      for (const reaction of reactions) if (active(reaction) && steps(reaction).some(step => 'memory' in step && step.memory === id && !(step.do === 'set-memory' && step.value === false))) cause(reaction, depth + 1);
    }
    /** A message or a block: whatever sends or calls it. */
    function name(id: string, depth: number) {
      if (seen.has('name:' + id) || depth > 24) return;
      seen.add('name:' + id);
      for (const reaction of reactions) if (active(reaction) && steps(reaction).some(step => (step.do === 'send' && step.message === id) || (step.do === 'call' && step.reaction === id) || (step.do === 'dialogue' && step.dialogue === id))) cause(reaction, depth + 1);
      for (const dialogue of dialogues) if (spoken.get(dialogue.id)!.has(id) && dialogue.id !== id) { source({ kind: 'talk', id: dialogue.id, label: dialogue.label }); name(dialogue.id, depth + 1); }
      for (const program of room.terminals ?? []) if (strings(program).has(id)) object(program.entity, depth + 1);
    }
    function cause(reaction: Reaction, depth: number) {
      if (seen.has('reaction:' + reaction.id) || depth > 24) return;
      seen.add('reaction:' + reaction.id);
      for (const trigger of reaction.when) {
        if (played && !means.triggerMay(trigger)) continue;
        if (trigger.on === 'message') name(trigger.message, depth + 1);
        else if ('memory' in trigger) object(trigger.memory, depth + 1);
        else if (trigger.on === 'becomes-true') terms(trigger.if, depth + 1);
        else if (trigger.on === 'terminal') { const program = (room.terminals ?? []).find(item => item.id === trigger.terminal || item.entity === trigger.terminal); if (program) object(program.entity, depth + 1); }
        else if ('entity' in trigger) for (const id of triggerObjects(trigger)) object(id, depth + 1);
        else if ('clip' in trigger) clip(trigger.clip, depth + 1);
        else source({ kind: 'event', id: JSON.stringify(trigger), label: triggerText(room, trigger) });
      }
      if (!reaction.when.length) name(reaction.id, depth + 1);
      if (reaction.if) terms(reaction.if, depth + 1);
    }
    function clip(id: string, depth: number) {
      if (seen.has('clip:' + id)) return;
      seen.add('clip:' + id);
      for (const reaction of reactions) if (active(reaction) && steps(reaction).some(step => 'clip' in step && step.clip === id)) cause(reaction, depth + 1);
    }
    function terms(condition: Parameters<typeof conditionTerms>[0], depth: number) {
      for (const term of conditionTerms(condition)) {
        if ('is' in term && term.is === false) continue;
        for (const { entity, memory: read } of termNames(term)) object((entity ?? read)!, depth + 1);
      }
    }
    object(goal, 0);
    return [...found.values()];
  };
}

/** Blocks that only pass a signal on: never what the player does. */
const PASSIVE: ReadonlySet<string> = new Set(['not', 'and', 'or', 'xor', 'latch', 'signal-timer', 'tick-delay', 'sequence', 'count', 'compare', 'sum', 'to-number', 'boolean-select', 'number-select', 'game-state', 'door', 'exit', 'light', 'lamp', 'gear', 'animation', 'animation-state', 'animation-value']);
const isPassive = (type: string | undefined) => type !== undefined && PASSIVE.has(type);
