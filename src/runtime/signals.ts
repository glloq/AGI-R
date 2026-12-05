import { gatePorts, signalOrder, type Mechanism, type Room } from '../content/room';
import { defaultPositions, positionAt, type Positions } from '../content/positions';
import { compareNumber, comparesWith, type Comparison } from '../content/signal-migration';

export type Signal = boolean | number;
type ReadInput = (port: string) => Signal | undefined;
/** True when something is linked to the input. */
type WiredInput = (port: string) => boolean;
type OperatorTable = {
  [Kind in Mechanism['type']]?: (config: Extract<Mechanism, { type: Kind }>, read: ReadInput, wired: WiredInput) => Signal | undefined;
};

const number = (value: Signal | undefined) => Number(value ?? 0);

/** Orientation (radians) of a turning part for the number it receives, by its positions (degrees). */
const turn = (positions: Positions | undefined, value: Signal | undefined) =>
  typeof value === 'number' ? positionAt(positions ?? defaultPositions.turn, value) * Math.PI / 180
    // Without a control, a part that declares positions rests at its first one.
    : positions ? positionAt(positions, 1) * Math.PI / 180 : undefined;
/** Share (0–1) of a slider's travel or a diaphragm's opening, by the same rule. */
const share = (positions: Positions | undefined, fallback: Positions, value: Signal | undefined) =>
  typeof value === 'number' ? positionAt(positions ?? fallback, value) / 100 : positions ? positionAt(positions, 1) / 100 : undefined;

/**
 * Operators of the signal graph (v16, docs/35): numbers between objects. A moved part's own value
 * is internal: the orientation of a mirror, lens, splitter or prism (radians), the share of a
 * slider's travel or of a diaphragm's opening (0–1), from the positions it declares.
 */
/** How many inputs of a gate are on, of how many that count. */
function gate(read: ReadInput, wired: WiredInput) {
  const counted = gatePorts(wired);
  return { on: counted.filter(port => read(port) === true).length, of: counted.length };
}

const operators: OperatorTable = {
  'boolean-select': (_, read) => read(read('select') === true ? 'b' : 'a') === true,
  'number-select': (_, read) => number(read(read('select') === true ? 'b' : 'a')),
  'to-number': ({ low, high }, read) => read('in') === true ? high : low,
  gear: ({ ratio, offset }, read) => number(read('in')) * ratio + offset,
  not: (_, read) => read('in') === false,
  and: (_, read, wired) => { const { on, of } = gate(read, wired); return on === of; },
  or: ({ atLeast }, read, wired) => gate(read, wired).on >= (atLeast ?? 1),
  xor: (_, read, wired) => gate(read, wired).on === 1,
  sum: ({ operation }, read) => {
    const a = number(read('a')), b = number(read('b'));
    return operation === 'subtract' ? a - b : operation === 'multiply' ? a * b : operation === 'min' ? Math.min(a, b) : operation === 'max' ? Math.max(a, b) : a + b;
  },
  compare: (comparison, read, wired) => {
    const value = read('in');
    if (typeof value !== 'number') return false;
    // A second number linked: it takes the place of the value written in the block (v32).
    if (wired('with') && comparesWith(comparison.mode)) {
      const other = read('with');
      return typeof other === 'number' && compareNumber({ ...comparison, value: other } as Comparison, value);
    }
    return compareNumber(comparison as Comparison, value);
  },
  mirror: ({ positions }, read) => turn(positions, read('in')),
  lens: ({ positions }, read) => turn(positions, read('in')),
  splitter: ({ positions }, read) => turn(positions, read('in')),
  prism: ({ positions }, read) => turn(positions, read('in')),
  aperture: ({ positions }, read) => share(positions, defaultPositions.open, read('in')),
  slider: ({ positions }, read) => share(positions, defaultPositions.slide, read('in')),
};

/** Tilt (radians) of a gimbal mirror for the number reaching its `tilt` input. */
export function mirrorTilt(mechanism: Extract<Mechanism, { type: 'mirror' }>, value: Signal | undefined) {
  return turn(mechanism.tiltPositions, value) ?? 0;
}

function evaluateOperator<K extends Mechanism['type']>(
  type: K, config: Extract<Mechanism, { type: K }>, read: ReadInput, wired: WiredInput,
) {
  const evaluate = operators[type];
  return evaluate ? evaluate(config, read, wired) : read('in');
}

export class SignalGraph {
  private readonly nodes: { id: string; mechanism: Mechanism; links: Room['links'] }[];

  /** Sources the world holds that are not entities: memories, and inputs commanded by reactions (docs/45). */
  private readonly external: readonly string[];

  /** `links`: the room's, and those of inputs commanded by reactions (their sources are outputs only). */
  constructor(room: Room, links: Room['links'] = room.links) {
    const entities = new Map(room.entities.map(entity => [entity.id, entity.mechanism]));
    const inputs = new Map<string, Room['links']>();
    this.external = [...new Set([...links.filter(link => !entities.has(link.from)).map(link => link.from), ...(room.memories ?? []).map(memory => memory.id)])];
    for (const link of links) {
      const existing = inputs.get(link.to);
      if (existing) existing.push(link);
      else inputs.set(link.to, [link]);
    }
    const order = signalOrder(room.entities, room.links);
    if (!order) throw new Error('Cycle combinatoire interdit.');
    this.nodes = order.flatMap(id => {
      const mechanism = entities.get(id);
      return mechanism ? [{ id, mechanism, links: inputs.get(id) ?? [] }] : [];
    });
  }

  evaluate(outputs: ReadonlyMap<string, Signal>, receivers: ReadonlySet<string>) {
    const values = new Map<string, Signal>();
    for (const id of this.external) {
      const value = outputs.get(id);
      if (value !== undefined) values.set(id, value);
    }
    for (const { id, mechanism, links } of this.nodes) {
      const read: ReadInput = port => {
        const link = links.find(link => link.input === port);
        if (!link) return undefined;
        const upstream = values.get(link.from);
        return upstream;
      };
      const wired: WiredInput = port => links.some(link => link.input === port);
      const value = mechanism.type === 'receiver'
        ? receivers.has(id)
        : outputs.get(id) ?? evaluateOperator(mechanism.type, mechanism, read, wired);
      if (value !== undefined) values.set(id, value);
    }
    return values;
  }
}
