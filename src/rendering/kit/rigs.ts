import type { BufferGeometry, Object3D } from 'three';
import type { Vec3 } from './mesher';

/**
 * Moving parts of the kit's mobile robots (lot ROBOTS-1, docs/133): wheels, legs, propellers. One
 * geometry per robot, its parts posed by the processor in the same vertices, so that a robot stays
 * one draw call (two with its outline) whatever the number of its parts. Empty until the decor lot
 * that holds them is loaded: the game downloads none in a level without a robot.
 */
export interface KitRig {
  /** Drawn in place of the still body. Freed with {@link KitRig.dispose}. */
  readonly geometry: BufferGeometry;
  /**
   * Poses the parts from the way the drawn object went since the last picture; true when the
   * picture changes. `seconds`: the world's clock.
   */
  update(object: Object3D, seconds: number): boolean;
  dispose(): void;
}

export interface KitRigSpec {
  readonly size: Vec3;
  readonly color: string;
  /** Height at which it was placed (its centre), and whether it starts by taking off from there. */
  readonly home: number;
  readonly takesOff: boolean;
}

export const kitRigs: Partial<Record<string, (spec: KitRigSpec) => KitRig>> = {};
