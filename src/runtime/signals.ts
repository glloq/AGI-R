import { signalOrder, type Mechanism, type Room } from '../content/room';

export type Signal = boolean | number;
type ReadInput = (port: string) => Signal | undefined;
type OperatorTable = {
  [Kind in Mechanism['type']]?: (config: Extract<Mechanism, { type: Kind }>, read: ReadInput) => Signal | undefined;
};

const operators: OperatorTable = {
  'boolean-select': (_, read) => read(read('select') === true ? 'b' : 'a') === true,
  'angle-select': (_, read) => Number(read(read('select') === true ? 'b' : 'a') ?? 0),
  gear: ({ ratio, phase }, read) => Number(read('in') ?? 0) * ratio + phase,
  not: (_, read) => read('in') === false,
  threshold: ({ radians }, read) => {
    const angle = read('in');
    return typeof angle === 'number' && angle >= radians;
  },
  and: (_, read) => read('a') === true && read('b') === true,
  or: (_, read) => read('a') === true || read('b') === true,
  xor: (_, read) => (read('a') === true) !== (read('b') === true),
  'angle-sum': (_, read) => Number(read('a') ?? 0) + Number(read('b') ?? 0),
  'angle-window': ({ target, tolerance }, read) => {
    const angle = read('in');
    if (typeof angle !== 'number') return false;
    const delta = angle - target;
    return Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta))) <= tolerance;
  },
};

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
        return typeof upstream === 'number' ? upstream * (link.factor ?? 1) : upstream;
      };
      const value = mechanism.type === 'receiver'
        ? receivers.has(id)
        : outputs.get(id) ?? evaluateOperator(mechanism.type, mechanism, read);
      if (value !== undefined) values.set(id, value);
    }
    return values;
  }
}
