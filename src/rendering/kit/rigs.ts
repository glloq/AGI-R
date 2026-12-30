import type { BufferGeometry, Matrix4, Object3D } from 'three';
import type { Fitting } from '../../content/fitting-place';
import type { Life } from '../../content/character-life';
import type { ClerkPhase } from '../../content/clerk';
import type { ClerkGesture } from '../../content/clerk-gestures';
import type { CompanionGesture } from '../../content/companion';
import type { ZPetGesture } from '../../content/z-pet';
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
  /** Lot CLERK-2: puts joint `id` (content/kit-joints.ts) at a share of its travel, until {@link KitRig.release}. */
  pose?(id: string, share: number): void;
  release?(id: string): void;
  dispose(): void;
}

export interface AskedGesture { readonly id: CompanionGesture; readonly seconds: number; readonly lasts: number; /** -1: as in a mirror, to its left. */ readonly side?: 1 | -1 | undefined }

/** What a machine of a production line is doing (lot USINE-1, docs/161). */
export interface RigWork {
  /** Share of its work done, 0 to 1; undefined while it has no piece. */
  readonly share?: number | undefined;
  /** It runs (its input), or its hatch is open (a source). */
  readonly on: boolean;
  /** Where the hand of an arm is, in the room. */
  readonly hand?: Readonly<Vec3> | undefined;
  /** What CLERK does at its counter, what its display says, where R-01 is in the room; far from the camera, or out of its sight. */
  readonly clerk?: {
    readonly phase: ClerkPhase; readonly seconds: number; readonly text: string; readonly robot: readonly number[]; readonly far: boolean; readonly hidden: boolean;
    /** The gesture asked of it, how long it has been at it (CLERK-2); where the exit it opened is; the Lab shows it at rest: no way between two poses. */
    readonly gesture?: { readonly id: ClerkGesture; readonly seconds: number } | undefined; readonly exit?: readonly number[] | undefined; readonly still?: boolean;
  };
  /** A quadruped that minds R-01 (lot CHIEN-1): whether its head stays on it, where it is in the room, the gesture asked, how long it has been at it and lasts. */
  readonly companion?: { readonly life?: Life | undefined; readonly watch: boolean; readonly robot: readonly number[]; readonly gesture?: AskedGesture | undefined } | undefined;
  /** What a Z-PET does (docs/199): awake or not, R-01 within its sight or not, its gesture; the rest as for CLERK. */
  readonly pet?: {
    /** How far aside its eyes go (°); absent: as far as they are made to. */
    readonly reach?: number | undefined;
    readonly awake: boolean; readonly near: boolean; readonly gesture?: { readonly id: ZPetGesture; readonly seconds: number } | undefined;
    readonly robot: readonly number[]; readonly far: boolean; readonly hidden: boolean; readonly still?: boolean;
  };
  /** The number it shows (a counter). */
  readonly value?: number;
}

/** A model made in Meshs drawn in place of the kit's (lot CLERK-3): where it stands in its object, its parts. */
export interface KitModel {
  readonly matrix: Matrix4;
  /** Its clips that go round and round. */
  readonly loops?: readonly string[];
  /** What `matrix` places. */
  readonly body: Object3D;
  readonly parts: readonly { readonly id: string; readonly travel: number; readonly min?: number | undefined; readonly rest?: number | undefined }[];
  pose(id: string, share: number): void;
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
  /** How far its joints may go (docs/238). */
  readonly limits?: Readonly<Record<string, readonly [number, number]>> | undefined;
  /** What it moves instead of drawing its own body; its geometry is then what the game adds to it. */
  readonly model?: KitModel | undefined;
}

export const kitRigs: Partial<Record<string, (spec: KitRigSpec) => KitRig>> = {};
