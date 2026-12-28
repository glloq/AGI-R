import { curveHeight, curvePlace, curvePoint } from './belt-curve';
import { PART_WORDS, sortedWords } from './builtin-logic';
import { isPartSensor } from './part-sensors';
import { motionCycle } from './motion-cycle';
import { beltSpot, gathers, LIFT_HIGH, LIFT_WAYS, MARK_WORDS, mouthOf, PUSH_PAST, PUSH_WAYS, rejects, spreads } from './parts';
import { servable } from './line-stopper';
import type { Entity, Mechanism, Room } from './room';
import { isLogic, quoted, ruleSentences } from './wiring-reading';

/**
 * A production line read as a whole (lot LOGIQUE-1, docs/163, greg's rule « aucune logique
 * cachée »): which machine a piece meets after which, who brings the pallets, what the vehicles
 * open and wait for. None of it is written anywhere as a chain: it comes from where the belts, the
 * machines and the vehicles stand, so it is worked out here from the same rules as the simulation
 * (runtime/part-flow.ts). Pure: a view of the room, nothing is stored.
 */
export type LineStepKind = 'run' | 'source' | 'merge' | 'station' | 'arm' | 'place' | 'vehicle' | 'exit' | 'stock' | 'signal' | 'door';
export interface LineStep {
  readonly id: string;
  readonly kind: LineStepKind;
  /** What it is (« Machine de ligne »…). */
  readonly title: string;
  readonly label: string;
  /** What it does, in short sentences. */
  readonly lines: readonly string[];
  /** The object, or the alike objects the step stands for. */
  readonly members: readonly { readonly entity: string; readonly label: string }[];
}
export interface LineLink { readonly from: string; readonly to: string; readonly kind: 'parts' | 'pallets' | 'signal' }
export interface LineSection { readonly title: string; readonly steps: readonly LineStep[] }
export interface ProductionLine {
  readonly id: string;
  readonly label: string;
  readonly sections: readonly LineSection[];
  readonly links: readonly LineLink[];
  /** What keeps a machine from ever having a piece. */
  readonly warnings: readonly { readonly entity: string; readonly text: string }[];
  /** Every machine, belt and vehicle of the line. */
  readonly entities: ReadonlySet<string>;
}

type LineRoom = Pick<Room, 'entities' | 'links'> & Partial<Pick<Room, 'reactions' | 'memories' | 'animations' | 'terminals' | 'objectives'>>;
type Of<T extends Mechanism['type']> = Entity & { readonly mechanism: Extract<Mechanism, { type: T }> };
const is = <T extends Mechanism['type']>(entity: Entity, type: T): entity is Of<T> => entity.mechanism?.type === type;
const n = (value: number) => String(Math.round(value * 10) / 10).replace('.', ',');
const count = (value: number, one: string, many = `${one}s`) => `${value} ${value > 1 ? many : one}`;

const within = (x: number, z: number, entity: Entity, margin = 0) => Math.abs(x - entity.position[0]) <= entity.size[0] / 2 + margin && Math.abs(z - entity.position[2]) <= entity.size[2] / 2 + margin;
/** Height of the band of a belt under a point. */
function bandAt(belt: Of<'conveyor'>, x: number, z: number) {
  const top = belt.position[1] + belt.size[1] / 2;
  if (belt.shape === 'curve') return top - (belt.mechanism.curve?.bank ?? 0);
  if (belt.shape !== 'ramp' || !belt.slope) return top;
  const axis = belt.slope[1] === 'x' ? 0 : 2;
  const along = ((axis ? z : x) - belt.position[axis]) / belt.size[axis] + 0.5;
  return top - belt.size[1] * (1 - Math.max(0, Math.min(1, belt.slope[0] === '+' ? along : 1 - along)));
}

/** What a piece meets, machine after machine, from any point of the belts. */
function walker(entities: readonly Entity[]) {
  const belts = entities.filter(entity => is(entity, 'conveyor'));
  const stops = entities.filter(entity => is(entity, 'part-station') && entity.mechanism.passage !== 'wrap' || is(entity, 'part-merge') || is(entity, 'part-exit'));
  const packers = entities.filter(entity => is(entity, 'part-arm')).filter(arm => !arm.mechanism.from);
  const flow = (belt: Of<'conveyor'>) => ({ axis: belt.mechanism.axis === 'x' ? 0 : 2, sign: belt.mechanism.speed < 0 ? -1 : 1 }) as const;
  /** The way the pieces go out of a belt: a curved one ends a quarter turn from where it began (docs/223). */
  const leaving = (belt: Of<'conveyor'>) => {
    const { curve, speed } = belt.mechanism;
    if (!curve) return flow(belt);
    return speed < 0 ? { axis: 2, sign: curve.centre[1] } as const : { axis: 0, sign: curve.centre[0] } as const;
  };
  const along = (belt: Of<'conveyor'>, x: number, z: number) => { if (belt.mechanism.curve) return (belt.mechanism.speed < 0 ? -1 : 1) * curvePlace(belt, belt.position, x, z)[0]; const { axis, sign } = flow(belt); return sign * (axis ? z : x); };
  const over = (belt: Of<'conveyor'>, stop: Entity) => {
    const [x, y, z] = stop.position;
    if (!within(x, z, belt, 0.02)) return false;
    const band = bandAt(belt, x, z);
    return band >= y - stop.size[1] / 2 - 0.6 && band <= y + stop.size[1] / 2;
  };
  const on = new Map(belts.map(belt => [belt, stops.filter(stop => over(belt, stop)).sort((a, b) => along(belt, a.position[0], a.position[2]) - along(belt, b.position[0], b.position[2]))]));
  /** The highest belt under a point. */
  const under = (x: number, y: number, z: number, but?: Entity) => belts.filter(belt => belt !== but && (belt.mechanism.curve ? curveHeight(belt, belt.position, x, z, 0.02, 0.02) !== undefined : within(x, z, belt)) && bandAt(belt, x, z) <= y)
    .sort((a, b) => bandAt(b, x, z) - bandAt(a, x, z))[0];
  const used = new Set<string>();
  /** The next machine after `x, z` on `belt`, or what waits at its end; nothing: the pieces fall on the floor. */
  function next(belt: Of<'conveyor'>, x: number, z: number, after?: Entity, depth = 0): Entity | undefined {
    used.add(belt.id);
    const at = along(belt, x, z);
    // A piece that comes in from the side is already in the volume of the junction it enters.
    const stop = on.get(belt)!.find(item => item !== after && along(belt, item.position[0], item.position[2]) >= at - (is(item, 'part-merge') ? 0.35 : 0.01));
    if (stop) return stop;
    const { axis, sign } = leaving(belt);
    const end: [number, number] = [belt.position[0], belt.position[2]];
    if (belt.mechanism.curve) end.splice(0, 2, ...curvePoint(belt, belt.position, belt.mechanism.speed < 0 ? 0 : 1));
    else end[axis ? 1 : 0] += sign * belt.size[axis] / 2;
    const top = bandAt(belt, ...end);
    const taken = packers.find(arm => Math.hypot(arm.position[0] - end[0], arm.position[2] - end[1]) <= arm.mechanism.reach + 0.6);
    if (depth < 200) for (const reach of [0.05, 0.2, 0.35]) {
      const point: [number, number] = [...end];
      point[axis ? 1 : 0] += sign * reach;
      const onto = under(point[0], top + 0.06, point[1], belt);
      if (onto && (onto.mechanism.curve || !(flow(onto).axis === axis && flow(onto).sign !== sign))) return next(onto, point[0], point[1], after, depth + 1);
    }
    return taken;
  }
  return { belts, used, under, next, beltOf: (stop: Entity) => belts.find(belt => (on.get(belt) as readonly Entity[]).includes(stop)) };
}

const VEHICLE_WORDS = { any: 'passe', loaded: 'chargé y est', full: 'plein y est', empty: 'vide y est' } as const;
const inBox = (point: readonly number[], box: Entity) => within(point[0]!, point[2]!, box, 0.05);
/** Points along the route of a vehicle, in the room, every 25 cm. */
function track(vehicle: Entity) {
  const stops = [[0, 0, 0], ...vehicle.route?.points ?? [], ...(vehicle.route?.closed ? [[0, 0, 0]] : [])];
  const out: number[][] = [];
  for (let k = 1; k < stops.length; k++) {
    const a = stops[k - 1]!, b = stops[k]!;
    const parts = Math.max(1, Math.ceil(Math.hypot(b[0]! - a[0]!, b[2]! - a[2]!) / 0.25));
    for (let i = 0; i <= parts; i++) out.push([0, 1, 2].map(axis => vehicle.position[axis]! + a[axis]! + (b[axis]! - a[axis]!) * i / parts));
  }
  return out.length ? out : [[...vehicle.position]];
}

/** The machine that has the pieces after this one, which is on a belt of the room or about to be. */
export function nextStation(room: Pick<Room, 'entities'>, from: Entity): string | undefined {
  const walk = walker(room.entities.some(entity => entity.id === from.id) ? room.entities : [...room.entities, from]);
  const belt = walk.beltOf(from);
  const to = belt && walk.next(belt, from.position[0], from.position[2], from);
  return to && servable(to) ? to.id : undefined;
}

export function productionLines(room: LineRoom): ProductionLine[] {
  const { entities } = room;
  const machines = entities.filter(entity => entity.mechanism?.type.startsWith('part-'));
  if (!machines.length) return [];
  const byId = new Map(entities.map(entity => [entity.id, entity]));
  const name = (id: string) => byId.get(id)?.label ?? id;
  const walk = walker(entities);
  const raw: LineLink[] = [];
  const add = (from: string, to: string, kind: LineLink['kind']) => { if (from !== to && !raw.some(item => item.from === from && item.to === to)) raw.push({ from, to, kind }); };
  const warnings: { entity: string; text: string }[] = [];

  // The pieces: from each arrival, machine after machine, to an arm or a way out.
  const reached = new Set<string>();
  const follow = (from: Entity, belt: Of<'conveyor'>, x: number, z: number, after?: Entity) => {
    const to = walk.next(belt, x, z, after);
    if (!to) { warnings.push({ entity: from.id, text: `Après ${quoted(from.label)}, les pièces tombent au bout du tapis : rien ne les prend` }); return; }
    add(from.id, to.id, 'parts');
    if (reached.has(to.id)) return;
    reached.add(to.id);
    const its = is(to, 'part-station') || is(to, 'part-merge') ? walk.beltOf(to) : undefined;
    // A pusher has two ways out: what it pushes, to its back, and what it lets by. A lift has one, above and ahead.
    const sent = is(to, 'part-station') ? to.mechanism.passage : undefined;
    if (sent === 'push' || sent === 'lift') {
      const [x, z] = (sent === 'push' ? PUSH_WAYS : LIFT_WAYS)[(to.yaw ?? 0) % 4]!;
      const at = [to.position[0] + x * (to.size[0] / 2 + PUSH_PAST), to.position[2] + z * (to.size[2] / 2 + PUSH_PAST)] as const;
      const onto = walk.under(at[0], to.position[1] + to.size[1] * (sent === 'push' ? 0.5 : LIFT_HIGH - 0.45), at[1], its);
      if (onto) follow(to, onto, at[0], at[1], to);
      else warnings.push({ entity: to.id, text: sent === 'push' ? `Aucun tapis derrière ${quoted(to.label)} : les pièces qu’il pousse tombent au sol` : `Aucun tapis en haut de ${quoted(to.label)} : les pièces qu’il monte tombent au sol` });
      if (sent === 'lift') return;
    }
    if (its) follow(to, its, to.position[0], to.position[2], to);
    // An arm that puts them on another belt: they go on from there.
    if (is(to, 'part-arm') && !to.mechanism.from) for (const id of to.mechanism.onto) {
      const belt = walk.belts.find(item => item.id === id);
      const spot = belt && beltSpot(to.position, to.mechanism.reach, belt);
      if (spot) follow(to, belt, ...spot);
      else if (belt) warnings.push({ entity: to.id, text: `${quoted(belt.label)} est hors de portée de ${quoted(to.label)} : rapprochez-les, ou augmentez sa portée` });
    }
  };
  for (const source of machines) if (is(source, 'part-source')) {
    const [x, y, z] = source.position;
    const belt = walk.under(x, y + mouthOf(source), z);
    if (belt) follow(source, belt, x, z); else warnings.push({ entity: source.id, text: `Aucun tapis sous ${quoted(source.label)} : ses pièces tombent au sol` });
  }
  for (const machine of machines) if ((is(machine, 'part-station') && machine.mechanism.passage !== 'wrap' || is(machine, 'part-merge')) && !reached.has(machine.id)) warnings.push({ entity: machine.id, text: `Aucune pièce n’arrive jusqu’à ${quoted(machine.label)}` });
  // The arms: what they fill, where the full pallets come from, who brings the empty ones.
  const loaders = new Map<string, string[]>();
  for (const arm of machines) if (is(arm, 'part-arm')) {
    const { onto, from = [], empties = [], stock } = arm.mechanism;
    if (!onto.length) warnings.push({ entity: arm.id, text: `${quoted(arm.label)} ne pose rien : aucun objet choisi dans « Charge »` });
    for (const id of from) add(id, arm.id, 'parts');
    for (const id of onto) if (byId.get(id)?.mechanism?.type !== 'conveyor') { add(arm.id, id, 'parts'); loaders.set(id, [...loaders.get(id) ?? [], arm.id]); }
    for (const id of empties) add(id, arm.id, 'pallets');
    if (stock) { if (empties.length) add(arm.id, stock, 'pallets'); else add(stock, arm.id, 'pallets'); }
  }
  // The volumes that take the load off, or give new pallets, where a vehicle stops or passes.
  const carriers = [...new Set(raw.flatMap(link => [link.from, link.to]))].map(id => byId.get(id)!).filter(entity => !entity.mechanism);
  const passes = new Map(carriers.map(vehicle => [vehicle.id, track(vehicle)]));
  for (const exit of machines) if (is(exit, 'part-exit')) for (const vehicle of carriers) {
    if (!vehicle.route || !passes.get(vehicle.id)!.some(point => inBox(point, exit))) continue;
    if (exit.mechanism.stock) add(exit.id, vehicle.id, 'pallets'); else add(vehicle.id, exit.id, 'parts');
  }

  // A machine that wraps the load of a vehicle stopped in it.
  for (const wrapper of machines) if (is(wrapper, 'part-station') && wrapper.mechanism.passage === 'wrap') {
    const served = carriers.filter(vehicle => vehicle.route && passes.get(vehicle.id)!.some(point => inBox(point, wrapper)));
    for (const vehicle of served) add(vehicle.id, wrapper.id, 'parts');
    if (!served.length) warnings.push({ entity: wrapper.id, text: `Aucun véhicule chargé par un bras ne passe sous ${quoted(wrapper.label)}` });
  }

  // One line per group of machines that work together.
  const root = new Map<string, string>();
  const find = (id: string): string => { const up = root.get(id) ?? id; return up === id ? id : find(up); };
  for (const machine of machines) root.set(machine.id, find(machine.id));
  for (const link of raw) root.set(find(link.from), find(link.to));
  for (const exit of machines) if (is(exit, 'part-exit') && exit.mechanism.stock) root.set(find(exit.id), find(exit.mechanism.stock));
  const groups = new Map<string, Set<string>>();
  for (const id of new Set([...machines.map(item => item.id), ...raw.flatMap(link => [link.from, link.to])])) (groups.get(find(id)) ?? groups.set(find(id), new Set()).get(find(id))!).add(id);
  const sentences = ruleSentences(room).flatMap(group => group.sentences);
  const list = [...groups.values()];
  return list.map((ids, index) => describe(ids, index));

  function describe(ids: ReadonlySet<string>, index: number): ProductionLine {
    const own = raw.filter(link => ids.has(link.from));
    // Alike neighbours are one step: the arrivals that feed the same place, the junctions in a row.
    const lead = new Map<string, string>();
    const head = (id: string): string => { const up = lead.get(id) ?? id; return up === id ? id : head(up); };
    for (const link of own) {
      const a = byId.get(link.from)!, b = byId.get(link.to)!;
      if (is(a, 'part-merge') && is(b, 'part-merge') && a.mechanism.mode === b.mechanism.mode) lead.set(head(a.id), head(b.id));
    }
    const feeds = new Map<string, string>();
    for (const link of own) if (is(byId.get(link.from)!, 'part-source')) {
      const to = head(link.to);
      const first = feeds.get(to);
      if (first) lead.set(link.from, first); else feeds.set(to, link.from);
    }
    const members = new Map<string, Entity[]>();
    for (const entity of entities) if (ids.has(entity.id)) (members.get(head(entity.id)) ?? members.set(head(entity.id), []).get(head(entity.id))!).push(entity);
    const links: LineLink[] = [];
    for (const link of own) {
      const from = head(link.from), to = head(link.to);
      if (from !== to && !links.some(item => item.from === from && item.to === to)) links.push({ from, to, kind: link.kind });
    }
    // In the order a piece meets them: the longest way from an arrival (a loop is cut).
    const rank = new Map<string, number>();
    const walking = new Set<string>();
    const depth = (id: string): number => {
      const known = rank.get(id);
      if (known !== undefined) return known;
      walking.add(id);
      let value = 0;
      for (const link of links) if (link.kind === 'parts' && link.to === id && !walking.has(link.from)) value = Math.max(value, depth(link.from) + 1);
      walking.delete(id);
      rank.set(id, value);
      return value;
    };
    const keys = [...members.keys()];
    const pieces = new Set(links.filter(link => link.kind === 'parts').flatMap(link => [link.from, link.to]));
    const isPallets = (id: string) => { const first = members.get(id)![0]!; return is(first, 'part-stock') || (is(first, 'part-exit') && !!first.mechanism.stock) || (!pieces.has(id) && !first.mechanism); };
    const steps = keys.filter(id => !isPallets(id)).sort((a, b) => depth(a) - depth(b)).map(id => step(id, members.get(id)!));
    // The pallets, in the order they travel: loaded, brought, stored.
    const PALLET_ORDER = (id: string) => { const first = members.get(id)![0]!; return is(first, 'part-exit') ? 0 : is(first, 'part-stock') ? 2 : 1; };
    const pallets = keys.filter(isPallets).sort((a, b) => PALLET_ORDER(a) - PALLET_ORDER(b)).map(id => step(id, members.get(id)!));

    // What starts it: every object whose yes reaches the « marche » of its machines and belts.
    const beltIds = walk.belts.filter(belt => walk.used.has(belt.id) && (list.length === 1 || [...ids].some(id => { const stop = byId.get(id)!; return stop.mechanism && walk.beltOf(stop) === belt; }))).map(belt => belt.id);
    const running = [...ids].filter(id => { const type = byId.get(id)!.mechanism?.type; return type === 'part-source' || type === 'part-station' || type === 'part-arm'; });
    const starters = new Map<string, Set<string>>();
    const free: string[] = [];
    for (const id of [...running, ...beltIds]) {
      const wires = room.links.filter(link => link.to === id && link.input === 'in');
      if (!wires.length) free.push(id);
      for (const wire of wires) (starters.get(wire.from) ?? starters.set(wire.from, new Set()).get(wire.from)!).add(id);
    }
    const tally = (which: Iterable<string>) => {
      const kinds = { 'part-source': 0, conveyor: 0, 'part-station': 0, 'part-arm': 0 };
      for (const id of which) { const type = byId.get(id)!.mechanism!.type; if (type in kinds) kinds[type as keyof typeof kinds]++; }
      return [[kinds['part-source'], 'arrivée'], [kinds.conveyor, 'tapis', 'tapis'], [kinds['part-station'], 'machine'], [kinds['part-arm'], 'bras', 'bras']]
        .flatMap(([value, one, many]) => value ? [count(value as number, one as string, (many ?? `${one}s`) as string)] : []).join(', ');
    };
    /** What a logic block that starts machines waits for itself: the buttons behind it, in words. */
    const askedBy = (id: string, fed: ReadonlySet<string>) => {
      const type = byId.get(id)?.mechanism?.type;
      const rule = type && isLogic(type) ? sentences.find(sentence => sentence.edge.from === id && fed.has(sentence.edge.to)) ?? sentences.find(sentence => fed.has(sentence.edge.to)) : undefined;
      return rule ? [`Actif ${rule.when.replace(/^Quand /, 'quand ')}`] : [];
    };
    const start: LineStep[] = [...starters].map(([id, fed]) => ({ id, kind: 'run', title: 'Met en marche', label: name(id), lines: [...askedBy(id, fed), `Tant qu’il est actif : ${tally(fed)} en marche`, 'Sinon : tout s’arrête sur place'], members: byId.has(id) ? [{ entity: id, label: name(id) }] : [] }));
    if (free.length) start.push({ id: `${index}/free`, kind: 'run', title: 'Toujours en marche', label: tally(free), lines: ['Aucun fil sur leur entrée « marche » : tournent dès le début'], members: free.length > 12 ? [] : free.map(id => ({ entity: id, label: name(id) })) });

    // The signals: a zone a vehicle goes through, a pile that runs low, an arm that is done… and what each opens.
    const signals: LineStep[] = [];
    const vehicles = [...ids].map(id => byId.get(id)!).filter(entity => entity.route);
    const senders = entities.filter(entity => (is(entity, 'zone') && !!entity.mechanism.vehicle && vehicles.some(vehicle => passes.get(vehicle.id)?.some(point => inBox(point, entity)))) || (ids.has(entity.id) && entity.mechanism?.type.startsWith('part-')));
    /** The objects a yes reaches, through the logic blocks. */
    const targets = (from: string, seen = new Set<string>()): Set<string> => {
      const out = new Set<string>();
      for (const link of room.links) if (link.from === from && !seen.has(link.to)) {
        seen.add(link.to);
        const type = byId.get(link.to)?.mechanism?.type;
        if (type && isLogic(type)) for (const id of targets(link.to, seen)) out.add(id); else out.add(link.to);
      }
      return out;
    };
    // The sensors over its belts (docs/172).
    const lineBelts = beltIds.map(id => byId.get(id) as Of<'conveyor'>);
    for (const sensor of entities) if (isPartSensor(sensor) && lineBelts.some(belt => within(sensor.position[0], sensor.position[2], belt) && Math.abs(bandAt(belt, sensor.position[0], sensor.position[2]) - sensor.position[1]) < sensor.size[1] / 2 + 0.3)) senders.push(sensor);
    for (const sender of senders) {
      const reaches = targets(sender.id);
      if (isPartSensor(sender) && is(sender, 'zone')) {
        const { part, partColor, partMark } = sender.mechanism;
        signals.push({ id: sender.id, kind: 'signal', title: 'Capteur de pièces', label: sender.label, members: [{ entity: sender.id, label: sender.label }], lines: [
          `Actif quand ${part === 'any' ? 'une pièce' : `une pièce (${PART_WORDS[part!]})`} ${partColor ? 'de la couleur choisie ' : ''}${partMark ? `avec ${MARK_WORDS[partMark]} ` : ''}passe devant lui`,
          ...(reaches.size ? [`Commande ${[...reaches].slice(0, 3).map(id => quoted(name(id))).join(', ')}${reaches.size > 3 ? '…' : ''}`] : ['Ne commande encore rien : tirez un fil de lui vers une machine'])] });
      }
      const waits = vehicles.filter(vehicle => vehicle.route!.legs?.some(leg => leg.on === sender.id));
      if (!reaches.size && !waits.length) continue;
      if (is(sender, 'zone') && sender.mechanism.vehicle) {
        const by = vehicles.filter(vehicle => passes.get(vehicle.id)!.some(point => inBox(point, sender)));
        signals.push({ id: sender.id, kind: 'signal', title: 'Zone surveillée', label: sender.label, members: [{ entity: sender.id, label: sender.label }], lines: [
          `Active quand ${by.map(vehicle => quoted(vehicle.label)).join(' ou ')} ${VEHICLE_WORDS[sender.mechanism.vehicle!]}`,
          ...waits.map(vehicle => `Laisse repartir ${quoted(vehicle.label)}`)] });
        for (const vehicle of by) links.push({ from: vehicle.id, to: sender.id, kind: 'signal' });
      }
      for (const vehicle of waits) links.push({ from: head(sender.id), to: vehicle.id, kind: 'signal' });
      for (const id of reaches) {
        links.push({ from: head(sender.id), to: head(id), kind: 'signal' });
        if (ids.has(id) || signals.some(item => item.id === id)) continue;
        const rules = sentences.filter(sentence => sentence.edge.to === id);
        // Next to the zone that opens it.
        signals.push({ id, kind: 'door', title: 'Commandé par la ligne', label: name(id), members: [{ entity: id, label: name(id) }], lines: rules.map(rule => `${rule.does.replace(/ ?« .*$/, '')} ${rule.when.replace(/^Quand /, 'tant que ')}`) });
      }
    }
    const first = [...ids].map(id => byId.get(id)!).find(entity => is(entity, 'part-source'));
    const sections = ([
      ['Marche', start], ['Le chemin des pièces', steps], ['Les palettes vides', pallets], ['Zones et portes', signals],
    ] as const).filter(([, items]) => items.length).map(([title, items]) => ({ title, steps: items }));
    return {
      id: first?.id ?? [...ids][0]!, label: list.length > 1 ? `Ligne de production ${index + 1}` : 'Ligne de production', sections, links,
      warnings: warnings.filter(item => ids.has(item.entity)), entities: new Set([...ids, ...beltIds]),
    };
  }

  function step(id: string, group: readonly Entity[]): LineStep {
    const [first] = group as [Entity];
    const made = (kind: LineStepKind, title: string, label: string, lines: string[]): LineStep => ({ id, kind, title, label, lines, members: group.map(entity => ({ entity: entity.id, label: entity.label })) });
    const m = first.mechanism;
    const cycle = motionCycle(room, first);
    switch (m?.type) {
      case 'part-source': {
        const every = group.map(entity => (entity as Of<'part-source'>).mechanism.every);
        const least = Math.min(...every), most = Math.max(...every);
        const total = group.reduce((sum, entity) => sum + (entity as Of<'part-source'>).mechanism.count, 0);
        return made('source', 'Arrivée', group.length > 1 ? `${group.length} arrivées` : first.label, [
          `Une pièce toutes les ${least === most ? n(least) : `${n(least)} à ${n(most)}`} s${group.length > 1 ? ' chacune' : ` : ${PART_WORDS[m.shape]}`}`, `${total} pièces en tout, qui reviennent ici une fois enlevées`]);
      }
      case 'part-merge': return made('merge', 'Priorité de croisement', group.length > 1 ? `${group.length} croisements` : first.label, [`Une pièce à la fois : ${{ alternate: 'chaque tapis à son tour', arrival: 'la première arrivée d’abord', straight: 'd’abord celle qui va tout droit' }[m.mode]}`]);
      case 'part-station': if (m.passage === 'wrap') return made('station', 'Filmeuse', first.label, ['Filme le chargement du véhicule arrêté dessous', 'Le dit quand c’est fini']);
        if (m.feeds) return made('station', 'Vérin stoppeur', first.label, [`Retient les pièces, en laisse passer une quand ${quoted(name(m.feeds))} est prête`]);
        if (m.passage === 'push') return made('station', 'Pousseur', first.label, [`Pousse ${sortedWords(m)} hors du tapis, vers son dos`, 'Laisse passer les autres']);
        if (m.passage === 'lift') return made('station', 'Élévateur', first.label, [`Monte chaque pièce en ${n(m.seconds)} s`, 'La pose devant lui, sur le tapis du haut']);
        return made('station', 'Machine', first.label, [...(gathers(m) > 1 ? [`Réunit ${gathers(m)} pièces en une`] : []), ...(spreads(m) > 1 ? [`D’une pièce, en fait ${spreads(m)}`] : []), ...(rejects(m) ? [`Marque une pièce sur ${rejects(m)} d’une croix de rebut`] : []), `${{ stop: gathers(m) > 1 ? 'La travaille' : 'Arrête chaque pièce', top: 'La pièce tombe dedans par le dessus :', through: 'La pièce la traverse sans s’arrêter, en au moins' }[m.passage ?? 'stop']} ${n(m.seconds)} s`, m.shape || m.color ? `La rend ${[m.shape ? `en ${PART_WORDS[m.shape]}` : '', m.color ? 'd’une autre couleur' : ''].filter(Boolean).join(', ')}` : 'La rend sans la changer']);
      case 'part-arm': return made('arm', m.from ? 'Bras à fourches' : 'Bras', first.label, m.from
        ? [`Porte chaque palette pleine sur ${m.onto.map(id => quoted(name(id))).join(' ou ')}, en ${n(m.seconds)} s`, `Plein à ${count(m.columns * m.rows, 'palette')}`, ...(m.empties?.length ? [`Range les palettes vides de ${m.empties.map(id => quoted(name(id))).join(' ou ')}`] : []), 'Attend si R-01 est à la place de la palette']
        : [`Pose chaque pièce sur ${m.onto.map(id => quoted(name(id))).join(' ou ')}, en ${n(m.seconds)} s`, ...(m.onto.every(id => byId.get(id)?.mechanism?.type === 'conveyor') ? ['Attend si la place est prise sur le tapis'] : [`Plein à ${count(m.columns * m.rows * m.layers, 'pièce')}`]), 'Attend si R-01 est à la place de la pièce']);
      case 'part-stock': return made('stock', 'Pile de palettes', first.label, [`${count(m.count, 'palette')} au départ`, `Demande une pile neuve à ${m.low}${m.low ? ' ou moins' : ''}`]);
      case 'part-exit': return made('exit', m.stock ? 'Chargement des palettes vides' : 'Enlèvement', first.label, m.stock
        ? [`Donne une pile neuve au véhicule arrêté là, pour ${quoted(name(m.stock))}`, 'Seulement tant que son entrée est active']
        : ['Enlève les pièces et leur palette', 'Chaque pièce repart de son arrivée']);
      default: {
        if (!first.route) return made('place', 'Emplacement', first.label, ['Reçoit la palette en cours, au sol']);
        const waits = cycle?.phases.filter(phase => phase.until?.entity) ?? [];
        return made('vehicle', 'Véhicule', first.label, [
          `Un tour : ${waits.length ? 'au moins ' : ''}${n(cycle?.seconds ?? 0)} s`,
          ...waits.map(phase => `${phase.label.split(' :')[0]} : repart quand ${phase.until!.text} est actif`)]);
      }
    }
  }
}
