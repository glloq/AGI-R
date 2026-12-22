import type { Entity } from '../content/room';
import { CANVASES, defaultProjection, formatRatio, isCanvas, isProjector, PROJECTORS } from '../content/projectors';
import { surfaceHit } from '../content/tube-route';
import { localSize } from '../content/room-edit';
import { frontYaw, lookDirection } from './surveillance';

type Vec3 = readonly [number, number, number];

/** Farthest surface a projector reaches (m). */
export const PROJECTION_REACH = 15;
/** The picture floats this far in front of its surface (m), and stays this far from what stops it. */
const LIFT = 0.012;
const MARGIN = 0.04;

/** Where a projector's picture lies in the room. */
export interface ProjectedPicture {
  readonly lens: Vec3;
  readonly center: Vec3;
  readonly normal: Vec3;
  /** Right and up of the picture for a viewer facing the surface. */
  readonly right: Vec3;
  readonly up: Vec3;
  readonly width: number;
  readonly height: number;
  readonly distance: number;
  /** The entity that carries the picture. */
  readonly surface: string;
}

type Projector = Pick<Entity, 'id' | 'position' | 'size' | 'yaw' | 'angle' | 'tilt' | 'model' | 'projection'>;

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const along = (a: Vec3, b: Vec3, k: number): Vec3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const unit = (a: Vec3): Vec3 => { const length = Math.hypot(...a) || 1; return [a[0] / length, a[1] / length, a[2] / length]; };

/**
 * What a picture may lie on: the still solids of the room and the canvases. What moves (doors,
 * lifts, pushed or carried objects, platforms) is ignored: the picture never hangs in the air
 * where a door was.
 */
export const catchesPicture = (entity: Entity) => isCanvas(entity.model)
  || (entity.solid && !entity.mechanism && !entity.grippable && !entity.route && !entity.trap && !entity.tilt);

/** The world point of an entity's local offset (shares of its box, front +z). */
function pointOf(entity: Projector, share: Vec3): Vec3 {
  const size = localSize(entity);
  const angle = frontYaw(entity);
  const [x, y, z] = [share[0] * size[0], share[1] * size[1], share[2] * size[2]];
  return along(entity.position, [x * Math.cos(angle) + z * Math.sin(angle), y, -x * Math.sin(angle) + z * Math.cos(angle)], 1);
}

/**
 * The picture a projector throws: on the first surface its lens meets, flat on it and never
 * distorted (a real one corrects it too). On a canvas it fills the white area; elsewhere it takes
 * its own width, moved then shrunk so that it stays clear of the floor, the ceiling, the next
 * walls and the furniture standing in front of the surface. Undefined: nothing to catch it.
 */
export function projectedPicture(entities: Iterable<Entity>, projector: Projector): ProjectedPicture | undefined {
  if (!isProjector(projector.model)) return undefined;
  const settings = projector.projection ?? defaultProjection(projector.model);
  const surfaces = [...entities].filter(entity => entity.id !== projector.id && catchesPicture(entity));
  const lens = pointOf(projector, PROJECTORS[projector.model].lens);
  const front = frontYaw(projector);
  const hit = surfaceHit(surfaces, lens, lookDirection(front, settings.pitch * Math.PI / 180));
  if (!hit || hit.distance > PROJECTION_REACH) return undefined;
  const normal = hit.normal as Vec3;
  // On a wall the picture stands upright; on the floor its top is away from the projector, on the ceiling towards it.
  const flat = Math.abs(normal[1]) > 0.7;
  const ahead: Vec3 = [Math.sin(front), 0, Math.cos(front)];
  const wanted: Vec3 = flat ? (normal[1] > 0 ? ahead : [-ahead[0], 0, -ahead[2]]) : [0, 1, 0];
  const up = unit(along(wanted, normal, -dot(wanted, normal)));
  const right = cross(up, normal);
  const ratio = formatRatio(settings.format);
  let [width, height] = [settings.width, settings.width / ratio];
  let center: Vec3 = hit.at;
  const canvasModel: string | undefined = hit.entity.model;
  const canvas = isCanvas(canvasModel) ? CANVASES[canvasModel] : undefined;
  if (canvas && dot(normal, [Math.sin(frontYaw(hit.entity)), 0, Math.cos(frontYaw(hit.entity))]) > 0.7) {
    const size = localSize(hit.entity);
    width = Math.min(canvas.width * size[0], canvas.height * size[1] * ratio);
    height = width / ratio;
    // Its centre on the hit plane: only the height and the side come from the canvas.
    const middle = pointOf(hit.entity, [0, canvas.centre, 0]);
    center = along(middle, normal, dot([hit.at[0] - middle[0], hit.at[1] - middle[1], hit.at[2] - middle[2]], normal));
  } else {
    const from = along(hit.at, normal, 0.05);
    const room = (direction: Vec3) => Math.min(PROJECTION_REACH, surfaceHit(surfaces, from, direction)?.distance ?? Infinity) - MARGIN;
    const back = (a: Vec3): Vec3 => [-a[0], -a[1], -a[2]];
    const [r, l, u, d] = [room(right), room(back(right)), room(up), room(back(up))];
    const share = Math.max(0.05, Math.min(1, (r + l) / width, (u + d) / height));
    width *= share;
    height *= share;
    const shift = (after: number, before: number, size: number) => Math.min(after - size / 2, Math.max(size / 2 - before, 0));
    center = along(along(center, right, shift(r, l, width)), up, shift(u, d, height));
  }
  return { lens, center: along(center, normal, LIFT), normal, right, up, width, height, distance: hit.distance, surface: hit.entity.id };
}

/** Whether a projector is lit: always, unless its author asked for a command (its « lamp » mechanism, Orchestrer). */
export const projectorLit = (entity: Pick<Entity, 'id' | 'mechanism'>, active: (id: string) => boolean) => entity.mechanism?.type !== 'lamp' || active(entity.id);

/** A projector turned to a point of the room (« Viser une cible »): its angle and its tilt. */
export function aimProjector(entity: Entity, target: readonly number[]): Entity {
  if (!isProjector(entity.model)) return entity;
  // Its lens turns with it: one more pass is enough for a few millimetres.
  let aimed = entity;
  for (let pass = 0; pass < 3; pass++) {
    const lens = pointOf(aimed, PROJECTORS[entity.model].lens);
    const [x, y, z] = [target[0]! - lens[0], target[1]! - lens[1], target[2]! - lens[2]];
    const turn = Math.round(Math.atan2(x, z) * 180 / Math.PI + 360);
    // A quarter turn of the object, then its free angle (−45° to 45°); its box turns with the quarter.
    const yaw = Math.round(turn / 90) % 4 as 0 | 1 | 2 | 3;
    const angle = turn - Math.round(turn / 90) * 90;
    const pitch = Math.round(-Math.atan2(y, Math.hypot(x, z)) * 180 / Math.PI);
    const { angle: _angle, yaw: _yaw, ...rest } = aimed;
    void _angle;
    void _yaw;
    const [w, h, d] = localSize(aimed);
    aimed = { ...rest, size: yaw % 2 ? [d, h, w] : [w, h, d], ...(yaw ? { yaw } : {}), ...(angle ? { angle } : {}), projection: { ...defaultProjection(entity.model), ...entity.projection, pitch: Math.max(-90, Math.min(90, pitch)) } } as Entity;
  }
  return aimed;
}
