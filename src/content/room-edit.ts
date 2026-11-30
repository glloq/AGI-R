import type { Entity } from './room';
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
