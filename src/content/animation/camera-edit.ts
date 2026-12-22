import { aimPoint, placeView, sight, sighted, type Locate, type Placed } from './camera-view';
import type { Animations, CameraView, TrackOf } from './schema';

/**
 * Edits of the moving camera of a cinematic (docs/144), without the view nor the panels: what
 * the handles in the 3D view, the flight through the camera and the inspector write. Pure.
 */
type Vec3 = [number, number, number];
type CameraTrack = TrackOf<'camera'>;
export type Shot = CameraTrack['shots'][number];

const BOUND = 100;
const SAME = 1e-3;
const tidyPoint = (point: readonly number[]) => point.map(value => Math.round(Math.max(-BOUND, Math.min(BOUND, value)) * 1000) / 1000) as Vec3;
const minus = (a: readonly number[], b: readonly number[]) => a.map((value, axis) => value - b[axis]!);
const plus = (a: readonly number[], b: readonly number[]) => a.map((value, axis) => value + b[axis]!);
/** Nearer than this to straight up or down, the picture would flip. */
const STEEP = Math.PI / 2 - 0.02;
/** The camera never gets closer than this to what it looks at. */
const NEAREST = 0.15;

/** Where a view stands and looks, in the room (its slow orbit left out). */
export const placed = (view: CameraView, locate: Locate): Placed => placeView(view, locate, { position: [0, 0, 0], target: [0, 0, 0] });

/** The view with another place and target, given in the room: measured from its carrier when it rides. */
export function putView(view: CameraView, to: Partial<Placed>, locate: Locate): CameraView {
  const now = placed(view, locate);
  const base = (view.ride === undefined ? undefined : locate(view.ride)) ?? [0, 0, 0];
  const target = to.target ?? now.target;
  return { ...view, position: tidyPoint(minus(to.position ?? now.position, base)), target: tidyPoint(view.pin ? target : minus(target, base)) };
}

/** Moves the camera: what it aims at stays in the centre, a free camera keeps its direction. */
export function moveCamera(view: CameraView, to: readonly number[], locate: Locate): CameraView {
  const now = placed(view, locate);
  const position = [...to] as Vec3;
  if (view.follow !== undefined || view.pin) return putView(view, { position }, locate);
  return putView(view, { position, target: plus(now.target, minus(position, now.position)) as Vec3 }, locate);
}

/** Turns the camera on the spot (radians, to the left and up); nothing while it aims at something. */
export function turnCamera(view: CameraView, left: number, up: number, locate: Locate): CameraView {
  if (view.follow !== undefined || view.pin) return view;
  const { position, target } = placed(view, locate);
  const [yaw, pitch, reach] = sight(position, target);
  return putView(view, { target: sighted(position, [(Number.isNaN(yaw) ? 0 : yaw) + left, Math.max(-STEEP, Math.min(STEEP, pitch + up)), reach]) }, locate);
}

/** Turns the camera around what it looks at (radians). */
export function circleCamera(view: CameraView, left: number, up: number, locate: Locate): CameraView {
  const { position, target } = placed(view, locate);
  const [yaw, pitch, reach] = sight(target, position);
  return putView(view, { position: sighted(target, [(Number.isNaN(yaw) ? 0 : yaw) + left, Math.max(-STEEP, Math.min(STEEP, pitch + up)), reach]) }, locate);
}

/** Slides the camera in the plane of its picture (metres, to the right and up). */
export function slideCamera(view: CameraView, right: number, up: number, locate: Locate): CameraView {
  const { position, target } = placed(view, locate);
  const [heading, pitch] = sight(position, target);
  const yaw = Number.isNaN(heading) ? 0 : heading;
  const step = [
    -Math.cos(yaw) * right - Math.sin(yaw) * Math.sin(pitch) * up,
    Math.cos(pitch) * up,
    Math.sin(yaw) * right - Math.cos(yaw) * Math.sin(pitch) * up,
  ];
  return moveCamera(view, plus(position, step), locate);
}

/** Moves the camera forward (metres); one that aims at something stops in front of it. */
export function advanceCamera(view: CameraView, metres: number, locate: Locate): CameraView {
  const { position, target } = placed(view, locate);
  const [yaw, pitch, reach] = sight(position, target);
  const aimed = view.follow !== undefined || view.pin === true;
  return moveCamera(view, sighted(position, [yaw, pitch, aimed ? Math.min(metres, reach - NEAREST) : metres]), locate);
}

/** What the camera looks at: nothing (its own direction), a fixed point, or something it follows. */
export type Aim = { readonly kind: 'free' } | { readonly kind: 'point'; readonly at?: readonly number[] } | { readonly kind: 'thing'; readonly id: string };
export const aimOf = (view: CameraView): Aim => (view.follow !== undefined ? { kind: 'thing', id: view.follow } : view.pin ? { kind: 'point' } : { kind: 'free' });

/** Changes what the camera looks at, from where it stands. Released, it keeps the picture it had. */
export function aimCamera(view: CameraView, aim: Aim, locate: Locate): CameraView {
  const now = placed(view, locate);
  const next = { ...view };
  delete next.follow;
  delete next.pin;
  if (aim.kind === 'thing') return { ...putView(next, { position: now.position, target: aimPoint(aim.id, locate) ?? now.target }, locate), follow: aim.id };
  if (aim.kind === 'point') return putView({ ...next, pin: true }, { position: now.position, target: aim.at ? [...aim.at] as Vec3 : now.target }, locate);
  return putView(next, now, locate);
}

/** Makes the camera move with something (undefined: no longer), from where it stands. */
export function rideCamera(view: CameraView, id: string | undefined, locate: Locate): CameraView {
  const now = placed(view, locate);
  const next = { ...view };
  delete next.ride;
  return putView(id === undefined ? next : { ...next, ride: id }, now, locate);
}

/** The key of a camera track at an instant, if there is one. */
export const shotAt = (track: CameraTrack, time: number) => track.shots.findIndex(shot => Math.abs(shot.t - time) < SAME);

/** The view a key shows: its own, or the one of its camera. */
export const shotView = (animations: Animations, shot: Shot): CameraView | undefined => shot.view ?? bare(animations.cameras.find(camera => camera.id === shot.camera));
function bare(camera: Animations['cameras'][number] | undefined): CameraView | undefined {
  if (!camera) return undefined;
  const { id: _id, label: _label, ...view } = camera;
  void _id; void _label;
  return view;
}

/**
 * The view to edit at an instant: the key's own there; between two keys, the picture the
 * animation shows (`pose`), with what both keys aim at and ride with when they agree.
 */
export function viewAt(animations: Animations, track: CameraTrack, time: number, pose: Placed & { readonly fov: number; readonly roll: number }, locate: Locate): CameraView | undefined {
  const here = shotAt(track, time);
  if (here >= 0) return shotView(animations, track.shots[here]!);
  const after = track.shots.findIndex(shot => shot.t > time);
  const left = shotView(animations, track.shots[after < 0 ? track.shots.length - 1 : Math.max(0, after - 1)]!);
  if (!left) return undefined;
  // Past the last key, before the first, or before a cut: the key's own view holds.
  if (after <= 0 || track.shots[after]!.ease === 'step') return left;
  const right = shotView(animations, track.shots[after]!);
  if (!right) return left;
  const shared: CameraView = {
    position: [0, 0, 0], target: [0, 0, 0], fov: Math.round(pose.fov * 10) / 10, roll: Math.round(pose.roll * 10) / 10, orbit: 0,
    ...(left.follow !== undefined && left.follow === right.follow ? { follow: left.follow } : {}),
    ...(left.ride !== undefined && left.ride === right.ride ? { ride: left.ride } : {}),
    ...(left.pin && right.pin && left.target.every((value, axis) => Math.abs(value - right.target[axis]!) < SAME) ? { pin: true as const } : {}),
  };
  return putView(shared, { position: pose.position, target: shared.pin ? [...left.target] as Vec3 : pose.target }, locate);
}

/** The track with this view at `time`: in the key there, else in a new one of the camera on screen. */
export function keyCamera(track: CameraTrack, time: number, view: CameraView): CameraTrack {
  const here = shotAt(track, time);
  if (here >= 0) return { ...track, shots: track.shots.map((shot, index) => (index === here ? { ...shot, view } : shot)) };
  const camera = ([...track.shots].reverse().find(shot => shot.t <= time) ?? track.shots[0]!).camera;
  return { ...track, shots: [...track.shots, { t: Math.round(time * 1000) / 1000, camera, view }].sort((a, b) => a.t - b.t) };
}

/**
 * Turns the camera about an axis of the room (radians), as the rings of the view do: its direction
 * and its roll. One that aims at something keeps its direction: nothing changes.
 */
export function spinCamera(view: CameraView, axis: 0 | 1 | 2, angle: number, locate: Locate): CameraView {
  if (view.follow !== undefined || view.pin) return view;
  const { position, target } = placed(view, locate);
  const [heading, tilt, reach] = sight(position, target);
  const [i, j] = [(axis + 1) % 3, (axis + 2) % 3] as [number, number];
  const spun = (vector: readonly number[]) => {
    const out = [...vector];
    out[i] = vector[i]! * Math.cos(angle) - vector[j]! * Math.sin(angle);
    out[j] = vector[i]! * Math.sin(angle) + vector[j]! * Math.cos(angle);
    return out;
  };
  /** Right and up of a level camera looking that way. */
  const level = (yaw: number, pitch: number) => ({
    right: [-Math.cos(yaw), 0, Math.sin(yaw)],
    up: [-Math.sin(yaw) * Math.sin(pitch), Math.cos(pitch), -Math.cos(yaw) * Math.sin(pitch)],
  });
  const dot = (a: readonly number[], b: readonly number[]) => a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;
  const from = level(Number.isNaN(heading) ? 0 : heading, tilt);
  const roll = view.roll * Math.PI / 180;
  const up = spun(from.up.map((value, k) => value * Math.cos(roll) - from.right[k]! * Math.sin(roll)));
  const [yaw, pitch] = sight([0, 0, 0], spun(minus(target, position)));
  const to = level(Number.isNaN(yaw) ? 0 : yaw, pitch);
  const next = putView(view, { target: sighted(position, [yaw, Math.max(-STEEP, Math.min(STEEP, pitch)), reach]) }, locate);
  return { ...next, roll: Math.round(Math.atan2(-dot(up, to.right), dot(up, to.up)) * 1800 / Math.PI) / 10 };
}
