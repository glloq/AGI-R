import { signalOrder, type Mechanism, type Room } from '../content/room';
import { defaultPositions, positionAt, type Positions } from '../content/positions';
import { compareNumber, type Comparison } from '../content/signal-migration';

export type Signal = boolean | number;
type ReadInput = (port: string) => Signal | undefined;
type OperatorTable = {
  [Kind in Mechanism['type']]?: (config: Extract<Mechanism, { type: Kind }>, read: ReadInput) => Signal | undefined;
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
const operators: OperatorTable = {
  'boolean-select': (_, read) => read(read('select') === true ? 'b' : 'a') === true,
  'number-select': (_, read) => number(read(read('select') === true ? 'b' : 'a')),
  'to-number': ({ low, high }, read) => read('in') === true ? high : low,
  gear: ({ ratio, offset }, read) => number(read('in')) * ratio + offset,
  not: (_, read) => read('in') === false,
  and: (_, read) => read('a') === true && read('b') === true,
  or: (_, read) => read('a') === true || read('b') === true,
  xor: (_, read) => (read('a') === true) !== (read('b') === true),
  sum: ({ operation }, read) => {
    const a = number(read('a')), b = number(read('b'));
    return operation === 'subtract' ? a - b : operation === 'multiply' ? a * b : operation === 'min' ? Math.min(a, b) : operation === 'max' ? Math.max(a, b) : a + b;
  },
  compare: (comparison, read) => {
    const value = read('in');
    return typeof value === 'number' && compareNumber(comparison as Comparison, value);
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
  type: K, config: Extract<Mechanism, { type: K }>, read: ReadInput,
) {
  const evaluate = operators[type];
  return evaluate ? evaluate(config, read) : read('in');
}

export class SignalGraph {
  private readonly nodes: { id: string; mechanism: Mechanism; links: Room['links'] }[];

  constructor(room: Room) {
    const entities = new Map(room.entities.map(entity => [entity.id, entity.mechanism]));
    const inputs = new Map<string, Room['links']>();
    for (const link of room.links) {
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
    for (const { id, mechanism, links } of this.nodes) {
      const read: ReadInput = port => {
        const link = links.find(link => link.input === port);
        if (!link) return undefined;
        const upstream = values.get(link.from);
        return upstream;
      };
      const value = mechanism.type === 'receiver'
        ? receivers.has(id)
        : outputs.get(id) ?? evaluateOperator(mechanism.type, mechanism, read);
      if (value !== undefined) values.set(id, value);
    }
    return values;
  }
}
