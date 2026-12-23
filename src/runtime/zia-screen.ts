import type { Entity } from '../content/room';
import { screenFace } from '../content/terminal-screen';
import { CLIP_RANGE, CLIP_RATE } from '../content/screen-clips';
import type { ScreenView } from './console-screen';
import { DEFAULT_SCORE_TITLE } from '../content/score-board';
import type { FaceId } from '../content/console-faces';

type Vec3 = readonly [number, number, number];

/** Distance (m) under which ZIA reacts to the robot in front of her screen (greg, answer 114: 2 to 3 m). */
export const ZIA_REACH = 3;
/** Screens farther than this from the robot keep their last picture: nothing is computed for them. */
export const ZIA_RANGE = 6;
/** At most this many ZIA faces move at once (greg, answer 104); the others stay still. */
export const ZIA_ANIMATED = 3;
const BLINK_PERIOD = 4;
const BLINK_SECONDS = 0.15;
/** Height of the robot's head above its position, what her eyes follow. */
const HEAD = 0.45;
/** Gaze steps: the face is repainted only when the robot crosses one, never per frame. */
const GAZE_STEP = 0.5;

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const step = (value: number) => Math.max(-1, Math.min(1, Math.round(value / GAZE_STEP) * GAZE_STEP)) || 0;

/** Seconds each image of a slideshow stays by default (lot EC-1). */
export const SLIDE_SECONDS = 3;

/**
 * What a flat screen of the kit shows (lot EC-1): its own image, its images in turn every few
 * seconds, nothing; or, without `screen`, ZIA's face. A pure function of the entity, the robot's
 * position and the time: a slideshow changes picture at whole steps of world time only.
 */
export function flatScreenView(entity: Pick<Entity, 'position' | 'size' | 'yaw' | 'angle' | 'mechanism' | 'model' | 'zia' | 'screen'>, robot: Vec3, seconds: number, rest: FaceId = 'neutral', scores?: readonly (readonly [string, string])[]): ScreenView {
  const shown = entity.screen;
  if (!shown) return ziaScreenView(entity, robot, seconds, rest);
  // Lot Z-13: a score board is dark until it comes on, then shows its rows.
  if (shown.show === 'scores') return scores ? { mode: 'scores', title: shown.scores?.title ?? DEFAULT_SCORE_TITLE, rows: scores } : { mode: 'off' };
  if (shown.show === 'clip' && shown.clip) return { mode: 'clip', clip: shown.clip, frame: Math.floor(seconds * CLIP_RATE), colour: shown.colour !== false };
  const images = shown.images ?? [];
  if (shown.show === 'off' || !images.length) return { mode: 'off' };
  const index = shown.show === 'slides' ? Math.floor(seconds / (shown.seconds ?? SLIDE_SECONDS)) % images.length : 0;
  return { mode: 'image', image: images[index]!, colour: shown.colour !== false };
}

/** A slideshow moves by itself: it is repainted when its picture changes, even far from the robot. */
export const isSlideshow = (entity: Pick<Entity, 'screen'>) => entity.screen?.show === 'slides' && (entity.screen.images?.length ?? 0) > 1;

/** Lot Z-13: a score board changes by itself (it comes on, it follows the play): read at each frame. */
export const changesAlone = (entity: Pick<Entity, 'screen' | 'position'>, robot: Vec3) => isSlideshow(entity) || entity.screen?.show === 'scores'
  // Lot PROJ-1: an animation moves while the robot is near enough to see it, then keeps its last picture.
  || (entity.screen?.show === 'clip' && Math.hypot(entity.position[0] - robot[0], entity.position[1] - robot[1], entity.position[2] - robot[2]) <= CLIP_RANGE);

/**
 * What a screen of the room shows of ZIA (lot Z-2, docs/72): her face at rest, blinking every few
 * seconds; friendlier when the robot comes near in front of it (`react`), her eyes following it
 * (`gaze`); her mood (`rest`, Z-7) is her face at rest. A pure function of the entity, the robot's position and the time.
 */
export function ziaScreenView(entity: Pick<Entity, 'position' | 'size' | 'yaw' | 'angle' | 'mechanism' | 'model' | 'zia'>, robot: Vec3, seconds: number, rest: FaceId = 'neutral'): ScreenView {
  const zia = entity.zia ?? { tint: 'green', gaze: true, react: true };
  const screen = screenFace(entity);
  const to: Vec3 = [robot[0] - screen.center[0], robot[1] + HEAD - screen.center[1], robot[2] - screen.center[2]];
  const distance = Math.hypot(...to) || 1;
  const front = dot(to, screen.normal) > 0;
  const near = front && distance <= ZIA_REACH;
  const blinking = seconds % BLINK_PERIOD < BLINK_SECONDS;
  // At rest she shows her mood (lot Z-7); calm, she smiles at R-01 near her.
  const face = blinking ? 'blink' : zia.react && near && rest === 'neutral' ? 'friendly' : rest;
  const gaze: [number, number] | undefined = zia.gaze && front && distance <= ZIA_RANGE
    ? [step(1.6 * dot(to, screen.right) / distance), step(1.6 * dot(to, screen.up) / distance)] : undefined;
  return { mode: 'face', face, ...(gaze && (gaze[0] || gaze[1]) ? { gaze } : {}) };
}

/** The ZIA screens that move now: in range of the robot, the nearest first, `ZIA_ANIMATED` at most. */
export function animatedZiaScreens<T extends { readonly entity: Pick<Entity, 'position'> }>(screens: Iterable<T>, robot: Vec3): Set<T> {
  return new Set([...screens]
    .map(item => ({ item, distance: Math.hypot(item.entity.position[0] - robot[0], item.entity.position[2] - robot[2]) }))
    .filter(({ distance }) => distance <= ZIA_RANGE)
    .sort((a, b) => a.distance - b.distance)
    .slice(0, ZIA_ANIMATED)
    .map(({ item }) => item));
}
