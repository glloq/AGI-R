// Complexe, lot SORTIE-3 (greg's note 44 and his scene, 2026-12-20): R-01 leaves its capsule a
// trainee, its arms in the straitjacket (lot ROBOT-3). In the south-west corner of the hall, the
// unboxing station: a turntable, a workshop robot arm (an articulated model: its joints are the
// curves of « Animer ») and a bin. R-01 drives onto the turntable (a presence zone: the player's
// step) and the cinematic plays: the turntable holds R-01 by its tracks, lifts it and turns its back
// to the arm; the arm comes down over it, grips the straitjacket from above and pulls it backwards —
// a first try that fails (the straitjacket stretches and snaps back: the gag), then a harder one
// that takes it; a short pause, it shows it around, and throws it into the bin. The turntable sets
// R-01 down, its arms and gripper free.
// Nothing hidden: the zone, the reaction and its clip are in Orchestrer's list, the clip's tracks
// (the arm's joints, the turntable, R-01's actions, the shots) in Animer. (The first version,
// SORTIE-1: an AGV and a drone; SORTIE-2, two arms of the kit leaning in: both withdrawn.)
// Budget: the arm is an imported articulated model (≈ 28 objects to draw); greg lets the hall go
// over its « PC modeste » budget for it (2026-12-20: up to 200-300 % while testing).
import type { AnimationCamera, AnimationClip } from '../../../../src/content/animation/schema';
import type { Entity, Room } from '../../../../src/content/room';
import { robotArmEntity } from '../../../../src/content/robot-arm-prefabs';
import { createFormPiece, withFormChange } from '../../../../src/content/forms';
import type { ComplexePart } from '../../../../src/content/maps/complexe/commun';

export const CALL_ZONE = 'zone-atelier';
export const TURNTABLE = 'atelier-plateau';
export const ARM = 'atelier-bras';
export const BIN = 'atelier-bac';
export const UNBOX_CLIP = 'sortie-de-boite';
export const UNBOX_REACTION = 'sortie-de-boite';
/** The turntable's middle (x, z): R-01 stops on it. */
export const UNBOX_SPOT: [number, number] = [0.9, 5.4];
/** The arm's foot (x, z) and its scale (its file is 2 m high at rest: ≈ 1 m here). */
const ARM_FOOT: [number, number] = [0.3, 6.1];
const ARM_SCALE = 0.5;
/** The bin the straitjacket is thrown into (x, z). */
const BIN_AT: [number, number] = [0.25, 5.45];
/** R-01's heading on the turntable: its back to the arm (heading 0 faces −Z, + turns to the left). */
export const UNBOX_HEADING = Math.round(Math.atan2(ARM_FOOT[0] - UNBOX_SPOT[0], ARM_FOOT[1] - UNBOX_SPOT[1]) * 180 / Math.PI);
/** When the first (failed) pull, the second that takes the straitjacket, and the drop come (s, clip time). */
export const TUG_AT = 5.8;
export const TAKE_AT = 7.3;
export const DROP_AT = 12.3;
export const UNBOX_SECONDS = 15.5;
/** How high the turntable lifts R-01 (m). */
const LIFT = 0.1;

/** The turntable: a low square platform of « Plateformes », solid (it carries R-01 when it lifts). */
function turntable(): Entity {
  let made = createFormPiece({ entities: [] }, 'platform', UNBOX_SPOT[0], UNBOX_SPOT[1]);
  for (const [key, value] of Object.entries({ w: 0.6, d: 0.6, h: 0.05, style: 4, edge: 2 })) made = withFormChange(made, { param: [key, value] });
  return { ...made, id: TURNTABLE, label: 'Plateau tournant du poste de déballage' } as Entity;
}

/**
 * Poses of the arm, solved once against its file (joints in degrees, as « Animer » shows them: a
 * share of 1 is 100°): its base turned towards a place, shoulder, elbow and wrist putting the grip
 * point (between the fingers) where the scene needs it, the wrist pointing down.
 */
type Pose = readonly [base: number, shoulder: number, elbow: number, wrist: number];
const towards = ([x, z]: readonly [number, number]) => Math.round(Math.atan2(-(z - ARM_FOOT[1]), x - ARM_FOOT[0]) * 180 / Math.PI);
const AT_ROBOT = towards(UNBOX_SPOT);
const POSES = {
  park: [20, 10, 32, -60],
  over: [AT_ROBOT, -34, 76, -68],
  grip: [AT_ROBOT, -26, 38, -40],
  tug: [AT_ROBOT, -30, 48, -68],
  pull: [AT_ROBOT, -16, 46, -76],
  show: [AT_ROBOT - 20, 10, 32, -60],
  showLeft: [AT_ROBOT + 20, 10, 32, -30],
  bin: [towards(BIN_AT), -4, 14, -56],
} satisfies Record<string, Pose>;
/** Fingers: open (apart) or closed on the straitjacket. */
const OPEN = [12, -12] as const;
const SHUT = [-10, 10] as const;

/** The arm's moves: [time, pose, ease of the move that ends there]. */
const moves: [number, Pose, string?][] = [
  [0, POSES.park], [3, POSES.park], [4.5, POSES.over, 'ease-in-out'], [5.3, POSES.grip, 'ease-out'],
  // The first try: a short pull back that does not take it; back to the grip as it snaps back.
  [5.8, POSES.grip], [6.3, POSES.tug, 'ease-out'], [6.8, POSES.grip, 'ease-in-out'],
  // The second, harder and faster: back and up, the straitjacket comes.
  [7.2, POSES.grip], [7.6, POSES.pull, 'ease-in'], [8.6, POSES.show, 'ease-out'],
  // A short pause, then it shows it around (never from below: its inside is not modelled).
  [9, POSES.show], [9.8, POSES.showLeft, 'ease-in-out'], [10.6, POSES.show, 'ease-in-out'],
  [12, POSES.bin, 'ease-in-out'], [12.6, POSES.bin], [14, POSES.park, 'ease-in-out'],
];
const joints = ['base', 'epaule', 'coude', 'poignet'] as const;
const jointLabels = { base: 'Base', epaule: 'Épaule', coude: 'Coude', poignet: 'Poignet' } as const;
const jointTrack = (joint: number) => ({
  id: `bras-${joints[joint]}`, label: `Bras · ${jointLabels[joints[joint]!]}`, type: 'keys', targets: [ARM], property: 'model.part', part: joints[joint],
  keys: moves.map(([t, pose, ease]) => ({ t, v: pose[joint]! / 100, ...(ease ? { ease } : {}) })),
});
const fingerTrack = (side: 0 | 1) => ({
  id: `bras-pince-${side ? 'droite' : 'gauche'}`, label: `Bras · doigt ${side ? 'droit' : 'gauche'}`, type: 'keys', targets: [ARM], property: 'model.part', part: side ? 'pince-droite' : 'pince-gauche',
  keys: [
    { t: 0, v: OPEN[side] / 100 }, { t: 5.3, v: OPEN[side] / 100 }, { t: 5.6, v: SHUT[side] / 100, ease: 'ease-out' },
    { t: 12.1, v: SHUT[side] / 100 }, { t: 12.4, v: OPEN[side] / 100, ease: 'ease-out' },
  ],
});

/** The turntable's turn: as R-01's for the way it comes on in the usual path (from the north-east). */
const TURN = 166;

export const unboxCameras: AnimationCamera[] = [
  { id: 'sortie-large', label: 'Sortie de boîte · plan large', position: [1.9, 1.7, 4.3], target: [0.6, 0.45, 5.75], fov: 55, roll: 0, orbit: 0 },
  { id: 'sortie-serre', label: 'Sortie de boîte · la pince sur la camisole', position: [0.15, 1.15, 4.25], target: [0.65, 0.5, 5.7], fov: 55, roll: 0, orbit: 0 },
];

export const unboxClip = {
  id: UNBOX_CLIP, label: 'Sortie de boîte : le bras de l’atelier ôte la camisole', folder: 'Complexe', duration: UNBOX_SECONDS, end: 'hold',
  // The player watches: nothing to drive, the camera held (not skippable: R-01 acts in it).
  cinematic: { lock: 'all', skippable: false },
  markers: [{ t: TUG_AT, label: '1er essai (raté)' }, { t: TAKE_AT, label: 'Camisole prise' }, { t: DROP_AT, label: 'Jetée dans le bac' }],
  tracks: [
    // The turntable lifts R-01 (solid, it carries it), turns, and sets it down at the end.
    { id: 'plateau-levee', label: 'Plateau · levée', type: 'keys', targets: [TURNTABLE], property: 'motion.offset', keys: [
      { t: 0.4, v: [0, 0, 0] }, { t: 1.4, v: [0, LIFT, 0], ease: 'ease-in-out' }, { t: 14, v: [0, LIFT, 0] }, { t: 15, v: [0, 0, 0], ease: 'ease-in-out' },
    ] },
    { id: 'plateau-tour', label: 'Plateau · rotation', type: 'keys', targets: [TURNTABLE], property: 'transform.rotation', keys: [
      { t: 1.5, v: [0, 0, 0] }, { t: 3.5, v: [0, TURN, 0], ease: 'ease-in-out' },
    ] },
    ...joints.map((_, joint) => jointTrack(joint)),
    fingerTrack(0), fingerTrack(1),
    // R-01: turned with the turntable (its back to the arm), then the straitjacket's gestures.
    // Instant actions: none of them holds the clip.
    { id: 'r01', label: 'R-01', type: 'robot', actions: [
      { t: 1.5, do: 'carried', heading: UNBOX_HEADING, seconds: 2, ease: 'ease-in-out', about: UNBOX_SPOT },
      { t: TUG_AT, do: 'jacket-tug', hard: false, entity: '', part: '' },
      { t: 6.2, do: 'react', mood: 'surprise' },
      { t: TAKE_AT, do: 'jacket-take', entity: ARM, part: 'poignet' },
      { t: DROP_AT, do: 'jacket-drop', rest: 0, into: '' },
      { t: 13, do: 'react', mood: 'relief' },
    ] },
    { id: 'plans', label: 'Plans', type: 'camera', shots: [
      { t: 0, camera: 'sortie-large' }, { t: 4.2, camera: 'sortie-serre', ease: 'ease-in-out' }, { t: 8.4, camera: 'sortie-large', ease: 'ease-in-out' },
    ] },
    { id: 'sons', label: 'Sons', type: 'events', events: [
      { t: 0.4, do: 'sound', cue: 'lift' }, { t: 5.5, do: 'sound', cue: 'click' }, { t: TUG_AT, do: 'sound', cue: 'error' },
      { t: TAKE_AT, do: 'sound', cue: 'unlock' }, { t: 12.8, do: 'sound', cue: 'thud' }, { t: 13, do: 'sound', cue: 'success' },
    ] },
  ],
} as unknown as AnimationClip;

export default {
  entities: ({ add, put }) => {
    put('zone', CALL_ZONE, 'Zone · plateau du poste de déballage', UNBOX_SPOT, { position: [UNBOX_SPOT[0], 0.3, UNBOX_SPOT[1]], size: [0.4, 0.6, 0.4] });
    add(
      turntable(),
      // Not solid: it reaches over R-01 and the bin; nothing walks into its foot in the corner.
      { ...robotArmEntity(ARM, [ARM_FOOT[0], 0, ARM_FOOT[1]], ARM_SCALE), label: 'Bras de l’atelier (déballage)', solid: false },
      { id: BIN, label: 'Bac de la camisole', model: 'robot-parts-bin', position: [BIN_AT[0], 0.15, BIN_AT[1]], size: [0.5, 0.3, 0.35], yaw: 1, color: '#5a6b78', solid: true } as Entity,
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

/** The reaction of « Orchestrer »: R-01 on the turntable plays the clip, which frees it; then a word. */
export const unboxReaction = {
  id: UNBOX_REACTION, label: 'Le bras de l’atelier ôte la camisole de R-01', group: 'Sortie de boîte',
  when: [{ on: 'turns-on', entity: CALL_ZONE }],
  once: true,
  do: [
    { do: 'play', clip: UNBOX_CLIP },
    { do: 'wait-clip', clip: UNBOX_CLIP },
    { do: 'say', text: 'Bras libérés : R les sort, G saisit.', seconds: 4 },
  ],
} as unknown as NonNullable<Room['reactions']>[number];
