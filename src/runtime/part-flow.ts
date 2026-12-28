import type { Entity, Mechanism } from '../content/room';
import { entityBoxes } from '../content/entity-boxes';
import { curveHeight, curvePlace, curveRadii, curveStep } from '../content/belt-curve';
import { ARM_STEPS, beltSpot, gathers, LIFT_HIGH, LIFT_WAYS, liftAt, mouthOf, PART_MARKS, PUSH_PAST, PUSH_WAYS, PUSHED, rejects, SENSED_TINT, spreads, type PartMark, type PartShape } from '../content/parts';
import { mobileRobot } from '../content/mobile-robots';
import { GRAVITY, isSlope, surfaceUnderRect } from './terrain';

type Position = [number, number, number];
type Of<T extends Mechanism['type']> = Extract<Mechanism, { type: T }>;
type Placed<T extends Mechanism['type']> = Entity & { readonly mechanism: Of<T> };

/**
 * The pieces of the production lines (lot USINE-1, docs/161, ADR 0233): what falls from the
 * sources, rides the conveyors, stops in the stations, takes its turn at the junctions, is stacked
 * by the arms and goes away with what carries it. The pieces are made once, when the level opens,
 * and go round for ever: one taken away waits in its source again. They are not objects of the
 * room: nothing of the document, the signals or the collisions of R-01 knows them, so that forty of
 * them cost a few box tests. A box never turns on a belt; two pieces never overlap, which is all it
 * takes for a queue to build up and clear by itself.
 */
export interface PartHost {
  /** Value reaching an input port, undefined when nothing is linked to it. */
  input(id: string, port: string): boolean | number | undefined;
  /** Speed of a belt (m/s, signed along its axis). */
  beltSpeed(id: string): number;
  position(entity: Entity): Readonly<Position>;
  /** Turn of an animated object about the vertical (radians, 0: as placed). */
  turn(id: string): number;
  /** Whether a box is clear of R-01. */
  clear(at: Position, size: Position): boolean;
  readonly player: Readonly<Position>;
}

/** What a piece does; the order is the one of the snapshot. */
export const PART_STATES = ['waiting', 'falling', 'belt', 'floor', 'station', 'arm', 'carried'] as const;
export type PartState = (typeof PART_STATES)[number];

export interface Part {
  /** The source it belongs to: its first shape and colour. */
  readonly source: number;
  readonly size: number;
  state: PartState;
  shape: PartShape;
  color: string;
  /** Its colour when it came into the machine that paints it. */
  base: string;
  /** What the machines left on it: one bit for each of `PART_MARKS`. */
  marks: number;
  /** Its centre; kept far under the level while it waits. */
  readonly at: Position;
  yaw: number;
  fall: number;
  /** Seconds in its state (on a belt: seconds stopped). */
  time: number;
  /** The station, the arm, or the carrier that has it (index), and its place on the carrier. */
  host: number;
  slot: number;
  /** The last station that worked on it, until it is out of it. */
  done: number;
  /** Squash of the last landing or press, 1 fading to 0 (drawing only, never saved). */
  squash: number;
  /** Stopped by the end of its belt or a solid, not by another piece. */
  ended: boolean;
  belt: number;
}

/** Longest a piece lies on the floor before it goes back to its source, and how far R-01 must be. */
const LOST_AFTER = 20;
const LOST_REACH = 1.5;
/** A piece rests on, or crosses to, what is this close to its underside (m). */
const LIP = 0.035;
/** Shares of the work between which a machine changes the colour, in so many steps. */
const TINT = [0.12, 0.88, 12] as const;
/** Share of the work from which what a machine leaves on the piece is seen. */
const MARKED = 0.6;
/** Time a machine that makes one piece of several takes to take one in (s). */
const TAKEN = 0.5;
/** Time an exit takes over each piece, and a source shows it let one go (s). */
const EXIT_EVERY = 0.14;
const PULSE = 0.07;
/** Below this speed (m/s) what an arm loads is taken as stopped in front of it. */
const DOCKED = 0.12;
/** Room a piece leaves before a pusher or a lift that is busy (m). */
const WAIT = 0.04;
const AWAY = -1000;

interface Belt { readonly entity: Placed<'conveyor'>; readonly axis: 0 | 2; readonly sloped: boolean; carries: number }
interface Source { readonly entity: Placed<'part-source'>; clock: number; pulse: number; drops: number }
interface Station { readonly entity: Placed<'part-station'>; part: number; clock: number; /** Pieces already in it, of those it makes one of. */ held: number }
interface Merge { readonly entity: Placed<'part-merge'>; pass: number; entered: boolean; last: number; readonly queue: number[]; inside: boolean }
interface Exit { readonly entity: Placed<'part-exit'>; clock: number }
interface Stock { readonly entity: Placed<'part-stock'>; readonly thickness: number }
/** An empty pallet, or the one under a load: a fixed number of them too. `used`: pieces were put on it. */
export interface Pallet { state: 'away' | 'stock' | 'arm' | 'carried'; host: number; slot: number; used: boolean; readonly stock: number; readonly at: Position; yaw: number }
const PALLET_STATES = ['away', 'stock', 'arm', 'carried'] as const;
/** What an arm is doing: a piece onto the load, a new pile off a vehicle, a pallet onto it, a full pallet from a vehicle to a truck. */
type Job = 'piece' | 'pile' | 'pallet' | 'load' | 'belt';
const JOBS = ['piece', 'pile', 'pallet', 'load', 'belt'] as const;
/** On a truck, the place of a piece is the place of its pallet times this, plus its own on the pallet. */
const PLACE = 1000;
/** Room between the pallets of a truck (m); how far a fork draws back before it goes up. */
const GAP = 0.06;
const DRAW = 0.95;
interface Carrier { readonly entity: Entity; readonly last: Position; speed: number; readonly at: Position; turn: number }
interface Arm {
  readonly entity: Placed<'part-arm'>;
  readonly onto: readonly number[];
  /** The belts it puts pieces on when no pallet waits for them; `slot` is then the one chosen. */
  readonly laid: readonly number[];
  /** The vehicles, or the places on the ground, the full pallets come from: an arm with forks, that loads a truck. */
  readonly bring: readonly number[];
  /** The vehicles that only bring it empty pallets. */
  readonly empties: readonly number[];
  /** The one of `bring` it takes a pallet from, and how high its load is over its forks. */
  source: number;
  low: number;
  readonly stock: number;
  job: Job;
  /** The pallets in its hand, bottom one first. */
  pallets: number[];
  part: number;
  clock: number;
  carrier: number;
  slot: number;
  readonly from: Position;
  readonly to: Position;
}
/** An arm as the view draws it: where its hand is (undefined: folded) and what share of its cycle is done. */
export interface ArmPose { readonly hand: Readonly<Position>; readonly share: number; readonly busy: boolean }

export interface PartFlowState {
  /** state, shape, colour, x, y, z, yaw, fall, time, host, slot, done. */
  parts: (string | number)[][];
  sources: number[];
  /** The piece in it, its clock, how many it holds. */
  stations: ([number, number] | [number, number, number])[];
  merges: [number, number, number][];
  arms: number[][];
  /** state, host, slot, used, x, y, z, yaw. */
  pallets: number[][];
  exits: number[];
}

const is = <T extends Mechanism['type']>(entity: Entity, type: T): entity is Placed<T> => entity.mechanism?.type === type;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const channel = (hex: string, at: number) => parseInt(hex.slice(at, at + 2), 16);
/** From one colour to another, as the documents write them. */
const blend = (from: string, to: string, t: number) => t <= 0 ? from : t >= 1 ? to : `#${[1, 3, 5].map(at => Math.round(lerp(channel(from, at), channel(to, at), t)).toString(16).padStart(2, '0')).join('')}`;
/** Whether a piece is of this shape, of about this colour and has this mark. */
const sorted = (part: Pick<Part, 'shape' | 'color' | 'marks'>, shape: PartShape | 'any' = 'any', color?: string, mark?: PartMark) => (shape === 'any' || part.shape === shape)
  && (!color || [1, 3, 5].every(at => Math.abs(channel(part.color, at) - channel(color, at)) <= SENSED_TINT))
  && (!mark || (part.marks & 1 << PART_MARKS.indexOf(mark)) !== 0);
/** Time a machine that only holds the pieces takes to open before one (s): held until then. */
const OPENS = 0.3;
const held = ({ seconds }: { readonly seconds: number }) => Math.max(seconds / 2, seconds - OPENS);
const smooth = (t: number) => { const c = Math.max(0, Math.min(1, t)); return c * c * (3 - 2 * c); };

/** A number drawn from the source and how many it dropped: the same game played again gives the same colours. */
const draw = (source: number, count: number) => {
  let value = Math.imul(source + 1, 0x9e3779b1) ^ Math.imul(count + 1, 0x85ebca6b);
  value = Math.imul(value ^ (value >>> 15), 0xc2b2ae35);
  return (value ^ (value >>> 13)) >>> 0;
};

export class PartFlow {
  readonly parts: Part[] = [];
  readonly pallets: Pallet[] = [];
  /** Size of one pallet of each pile. */
  readonly palletSizes: readonly Readonly<Position>[];
  private readonly stocks: Stock[];
  private readonly belts: Belt[];
  private readonly sources: Source[];
  private readonly stations: Station[];
  private readonly merges: Merge[];
  private readonly arms: Arm[];
  private readonly exits: Exit[];
  private readonly carriers: Carrier[] = [];
  /** Solids a piece may run into: near a belt, or able to move. */
  private readonly solids: Entity[];
  private readonly outputs = new Map<string, boolean>();
  /** Size of the largest pieces (m). */
  private readonly largest: number;
  private readonly probe: Position = [0, 0, 0];
  private readonly box: Position = [0, 0, 0];

  constructor(entities: readonly Entity[], private readonly host: PartHost) {
    this.belts = entities.filter(entity => is(entity, 'conveyor')).map(entity => ({ entity, axis: entity.mechanism.axis === 'x' ? 0 : 2, sloped: isSlope(entity), carries: 0 }));
    this.sources = entities.filter(entity => is(entity, 'part-source')).map((entity, index, all) => ({ entity, clock: entity.mechanism.every * (1 - index / all.length), pulse: 0, drops: 0 }));
    this.stations = entities.filter(entity => is(entity, 'part-station')).map(entity => ({ entity, part: -1, clock: 0, held: 0 }));
    this.merges = entities.filter(entity => is(entity, 'part-merge')).map(entity => ({ entity, pass: -1, entered: false, last: -1, queue: [], inside: false }));
    this.exits = entities.filter(entity => is(entity, 'part-exit')).map(entity => ({ entity, clock: 0 }));
    this.stocks = entities.filter(entity => is(entity, 'part-stock')).map(entity => ({ entity, thickness: entity.size[1] / entity.mechanism.count }));
    this.palletSizes = this.stocks.map(({ entity: { size }, thickness }) => [size[0], thickness, size[2]]);
    const byId = new Map(entities.map(entity => [entity.id, entity]));
    const carrier = (id: string) => {
      const known = this.carriers.findIndex(item => item.entity.id === id);
      if (known >= 0) return known;
      const entity = byId.get(id)!;
      return this.carriers.push({ entity, last: [...entity.position], speed: 0, at: [...entity.position], turn: 0 }) - 1;
    };
    this.arms = entities.filter(entity => is(entity, 'part-arm')).map(entity => ({
      entity, onto: entity.mechanism.onto.filter(id => byId.get(id)!.mechanism?.type !== 'conveyor').map(carrier), laid: entity.mechanism.onto.map(id => this.belts.findIndex(belt => belt.entity.id === id)).filter(belt => belt >= 0), bring: (entity.mechanism.from ?? []).map(carrier), empties: (entity.mechanism.empties ?? []).map(carrier), source: -1, low: 0, stock: this.stocks.findIndex(stock => stock.entity.id === entity.mechanism.stock), job: 'piece', pallets: [], part: -1, clock: 0, carrier: -1, slot: 0, from: [0, 0, 0], to: [0, 0, 0],
    }));
    this.stocks.forEach(({ entity: { mechanism: { count } } }, stock) => {
      // Those of the pile, those of a new one on its way, one under each load.
      for (let k = 0; k < count * 2 + 1 + this.carriers.length + this.arms.reduce((sum, arm) => sum + (arm.bring.length ? arm.entity.mechanism.columns * arm.entity.mechanism.rows : 0), 0); k++) {
        const pallet: Pallet = { state: k < count ? 'stock' : 'away', host: stock, slot: k < count ? k : 0, used: false, stock, at: [0, AWAY, 0], yaw: 0 };
        this.pallets.push(pallet);
        if (k < count) this.pile(pallet);
      }
    });
    const machines = new Set<Entity>([...this.belts, ...this.sources, ...this.stations, ...this.stocks, ...this.carriers].map(item => item.entity));
    this.largest = Math.max(0, ...this.sources.map(source => source.entity.mechanism.size));
    this.solids = entities.filter(entity => entity.solid && !machines.has(entity) && !entity.grippable && (entity.route !== undefined || entity.mechanism?.type === 'door' || entity.mechanism?.type === 'slider' || entity.mechanism?.type === 'elevator'
      || this.belts.some(({ entity: belt }) => ([0, 1, 2] as const).every(axis => Math.abs(entity.position[axis] - belt.position[axis]) < (entity.size[axis] + belt.size[axis]) / 2 + this.largest))));
    this.sources.forEach(({ entity: { mechanism } }, source) => {
      for (let k = 0; k < mechanism.count; k++) {
        this.parts.push({ source, size: mechanism.size, state: 'waiting', shape: mechanism.shape, color: mechanism.colors[0]!, base: mechanism.colors[0]!, marks: 0, at: [0, AWAY, 0], yaw: 0, fall: 0, time: 0, host: -1, slot: 0, done: -1, squash: 0, ended: false, belt: -1 });
      }
    });
  }

  /** Outputs of the machines that changed at this tick, for the signals. */
  private readonly changed: (readonly [string, boolean])[] = [];
  private put(id: string, value: boolean) {
    if ((this.outputs.get(id) ?? false) === value) return;
    this.outputs.set(id, value);
    this.changed.push([id, value]);
  }

  private runs(id: string) {
    return this.host.input(id, 'in') !== false;
  }

  /** Whether a piece is on this belt (its output). */
  onBelt(id: string) {
    return (this.belts.find(belt => belt.entity.id === id)?.carries ?? 0) > 0;
  }

  private stocked(stock: number) {
    return this.pallets.reduce((sum, pallet) => sum + (pallet.stock === stock && pallet.state === 'stock' ? 1 : 0), 0);
  }

  /** The pallets on a carrier, bottom one first. */
  private palletsOn(carrier: number) {
    return this.pallets.filter(pallet => pallet.state === 'carried' && pallet.host === carrier).sort((a, b) => a.slot - b.slot);
  }

  /** Puts a pallet at its place in its pile, or on its carrier. */
  private pile(pallet: Pallet) {
    const stock = this.stocks[pallet.stock]!;
    const carrier = pallet.state === 'carried' ? this.carriers[pallet.host]! : undefined;
    if (carrier) {
      // On a truck, the full ones each have their place and the empty ones make one pile in the middle.
      const truck = this.truck(pallet.host);
      this.spot(carrier, truck && pallet.used ? truck : undefined, pallet.slot, pallet.at);
      pallet.at[1] += ((truck && pallet.used ? 0 : pallet.slot) + 0.5) * stock.thickness;
    } else {
      const [x, y, z] = stock.entity.position;
      pallet.at[0] = x;
      pallet.at[1] = y - stock.entity.size[1] / 2 + (pallet.slot + 0.5) * stock.thickness;
      pallet.at[2] = z;
    }
    pallet.yaw = carrier ? carrier.turn : (stock.entity.yaw ?? 0) * Math.PI / 2;
  }

  /** The arm that loads this carrier with whole pallets, when it is a truck. */
  private truck(carrier: number) {
    return this.arms.find(arm => arm.bring.length > 0 && arm.onto.includes(carrier));
  }

  /** The middle of the deck of a carrier, or of place `slot` on a truck, at the height of the deck. */
  private spot(carrier: Carrier, truck: Arm | undefined, slot: number, out: Position): Position {
    const { entity: { size }, at } = carrier;
    const deck = mobileRobot(carrier.entity)?.deck;
    // `size` is the box as placed: a quarter turn swaps its sides.
    let x = 0, z = deck ? -deck.back * size[(carrier.entity.yaw ?? 0) % 2 ? 0 : 2] : 0;
    if (truck) {
      const { columns, rows } = truck.entity.mechanism;
      const pallet = this.palletSizes[truck.stock] ?? size;
      x += (slot % columns - (columns - 1) / 2) * (pallet[0] + GAP);
      z += (Math.floor(slot / columns) - (rows - 1) / 2) * (pallet[2] + GAP);
    }
    const facing = carrier.turn + (carrier.entity.yaw ?? 0) * Math.PI / 2;
    const c = Math.cos(facing), s = Math.sin(facing);
    out[0] = at[0] + x * c + z * s;
    out[1] = at[1] + size[1] * (deck ? deck.height - 0.5 : 0.5);
    out[2] = at[2] - x * s + z * c;
    return out;
  }

  /** Whether this object carries all its arm may put on it, and the arm is done with it. */
  full(id: string) {
    const index = this.carriers.findIndex(item => item.entity.id === id);
    const arm = this.arms.find(item => item.onto.includes(index));
    if (!arm || (arm.clock > 0 && arm.carrier === index)) return false;
    const { columns, rows, layers } = arm.entity.mechanism;
    return arm.bring.length ? this.palletsOn(index).filter(pallet => pallet.used).length >= columns * rows
      : this.parts.filter(part => part.state === 'carried' && part.host === index).length >= columns * rows * layers;
  }

  /** Whether this object carries pieces of an arm (empty pallets do not count). */
  loaded(id: string) {
    const index = this.carriers.findIndex(item => item.entity.id === id);
    return index >= 0 && this.parts.some(part => part.state === 'carried' && part.host === index);
  }

  /** Whether this object is one that an arm loads (such vehicles queue behind each other). */
  carries(id: string) {
    return this.carriers.some(item => item.entity.id === id);
  }

  /** Whether a piece of this shape, colour and mark is in a zone (one of its boxes), even in part: what a sensor sees. */
  inside(zone: Pick<Entity, 'position' | 'size' | 'colliders'>, shape: PartShape | 'any', color?: string, mark?: PartMark) {
    const boxes = entityBoxes(zone);
    return this.parts.some(part => part.state !== 'waiting' && sorted(part, shape, color, mark) && boxes.some(({ position, size }) =>
      ([0, 1, 2] as const).every(axis => Math.abs(part.at[axis] - position[axis]) < (part.size + size[axis]) / 2 - 0.001)));
  }

  /** Share of the next piece a source has made: 1 while it waits for the place under it. */
  making(id: string) {
    const source = this.sources.find(item => item.entity.id === id);
    return source && source.clock / source.entity.mechanism.every;
  }

  /** Share of the work of a station done, or undefined while it has nothing. */
  working(id: string): { share: number; part: Part } | undefined {
    const station = this.stations.find(item => item.entity.id === id);
    if (station?.entity.mechanism.passage === 'wrap') {
      const carrier = station.clock > 0 ? this.parked(station.entity) : -1;
      const part = carrier < 0 ? undefined : this.parts.find(item => item.state === 'carried' && item.host === carrier);
      return part && { share: station.clock / station.entity.mechanism.seconds, part };
    }
    if (station?.entity.mechanism.passage === 'through') {
      // The piece furthest in, of all those that cross it.
      const inside = this.parts.filter(part => this.crosses(station.entity, part)).map(part => ({ share: this.crossed(station.entity, part), part }));
      return inside.sort((a, b) => b.share - a.share)[0];
    }
    return station && station.part >= 0 ? { share: this.gathering(station) ? 0 : Math.min(1, station.clock / station.entity.mechanism.seconds), part: this.parts[station.part]! } : undefined;
  }

  /** Pieces a machine holds towards the one it makes. */
  held(id: string) { return this.stations.find(item => item.entity.id === id)?.held ?? 0; }

  private gathering({ entity, held }: Station) { return held < gathers(entity.mechanism) - 1; }

  /** Whether a machine lets go the piece in it: what bars its way is up, until the piece is out. */
  letting(id: string) {
    const index = this.stations.findIndex(item => item.entity.id === id);
    const station = this.stations[index];
    if (!station) return false;
    const { entity, part, clock } = station;
    if (part >= 0) return clock > held(entity.mechanism);
    return this.parts.some(item => item.done === index && item.state === 'belt' && this.over(entity, item));
  }

  /**
   * Whether the machine a stopper serves (lot USINE-3) calls a piece: it runs, it is empty, and the
   * last one sent, `sent`, is in it or past it.
   */
  private calls(from: Station, to: number) {
    const { entity, part } = this.stations[to]!;
    if (part >= 0 || !this.runs(entity.id)) return false;
    if (entity.mechanism.passage === 'through' && this.parts.some(item => this.crosses(entity, item))) return false;
    const sent = this.parts[from.held - 1];
    if (!sent) return true;
    const ahead = ([0, 2] as const).reduce<number>((sum, axis) => sum + (entity.position[axis] - sent.at[axis]) * (entity.position[axis] - from.entity.position[axis]), 0);
    if (sent.done !== to && (sent.state === 'belt' || sent.state === 'falling' || sent.state === 'station') && (ahead > 0 || this.over(entity, sent))) return false;
    from.held = 0;
    return true;
  }

  /** How many of the pieces of a source wait in it. */
  waiting(id: string) {
    const source = this.sources.findIndex(item => item.entity.id === id);
    return this.parts.reduce((sum, part) => sum + (part.source === source && part.state === 'waiting' ? 1 : 0), 0);
  }

  armPose(id: string): ArmPose | undefined {
    const arm = this.arms.find(item => item.entity.id === id);
    if (!arm) return undefined;
    const share = arm.part >= 0 || arm.clock > 0 ? Math.min(1, arm.clock / arm.entity.mechanism.seconds) : 0;
    const hand = this.hand(arm, share, [0, 0, 0]);
    // Forks go under what they carry.
    if (arm.clock > 0) hand[1] -= arm.low;
    return { hand, share, busy: arm.clock > 0 };
  }

  /** Where the hand of an arm is at `share` of its cycle: over the piece, down, over the pile, down, back. */
  private hand(arm: Arm, share: number, out: Position): Position {
    const { entity, from, to } = arm;
    const home: Position = [entity.position[0], entity.position[1] + entity.size[1] * 0.35, entity.position[2]];
    const forks = arm.bring.length > 0;
    // Over the pallets already there.
    const top = Math.max(from[1], to[1]) + (forks ? 0.85 : 0.3);
    if (arm.clock <= 0) { from.forEach((_, axis) => { out[axis] = home[axis]!; }); return out; }
    const { reach, take, over, drop } = ARM_STEPS;
    const mix = (a: Readonly<Position>, b: Readonly<Position>, t: number, height?: number) => {
      const s = smooth(t);
      out[0] = lerp(a[0], b[0], s);
      out[2] = lerp(a[2], b[2], s);
      out[1] = height === undefined ? lerp(a[1], b[1], s) : lerp(a[1], b[1], s) + height * Math.sin(Math.PI * Math.min(1, t));
    };
    /** In front of a pallet, before the forks go in or once they are out. */
    const before = (place: Readonly<Position>): Position => {
      const dx = place[0] - home[0], dz = place[2] - home[2];
      const away = Math.hypot(dx, dz) || 1;
      const kept = Math.max(0.3, 1 - DRAW / away);
      return [home[0] + dx * kept, place[1], home[2] + dz * kept];
    };
    if (forks && share < reach) mix(home, before(from), share / reach);
    else if (forks && share < take) mix(before(from), from, (share - reach) / (take - reach));
    else if (forks && share >= drop) {
      const t = (share - drop) / (1 - drop);
      if (t < 0.5) mix(to, before(to), t * 2);
      else mix(before(to), home, t * 2 - 1);
    } else if (share < reach) mix(home, [from[0], top, from[2]], share / reach);
    else if (share < take) mix([from[0], top, from[2]], from, (share - reach) / (take - reach));
    else if (share < over) {
      // Up, across and over the pile.
      const t = (share - take) / (over - take);
      out[0] = lerp(from[0], to[0], smooth((t - 0.15) / 0.75));
      out[2] = lerp(from[2], to[2], smooth((t - 0.15) / 0.75));
      out[1] = lerp(from[1], top, smooth(t / 0.3));
      // Round its own foot rather than through it.
      const dx = out[0] - home[0], dz = out[2] - home[2];
      const away = Math.hypot(dx, dz);
      const least = Math.min(forks ? 1.1 : 0.5, Math.hypot(from[0] - home[0], from[2] - home[2]), Math.hypot(to[0] - home[0], to[2] - home[2]));
      if (away < least) {
        const nx = away > 1e-6 ? dx / away : 1, nz = away > 1e-6 ? dz / away : 0;
        out[0] = home[0] + nx * least;
        out[2] = home[2] + nz * least;
      }
    } else if (share < drop) mix([to[0], top, to[2]], to, (share - over) / (drop - over));
    else mix([to[0], lerp(to[1], top, 0), to[2]], home, (share - drop) / (1 - drop), 0.18);
    return out;
  }

  /** One tick. Returns the outputs that changed and whether a piece or a machine moved. */
  step(seconds: number): { outputs: readonly (readonly [string, boolean])[]; moved: boolean } {
    this.changed.length = 0;
    let moved = false;
    for (const part of this.parts) if (part.squash > 0) { part.squash = Math.max(0, part.squash - seconds * 3); moved = true; }
    this.follow(seconds);
    for (const source of this.sources) moved = this.feed(source, seconds) || moved;
    moved = this.admit(seconds) || moved;
    for (const belt of this.belts) belt.carries = 0;
    for (let index = 0; index < this.parts.length; index++) {
      const part = this.parts[index]!;
      if (part.state === 'falling') moved = this.drop(part, index, seconds) || moved;
      else if (part.state === 'belt') moved = this.ride(part, index, seconds) || moved;
      else if (part.state === 'floor') moved = this.lie(part, seconds) || moved;
      if (part.state === 'belt' || part.state === 'station') { const belt = this.belts[part.belt]; if (belt) belt.carries++; }
    }
    for (let index = 0; index < this.stations.length; index++) moved = this.work(this.stations[index]!, index, seconds) || moved;
    for (let index = 0; index < this.arms.length; index++) moved = this.stack(this.arms[index]!, index, seconds) || moved;
    for (const exit of this.exits) moved = this.takeAway(exit, seconds) || moved;
    this.stocks.forEach(({ entity }, index) => this.put(entity.id, this.stocked(index) <= entity.mechanism.low));
    return { outputs: this.changed, moved };
  }

  /** The pieces on a carrier follow it: its place and its heading. */
  private follow(seconds: number) {
    for (let index = 0; index < this.carriers.length; index++) {
      const carrier = this.carriers[index]!;
      const at = this.host.position(carrier.entity);
      const turn = this.host.turn(carrier.entity.id);
      carrier.speed = Math.hypot(at[0] - carrier.last[0], at[2] - carrier.last[2]) / seconds;
      const still = carrier.speed === 0 && turn === carrier.turn && at[1] === carrier.last[1];
      for (const axis of [0, 1, 2] as const) carrier.last[axis] = carrier.at[axis] = at[axis];
      carrier.turn = turn;
      if (still) continue;
      for (const part of this.parts) if (part.state === 'carried' && part.host === index) this.seat(part);
      for (const pallet of this.pallets) if (pallet.state === 'carried' && pallet.host === index) this.pile(pallet);
    }
  }

  /** Puts a carried piece at its place on its carrier. */
  private seat(part: Part) {
    const carrier = this.carriers[part.host]!;
    const truck = this.truck(part.host);
    if (truck) {
      this.spot(carrier, truck, Math.floor(part.slot / PLACE), part.at);
      part.at[1] += this.stocks[truck.stock]?.thickness ?? 0;
      this.onPallet(this.packer(truck.bring), part.slot % PLACE, part.size, carrier.turn, part.at);
    } else this.place(this.packer([part.host]), carrier, part.slot, part.size, part.at);
    part.yaw = carrier.turn;
  }

  /** The arm that puts the pieces, one by one, on one of these carriers. */
  private packer(carriers: readonly number[]) {
    return this.arms.find(arm => !arm.bring.length && arm.onto.some(index => carriers.includes(index)))!;
  }

  /** The centre of place `slot` on a carrier, bottom layer first. */
  private place(arm: Arm, carrier: Carrier, slot: number, size: number, out: Position): Position {
    this.spot(carrier, undefined, 0, out);
    for (const pallet of this.palletsOn(this.carriers.indexOf(carrier))) out[1] += this.stocks[pallet.stock]!.thickness;
    return this.onPallet(arm, slot, size, carrier.turn, out);
  }

  /** From the middle of the top of a pallet to the centre of place `slot` over it. */
  private onPallet(arm: Arm, slot: number, size: number, turn: number, out: Position): Position {
    const { columns, rows } = arm.entity.mechanism;
    const layer = Math.floor(slot / (columns * rows));
    const rest = slot % (columns * rows);
    const pitch = size + 0.012;
    const x = (rest % columns - (columns - 1) / 2) * pitch;
    const z = (Math.floor(rest / columns) - (rows - 1) / 2) * pitch;
    const c = Math.cos(turn), s = Math.sin(turn);
    out[0] += x * c + z * s;
    out[1] += size / 2 + layer * size;
    out[2] += z * c - x * s;
    return out;
  }

  /** A source lets a piece go when its time has come and nothing is under it. */
  private feed(source: Source, seconds: number) {
    const { entity } = source;
    if (source.pulse > 0) source.pulse = Math.max(0, source.pulse - seconds);
    if (this.runs(entity.id)) source.clock = Math.min(entity.mechanism.every, source.clock + seconds);
    let left = false;
    if (source.clock >= entity.mechanism.every - 1e-9 && this.runs(entity.id)) {
      const index = this.sources.indexOf(source);
      const part = this.parts.find(item => item.source === index && item.state === 'waiting');
      const [x, y, z] = this.host.position(entity);
      const size = entity.mechanism.size;
      const mouth = y + mouthOf(entity) - size / 2 - 0.01;
      const under = this.under(x, z, mouth, size);
      const from: Position = [x, (mouth + under.top) / 2, z];
      const column: Position = [size * 1.15, mouth - under.top + size, size * 1.15];
      const busy = this.parts.some(item => item.state !== 'waiting' && item.state !== 'arm' && this.meets(item, from, column));
      if (part && !busy && this.host.clear(from, column)) {
        part.state = 'falling';
        part.at[0] = x; part.at[1] = mouth; part.at[2] = z;
        part.fall = part.time = part.yaw = 0;
        part.done = part.host = part.belt = -1;
        part.color = entity.mechanism.colors[draw(index, source.drops++) % entity.mechanism.colors.length]!;
        source.clock = 0;
        source.pulse = 0.4;
        left = true;
      }
    }
    this.put(entity.id, source.pulse > 0);
    return left;
  }

  private meets(part: Part, at: Readonly<Position>, size: Readonly<Position>) {
    return Math.abs(part.at[0] - at[0]) < (part.size + size[0]) / 2 && Math.abs(part.at[2] - at[2]) < (part.size + size[2]) / 2 && Math.abs(part.at[1] - at[1]) < (part.size + size[1]) / 2 - 1e-6;
  }

  /** The highest thing under a point, from `from` down: a belt, a solid, the floor. */
  private under(x: number, z: number, from: number, size: number): { top: number; belt: number } {
    let top = 0;
    let belt = -1;
    this.belts.forEach((item, index) => {
      const at = this.host.position(item.entity) as Position;
      const surface = surfaceUnderRect(item.entity, at, x, z, 0, 0);
      if (surface !== undefined && surface <= from - size / 2 + LIP && surface > top) { top = surface; belt = index; }
    });
    for (const solid of [...this.solids, ...this.carriers.map(item => item.entity)]) {
      const at = this.host.position(solid);
      if (Math.abs(x - at[0]) >= solid.size[0] / 2 || Math.abs(z - at[2]) >= solid.size[2] / 2) continue;
      const surface = at[1] + solid.size[1] / 2;
      if (surface <= from - size / 2 + LIP && surface > top) { top = surface; belt = -1; }
    }
    return { top, belt };
  }

  private drop(part: Part, index: number, seconds: number) {
    const { top, belt } = this.under(part.at[0], part.at[2], part.at[1], part.size);
    part.fall += GRAVITY * seconds;
    const rest = top + part.size / 2;
    // Into a machine open on top: it keeps the way it had, to the middle, and is taken at the mouth.
    const into = this.stations.findIndex(({ entity }) => this.openAbove(entity, part.at));
    if (into >= 0) {
      const station = this.stations[into]!;
      const [x, y, z] = station.entity.position;
      for (const [axis, to] of [[0, x], [2, z]] as const) part.at[axis] += Math.sign(to - part.at[axis]) * Math.min(Math.abs(to - part.at[axis]), seconds);
      const mouth = y + station.entity.size[1] / 2 - part.size / 2;
      if (station.part < 0 && part.at[1] - part.fall * seconds <= mouth) {
        part.at[1] = Math.min(part.at[1], mouth);
        station.part = index;
        station.clock = 0;
        Object.assign(part, { state: 'station', host: into, done: into, base: part.color, fall: 0, time: 0 });
        return true;
      }
    }
    this.probe[0] = part.at[0]; this.probe[1] = Math.max(rest, part.at[1] - part.fall * seconds); this.probe[2] = part.at[2];
    this.box.fill(part.size);
    // R-01 passes under it, or another piece rolled there: it waits in the air for them.
    if (!this.host.clear(this.probe, this.box) || this.parts.some((other, k) => k !== index && other.state !== 'waiting' && other.state !== 'arm' && this.meets(other, this.probe, this.box))) {
      part.fall = 0;
      // Nothing is stuck in the air for ever.
      part.time += seconds;
      if (part.time > LOST_AFTER) this.recycle(part);
      return false;
    }
    part.at[1] = this.probe[1];
    if (part.at[1] <= rest + 1e-9) {
      part.squash = Math.min(1, part.fall / 5);
      part.fall = part.time = 0;
      part.state = belt >= 0 ? 'belt' : 'floor';
      part.belt = belt;
    }
    return true;
  }

  /** On the floor, out of the line: R-01 pushes it aside, and in the end it goes back to its source. */
  private lie(part: Part, seconds: number) {
    this.box.fill(part.size);
    const { player } = this.host;
    if (!this.host.clear(part.at, this.box)) {
      const dx = part.at[0] - player[0], dz = part.at[2] - player[2];
      const away = Math.hypot(dx, dz) || 1;
      part.at[0] += (dx || 1) / away * seconds;
      part.at[2] += dz / away * seconds;
      return true;
    }
    part.time += seconds;
    if (part.time < LOST_AFTER || Math.hypot(part.at[0] - player[0], part.at[2] - player[2]) < LOST_REACH) return false;
    this.recycle(part);
    return true;
  }

  /** Whether a machine leaves something to be seen on the pieces. */
  get marking() { return this.stations.some(({ entity }) => entity.mechanism.mark !== undefined || entity.mechanism.passage === 'wrap' || rejects(entity.mechanism) > 0); }

  private recycle(part: Part) {
    const { shape } = this.sources[part.source]!.entity.mechanism;
    Object.assign(part, { state: 'waiting', shape, marks: 0, yaw: 0, fall: 0, time: 0, host: -1, slot: 0, done: -1, squash: 0, ended: false, belt: -1 });
    part.at[0] = part.at[2] = 0;
    part.at[1] = AWAY;
  }

  /** Whether a piece fits at `probe`; the reason when it does not. */
  private stopper(part: Part, index: number): 'piece' | 'solid' | 'turn' | undefined {
    this.box.fill(part.size);
    const { probe, box } = this;
    for (let k = 0; k < this.parts.length; k++) {
      const other = this.parts[k]!;
      if (k === index || other.state === 'waiting' || other.state === 'arm' || !this.meets(other, probe, box)) continue;
      // Already into each other (a landing, a restored game): the way that parts them stays open.
      if (this.meets(other, part.at, box) && Math.hypot(other.at[0] - probe[0], other.at[2] - probe[2]) > Math.hypot(other.at[0] - part.at[0], other.at[2] - part.at[2])) continue;
      return 'piece';
    }
    for (const solid of this.solids) {
      const at = this.host.position(solid);
      if (Math.abs(at[1] - probe[1]) >= (solid.size[1] + part.size) / 2 - LIP) continue;
      if (Math.abs(at[0] - probe[0]) < (solid.size[0] + part.size) / 2 && Math.abs(at[2] - probe[2]) < (solid.size[2] + part.size) / 2) return 'solid';
    }
    if (!this.host.clear(probe, box)) return 'piece';
    // The end of a belt over a machine open on top: one piece at a time in it.
    for (const { entity, part: busy } of this.stations) if (this.openAbove(entity, probe) && !this.openAbove(entity, part.at)
      && (busy >= 0 || this.parts.some((other, k) => k !== index && (other.state === 'falling' || other.state === 'belt') && this.openAbove(entity, other.at)))) return 'turn';
    for (const merge of this.merges) {
      if (merge.pass === index || !this.meets2(merge.entity, probe, part.size) || this.meets2(merge.entity, part.at, part.size)) continue;
      if (!merge.queue.includes(index)) merge.queue.push(index);
      return 'turn';
    }
    return undefined;
  }

  /** Before a pusher, a lift or a machine that gathers, that is still at another piece, back at its place or not: the next one waits a little ahead. */
  private busyAhead(part: Part, axis: 0 | 2, stride: number) {
    return this.stations.some(({ entity, part: busy }) => {
      if (busy < 0 || (entity.mechanism.passage !== 'push' && entity.mechanism.passage !== 'lift' && gathers(entity.mechanism) < 2) || !this.over(entity, part) || Math.abs(part.at[1] - entity.position[1]) > entity.size[1] / 2) return false;
      const left = (entity.position[axis] - part.at[axis]) * Math.sign(stride) - part.size - WAIT;
      return left < Math.abs(stride) && left > -part.size - WAIT;
    });
  }

  /** At the end of its belt, with nothing after it, where an arm takes the pieces: it stops there, as against a stop. */
  private awaited(part: Part, belt: Belt, axis: 0 | 2, stride: number) {
    if (!this.arms.some(({ entity: { position, mechanism }, bring, laid }) => !bring.length && !laid.includes(part.belt) && Math.hypot(part.at[0] - position[0], part.at[2] - position[2]) <= mechanism.reach)) return false;
    const way = Math.sign(stride);
    const end = this.host.position(belt.entity)[axis]! + way * belt.entity.size[axis] / 2;
    if ((end - part.at[axis] - stride) * way >= part.size / 2) return false;
    const past: Position = [...part.at];
    past[axis] = end + way * 0.05;
    const { top, belt: next } = this.under(past[0], past[2], past[1], part.size);
    return next < 0 || past[1] - part.size / 2 - top > LIP * 2;
  }

  /** Past the end of its belt, over a lower one: only once its place there is free, so that no piece hangs in the air. */
  private lands(part: Part, index: number, belt: Belt, axis: 0 | 2) {
    const { probe } = this;
    if (Math.abs(probe[axis] - this.host.position(belt.entity)[axis]!) <= belt.entity.size[axis] / 2 || this.stations.some(({ entity }) => this.openAbove(entity, probe))) return true;
    const { top, belt: next } = this.under(probe[0], probe[2], probe[1], part.size);
    const falls = probe[1] - part.size / 2 - top;
    if (next < 0 || falls <= LIP * 2) return true;
    const way: Position = [part.size, falls + part.size, part.size], middle: Position = [probe[0], probe[1] - falls / 2, probe[2]];
    return !this.parts.some((other, k) => k !== index && other.state !== 'waiting' && other.state !== 'arm' && this.meets(other, middle, way));
  }

  private meets2(volume: Entity, at: Readonly<Position>, size: number) {
    const place = volume.position;
    return ([0, 1, 2] as const).every(axis => Math.abs(place[axis] - at[axis]) < (volume.size[axis] + size) / 2 - 1e-6);
  }

  /** Carried by the belt under its centre, and drawn to the middle of it. */
  private ride(part: Part, index: number, seconds: number) {
    const belt = this.belts[part.belt];
    if (!belt) { part.state = 'falling'; return false; }
    const speed = this.host.beltSpeed(belt.entity.id);
    const centre = this.host.position(belt.entity);
    const { axis } = belt;
    const across = axis === 0 ? 2 : 0;
    const slow = this.slowest(part);
    const stride = Math.sign(speed) * Math.min(Math.abs(speed), slow) * seconds;
    part.ended = false;
    if (belt.entity.mechanism.curve) return this.turn(part, index, belt, stride, seconds);
    if (Math.abs(stride) < 1e-7) { part.time += seconds; return false; }
    const { probe } = this;
    let moved = false;
    const go = () => {
      const why = this.stopper(part, index);
      if (why) return why;
      part.at[0] = probe[0]; part.at[2] = probe[2];
      moved = true;
      return undefined;
    };
    const drift = centre[across]! - part.at[across]!;
    if (Math.abs(drift) > 1e-4) {
      probe[0] = part.at[0]; probe[1] = part.at[1]; probe[2] = part.at[2];
      probe[across] += Math.sign(drift) * Math.min(Math.abs(drift), Math.abs(stride));
      go();
    }
    probe[0] = part.at[0]; probe[1] = part.at[1]; probe[2] = part.at[2];
    probe[axis] += stride;
    const why = this.busyAhead(part, axis, stride) ? 'turn' : this.awaited(part, belt, axis, stride) ? 'solid' : this.lands(part, index, belt, axis) ? go() : 'turn';
    part.ended = why === 'solid';
    part.time = why ? part.time + seconds : 0;
    if (!moved) return false;
    return this.rest(part, index, belt, stride);
  }

  /** Round a curved belt (docs/223), drawn to its middle line; it keeps its place while another piece is ahead. */
  private turn(part: Part, index: number, belt: Belt, stride: number, seconds: number) {
    if (Math.abs(stride) < 1e-7) { part.time += seconds; return false; }
    const at = this.host.position(belt.entity) as Position;
    const { middle } = curveRadii(belt.entity.size, belt.entity.mechanism.curve!);
    const [, radius] = curvePlace(belt.entity, at, part.at[0], part.at[2]);
    const off = middle - radius;
    const [dx, dz] = curveStep(belt.entity, at, part.at[0], part.at[2], stride, Math.sign(off) * Math.min(Math.abs(off), Math.abs(stride)));
    const { probe } = this;
    probe[0] = part.at[0] + dx; probe[1] = part.at[1]; probe[2] = part.at[2] + dz;
    // Out of it onto a lower belt: only once its place there is free.
    const why = curveHeight(belt.entity, at, probe[0], probe[2], 0, 0) !== undefined || this.lands(part, index, belt, 0) ? this.stopper(part, index) : 'turn';
    part.ended = why === 'solid';
    part.time = why ? part.time + seconds : 0;
    if (why) return false;
    part.at[0] = probe[0]; part.at[2] = probe[2];
    // A cube turns with the belt; square again as it leaves it.
    if (part.shape === 'cube') {
      const share = curvePlace(belt.entity, at, part.at[0], part.at[2])[0];
      const [cx, cz] = belt.entity.mechanism.curve!.centre;
      part.yaw = -cx * cz * share * Math.PI / 2;
    }
    const moved = this.rest(part, index, belt, stride);
    if (!this.belts[part.belt]?.entity.mechanism.curve) part.yaw = 0;
    return moved;
  }

  /** Where it is after its step: still over its belt, on the next one, or past its end. */
  private rest(part: Part, index: number, belt: Belt, stride: number) {
    const at = this.host.position(belt.entity) as Position;
    let top = surfaceUnderRect(belt.entity, at, part.at[0], part.at[2], 0, 0);
    if (top === undefined) {
      const next = this.under(part.at[0], part.at[2], part.at[1], part.size);
      if (next.belt < 0 || part.at[1] - part.size / 2 - next.top > LIP * 2) {
        part.state = 'falling';
        part.time = part.fall = 0;
        part.belt = -1;
        return true;
      }
      part.belt = next.belt;
      belt = this.belts[next.belt]!;
      top = next.top;
    }
    if (belt.sloped || Math.abs(part.at[1] - part.size / 2 - top) > 1e-6) part.at[1] = top + part.size / 2;
    if (part.done >= 0 && !this.over(this.stations[part.done]!.entity, part)) part.done = -1;
    this.enter(part, index, belt, stride);
    return true;
  }

  private over(volume: Entity, part: Part) {
    return Math.abs(part.at[0] - volume.position[0]) < volume.size[0] / 2 && Math.abs(part.at[2] - volume.position[2]) < volume.size[2] / 2;
  }

  /** Over the mouth of a machine that is fed from above. */
  private openAbove({ mechanism, position, size }: Station['entity'], at: Readonly<Position>) {
    return mechanism.passage === 'top' && at[1] > position[1] && Math.abs(at[0] - position[0]) < size[0] / 2 && Math.abs(at[2] - position[2]) < size[2] / 2;
  }

  /** A piece on a belt inside a machine it goes through without a stop. */
  private crosses(entity: Station['entity'], part: Part) {
    return part.state === 'belt' && this.over(entity, part) && Math.abs(part.at[1] - entity.position[1]) <= entity.size[1] / 2;
  }

  /** How far through such a machine it is, along its belt. */
  private crossed(entity: Station['entity'], part: Part) {
    const belt = this.belts[part.belt];
    const axis = belt?.axis ?? 0;
    const share = Math.max(0, Math.min(1, (part.at[axis] - entity.position[axis]) / entity.size[axis] + 0.5));
    return belt && this.host.beltSpeed(belt.entity.id) < 0 ? 1 - share : share;
  }

  /** The most a machine lets a piece that crosses it go at (m/s): stopped, it holds those inside it. */
  private slowest(part: Part) {
    let slowest = Infinity;
    for (const { entity } of this.stations) if (entity.mechanism.passage === 'through' && this.crosses(entity, part)) slowest = !this.runs(entity.id) ? 0 : Math.min(slowest, entity.size[this.belts[part.belt]!.axis] / entity.mechanism.seconds);
    return slowest;
  }

  /** What a machine makes of a piece, `before` then `now` its share of the work. */
  private change(part: Part, { shape, color, mark }: Station['entity']['mechanism'], before: number, now: number) {
    if (shape && now >= 0.5 && before < 0.5) {
      // Made again, packed in a carton too: nothing of what was on it is left.
      part.marks = 0;
      if (shape !== part.shape) { part.shape = shape; part.squash = 0.4; part.yaw = 0; }
    }
    if (mark && now >= MARKED) part.marks |= 1 << PART_MARKS.indexOf(mark);
    if (!color) return;
    const [from, to, steps] = TINT;
    part.color = blend(part.base, color, Math.floor(Math.max(0, Math.min(1, (now - from) / (to - from))) * steps) / steps);
  }

  /** A free station takes the piece that comes to its middle. */
  private enter(part: Part, index: number, belt: Belt, stride: number) {
    for (let k = 0; k < this.stations.length; k++) {
      const station = this.stations[k]!;
      const { entity } = station;
      const { passage = 'stop', part: shape, partColor, partMark } = entity.mechanism;
      if (passage === 'top' || passage === 'through' || passage === 'wrap' || station.part >= 0 || part.done === k || !this.over(entity, part)) continue;
      if (Math.abs(part.at[1] - entity.position[1]) > entity.size[1] / 2) continue;
      // A pusher that is off, or not asked for this one, lets it by.
      if (passage === 'push' && (!this.runs(entity.id) || !sorted(part, shape, partColor, partMark))) continue;
      const past = (part.at[belt.axis] - entity.position[belt.axis]) * Math.sign(stride);
      if (past < 0 || past > Math.abs(stride) + 0.05) continue;
      station.part = index;
      station.clock = 0;
      part.state = 'station';
      part.host = part.done = k;
      part.base = part.color;
      return;
    }
  }

  /** The vehicle stopped in the middle of a machine that wraps loads. */
  private parked({ position, size }: Entity) {
    return this.carriers.findIndex(({ at, speed }) => speed < 0.001 && Math.abs(at[0] - position[0]) < size[0] / 4 && Math.abs(at[2] - position[2]) < size[2] / 4);
  }

  /** Works on all that the vehicle stopped in it carries; its output says that nothing is left to do there. */
  private wrap(station: Station, seconds: number) {
    const { entity } = station;
    const mark = 1 << PART_MARKS.indexOf(entity.mechanism.mark ?? 'film');
    const carrier = this.parked(entity);
    const load = carrier < 0 ? [] : this.parts.filter(part => part.state === 'carried' && part.host === carrier);
    // Under way, what it has marked already is not done yet.
    const busy = load.length > 0 && (station.clock > 0 || load.some(part => !(part.marks & mark)));
    this.put(entity.id, carrier >= 0 && !busy);
    if (!busy) { station.clock = 0; return false; }
    if (!this.runs(entity.id)) return false;
    station.clock += seconds;
    if (station.clock >= entity.mechanism.seconds * MARKED) for (const part of load) part.marks |= mark;
    if (station.clock >= entity.mechanism.seconds) station.clock = 0;
    return true;
  }

  private work(station: Station, index: number, seconds: number) {
    const { entity } = station;
    const { mechanism } = entity;
    if (mechanism.passage === 'through') return this.cross(station, index);
    if (mechanism.passage === 'wrap') return this.wrap(station, seconds);
    const served = mechanism.feeds === undefined ? -1 : this.stations.findIndex(item => item.entity.id === mechanism.feeds);
    const called = served < 0 || this.calls(station, served);
    const part = this.parts[station.part];
    if (!part || part.state !== 'station' || part.host !== index) { station.part = -1; this.put(entity.id, false); return false; }
    const runs = this.runs(entity.id);
    if (this.gathering(station)) {
      // Up into the machine, out of sight: it goes back to its source. The last one is made the whole.
      this.put(entity.id, false);
      if (!runs) return false;
      station.clock += seconds;
      const [x, y, z] = entity.position;
      const low = this.under(x, z, y, part.size).top + part.size / 2;
      part.at[1] = Math.max(part.at[1], lerp(low, y + entity.size[1] * 0.1, smooth(Math.min(1, station.clock / TAKEN))));
      if (station.clock < TAKEN) return true;
      station.held++;
      station.part = -1;
      station.clock = 0;
      this.recycle(part);
      return true;
    }
    this.put(entity.id, runs);
    if (!runs) return false;
    const before = station.clock / mechanism.seconds;
    // A stopper keeps its piece until the machine it serves calls for one, then opens.
    station.clock = Math.min(called ? mechanism.seconds : Math.max(station.clock, held(mechanism)), station.clock + seconds);
    const share = station.clock / mechanism.seconds;
    const sent = mechanism.passage === 'push' || mechanism.passage === 'lift';
    if (sent && !this.shove(station, part, share)) { station.clock = before * mechanism.seconds; return false; }
    this.change(part, mechanism, before, share);
    const bad = rejects(mechanism);
    if (bad && share >= MARKED && before < MARKED) {
      station.held = (station.held + 1) % bad;
      if (!station.held) part.marks |= 1 << PART_MARKS.indexOf('reject');
    }
    if (mechanism.passage === 'top') {
      // Down through it as it is worked; out under it as soon as the belt there is free.
      const [x, y, z] = entity.position;
      const mouth = y + entity.size[1] / 2 - part.size / 2;
      part.at[0] = x; part.at[2] = z;
      part.at[1] = lerp(mouth, y, smooth(share));
      if (share < 1) return true;
      part.at[1] = y - 1e-6;
      const { top } = this.under(x, z, y, part.size);
      const way: Position = [part.size, y - top, part.size];
      if (this.parts.some((other, k) => k !== station.part && other.state !== 'waiting' && other.state !== 'arm' && this.meets(other, [x, (y + top) / 2, z], way))) return before < 1;
      station.part = -1;
      station.clock = 0;
      Object.assign(part, { state: 'falling', host: -1, fall: 0, time: 0, belt: -1 });
      this.put(entity.id, false);
      return true;
    }
    const makes = spreads(mechanism);
    if (makes > 1 && share >= 1) {
      // The others come from those that wait at the same arrival, inside the first: they leave one by one.
      if (before < 1) for (let k = 1; k < makes; k++) {
        const more = this.parts.find(other => other.state === 'waiting' && other.source === part.source);
        if (!more) break;
        const { shape, marks, color, base, yaw, belt } = part;
        Object.assign(more, { state: 'station', host: index, done: index, shape, marks, color, base, yaw, belt, fall: 0, time: 0 });
        for (const axis of [0, 1, 2] as const) more.at[axis] = part.at[axis];
      }
      const room: Position = [part.size * 1.2, part.size, part.size * 1.2];
      if (this.parts.some(other => other.state !== 'waiting' && other.state !== 'arm' && !(other.state === 'station' && other.host === index) && this.meets(other, part.at, room))) return before < 1;
      Object.assign(part, { state: 'belt', host: -1, time: 0 });
      station.part = this.parts.findIndex(other => other.state === 'station' && other.host === index);
      if (station.part < 0) { station.clock = station.held = 0; this.put(entity.id, false); }
      return true;
    }
    if (share >= 1) {
      station.part = -1;
      station.clock = 0;
      // How far a machine that checks is towards the next reject is kept.
      if (!bad) station.held = served < 0 ? 0 : this.parts.indexOf(part) + 1;
      // Pushed or lifted, it is let go over the belt beside or above: it lands on it, or falls.
      part.state = sent ? 'falling' : 'belt';
      if (sent) { part.belt = -1; part.fall = 0; }
      part.host = -1;
      part.time = 0;
      this.put(entity.id, false);
    }
    return true;
  }

  /** Brings a piece where its pusher or its lift has it at `share` of its time; false when something is in the way. */
  private shove({ entity, part: index }: Station, part: Part, share: number) {
    const lifts = entity.mechanism.passage === 'lift';
    const [x, z] = (lifts ? LIFT_WAYS : PUSH_WAYS)[(entity.yaw ?? 0) % 4]!;
    const axis = x ? 0 : 2;
    const { up, ahead } = lifts ? liftAt(share) : { up: 0, ahead: smooth(Math.min(1, share / PUSHED)) };
    // Straight up in its shaft: nothing to meet there.
    if (lifts) {
      const top = entity.position[1] + entity.size[1] * (LIFT_HIGH - 0.5) + part.size / 2 + 0.002;
      part.at[1] = Math.max(part.at[1], lerp(this.under(entity.position[0], entity.position[2], entity.position[1], part.size).top + part.size / 2, top, up));
    }
    const { probe } = this;
    probe[0] = part.at[0]; probe[1] = part.at[1]; probe[2] = part.at[2];
    probe[axis] = entity.position[axis] + (x + z) * (entity.size[axis] / 2 + PUSH_PAST) * ahead;
    if (Math.abs(probe[axis] - part.at[axis]) < 1e-9) return true;
    if (this.stopper(part, index)) return false;
    part.at[axis] = probe[axis];
    return true;
  }

  /** A machine the pieces cross: each one is worked by where it is in it. */
  private cross({ entity }: Station, index: number) {
    const runs = this.runs(entity.id);
    let inside = false;
    for (const part of this.parts) {
      if (!this.crosses(entity, part)) continue;
      inside = true;
      const share = this.crossed(entity, part);
      if (part.done !== index) { part.done = index; part.base = part.color; }
      if (runs) this.change(part, entity.mechanism, share < 0.5 ? 0 : part.shape === entity.mechanism.shape ? 1 : 0, share);
    }
    this.put(entity.id, runs && inside);
    return false;
  }

  /** Who may enter the junctions: one piece at a time, in the order the author chose. */
  private admit(seconds: number) {
    void seconds;
    for (const merge of this.merges) {
      const { entity, queue } = merge;
      merge.inside = this.parts.some(part => (part.state === 'belt' || part.state === 'station') && this.meets2(entity, part.at, part.size));
      const passing = this.parts[merge.pass];
      if (passing) {
        const inside = passing.state === 'belt' && this.meets2(entity, passing.at, passing.size);
        if (inside) merge.entered = true;
        else if (merge.entered || passing.state !== 'belt') merge.pass = -1;
      }
      if (merge.pass < 0 && !merge.inside && queue.length) {
        const waits = queue.map(k => this.parts[k]!);
        let chosen = 0;
        // The longest stopped goes first; then the rule of the author picks among those that wait.
        const first = (test: (part: Part) => boolean) => waits.reduce((best, part, k) => (test(part) && (best < 0 || part.time > waits[best]!.time) ? k : best), -1);
        const out = this.belts.find(belt => Math.abs(belt.entity.position[0] - entity.position[0]) < belt.entity.size[0] / 2 && Math.abs(belt.entity.position[2] - entity.position[2]) < belt.entity.size[2] / 2);
        const preferred = entity.mechanism.mode === 'alternate' ? first(part => part.belt !== merge.last)
          : entity.mechanism.mode === 'straight' && out ? first(part => this.belts[part.belt]?.axis === out.axis) : -1;
        chosen = preferred >= 0 ? preferred : first(() => true);
        merge.pass = queue[chosen]!;
        merge.last = this.parts[merge.pass]!.belt;
        merge.entered = false;
      }
      queue.length = 0;
      this.put(entity.id, merge.inside);
    }
    return false;
  }

  /**
   * What an arm may do for what stands stopped in its reach: take off a new pile (but the pallet its
   * own load will stand on), put a pallet there, or fill the first free place. Nothing: the
   * vehicle may leave, full, or empty-handed because no pallet is left.
   */
  private task(arm: Arm): { job: Job; carrier: number; slot: number; source?: number } | undefined {
    if (arm.bring.length) return this.haul(arm);
    const { columns, rows, layers } = arm.entity.mechanism;
    for (const index of arm.onto) {
      if (!this.docked(arm, index)) continue;
      // One that gets its pallets from an arm with forks is loaded on a pallet, never bare.
      if (arm.stock < 0 && !this.palletsOn(index).length && this.arms.some(other => other.bring.includes(index))) continue;
      const taken = new Set(this.parts.filter(part => part.state === 'carried' && part.host === index).map(part => part.slot));
      if (arm.stock >= 0 && !taken.size) {
        const under = this.palletsOn(index).length;
        const left = this.stocked(arm.stock);
        if (under > 1 && left < this.stocks[arm.stock]!.entity.mechanism.count) return { job: 'pile', carrier: index, slot: left };
        if (!under) {
          if (left) return { job: 'pallet', carrier: index, slot: 0 };
          continue;
        }
      }
      for (let slot = 0; slot < columns * rows * layers; slot++) if (!taken.has(slot)) return { job: 'piece', carrier: index, slot };
    }
    const belt = arm.laid.find(index => this.land(arm, index, this.largest, this.probe));
    return belt === undefined ? undefined : { job: 'belt', carrier: -1, slot: belt };
  }

  /** `out` = where the arm puts a piece of this size down on a belt; false when it is out of reach or taken. */
  private land(arm: Arm, index: number, size: number, out: Position) {
    const { entity } = this.belts[index]!;
    const spot = beltSpot(arm.entity.position, arm.entity.mechanism.reach, entity, size);
    if (!spot) return false;
    const top = surfaceUnderRect(entity, this.host.position(entity) as Position, spot[0], spot[1], 0, 0);
    if (top === undefined) return false;
    out[0] = spot[0]; out[1] = top + size / 2 + 0.01; out[2] = spot[1];
    this.box.fill(size + WAIT * 2);
    return !this.parts.some(part => part.state !== 'waiting' && part.state !== 'arm' && this.meets(part, out, this.box));
  }

  /**
   * What an arm with forks may do: first take the empty pallets off the truck, then give one to a
   * vehicle that has none, then put the full pallet of a vehicle on the truck, the furthest place first.
   */
  private haul(arm: Arm): { job: Job; carrier: number; slot: number; source?: number } | undefined {
    const { columns, rows } = arm.entity.mechanism;
    const base = arm.entity.position;
    const left = this.stocked(arm.stock);
    const trucks = arm.onto.filter(index => this.docked(arm, index));
    for (const index of [...trucks, ...arm.empties.filter(item => this.docked(arm, item))]) if (this.palletsOn(index).some(pallet => !pallet.used) && left < this.stocks[arm.stock]!.entity.mechanism.count) return { job: 'pile', carrier: index, slot: left };
    for (const index of arm.bring) {
      if (!this.docked(arm, index)) continue;
      const [on] = this.palletsOn(index);
      if (!on) {
        if (left) return { job: 'pallet', carrier: index, slot: 0 };
        continue;
      }
      // Built on the spot by another arm: only once that one is done with it.
      if (!on.used || !this.full(this.carriers[index]!.entity.id)) continue;
      for (const truck of trucks) {
        const there = this.palletsOn(truck);
        if (there.some(pallet => !pallet.used)) continue;
        const free = Array.from({ length: columns * rows }, (_, slot) => slot).filter(slot => !there.some(pallet => pallet.slot === slot))
          .map(slot => { const at = this.spot(this.carriers[truck]!, arm, slot, [0, 0, 0]); return { slot, away: Math.hypot(at[0] - base[0], at[2] - base[2]) }; })
          .sort((a, b) => b.away - a.away)[0];
        if (free) return { job: 'load', carrier: truck, slot: free.slot, source: index };
      }
    }
    return undefined;
  }

  /** Whether every vehicle that stands in reach of an arm with forks has its empty pallet and may go. */
  private served(arm: Arm) {
    return arm.bring.every(index => !this.docked(arm, index) || this.palletsOn(index).some(pallet => !pallet.used));
  }

  /** Whether a vehicle, the one an arm loads by default, stands in front of it. */
  private docked(arm: Arm, index = arm.carrier) {
    const carrier = this.carriers[index];
    const base = arm.entity.position;
    return carrier !== undefined && carrier.speed <= DOCKED && Math.hypot(carrier.at[0] - base[0], carrier.at[2] - base[2]) <= arm.entity.mechanism.reach;
  }

  private stack(arm: Arm, index: number, seconds: number) {
    const { entity } = arm;
    const { mechanism } = entity;
    const task = arm.clock <= 0 ? this.task(arm) : undefined;
    // What it holds is for a place counted above: nothing left to do only once it is put down.
    this.put(entity.id, arm.clock <= 0 && (arm.bring.length ? this.served(arm) : task === undefined && !arm.laid.length));
    const runs = this.runs(entity.id);
    if (arm.clock <= 0) {
      if (!task || !runs) return false;
      const base = entity.position;
      if (task.job === 'piece' || task.job === 'belt') {
        const next = this.parts.findIndex(part => part.state === 'belt' && part.ended && !arm.laid.includes(part.belt) && part.time > 0.1 && Math.hypot(part.at[0] - base[0], part.at[2] - base[2]) <= mechanism.reach);
        if (next < 0) return false;
        arm.part = next;
        const { at, size } = this.parts[next]!;
        for (const axis of [0, 1, 2] as const) arm.from[axis] = at[axis];
        if (task.job === 'belt') this.land(arm, task.slot, size, arm.to);
        else this.place(arm, this.carriers[task.carrier]!, task.slot, size, arm.to);
      } else {
        const on = this.palletsOn(task.source ?? task.carrier);
        const pile = this.pallets.filter(pallet => pallet.stock === arm.stock && pallet.state === 'stock').sort((a, b) => a.slot - b.slot);
        const free = this.stocks[arm.stock]!.entity.mechanism.count - pile.length;
        const held = task.job === 'load' ? on : task.job === 'pile' ? on.slice(-Math.min(free, arm.bring.length ? on.length : on.length - 1)) : pile.slice(-1);
        arm.source = task.source ?? -1;
        arm.low = arm.bring.length ? (held.length - 0.5) * this.stocks[arm.stock]!.thickness : 0;
        arm.pallets = held.map(pallet => this.pallets.indexOf(pallet));
        for (const axis of [0, 1, 2] as const) arm.from[axis] = held.at(-1)!.at[axis];
        this.landing(arm, task.job, task.carrier, task.slot);
      }
      arm.job = task.job;
      arm.carrier = task.carrier;
      arm.slot = task.slot;
      arm.clock = 1e-6;
      return true;
    }
    if (!runs) return false;
    const total = mechanism.seconds;
    const { take, over, drop } = ARM_STEPS;
    let clock = arm.clock + seconds;
    if (arm.job === 'piece' || arm.job === 'belt') {
      const part = this.parts[arm.part];
      if (part) {
        if (part.state !== 'arm' && clock >= take * total) {
          if (part.state !== 'belt') { arm.part = -1; arm.clock = drop * total; return true; }
          part.state = 'arm';
          part.host = index;
          part.belt = -1;
          part.ended = false;
        }
        if (part.state === 'arm') {
          // Gone or moving, or R-01 stands there: it waits over the pile with its piece.
          const belt = arm.job === 'belt';
          const there = belt ? this.land(arm, arm.slot, part.size, arm.to) : this.docked(arm);
          if (there && !belt) this.place(arm, this.carriers[arm.carrier]!, arm.slot, part.size, arm.to);
          this.box.fill(part.size);
          if (clock > over * total && (!there || !this.host.clear(arm.to, this.box))) clock = Math.max(Math.min(arm.clock, over * total), Math.min(clock, over * total));
          if (clock >= drop * total && belt) {
            // Let go just over the belt: it lands on it and goes on.
            Object.assign(part, { state: 'falling', host: -1, belt: -1, done: -1, fall: 0, time: 0, yaw: 0 });
            arm.part = -1;
          } else if (clock >= drop * total) {
            Object.assign(part, { state: 'carried', host: arm.carrier, slot: arm.slot, time: 0, squash: 0.35 });
            this.seat(part);
            for (const pallet of this.palletsOn(arm.carrier)) pallet.used = true;
            arm.part = -1;
          } else {
            arm.clock = clock;
            this.hand(arm, clock / total, part.at);
            part.yaw = (this.carriers[arm.carrier]?.turn ?? 0) * smooth((clock / total - take) / (over - take));
            return true;
          }
        }
      }
    } else if (arm.pallets.length) {
      const held = arm.pallets.map(k => this.pallets[k]!);
      const { thickness } = this.stocks[arm.stock]!;
      // The vehicle left before the pile was taken: nothing in its hand, back.
      if (held[0]!.state !== 'arm' && clock >= take * total) {
        if (arm.job !== 'pallet' && !this.docked(arm, arm.job === 'load' ? arm.source : arm.carrier)) { arm.pallets = []; arm.clock = drop * total; return true; }
        for (const pallet of held) { pallet.state = 'arm'; pallet.host = index; }
        // The pieces come with their pallet.
        if (arm.job === 'load') for (const part of this.parts) if (part.state === 'carried' && part.host === arm.source) { part.state = 'arm'; part.host = index; }
      }
      if (held[0]!.state === 'arm') {
        const there = arm.job === 'pile' || this.docked(arm);
        if (there) this.landing(arm, arm.job, arm.carrier, arm.slot);
        const size = this.stocks[arm.stock]!.entity.size as Position;
        if (clock > over * total && (!there || !this.host.clear(arm.to, size))) clock = Math.max(Math.min(arm.clock, over * total), Math.min(clock, over * total));
        if (clock >= drop * total) {
          held.forEach((pallet, k) => {
            Object.assign(pallet, arm.job === 'pile' ? { state: 'stock', host: arm.stock, slot: arm.slot + k } : { state: 'carried', host: arm.carrier, slot: 0 });
            if (arm.job === 'load') pallet.slot = arm.slot;
            this.pile(pallet);
          });
          if (arm.job === 'load') for (const part of this.parts) if (part.state === 'arm' && part.host === index) {
            Object.assign(part, { state: 'carried', host: arm.carrier, slot: arm.slot * PLACE + part.slot, squash: 0.2 });
            this.seat(part);
          }
          arm.pallets = [];
        } else {
          arm.clock = clock;
          const turn = this.carriers[arm.carrier]!.turn;
          const share = smooth((clock / total - take) / (over - take));
          const start = arm.job === 'load' ? this.carriers[arm.source]!.turn : arm.job === 'pile' ? turn : 0;
          held.forEach((pallet, k) => {
            this.hand(arm, clock / total, pallet.at);
            pallet.at[1] -= (held.length - 1 - k) * thickness;
            pallet.yaw = lerp(start, arm.job === 'pile' ? 0 : turn, share);
          });
          if (arm.job === 'load') for (const part of this.parts) if (part.state === 'arm' && part.host === index) {
            const [under] = held;
            part.at[0] = under!.at[0]; part.at[1] = under!.at[1] + thickness / 2; part.at[2] = under!.at[2];
            this.onPallet(this.packer(arm.bring), part.slot, part.size, under!.yaw, part.at);
            part.yaw = under!.yaw;
          }
          return true;
        }
      }
    }
    arm.clock = clock >= total ? 0 : clock;
    if (arm.clock === 0) { arm.part = -1; arm.pallets = []; }
    return true;
  }

  /** Where the top pallet in the hand of an arm is put down: on its pile, or on the vehicle. */
  private landing(arm: Arm, job: Job, carrier: number, slot: number) {
    const { entity, thickness } = this.stocks[arm.stock]!;
    if (job === 'pile') {
      const [x, y, z] = entity.position;
      arm.to[0] = x;
      arm.to[1] = y - entity.size[1] / 2 + (slot + arm.pallets.length - 0.5) * thickness;
      arm.to[2] = z;
      return;
    }
    this.spot(this.carriers[carrier]!, job === 'load' ? arm : undefined, slot, arm.to);
    arm.to[1] += thickness / 2;
  }

  private takeAway(exit: Exit, seconds: number) {
    const { entity } = exit;
    exit.clock = Math.max(0, exit.clock - seconds);
    let taken = false;
    if (exit.clock <= 0) {
      // Top first, as a pile is taken down.
      let best: Part | undefined;
      for (const part of this.parts) {
        if (part.state === 'waiting' || part.state === 'arm' || part.state === 'station') continue;
        if (([0, 1, 2] as const).some(axis => Math.abs(part.at[axis] - entity.position[axis]) > entity.size[axis] / 2)) continue;
        if (!best || part.at[1] > best.at[1] + 1e-6) best = part;
      }
      if (best) {
        this.recycle(best);
        exit.clock = EXIT_EVERY;
        taken = true;
      } else taken = this.turnRound(exit);
    }
    this.put(entity.id, exit.clock > PULSE);
    return taken;
  }

  /** The pieces gone, their pallet goes too; a bare vehicle gets a new pile when one is wanted. */
  private turnRound(exit: Exit) {
    const { entity } = exit;
    for (let index = 0; index < this.carriers.length; index++) {
      const carrier = this.carriers[index]!;
      if (([0, 2] as const).some(axis => Math.abs(carrier.at[axis] - entity.position[axis]) > entity.size[axis] / 2) || this.loaded(carrier.entity.id)) continue;
      const on = this.palletsOn(index);
      const old = on.filter(pallet => pallet.used);
      for (const pallet of old) { pallet.state = 'away'; pallet.used = false; pallet.at[1] = AWAY; }
      if (old.length) return true;
      const stock = this.stocks.findIndex(item => item.entity.id === entity.mechanism.stock);
      if (on.length || stock < 0 || carrier.speed > DOCKED || this.host.input(entity.id, 'in') !== true) continue;
      // What the pile lacks, and the one its own load will stand on; not twice when two vehicles wait.
      const coming = this.pallets.filter(pallet => pallet.stock === stock && pallet.state === 'carried' && !pallet.used).length;
      if (coming > 1) continue;
      const truck = this.truck(index);
      const { count } = this.stocks[stock]!.entity.mechanism;
      // One that only supplies an arm keeps none for itself.
      const supply = this.arms.some(arm => arm.empties.includes(index));
      const wanted = truck ? Math.min(count - this.stocked(stock), truck.entity.mechanism.columns * truck.entity.mechanism.rows) : count - this.stocked(stock) + (supply ? -this.arms.reduce((sum, arm) => sum + (arm.stock === stock && arm.job === 'pile' ? arm.pallets.length : 0), 0) : 1);
      const fresh = this.pallets.filter(pallet => pallet.stock === stock && pallet.state === 'away').slice(0, Math.max(0, wanted));
      fresh.forEach((pallet, slot) => { Object.assign(pallet, { state: 'carried', host: index, slot }); this.pile(pallet); });
      if (fresh.length) return true;
    }
    return false;
  }

  snapshot(): PartFlowState {
    return {
      parts: this.parts.map(part => [PART_STATES.indexOf(part.state), part.shape, part.color, ...part.at, part.yaw, part.fall, part.time, part.host, part.slot, part.done, part.belt, part.ended ? 1 : 0, part.base, part.marks]),
      sources: this.sources.flatMap(({ clock, pulse, drops }) => [clock, pulse, drops]),
      stations: this.stations.map(({ part, clock, held }) => [part, clock, held]),
      merges: this.merges.map(({ pass, entered, last }) => [pass, entered ? 1 : 0, last]),
      arms: this.arms.map(({ part, clock, carrier, slot, from, to, job, source, low, pallets }) => [part, clock, carrier, slot, ...from, ...to, JOBS.indexOf(job), source, low, ...pallets]),
      pallets: this.pallets.map(({ state, host, slot, used, at, yaw }) => [PALLET_STATES.indexOf(state), host, slot, used ? 1 : 0, ...at, yaw]),
      exits: this.exits.map(({ clock }) => clock),
    };
  }

  /** Puts a saved state back; false when it is not one of this level. */
  restore(state: PartFlowState, output: (id: string) => boolean) {
    if (state.parts.length !== this.parts.length || state.sources.length !== this.sources.length * 3 || state.stations.length !== this.stations.length
      || state.merges.length !== this.merges.length || state.arms.length !== this.arms.length || state.exits.length !== this.exits.length || state.pallets.length !== this.pallets.length) return false;
    const within = (value: number, length: number) => Number.isInteger(value) && value >= -1 && value < length;
    for (let index = 0; index < this.parts.length; index++) {
      const [code, shape, color, x, y, z, yaw, fall, time, host, slot, done, belt, ended, base = color, marks = 0] = state.parts[index]! as [number, PartShape, string, number, number, number, number, number, number, number, number, number, number, number, string?, number?];
      const mode = PART_STATES[code];
      const hosts = mode === 'station' ? this.stations.length : mode === 'arm' ? this.arms.length : mode === 'carried' ? this.carriers.length : 0;
      if (!mode || !within(host, hosts) || (hosts > 0 && host < 0) || !within(done, this.stations.length) || !within(belt, this.belts.length) || !(slot >= 0)) return false;
      const part = this.parts[index]!;
      Object.assign(part, { state: mode, shape, color, base, marks, yaw, fall, time, host, slot, done, belt, ended: ended === 1, squash: 0 });
      part.at[0] = x; part.at[1] = y; part.at[2] = z;
    }
    for (let k = 0; k < this.pallets.length; k++) {
      const [code, host, slot, used, x, y, z, yaw] = state.pallets[k]! as [number, number, number, number, number, number, number, number];
      const mode = PALLET_STATES[code];
      if (!mode || !(host >= 0) || (mode === 'carried' && host >= this.carriers.length) || yaw === undefined) return false;
      const pallet = this.pallets[k]!;
      Object.assign(pallet, { state: mode, host, slot, used: used === 1, yaw });
      pallet.at[0] = x; pallet.at[1] = y; pallet.at[2] = z;
    }
    this.sources.forEach((source, k) => { source.clock = state.sources[k * 3]!; source.pulse = state.sources[k * 3 + 1]!; source.drops = state.sources[k * 3 + 2]!; });
    for (let k = 0; k < this.stations.length; k++) {
      const [part, clock, held = 0] = state.stations[k]!;
      if (!within(part, this.parts.length) || !(held >= 0)) return false;
      Object.assign(this.stations[k]!, { part, clock, held });
    }
    for (let k = 0; k < this.merges.length; k++) {
      const [pass, entered, last] = state.merges[k]!;
      if (!within(pass, this.parts.length)) return false;
      Object.assign(this.merges[k]!, { pass, entered: entered === 1, last });
    }
    for (let k = 0; k < this.arms.length; k++) {
      const [part, clock, carrier, slot, ax, ay, az, bx, by, bz, job, source, low, ...pallets] = state.arms[k]! as [number, number, number, number, number, number, number, number, number, number, number, number, number, ...number[]];
      if (!within(part, this.parts.length) || !within(carrier, this.carriers.length) || !within(source, this.carriers.length) || !JOBS[job] || (JOBS[job] === 'belt' && !within(slot, this.belts.length)) || !pallets.every(item => item >= 0 && within(item, this.pallets.length))) return false;
      Object.assign(this.arms[k]!, { part, clock, carrier, slot, job: JOBS[job], source, low, pallets });
      [ax, ay, az].forEach((value, axis) => { this.arms[k]!.from[axis] = value; });
      [bx, by, bz].forEach((value, axis) => { this.arms[k]!.to[axis] = value; });
    }
    this.exits.forEach((exit, k) => { exit.clock = state.exits[k]!; });
    // The carriers are where the animation put them: their speed is measured from here.
    for (const carrier of this.carriers) {
      const at = this.host.position(carrier.entity);
      for (const axis of [0, 1, 2] as const) carrier.last[axis] = carrier.at[axis] = at[axis];
      carrier.turn = this.host.turn(carrier.entity.id);
    }
    for (const { entity } of [...this.sources, ...this.stations, ...this.merges, ...this.arms, ...this.stocks, ...this.exits]) this.outputs.set(entity.id, output(entity.id));
    return true;
  }
}
