import type { Entity, Mechanism } from './room';

/*
 * Surveillance cameras in the Lab (lot CM-1, greg 2026-12-12): the two plain boxes that tie a
 * camera head to its wall, and the lines the editor draws around a chosen camera (range, field of
 * view, sweep left and right, tilt up and down). Pure: the view and the inspector read them.
 */

type Camera = Extract<Mechanism, { type: 'security-camera' }>;
type Vec3 = [number, number, number];

/** Colours of the cone in play (`coneColor`), as hex numbers for the view and CSS for the inspector. */
export const CONE_COLOURS = { red: '#ff3b30', amber: '#ffb020', green: '#3ddc84', blue: '#4aa8ff', white: '#f2f5f7' } as const;
export type ConeColour = keyof typeof CONE_COLOURS;
export const coneColour = (camera: Pick<Camera, 'coneColor'>) => CONE_COLOURS[camera.coneColor ?? 'red'];

/** Yaw of an entity's front (+z turned by its quarter turns and free angle), in radians. */
const frontYaw = (entity: Pick<Entity, 'yaw' | 'angle'>) => (entity.yaw ?? 0) * Math.PI / 2 + (entity.angle ?? 0) * Math.PI / 180;

/** Unit vector a head looks along: yaw 0 looks along +z, pitch > 0 looks down (as runtime/surveillance). */
const look = (yaw: number, pitch: number): Vec3 => [Math.sin(yaw) * Math.cos(pitch), -Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];

/**
 * The mount of a camera head, in the head's own frame before it turns (front +z, centre 0): a plate
 * on the wall behind the box, and an arm from that plate to just under the head's pivot block. The
 * head turns over the arm; nothing else is drawn (two boxes, one draw call with the plate's colour).
 */
export function cameraMountBoxes(size: readonly number[]): { centre: Vec3; size: Vec3 }[] {
  const [, h, d] = size as [number, number, number];
  const arm = 0.024;
  const back = -d / 2;
  const armY = -h / 2 - arm / 2;
  return [
    { centre: [0, armY + 0.03, back - 0.006], size: [0.07, 0.15, 0.012] },
    { centre: [0, armY, back / 2], size: [0.03, arm, -back] },
  ];
}

/**
 * Camera styles (CAMERAS-2, greg 2026-12-21): the dome under the ceiling turns only about the
 * vertical (its lens already looks down; tilting it would lift the dome off the ceiling) and has
 * no wall arm. The orientable head and the ball camera pitch and sit on the wall arm.
 */
export const cameraHeadPitches = (model: string | undefined) => model !== 'ptz-dome';
export const cameraWallArm = (model: string | undefined) => model !== 'ptz-dome';

/** A camera bracket of the kit (the old prefabs) already holds this head: no mount of its own. */
export function hasBracket(camera: Pick<Entity, 'position' | 'size'>, others: Iterable<Pick<Entity, 'model' | 'position'>>) {
  for (const other of others) {
    if (other.model !== 'camera-bracket') continue;
    const [x, y, z] = other.position;
    if (Math.hypot(x - camera.position[0], z - camera.position[2]) < 0.3 && camera.position[1] - y > 0 && camera.position[1] - y < 0.4) return true;
  }
  return false;
}

/** Colours of the editor's lines (0–1): sweep, the middle of the sweep, the field, the tilt. */
export const AIM_COLOURS = {
  sweep: [1, 0.72, 0.2] as [number, number, number],
  middle: [0.95, 0.97, 1] as [number, number, number],
  tilt: [0.3, 0.85, 1] as [number, number, number],
};

/**
 * Lines the editor draws around a chosen camera (lot CM-1): from the lens, the middle of its
 * sweep and the edges of its field at that aim (in the cone's colour), the arc of the sweep left
 * and right at its range with its two ends, and, when it follows R-01, the arc of how far it may
 * look up and down. Each segment is x, y, z of both ends, in room coordinates.
 */
export function cameraAimSegments(entity: Pick<Entity, 'position' | 'yaw' | 'angle'>, camera: Camera) {
  const eye = entity.position as Vec3;
  const base = frontYaw(entity) + camera.yaw;
  const at = (yaw: number, pitch: number, reach = camera.range): Vec3 => {
    const d = look(yaw, pitch);
    return [eye[0] + d[0] * reach, eye[1] + d[1] * reach, eye[2] + d[2] * reach];
  };
  const out: { points: number[]; color: [number, number, number] }[] = [];
  const line = (from: Vec3, to: Vec3, color: [number, number, number]) => out.push({ points: [...from, ...to], color });
  const arc = (point: (t: number) => Vec3, steps: number, color: [number, number, number]) => {
    const points: number[] = [];
    for (let i = 0; i < steps; i++) points.push(...point(i / steps), ...point((i + 1) / steps));
    out.push({ points, color });
  };
  const field = coneColour(camera);
  const fieldRgb: [number, number, number] = [1, 2, 3].map(i => parseInt(field.slice(2 * i - 1, 2 * i + 1), 16) / 255) as [number, number, number];
  // The field at the middle of the sweep: its four edges, and its rim.
  line(eye, at(base, camera.pitch), AIM_COLOURS.middle);
  for (const [dy, dp] of [[camera.halfAngle, 0], [-camera.halfAngle, 0], [0, camera.halfAngle], [0, -camera.halfAngle]] as const) {
    line(eye, at(base + dy / Math.max(0.2, Math.cos(camera.pitch)), Math.max(-1.5, Math.min(1.5, camera.pitch + dp))), fieldRgb);
  }
  arc(t => at(base + Math.cos(t * 2 * Math.PI) * camera.halfAngle / Math.max(0.2, Math.cos(camera.pitch)), camera.pitch + Math.sin(t * 2 * Math.PI) * camera.halfAngle), 16, fieldRgb);
  // The sweep, left and right, at its range.
  if (camera.sweep > 0) {
    const steps = Math.max(4, Math.ceil(camera.sweep * 12));
    arc(t => at(base - camera.sweep + 2 * camera.sweep * t, camera.pitch), steps, AIM_COLOURS.sweep);
    line(eye, at(base - camera.sweep, camera.pitch), AIM_COLOURS.sweep);
    line(eye, at(base + camera.sweep, camera.pitch), AIM_COLOURS.sweep);
  }
  // Up and down while it follows R-01.
  if (camera.track) {
    const low = camera.tilt === undefined ? 0 : Math.max(0, camera.pitch - camera.tilt);
    const high = camera.tilt === undefined ? 1.4 : Math.min(1.4, camera.pitch + camera.tilt);
    if (high > low) {
      const reach = camera.range * 0.6;
      arc(t => at(base, low + (high - low) * t, reach), Math.max(3, Math.ceil((high - low) * 10)), AIM_COLOURS.tilt);
      line(eye, at(base, low, reach), AIM_COLOURS.tilt);
      line(eye, at(base, high, reach), AIM_COLOURS.tilt);
    }
  }
  return out;
}
