import type { Entity } from '../content/room';
import { isSlantRoof, isSlantSlab, roofGround, slantSlices } from '../content/slant-bodies';
import { isSlope, OPEN_UNDERSIDE } from './terrain';

/**
 * What each subsystem of the simulation tests, by layer (ADR 0079). Built once per room from its
 * collision bodies (`collisionBodies`): the lists hold the same body objects, so a door, a lift or
 * a pushed block is found where it is now. A purely visual entity (not solid) is in none of them:
 * no collider, no test. Rebuilt with the world, i.e. only when the room changes.
 */
export interface MeshRegistry {
  /** Solids the robot hits and climbs onto (`mesh.robot` not false). */
  readonly robot: readonly Entity[];
  /** What the robot may stand on: those solids and the walking slopes (ramps, stairs). */
  readonly ground: readonly Entity[];
  /** Walking slopes only. */
  readonly slopes: readonly Entity[];
  /**
   * Solids that keep the camera out (`mesh.camera` not false), and the volume under each ramp or
   * stairs as a few steps of boxes (greg 2026-12-11: the camera went through the storey stairs).
   */
  readonly camera: readonly Entity[];
  /** Solids that stop light: beams, photo projections, sight lines, lamps (`mesh.optics` not false). */
  readonly opaque: readonly Entity[];
  /**
   * The same ground and slopes with the tops of the sloping ducts (CONDUITS-31): for R-01 when it
   * is not in one. Absent: no such duct in the room.
   */
  readonly outside?: { readonly roofs: readonly Entity[]; readonly ground: readonly Entity[]; readonly slopes: readonly Entity[] };
}

/** Layer of a line-of-sight test: the robot's reach, the camera, or light. */
export type SightLayer = 'robot' | 'camera' | 'opaque';

export const collidesWithRobot = (entity: Pick<Entity, 'solid' | 'mesh'>) => entity.solid && entity.mesh?.robot !== false;
export const keepsCameraOut = (entity: Pick<Entity, 'solid' | 'mesh'>) => entity.solid && entity.mesh?.camera !== false;
export const stopsLight = (entity: Pick<Entity, 'solid' | 'mesh'>) => entity.solid && entity.mesh?.optics !== false;

export function meshRegistry(bodies: readonly Entity[]): MeshRegistry {
  const robot: Entity[] = [];
  const ground: Entity[] = [];
  const slopes: Entity[] = [];
  const camera: Entity[] = [];
  const opaque: Entity[] = [];
  const roofs: Entity[] = [];
  for (const body of bodies) {
    // A deck on jacks (docs/195): its edge stops R-01 while it is over a step, as the side of a ramp does.
    if (body.jacks) {
      slopes.push(body);
      ground.push(body);
      continue;
    }
    if (isSlope(body)) {
      slopes.push(body);
      ground.push(body);
      if (body.mesh?.camera !== false) camera.push(...slopeCameraBoxes(body));
    }
    if (isSlantRoof(body)) {
      roofs.push(...roofGround(body));
      if (body.mesh?.camera !== false) camera.push(...roofCameraBoxes(body));
    }
    // Under it, R-01 bumps its head; the plate inside carries it above.
    if (isSlantSlab(body)) robot.push(...slantSlices(body, true).map((box, index) => ({ ...body, ...box, id: `${body.id}#under-${index}`, solid: true, shear: undefined, surface: undefined }) as Entity));
    if (!body.solid) continue;
    if (collidesWithRobot(body)) {
      robot.push(body);
      ground.push(body);
    }
    if (keepsCameraOut(body)) camera.push(body);
    if (stopsLight(body)) opaque.push(body);
  }
  return { robot, ground, slopes, camera, opaque, ...(roofs.length ? { outside: { roofs, ground: [...ground, ...roofs], slopes: [...slopes, ...roofs.filter(isSlope)] } } : {}) };
}

/** Length of run of each camera box over a sloping roof (m), and the thickness the roof has there at least. */
const ROOF_STEP = { run: 0.15, thick: 0.05 } as const;

/**
 * The sloping roof of a duct, for the camera (CONDUITS-25, greg 2026-12-29: it went out through it):
 * R-01 is not stopped by it (its ramp carries it), so it is no solid. A staircase of boxes over its
 * underside, each thick enough to reach the next.
 */
export function roofCameraBoxes(entity: Entity): Entity[] {
  const { shear } = entity;
  if (!shear) return [];
  const axis = shear.axis === 'x' ? 0 : 2;
  const run = entity.size[axis];
  const count = Math.max(1, Math.min(40, Math.ceil(run / ROOF_STEP.run - 1e-9)));
  const knots: readonly (readonly [number, number])[] = [[0, 0], ...(shear.bends?.bottom ?? []), [1, 1]];
  const foot = entity.position[1] - entity.size[1] / 2 + Math.max(0, -shear.rise);
  const under = (at: number) => {
    const next = Math.max(1, knots.findIndex(knot => knot[0] >= at - 1e-9));
    const [a, b] = [knots[next - 1]!, knots[next]!];
    return foot + shear.rise * (a[1] + (b[1] - a[1]) * (at - a[0]) / Math.max(1e-9, b[0] - a[0]));
  };
  return Array.from({ length: count }, (_, index) => {
    const [from, to] = [under(index / count), under((index + 1) / count)];
    const position = [...entity.position] as [number, number, number];
    const size = [...entity.size] as [number, number, number];
    position[axis] = entity.position[axis] - run / 2 + run * (index + 0.5) / count;
    size[axis] = run / count;
    size[1] = Math.abs(to - from) + ROOF_STEP.thick;
    position[1] = Math.max(from, to) + size[1] / 2;
    return { ...entity, id: `${entity.id}#camera-${index}`, solid: true, position, size, shear: undefined, surface: undefined, colliders: undefined } as Entity;
  });
}

/** Length of run of each camera box under a slope (m): the camera may dip this much less its rise into a step. */
const CAMERA_STEP = 0.4;

/**
 * The volume under a ramp or stairs, for the camera: a staircase of boxes under its surface line
 * (each as high as the surface at its low edge), from the floor or, open underneath (ES-1), from
 * its sloped underside. Static boxes of their own (`#camera-N`), tested like any solid.
 */
export function slopeCameraBoxes(entity: Entity): Entity[] {
  if (!entity.slope) return [];
  const axis = entity.slope[1] === 'x' ? 0 : 2;
  const rising = entity.slope[0] === '+' ? 1 : -1;
  const run = entity.size[axis];
  const h = entity.size[1];
  const count = Math.max(1, Math.min(16, Math.ceil(run / CAMERA_STEP - 1e-9)));
  const bottom = entity.position[1] - h / 2;
  const boxes: Entity[] = [];
  for (let index = 1; index < count; index++) {
    const [t0, t1] = [index / count, (index + 1) / count];
    const top = bottom + t0 * h;
    const low = entity.open ? bottom + Math.max(0, t1 * h - OPEN_UNDERSIDE) : bottom;
    if (top - low < 0.02) continue;
    // Along the slope, from t0 to t1 of its run starting at its low end.
    const start = entity.position[axis] - rising * run / 2;
    const middle = start + rising * run * (t0 + t1) / 2;
    const position = [...entity.position] as [number, number, number];
    const size = [...entity.size] as [number, number, number];
    position[axis] = middle;
    size[axis] = run / count;
    position[1] = (top + low) / 2;
    size[1] = top - low;
    boxes.push({ ...entity, id: `${entity.id}#camera-${index}`, solid: true, position, size, mechanism: undefined, colliders: undefined } as Entity);
  }
  return boxes;
}
