import type { Group, Vector3Tuple } from 'three';
import type { RobotModeId } from '../content/robot-modes';
import type { SuspensionPose } from '../runtime/suspension';
import type { MoodPose } from '../runtime/robot-mood';

/**
 * What the view asks of the drawn R-01, whichever model draws it: the procedural low-poly robot
 * (robot-lowpoly.ts, on screen at the first frame) or the beta model from Blender (robot-beta.ts,
 * loaded after it). The view calls these in this order at each image: `setPose`, `update`,
 * `crouch`, `holdObject`, then `express`, `closeEyes`, `mode`/`fold` and `pointHead`.
 */
export interface RobotRig {
  readonly group: Group;
  readonly triangles: number;
  setPose(pose: SuspensionPose): void;
  crouch(seconds: number): void;
  express(mood: Pick<MoodPose, 'lift' | 'pitch' | 'roll' | 'shift' | 'tracks'>): void;
  closeEyes(closed: number): void;
  fold(folded: boolean): void;
  /** The robot mode, for a model that changes shape with it (the low-poly one only folds its head). */
  mode?(mode: RobotModeId): void;
  /** True while the model moves by itself (a change of mode under way): the view draws again. */
  readonly moving?: boolean;
  pointHead(lift: number, yaw: number, pitch: number, roll?: number): void;
  holdObject(held: boolean): void;
  /** The LED behind the head lit or not (lot ROBOT: it blinks while the lamp overheated). */
  warn?(lit: boolean): void;
  /** The head taps a control (lot ACTIONS-1), `taps` times for a code, turned `yaw` towards it. */
  strike?(taps: number, yaw?: number): void;
  /** A trainee's cardboard box over the arms, which are not drawn (lot ROBOT-3). */
  trainee?(on: boolean): void;
  update(position: Vector3Tuple, heading: number, spin?: number): void;
  outline(points?: number[]): number[];
  readonly beltPhases: readonly number[];
  dispose(): void;
}
