import type { HandGesture } from '../content/hand-traits';
import { Group, type Object3D, type Vector3Tuple } from 'three';
import type { RobotModeId } from '../content/robot-modes';
import type { SuspensionPose } from '../runtime/suspension';
import type { MoodPose } from '../runtime/robot-mood';
import type { HeldBy } from '../runtime/robot';

/**
 * What the view asks of the drawn R-01, whichever model draws it: the procedural low-poly robot
 * (robot-lowpoly.ts, the spare shown only if the other cannot be had) or the beta model from Blender (robot-beta.ts,
 * loaded on demand). The view calls these in this order at each image: `setPose`, `update`,
 * `crouch`, `holdObject`, then `express`, `closeEyes`, `mode`/`fold` and `pointHead`.
 */
/**
 * What the arms do with a thing the robot carries (RIG-11). `by`: the hand, or hands, the game
 * holds it with (lot MAINS-1): the model shows that choice, it no longer makes it. `id` tells the
 * things of the two hands apart (MAINS-2).
 */
export interface GripEvent { kind: 'take' | 'put'; id?: string; at: Vector3Tuple; size: Vector3Tuple; by: HeldBy; /** Carried just off the floor, knees bent (MAINS-4). */ heavy?: boolean; /** A block dragged on the floor (MAINS-5): the hands go on it and stay; `at` is its centre, `size` its box as R-01 faces it. */ drag?: boolean; /** Put down, it is thrown (MAINS-8): the arms swing after it. */ thrown?: boolean }

/** A hand on a control (MAINS-6): where it touches it, in the world. */
export interface UseEvent { readonly gesture: HandGesture; readonly at: Vector3Tuple; /** Both hands (MAINS-7), this far apart (m). */ readonly apart?: number }

/** A gesture of the straitjacket to draw; `rest`: how high it comes to lie once let go (m), 0: it falls and is gone. */
export interface JacketDrawn { readonly mode: 'tug' | 'take' | 'drop'; readonly key: string; readonly hard?: boolean; readonly rest?: number; readonly into?: readonly [number, number] }

export interface RobotRig {
  readonly group: Group;
  readonly triangles: number;
  setPose(pose: SuspensionPose): void;
  crouch(seconds: number): void;
  express(mood: Pick<MoodPose, 'lift' | 'pitch' | 'roll' | 'shift' | 'tracks' | 'stagger' | 'arms' | 'legs' | 'standing'>): void;
  closeEyes(closed: number): void;
  fold(folded: boolean): void;
  /** The robot mode, for a model that changes shape with it (the low-poly one only folds its head). */
  mode?(mode: RobotModeId): void;
  /** Takes its asked pose at once: a change of mode, or a straitjacket flying off, is not shown (the Lab's settings). */
  settle?(): void;
  /** True while the model moves by itself (a change of mode under way): the view draws again. */
  readonly moving?: boolean;
  pointHead(lift: number, yaw: number, pitch: number, roll?: number): void;
  /** RIG-18: the human flight the humanoid walks on (undefined: none), asked before `setPose`. */
  climb?(flight: { riser: number; tread: number; steps: number } | undefined, along?: number, height?: number, weight?: number, down?: boolean): boolean;
  /** On a leaning deck (docs/195): how much it raises R-01's nose and its right side (rad), which its body makes up for. */
  balance?(pitch: number, roll: number): void;
  /** RIG-18: the legs of that gait, asked last in the image. */
  walkLegs?(): void;
  /** RIG-12: the arms out, or stowed along the hull (asked at each image, before `grip`); `seconds`: in that time, 0 at once. */
  deploy?(out: boolean, seconds?: number): void;
  /** RIG-13: a small movement of the arms is due at rest: a still picture has to be drawn again. */
  restless?(calm: boolean): boolean;
  holdObject(held: boolean): void;
  /** RIG-11: the arms take a thing where it lay, or put it down where it goes (world, its size). */
  grip?(event: GripEvent): void;
  /** MAINS-6: a free hand works a control, touching it half a second later; false: none can (folded, both hold something, behind). */
  operate?(event: UseEvent): boolean;
  /** G is held on that thing (MAINS-8): the arms wind up to throw it; nothing: they are let go. Called at each image. */
  cock?(id: string | undefined): void;
  /** Where the carried thing is drawn now (world); nothing: where the game puts it. */
  /** Where a hand is drawn (world), for the editor's « Poser » (docs/202). */
  handAt?(side: 'L' | 'R'): Vector3Tuple | undefined;
  heldPoint?(id?: string): Vector3Tuple | undefined;
  /** The LED behind the head lit or not (lot ROBOT: it blinks while the lamp overheated). */
  warn?(lit: boolean): void;
  /** The part that turns with the head (−Z ahead) and the middle of its right side: the laser's hatch goes there (docs/165). */
  readonly headSide?: { readonly node: Object3D; readonly at: Vector3Tuple };
  /** The charge left, 0 to 1, on the battery cells of the hull (1 without battery rule). */
  battery?(level: number): void;
  /** The head taps a control (lot ACTIONS-1), `taps` times for a code, turned `yaw` towards it; `at`: the place it touches (world, TETE-1). */
  strike?(taps: number, yaw?: number, at?: Vector3Tuple): void;
  /** A trainee's straitjacket over the arms, which are not drawn (lots ROBOT-3, ROBOT-3b). */
  trainee?(on: boolean): void;
  /** The straitjacket is there and drawn (it is fetched the first time a trainee asks it). */
  readonly vestWorn?: boolean;
  /** The straitjacket is flying off (lot SORTIE-1): every frame is drawn until it is gone. */
  readonly vestFlying?: boolean;
  /** Lot SORTIE-3: the straitjacket's gesture (pulled in vain, held by `holder`, let go); `key` changes with each gesture. */
  jacketGesture?(gesture: JacketDrawn | undefined, holder: Object3D | undefined): void;
  update(position: Vector3Tuple, heading: number, spin?: number): void;
  outline(points?: number[]): number[];
  readonly beltPhases: readonly number[];
  dispose(): void;
}

/** R-01 not there yet: nothing is drawn. The spare (robot-lowpoly.ts) is fetched only when the real one cannot be had. */
export function noRobot(): RobotRig {
  const nothing = () => undefined;
  return {
    group: new Group(), triangles: 0, beltPhases: [0, 0], outline: (points = []) => points,
    setPose: nothing, crouch: nothing, express: nothing, closeEyes: nothing, fold: nothing, pointHead: nothing, holdObject: nothing, update: nothing, dispose: nothing,
  };
}
