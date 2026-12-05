import type { Entity } from '../content/room';
import { isSlope } from './terrain';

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
  /** Solids that keep the camera out (`mesh.camera` not false). */
  readonly camera: readonly Entity[];
  /** Solids that stop light: beams, photo projections, sight lines, lamps (`mesh.optics` not false). */
  readonly opaque: readonly Entity[];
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
  for (const body of bodies) {
    if (isSlope(body)) {
      slopes.push(body);
      ground.push(body);
    }
    if (!body.solid) continue;
    if (collidesWithRobot(body)) {
      robot.push(body);
      ground.push(body);
    }
    if (keepsCameraOut(body)) camera.push(body);
    if (stopsLight(body)) opaque.push(body);
  }
  return { robot, ground, slopes, camera, opaque };
}
