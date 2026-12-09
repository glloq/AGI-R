import type { FaceId, Mark } from './console-faces';

/**
 * Animated poses of the console faces (lot TF-1, docs/69). Every face of `console-faces.ts` is
 * also a point in one continuous space of a few numbers, so the screen can slide from one
 * expression to the next instead of jumping. The numbers come from the V9D prototype
 * (`prototype/terminal-face-v9d`); the discrete drawings of `console-faces.ts` stay the fallback
 * (focus panel, choosers) and the source of the marks.
 *
 * Order of a pose: eye opening, eye arc (positive ^, negative ‿), eye tilt, brow strength, brow
 * slope (negative: inner end down, angry), smile (negative frowns), mouth opening, mouth width,
 * left eye scale, right eye scale, eye spacing, head lean, cheeks (blush), face visibility (0 when
 * a system symbol replaces the face), then where the eyes look (x, y from -1 to 1: 0 for every
 * expression, set by the steps of a gesture).
 */
export type Pose = readonly [
  open: number, arc: number, tilt: number, brow: number, browSlope: number,
  smile: number, mouthOpen: number, mouthWidth: number,
  leftEye: number, rightEye: number, spacing: number, lean: number, cheek: number, visible: number,
  gazeX: number, gazeY: number,
];

export const POSE_SIZE = 16;
/** Indices of the gaze in a pose. */
export const GAZE = [14, 15] as const;
/** Indices of the mouth in a pose: lip-sync faces only move these and keep the eyes they find. */
export const MOUTH_ONLY = [6, 7] as const;

export interface PoseSpec {
  readonly pose: Pose;
  /** Small mark next to the face (?, !, zzz…), drawn with the face. */
  readonly mark?: Mark;
  /** System symbol drawn large instead of the face (check, cross, spinner…). */
  readonly symbol?: Mark;
  /** Lip-sync shape: only the mouth moves, the expression under it stays. */
  readonly mouthOnly?: true;
}

type P = Pose;
const p = (open: number, arc: number, tilt: number, brow: number, browSlope: number, smile: number, mouthOpen: number, mouthWidth: number,
  leftEye = 1, rightEye = 1, spacing = 1, lean = 0, cheek = 0, visible = 1): P =>
  [open, arc, tilt, brow, browSlope, smile, mouthOpen, mouthWidth, leftEye, rightEye, spacing, lean, cheek, visible, 0, 0];

const NEUTRAL = p(1, 0, 0, 0, 0, 0, 0, 1);
const HIDDEN = p(1, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 0, 0, 0);
const talk = (mouthOpen: number, mouthWidth: number): PoseSpec => ({ pose: p(1, 0, 0, 0, 0, 0.45, mouthOpen, mouthWidth), mouthOnly: true });

export const facePoses: Readonly<Record<FaceId, PoseSpec>> = {
  neutral: { pose: NEUTRAL },
  friendly: { pose: p(1, 0, 0, 0, 0, 0.75, 0, 1.2) },
  happy: { pose: p(0.12, 1, 0, 0, 0, 1, 0.72, 1.5, 1, 1, 1, 0, 0.6) },
  content: { pose: p(0.05, 0, 0, 0, 0, 0.6, 0, 1.1) },
  relaxed: { pose: p(0.1, -0.8, 0, 0, 0, 0, 0, 1) },
  sleepy: { pose: p(0.12, -0.72, 0, 0, 0, 0, 0.65, 0.65, 1, 1, 1, 0.07), mark: 'zzz' },
  blink: { pose: p(0.02, 0, 0, 0, 0, 0, 0, 1) },
  wink: { pose: p(0.95, 0, 0, 0, 0, 0.9, 0, 1.3, 1, 0.02, 1, 0.09) },
  listening: { pose: p(1.05, 0, 0, 0, 0, 0.2, 0, 0.9), mark: 'sound' },
  alert: { pose: p(1.2, 0, 0, 0.6, 0.4, 0, 0.3, 0.6, 1, 1, 1.04), mark: '!' },
  excited: { pose: p(0.12, 1, 0, 0, 0, 1, 1, 1.4, 1, 1, 1, 0, 0.3) },
  proud: { pose: p(0.38, -0.65, 0, 0.65, 0.4, 0.75, 0, 1.2, 1, 1, 1, -0.09) },
  determined: { pose: p(0.75, 0, 0, 1, -0.8, 0, 0, 1) },
  confident: { pose: p(0.85, 0, 0, 0.6, -0.4, 0.5, 0, 1.1) },
  curious: { pose: p(1.05, 0, 0, 0.9, 0.65, 0, 0.45, 0.55, 1, 0.64, 1, 0.12) },
  thinking: { pose: p(0.8, 0, 0, 0.4, 0.2, 0, 0, 0.65, 1, 0.78, 1, 0.08), mark: 'dots' },
  confused: { pose: p(0.82, 0, 0.3, 1, 0.75, -0.25, 0, 0.8, 0.6, 1, 1, 0.16), mark: '?' },
  surprised: { pose: p(1.27, 0, 0, 0.45, 0.5, 0, 1, 0.65, 1, 1, 1.06) },
  shocked: { pose: p(1.35, 0, 0, 1, 1, -0.3, 1.2, 0.9, 1, 1, 1.08), mark: '!' },
  concerned: { pose: p(1, 0, 0, 1, 0.9, -0.5, 0, 1, 1, 1, 1, -0.05) },
  worried: { pose: p(1, 0, 0, 1, 0.95, -0.6, 0.25, 0.9, 1, 1, 1, -0.08) },
  sad: { pose: p(0.67, 0, 0, 1, 1, -1, 0, 1.2) },
  disappointed: { pose: p(0.3, 0, 0, 0, 0, -0.5, 0, 1) },
  upset: { pose: p(0.8, 0, -0.3, 1, -0.8, -0.6, 0.2, 1.1) },
  angry: { pose: p(0.8, 0, -0.55, 1, -1, -0.85, 0, 1.2) },
  embarrassed: { pose: p(0.8, 0, 0, 0, 0, 0.35, 0, 0.7, 1, 1, 1, -0.08, 1) },
  relieved: { pose: p(0.1, -0.95, 0, 0, 0, 0.5, 0, 1.1), mark: 'sweat' },
  'talk-closed': talk(0, 1),
  'talk-a': talk(0.6, 1),
  'talk-e': talk(0.45, 1.3),
  'talk-o': talk(1, 0.55),
  'talk-m': talk(0, 0.8),
  scanning: { pose: p(0.8, 0, 0, 0.4, -0.35, 0, 0, 1), mark: 'scan' },
  processing: { pose: HIDDEN, symbol: 'spinner' },
  loading: { pose: HIDDEN, symbol: 'dots' },
  analyzing: { pose: HIDDEN, symbol: 'bars' },
  calculating: { pose: HIDDEN, symbol: 'equals' },
  connecting: { pose: HIDDEN, symbol: 'link' },
  syncing: { pose: HIDDEN, symbol: 'sync' },
  complete: { pose: HIDDEN, symbol: 'check' },
  error: { pose: HIDDEN, symbol: 'cross' },
  mischief: { pose: p(0.65, 0, -0.4, 0.8, -0.65, 1, 0, 1.4, 1, 1, 1, -0.13) },
  laugh: { pose: p(0.05, 1, 0, 0, 0, 1, 1.05, 1.65, 1, 1, 1, 0, 1) },
  yawn: { pose: p(0.08, -0.75, 0, 0, 0, 0, 1.35, 0.85, 1, 1, 1, 0.08) },
  dizzy: { pose: p(0.4, 0, 0.7, 0, 0, 0, 0.4, 0.7, 0.5, 1, 1, -0.18) },
  disgusted: { pose: p(0.38, 0, -0.28, 0.9, -0.45, -0.75, 0, 0.6, 0.55, 1, 1, -0.12) },
  bored: { pose: p(0.12, 0, 0, 0, 0, -0.1, 0, 1.15, 1, 1, 1, -0.05) },
  furious: { pose: p(0.85, 0, -0.8, 1, -1.3, -0.9, 0.8, 1.5), mark: '!' },
  suspicious: { pose: p(0.42, 0, -0.55, 0.9, -0.8, -0.15, 0, 1, 0.55, 1, 1, -0.1) },
  glitch: { pose: p(0.55, 0, 0.5, 0, 0, -0.5, 0.35, 1, 0.5, 1, 1, 0.1), mark: 'bars' },
  panic: { pose: p(1.35, 0, 0, 1, 1.1, -1, 1.3, 1.3), mark: '!' },
  offline: { pose: p(0.02, 0, 0, 0, 0, 0, 0, 0.65), mark: 'dash' },
};
