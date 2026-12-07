import type { AnimationCamera, AnimationClip, AnimationTrack, Animations } from './animation/schema';
import { validateAnimations } from './animation/validate';
import type { Motion, MotionTrack, Reaction, Step } from './reactions';

/**
 * The clips the reactions of a room play (v35, docs/46 § 8, ADR 0081). A mouvement, a shot of the
 * camera or an action of R-01 is stored in the reaction as written; the world hands it to the one
 * animation engine as a clip made here, from the room alone, the same way every time. Nothing of
 * this is saved in the room: the clips are rebuilt when a room is opened, with stable identifiers
 * (`~r<reaction>-<n>`), so a saved game finds them again.
 *
 * Identifiers start with « ~ »: no clip of the room can have one (`[a-z]…`), the Studio library
 * never lists them, and `isReactionClip` tells them apart.
 */

interface EntityLike {
  readonly id: string; readonly position: readonly [number, number, number]; readonly size: readonly [number, number, number];
  /** Solid boxes hide what is behind them: a shot looks for a place they leave clear. */
  readonly solid?: boolean | undefined; readonly backstage?: boolean | undefined;
}
export interface ReactionClipRoom {
  readonly spawn: readonly [number, number, number];
  readonly entities: readonly EntityLike[];
  readonly reactions?: readonly Reaction[] | undefined;
  readonly motions?: readonly Motion[] | undefined;
  readonly animations?: { readonly cameras: readonly AnimationCamera[] } | undefined;
}

export interface ReactionClips {
  readonly clips: AnimationClip[];
  readonly cameras: AnimationCamera[];
  /** The clip each action plays, by identity of the action object. */
  readonly clipOf: Map<Step, string>;
  /** Where the action behind each clip is in the room (validation reports the action, not the clip). */
  readonly pathOf: Map<string, (string | number)[]>;
  /** The clips that move each object (« Arrêter le mouvement »). */
  readonly byEntity: Map<string, string[]>;
  /** The clips that hold the camera (« Revenir au joueur »). */
  readonly shots: string[];
}

export const isReactionClip = (id: string) => id.startsWith('~');

const base = (id: string, label: string, duration: number): AnimationClip => ({
  id, label, duration: Math.max(0.05, duration), delay: 0, speed: 1, loop: 'none', end: 'hold',
  autoplay: false, phase: 0, priority: 0, tracks: [],
});

/** Duration of a mouvement: its last key. */
export const motionDuration = (tracks: readonly MotionTrack[]) => Math.max(0, ...tracks.flatMap(track => track.keys.map(key => key.t)));

/** The keys tracks of a mouvement on one object, as « Animer » writes them. */
export function motionTracks(entity: string, motion: { readonly tracks: readonly MotionTrack[]; readonly pivot?: readonly [number, number, number] | undefined; readonly path?: 'smooth' | undefined }): AnimationTrack[] {
  return motion.tracks.map((track, index): AnimationTrack => ({
    id: `k${index}`, type: 'keys', enabled: true, targets: [entity], property: track.property,
    keys: track.keys.map(key => ({ ...key })),
    ...(motion.pivot && (track.property === 'transform.rotation' || track.property === 'transform.scale') ? { pivot: [...motion.pivot] as [number, number, number] } : {}),
    ...(motion.path && track.property === 'motion.offset' ? { path: motion.path } : {}),
  }));
}

/** Distance of the camera for a framing, from the size of what it shows (m). */
const FRAMING = { wide: [4, 3.5], medium: [2.4, 2.2], close: [1.2, 1.3], follow: [2.4, 2.2], orbit: [3, 2.6] } as const;

type Vec3 = readonly [number, number, number];
const MARGIN = 0.05;

/** Whether the segment from `from` to `to` crosses the box (slab test; the ends excluded by a hair). */
function crosses(from: Vec3, to: Vec3, box: EntityLike): boolean {
  let enter = 0.001;
  let leave = 0.999;
  for (let axis = 0; axis < 3; axis++) {
    const low = box.position[axis]! - box.size[axis]! / 2 - MARGIN;
    const high = box.position[axis]! + box.size[axis]! / 2 + MARGIN;
    const delta = to[axis]! - from[axis]!;
    if (Math.abs(delta) < 1e-9) {
      if (from[axis]! < low || from[axis]! > high) return false;
      continue;
    }
    let near = (low - from[axis]!) / delta;
    let far = (high - from[axis]!) / delta;
    if (near > far) [near, far] = [far, near];
    enter = Math.max(enter, near);
    leave = Math.min(leave, far);
    if (enter > leave) return false;
  }
  return true;
}
const inside = (point: Vec3, box: EntityLike, margin: number) => [0, 1, 2].every(axis => Math.abs(point[axis]! - box.position[axis]!) <= box.size[axis]! / 2 + margin);

/** Sides tried around the subject, in degrees from the preferred one: the closest first. */
const TURNS = [0, 30, -30, 60, -60, 90, -90, 120, -120, 150, -150, 180];
/** Shares of the framing distance tried: the framing first, then closer. */
const CLOSER = [1, 0.8, 0.6, 0.45];

/**
 * Where the camera of a shot stands (docs/46 § 6.8, MV-7). From the preferred side, at the framing
 * distance and height; if a solid box of the room (a wall, a shelf) stands between the camera and
 * what it shows, or the camera would be inside one, the next place is tried: turning around the
 * subject, then lower, then closer. The order is fixed, so the place is the same every time. When
 * no place is clear, the preferred one is kept (`clear` false): « Depuis une caméra » is the way out.
 */
export function shotPlace(room: Pick<ReactionClipRoom, 'entities'>, target: Vec3, subject: string | undefined, side: readonly [number, number], distance: number, height: number): { position: [number, number, number]; clear: boolean } {
  const clamp = (value: number) => Math.max(-100, Math.min(100, value));
  const place = (turn: number, share: number, lift: number): [number, number, number] => {
    const angle = (turn * Math.PI) / 180;
    const dx = side[0] * Math.cos(angle) - side[1] * Math.sin(angle);
    const dz = side[0] * Math.sin(angle) + side[1] * Math.cos(angle);
    return [clamp(target[0] + dx * distance * share), clamp(target[1] + lift * share), clamp(target[2] + dz * distance * share)];
  };
  // What may hide the subject: solid boxes in play, except the subject and what holds the target.
  const blockers = room.entities.filter(item => item.solid === true && !item.backstage && item.id !== subject && !inside(target, item, 0));
  const clear = (camera: Vec3) => blockers.every(box => !inside(camera, box, 0.1) && !crosses(camera, target, box));
  for (const share of CLOSER) {
    for (const lift of [height, height * 0.5, 0.15]) {
      for (const turn of TURNS) {
        const camera = place(turn, share, lift);
        if (clear(camera)) return { position: camera, clear: true };
      }
    }
  }
  return { position: place(0, 1, height), clear: false };
}

/**
 * A virtual camera that frames `entity`, preferably from the side of the player's start (where it
 * is usually seen from), at a place no solid box hides it from (`shotPlace`). Computed from the room
 * only: deterministic.
 */
export function framingCamera(id: string, room: Pick<ReactionClipRoom, 'spawn' | 'entities'>, entity: EntityLike, framing: keyof typeof FRAMING): AnimationCamera {
  const [x, y, z] = entity.position;
  const largest = Math.max(...entity.size);
  const [least, factor] = FRAMING[framing];
  const distance = Math.max(least, largest * factor);
  let dx = room.spawn[0] - x;
  let dz = room.spawn[2] - z;
  const length = Math.hypot(dx, dz);
  if (length < 1e-3) { dx = 0; dz = 1; } else { dx /= length; dz /= length; }
  const { position } = shotPlace(room, [x, y, z], entity.id, [dx, dz], distance, 0.35 * distance + 0.3);
  return {
    id, label: `Plan sur ${entity.id}`,
    position,
    target: [x, y, z],
    ...(framing === 'follow' ? { follow: entity.id } : {}),
    fov: 50, roll: 0, orbit: framing === 'orbit' ? 20 : 0,
  };
}

/** A camera that keeps R-01 in sight, from above its starting place, where no solid box hides it. */
function robotCamera(id: string, room: Pick<ReactionClipRoom, 'spawn' | 'entities'>, framing: keyof typeof FRAMING): AnimationCamera {
  const [x, y, z] = room.spawn;
  const distance = FRAMING[framing][0];
  // The camera looks at R-01's body, a little above the floor of its start.
  const target: Vec3 = [x, y + 0.2, z];
  const { position } = shotPlace(room, target, undefined, [0.6, 0.8], distance, 1 + distance * 0.4);
  return { id, label: 'Plan sur R-01', position, target: [x, y, z], follow: 'robot', fov: 50, roll: 0, orbit: framing === 'orbit' ? 20 : 0 };
}

/** Every action of the reactions with its path in the room (lists inside lists included). */
function* stepsWithPaths(steps: readonly Step[], path: (string | number)[]): Generator<{ step: Step; path: (string | number)[]; before: Step | undefined }> {
  for (let index = 0; index < steps.length; index++) {
    const step = steps[index]!;
    const at = [...path, index];
    yield { step, path: at, before: steps[index - 1] };
    if (step.do === 'repeat') yield* stepsWithPaths(step.steps, [...at, 'steps']);
    else if (step.do === 'if') {
      yield* stepsWithPaths(step.then, [...at, 'then']);
      if (step.else) yield* stepsWithPaths(step.else, [...at, 'else']);
    }
  }
}

export function reactionClips(room: ReactionClipRoom): ReactionClips {
  const result: ReactionClips = { clips: [], cameras: [], clipOf: new Map(), pathOf: new Map(), byEntity: new Map(), shots: [] };
  const entities = new Map(room.entities.map(entity => [entity.id, entity]));
  const motions = new Map((room.motions ?? []).map(motion => [motion.id, motion]));
  const cameraOfStep = new Map<Step, string>();
  (room.reactions ?? []).forEach((reaction, reactionIndex) => {
    let count = 0;
    const label = `Réaction « ${reaction.label} »`;
    const lock = reaction.lock ?? 'move';
    const add = (step: Step, path: (string | number)[], clip: AnimationClip, entity?: string) => {
      result.clips.push(clip);
      result.clipOf.set(step, clip.id);
      result.pathOf.set(clip.id, path);
      if (entity) result.byEntity.set(entity, [...(result.byEntity.get(entity) ?? []), clip.id]);
    };
    for (const { step, path, before } of stepsWithPaths(reaction.do, ['reactions', reactionIndex, 'do'])) {
      const id = `~r${reactionIndex}-${count}`;
      switch (step.do) {
        case 'animate': case 'motion': {
          count++;
          const motion = step.do === 'animate' ? step : motions.get(step.motion);
          if (!motion) break;
          const clip = base(id, label, motionDuration(motion.tracks));
          clip.tracks = motionTracks(step.entity, motion);
          add(step, path, clip, step.entity);
          break;
        }
        case 'behave': {
          count++;
          const timed = typeof step.for === 'number';
          const clip = { ...base(id, label, timed ? step.for as number : 600), loop: timed ? 'none' : 'loop', end: 'reset' } as AnimationClip;
          clip.tracks = [{ id: 'b', type: 'behaviour', enabled: true, targets: [step.entity], property: step.property, behaviour: step.behaviour, params: { ...step.params }, start: 0 }];
          add(step, path, clip, step.entity);
          break;
        }
        case 'shot': {
          count++;
          let camera = step.camera;
          if (step.of !== undefined) {
            camera = `~c${reactionIndex}-${count}`;
            const subject = step.of === 'robot' ? undefined : entities.get(step.of);
            if (step.of === 'robot') result.cameras.push(robotCamera(camera, room, step.framing));
            else if (subject) result.cameras.push(framingCamera(camera, room, subject, step.framing));
            else camera = undefined;
          }
          if (camera === undefined) break;
          cameraOfStep.set(step, camera);
          const previous = step.glide && before?.do === 'shot' && step.start !== 'with' ? cameraOfStep.get(before) : undefined;
          const clip = { ...base(id, label, step.seconds), end: 'reset', cinematic: { lock, skippable: false } } as AnimationClip;
          const glide = Math.min(1, step.seconds / 2);
          clip.tracks = [{
            id: 'c', type: 'camera', enabled: true, path: 'linear',
            shots: previous ? [{ t: 0, camera: previous }, { t: glide, camera, ease: 'ease-in-out' }] : [{ t: 0, camera }],
          }];
          add(step, path, clip);
          result.shots.push(id);
          break;
        }
        case 'robot': {
          count++;
          const clip = { ...base(id, label, 0.05), cinematic: { lock, skippable: false } } as AnimationClip;
          clip.tracks = [{ id: 'r', type: 'robot', enabled: true, actions: [{ t: 0, ...step.action } as never] }];
          add(step, path, clip);
          break;
        }
        default: break;
      }
    }
  });
  return result;
}

/** Whether an action plays a clip and the reaction waits for its end before going on. */
export function stepWaitsForClip(step: Step): boolean {
  return step.do === 'animate' || step.do === 'motion' || step.do === 'shot' || step.do === 'robot' || (step.do === 'behave' && typeof step.for === 'number');
}

/**
 * Checks the clips the reactions make with the rules of « Animer » (values in range, properties the
 * object accepts, keys in order, camera and robot rules), and reports each issue at the action
 * that made the clip. Called by the room schema after the reactions themselves are checked.
 */
export function validateReactionClips<E extends EntityLike & { readonly label: string; readonly solid: boolean; readonly mechanism?: { readonly type: string } | undefined }>(
  room: ReactionClipRoom & { readonly entities: readonly E[]; readonly links: readonly { readonly from: string; readonly to: string }[]; readonly animations?: Animations | undefined },
  kindOf: (entity: E) => 'boolean' | 'number' | undefined,
  issue: (path: (string | number)[], message: string) => void,
) {
  const made = reactionClips(room);
  if (!made.clips.length) return;
  const own = room.animations?.clips ?? [];
  const gestures = (room.animations as { readonly gestures?: Animations['gestures'] } | undefined)?.gestures;
  const animations: Animations = { clips: [...own, ...made.clips], cameras: [...(room.animations?.cameras ?? []), ...made.cameras], ...(gestures ? { gestures } : {}) };
  const reported = new Set<string>();
  validateAnimations({ ...room, animations }, kindOf, (path, message) => {
    if (path[0] !== 'animations' || path[1] !== 'clips' || typeof path[2] !== 'number' || path[2] < own.length) return;
    const at = made.pathOf.get(animations.clips[path[2]]!.id);
    if (!at) return;
    const key = `${at.join('.')}|${message}`;
    if (reported.has(key)) return;
    reported.add(key);
    issue(at, message);
  });
}
