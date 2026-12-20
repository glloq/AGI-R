// Complexe, lot SORTIE-1 (greg's note 44, docs/123): R-01 leaves its capsule a trainee, its arms in
// the straitjacket (lot ROBOT-3). The workshop's robots are parked in the south-west corner, by the
// arcade: as R-01 comes up to them (a presence zone), the AGV drives out, the drone it carries flies
// over R-01 and pulls the straitjacket off; both go back to their place. The cinematic is a clip of
// « Animer »: the two robots, R-01 placed, two camera shots, and the action of R-01 that takes the
// straitjacket off as the drone pulls it (the gripper comes back). The reaction of « Orchestrer »
// plays it, then says so. The straitjacket is in the clip (its time), never in a wait of the reaction
// that could run apart from it.
// Nothing hidden: the zone, the reaction and its clip are in Orchestrer's list, the clip's tracks in
// Animer. (A zone rather than a button: it draws nothing, and the hall is at its « PC modeste » budget.)
import type { AnimationCamera, AnimationClip } from '../../../animation/schema';
import type { Entity, Room } from '../../../room';
import type { ComplexePart } from '../commun';

export const CALL_ZONE = 'zone-atelier';
export const AGV = 'atelier-agv';
export const DRONE = 'atelier-drone';
export const UNBOX_CLIP = 'sortie-de-boite';
export const UNBOX_REACTION = 'sortie-de-boite';
/** Where the clip's drone pulls the straitjacket off (s, clip time). */
export const UNBOX_AT = 3.6;
/** Where R-01 stands for it (x, z: the middle of the zone that calls the robots) and the length of the whole cinematic (s). */
export const UNBOX_SPOT: [number, number] = [0.9, 5.35];
export const UNBOX_SECONDS = 8;

/** The AGV's place, in the south-west corner west of the arcade, and the drone on its back. */
const AGV_AT: [number, number, number] = [0.55, 0.225, 6.5];
const DRONE_AT: [number, number, number] = [0.55, 0.53, 6.5];


const robot = (id: string, label: string, model: 'agv' | 'drone', position: [number, number, number], size: [number, number, number], color: string): Entity =>
  // Not solid: parked or driving, they never block R-01 (nor a walk of the tests past them).
  ({ id, label, model, position, size, color, solid: false }) as Entity;

/** The AGV's trip, as offsets from its place: out of its corner towards R-01, back the same way. */
const AGV_OUT = [0.25, 0, -0.25];
const agvKeys = [
  { t: 1, v: [0, 0, 0] }, { t: 2.4, v: AGV_OUT, ease: 'ease-in-out' },
  { t: 5.8, v: AGV_OUT }, { t: 7.4, v: [0, 0, 0], ease: 'ease-in-out' },
];
/** The drone rides on the AGV, lifts off over R-01 (straitjacket off at UNBOX_AT), climbs with it, lands back. */
const [sx, sz] = UNBOX_SPOT;
const over: [number, number, number] = [sx - DRONE_AT[0], 0.7, sz - DRONE_AT[2]];
const droneKeys = [
  ...agvKeys.slice(0, 2),
  { t: 3.2, v: over, ease: 'ease-in-out' },
  { t: UNBOX_AT, v: over },
  { t: 4.6, v: [over[0], over[1] + 0.5, over[2]], ease: 'ease-out' },
  { t: 5.8, v: AGV_OUT, ease: 'ease-in-out' },
  ...agvKeys.slice(3),
];

export const unboxCameras: AnimationCamera[] = [
  { id: 'sortie-large', label: 'Sortie de boîte · plan large', position: [3.2, 1.6, 3.4], target: [0.8, 0.4, 5.7], fov: 55, roll: 0, orbit: 0 },
  { id: 'sortie-serre', label: 'Sortie de boîte · R-01 et le drone', position: [2.2, 0.9, 4.3], target: [0.9, 0.75, 5.4], fov: 50, roll: 0, orbit: 0 },
];

export const unboxClip = {
  id: UNBOX_CLIP, label: 'Sortie de boîte : les robots de l’atelier', folder: 'Complexe', duration: UNBOX_SECONDS,
  // The player watches: nothing to drive, the camera held (not skippable: R-01 acts in it).
  cinematic: { lock: 'all', skippable: false },
  markers: [{ t: UNBOX_AT, label: 'Camisole retirée' }],
  tracks: [
    { id: 'agv', label: 'AGV de l’atelier', type: 'keys', targets: [AGV], property: 'motion.offset', keys: agvKeys },
    { id: 'drone', label: 'Drone de l’atelier', type: 'keys', targets: [DRONE], property: 'motion.offset', keys: droneKeys, path: 'smooth' },
    // R-01 stays where the zone stopped it (the camera held, nothing to drive): it looks up at the
    // drone, is freed, then is relieved. Instant actions: none of them holds the clip.
    { id: 'r01', label: 'R-01', type: 'robot', actions: [
      { t: 2.8, do: 'look', yaw: 0, pitch: 35 },
      // The moment the drone pulls the straitjacket off: R-01's arms and gripper are free.
      { t: UNBOX_AT, do: 'straitjacket', on: false },
      { t: 4.8, do: 'look', yaw: 0, pitch: 0 },
      { t: 5, do: 'react', mood: 'relief' },
    ] },
    { id: 'plans', label: 'Plans', type: 'camera', shots: [
      { t: 0, camera: 'sortie-large' }, { t: 2.6, camera: 'sortie-serre', ease: 'ease-in-out' }, { t: 5.4, camera: 'sortie-large', ease: 'ease-in-out' },
    ] },
    { id: 'sons', label: 'Sons', type: 'events', events: [{ t: 1, do: 'sound', cue: 'lift' }, { t: UNBOX_AT, do: 'sound', cue: 'unlock' }, { t: 5, do: 'sound', cue: 'success' }] },
  ],
} as unknown as AnimationClip;

export default {
  entities: ({ add, put }) => {
    put('zone', CALL_ZONE, 'Zone · appel des robots de l’atelier', UNBOX_SPOT, { position: [UNBOX_SPOT[0], 0.3, UNBOX_SPOT[1]], size: [0.5, 0.6, 0.5] });
    add(
      robot(AGV, 'Robot de l’atelier (AGV)', 'agv', AGV_AT, [0.8, 0.45, 0.6], '#e0a526'),
      robot(DRONE, 'Drone de l’atelier', 'drone', DRONE_AT, [0.5, 0.15, 0.5], '#d9dde0'),
    );
  },
  finish: room => ({
    ...room,
    // R-01 starts a trainee; once freed, the level gives it its gripper.
    settings: { ...room.settings, trainee: true, capabilities: { ...room.settings?.capabilities, gripper: 'start' } },
    animations: {
      ...room.animations,
      clips: [...room.animations?.clips ?? [], unboxClip],
      cameras: [...room.animations?.cameras ?? [], ...unboxCameras],
    } as NonNullable<typeof room.animations>,
    // Added with the clip it plays (the level is checked once, with both).
    reactions: [...room.reactions ?? [], unboxReaction],
  }),
} satisfies ComplexePart;

/** The reaction of « Orchestrer »: R-01 in the zone plays the clip, which frees it; then a word. */
export const unboxReaction = {
  id: UNBOX_REACTION, label: 'Les robots de l’atelier ôtent la camisole de R-01', group: 'Sortie de boîte',
    when: [{ on: 'turns-on', entity: CALL_ZONE }],
    once: true,
    do: [
      { do: 'play', clip: UNBOX_CLIP },
      { do: 'wait-clip', clip: UNBOX_CLIP },
      { do: 'say', text: 'Bras libérés : la pince répond (G).', seconds: 4 },
    ],
} as unknown as NonNullable<Room['reactions']>[number];
