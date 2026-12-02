import { ports, type Room } from './room';

/** One end of a link seen from the selected entity: the other entity, by name. */
export interface LinkEnd {
  readonly index: number;
  readonly id: string;
  readonly label: string;
  /** Input port at the destination (for the selected entity's outputs). */
  readonly input: string;
  readonly factor?: number;
}
export interface InputPort {
  readonly name: string;
  readonly type: 'boolean' | 'angle';
  /** What drives this input, if anything (one link per input). */
  readonly source?: LinkEnd;
  /** Entities whose output could drive it (same signal type, not the entity itself). */
  readonly candidates: readonly { id: string; label: string }[];
}
export interface EntityConnections {
  readonly inputs: readonly InputPort[];
  readonly output?: {
    readonly type: 'boolean' | 'angle';
    readonly targets: readonly LinkEnd[];
    /** Free inputs of other entities with the same signal type: `${id}/${input}`. */
    readonly candidates: readonly { value: string; label: string }[];
  };
}

const signalNames = { boolean: 'oui/non', angle: 'angle' } as const;
/** « oui/non » or « angle »: how an author reads a signal type. */
export const signalName = (type: 'boolean' | 'angle') => signalNames[type];

/**
 * The wiring of one entity, as the inspector shows it (docs/34 § 5.5): its inputs with their
 * source, its output with its destinations, and what may still be linked. Names, not ids.
 */
export function entityConnections(room: Room, id: string): EntityConnections | undefined {
  const entity = room.entities.find(item => item.id === id);
  if (!entity?.mechanism) return undefined;
  const descriptor = ports[entity.mechanism.type];
  const label = (other: string) => room.entities.find(item => item.id === other)?.label ?? other;
  const inputs = Object.entries(descriptor.inputs ?? {}).map(([name, type]) => {
    const index = room.links.findIndex(link => link.to === id && link.input === name);
    const link = room.links[index];
    return {
      name, type,
      source: link ? { index, id: link.from, label: label(link.from), input: name, factor: link.factor } : undefined,
      candidates: room.entities.filter(item => item.id !== id && item.mechanism && ports[item.mechanism.type].output === type)
        .map(item => ({ id: item.id, label: item.label })),
    };
  });
  const type = descriptor.output;
  const output = type ? {
    type,
    targets: room.links.flatMap((link, index) => link.from === id ? [{ index, id: link.to, label: label(link.to), input: link.input, factor: link.factor }] : []),
    candidates: room.entities.flatMap(item => {
      if (item.id === id || !item.mechanism) return [];
      return Object.entries(ports[item.mechanism.type].inputs ?? {})
        .filter(([name, kind]) => kind === type && !room.links.some(link => link.to === item.id && link.input === name))
        .map(([name]) => ({ value: `${item.id}/${name}`, label: name === 'in' ? item.label : `${item.label} (${name})` }));
    }),
  } : undefined;
  return { inputs, output };
}
