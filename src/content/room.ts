import { z } from 'zod';
import { kitAssetFits, kitAssetIds } from './asset-kit';

const id = z.string().regex(/^[a-z][a-z0-9-]{0,63}$/);
const coordinate = z.number().min(-100).max(100);
const position = z.tuple([coordinate, coordinate, coordinate]);
const dimension = z.number().positive().max(100);

export const sequencePorts = ['a', 'b', 'c'] as const;

export const spectrum = z.enum(['red', 'green', 'blue', 'cyan', 'magenta', 'yellow', 'white']);

const mechanisms = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('switch'), initial: z.boolean() }),
  z.strictObject({ type: z.literal('exit'), locked: z.boolean().default(false) }),
  z.strictObject({ type: z.literal('door'), travel: position }),
  z.strictObject({ type: z.literal('slider'), travel: position, radians: z.number().positive().max(100), blocksLight: z.boolean().default(false) }),
  z.strictObject({
    type: z.literal('terminal'), prompt: z.string().min(1).max(240),
    answers: z.array(z.string().trim().min(1).max(80)).min(1).max(12),
    hint: z.string().min(1).max(240).optional(),
  }),
  z.strictObject({ type: z.literal('boolean-select') }),
  z.strictObject({ type: z.literal('angle-select') }),
  z.strictObject({ type: z.literal('lamp') }),
  z.strictObject({ type: z.literal('photo-clue'), code: id }),
  z.strictObject({
    type: z.literal('photo-reader'), code: id,
    cipher: z.strictObject({
      glyph: z.enum(['4', '7']),
      target: z.number().min(-7).max(7),
      tolerance: z.number().positive().max(Math.PI / 2),
    }).optional(),
    moire: z.strictObject({
      target: z.number().min(-7).max(7),
      tolerance: z.number().positive().max(Math.PI / 2),
    }).optional(),
  }),
  z.strictObject({ type: z.literal('item') }),
  z.strictObject({ type: z.literal('socket'), item: id }),
  z.strictObject({ type: z.literal('not') }),
  z.strictObject({ type: z.literal('and') }),
  z.strictObject({ type: z.literal('or') }),
  z.strictObject({ type: z.literal('xor') }),
  z.strictObject({ type: z.literal('angle-sum') }),
  z.strictObject({ type: z.literal('angle-window'), target: z.number().min(-100).max(100), tolerance: z.number().positive().max(Math.PI) }),
  z.strictObject({ type: z.literal('plate') }),
  z.strictObject({ type: z.literal('push-block'), weight: z.number().positive().max(100) }),
  z.strictObject({ type: z.literal('weight-plate'), threshold: z.number().positive().max(1000) }),
  z.strictObject({
    type: z.literal('facing-sensor'), range: z.number().positive().max(20),
    halfAngle: z.number().positive().max(Math.PI / 2),
  }),
  z.strictObject({ type: z.literal('signal-timer'), seconds: z.number().min(0.1).max(120) }),
  z.strictObject({ type: z.literal('latch'), initial: z.boolean().default(false) }),
  z.strictObject({ type: z.literal('tick-delay'), initial: z.boolean().default(false) }),
  z.strictObject({ type: z.literal('sequence'), steps: z.array(z.enum(sequencePorts)).min(2).max(16) }),
  z.strictObject({ type: z.literal('counter'), presses: z.int().min(2).max(32) }),
  z.strictObject({ type: z.literal('timed-button'), seconds: z.number().min(0.1).max(120) }),
  z.strictObject({ type: z.literal('projector'), radians: z.number().min(-7).max(7), elevation: z.number().min(-Math.PI / 2).max(Math.PI / 2).optional(), range: dimension, controlled: z.boolean().default(false) }),
  z.strictObject({ type: z.literal('receiver'), spectrum: spectrum.optional() }),
  z.strictObject({
    type: z.literal('optical-filter'), spectrum,
    controlled: z.boolean().default(false),
  }),
  z.strictObject({ type: z.literal('threshold'), radians: z.number().min(-100).max(100) }),
  z.strictObject({
    type: z.literal('crank'), axis: z.enum(['x', 'y', 'z']),
    stops: z.int().min(2).max(32),
  }),
  z.strictObject({
    type: z.literal('lever'), axis: z.enum(['x', 'y', 'z']),
    detents: z.array(z.number().min(-Math.PI).max(Math.PI)).min(2).max(12)
      .refine(values => values.every((value, i) => i === 0 || value > values[i - 1]!), 'Crans strictement croissants requis.'),
  }),
  z.strictObject({
    type: z.literal('gear'), axis: z.enum(['x', 'y', 'z']),
    ratio: z.number().min(-16).max(16).refine(value => value !== 0),
    phase: z.number().min(-Math.PI).max(Math.PI).default(0),
  }),
  z.strictObject({ type: z.literal('mirror'), axis: z.enum(['x', 'y', 'z']) }),
]);

export type Mechanism = z.infer<typeof mechanisms>;
type MechanismType = Mechanism['type'];
type SignalType = 'boolean' | 'angle';
type Ports = { inputs?: Readonly<Record<string, SignalType>>; output?: SignalType; interactive?: boolean; delayed?: boolean };
const booleanPair = { a: 'boolean', b: 'boolean' } as const;
export const ports: Record<MechanismType, Ports> = {
  switch: { output: 'boolean', interactive: true },
  exit: { inputs: { in: 'boolean' }, interactive: true },
  slider: { inputs: { in: 'angle' } },
  terminal: { output: 'boolean', interactive: true },
  'boolean-select': { inputs: { ...booleanPair, select: 'boolean' }, output: 'boolean' },
  'angle-select': { inputs: { a: 'angle', b: 'angle', select: 'boolean' }, output: 'angle' },
  door: { inputs: { in: 'boolean' } },
  'photo-clue': {},
  'photo-reader': { inputs: { angle: 'angle' }, output: 'boolean' },
  lamp: { inputs: { in: 'boolean' } },
  lever: { output: 'angle', interactive: true },
  gear: { inputs: { in: 'angle' }, output: 'angle' },
  crank: { output: 'angle', interactive: true },
  mirror: { inputs: { in: 'angle' } },
  item: { interactive: true },
  socket: { output: 'boolean', interactive: true },
  projector: { inputs: { in: 'boolean' } },
  'optical-filter': { inputs: { in: 'boolean' } },
  receiver: { output: 'boolean' },
  not: { inputs: { in: 'boolean' }, output: 'boolean' },
  threshold: { inputs: { in: 'angle' }, output: 'boolean' },
  and: { inputs: booleanPair, output: 'boolean' },
  or: { inputs: booleanPair, output: 'boolean' },
  xor: { inputs: booleanPair, output: 'boolean' },
  'angle-sum': { inputs: { a: 'angle', b: 'angle' }, output: 'angle' },
  'angle-window': { inputs: { in: 'angle' }, output: 'boolean' },
  'signal-timer': { inputs: { in: 'boolean' }, output: 'boolean', delayed: true },
  latch: { inputs: { set: 'boolean', reset: 'boolean' }, output: 'boolean', delayed: true },
  'tick-delay': { inputs: { in: 'boolean' }, output: 'boolean', delayed: true },
  sequence: { inputs: { ...booleanPair, c: 'boolean', reset: 'boolean' }, output: 'boolean' },
  plate: { output: 'boolean' },
  'push-block': { interactive: true },
  'weight-plate': { output: 'boolean' },
  'facing-sensor': { output: 'boolean' },
  counter: { output: 'boolean', interactive: true },
  'timed-button': { output: 'boolean', interactive: true },
};

export function signalOrder(
  entities: readonly { id: string; mechanism?: Mechanism }[],
  links: readonly { from: string; to: string }[],
) {
  const delayed = new Set(entities.filter(({ mechanism }) => mechanism && ports[mechanism.type].delayed).map(({ id }) => id));
  const incoming = new Map<string, string[]>();
  for (const { from, to } of links) {
    if (delayed.has(to)) continue;
    const predecessors = incoming.get(to);
    if (predecessors) predecessors.push(from);
    else incoming.set(to, [from]);
  }
  const ordered: string[] = [];
  const active = new Set<string>();
  const visited = new Set<string>();
  function visit(id: string): boolean {
    if (active.has(id)) return false;
    if (visited.has(id)) return true;
    active.add(id);
    if (incoming.get(id)?.some(predecessor => !visit(predecessor))) return false;
    active.delete(id);
    visited.add(id);
    ordered.push(id);
    return true;
  }
  for (const { id } of entities) if (!visit(id)) return null;
  return ordered;
}

export const ROOM_SCHEMA_VERSION = 2;

/**
 * Explicit, pure migrations to the current document version. v1 → v2 adds the optional `model`
 * (low-poly kit asset) and `castShadow` fields. v1 had no way to say that a ceiling must not
 * shadow the room, so thin horizontal slabs whose underside is at least 1.8 m high stop casting.
 */
export function migrateRoom(input: unknown): unknown {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return input;
  const document = input as Record<string, unknown>;
  if (document.schemaVersion !== 1) return input;
  const entities = Array.isArray(document.entities) ? document.entities.map((entity: unknown) => {
    if (!entity || typeof entity !== 'object') return entity;
    const { position, size, solid } = entity as { position?: unknown; size?: unknown; solid?: unknown };
    if (!solid || !Array.isArray(position) || !Array.isArray(size)) return entity;
    const [width, height, depth] = size as number[];
    const ceiling = typeof height === 'number' && height <= 0.25 && Math.min(Number(width), Number(depth)) >= 1.5 &&
      Number(position[1]) - height / 2 >= 1.8;
    return ceiling ? { ...entity, castShadow: false } : entity;
  }) : document.entities;
  return { ...document, schemaVersion: 2, entities };
}

/** Current document schema (v2), without migration: used for exports and JSON Schema. */
export const roomDocumentSchema = z.strictObject({
  schemaVersion: z.literal(ROOM_SCHEMA_VERSION),
  id,
  title: z.string().min(1).max(80),
  spawn: position,
  entities: z.array(z.strictObject({
    id,
    label: z.string().min(1).max(80),
    position,
    size: z.tuple([dimension, dimension, dimension]),
    color: z.string().regex(/^#[0-9a-f]{6}$/i),
    solid: z.boolean(),
    grippable: z.literal(true).optional(),
    finish: z.literal('industrial-wall').optional(),
    model: z.enum(kitAssetIds).optional(),
    castShadow: z.boolean().optional(),
    mechanism: mechanisms.optional(),
  })).max(150),
  links: z.array(z.strictObject({
    from: id, to: id, input: id.default('in'), factor: z.number().min(-16).max(16).optional(),
  })).max(150),
}).superRefine((room, context) => {
  const entities = new Map(room.entities.map(entity => [entity.id, entity]));
  if (entities.size !== room.entities.length) {
    context.addIssue({ code: 'custom', path: ['entities'], message: 'Identifiants dupliqués.' });
  }
  const inputs = new Set<string>();
  room.links.forEach(({ from, to, input: name, factor }, index) => {
    const source = entities.get(from)?.mechanism?.type;
    const target = entities.get(to)?.mechanism?.type;
    const output = source && ports[source].output;
    const targetPorts = target && ports[target].inputs;
    const input = targetPorts && Object.hasOwn(targetPorts, name) ? targetPorts[name] : undefined;
    const key = `${to}.${name}`;
    if (!output || output !== input || (factor !== undefined && output !== 'angle') || inputs.has(key)) {
      context.addIssue({ code: 'custom', path: ['links', index], message: 'Ports incompatibles ou entrée déjà connectée.' });
    }
    inputs.add(key);
  });
  const opticalControls = room.entities.filter(({ mechanism, solid }) =>
    mechanism?.type === 'mirror' ||
    ((mechanism?.type === 'projector' || mechanism?.type === 'optical-filter') && mechanism.controlled) ||
    (mechanism?.type === 'slider' && solid && mechanism.blocksLight),
  );
  const opticalDependencies = room.entities.flatMap(({ id, mechanism }) =>
    mechanism?.type === 'receiver' ? opticalControls.map(control => ({ from: control.id, to: id })) : [],
  );
  if (!signalOrder(room.entities, [...room.links, ...opticalDependencies])) {
    context.addIssue({ code: 'custom', path: ['links'], message: 'Cycle combinatoire interdit.' });
  }
  const assigned = new Set<string>();
  room.entities.forEach(({ mechanism, solid, grippable, size, model }, index) => {
    if (model && !kitAssetFits(model, mechanism?.type)) {
      context.addIssue({ code: 'custom', path: ['entities', index, 'model'], message: 'Modèle du kit incompatible avec ce mécanisme.' });
    }
    if (grippable && (solid || Math.max(...size) > 0.24 ||
        (mechanism && (mechanism.type !== 'mirror' || mechanism.axis !== 'y')))) {
      context.addIssue({ code: 'custom', path: ['entities', index, 'grippable'],
        message: 'La pince accepte les accessoires non solides et les miroirs Y de 24 cm maximum.' });
    }
    if ((mechanism?.type === 'plate' || mechanism?.type === 'weight-plate') && solid) {
      context.addIssue({ code: 'custom', path: ['entities', index], message: 'Une plaque doit laisser le robot entrer.' });
    }
    if ((mechanism?.type === 'photo-clue' || mechanism?.type === 'photo-reader') && !solid) {
      context.addIssue({ code: 'custom', path: ['entities', index], message: 'Une surface photo doit être solide.' });
    }
    if ((mechanism?.type === 'lever' || mechanism?.type === 'gear') && solid) {
      context.addIssue({ code: 'custom', path: ['entities', index], message: 'Utiliser un support fixe séparé pour la collision de ces pièces rotatives.' });
    }
    if (mechanism?.type === 'push-block' && !solid) {
      context.addIssue({ code: 'custom', path: ['entities', index], message: 'Un bloc poussable doit posséder une collision.' });
    }
    if (mechanism?.type === 'item' && solid) {
      context.addIssue({ code: 'custom', path: ['entities', index], message: 'Un objet transportable ne peut pas être solide.' });
    }
    if (mechanism?.type !== 'socket') return;
    if (entities.get(mechanism.item)?.mechanism?.type !== 'item' || assigned.has(mechanism.item)) {
      context.addIssue({ code: 'custom', path: ['entities', index], message: 'Objet de socket absent ou déjà assigné.' });
    }
    assigned.add(mechanism.item);
  });
});

/** Accepts every supported version and returns the current one. */
export const roomSchema = z.preprocess(migrateRoom, roomDocumentSchema);

export type Room = z.infer<typeof roomDocumentSchema>;
export type Entity = Room['entities'][number];
