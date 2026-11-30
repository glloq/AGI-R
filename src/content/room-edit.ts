import { ports, type Entity } from './room';
import type { Face } from './surface-materials';

type Vec3 = [number, number, number];
type Slope = NonNullable<Entity['slope']>;
type Facing = '+x' | '-x' | '+y' | '-y' | '+z' | '-z';

/** One quarter turn around +Y (three.js convention): +X goes to -Z, -Z to -X, -X to +Z, +Z to +X. */
const turnFacing: Record<Facing, Facing> = { '+x': '-z', '-z': '-x', '-x': '+z', '+z': '+x', '+y': '+y', '-y': '-y' };
const turnFace: Record<Face, Face> = { east: 'north', north: 'west', west: 'south', south: 'east', top: 'top', bottom: 'bottom' };

const wrapAngle = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
const rotateVector = ([x, y, z]: Vec3): Vec3 => [z, y, -x];

/**
 * Rotates an entity by `quarters` quarter turns around Y. Its collision box stays axis-aligned and
 * exact: width and depth are swapped, every direction stored in world space turns with it, and
 * `yaw` keeps the visual orientation. Four turns give back the original entity.
 */
export function rotateEntity(entity: Entity, quarters: number): Entity {
  let next: Entity = structuredClone(entity);
  const steps = ((quarters % 4) + 4) % 4;
  for (let step = 0; step < steps; step++) next = quarterTurn(next);
  return next;
}

function quarterTurn(entity: Entity): Entity {
  const [w, h, d] = entity.size;
  const turned: Entity = { ...entity, size: [d, h, w], yaw: (((entity.yaw ?? 0) + 1) % 4) };
  if (turned.yaw === 0) delete turned.yaw;
  if (entity.slope) turned.slope = turnFacing[entity.slope] as Slope;
  if (entity.surface?.faces) {
    type Faces = NonNullable<NonNullable<Entity['surface']>['faces']>;
    const faces: Faces = {};
    for (const [face, value] of Object.entries(entity.surface.faces) as [Face, Faces[Face]][]) faces[turnFace[face]] = value;
    turned.surface = { ...entity.surface, faces };
  }
  // Collider fractions: new x = old z, new z = 1 - old x (+X turns to -Z).
  if (entity.colliders) {
    turned.colliders = entity.colliders.map(({ min, max }) => ({
      min: [min[2], min[1], 1 - max[0]], max: [max[2], max[1], 1 - min[0]],
    }));
  }
  const mechanism = entity.mechanism;
  if (!mechanism) return turned;
  switch (mechanism.type) {
    case 'door':
    case 'slider':
      turned.mechanism = { ...mechanism, travel: rotateVector(mechanism.travel) };
      break;
    case 'crank':
    case 'lever':
    case 'gear':
    case 'mirror':
      turned.mechanism = { ...mechanism, axis: mechanism.axis === 'x' ? 'z' : mechanism.axis === 'z' ? 'x' : 'y' };
      break;
    case 'projector':
      turned.mechanism = { ...mechanism, radians: wrapAngle(mechanism.radians - Math.PI / 2) };
      break;
    case 'light':
      turned.mechanism = { ...mechanism, yaw: wrapAngle(mechanism.yaw - Math.PI / 2) };
      break;
    case 'decal':
      turned.mechanism = { ...mechanism, facing: turnFacing[mechanism.facing] };
      break;
    default:
      break;
  }
  return turned;
}

/** Size of the model before its quarter-turn rotation (the world box with width/depth swapped back). */
export function localSize(entity: Pick<Entity, 'size' | 'yaw'>): Vec3 {
  const [w, h, d] = entity.size;
  return (entity.yaw ?? 0) % 2 ? [d, h, w] : [w, h, d];
}

/**
 * Quarter turns applied to the visual. Visuals already built in world space ignore it: ramps
 * (world slope), rotating parts (world axis), projectors and spot lights (world aim), markings.
 */
export function visualQuarterTurns(entity: Pick<Entity, 'yaw' | 'shape' | 'mechanism'>) {
  const type = entity.mechanism?.type;
  if (entity.shape === 'ramp' || type === 'crank' || type === 'lever' || type === 'gear' || type === 'mirror' ||
      type === 'projector' || type === 'decal' || (type === 'light' && entity.mechanism?.type === 'light' && entity.mechanism.style === 'spot')) return 0;
  return entity.yaw ?? 0;
}

const SHELL_IDS = ['floor', 'ceiling', 'north', 'south', 'east', 'west'] as const;

/**
 * Resizes a closed room built by createClosedRoom: moves and stretches its six shell slabs to the
 * new inner size. Other entities keep their place; the caller validates the result (an object
 * left outside the walls is reported by the editor, not silently moved).
 */
export function resizeRoom<R extends { entities: Entity[] }>(room: R, size: { width: number; depth: number; height: number }): R {
  const shell = new Map(room.entities.filter(entity => (SHELL_IDS as readonly string[]).includes(entity.id)).map(entity => [entity.id, entity]));
  if (shell.size !== SHELL_IDS.length) throw new Error('Cette salle n’a pas l’enveloppe standard (sol, plafond et quatre murs) : redimensionnement impossible.');
  const t = shell.get('east')!.size[0];
  const { width: w, depth: d, height: h } = size;
  const boxes: Record<(typeof SHELL_IDS)[number], { position: Vec3; size: Vec3 }> = {
    floor: { position: [0, -t / 2, 0], size: [w + 2 * t, t, d + 2 * t] },
    ceiling: { position: [0, h + t / 2, 0], size: [w + 2 * t, t, d + 2 * t] },
    west: { position: [-(w + t) / 2, h / 2, 0], size: [t, h, d] },
    east: { position: [(w + t) / 2, h / 2, 0], size: [t, h, d] },
    north: { position: [0, h / 2, -(d + t) / 2], size: [w + 2 * t, h, t] },
    south: { position: [0, h / 2, (d + t) / 2], size: [w + 2 * t, h, t] },
  };
  return { ...room, entities: room.entities.map(entity => (SHELL_IDS as readonly string[]).includes(entity.id)
    ? { ...entity, ...boxes[entity.id as (typeof SHELL_IDS)[number]] } : entity) };
}

/** Inner size of a standard closed room, or undefined. */
export function roomSize(room: { entities: readonly Entity[] }) {
  const east = room.entities.find(entity => entity.id === 'east');
  const north = room.entities.find(entity => entity.id === 'north');
  if (!east || !north) return undefined;
  return { width: Number((2 * east.position[0] - east.size[0]).toFixed(3)), depth: Number((-2 * north.position[2] - north.size[2]).toFixed(3)), height: east.size[1] };
}

/**
 * A signal link from one entity to another, chosen like a wire drawn in the view: the first free
 * input of the destination whose type matches the source output. Returns why it is refused
 * otherwise (no output, no compatible input, all taken, same entity, already linked).
 */
export function proposeLink(room: { entities: readonly Entity[]; links: readonly { from: string; to: string; input: string }[] }, from: string, to: string):
  { link: { from: string; to: string; input: string } } | { reason: string } {
  if (from === to) return { reason: 'Choisissez un autre objet que la source.' };
  const source = room.entities.find(entity => entity.id === from);
  const target = room.entities.find(entity => entity.id === to);
  const output = source?.mechanism && ports[source.mechanism.type].output;
  if (!source || !output) return { reason: `« ${source?.label ?? from} » n’émet pas de signal.` };
  const inputs = target?.mechanism ? Object.entries(ports[target.mechanism.type].inputs ?? {}) : [];
  if (!target || !inputs.length) return { reason: `« ${target?.label ?? to} » ne reçoit pas de signal.` };
  if (room.links.some(link => link.from === from && link.to === to)) return { reason: 'Ces deux objets sont déjà reliés.' };
  const compatible = inputs.filter(([, type]) => type === output);
  if (!compatible.length) return { reason: `Signal ${output === 'angle' ? 'angulaire' : 'tout-ou-rien'} incompatible avec « ${target.label} ».` };
  const free = compatible.find(([name]) => !room.links.some(link => link.to === to && link.input === name));
  if (!free) return { reason: `Toutes les entrées compatibles de « ${target.label} » sont déjà reliées.` };
  return { link: { from, to, input: free[0] } };
}
