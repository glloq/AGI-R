import type { FaceId, Mark } from '../content/console-faces';
import { facePoses, GAZE, MOUTH_ONLY, POSE_SIZE, type Pose } from '../content/face-poses';

/** Frames per second of the face animation: a retro CRT cadence chosen by greg (5), also its whole cost (docs/71 § 3). */
export const FACE_RATE = 5;
/** Seconds to slide from one expression to the next. */
export const FACE_SLIDE = 0.45;
/** Seconds of an eye blink, closing then opening: long enough to be seen at `FACE_RATE`. */
export const BLINK_LENGTH = Math.max(0.28, 2.4 / FACE_RATE);

export interface FaceFrame {
  readonly pose: Pose;
  /** Marks and symbols with their opacity (the old one fades out while the new one fades in). */
  readonly marks: readonly { readonly mark: Mark; readonly alpha: number; readonly symbol: boolean }[];
  /**
   * The expressions shown, with their weight (the old one fades out while the new one fades in):
   * painters that pose more than the 16 numbers, such as the cast's moustaches (lot IA-5), read it.
   */
  readonly faces?: readonly { readonly face: FaceId; readonly alpha: number }[];
}

const step = (seconds: number) => Math.floor(seconds * FACE_RATE);
const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (t: number) => Math.max(0, Math.min(1, t));

/**
 * Motion of one console face (lot TF-1): a pure function of the faces it was shown and the world
 * time they were shown at, never of the wall clock or of chance, so the Lab simulator, replays and
 * the game draw the same frames. The screen view (`consoleScreen`) still decides *which* face;
 * this only slides between them, blinks when the view asks for `blink`, and keeps the eyes of an
 * expression under the lip-sync mouths.
 *
 * Time is quantized to `FACE_RATE`: the key changes at most that often while something moves, and
 * not at all at rest, so a still face costs no frame.
 */
export class FaceMotion {
  private from: number[] = [...facePoses.neutral.pose];
  private target: number[] = [...facePoses.neutral.pose];
  private start = -Infinity;
  private slide = FACE_SLIDE;
  private gaze: readonly [number, number] = [0, 0];
  private face: FaceId | undefined;
  /** Last face that is an expression (not a lip-sync mouth), and the one before it: their marks. */
  private expression: FaceId | undefined;
  private former: FaceId | undefined;
  private markStart = -Infinity;
  private blinkAt = -Infinity;

  /**
   * Tells the motion which face the view shows since `seconds`; returns whether it changed. A
   * gesture step gives its own sliding time and where the eyes look.
   */
  show(face: FaceId | undefined, seconds: number, step?: { readonly slide?: number | undefined; readonly gaze?: readonly [number, number] | undefined }) {
    const gaze = step?.gaze ?? [0, 0];
    if (face === this.face && gaze[0] === this.gaze[0] && gaze[1] === this.gaze[1]) return false;
    if (face === 'blink' && this.face !== undefined) {
      // A blink is a gesture, not an expression: the eyes close and reopen on the current face.
      if (seconds - this.blinkAt >= BLINK_LENGTH) this.blinkAt = seconds;
      return false;
    }
    const first = this.face === undefined;
    const same = face === this.face;
    this.face = face;
    this.gaze = gaze;
    if (face === undefined) return true;
    const spec = facePoses[face];
    this.from = this.pose(seconds);
    this.target = [...this.target];
    if (spec.mouthOnly) for (const index of MOUTH_ONLY) this.target[index] = spec.pose[index];
    else for (let index = 0; index < POSE_SIZE; index++) this.target[index] = spec.pose[index]!;
    this.target[GAZE[0]] = gaze[0];
    this.target[GAZE[1]] = gaze[1];
    // The first face of a screen appears at once (after the boot logo), the next ones slide.
    this.start = first ? -Infinity : seconds;
    this.slide = Math.max(0.05, step?.slide ?? FACE_SLIDE);
    if (!spec.mouthOnly && !same) {
      this.former = first ? undefined : this.expression;
      this.expression = face;
      this.markStart = first ? -Infinity : seconds;
    }
    return true;
  }

  /** Whether the face still moves at `seconds` (a slide or a blink running). */
  moving(seconds: number) {
    return seconds - this.start < this.slide || seconds - this.blinkAt < BLINK_LENGTH;
  }

  /**
   * Part of the frame signature: empty at rest, the animation step while moving. `show` must be
   * called first with the face of the same view.
   */
  key(seconds: number) {
    if (!this.moving(seconds)) return '';
    return `${step(seconds - this.start)}.${step(seconds - this.blinkAt)}`;
  }

  /** The frame to draw at `seconds`, quantized to the animation step. */
  frame(seconds: number): FaceFrame {
    // Steps are counted from the start of each movement, so every slide and blink shows the same
    // frames whatever the moment it starts: the first step already moves, the blink closes mid-way.
    const sliding = seconds - this.start < this.slide;
    const time = sliding ? this.start + (step(seconds - this.start) + 1) / FACE_RATE : seconds;
    const pose = this.pose(time);
    const sinceBlink = seconds - this.blinkAt;
    if (sinceBlink >= 0 && sinceBlink < BLINK_LENGTH) {
      const phase = Math.min(1, (step(sinceBlink) + 0.5) / FACE_RATE / BLINK_LENGTH);
      pose[0] = pose[0]! * (1 - 0.97 * Math.sin(Math.PI * phase));
    }
    const fade = smooth(clamp01((time - this.markStart) / this.slide));
    const marks: { mark: Mark; alpha: number; symbol: boolean }[] = [];
    const faces: { face: FaceId; alpha: number }[] = [];
    const add = (face: FaceId | undefined, alpha: number) => {
      const spec = face && facePoses[face];
      if (!spec || alpha <= 0.01) return;
      faces.push({ face: face!, alpha });
      if (spec.mark) marks.push({ mark: spec.mark, alpha, symbol: false });
      if (spec.symbol) marks.push({ mark: spec.symbol, alpha, symbol: true });
    };
    if (fade < 1) add(this.former, 1 - fade);
    add(this.expression, fade);
    return { pose: pose as unknown as Pose, marks, faces };
  }

  private pose(seconds: number) {
    const f = smooth(clamp01((seconds - this.start) / this.slide));
    const pose: number[] = new Array<number>(POSE_SIZE);
    for (let index = 0; index < POSE_SIZE; index++) pose[index] = this.from[index]! + (this.target[index]! - this.from[index]!) * f;
    return pose;
  }
}
