import { compactCabinets, compactModel } from './arcade-variants';
import type { Entity } from './room';
import { isZiaScreenModel, ziaScreenRect } from './zia-screens';
import { ARCADE_MARQUEE_FACE, ARCADE_SCREEN_FACE } from './arcade-cabinet-faces';

type Vec3 = readonly [number, number, number];

/**
 * Where the screen of a terminal sits (docs/47 § 5): pure geometry shared by the kit builders
 * (the chassis drawn around it), the runtime (where the robot stands, where its head looks) and
 * the player's camera (what the split view frames). No Three.js here.
 */

/** AGI-R console: the CRT inside its entity box (local axes, front facing +Z). */
export function consoleScreenRect([w, h, d]: Vec3) {
  return {
    center: [0, -h / 2 + 0.55 * h, 0.36 * d] as [number, number, number],
    width: 0.54 * w,
    height: 0.36 * h,
  };
}

/** Terminal: the screen housing leans back by `tilt` so its face looks up at the robot. */
export function terminalScreenLayout([w, h, d]: Vec3) {
  const tilt = 0.32;
  type Mutable = [number, number, number];
  const axes: [Mutable, Mutable, Mutable] = [[1, 0, 0], [0, Math.cos(tilt), -Math.sin(tilt)], [0, Math.sin(tilt), Math.cos(tilt)]];
  // Screen extents follow the smallest dimension so the tilted box always stays in the entity box.
  const half: Mutable = [0.34 * w, Math.min(0.2 * h, 0.3 * d), 0.07 * Math.min(d, h)];
  // Its lower edge is sunk in the desk top: nothing floats.
  const center: Mutable = [0, -h / 2 + 0.6 * h + 0.9 * half[1] * Math.cos(tilt), -0.2 * d];
  return { tilt, axes, half, center, glass: { width: 2 * 0.86 * half[0], height: 2 * 0.8 * half[1] } };
}

/**
 * MJ-12 (docs/86 § 11): the arcade cabinet's screen, on the screen face of greg's model
 * (ARCADE_SCREEN_FACE, leaning back above the control panel). Shared by the kit builder and the
 * robot's approach. `center` + `axes[2]` × `half[2]` lies on the face.
 */
export function arcadeScreenLayout([w, h, d]: Vec3) {
  type Mutable = [number, number, number];
  const { bottom, top } = ARCADE_SCREEN_FACE;
  const rise = (top[0] - bottom[0]) * h;
  const back = (bottom[1] - top[1]) * d;
  const tilt = Math.atan2(back, rise);
  const axes: [Mutable, Mutable, Mutable] = [[1, 0, 0], [0, Math.cos(tilt), -Math.sin(tilt)], [0, Math.sin(tilt), Math.cos(tilt)]];
  const half: Mutable = [0.42 * w, 0.42 * Math.hypot(rise, back), 0.03 * Math.min(d, h)];
  const face: Vec3 = [0, (bottom[0] + top[0]) / 2 * h, (bottom[1] + top[1]) / 2 * d];
  const center: Mutable = [0, face[1] - axes[2][1] * half[2], face[2] - axes[2][2] * half[2]];
  return { tilt, axes, half, center, glass: { width: 2 * 0.9 * half[0], height: 2 * 0.86 * half[1] } };
}

/**
 * Lot BA-1 (docs/94): the title panel of the cabinet, on its lit marquee (leaning forward under the
 * top). `center` lies `lift` in front of the face; `right` is +X, `up` runs up the face, `normal`
 * faces the player (forward and a little down). Sizes in metres.
 */
export function arcadeMarqueeLayout([w, h, d]: Vec3, lift = 0.004) {
  const { bottom, top } = ARCADE_MARQUEE_FACE;
  const rise = (top[0] - bottom[0]) * h;
  const ahead = (top[1] - bottom[1]) * d;
  const length = Math.hypot(rise, ahead);
  const up: Vec3 = [0, rise / length, ahead / length];
  const normal: Vec3 = [0, -up[2], up[1]];
  const center: Vec3 = [0, (bottom[0] + top[0]) / 2 * h + normal[1] * lift, (bottom[1] + top[1]) / 2 * d + normal[2] * lift];
  return { center, up, normal, width: 0.92 * w, height: 0.8 * length };
}

/**
 * LOGIQUE-1 (docs/164): the board of the components table, on its top leaning toward the player.
 * `center` is on the face of the board; `up` runs up the slope (away from the player).
 * TABLES-3: a puzzle table (`puzzle`) has a lower board, shorter by the apparatus standing behind it.
 */
export function logicTableLayout([w, h, d]: Vec3, puzzle = false) {
  const [front, back, deep, shift] = puzzle ? [0.52 * h, 0.72 * h, 0.86 * d, 0.05 * d] : [0.7 * h, 0.9 * h, 0.96 * d, 0];
  const length = Math.hypot(back - front, deep);
  const up: [number, number, number] = [0, (back - front) / length, -deep / length];
  const normal: [number, number, number] = [0, -up[2], up[1]];
  const center: [number, number, number] = [0, (front + back) / 2 - h / 2, shift];
  return { up, normal, center, width: 0.94 * w, height: length };
}

/** A screen in the room: its centre, its outward normal, its right and up axes, its size (m). */
export interface ScreenFace {
  readonly center: Vec3;
  readonly normal: Vec3;
  readonly right: Vec3;
  readonly up: Vec3;
  readonly width: number;
  readonly height: number;
}

const add = (a: Vec3, b: Vec3, k = 1): Vec3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];

/**
 * The screen of an entity in room coordinates. AGI-R consoles and terminals use their drawn
 * screen; any other object is read as a panel on the upper part of its front (+Z) face. The quarter
 * turns (`yaw`) and the free angle turn it like the visual; a tilted entity keeps its front.
 */
export function screenFace(entity: Pick<Entity, 'position' | 'size' | 'yaw' | 'angle' | 'mechanism'> & { readonly model?: string | undefined }): ScreenFace {
  const quarters = entity.yaw ?? 0;
  const [w, h, d] = quarters % 2 ? [entity.size[2], entity.size[1], entity.size[0]] : entity.size;
  const compact = compactModel(entity);
  let local: { center: Vec3; normal: Vec3; up: Vec3; width: number; height: number };
  if (entity.mechanism?.type === 'ai-console') {
    const rect = consoleScreenRect([w, h, d]);
    local = { center: rect.center, normal: [0, 0, 1], up: [0, 1, 0], width: rect.width, height: rect.height };
  } else if (compact) {
    const { size, glass, offset, tilt } = compactCabinets[compact];
    const scale = Math.min(w / size[0], h / size[1], d / size[2]);
    const angle = tilt * Math.PI / 180;
    local = {
      center: [0, -h / 2 + (size[1] / 2 + offset[0]) * scale, offset[1] * scale],
      normal: [0, Math.sin(angle), Math.cos(angle)], up: [0, Math.cos(angle), -Math.sin(angle)],
      width: glass[0] * scale, height: glass[1] * scale,
    };
  } else if (entity.model === 'arcade-cabinet') {
    const layout = arcadeScreenLayout([w, h, d]);
    local = { center: add(layout.center, layout.axes[2], layout.half[2]), normal: layout.axes[2], up: layout.axes[1], width: layout.glass.width, height: layout.glass.height };
  } else if (entity.model === 'logic-table') {
    local = logicTableLayout([w, h, d], entity.mechanism?.type === 'terminal' && entity.mechanism.table !== undefined);
  } else if (entity.mechanism?.type === 'terminal') {
    const layout = terminalScreenLayout([w, h, d]);
    local = { center: add(layout.center, layout.axes[2], layout.half[2]), normal: layout.axes[2], up: layout.axes[1], width: layout.glass.width, height: layout.glass.height };
  } else if (isZiaScreenModel(entity.model)) {
    // A screen of the kit (lot Z-2): its own glass.
    const rect = ziaScreenRect(entity.model, [w, h, d]);
    local = { center: rect.center, normal: [0, 0, 1], up: [0, 1, 0], width: rect.width, height: rect.height };
  } else {
    local = { center: [0, 0.15 * h, d / 2], normal: [0, 0, 1], up: [0, 1, 0], width: 0.8 * w, height: 0.5 * h };
  }
  const angle = quarters * Math.PI / 2 + (entity.angle ?? 0) * Math.PI / 180;
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  // A turn about Y as the visual's (Three.js `rotation.y`): local +Z goes to (sin, 0, cos).
  const turn = ([x, y, z]: Vec3): Vec3 => [x * c + z * s, y, -x * s + z * c];
  const normal = turn(local.normal);
  const up = turn(local.up);
  return {
    center: add(entity.position, turn(local.center)),
    normal,
    up,
    // Right of a viewer facing the screen: up × normal.
    right: [up[1] * normal[2] - up[2] * normal[1], up[2] * normal[0] - up[0] * normal[2], up[0] * normal[1] - up[1] * normal[0]],
    width: local.width,
    height: local.height,
  };
}

/** The screen's corners, edge middles and centre: what a camera must see of it. */
export function screenSamples(screen: ScreenFace): Vec3[] {
  const points: Vec3[] = [];
  for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) {
    points.push(add(add(screen.center, screen.right, a * screen.width / 2), screen.up, b * screen.height / 2));
  }
  return points;
}
