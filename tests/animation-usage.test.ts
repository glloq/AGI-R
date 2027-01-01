import { expect, test } from 'vitest';
import { clipSchema, type AnimationClip, type Animations } from '../src/content/animation/schema';
import { clipUsage, clipUsages, clipsByUsage, newClipFor, usageLabels } from '../src/content/animation/usage';
import { clipBounds, frame } from '../src/apps/animation-editor/framing';
import { pictureShot } from '../src/apps/animation-editor/step-pictures';
import { EDITOR_LIMITS } from '../src/runtime/orbit-camera';

const clipOf = (id: string, tracks: AnimationClip['tracks'], more: Partial<AnimationClip> = {}): AnimationClip =>
  ({ id, label: id, duration: 4, delay: 0, speed: 1, loop: 'none', end: 'hold', autoplay: false, phase: 0, priority: 0, tracks, ...more });
const fan: AnimationClip['tracks'][number] = { id: 'spin', type: 'behaviour', enabled: true, targets: ['fan'], property: 'transform.rotation', behaviour: 'spin', params: {}, start: 0 };
const roomOf = (clips: AnimationClip[], entities: { id: string; mechanism?: { type: string; clip?: string } }[] = []) =>
  ({ entities, links: [], animations: { clips, cameras: [] } satisfies Animations });

test('l’usage d’une animation se lit dans ce qu’elle contient et dans ce qui la démarre', () => {
  const alone = clipOf('alone', [fan], { autoplay: true, loop: 'loop' });
  const waiting = clipOf('waiting', [fan]);
  const commanded = clipOf('commanded', [fan], { autoplay: true });
  const started = clipOf('started', [fan], { autoplay: true });
  const sequence = clipOf('sequence', [{ id: 'e', type: 'events', enabled: true, events: [{ t: 0, do: 'play', clip: 'started' }] }], { autoplay: true });
  const robot = clipOf('robot', [fan, { id: 'r', type: 'robot', enabled: true, actions: [{ t: 0, do: 'grip' }] }]);
  const filmed = clipOf('filmed', [{ id: 'r', type: 'robot', enabled: true, actions: [{ t: 0, do: 'grip' }] }, { id: 'c', type: 'camera', enabled: true, shots: [{ t: 0, camera: 'cam' }], path: 'linear' }]);
  const locked = clipOf('locked', [fan], { autoplay: true, cinematic: { lock: 'all', skippable: false } });
  // A robot animation that takes the controls meanwhile stays where the author made it.
  const escorted = clipOf('escorted', [{ id: 'r', type: 'robot', enabled: true, actions: [{ t: 0, do: 'grip' }] }], { cinematic: { lock: 'move', skippable: false } });
  const room = roomOf([alone, waiting, commanded, started, sequence, robot, filmed, locked, escorted], [
    { id: 'start', mechanism: { type: 'animation', clip: 'commanded' } },
    // A block that only reads a clip does not command it.
    { id: 'state', mechanism: { type: 'animation-state', clip: 'alone' } },
  ]);
  expect(clipUsage(room, alone)).toBe('ambience');
  expect(clipUsage(room, waiting)).toBe('mechanism');
  expect(clipUsage(room, commanded)).toBe('mechanism');
  expect(clipUsage(room, started)).toBe('mechanism');
  expect(clipUsage(room, sequence)).toBe('sequence');
  expect(clipUsage(room, robot)).toBe('robot');
  expect(clipUsage(room, filmed)).toBe('cinematic');
  expect(clipUsage(room, locked)).toBe('cinematic');
  expect(clipUsage(room, escorted)).toBe('robot');
  const sorted = clipsByUsage(room);
  expect(Object.keys(sorted)).toEqual([...clipUsages]);
  expect(sorted.mechanism.map(clip => clip.id)).toEqual(['waiting', 'commanded', 'started']);
  expect(clipsByUsage({ entities: [], links: [] })).toEqual({ ambience: [], mechanism: [], sequence: [], cinematic: [], robot: [] });
  for (const usage of clipUsages) expect(usageLabels[usage][0].length).toBeGreaterThan(0);
});

test('une animation créée pour un usage est valide et classée dans cet usage', () => {
  for (const usage of clipUsages) {
    const made = newClipFor(undefined, usage, 'cam');
    expect(clipSchema.parse(made), usage).toEqual(made);
    expect(clipUsage(roomOf([made]), made), usage).toBe(usage);
  }
  // A cinematic without any virtual camera has no camera track yet, and is still a cinematic.
  const bare = newClipFor(undefined, 'cinematic');
  expect(bare.tracks).toEqual([]);
  expect(clipUsage(roomOf([bare]), bare)).toBe('cinematic');
  expect(newClipFor(undefined, 'ambience')).toMatchObject({ autoplay: true, loop: 'loop' });
  expect(newClipFor(undefined, 'mechanism')).toMatchObject({ autoplay: false, loop: 'none' });
  // The name counts the animations of the room, and the id stays unique.
  const second = newClipFor({ clips: [newClipFor(undefined, 'robot')], cameras: [] }, 'robot');
  expect(second.label).toBe('Robot 2');
  expect(second.id).toBe('robot-2');
});

test('le cadrage couvre ce que l’animation anime, trajet compris', () => {
  const table = { position: [1, 0.4, 2] as [number, number, number], size: [1, 0.8, 0.6] as [number, number, number] };
  const entity = (id: string) => (id === 'table' ? table : undefined);
  const still = clipOf('still', [{ id: 'k', type: 'keys', enabled: true, targets: ['table', 'gone'], property: 'transform.rotation', keys: [{ t: 0, v: [0, 0, 0] }, { t: 1, v: [0, 90, 0] }] }]);
  expect(clipBounds(still, entity)).toEqual({ min: [0.5, 0, 1.7], max: [1.5, 0.8, 2.3] });
  const moving = clipOf('moving', [{ id: 'k', type: 'keys', enabled: true, targets: ['table'], property: 'motion.offset', keys: [{ t: 0, v: [0, 0, 0] }, { t: 1, v: [3, 0, -1] }] }]);
  expect(clipBounds(moving, entity)).toEqual({ min: [0.5, 0, 0.7], max: [4.5, 0.8, 2.3] });
  // A ready-made move is sampled over the clip: the box reaches the end of its stroke.
  const shuttle = clipOf('shuttle', [{ id: 'b', type: 'behaviour', enabled: true, targets: ['table'], property: 'motion.offset', behaviour: 'slide', params: { travel: [2, 0, 0], period: 4 }, start: 0 }]);
  const reached = clipBounds(shuttle, entity)!;
  expect(reached.min[0]).toBeCloseTo(0.5, 5);
  expect(reached.max[0]).toBeCloseTo(3.5, 1);
  // The robot track: where the robot stands and where it is sent.
  const drive = clipOf('drive', [{ id: 'r', type: 'robot', enabled: true, actions: [{ t: 0, do: 'goto', to: [4, -3], timeout: 12, otherwise: 'continue' }, { t: 1, do: 'grip' }] }]);
  const driven = clipBounds(drive, entity, [0, 0, 0])!;
  expect(driven.min[2]).toBeCloseTo(-3.25, 5);
  expect(driven.max[0]).toBeCloseTo(4.25, 5);
  // Nothing with a place: the caller shows the whole room instead.
  expect(clipBounds(clipOf('sound', [{ id: 'e', type: 'events', enabled: true, events: [{ t: 0, do: 'sound', cue: 'click' }] }]), entity)).toBeUndefined();
  expect(clipBounds(drive, entity)).toBeDefined();
});

test('la vue se place au milieu du sujet, assez loin pour le voir entier', () => {
  const small = frame({ min: [0, 0, 0], max: [1, 1, 1] });
  const large = frame({ min: [-4, 0, -3], max: [4, 2, 3] });
  expect(small.focus).toEqual([0.5, 0.5, 0.5]);
  expect(large.focus).toEqual([0, 1, 0]);
  expect(large.distance).toBeGreaterThan(small.distance);
  expect(small.distance).toBeGreaterThanOrEqual(1.2);
  expect(frame({ min: [-500, 0, -500], max: [500, 10, 500] }).distance).toBe(EDITOR_LIMITS.maxDistance);
  // From above the camera looks down; a wide view needs less distance for a wide subject.
  expect(frame({ min: [0, 0, 0], max: [1, 1, 1] }, true).pitch).toBe(EDITOR_LIMITS.maxPitch);
  const wide = { min: [0, 0, 0] as [number, number, number], max: [8, 0.5, 1] as [number, number, number] };
  expect(frame(wide, false, 3).distance).toBeLessThan(frame(wide, false, 1).distance);
});

test('la boîte d’une barrière qui se lève contient la barrière levée', () => {
  const lift = clipOf('lift', [{ id: 'k', type: 'keys', enabled: true, targets: ['bar'], property: 'transform.rotation', pivot: [0, 0, -1], keys: [{ t: 0, v: [0, 0, 0] }, { t: 1, v: [-90, 0, 0] }] }]);
  const bounds = clipBounds(lift, () => ({ position: [0, 1, 0], size: [0.1, 0.1, 2] }))!;
  expect(bounds.max[1]).toBeCloseTo(3, 1);
  expect(bounds.max[2]).toBeCloseTo(1, 1);
  expect(bounds.min[1]).toBeCloseTo(0.95, 5);
});

test('l’image d’une étape coupe ce qui est devant et tourne autour d’un objet caché', () => {
  const model = { key: 'arm', at: [0, 1, 0] as const, size: [1, 1, 1] as const, yaw: 0 };
  const open = pictureShot(model, []);
  expect(open.position[0]).toBeGreaterThan(0);
  // A wall farther than the object's own box is cut away, and so changes nothing.
  const distance = Math.hypot(...open.position.map((value, axis) => value - model.at[axis]!));
  expect(open.near).toBeGreaterThan(distance / 2);
  expect(pictureShot(model, [{ id: 'far', position: [1.5, 1, 1.5], size: [0.1, 3, 0.1] }])).toEqual(open);
  // A wall right against it, on the usual side: seen from the other one.
  expect(pictureShot(model, [{ id: 'bricks', position: [0.45, 1, 0.5], size: [0.5, 2, 0.1] }]).position[0]).toBeLessThan(0);
});
