import type { ScreenFace } from '../content/terminal-screen';
import { screenSamples } from '../content/terminal-screen';
import { AIM } from './robot-body';
import { robotDimensions } from './robot';

type Vec3 = readonly [number, number, number];

/**
 * The camera of a terminal session (docs/47 § 5), worked out once when the session opens, the
 * view changes or the window is resized — never per frame. Pure: the same room, robot and window
 * give the same shot.
 *
 * - `shoulder`: from behind and beside the robot, the robot in the picture next to the text, the
 *   whole screen visible and never hidden by the robot (the default).
 * - `screen`: face to the screen, as large as the free part of the window allows (a picture on
 *   the screen is read there; the robot is behind the camera).
 */
export type TerminalShotKind = 'shoulder' | 'screen';

export interface TerminalShotInput {
  readonly screen: ScreenFace;
  /** The terminal's box: the camera aims through its outside (the screen may be recessed). */
  readonly box: { readonly position: Vec3; readonly size: Vec3 };
  /** Robot's feet and heading (radians, forward = (−sin, −cos)), neck offset (m, at its normal size), size in the level. */
  readonly robot: { readonly position: Vec3; readonly heading: number; readonly neck?: number; readonly scale?: number };
  readonly kind: TerminalShotKind;
  /** Vertical field of view (degrees) and width / height of the canvas. */
  readonly fov: number;
  readonly aspect: number;
  /** Part of the window under the text: a column on the left (`side`) or a band at the bottom. */
  readonly text: number;
  readonly layout: 'side' | 'bottom';
  /** Free fraction (0–1) of the segment from `a` to `b` through the room (walls, furniture). */
  readonly free?: (a: Vec3, b: Vec3) => number;
}

export interface TerminalShot {
  readonly kind: TerminalShotKind;
  readonly focus: [number, number, number];
  readonly yaw: number;
  readonly pitch: number;
  readonly distance: number;
  /** Where the camera stands (for tests and the diagnostics). */
  readonly position: [number, number, number];
  /** Head aim of the robot towards the screen (yaw left positive, pitch up positive). */
  readonly aim: [number, number];
  /** Part of the free width the screen takes, and whether the robot is in the picture. */
  readonly fill: number;
  readonly robotVisible: boolean;
}

/**
 * The robot as the camera must not look through (m, from its feet): the tracks, wide and low,
 * then the hull, the neck and the head, narrower, up to its height plus a margin.
 */
const ROBOT = { base: { radius: robotDimensions.radius, top: 0.16 }, body: { radius: 0.13, top: robotDimensions.height + 0.04 } } as const;
const NEAR = 0.12;
/** Least distance from the camera to the robot's head for the robot to read as a whole (m). */
const ROBOT_AWAY = 0.45;
/** Preferred side angle from the shoulder: a three-quarter view of the robot and the screen. */
const THREE_QUARTER = 22 * Math.PI / 180;
const MARGIN = 0.9;
const degrees = (value: number) => value * Math.PI / 180;
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: Vec3): Vec3 => { const length = Math.hypot(...a) || 1; return [a[0] / length, a[1] / length, a[2] / length]; };
const along = (a: Vec3, b: Vec3, k: number): [number, number, number] => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

/** Half extents (tangents) of the part of the picture left free by the text, around its centre. */
export function freeExtent(fov: number, aspect: number, text: number, layout: 'side' | 'bottom') {
  const vertical = Math.tan(degrees(fov) / 2);
  return layout === 'side'
    ? { x: (1 - text) * vertical * aspect, y: vertical }
    : { x: vertical * aspect, y: (1 - text) * vertical };
}

/** A point seen from `eye` looking at `look` (world up): tangents right and up, and depth. */
function project(eye: Vec3, look: Vec3, point: Vec3) {
  const forward = unit(sub(look, eye));
  const right = unit(cross(forward, [0, 1, 0]));
  const up = cross(right, forward);
  const v = sub(point, eye);
  const z = dot(v, forward);
  return { x: dot(v, right) / z, y: dot(v, up) / z, z };
}

/** Does the segment cross the robot (its two cylinders)? */
function throughRobot(a: Vec3, b: Vec3, feet: Vec3, neck: number, scale: number) {
  for (let i = 1; i < 32; i++) {
    const t = i / 32;
    const p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    const height = (p[1]! - feet[1]) / scale;
    const off = Math.hypot(p[0]! - feet[0], p[2]! - feet[2]) / scale;
    if (height >= -0.02 && height <= ROBOT.base.top && off < ROBOT.base.radius) return true;
    if (height >= -0.02 && height <= ROBOT.body.top + Math.max(0, neck) && off < ROBOT.body.radius) return true;
  }
  return false;
}

/** Distance from `origin` (inside or on the box) out of it along `direction`. */
function exitDistance(origin: Vec3, direction: Vec3, box: TerminalShotInput['box']) {
  let exit = Infinity;
  for (let axis = 0; axis < 3; axis++) {
    const d = direction[axis]!;
    if (Math.abs(d) < 1e-9) continue;
    const bound = box.position[axis]! + Math.sign(d) * box.size[axis]! / 2;
    exit = Math.min(exit, (bound - origin[axis]!) / d);
  }
  return Math.max(0, Number.isFinite(exit) ? exit : 0);
}

/** Head aim from the robot's eye to the centre of the screen, within the head's limits. */
export function aimAtScreen(screen: ScreenFace, robot: TerminalShotInput['robot']): [number, number] {
  const eye: Vec3 = [robot.position[0], robot.position[1] + (robotDimensions.eyeHeight + (robot.neck ?? 0)) * (robot.scale ?? 1), robot.position[2]];
  const [dx, dy, dz] = sub(screen.center, eye);
  const turn = Math.atan2(-dx, -dz);
  const yaw = Math.atan2(Math.sin(turn - robot.heading), Math.cos(turn - robot.heading));
  const pitch = Math.atan2(dy, Math.hypot(dx, dz));
  const clamp = (value: number, max: number) => Math.round(Math.max(-max, Math.min(max, value)) * 1000) / 1000;
  return [clamp(yaw, AIM.yaw), clamp(pitch, AIM.pitch)];
}

interface Candidate { position: Vec3; fill: number; robotVisible: boolean; score: number }

/**
 * The shot of a terminal session. Candidates around the screen (side angle, height, distance)
 * are kept only if the whole screen is in the free part of the picture and nothing hides it (the
 * robot, the room); the best one fills the free part well, keeps a small angle and, from the
 * shoulder, shows the robot. No candidate fits: straight in front of the screen, as close as it
 * fits (the screen is always shown).
 */
export function frameTerminal(input: TerminalShotInput): TerminalShot {
  const { screen, robot } = input;
  const scale = robot.scale ?? 1;
  const extent = freeExtent(input.fov, input.aspect, input.text, input.layout);
  const samples = screenSamples(screen);
  const flat = unit([screen.normal[0], 0, screen.normal[2]]);
  const elevation = Math.atan2(screen.normal[1], Math.hypot(screen.normal[0], screen.normal[2]));
  const head: Vec3 = [robot.position[0], robot.position[1] + (robotDimensions.eyeHeight + (robot.neck ?? 0)) * (robot.scale ?? 1), robot.position[2]];
  // The free part as a size at one metre: the screen fills `fill` of its width (or height).
  const fit = (fill: number) => Math.max(screen.width / (2 * fill * extent.x), screen.height / (2 * fill * extent.y));

  /**
   * One candidate: the cheap tests first (the screen in the free part, the score), the costly ones
   * (through the robot, through the room) only for a candidate that would beat `above`.
   */
  function judge(side: number, angle: number, rise: number, fill: number, rate?: (candidate: Candidate, robotX: number) => number, above = -Infinity): Candidate | undefined {
    const turn = side * angle;
    const horizontal: Vec3 = [flat[0] * Math.cos(turn) + flat[2] * Math.sin(turn), 0, -flat[0] * Math.sin(turn) + flat[2] * Math.cos(turn)];
    const direction: Vec3 = [horizontal[0] * Math.cos(rise), Math.sin(rise), horizontal[2] * Math.cos(rise)];
    const position = along(screen.center, direction, fit(fill));
    let widest = 0;
    for (const point of samples) {
      const seen = project(position, screen.center, point);
      if (seen.z < NEAR || Math.abs(seen.x) > MARGIN * extent.x || Math.abs(seen.y) > MARGIN * extent.y) return undefined;
      widest = Math.max(widest, Math.abs(seen.x) / extent.x);
    }
    // The robot reads as a robot: far enough from the camera, its head and its hull in the picture
    // (not a blur across the bottom edge).
    const seenHead = project(position, screen.center, head);
    const seenHull = project(position, screen.center, [robot.position[0], robot.position[1] + 0.2 * scale, robot.position[2]]);
    const away = Math.hypot(...sub(position, head));
    const inside = (seen: { x: number; y: number; z: number }, limit: number) => seen.z > NEAR && Math.abs(seen.x) < limit * extent.x && Math.abs(seen.y) < limit * extent.y;
    const candidate: Candidate = { position, fill: widest, robotVisible: away >= ROBOT_AWAY * scale && inside(seenHead, 0.85) && inside(seenHull, 0.95), score: 0 };
    if (rate) {
      candidate.score = rate(candidate, seenHead.x / extent.x);
      if (candidate.score <= above) return undefined;
    }
    // The camera is not inside the robot, nothing hides the screen, the room lets it stand there.
    if (Math.hypot(position[0] - robot.position[0], position[2] - robot.position[2]) < ROBOT.base.radius * scale + 0.06 && position[1] < robot.position[1] + ROBOT.body.top * scale + 0.1) return undefined;
    for (const point of samples) if (throughRobot(position, point, robot.position, robot.neck ?? 0, scale)) return undefined;
    if (input.free && input.free(screen.center, position) < 1) return undefined;
    return candidate;
  }

  let best: Candidate | undefined;
  if (input.kind === 'screen') {
    for (const fill of [0.8, 0.72, 0.64, 0.56]) {
      const candidate = judge(1, 0, elevation + degrees(4), fill);
      if (candidate) { best = candidate; break; }
    }
  } else {
    // The robot on the side of the text (left of the free part), the screen as large as that
    // allows (up to half the free width: some room around it), a three-quarter angle; seen from
    // the other side only when this one is blocked.
    const rate = (side: number, angle: number, rise: number) => (candidate: Candidate, robotX: number) =>
      (candidate.robotVisible ? 3 - 1.5 * Math.abs(robotX + 0.45) : 0) + 2 * Math.min(candidate.fill, 0.5) - 0.8 * Math.abs(angle - THREE_QUARTER) - 0.4 * rise - (side < 0 ? 0.3 : 0);
    for (const side of input.layout === 'side' ? [1, -1] : [1]) {
      for (let angle = 6; angle <= 40; angle += 4) {
        for (let rise = 6; rise <= 46; rise += 4) {
          const up = Math.max(degrees(rise), elevation - degrees(12));
          for (const fill of [0.6, 0.52, 0.45, 0.4, 0.35, 0.3, 0.26, 0.22]) {
            const candidate = judge(side, degrees(angle), up, fill, rate(side, degrees(angle), up), best?.score);
            if (candidate) best = candidate;
          }
        }
      }
    }
  }
  // Nothing fits (a cramped corner): face-on, the screen as large as it fits.
  best ??= judge(1, 0, elevation + degrees(4), 0.8) ?? { position: along(screen.center, flat, fit(0.8)), fill: 0.8, robotVisible: false, score: 0 };

  // The orbit camera aims at a point outside the terminal's box, on the same line of sight.
  const toCamera = unit(sub(best.position, screen.center));
  const out = exitDistance(screen.center, toCamera, input.box) + 0.03;
  const focus = along(screen.center, toCamera, out);
  const distance = Math.max(0.12, Math.hypot(...sub(best.position, focus)));
  return {
    kind: input.kind,
    focus,
    yaw: Math.atan2(toCamera[0], toCamera[2]),
    pitch: Math.asin(Math.max(-1, Math.min(1, toCamera[1]))),
    distance,
    position: [best.position[0], best.position[1], best.position[2]],
    aim: aimAtScreen(screen, robot),
    fill: Math.round(best.fill * 100) / 100,
    robotVisible: best.robotVisible,
  };
}
