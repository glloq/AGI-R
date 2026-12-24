import type { BufferGeometry, Object3D } from 'three';
import type { Fitting } from '../../content/fitting-place';
import type { Particles } from '../../content/machine-particles';
import type { PartShape } from '../../content/parts';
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
   * picture changes. `seconds`: the world's clock. `work`: what a machine of a production line does.
   */
  update(object: Object3D, seconds: number, work?: RigWork): boolean;
  dispose(): void;
}

/** What a machine of a production line is doing (lot USINE-1, docs/161). */
export interface RigWork {
  /** Share of its work done, 0 to 1; undefined while it has no piece. */
  readonly share?: number | undefined;
  /** It runs (its input), or its hatch is open (a source). */
  readonly on: boolean;
  /** Where the hand of an arm is, in the room. */
  readonly hand?: Readonly<Vec3> | undefined;
  /** The number it shows (a counter). */
  readonly value?: number;
}

export interface KitRigSpec {
  readonly size: Vec3;
  readonly color: string;
  /** Height at which it was placed (its centre), and whether it starts by taking off from there. */
  readonly home: number;
  readonly takesOff: boolean;
  /** The shape an arrival lets fall, shown on its front (`part-source`). */
  readonly shape?: PartShape;
  /** Its cabinet and its points to plug cables and pipes in (docs/172). */
  readonly fittings?: readonly Fitting[] | undefined;
  /** What flies out of it: how large, how many (`part-station`). */
  readonly particles?: Particles | undefined;
}

export const kitRigs: Partial<Record<string, (spec: KitRigSpec) => KitRig>> = {};
