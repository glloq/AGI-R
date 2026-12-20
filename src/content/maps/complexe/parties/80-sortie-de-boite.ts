// Complexe, lot SORTIE-1 (greg's note 44, docs/123): R-01 leaves its capsule a trainee, its arms in
// the straitjacket (lot ROBOT-3). SORTIE-2 (greg 2026-12-20: « un ou deux robots industriels »): an
// unboxing station in the south-west corner, by the arcade — two workshop robot arms, one on each
// side of a marked spot. As R-01 drives onto the spot (a presence zone: the player's step), both arms
// lean in on it, grip, and pull the straitjacket off as they rise; then they go back up.
// The cinematic is a clip of « Animer »: the two arms (a rotation around their foot), R-01, two
// camera shots, and the action of R-01 that takes the straitjacket off as the arms pull (the gripper
// comes back). The reaction of « Orchestrer » plays it, then says so. The straitjacket is in the clip
// (its time), never in a wait of the reaction that could run apart from it.
// Nothing hidden: the zone, the reaction and its clip are in Orchestrer's list, the clip's tracks in
// Animer. The arms are the kit's workshop arm (one object each): the articulated arm of Meshs (the
// imported GLB) costs ≈ 28 objects to draw, the hall is at its « PC modeste » budget. (A zone
// rather than a button: it draws nothing.)
import type { AnimationCamera, AnimationClip } from '../../../animation/schema';
import type { Entity, Room } from '../../../room';
import type { ComplexePart } from '../commun';

export const CALL_ZONE = 'zone-atelier';
export const ARM_WEST = 'atelier-bras-ouest';
export const ARM_EAST = 'atelier-bras-est';
export const UNBOX_CLIP = 'sortie-de-boite';
export const UNBOX_REACTION = 'sortie-de-boite';
/** When the arms pull the straitjacket off (s, clip time). */
export const UNBOX_AT = 3.6;
/** Where R-01 stands for it (x, z: the middle of the zone, between the arms) and the length of the whole cinematic (s). */
export const UNBOX_SPOT: [number, number] = [0.9, 5.35];
export const UNBOX_SECONDS = 8;

/** The kit's workshop arm: its box, and its foot in it (the turret's axis, a fifth of the width in from its −x side). */
const ARM_SIZE: [number, number, number] = [0.6, 1.2, 0.5];
const FOOT = -0.5 * ARM_SIZE[0] + 0.2 * ARM_SIZE[0];
/** Feet 60 cm from R-01: leaning 30° in, the fingers come down at the straitjacket's shoulders. */
const REACH = 0.6;
const LEAN = 30;
const [sx, sz] = UNBOX_SPOT;

/** One arm, its foot at `REACH` from the spot on side `side` (−1 west, +1 east), its gripper towards R-01. */
const arm = (id: string, label: string, side: -1 | 1): Entity =>
  // Not solid: they stand by the spot, R-01 (and the walks of the tests) drive past them.
  ({ id, label, model: 'robot-arm', position: [sx + side * (REACH + FOOT), ARM_SIZE[1] / 2, sz], size: ARM_SIZE, color: '#e07b24', solid: false,
    ...(side > 0 ? { yaw: 2 } : {}) }) as Entity;

/** Leans in (gripper down on R-01), holds, rises past rest as it pulls, then settles back: angle about z, + raises the west arm's gripper. */
const leanKeys = (side: -1 | 1) => {
  const at = (degrees: number) => [0, 0, -side * degrees];
  return [
    { t: 0.8, v: at(0) }, { t: 2.6, v: at(-LEAN), ease: 'ease-in-out' },
    { t: UNBOX_AT, v: at(-LEAN) }, { t: 4.4, v: at(12), ease: 'ease-out' },
    { t: 6.4, v: at(0), ease: 'ease-in-out' },
  ];
};
/** Rotation around the arm's foot (offset from its centre). */
const pivot = (side: -1 | 1) => [-side * FOOT, -ARM_SIZE[1] / 2, 0];

export const unboxCameras: AnimationCamera[] = [
  { id: 'sortie-large', label: 'Sortie de boîte · plan large', position: [3.2, 1.6, 3.4], target: [0.8, 0.4, 5.7], fov: 55, roll: 0, orbit: 0 },
  { id: 'sortie-serre', label: 'Sortie de boîte · R-01 entre les bras', position: [1.6, 0.85, 4.2], target: [0.9, 0.45, 5.35], fov: 50, roll: 0, orbit: 0 },
];

export const unboxClip = {
  id: UNBOX_CLIP, label: 'Sortie de boîte : les bras de l’atelier', folder: 'Complexe', duration: UNBOX_SECONDS,
  // The player watches: nothing to drive, the camera held (not skippable: R-01 acts in it).
  cinematic: { lock: 'all', skippable: false },
  markers: [{ t: UNBOX_AT, label: 'Camisole retirée' }],
  tracks: [
    { id: 'bras-ouest', label: 'Bras ouest', type: 'keys', targets: [ARM_WEST], property: 'transform.rotation', pivot: pivot(-1), keys: leanKeys(-1) },
    { id: 'bras-est', label: 'Bras est', type: 'keys', targets: [ARM_EAST], property: 'transform.rotation', pivot: pivot(1), keys: leanKeys(1) },
    // R-01 stays where the zone stopped it (the camera held, nothing to drive): it looks up at the
    // arms, is freed, then is relieved. Instant actions: none of them holds the clip.
    { id: 'r01', label: 'R-01', type: 'robot', actions: [
      { t: 2.4, do: 'look', yaw: 0, pitch: 25 },
      // The moment the arms pull the straitjacket off: R-01's arms and gripper are free.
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
    put('zone', CALL_ZONE, 'Zone · poste de déballage', UNBOX_SPOT, { position: [UNBOX_SPOT[0], 0.3, UNBOX_SPOT[1]], size: [0.5, 0.6, 0.5] });
    add(arm(ARM_WEST, 'Bras de déballage ouest', -1), arm(ARM_EAST, 'Bras de déballage est', 1));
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

/** The reaction of « Orchestrer »: R-01 on the spot plays the clip, which frees it; then a word. */
export const unboxReaction = {
  id: UNBOX_REACTION, label: 'Les bras de l’atelier ôtent la camisole de R-01', group: 'Sortie de boîte',
    when: [{ on: 'turns-on', entity: CALL_ZONE }],
    once: true,
    do: [
      { do: 'play', clip: UNBOX_CLIP },
      { do: 'wait-clip', clip: UNBOX_CLIP },
      { do: 'say', text: 'Bras libérés : la pince répond (G).', seconds: 4 },
    ],
} as unknown as NonNullable<Room['reactions']>[number];
