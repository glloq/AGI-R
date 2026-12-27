import { sliceGap } from '../loading/browser';
import { Box3, BufferGeometry, CanvasTexture, Color, CylinderGeometry, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Quaternion, SRGBColorSpace, Vector3, type Object3D, type Vector3Tuple } from 'three';
import { BatteryCells } from './battery-cells';
import { createOverheatLed, disposeLed, placeOnBack } from './overheat-led';
import type { RobotModeId } from '../content/robot-modes';
import { bulky, holdAhead, holdHeight, robotDimensions } from '../runtime/robot';
import { HEAD, HUMANOID_LIFT } from '../runtime/robot-body';
import { jumpPower } from '../runtime/terrain';
import { Spring, type SuspensionPose } from '../runtime/suspension';
import type { MoodPose } from '../runtime/robot-mood';
import { patchTones } from './bd-tones';
import { patchFeet } from './ink-feet';
import { OUTLINE_MARKED } from './outline';
import { RobotPart, RobotSkin } from './robot-skin';
import type { GripEvent, RobotRig, UseEvent } from './robot-rig';
import { THROW_AT, THROW_SECONDS, GRIP_SECONDS, gripKeys, handOpening, reachPose, sampleGrip, USE_SECONDS, useSteps, type GripKey } from './robot-grip';
import { BodyLife, type BodyOffsets } from './robot-body-life';
import { newStairPose, stairWalk, type StairFlight, type StairPose } from './robot-stair-walk';
import { ArmLife } from './robot-arm-life';

/** The beta R-01 (greg's Blender model, converted by tools/robot-beta/convert.mjs), under the game's folder. */
export const BETA_ROBOT_FILE = 'robot/r01-beta.glb';
/** The trainee's straitjacket (greg's AGIR_R4_traineeVest, tools/robot-beta/convert-vest.mjs), in the hull's frame: fetched only for a trainee. */
export const BETA_VEST_FILE = 'robot/r01-vest.glb';
/** How long the straitjacket takes to fly off R-01 when other robots free its arms (lot SORTIE-1), ms. */
export const DOFF_MS = 900;
/** Lot SORTIE-3: the straitjacket pulled in vain (stretch, beat, snap back), and falling once let go (s). */
export const TUG_SECONDS = 0.9;
export const DROP_SECONDS = 0.6;
/** Its triangle budget (docs: robot-beta/blender-export-r01.md), grousers included. */
export const BETA_ROBOT_BUDGET = 3000;

/** Grousers run around each belt, as on the low-poly robot. */
const GROUSERS = 16;
/** Their modelled height is kept to this share (2.4 cm stood proud of a 11 cm belt). */
const GROUSER_FLATTEN = 0.4;
/** How far the hull sinks onto the tracks while a jump charges (m). */
const CROUCH = 0.03;
/** The head out of the upright hull in the humanoid mode: the piston slides it out a little (m). */
const HUMANOID_PISTON = 0.03;
/** RIG-15: the neck's second stage, long enough for its highest head, and what stays in at each end (m). */
const STAGE_LENGTH = 0.15;
const STAGE_OVERLAP = 0.015;
/** Longest stroke of the telescopic shins (m), unless the model's knee slide says (its `agirMax`). */
const SHIN_STROKE = 0.12;
/** The shins lean about the feet within this range (rad, −: top forward), whatever the hull does. */
const LEAN_RANGE = [-0.75, 0.35] as const;
/**
 * RIG-2 (greg 2026-12-20: « plus souple lors des mouvements ») : the hull carries its inertia. It
 * leans back as the robot speeds up and dips forward as it brakes (rad per m/s²), leans out of a
 * turn (rad per m/s × rad/s) and twists a little behind the tracks when it turns on the spot (rad
 * per rad/s); springs a little loose, so that it settles with one small swing. The legs follow
 * (`fitLegs`). Standing, the hull also sinks forward as a landing presses it down (rad per m).
 */
const SWAY = { accel: 0.04, turn: 0.07, twist: 0.035, pitch: 0.12, roll: 0.07, yaw: 0.08, landing: 2.2 } as const;
const SWAY_SPRING = { frequency: 7.5, damping: 0.42 } as const;
/**
 * RIG-7 (greg 2026-12-20 6 h 49): on its legs, the robot leans where it goes, gently in the tall
 * tank, more standing: forwards with its speed (rad per m/s) and into a turn (rad per m/s × rad/s,
 * at most `roll`). The compact tank keeps its old lean out of the turns.
 */
const LEAN_INTO: Record<RobotModeId, { forward: number; turn: number; roll: number }> = {
  compact: { forward: 0, turn: -SWAY.turn, roll: SWAY.roll },
  tall: { forward: 0.025, turn: 0.03, roll: 0.06 },
  humanoid: { forward: 0.06, turn: 0.06, roll: 0.12 },
};
/** Share of a deck's lean each form makes up for with its body, and how far (rad): the head makes up for the rest. */
const BACK_UP: Record<RobotModeId, { share: number; pitch: number; roll: number }> = {
  compact: { share: 0.25, pitch: 0.08, roll: 0.06 },
  tall: { share: 0.6, pitch: 0.2, roll: 0.18 },
  humanoid: { share: 0.9, pitch: 0.32, roll: 0.3 },
};
/** RIG-13 (greg 2026-12-22): the inner track rises off the ground in a turn, by this share of the feet's gap. */
const INNER_LIFT = 0.5;
/** Smoothing of the speed read from the positions (s): the world moves in steps. */
const SPEED_SMOOTH = 0.08;
/** Share of the shins' stroke folded away while a humanoid jump charges (the knees bend). */
const JUMP_FOLD = 0.8;
/** Share of the gap to the target pose closed per second, outside a change of mode. */
const BLEND_RATE = 7;
/**
 * RIG-3 (greg 2026-12-20: transitions plus réalistes) : a change of mode is a sequence, eased in
 * and out, not one exponential blend. The head's piston goes in first and comes out last; the
 * legs work in the middle; the neck turns with the legs, so that it keeps its attitude in the
 * room while the hull stands up or lies down around it. Windows: shares of the change's duration.
 */
const CHANGE_SECONDS = { stand: 0.85, other: 0.45 } as const;
const WINDOWS = { pistonIn: [0, 0.4], pistonOut: [0.55, 1], legs: [0.15, 0.9], alone: [0, 1] } as const;
const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
/** Humanoid (greg, 2026-12-15; straighter 2026-12-20, nearly upright 2026-12-22): the hull leans back (rad, ~1°)… */
const HUMANOID_LEAN = 0.02;
/** …the thighs stay off the vertical (rad), the knees ahead of the hips… */
const KNEE_BEND = 0.3;
/** …and the neck's cylinder leans forward in the hull (rad; greg 2026-12-22, RIG-14). */
const HUMANOID_NECK = -0.12;
/** Steps of the stand-up table: the legs' joints measured along the change of mode. */
const STAND_STEPS = 12;
/** Bottom of a humanoid jump's charge (greg, 2026-12-15): the body comes straight down (m) and
 * leans forward a little (rad), like a person about to jump; the knees bend to follow. */
const JUMP_DROP = 0.08;
const JUMP_LEAN = 0.18;
/** RIG-11b (greg 2026-12-21 5 h 53): standing, how far the hull drops (m) and bows (rad) to pick up. */
const PICK = { drop: 0.2, bow: 0.6, lean: 0.5 };
/** docs/202: standing, the knees of a gesture bent all the way: as low as that, the back straighter. */
const SQUAT = { drop: 0.16, bow: 0.3 };
/** docs/202: how fast an arm joins or leaves a gesture (share per second), how far its fingers spread (degrees each). */
const GESTURE_JOIN = 10;
const HAND_WIDE = 80;
/** How far behind its rest a standing arm swings (degrees). */
const ARM_BACK = 45;
/** A lifted foot: the part its telescope takes, the knee bending for the rest. */
const FOOT_SHARE = 0.6;
/** How far a shin leans forward for a lifted foot (rad); knees already bent, a foot rises less (down to this share). */
const KNEE_AHEAD = -1;
const FOOT_LOW = 0.4;
/**
 * The tall tank's legs (lot ROBOT, greg 2026-12-16): the thighs a little relaxed (rad, the knees
 * lower) and the shins a little longer (m); the hull rises by what that takes, the neck's piston
 * gives it back so that the eyes stay at 34 cm.
 */
const TALL_RELAX = 0.15;
const TALL_SHIN = 0.01;
/** A tall tank's jump charge: the neck's piston comes down its stroke (m) in this many seconds. */
const TALL_JUMP_DOWN = 0.8;
const TALL_JUMP_STROKE = 0.03;
/**
 * Lot ACTIONS-1 (greg's note 53): R-01 presses a control with its head. The neck's telescopic
 * piston thrusts the head out this far (m), the neck leans forward this much in the tall tank
 * (rad); one tap lasts STRIKE_SECONDS, a code is typed with several.
 */
export const STRIKE_REACH = 0.07;
const STRIKE_LEAN = 0.55;
export const STRIKE_SECONDS = 0.32;
/** The pose of the joints a mode drives (radians, metres), blended from one mode to the next. */
interface ModePose {
  /** Neck cylinder raised from the deck, hull stood up (nose up), thighs from the hull: radians. */
  neck: number; tilt: number; hip: number;
  /** Piston and shins slid out, hull raised and moved along Z: metres. */
  piston: number; shin: number; lift: number; ahead: number;
  /** 0 tank, 1 humanoid: the only leg value blended; tilt, hip, shin, lift and ahead follow from it. */
  stand: number;
  /** 0 folded, 1 the tall tank's relaxed legs (lot ROBOT), blended too. */
  relax: number;
  /** Shins leaning about the feet (rad), from `stand` too. */
  lean: number;
}
/** Blended keys (the legs follow `stand` through the measured table, so the knees never leave the sleeves). */
const POSE_KEYS = ['neck', 'piston', 'stand', 'relax'] as const;
const REST_POSE: ModePose = { neck: 0, tilt: 0, hip: 0, piston: 0, shin: 0, lift: 0, ahead: 0, stand: 0, relax: 0, lean: 0 };
type Legs = Pick<ModePose, 'tilt' | 'hip' | 'shin' | 'lift' | 'ahead' | 'lean'>;
const LEG_KEYS = ['tilt', 'hip', 'shin', 'lift', 'ahead', 'lean'] as const;

/**
 * The beta R-01 from greg's Blender model: rigid parts under their hinges (PIVOT_, SLIDE_, names
 * of robot-beta/blender-export-r01.md), driven like the low-poly robot. Its exported pose is the
 * compact tank (neck cylinder laid on the deck, head in front); the tall tank raises the neck
 * cylinder upright (eyes at 34 cm), the humanoid mode stands the body on its legs (provisional
 * until the mode clips exist, question 781). Parts that do not move yet (arms, fingers) are merged
 * with the hinge that moves them now: a dozen draw calls for the whole robot.
 */
/** The nodes of the arms and the gripper's fingers in the export (tools/robot-beta/convert.mjs). */
const ARM_NODE = /^(PIVOT_(shoulder|elbow|wrist|finger)_|SLIDE_(ram|reach)_|arm_|finger_)/;
/**
 * RIG-5 (greg 2026-12-20, corrigé à 5 h 03) : the arms, from the hull. A round plate turns about
 * the hull's X axis; the arm turns only on the plate's hinge at its top (the shoulder, RIG-9: the
 * hinge's pin is upright in the folded pose, Z in Blender), opening up to 180°; the rod of the shoulder's ram comes out of the
 * upper arm with the upper half of the elbow (`reach`); the elbow bends at the middle of its two
 * half-cylinders, opening 90° from folded in the tanks, nearly straight standing (180°, greg 2026-12-21); the forearm slides on its ram (`ram`); the wrist turns
 * 360° at its end; two fingers of two phalanges hang at rest, which is their widest: they lift
 * towards the front (180°, then 90° for the second phalanx). Left-hand values in degrees or
 * metres, the right arm is the mirror; `sign` turns a joint the way greg describes it.
 */
export const ARM_JOINTS = {
  plate: { node: 'PIVOT_shoulder_{S}_yaw', min: -190, max: 190, sign: 1 },
  shoulder: { node: 'PIVOT_shoulder_{S}_pitch', min: 0, max: 180, sign: -1 },
  reach: { node: 'SLIDE_reach_{S}', min: 0, max: 0.06, sign: 1 },
  elbow: { node: 'PIVOT_elbow_{S}', min: 0, max: 180, sign: 1 },
  ram: { node: 'SLIDE_ram_{S}', min: 0, max: 0.06, sign: -1 },
  wrist: { node: 'PIVOT_wrist_{S}', min: -180, max: 180, sign: 1 },
  fingerA1: { node: 'PIVOT_finger_{S}_A1', min: 0, max: 180, sign: 1 },
  fingerA2: { node: 'PIVOT_finger_{S}_A2', min: 0, max: 90, sign: -1 },
  fingerB1: { node: 'PIVOT_finger_{S}_B1', min: 0, max: 180, sign: 1 },
  fingerB2: { node: 'PIVOT_finger_{S}_B2', min: 0, max: 90, sign: 1 },
} as const;
/** greg: the fingers lift towards the front (90°) before either ram comes out. */
export const FINGERS_UP = 90;
/**
 * RIG-10, the gripper (greg 2026-12-20 19 h 54). Its two fingers are one above the other in the
 * plane of the arm: lifted (90°, along the forearm) they open by spreading apart (A up, B down,
 * `spread` up to 90°) and close by curling their second phalanges towards each other. The tips
 * meet, measured on the export, at 12° of curl with the fingers together, 2.4° more per degree of
 * spread: past that the phalanges would cross, so `armPose` stops them there.
 */
export const fingerContact = (spread: number) => Math.min(90, 12 + 2.4 * Math.max(0, spread));
/** What the hand does when the robot carries something: a little open, phalanges shut on it. */
const HAND_HOLD = { open: 0.25, close: 1 };
export type ArmJoint = keyof typeof ARM_JOINTS;
/** An arm's pose: degrees for the hinges, metres for the rams; a joint left out keeps its value. */
export type ArmPose = Partial<Record<ArmJoint, number>>;
/**
 * Limits of each mode (greg 2026-12-20). Compact: folded, the plate only turns the arm down (120°).
 * Tall tank (RIG-11b, greg 2026-12-21 6 h 42): the arms keep the compact's folded pose at rest and
 * take things with the compact's gesture (the plate swings the arm forward and down, −150° at
 * most). Humanoid (RIG-10, greg 19 h 54): the arm turned half a turn on its plate and on its
 * shoulder hinge (180°, 180°), so the elbow sits on top and opens from above; it goes all round.
 */
const MODE_ARMS: Record<RobotModeId, Partial<Record<ArmJoint, readonly [number, number]>>> = {
  compact: { plate: [-120, 0], shoulder: [0, 0], elbow: [0, 90] },
  // RIG-13 (greg 2026-12-22): its shoulder hinge opens too, to aim at a thing beside the arm.
  tall: { plate: [-150, 0], shoulder: [0, 90], elbow: [0, 90] },
  humanoid: {},
};
/**
 * The arms at rest in each mode: folded along the hull (tanks). Standing (greg 2026-12-21 6 h 46):
 * the upper arm a little back, the elbow nearly open, the forearm almost upright a little forward,
 * the shoulder's ram slightly out, the forearm's in.
 */
const ARM_STOWED: ArmPose = { plate: 0, shoulder: 0, reach: 0, elbow: 0, ram: 0, wrist: 0 };
/**
 * RIG-12 (greg 2026-12-22): the arms are out or stowed, as the player chose (R). Stowed, they stay
 * folded along the hull in every mode, standing too; out, they take the pose of the mode. Tall
 * tank: held in front of the hull, forearms a little down, ready to take. The compact tank never uses them.
 */
const ARM_OUT: Record<RobotModeId, ArmPose> = {
  compact: ARM_STOWED,
  tall: { plate: -95, shoulder: 0, reach: 0, elbow: 70, ram: 0, wrist: 0 },
  humanoid: { plate: -190, shoulder: 180, reach: 0.02, elbow: 150, ram: 0, wrist: 0 },
};
/**
 * The way between the two (RIG-10): the arm opens sideways on its shoulder hinge (90°), the plate
 * then turns it on itself (half a turn, nothing sweeps past the hull), and the hinge folds it back
 * along the hull, elbow on top; the other way to fold up compact.
 */
const ARM_OPEN = 90;
const ARM_PATH_SECONDS = 1.6;
/** Out or back in without turning over (tall tank): a single swing, in this many seconds. */
const ARM_SWING_SECONDS = 0.6;
/**
 * RIG-11b (greg 2026-12-21 5 h 53): standing, the arm stretches both rams all the way to go down to
 * a small thing on the floor (the knees bend too, crouch()).
 */
const GRIP_RAMS: Record<RobotModeId, Partial<Record<ArmJoint, readonly [number, number]>>> = {
  compact: {},
  tall: {},
  humanoid: { reach: [ARM_JOINTS.reach.max, ARM_JOINTS.reach.max], ram: [ARM_JOINTS.ram.max, ARM_JOINTS.ram.max] },
};
/** How high above the ground R-01 standing carries what both hands hold (m): before the chest (MAINS-3). */
const CHEST = 0.52;
/** How much its knees stay bent under a heavy thing, and how far off the floor that is held (m, MAINS-4). */
const HEAVY_KNEES = 0.6;
const HEAVY_LIFT = 0.04;
/** Where the hands hold a block on the floor (MAINS-5): how high at most by mode, under its top edge. */
const DRAG_HEIGHT: Record<RobotModeId, number> = { compact: 0.2, tall: 0.24, humanoid: 0.5 };
interface Spot { x: number; half: number; y: number; z: number }
/** How much the knees bend for a thing at that height above the ground (m): all the way on the floor, not at all on a table. */
const kneesFor = (height: number) => Math.max(0, Math.min(1, (0.36 - height) / 0.2));
/** RIG-13: how far the shoulder's hinge opens to reach a thing beside the arm (degrees). */
const SHOULDER_AIM: Record<RobotModeId, readonly [number, number]> = { compact: [0, 0], tall: [0, 75], humanoid: [140, 180] };
/** Both hands on one control (greg 2026-12-25): the hinge goes a little past its stop, inwards, so that they come together before R-01. */
const SHOULDER_JOIN: Record<RobotModeId, readonly [number, number]> = { compact: [0, 0], tall: [-25, 75], humanoid: [140, 200] };
const AXES = { x: new Vector3(1, 0, 0), y: new Vector3(0, 1, 0), z: new Vector3(0, 0, 1) } as const;

/** The trainee's straitjacket (lot ROBOT-3b): canvas cloth, its print on the back. */
const VEST_CLOTH = '#e6e0cf';
const VEST_INK = '#26292c';
/** The print on the flat back panel of the jacket (hull's frame, m: +Z is the back). */
const VEST_PRINT = { x: 0.086, low: -0.016, high: 0.13, z: 0.2435 };

export class BetaRobot implements RobotRig {
  readonly group = new Group();
  readonly triangles: number;
  private readonly root: Object3D;
  private readonly chassis: Object3D;
  private readonly tracks: [Object3D, Object3D];
  private readonly neck: Object3D;
  private readonly piston: Object3D;
  /** Between the piston and the head: undoes the neck's tilt, so that the head stays level. */
  private readonly level = new Group();
  private readonly yaw: Object3D;
  /** The piston rod mesh: it turns with the head. */
  private rod: Object3D | undefined;
  /** RIG-15: the neck's second stage, a tube between the cylinder and the rod, and where it may go. */
  private stage: { part: RobotPart; top: number; rodEnd: number; reach: number } | undefined;
  private readonly pitch: Object3D;
  private readonly hips: Object3D[];
  /** Both telescopic shins (one mesh): they slide up out of the feet, which stay on the tracks. */
  private readonly shins = new Group();
  private readonly eyes: Object3D | undefined;
  private readonly eyesScale: number;
  private readonly rest = new Map<Object3D, Vector3>();
  private readonly grousers: InstancedMesh[] = [];
  private readonly loop: { half: number; radius: number; y: number; z: number; height: number };
  private readonly phases = [0, 0];
  private readonly materials: MeshStandardMaterial[];
  private readonly geometries = new Set<BufferGeometry>();
  /** Piston travel that puts the eyes at their height in the tall tank (from the exported pose). */
  private readonly pistonBase: number;
  /** The humanoid pose, measured once on the model (hips above the shins, eyes at table height). */
  private readonly humanoid: ModePose;
  /** The legs along the stand-up, from tank (0) to humanoid (STAND_STEPS): feet fixed on the tracks. */
  private standTable: Legs[] = [];
  /** The tall tank's relaxed legs, as offsets from the folded ones (lot ROBOT). */
  private tallLegs: Legs = { tilt: 0, hip: 0, shin: 0, lift: 0, ahead: 0, lean: 0 };
  /** The legs at the bottom of a humanoid jump's charge. */
  private crouchLegs: Legs | undefined;
  /** The knees bent to take a thing off the floor, standing (RIG-11b). */
  private pickLegs: Legs | undefined;
  /** docs/202: the knees of a gesture, bent all the way. */
  private squatLegs: Legs | undefined;
  /** Shins mesh: the lower part (grey cube) stays on the foot; vertices from `upperStart` (the upper
   * shin, under the knee) slide along the leaning shin. */
  private upperStart = 0;
  /** The hull's mesh (arms included), as merged here. */
  private hullMesh: RobotPart | undefined;
  /** The parts drawn together, one mesh per material (lot DESSINS-1): the body, the tracks' belts. */
  private readonly skins: RobotSkin[] = [];
  /**
   * RIG-8: on its legs, the hull's roll and twist turn the body above the ankles instead (hull and
   * legs together); the legs are then solved in that body's frame. Called before each solve: what
   * the hull gained since (mood, crouch) moves down too.
   * RIG-13 (greg 2026-12-22): leaning into a turn, the weight is on the outer track: it stays down,
   * the body comes down on it, and the inner leg's telescope shortens: its track rises a little.
   * What the inner telescope cannot give (folded in the tall tank), the outer one gives by coming out.
   */
  private ankles() {
    const legs = Math.max(0, Math.min(1, Math.max(this.pose.stand, this.pose.relax)));
    const hull = this.chassis.rotation;
    if (legs > 0 && (hull.y || hull.z)) {
      this.body.rotation.y += hull.y * legs;
      this.body.rotation.z += hull.z * legs;
      hull.y *= 1 - legs;
      hull.z *= 1 - legs;
    }
    const turn = this.body.rotation;
    if (!turn.y && !turn.z) {
      this.feetUp[0] = this.feetUp[1] = 0;
      return;
    }
    // About the ankles: the body is placed so that their middle stays where it was...
    const ankle = this.shins.position;
    this.bodyTurn.setFromEuler(turn);
    this.at.copy(ankle).applyQuaternion(this.bodyTurn);
    this.body.position.set(ankle.x - this.at.x, ankle.y - this.at.y, ankle.z - this.at.z);
    // ...then raised so that the lower foot stays on its track; the other track rises with its foot
    // (a mood, a jump that charges). In a turn (`into`), it is the higher foot that stays down.
    const half = Math.abs(this.rest.get(this.tracks[0]!)!.x - this.rest.get(this.tracks[1]!)!.x) / 2;
    const into = half * Math.sin(this.turnRoll);
    const rise = half * Math.sin(turn.z) - into;
    const lift = 2 * INNER_LIFT * Math.abs(into);
    const short = 2 * Math.abs(into) + lift;
    const drawn = Math.min(short, Math.max(0, this.pose.shin - 0.001));
    this.body.position.y += Math.abs(rise) - Math.abs(into) + short - drawn;
    const sides = this.rest.get(this.tracks[0]!)!.x < 0 ? [-1, 1] : [1, -1];
    for (const [index, track] of this.tracks.entries()) {
      const inner = sides[index]! * into < 0;
      const up = sides[index]! * rise + (inner ? lift : 0);
      this.feetUp[sides[index]! < 0 ? 0 : 1] = inner ? drawn : drawn - short;
      track.position.y = (this.trackBase[index] ?? this.rest.get(track)!.y) + Math.abs(rise) + up;
      // The twist turns the feet on the tracks (the ankles): the tracks stay under the robot.
    }
  }

  /**
   * RIG-6: the centre of the round knee end of a thigh (its frame): a circle fitted (least
   * squares) through the vertices of its front end, in the leg's plane (Y, Z).
   */
  private kneeRound(hip: Object3D) {
    const mesh = hip.children.find(child => child instanceof RobotPart);
    if (!mesh) return undefined;
    const position = mesh.geometry.getAttribute('position');
    let front = Infinity;
    for (let i = 0; i < position.count; i++) front = Math.min(front, position.getZ(i) + mesh.position.z);
    // Kåsa's fit: x² + y² + D x + E y + F = 0, normal equations of a 3 × 3 system.
    const m = [0, 0, 0, 0, 0, 0, 0, 0, 0], r = [0, 0, 0];
    let n = 0;
    for (let i = 0; i < position.count; i++) {
      const y = position.getY(i) + mesh.position.y, z = position.getZ(i) + mesh.position.z;
      if (z > front + 0.04) continue;
      const row = [y, z, 1], b = -(y * y + z * z);
      for (let a = 0; a < 3; a++) { r[a]! += row[a]! * b; for (let c = 0; c < 3; c++) m[a * 3 + c]! += row[a]! * row[c]!; }
      n++;
    }
    if (n < 4) return undefined;
    const det = (k: number[]) => k[0]! * (k[4]! * k[8]! - k[5]! * k[7]!) - k[1]! * (k[3]! * k[8]! - k[5]! * k[6]!) + k[2]! * (k[3]! * k[7]! - k[4]! * k[6]!);
    const d = det(m);
    if (Math.abs(d) < 1e-14) return undefined;
    const solve = (column: number) => det(m.map((value, k) => (k % 3 === column ? r[Math.floor(k / 3)]! : value))) / d;
    return { y: -solve(0) / 2, z: -solve(1) / 2 };
  }

  /** The knee seen from the thigh and from the shin's cross bar (world), equal when the leg holds (RIG-6). */
  kneePoints() {
    this.group.updateMatrixWorld(true);
    const thigh = this.hips[0] ? this.hips[0].localToWorld(this.knee.clone()) : new Vector3();
    // The bar crosses both legs: its point at the thigh's side.
    const side = this.shins.worldToLocal(thigh.clone()).x;
    const shin = this.shins.localToWorld(this.upperTop.clone().setY(this.upperTop.y + this.slideNow).setX(side));
    return { thigh, shin };
  }

  /** RIG-5: the arms' joints, their vertices in the hull mesh (moved on the processor: no draw call more). */
  private arms: {
    nodes: Map<string, { node: Object3D; axis: 'x' | 'y' | 'z'; slide: boolean; min: number; max: number; side: 'L' | 'R'; rest: Vector3; restTurn: Quaternion }>;
    pose: Record<'L' | 'R', Record<ArmJoint, number>>;
    segments: { node: Object3D; inverse: Matrix4 }[];
    owner: Uint8Array; start: number; base: Float32Array; normals: Float32Array | undefined; dirty: boolean;
  } | undefined;
  /** Indices of the hull before its arms (lot ROBOT-3); 0: no arms in the model. */
  private hullCount = 0;
  /** The trainee's straitjacket over the arms (lot ROBOT-3b), fetched the first time. */
  private vest: Mesh | undefined;
  private vestLoading = false;
  private trainee_ = false;
  /** Where the straitjacket's bytes come from (set by `loadBetaRobot`; tests give the file). */
  vestBytes: (() => Promise<ArrayBuffer | undefined>) | undefined;
  /**
   * RIG-8 (greg 2026-12-20 6 h 48 – 7 h 21): above the ankles (where the feet meet the tracks),
   * hull and legs roll and twist together, three axes at each end of the legs: the knees never
   * leave the shins. The tracks follow the feet (the one a roll lifts rises with it).
   */
  private readonly body = new Group();
  private readonly bodyTurn = new Quaternion();
  private readonly trackBase: number[] = [];
  /** RIG-13: the part of the body's roll that comes from a turn (rad), and how far each foot is drawn up (m; −X, +X sides). */
  private turnRoll = 0;
  private readonly feetUp: [number, number] = [0, 0];
  private feetMoved = false;
  /** The rest positions of the vertices below the knees' part (the feet, then the middle parts). */
  private lowerSides = new Float32Array(0);
  /** The hull's sway taken from the feet (rad, RIG-6): the shins lean with it. */
  private footSway = 0;
  /** The knee in the thigh's frame (the shin's cross bar, RIG-6), for `fitLegs`. */
  private readonly knee = new Vector3(0, 0, -0.19);
  /** The shins' stroke (m): read on the model's knee slide (RIG-4), SHIN_STROKE otherwise. */
  private readonly stroke: number;
  private upperBase = new Float32Array(0);
  /** RIG-2: the hull's inertia (pitch, roll, twist), springs read at each `setPose`. */
  private readonly sway = {
    pitch: new Spring(0, SWAY_SPRING.frequency, SWAY_SPRING.damping),
    roll: new Spring(0, SWAY_SPRING.frequency, SWAY_SPRING.damping),
    twist: new Spring(0, SWAY_SPRING.frequency, SWAY_SPRING.damping),
  };
  private readonly motion = { speed: 0, turn: 0, accel: 0, last: 0, swaying: false };
  /** RIG-17: what the standing body adds to its pose as it travels and at rest. */
  private readonly bodyLife = new BodyLife();
  private bodyNow: BodyOffsets | undefined;
  private lowerBase = new Float32Array(0);
  /** Vertices of the feet at the start of the shins' mesh (RIG-8): they lean, never slide. */
  private footCount = 0;
  private readonly upperTop = new Vector3();
  private slideNow = NaN;
  private suspension: SuspensionPose | undefined;
  private target: ModePose = { ...REST_POSE };
  private readonly pose: ModePose = { ...REST_POSE };
  private current: RobotModeId = 'compact';
  /** The neck lift last asked (`pointHead`); the compact's own at first. */
  private lift: number = HEAD.min;
  private last = 0;
  private previous: { position: Vector3Tuple; heading: number; spin: number } | undefined;
  private readonly matrix = new Matrix4();
  private readonly turn = new Quaternion();
  private readonly at = new Vector3();
  private readonly squash = new Vector3(1, GROUSER_FLATTEN, 1);
  private readonly xAxis = new Vector3(1, 0, 0);

  constructor(scene: Object3D) {
    const find = (name: string) => {
      const node = scene.getObjectByName(name);
      if (!node) throw new Error(`R-01 bêta : nœud ${name} absent.`);
      return node;
    };
    this.root = find('R01');
    this.chassis = find('CHASSIS');
    // Its pose turns about the robot's axes: the twist (Y) and the roll (Z, along the tracks)
    // whatever its tilt (X), so that a standing hull leans and twists like a lying one (RIG-2).
    this.chassis.rotation.order = 'YZX';
    this.tracks = [find('PIVOT_track_L'), find('PIVOT_track_R')];
    this.neck = find('PIVOT_neck_lift');
    this.piston = find('SLIDE_neck');
    this.yaw = find('PIVOT_head_yaw');
    this.pitch = find('PIVOT_head_pitch');
    this.hips = [find('PIVOT_hip_L'), find('PIVOT_hip_R')];
    const knees = [find('SLIDE_knee_L'), find('SLIDE_knee_R')];
    const max = Number(knees[0]!.userData.agirMax);
    this.stroke = max > 0 && max < 0.5 ? max : SHIN_STROKE;
    const shinPivots = ['L', 'R'].map(side => scene.getObjectByName(`PIVOT_shin_${side}`)).filter((node): node is Object3D => !!node);
    // RIG-8: the feet (base of the shins' rams, the turned cube in the track): they lean with the shins.
    const ankles = ['L', 'R'].map(side => scene.getObjectByName(`PIVOT_ankle_${side}`)).filter((node): node is Object3D => !!node);
    this.shins.name = 'SLIDE_shins';
    this.root.add(this.shins);
    // The head turns about a frame kept level: inserted between the piston and the yaw hinge.
    this.level.position.copy(this.yaw.position);
    this.yaw.position.set(0, 0, 0);
    this.piston.add(this.level);
    this.level.add(this.yaw);

    const body = new MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.25 });
    patchTones(body);
    patchFeet(body);
    const glow = new MeshStandardMaterial({ color: 0x0b2a33, emissive: 0x7fe8ff, emissiveIntensity: 1.2, roughness: 0.3 });
    // The belts follow a skeleton, the grousers are instances: one material each. Worn by both,
    // a material changes program twice an image (lot OPTIM-IMAGE); the two programs exist anyway.
    const treads = [0, 1].map(() => {
      const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.2 });
      patchTones(material);
      patchFeet(material);
      return material;
    });
    const [tread, studs] = treads as [MeshStandardMaterial, MeshStandardMaterial];
    this.materials = [body, glow, tread, studs];

    // Merge what does not move yet with the hinge that carries it now (arms, fingers on the hull;
    // each foot on its track). One part for each thigh (on human steps each leg has its own angle,
    // RIG-20: a bone of the skin, no draw call), one for both shins, one mesh for the grousers of
    // both tracks.
    const moving = new Set<Object3D>([this.root, this.chassis, ...this.tracks, this.neck, this.piston, this.pitch, ...this.hips, this.shins]);
    const ownerOf = (node: Object3D) => (knees.includes(node) || shinPivots.includes(node) || ankles.includes(node) ? this.shins : node);
    const meshes: Mesh[] = [];
    scene.traverse(child => { if (child instanceof Mesh) meshes.push(child); });
    scene.updateMatrixWorld(true);
    let grouser: BufferGeometry | undefined;
    let triangles = 0;
    const bins = new Map<string, { owner: Object3D; glow: boolean; geometries: BufferGeometry[]; name: string }>();
    // RIG-5: the hinge that moves each arm geometry (in the order they join the hull mesh).
    const armSegments: Object3D[] = [];
    for (const mesh of meshes) {
      const geometry = (mesh.geometry as BufferGeometry).clone();
      // KHR_mesh_quantization: the positions are normalized integers, scaled by the mesh node.
      if (mesh.name === 'track_grouser') {
        geometry.applyMatrix4(new Matrix4().makeScale(mesh.scale.x, mesh.scale.y, mesh.scale.z).setPosition(mesh.position));
        grouser = toFloat(geometry);
        continue;
      }
      if (mesh.name === 'chassis_battery') {
        geometry.applyMatrix4(new Matrix4().copy(this.chassis.matrixWorld).invert().multiply(mesh.matrixWorld));
        this.cells = new BatteryCells(toFloat(geometry));
        this.chassis.add(this.cells.mesh);
        triangles += geometry.index!.count / 3;
        continue;
      }
      let owner: Object3D = mesh.parent!;
      while (!moving.has(ownerOf(owner))) owner = owner.parent!;
      owner = ownerOf(owner);
      const isGlow = !geometry.getAttribute('color');
      geometry.applyMatrix4(new Matrix4().copy(owner.matrixWorld).invert().multiply(mesh.matrixWorld));
      let upper = false;
      let foot = false;
      for (let node: Object3D | null = mesh.parent; node && node !== owner; node = node.parent) {
        if (knees.includes(node)) upper = true;
        if (ankles.includes(node)) foot = true;
        // The arms and their fingers (merged with the hull): last in its mesh, so a trainee drops them.
        if (owner === this.chassis && !isGlow && ARM_NODE.test(node.name)) upper = true;
      }
      if (owner === this.chassis && upper) {
        let joint: Object3D = mesh.parent!;
        while (joint !== owner && !(/^(PIVOT_|SLIDE_)/.test(joint.name) && ARM_NODE.test(joint.name))) joint = joint.parent!;
        armSegments.push(joint);
      }
      const key = `${owner.name}|${isGlow}|${upper}${foot ? '|foot' : ''}`;
      const bin = bins.get(key) ?? { owner, glow: isGlow, geometries: [], name: isGlow ? `${owner.name}_glow` : `${owner.name}_mesh` };
      bin.geometries.push(toFloat(geometry));
      bins.set(key, bin);
    }
    // The shins: the feet first (they do not slide), the lower parts, then the upper ones, in one
    // mesh (their vertices slide).
    const feet = bins.get('SLIDE_shins|false|false|foot');
    if (feet) {
      bins.delete('SLIDE_shins|false|false|foot');
      const sleeves = bins.get('SLIDE_shins|false|false');
      this.footCount = feet.geometries.reduce((sum, geometry) => sum + geometry.getAttribute('position').count, 0);
      if (sleeves) sleeves.geometries.unshift(...feet.geometries);
      else bins.set('SLIDE_shins|false|false', feet);
    }
    const lower = bins.get('SLIDE_shins|false|false');
    const upperBin = bins.get('SLIDE_shins|false|true');
    if (lower && upperBin) {
      this.upperStart = lower.geometries.reduce((sum, geometry) => sum + geometry.getAttribute('position').count, 0);
      lower.geometries.push(...upperBin.geometries);
      bins.delete('SLIDE_shins|false|true');
    } else if (upperBin) {
      bins.delete('SLIDE_shins|false|true');
      bins.set('SLIDE_shins|false|false', upperBin);
    }
    // The arms, after the rest of the hull in one mesh: a trainee's straitjacket hides them (lot ROBOT-3b).
    let armStart = -1;
    let armCounts: number[] = [];
    const hull = bins.get(`${this.chassis.name}|false|false`);
    const arms = bins.get(`${this.chassis.name}|false|true`);
    if (arms) {
      bins.delete(`${this.chassis.name}|false|true`);
      if (hull) {
        this.hullCount = hull.geometries.reduce((sum, geometry) => sum + (geometry.index ? geometry.index.count : geometry.getAttribute('position').count), 0);
        armStart = hull.geometries.reduce((sum, geometry) => sum + geometry.getAttribute('position').count, 0);
        armCounts = arms.geometries.map(geometry => geometry.getAttribute('position').count);
        hull.geometries.push(...arms.geometries);
      } else bins.set(`${this.chassis.name}|false|false`, arms);
    }
    let eyes: Mesh | undefined;
    const parts: RobotPart[] = [], belts: RobotPart[] = [];
    for (const bin of bins.values()) {
      const geometry = merge(bin.geometries);
      this.geometries.add(geometry);
      triangles += (geometry.index ? geometry.index.count : geometry.getAttribute('position').count) / 3;
      if (!bin.glow) {
        // Drawn by the skins below, once every part is in its frame.
        const part = new RobotPart(geometry);
        part.name = bin.name;
        bin.owner.add(part);
        (this.tracks.includes(bin.owner) ? belts : parts).push(part);
        if (bin.owner === this.chassis) this.hullMesh = part;
        continue;
      }
      const mesh = new Mesh(geometry, glow);
      mesh.name = bin.name;
      mesh.receiveShadow = true;
      // On the face of the head, inside its outline: no hull of its own.
      mesh.userData[OUTLINE_MARKED] = true;
      bin.owner.add(mesh);
      if (bin.owner === this.pitch) eyes = mesh;
    }
    if (armStart >= 0) this.rigArms(armSegments, armStart, armCounts);
    // Drop the loader's meshes (their geometry was copied above).
    for (const mesh of meshes) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) material.dispose();
    }
    // The eyes squash about their own middle.
    if (eyes) {
      eyes.geometry.computeBoundingBox();
      const middle = eyes.geometry.boundingBox!.getCenter(new Vector3());
      eyes.geometry.translate(-middle.x, -middle.y, -middle.z);
      eyes.position.copy(middle);
    }
    this.eyes = eyes;
    // The shins lean about the ankles (RIG-8: the centre of the feet's turned cubes, in the
    // tracks); without them, about the bottom of the shins' cubes. The group sits there.
    const shinMesh = this.shins.getObjectByName('SLIDE_shins_mesh') as RobotPart | undefined;
    if (shinMesh) {
      const position = shinMesh.geometry.getAttribute('position');
      const box = new Box3();
      const point = new Vector3();
      for (let i = 0; i < (this.upperStart || position.count); i++) box.expandByPoint(point.fromBufferAttribute(position, i));
      const pivot = new Vector3(0, box.min.y, (box.min.z + box.max.z) / 2);
      if (ankles[0]) {
        const at = this.shins.worldToLocal(ankles[0].getWorldPosition(new Vector3()));
        pivot.set(0, at.y, at.z);
      }
      shinMesh.geometry.translate(-pivot.x, -pivot.y, -pivot.z);
      this.shins.position.copy(pivot);
      const top = new Box3();
      this.lowerBase = new Float32Array(Math.max(0, this.upperStart - this.footCount));
      for (let i = 0; i < this.lowerBase.length; i++) this.lowerBase[i] = position.getY(this.footCount + i);
      this.lowerSides = new Float32Array(3 * this.upperStart);
      for (let i = 0; i < this.upperStart; i++) this.lowerSides.set([position.getX(i), position.getY(i), position.getZ(i)], 3 * i);
      this.upperBase = new Float32Array(position.count - this.upperStart);
      for (let i = this.upperStart; i < position.count; i++) {
        this.upperBase[i - this.upperStart] = position.getY(i);
        top.expandByPoint(point.fromBufferAttribute(position, i));
      }
      if (this.upperBase.length) this.upperTop.set(0, top.max.y, (top.min.z + top.max.z) / 2);
      // RIG-6 (greg 2026-12-20 5 h 23): the knee turns about the cross bar at the top of the shin,
      // which never leaves the thigh. The bar's ends are the upper stage's outermost vertices; at
      // rest (the export's pose) it sits in the thigh, which gives the knee in the thigh's frame.
      let outer = 0;
      for (let i = this.upperStart; i < position.count; i++) outer = Math.max(outer, Math.abs(position.getX(i)));
      const bar = new Box3();
      for (let i = this.upperStart; i < position.count; i++) {
        if (Math.abs(position.getX(i)) > outer - 0.002) bar.expandByPoint(point.fromBufferAttribute(position, i));
      }
      if (!bar.isEmpty() && this.hips[0]) {
        this.upperTop.set(0, (bar.min.y + bar.max.y) / 2, (bar.min.z + bar.max.z) / 2);
        this.group.updateMatrixWorld(true);
        const at = this.hips[0].worldToLocal(this.shins.localToWorld(this.upperTop.clone()));
        // The bar turns at the centre of the round end of the thigh (greg 6 h 29), measured on
        // the thigh's vertices; the bar's own place if the thigh has no round end near it.
        const round = this.kneeRound(this.hips[0]);
        this.knee.set(0, round && Math.hypot(round.y - at.y, round.z - at.z) < 0.02 ? round.y : at.y, round && Math.hypot(round.y - at.y, round.z - at.z) < 0.02 ? round.z : at.z);
      }
    }
    this.rod = this.piston.getObjectByName('SLIDE_neck_mesh');
    const rodMesh = this.rod as RobotPart | undefined;
    rodMesh?.geometry?.computeBoundingBox?.();
    const box = rodMesh?.geometry?.boundingBox;
    if (box) this.rodLength = Math.max(0.01, box.max.z - box.min.z);
    this.stage = this.neckStage(rodMesh);
    if (this.stage) {
      parts.push(this.stage.part);
      triangles += this.stage.part.geometry.getAttribute('position').count / 3;
    }
    this.eyesScale = 1;

    // The belt loop of each track, from its mesh: a stadium around the belt seen from the side.
    const beltMesh = this.tracks[0].getObjectByName('PIVOT_track_L_mesh') as RobotPart | undefined;
    beltMesh?.geometry.computeBoundingBox();
    const local = beltMesh?.geometry.boundingBox ?? new Box3(new Vector3(-0.04, -0.06, -0.2), new Vector3(0.04, 0.06, 0.2));
    const radius = (local.max.y - local.min.y) / 2;
    this.loop = {
      radius, y: (local.max.y + local.min.y) / 2, z: (local.max.z + local.min.z) / 2,
      half: Math.max(0, (local.max.z - local.min.z) / 2 - radius), height: 0,
    };
    if (grouser) {
      grouser.computeBoundingBox();
      this.loop.height = (grouser.boundingBox!.max.y - grouser.boundingBox!.min.y) * GROUSER_FLATTEN;
      this.geometries.add(grouser);
      triangles += (grouser.index ? grouser.index.count : grouser.getAttribute('position').count) / 3 * GROUSERS * 2;
      // One instanced mesh for both tracks, under the robot: each grouser takes its track's pose.
      const instances = new InstancedMesh(grouser, studs, GROUSERS * 2);
      instances.castShadow = true;
      instances.receiveShadow = true;
      instances.frustumCulled = false;
      this.root.add(instances);
      this.grousers.push(instances);
    }
    this.triangles = Math.round(triangles);
    // The hull last: a trainee's straitjacket cuts its arms off (their indices end it).
    parts.sort((a, b) => Number(a === this.hullMesh) - Number(b === this.hullMesh));
    for (const [group, material] of [[parts, body], [belts, tread]] as const) {
      if (!group.length) continue;
      const skin = new RobotSkin(group, material);
      this.skins.push(skin);
      this.root.add(skin.mesh);
    }
    for (const node of [this.chassis, ...this.tracks, this.piston, this.shins]) this.rest.set(node, node.position.clone());
    this.body.name = 'BODY_ankles';
    this.body.rotation.order = 'YZX';
    this.root.add(this.body);
    this.body.add(this.chassis, this.shins);
    this.placeGrousers();

    // Calibration: in the tall tank (neck upright), how far the piston slides for eyes at 34 cm.
    const eye = scene.getObjectByName('EMPTY_eye') ?? this.pitch;
    this.neck.rotation.x = Math.PI / 2;
    this.level.rotation.x = -Math.PI / 2;
    scene.updateMatrixWorld(true);
    const eyeHeight = eye.getWorldPosition(new Vector3()).y;
    this.pistonBase = robotDimensions.eyeHeight - eyeHeight;
    this.neck.rotation.x = 0;
    this.level.rotation.x = 0;
    this.humanoid = this.measureHumanoid(scene, eye);
    this.group.add(scene);
    this.mode('tall');
    this.snap();
  }

  /**
   * RIG-15 (greg 2026-12-22): the neck is a telescopic ram, a second tube (eight sides) sliding
   * between the cylinder and the rod, both measured on the model. It joins the body's skin: no
   * draw call more.
   */
  private neckStage(rod: RobotPart | undefined) {
    const cylinder = this.neck.getObjectByName('PIVOT_neck_lift_mesh') as RobotPart | undefined;
    if (!rod || !cylinder) return undefined;
    this.neck.updateMatrixWorld(true);
    const into = this.neck.matrixWorld.clone().invert();
    // The end of a part along the neck (its axis is −Z), and its radius there.
    const end = (part: RobotPart, side: 1 | -1) => {
      const position = part.geometry.getAttribute('position');
      const move = into.clone().multiply(part.matrixWorld);
      const points = Array.from({ length: position.count }, (_, i) => new Vector3().fromBufferAttribute(position, i).applyMatrix4(move));
      const z = side * Math.max(...points.map(point => side * point.z));
      return { z, radius: Math.max(...points.filter(point => Math.abs(point.z - z) < 0.004).map(point => Math.hypot(point.x, point.y))) };
    };
    const mouth = end(cylinder, -1), foot = end(rod, 1);
    const radius = (mouth.radius + foot.radius) / 2;
    const tube = new CylinderGeometry(radius, radius, STAGE_LENGTH, 8).rotateX(Math.PI / 2).translate(0, 0, STAGE_LENGTH / 2).toNonIndexed();
    tube.deleteAttribute('uv');
    tube.computeVertexNormals();
    const steel = new Color('#8b969d');
    const count = tube.getAttribute('position').count;
    tube.setAttribute('color', new Float32BufferAttribute(Array.from({ length: count }, () => [steel.r, steel.g, steel.b]).flat(), 3));
    this.geometries.add(tube);
    const part = new RobotPart(tube);
    part.name = 'neck_stage_mesh';
    this.neck.add(part);
    return { part, top: mouth.z, rodEnd: foot.z - this.piston.position.z, reach: STAGE_LENGTH - STAGE_OVERLAP };
  }

  /** The second stage comes out half way with the head when standing, elsewhere only when the rod needs it. */
  private placeStage() {
    const stage = this.stage;
    if (!stage) return;
    const out = this.rest.get(this.piston)!.z - this.piston.position.z;
    const needed = stage.top - (this.piston.position.z + stage.rodEnd) + STAGE_OVERLAP;
    const shown = Math.max(0.002, Math.min(stage.reach, Math.max(needed, 0.5 * this.pose.stand * out)));
    stage.part.position.z = stage.top - shown;
  }

  /**
   * The humanoid pose (greg, 2026-12-14): the hull upright above the feet, the thighs straight
   * down from its hips onto the telescopic shins, which rise out of the feet (they stay at the
   * centre of the tracks); the neck lies in the upright hull, the piston slides the head out a
   * little and the head stays level. Measured on the model: where the knees fall once the hull
   * stands, how far the shins must slide for the eyes to reach table height.
   */
  private measureHumanoid(scene: Object3D, eye: Object3D): ModePose {
    // Hull leaning back by HUMANOID_LEAN, thighs KNEE_BEND off the vertical shins, knee forward.
    const tilt = Math.PI / 2 + HUMANOID_LEAN;
    const hip = -Math.PI / 2 + KNEE_BEND - tilt;
    // The knee: the shin's cross bar, in the thigh's frame (read with the shins).
    const knee = this.knee.clone();
    // The shins lean forward about the feet (greg, 2026-12-15), by what puts the hips right above
    // the ankles (RIG-14, greg 2026-12-22): found below.
    let tiltOfShins = 0;
    const solve = (s: number, shin: number, bend = 0, lean = tiltOfShins * s): Legs => {
      const legs = { tilt: tilt * s, hip: hip * s - bend, shin, lean };
      Object.assign(this.pose, legs, { lift: 0, ahead: 0 });
      this.applyMode();
      scene.updateMatrixWorld(true);
      const at = this.hips[0]!.localToWorld(knee.clone());
      // The hull moves so that the knees sit on the tops of the shins (the feet never move).
      const top = this.shins.localToWorld(this.upperTop.clone().setY(this.upperTop.y + shin));
      return { ...legs, lift: top.y - at.y, ahead: top.z - at.z };
    };
    let legs = solve(1, 0);
    let shin = 0;
    const ankle = this.rest.get(this.shins)!.z;
    const eyes = robotDimensions.eyeHeight + HUMANOID_LIFT;
    for (let i = 0; i < 12; i++) {
      legs = solve(1, shin);
      Object.assign(this.pose, legs, { piston: HUMANOID_PISTON, neck: HUMANOID_NECK });
      this.applyMode();
      scene.updateMatrixWorld(true);
      const behind = this.hips[0]!.getWorldPosition(new Vector3()).z - ankle;
      shin = Math.max(0, Math.min(this.stroke, shin + eyes - eye.getWorldPosition(new Vector3()).y));
      tiltOfShins = Math.max(LEAN_RANGE[0], Math.min(0, tiltOfShins - behind / (this.upperTop.y + shin)));
    }
    // The table: at each step the knees on the sleeves, which cover the shins from foot to knee;
    // the tank's own offset (its knees off the sleeves) fades out, so the tracks stay the reference.
    const tank = solve(0, 0);
    // The tall tank (lot ROBOT): thighs relaxed, shins a little out, knees still on the shins.
    const relaxed = solve(0, TALL_SHIN, TALL_RELAX);
    this.tallLegs = { ...relaxed, lift: relaxed.lift - tank.lift, ahead: relaxed.ahead - tank.ahead };
    this.standTable = [];
    for (let i = 0; i <= STAND_STEPS; i++) {
      const s = i / STAND_STEPS;
      legs = solve(s, shin * s);
      this.standTable.push({ ...legs, lift: legs.lift - (1 - s) * tank.lift, ahead: legs.ahead - (1 - s) * tank.ahead });
    }
    // The jump's charge: hull straight down and leaning forward, the hips and shins found so that
    // the knees stay on the shins (closest to folding JUMP_FOLD of the stroke).
    const up = this.standTable[STAND_STEPS]!;
    const pivot = this.rest.get(this.shins)!;
    const kneel = (drop: number, bow: number, fold: number) => {
    const want = shin * (1 - fold);
    let best: Legs | undefined;
    for (let i = 0; i <= 80; i++) {
      const hip = up.hip - 0.6 + i * 0.025;
      const legs = { tilt: up.tilt - bow, hip, shin: 0, lean: 0, lift: up.lift - drop, ahead: up.ahead };
      Object.assign(this.pose, legs);
      this.applyMode();
      scene.updateMatrixWorld(true);
      const at = this.hips[0]!.localToWorld(knee.clone());
      const dy = at.y - pivot.y, dz = at.z - pivot.z;
      const slide = Math.hypot(dy, dz) - this.upperTop.y;
      const lean = Math.atan2(dz, dy);
      if (slide < 0 || slide > this.stroke || lean > up.lean - 0.05) continue;
      const found = { ...legs, shin: slide, lean };
      if (!best || Math.abs(slide - want) < Math.abs(best.shin - want)) best = found;
    }
    return best;
    };
    this.crouchLegs = kneel(JUMP_DROP, JUMP_LEAN, JUMP_FOLD);
    // RIG-11b: to take a small thing off the floor, lower still and bowing forward, shins all in.
    this.pickLegs = kneel(PICK.drop, PICK.bow, 1);
    this.squatLegs = kneel(SQUAT.drop, SQUAT.bow, 1);
    Object.assign(this.pose, REST_POSE);
    this.applyMode();
    return { ...REST_POSE, ...this.standTable[STAND_STEPS]!, piston: HUMANOID_PISTON, neck: HUMANOID_NECK, stand: 1 };
  }

  /** The legs at `stand` (0 tank, 1 humanoid), read from the table. */
  private legs(stand: number) {
    const table = this.standTable;
    if (!table.length) return;
    const at = Math.max(0, Math.min(STAND_STEPS, stand * STAND_STEPS));
    const i = Math.min(STAND_STEPS - 1, Math.floor(at));
    const f = at - i;
    const a = table[i]!, b = table[i + 1]!;
    for (const key of LEG_KEYS) this.pose[key] = a[key] + (b[key] - a[key]) * f;
    // The tall tank's relaxed legs on top (lot ROBOT): they fade out as the robot stands up.
    const relax = this.pose.relax * (1 - Math.min(1, stand));
    if (relax) for (const key of LEG_KEYS) this.pose[key] += this.tallLegs[key] * relax;
  }

  /** The joints straight at the target pose (no blend): at load, and for tests. */
  snap() {
    this.change = undefined;
    this.stepArms(Infinity);
    Object.assign(this.pose, this.target);
    this.legs(this.pose.stand);
    this.applyMode();
    this.fitLegs();
  }

  settle() {
    this.snap();
    if (this.doffing === undefined) return;
    this.doffing = -Infinity;
    this.trainee(false);
  }

  get moving() {
    const { pose, target } = this;
    return !!this.change || !!this.armPath || this.gestures.size > 0 || this.life.busy || this.bodyLife.busy || this.motion.swaying || this.striking() > 0 || performance.now() < this.strikeEnd || POSE_KEYS.some(key => Math.abs(pose[key] - target[key]) > 1e-3);
  }

  /** When the taps of the head on a control began, and when they end (performance.now, ms). */
  private strikeStart = 0;
  private strikeEnd = 0;
  /** The rod's length along its axis (m), for the telescopic stage that comes out with a strike. */
  private rodLength = 0;
  /** Where the control is, from the robot's heading (rad): the head turns to it while it taps. */
  private strikeYaw = 0;

  /** The head taps a control `taps` times (ACTIONS-1): the piston thrusts it out and back. */
  strike(taps = 1, yaw = 0) {
    const now = performance.now();
    this.strikeYaw = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, yaw));
    this.strikeStart = now;
    this.strikeEnd = now + Math.max(1, Math.min(6, taps)) * STRIKE_SECONDS * 1000;
  }

  /** How far out the head is in its tap now, 0..1 (fast out, slower back). */
  private striking() {
    const now = performance.now();
    if (now >= this.strikeEnd) return 0;
    const phase = (((now - this.strikeStart) / 1000) % STRIKE_SECONDS) / STRIKE_SECONDS;
    return phase < 0.35 ? Math.sin((phase / 0.35) * Math.PI / 2) : Math.cos(((phase - 0.35) / 0.65) * Math.PI / 2);
  }

  /** The arms' way to their rest pose after a change of mode (RIG-5b): poses passed through, eased one after the other. */
  private armPath: { keys: Record<ArmJoint, number>[]; start: number; seconds: number } | undefined;
  /** The change of mode under way (RIG-3): where each key started, when, which way, how long. */
  private change: { from: Record<(typeof POSE_KEYS)[number], number>; start: number; seconds: number; standing: boolean } | undefined;

  mode(mode: RobotModeId) {
    const changed = mode !== this.current;
    this.current = mode;
    this.retarget();
    if (changed) this.armsTo(mode);
    if (changed && this.last) {
      const start = { neck: this.pose.neck, piston: this.pose.piston, stand: this.pose.stand, relax: this.pose.relax };
      const standing = Math.abs(this.target.stand - start.stand) > 1e-3;
      this.change = { from: start, start: performance.now(), seconds: standing ? CHANGE_SECONDS.stand : CHANGE_SECONDS.other, standing };
    }
  }

  fold() {
    // The mode says it all (`mode`): folded is the compact pose.
  }

  private retarget() {
    const mode = this.current;
    this.target = mode === 'humanoid' ? { ...this.humanoid, piston: this.humanoid.piston + Math.max(0, this.lift - HUMANOID_LIFT) }
      : mode === 'tall' ? { ...REST_POSE, neck: Math.PI / 2, relax: 1, piston: this.pistonBase - this.tallLegs.lift + Math.max(0, this.lift) }
        // Compact: the piston stays in; only an author's gesture (a cinematic) slides it out.
        : { ...REST_POSE, piston: Math.max(0, this.lift - HEAD.min) };
  }

  /** Blends the mode's joints towards their target (called once per image, by `update`). */
  private blend() {
    const now = performance.now();
    const dt = this.last ? Math.min(0.2, (now - this.last) / 1000) : 0;
    this.last = now;
    const change = this.change;
    if (change) {
      // A change of mode: each key along its window, eased (RIG-3).
      const t = (now - change.start) / 1000 / change.seconds;
      for (const key of POSE_KEYS) {
        const [a, b] = key === 'piston' ? (this.target.piston < change.from.piston ? WINDOWS.pistonIn : change.standing ? WINDOWS.pistonOut : WINDOWS.alone)
          : change.standing ? WINDOWS.legs : WINDOWS.alone;
        this.pose[key] = change.from[key] + (this.target[key] - change.from[key]) * ease((t - a) / (b - a));
      }
      if (t >= 1) this.change = undefined;
    } else {
      const k = 1 - Math.exp(-BLEND_RATE * dt);
      for (const key of POSE_KEYS) {
        const gap = this.target[key] - this.pose[key];
        this.pose[key] = Math.abs(gap) < 1e-4 ? this.target[key] : this.pose[key] + gap * k;
      }
    }
    this.stepArms(now);
    this.stepGrip(now);
    this.stepLife(now);
    this.legs(this.pose.stand);
    this.applyMode();
    // The suspension of the last image again (applyMode places the hull without it).
    if (this.suspension) this.setPose(this.suspension);
  }

  private applyMode() {
    const { pose } = this;
    this.neck.rotation.x = pose.neck;
    // The head stays level whatever raises it: the neck, or the whole hull standing up.
    this.level.rotation.x = -pose.neck - pose.tilt;
    // The piston slides along the cylinder (−Z at rest, up once the neck or the hull stands).
    this.piston.position.copy(this.rest.get(this.piston)!);
    this.piston.position.z -= pose.piston;
    for (const hip of this.hips) hip.rotation.x = pose.hip;
    this.shinsAt(pose.shin, pose.lean);
    // Placed here too for the measures (setPose places it again, with the suspension, at each image).
    const rest = this.rest.get(this.chassis);
    if (rest) {
      this.chassis.position.set(rest.x, rest.y + pose.lift, rest.z + pose.ahead);
      this.chassis.rotation.set(pose.tilt, 0, 0);
    }
  }

  private readonly deckLean = { pitch: 0, roll: 0 };
  /** docs/195: the deck under R-01 raises its nose and its right side by this much. */
  balance(pitch: number, roll: number) {
    this.deckLean.pitch = Math.abs(pitch) < 1e-4 ? 0 : pitch;
    this.deckLean.roll = Math.abs(roll) < 1e-4 ? 0 : roll;
  }

  setPose(asked: SuspensionPose) {
    this.suspension = asked;
    // RIG-18: walking up a flight, the feet stand on the steps one by one: what the
    // suspension gives (both tracks along the flight, the hull nose up) fades with the gait's weight.
    const walk = this.stairNow;
    const pose = walk ? this.flatter(asked, 1 - this.stairWeight) : asked;
    const sides = [pose.left, pose.right];
    for (const [index, track] of this.tracks.entries()) {
      track.position.y = this.trackBase[index] = this.rest.get(track)!.y + sides[index]!.lift;
      track.position.z = this.rest.get(track)!.z;
      track.rotation.x = this.trackPitch[index] = sides[index]!.pitch;
    }
    this.body.position.set(0, 0, 0);
    this.body.rotation.set(0, 0, 0);
    const rest = this.rest.get(this.chassis)!;
    // Standing, the hull rides on the shins: the suspension's sway fades, its bounce slides them.
    const up = this.pose.stand;
    // The feet stand on the tracks (each foot is part of its track): the shins rise from them in
    // every mode, so that a bump of the suspension never opens the leg (RIG-1).
    const feet = (sides[0]!.lift + sides[1]!.lift) / 2;
    this.chassis.position.set(rest.x, rest.y + pose.chassis.lift + this.pose.lift, rest.z + this.pose.ahead);
    // RIG-2: the hull's inertia on top; standing, a landing (the hull pressed down) bends it forward.
    const sink = up * Math.min(0, pose.chassis.lift) * SWAY.landing;
    this.shins.position.y = this.rest.get(this.shins)!.y + feet;
    // RIG-6 (greg 2026-12-20 5 h 23): on its legs, the robot sways from the feet (where they stand
    // on the tracks), not from the knees: hull and legs turn together about the feet.
    const legs = Math.max(0, Math.min(1, Math.max(up, this.pose.relax)));
    this.turnRoll = this.sway.roll.value * legs;
    const fromFeet = this.sway.pitch.value * legs;
    this.footSway = fromFeet;
    if (fromFeet) {
      const c = this.chassis.position, f = this.shins.position;
      const y = c.y - f.y, z = c.z - f.z, cos = Math.cos(fromFeet), sin = Math.sin(fromFeet);
      c.y = f.y + y * cos - z * sin;
      c.z = f.z + y * sin + z * cos;
    }
    this.chassis.rotation.set(pose.chassis.pitch * (1 - up) + this.pose.tilt + this.sway.pitch.value + sink, this.sway.twist.value, pose.chassis.roll * (1 - up) + this.sway.roll.value);
    const live = this.bodyNow;
    if (live) {
      this.chassis.position.y += live.lift;
      this.chassis.rotation.x += live.pitch;
      this.chassis.rotation.y += live.twist;
      this.chassis.rotation.z += live.roll;
    }
    // The hull where the gait puts it, from here on: the arms and what they hold follow it.
    if (walk) {
      this.chassis.position.y += walk.hull.lift;
      this.chassis.position.z -= walk.hull.ahead;
    }
    this.fitLegs();
  }

  /** What `fitLegs` was last asked, for the legs that come back together after a gesture. */
  private readonly fitted = { lean: 0, slide: 0 };
  /**
   * The legs follow the hull wherever it is (RIG-1, greg 2026-12-20: « tout doit être mieux lié »):
   * the knee (front end of the thigh) is put back on the top of its shin, whatever moved the hull
   * (suspension, mood, jump, change of mode). Among the ways the shin can meet it, the one closest
   * to the pose asked: standing, the telescope works and the lean stays; folded in a tank, the
   * telescope stays and the shin leans. If no way reaches (a hard landing), the hull is brought
   * back onto its legs. Two-dimensional (both legs turn about the same line), a few dozen square
   * roots per image.
   */
  private fitLegs(asked = this.pose.lean, slideWant = this.pose.shin) {
    if (!this.upperBase.length) return;
    this.fitted.lean = asked;
    this.fitted.slide = slideWant;
    this.ankles();
    // The sway from the feet (RIG-6) leans the shins with the hull.
    const want = asked + this.footSway;
    const hip = this.hips[0]!;
    const c = this.chassis.position, a = this.chassis.rotation.x;
    const p = this.shins.position;
    const top = this.upperTop.y, tz = this.upperTop.z;
    const length = Math.hypot(this.knee.y, this.knee.z);
    // Where the hip is, in the robot's frame (Y, Z): the hull turned about X.
    // (Turned the whole way: a hull leaning on one side raises one hip; the legs follow the left one.)
    const hipAt = () => {
      const at = this.at.copy(hip.position).applyQuaternion(this.chassis.quaternion);
      return [c.y + at.y, c.z + at.z] as const;
    };
    let [hy, hz] = hipAt();
    const dy = p.y - hy, dz = p.z - hz;
    const stand = Math.max(0, Math.min(1, this.pose.stand));
    const slideScale = 0.015 + 0.06 * stand, leanScale = 0.12 + 0.3 * (1 - stand);
    // For a lean λ, the slide that puts the knee at L from the hip: |P + R(λ)(top + s, tz) − H| = L.
    const at = (lean: number) => {
      const cos = Math.cos(lean), sin = Math.sin(lean);
      const wy = dy - tz * sin, wz = dz + tz * cos;
      const b = cos * wy + sin * wz;
      const disc = b * b - (wy * wy + wz * wz - length * length);
      // No reach: the slide that comes closest (the knee's point nearest to the hip's circle).
      // Two crossings along the shin: the one nearer the slide asked.
      const root = disc >= 0 ? Math.sqrt(disc) : 0;
      const raw = Math.abs(-b + root - top - slideWant) < Math.abs(-b - root - top - slideWant) ? -b + root - top : -b - root - top;
      const slide = Math.max(0, Math.min(this.stroke, raw));
      const u = top + slide;
      const miss = Math.abs(Math.hypot(wy + u * cos, wz + u * sin) - length);
      const cost = ((slide - slideWant) / slideScale) ** 2 + ((lean - want) / leanScale) ** 2 + (miss / 0.002) ** 2;
      return { lean, slide, cost };
    };
    const [low, high] = LEAN_RANGE;
    const steps = 24;
    let best = at(Math.max(low, Math.min(high, want)));
    for (let i = 0; i <= steps; i++) {
      const option = at(low + (high - low) * i / steps);
      if (option.cost < best.cost) best = option;
    }
    // Refined about the best step.
    for (let span = (high - low) / steps; span > 1e-4; span /= 2) {
      for (const lean of [best.lean - span, best.lean + span]) {
        if (lean < low || lean > high) continue;
        const option = at(lean);
        if (option.cost < best.cost) best = option;
      }
    }
    const { slide, lean } = best;
    // The knee on the top of the shin.
    const ky = p.y + (top + slide) * Math.cos(lean) - tz * Math.sin(lean);
    const kz = p.z + (top + slide) * Math.sin(lean) + tz * Math.cos(lean);
    // Still out of reach (a hard landing, a fall): the hull comes back onto its legs.
    let ty = ky - hy, tk = kz - hz;
    const far = Math.hypot(ty, tk);
    if (!this.stairNow && Math.abs(far - length) > 1e-4 && far > 1e-6) {
      const k = 1 - length / far;
      c.y += ty * k;
      c.z += tk * k;
      [hy, hz] = hipAt();
      ty = ky - hy;
      tk = kz - hz;
    }
    const angle = Math.atan2(tk, ty) - Math.atan2(this.knee.z, this.knee.y) - a;
    for (const each of this.hips) each.rotation.x = angle;
    this.shinsAt(slide, lean);
  }

  private moved(part: RobotPart) {
    for (const skin of this.skins) skin.moved(part);
  }

  // ---- RIG-18: the humanoid walks up human steps (robot-stair-walk.ts). ----
  private readonly stairPose = newStairPose();
  private stairNow: StairPose | undefined;
  /** docs/202: the feet of a gesture (no flight under it), followed by the legs as on the stairs. */
  private readonly gestureFeet = newStairPose();
  private feetAsked: StairPose | undefined;
  private stairWeight = 0;
  private readonly trackPitch = [0, 0];
  private readonly flatPose = { left: { lift: 0, pitch: 0 }, right: { lift: 0, pitch: 0 }, chassis: { lift: 0, roll: 0, pitch: 0 } };
  private upperZ: Float32Array | undefined;
  private walking = false;
  private readonly walkLean = [0, 0];
  /** The worst gap (m) left between a knee and its thigh by the last `walkLegs` (for the measures). */
  walkMiss = 0;

  /** The suspension's pose, `share` of it. */
  private flatter(pose: SuspensionPose, share: number): SuspensionPose {
    const out = this.flatPose;
    out.left.lift = pose.left.lift * share;
    out.left.pitch = pose.left.pitch * share;
    out.right.lift = pose.right.lift * share;
    out.right.pitch = pose.right.pitch * share;
    out.chassis.lift = pose.chassis.lift * share;
    out.chassis.roll = pose.chassis.roll * share;
    out.chassis.pitch = pose.chassis.pitch * share;
    return out;
  }

  /**
   * The flight the humanoid walks on, asked at each image BEFORE `setPose` (undefined: none).
   * `along`, `height`, `weight`, `down`: see stairWalk. True while it walks.
   */
  climb(flight: StairFlight | undefined, along = 0, height = 0, weight = 1, down = false) {
    const can = flight && this.current === 'humanoid' && !this.change;
    let pose = can ? stairWalk(flight, along, height, this.stairPose, weight, down) : undefined;
    // Backing off the first step: its feet are on the floor before the game has let it fall there.
    if (!pose && can && this.stairNow && along < 0 && height > 1e-4 && weight > 0) {
      pose = this.stairPose;
      const down = -height * Math.min(1, weight);
      pose.hull.ahead = 0;
      pose.hull.lift = down;
      for (const foot of pose.feet) {
        foot.up = down;
        foot.ahead = foot.pitch = 0;
      }
    }
    this.stairNow = pose;
    // The suspension comes back over the last 12 cm of the flight, once both feet are at the top.
    const left = flight ? Math.max(0, Math.min(1, (flight.steps * flight.tread - along) / 0.12)) : 0;
    this.stairWeight = pose ? Math.max(0, Math.min(1, weight)) * left * left * (3 - 2 * left) : 0;
    return pose !== undefined;
  }

  /**
   * One leg alone: the lean and the slide of a shin whose ankle is at (py, pz) that put its knee on
   * the thigh of the hip at (hy, hz), the closest to the lean asked (the search of fitLegs, which
   * solves both legs as one; here reaching comes first, the leg works over its whole range).
   */
  private legAt(py: number, pz: number, hy: number, hz: number, want: number, slideWant: number) {
    const top = this.upperTop.y, tz = this.upperTop.z;
    const length = Math.hypot(this.knee.y, this.knee.z);
    const dy = py - hy, dz = pz - hz;
    const at = (lean: number) => {
      const cos = Math.cos(lean), sin = Math.sin(lean);
      const wy = dy - tz * sin, wz = dz + tz * cos;
      const b = cos * wy + sin * wz;
      const disc = b * b - (wy * wy + wz * wz - length * length);
      const root = disc >= 0 ? Math.sqrt(disc) : 0;
      const raw = Math.abs(-b + root - top - slideWant) < Math.abs(-b - root - top - slideWant) ? -b + root - top : -b - root - top;
      const slide = Math.max(0, Math.min(this.stroke, raw));
      const u = top + slide;
      const miss = Math.abs(Math.hypot(wy + u * cos, wz + u * sin) - length);
      const cost = ((slide - slideWant) / 0.3) ** 2 + ((lean - want) / 1.2) ** 2 + (miss / 0.002) ** 2;
      return { lean, slide, cost, miss };
    };
    const [low, high] = LEAN_RANGE;
    const steps = 32;
    let best = at(Math.max(low, Math.min(high, want)));
    for (let i = 0; i <= steps; i++) {
      const option = at(low + (high - low) * i / steps);
      if (option.cost < best.cost) best = option;
    }
    for (let span = (high - low) / steps; span > 1e-4; span /= 2) {
      for (const lean of [best.lean - span, best.lean + span]) {
        if (lean < low || lean > high) continue;
        const option = at(lean);
        if (option.cost < best.cost) best = option;
      }
    }
    return best;
  }

  /**
   * docs/202: one leg of a gesture, its knee always ahead: whatever the author asks, a small change
   * of the keys is a small change of the leg (no jump from one way of reaching to another). The
   * telescope keeps `slideWant`, comes out when the foot is too far, and works at the end of the lean.
   */
  private kneeAhead(py: number, pz: number, hy: number, hz: number, slideWant: number) {
    const top = this.upperTop.y, tz = this.upperTop.z;
    const length = Math.hypot(this.knee.y, this.knee.z);
    const dy = hy - py, dz = hz - pz;
    const far = Math.hypot(dy, dz);
    const longest = Math.sqrt(Math.max(0, (far - length) ** 2 - tz * tz)) - top;
    let slide = Math.max(0, Math.min(this.stroke, far > length ? Math.max(slideWant, longest) : slideWant));
    const u = Math.hypot(top + slide, tz);
    const bend = Math.acos(Math.max(-1, Math.min(1, (u * u + far * far - length * length) / (2 * u * far))));
    let lean = Math.atan2(dz, dy) - bend - Math.atan2(tz, top + slide);
    if (lean < KNEE_AHEAD) {
      lean = KNEE_AHEAD;
      // Along the shin at its end, the crossing with the thigh's circle nearest to the slide asked.
      const wy = -dy - tz * Math.sin(lean), wz = -dz + tz * Math.cos(lean);
      const b = Math.cos(lean) * wy + Math.sin(lean) * wz;
      const root = Math.sqrt(Math.max(0, b * b - (wy * wy + wz * wz - length * length)));
      const near = (one: number, other: number) => (Math.abs(one - slide) <= Math.abs(other - slide) ? one : other);
      slide = Math.max(0, Math.min(this.stroke, near(-b + root - top, -b - root - top)));
    }
    lean = Math.min(LEAN_RANGE[1], lean);
    const ky = (top + slide) * Math.cos(lean) - tz * Math.sin(lean) - dy, kz = (top + slide) * Math.sin(lean) + tz * Math.cos(lean) - dz;
    return { lean, slide, miss: Math.abs(Math.hypot(ky, kz) - length) };
  }

  /**
   * The legs of the gait, asked LAST in the image (after the moods and the head): each leg is solved
   * alone for its own foot, each track follows its foot. Off the flight, the legs as they are posed
   * (both alike), their vertices put back once.
   */
  walkLegs() {
    const mesh = this.shins.getObjectByName('SLIDE_shins_mesh') as RobotPart | undefined;
    if (!mesh || !this.upperBase.length) return;
    const position = mesh.geometry.getAttribute('position');
    const pose = this.stairNow ?? this.feetAsked;
    if (!pose) {
      if (!this.walking) return;
      this.walking = false;
      for (let i = 0; i < this.upperBase.length; i++) position.setZ(this.upperStart + i, this.upperZ![i]!);
      for (let i = 0; i < this.upperStart; i++) {
        position.setY(i, this.lowerSides[3 * i + 1]!);
        position.setZ(i, this.lowerSides[3 * i + 2]!);
      }
      // Every vertex written again by the pose of both legs.
      this.slideNow = NaN;
      this.feetMoved = true;
      this.fitLegs(this.fitted.lean, this.fitted.slide);
      return;
    }
    if (!this.upperZ) {
      this.upperZ = new Float32Array(this.upperBase.length);
      for (let i = 0; i < this.upperZ.length; i++) this.upperZ[i] = position.getZ(this.upperStart + i);
    }
    if (!this.walking) this.walkLean[0] = this.walkLean[1] = this.shins.rotation.x;
    this.walking = true;
    const c = this.chassis.position, a = this.chassis.rotation.x;
    const p = this.shins.position;
    const node = this.shins.rotation.x;
    const gestured = pose === this.feetAsked, shin = this.slideNow;
    const cos0 = Math.cos(node), sin0 = Math.sin(node);
    const top = this.upperTop.y, tz = this.upperTop.z;
    const length = Math.hypot(this.knee.y, this.knee.z);
    const hipAt = () => {
      const at = this.at.copy(this.hips[0]!.position).applyQuaternion(this.chassis.quaternion);
      return [c.y + at.y, c.z + at.z] as const;
    };
    const solve = () => {
      const [hy, hz] = hipAt();
      let pullY = 0, pullZ = 0, worst = 0;
      const legs = ([0, 1] as const).map(side => {
        const foot = pose.feet[side];
        const py = p.y + foot.up, pz = p.z - foot.ahead;
        // Each leg close to its lean of the last image: no jump between two ways of reaching.
        const { lean, slide, miss } = gestured ? this.kneeAhead(py, pz, hy, hz, Math.max(0, shin - foot.up * FOOT_SHARE)) : this.legAt(py, pz, hy, hz, this.walkLean[side]!, this.pose.shin);
        const ky = py + (top + slide) * Math.cos(lean) - tz * Math.sin(lean);
        const kz = pz + (top + slide) * Math.sin(lean) + tz * Math.cos(lean);
        const far = Math.hypot(ky - hy, kz - hz);
        // What would bring the hip onto the knee of the leg that misses most.
        if (miss > worst && far > 1e-6) {
          pullY = (ky - hy) * (1 - length / far);
          pullZ = (kz - hz) * (1 - length / far);
        }
        worst = Math.max(worst, miss);
        return { foot, lean, slide, ky, kz, hy, hz };
      });
      return { legs, pullY, pullZ, worst };
    };
    let solved = solve();
    // Out of reach (the hull thrown forward by a braking, a mood that lifts, the stride that fades):
    // the hull comes back onto its legs, the leg furthest from it first.
    for (let pass = 0; pass < 3 && solved.worst > 1e-4; pass++) {
      c.y += solved.pullY;
      c.z += solved.pullZ;
      solved = solve();
    }
    this.walkMiss = solved.worst;
    const turns: { oy: number; oz: number; cos: number; sin: number; slide: number }[] = [];
    for (const [side, leg] of solved.legs.entries()) {
      this.walkLean[side] = leg.lean;
      this.hips[side]!.rotation.x = Math.atan2(leg.kz - leg.hz, leg.ky - leg.hy) - Math.atan2(this.knee.z, this.knee.y) - a;
      const dy = leg.foot.up, dz = -leg.foot.ahead, turn = leg.lean - node;
      turns.push({ oy: dy * cos0 + dz * sin0, oz: -dy * sin0 + dz * cos0, cos: Math.cos(turn), sin: Math.sin(turn), slide: leg.slide });
      const track = this.tracks[side]!;
      const rest = this.rest.get(track)!;
      track.position.y = (this.trackBase[side] ?? rest.y) + leg.foot.up;
      track.position.z = rest.z - leg.foot.ahead;
      track.rotation.x = this.trackPitch[side]! + leg.foot.pitch;
    }
    for (let i = 0; i < position.count; i++) {
      const lower = i < this.upperStart;
      const leg = turns[(lower ? this.lowerSides[3 * i]! : position.getX(i)) < 0 ? 0 : 1]!;
      const y = (lower ? this.lowerSides[3 * i + 1]! : this.upperBase[i - this.upperStart]!) + (i < this.footCount ? 0 : lower ? leg.slide / 2 : leg.slide);
      const z = lower ? this.lowerSides[3 * i + 2]! : this.upperZ[i - this.upperStart]!;
      position.setY(i, leg.oy + y * leg.cos - z * leg.sin);
      position.setZ(i, leg.oz + y * leg.sin + z * leg.cos);
    }
    this.moved(mesh);
    mesh.geometry.computeBoundingBox();
    mesh.geometry.computeBoundingSphere();
    // The grousers follow their tracks (placed by `update`, before the feet moved).
    this.placed = '';
    this.placeGrousers();
  }

  /** The shins' slide (m) and lean (rad): the upper parts' vertices move along the leaning shins. */
  private shinsAt(slide: number, lean: number) {
    this.shins.rotation.x = lean;
    // The feet of a turn (RIG-13): straight up or down in the body's frame, within the telescope's stroke.
    const feet = this.feetUp.map(up => Math.max(slide - this.stroke, Math.min(slide, up)));
    const drawn = feet.some(up => Math.abs(up) > 1e-5);
    if (Math.abs(slide - this.slideNow) < 1e-5 && !drawn && !this.feetMoved) return;
    this.slideNow = slide;
    const mesh = this.shins.getObjectByName('SLIDE_shins_mesh') as RobotPart | undefined;
    if (!mesh || !this.upperBase.length) return;
    const position = mesh.geometry.getAttribute('position');
    // Three stages: the foot stays, the middle (telescopic) part rises half way, the knee part all the way.
    for (let i = 0; i < this.lowerBase.length; i++) position.setY(this.footCount + i, this.lowerBase[i]! + slide / 2);
    for (let i = 0; i < this.upperBase.length; i++) position.setY(this.upperStart + i, this.upperBase[i]! + slide);
    if (drawn || this.feetMoved) {
      const cos = Math.cos(lean), sin = Math.sin(lean);
      const base = this.lowerSides;
      for (let i = 0; i < this.upperStart; i++) {
        const foot = i < this.footCount;
        const up = feet[base[3 * i]! < 0 ? 0 : 1]! * (foot ? 1 : 0.5);
        position.setY(i, base[3 * i + 1]! + (foot ? 0 : slide / 2) + up * cos);
        position.setZ(i, base[3 * i + 2]! - up * sin);
      }
      this.feetMoved = drawn;
    }
    this.moved(mesh);
    mesh.geometry.computeBoundingBox();
    mesh.geometry.computeBoundingSphere();
  }

  /** The shins' current slide (m), for tests. */
  get shinSlide() {
    return this.slideNow;
  }

  crouch(seconds: number) {
    // RIG-11b (greg 2026-12-21 5 h 53): standing, the knees also bend to bring a hand to the floor.
    const bend = this.current === 'humanoid' && this.pickLegs ? this.gripBend : 0;
    if (!(seconds > 0) && !(bend > 0)) return;
    const charge = seconds > 0 ? Math.min(1, seconds / 0.3) : 0;
    const down = Math.max(charge, bend);
    if (this.current === 'humanoid' && this.crouchLegs) {
      // Humanoid: the jump charges in the legs, the knees bend, the shins slide in and lean
      // forward, and the body comes down with them (knees still on the shins). Picking a thing up
      // off the floor: lower, bowing (RIG-11b).
      const deep = bend > charge ? this.pickLegs! : this.crouchLegs;
      const k = down * this.pose.stand;
      const at = (key: (typeof LEG_KEYS)[number]) => (deep[key] - this.pose[key]) * k;
      this.chassis.position.y += at('lift');
      this.chassis.position.z += at('ahead');
      this.chassis.rotation.x += at('tilt') - (bend > charge ? PICK.lean * bend * this.pose.stand : 0);
      this.fitLegs(this.pose.lean + at('lean'), this.pose.shin + at('shin'));
      return;
    }
    if (this.current === 'tall') {
      // Tall tank (lot ROBOT, greg 2026-12-16): the neck's piston comes slowly all the way down.
      const lowered = Math.min(1, seconds / TALL_JUMP_DOWN);
      const eased = lowered * lowered * (3 - 2 * lowered);
      this.piston.position.z = this.rest.get(this.piston)!.z - this.pose.piston + TALL_JUMP_STROKE * eased;
    }
    const sway = Math.sin(Math.max(0, seconds - 0.3) * Math.PI * 2 * 1.6) * down * (0.035 + 0.05 * jumpPower(seconds));
    this.chassis.position.y -= CROUCH * down;
    this.chassis.position.x += sway * 0.12;
    this.chassis.rotation.z += sway;
    this.fitLegs();
  }

  express(mood: Parameters<RobotRig['express']>[0]) {
    this.gestureArms(mood.arms);
    for (const [index, track] of this.tracks.entries()) {
      track.position.y += mood.tracks[index]!.lift;
      track.rotation.x += mood.tracks[index]!.pitch;
    }
    const free = 1 - this.pose.stand;
    this.chassis.position.y += mood.lift;
    this.chassis.position.x += mood.shift * free;
    this.chassis.rotation.x += mood.pitch * free;
    this.chassis.rotation.z += mood.roll * free;
    // Dizzy (RIG-16), the standing body sways above its feet too; the arms flail at the next image.
    this.stagger = mood.stagger;
    if (mood.stagger) {
      this.chassis.rotation.x += mood.stagger.pitch * this.pose.stand;
      this.chassis.rotation.z += mood.stagger.roll * this.pose.stand;
    }
    this.gestureLegs(mood.legs);
  }

  /** docs/202: how much of a gesture each arm follows: not one that carries, takes or is folded away. */
  private readonly gestureShare: Record<'L' | 'R', number> = { L: 0, R: 0 };
  private gestureAt = 0;
  /** What the gesture under way adds to each arm's joints, drawn on top of its pose. */
  private gestured: Record<'L' | 'R', ArmPose> | undefined;

  /** The arms of a gesture (docs/202), from the arms held out in the mode. */
  private gestureArms(asked: MoodPose['arms']) {
    if (!asked && !this.gestured) return;
    const now = performance.now();
    // At rest in the editor, the pose asked at once; in play, an arm that lets go joins the gesture smoothly.
    const step = this.posed ? 1 : 1 - Math.exp(-Math.min(0.1, (now - this.gestureAt) / 1000) * GESTURE_JOIN);
    this.gestureAt = now;
    // On their way out, the arms join it as they come.
    const path = this.armPath;
    const out = path && path.seconds > 0 ? Math.min(1, (now - path.start) / 1000 / path.seconds) : 1;
    const stand = this.current === 'humanoid' ? 1 : -1;
    const next = (side: 'L' | 'R'): ArmPose => {
      const busy = !asked || this.current === 'compact' || this.trainee_ || this.carries(side) || [...this.gestures.values()].some(gesture => gesture.sides.includes(side));
      this.gestureShare[side] += ((busy ? 0 : out) - this.gestureShare[side]) * step;
      const share = this.gestureShare[side], turn = share * 180 / Math.PI;
      if (!asked || !share) return {};
      const [raise, open, elbow, reach, wrist, hand] = side === 'L'
        ? [asked.leftRaise, asked.leftOpen, asked.leftElbow, asked.leftReach, asked.leftWrist, asked.leftHand]
        : [asked.rightRaise, asked.rightOpen, asked.rightElbow, asked.rightReach, asked.rightWrist, asked.rightHand];
      const { reach: upper, ram } = ARM_JOINTS;
      const long = share * reach / (upper.max + ram.max);
      return {
        plate: raise * turn, shoulder: -stand * open * turn, elbow: -elbow * turn, wrist: wrist * turn,
        reach: long * upper.max, ram: long * ram.max,
        fingerA1: hand * share * HAND_WIDE, fingerB1: -hand * share * HAND_WIDE,
      };
    };
    this.gestured = asked ? { L: next('L'), R: next('R') } : undefined;
    if (!asked) this.gestureShare.L = this.gestureShare.R = 0;
    if (this.arms) this.arms.dirty = true;
    this.placeArms();
  }

  /** The legs of a gesture (docs/202): knees bent as for a jump, then lower; standing, each foot off its ground. */
  private gestureLegs(asked: MoodPose['legs']) {
    this.feetAsked = undefined;
    const up = this.pose.stand;
    if (!asked || this.current === 'compact') return this.fitLegs();
    if (this.current === 'tall' || !this.squatLegs) {
      this.chassis.position.y -= CROUCH * asked.knees;
      return this.fitLegs();
    }
    const at = (key: (typeof LEG_KEYS)[number]) => (this.squatLegs![key] - this.pose[key]) * asked.knees * up;
    this.chassis.position.y += at('lift');
    this.chassis.position.z += at('ahead');
    this.chassis.rotation.x += at('tilt');
    // The head keeps its attitude: the author's own keys tilt it.
    this.level.rotation.x -= at('tilt');
    if (asked.leftFoot || asked.leftStep || asked.rightFoot || asked.rightStep) {
      const { feet: [left, right] } = this.feetAsked = this.gestureFeet;
      const rise = up * (1 - (1 - FOOT_LOW) * asked.knees);
      left.up = asked.leftFoot * rise;
      left.ahead = asked.leftStep * up;
      right.up = asked.rightFoot * rise;
      right.ahead = asked.rightStep * up;
    }
    this.fitLegs(this.pose.lean + at('lean'), this.pose.shin + at('shin'));
  }

  closeEyes(closed: number) {
    if (!this.eyes) return;
    const open = this.eyesScale * (1 - 0.85 * Math.max(0, Math.min(1, closed)));
    this.eyes.scale.y = open;
  }

  pointHead(lift: number, yaw: number, pitch: number, roll = 0) {
    if (lift !== this.lift) {
      this.lift = lift;
      this.retarget();
      // The neck follows the keys at once (the camera does): only a change of mode blends.
      // Only the piston: the hull and the legs keep the pose of this image (RIG-1). During a change
      // of mode the sequence moves it (RIG-3).
      if (!this.change) {
        this.pose.piston = this.target.piston;
        this.piston.position.z = this.rest.get(this.piston)!.z - this.pose.piston;
      }
    }
    this.lift = lift;
    // Compact: the head lies on the deck, neither turned nor slid out (greg, 2026-12-14).
    // Elsewhere it turns as far as the aim (±90°, runtime/robot-body.ts AIM) and leans ±45°.
    const turn = this.current === 'compact' ? 0 : yaw + (this.bodyNow?.headYaw ?? 0);
    this.yaw.rotation.y = turn;
    // The round piston rod with its flat top turns with the head (about its own axis, −Z).
    if (this.rod) this.rod.rotation.z = -turn;
    this.pitch.rotation.set(pitch, 0, -roll - (this.bodyNow?.headRoll ?? 0), 'XYZ');
    const deck = this.deckLean;
    if ((deck.pitch || deck.roll) && this.current !== 'compact') {
      // What the body did not make up for, seen by a head turned aside: the picture of its eyes stays level.
      const up = deck.pitch + this.sway.pitch.value, right = deck.roll + this.sway.roll.value;
      const cos = Math.cos(turn), sin = Math.sin(turn);
      this.pitch.rotation.x -= up * cos - right * sin;
      this.pitch.rotation.z -= right * cos + up * sin;
    }
    // ACTIONS-1: a tap of the head. The neck leans forward in the tall tank, the piston thrusts
    // the head out and its rod stretches like a telescopic stage (no part more to draw).
    // Each image starts from the mode's pose (applyMode, by `update`): the tap is added to it.
    const tap = this.striking();
    if (performance.now() < this.strikeEnd && this.current !== 'compact') {
      this.yaw.rotation.y = this.strikeYaw;
      if (this.rod) this.rod.rotation.z = -this.strikeYaw;
    }
    if (tap > 0) {
      if (this.current === 'tall') {
        this.neck.rotation.x -= STRIKE_LEAN * tap;
        this.level.rotation.x = -this.neck.rotation.x - this.pose.tilt;
      }
      this.piston.position.z -= STRIKE_REACH * tap;
      if (this.current === 'humanoid') this.pitch.rotation.x += 0.3 * tap;
    }
    if (this.rod) this.rod.scale.z = 1 + (this.rodLength > 0 ? STRIKE_REACH * tap / this.rodLength : 0);
    this.placeStage();
    // The last call of an image: the tracks have their pose (suspension and mood) by now.
    this.placeGrousers();
  }

  /** RIG-5: the arms' joints and the vertices each one carries, read once from the model. */
  private rigArms(segments: Object3D[], start: number, counts: number[]) {
    const hull = this.hullMesh;
    if (!hull) return;
    const nodes = new Map<string, { node: Object3D; axis: 'x' | 'y' | 'z'; slide: boolean; min: number; max: number; side: 'L' | 'R'; rest: Vector3; restTurn: Quaternion }>();
    for (const side of ['L', 'R'] as const) {
      for (const [joint, spec] of Object.entries(ARM_JOINTS)) {
        const node = this.chassis.getObjectByName(spec.node.replace('{S}', side));
        if (!node) continue;
        const data = node.userData as { agirAxis?: string };
        const axis = data.agirAxis === 'y' || data.agirAxis === 'z' ? data.agirAxis : 'x';
        const slide = node.name.startsWith('SLIDE_');
        nodes.set(`${side}.${joint}`, { node, axis, slide, min: spec.min, max: spec.max, side, rest: node.position.clone(), restTurn: node.quaternion.clone() });
      }
    }
    // Each segment's rest frame in the hull's: a vertex moves by pose × rest⁻¹.
    const inverseIn = (node: Object3D) => this.relative(node).invert();
    const list: { node: Object3D; inverse: Matrix4 }[] = [];
    const index = new Map<Object3D, number>();
    const total = counts.reduce((sum, count) => sum + count, 0);
    const owner = new Uint8Array(total);
    let at = 0;
    for (const [i, node] of segments.entries()) {
      if (!index.has(node)) { index.set(node, list.length); list.push({ node, inverse: inverseIn(node) }); }
      owner.fill(index.get(node)!, at, at + counts[i]!);
      at += counts[i]!;
    }
    const position = hull.geometry.getAttribute('position');
    const normal = hull.geometry.getAttribute('normal');
    const zero = () => Object.fromEntries(Object.keys(ARM_JOINTS).map(joint => [joint, 0])) as Record<ArmJoint, number>;
    this.arms = {
      nodes, segments: list, owner, start,
      base: (position.array as Float32Array).slice(start * 3, (start + total) * 3),
      normals: normal ? (normal.array as Float32Array).slice(start * 3, (start + total) * 3) : undefined,
      pose: { L: zero(), R: zero() }, dirty: false,
    };
  }

  /** A node's matrix in the hull's frame (its chain of local matrices up to the hull). */
  private relative(node: Object3D) {
    const out = new Matrix4();
    for (let at: Object3D | null = node; at && at !== this.chassis; at = at.parent) {
      at.updateMatrix();
      out.premultiply(at.matrix);
    }
    return out;
  }

  /** The joints an arm has, with their limits in the current mode (left-hand values). */
  armLimits(side: 'L' | 'R' = 'L') {
    const limits: Partial<Record<ArmJoint, readonly [number, number]>> = {};
    for (const joint of Object.keys(ARM_JOINTS) as ArmJoint[]) {
      const entry = this.arms?.nodes.get(`${side}.${joint}`);
      if (!entry) continue;
      const mode = MODE_ARMS[this.current][joint];
      limits[joint] = mode ? [Math.max(entry.min, mode[0]), Math.min(entry.max, mode[1])] : [entry.min, entry.max];
    }
    return limits;
  }

  /**
   * The fingers at rest: hanging (tanks), or along the forearm standing (greg 2026-12-21 6 h 46,
   * easier to animate from).
   */
  private restFingers(): ArmPose {
    const up = this.armsOut && this.current !== 'compact' ? FINGERS_UP : 0;
    return { fingerA1: up, fingerB1: up, fingerA2: 0, fingerB2: 0 };
  }

  /** The arms are out (RIG-12), as the World says; stowed at first. */
  private armsOut = false;
  /** The arms at rest in a mode, out or stowed. */
  private armRest(mode = this.current): ArmPose {
    return this.armsOut ? ARM_OUT[mode] : ARM_STOWED;
  }

  /** docs/202: the arms are put where they are asked at once (a still picture, in the editor). */
  private posed = false;

  /**
   * Brings the arms out or stows them (RIG-12); asked at each image, it waits for a gesture's end.
   * `seconds`: the whole way in that time (docs/202: an author's gesture that uses them; 0: at once).
   */
  deploy(out: boolean, seconds?: number) {
    this.posed = seconds === 0;
    if (out === this.armsOut || this.gestures.size) return;
    this.armsOut = out;
    this.armsTo(this.current);
    if (seconds === undefined || !this.armPath) return;
    this.armPath.seconds = seconds;
    if (!seconds) this.stepArms(performance.now());
  }

  /** Poses an arm (RIG-5), within the limits of the mode (`joined`: the hinge a little past them, both hands together); returns the pose kept. */
  armPose(side: 'L' | 'R', pose: ArmPose, joined = false) {
    const arms = this.arms;
    if (!arms) return undefined;
    const limits = this.armLimits(side);
    for (const [joint, value] of Object.entries(pose) as [ArmJoint, number][]) {
      const own = limits[joint], limit = joined && joint === 'shoulder' && own ? [Math.min(own[0], SHOULDER_JOIN[this.current][0]), Math.max(own[1], SHOULDER_JOIN[this.current][1])] as const : own;
      if (!limit || !Number.isFinite(value)) continue;
      const kept = Math.max(limit[0], Math.min(limit[1], value));
      if (kept !== arms.pose[side][joint]) {
        arms.pose[side][joint] = kept;
        arms.dirty = true;
      }
    }
    // greg: no ram comes out while the fingers hang (they would hit the arm): they lift first
    // (RIG-10: the pair, keeping its spread, the middle of the two at 90° at least).
    const own = arms.pose[side];
    if ((own.reach > 0 || own.ram > 0) && limits.fingerA1 && limits.fingerB1) {
      const lift = FINGERS_UP - (own.fingerA1 + own.fingerB1) / 2;
      if (lift > 0) {
        own.fingerA1 = Math.min(limits.fingerA1[1], own.fingerA1 + lift);
        own.fingerB1 = Math.min(limits.fingerB1[1], own.fingerB1 + lift);
        arms.dirty = true;
      }
    }
    // RIG-10: the second phalanges never cross each other.
    const most = fingerContact((own.fingerA1 - own.fingerB1) / 2);
    for (const phalanx of ['fingerA2', 'fingerB2'] as const) {
      if (own[phalanx] > most) { own[phalanx] = most; arms.dirty = true; }
    }
    this.placeArms();
    return { ...arms.pose[side] };
  }

  /** Puts an arm's hinges and rams at a pose (the nodes only, not the hull's vertices). */
  private poseNodes(side: 'L' | 'R', pose: Record<ArmJoint, number>) {
    const arms = this.arms!;
    for (const [key, entry] of arms.nodes) {
      if (entry.side !== side) continue;
      const joint = key.slice(2) as ArmJoint;
      entry.node.position.copy(entry.rest);
      entry.node.quaternion.copy(entry.restTurn);
      // The right arm is built as the mirror of the left: turns about Y and Z go the other way.
      const mirror = entry.side === 'R' && entry.axis !== 'x' && !entry.slide ? -1 : 1;
      const value = pose[joint] * mirror * ARM_JOINTS[joint].sign;
      if (entry.slide) entry.node.position.addScaledVector(AXES[entry.axis].clone().applyQuaternion(entry.restTurn), value);
      else entry.node.quaternion.multiply(this.turn.setFromAxisAngle(AXES[entry.axis], value * Math.PI / 180));
    }
  }

  /**
   * Where a hand holds (RIG-11), in the hull's frame: between the second phalanges, a little past
   * their hinges, for the nodes as they are posed now.
   */
  private handPoint(side: 'L' | 'R') {
    const at = (finger: string) => new Vector3().setFromMatrixPosition(this.relative(this.arms!.nodes.get(`${side}.${finger}`)!.node));
    const first = at('fingerA1').add(at('fingerB1')).multiplyScalar(0.5);
    const second = at('fingerA2').add(at('fingerB2')).multiplyScalar(0.5);
    return second.add(second.clone().sub(first).multiplyScalar(0.6));
  }

  handAt(side: 'L' | 'R'): Vector3Tuple | undefined {
    return this.arms && !this.trainee_ ? this.handPoint(side).applyMatrix4(this.hullFrame()).toArray() : undefined;
  }

  /** A hand's place for a pose of its arm, in the hull's frame (the nodes are posed back after). */
  private handFor(side: 'L' | 'R', pose: ArmPose): [number, number, number] {
    const arms = this.arms!;
    this.poseNodes(side, { ...arms.pose[side], ...pose });
    const point = this.handPoint(side);
    this.poseNodes(side, arms.pose[side]);
    return [point.x, point.y, point.z];
  }

  /** The robot's frame to the hull's (and back), as the last image left them. */
  private hullFrame() {
    this.group.updateWorldMatrix(true, true);
    return this.chassis.matrixWorld;
  }

  /**
   * The gesture of the arms around what the robot carries (RIG-11, greg 2026-12-21): taken where
   * it lay, held in the hand while carried (it follows the hull's sway), put down where it goes.
   * By thing: each hand may have its own (MAINS-2).
   */
  private readonly gestures = new Map<string, { keys: Map<'L' | 'R', GripKey[]>; start: number; handover: number; sides: ('L' | 'R')[]; kind: 'take' | 'put' | 'hold' | 'use' | 'throw'; at: Vector3; deep: number; from: number; /** How long one turn of a crank takes (s). */ round?: number }>();
  /** The arms that carry each thing, and the hand's opening on it. */
  private readonly carrying = new Map<string, { sides: ('L' | 'R')[]; open: number; mode: RobotModeId; size: Vector3Tuple; heavy: boolean; /** Where the hands stay on a block they drag (MAINS-5), in R-01's frame: middle, half width, height, near face. */ spot?: Spot }>();

  /** The gestures asked while the arms are still on their way out (RIG-12): done once they are there. */
  private readonly pending = new Map<string, GripEvent>();

  /** The arm holds a thing, or is about to. */
  private carries(side: 'L' | 'R') {
    for (const { sides } of this.carrying.values()) if (sides.includes(side)) return true;
    return false;
  }

  grip(event: GripEvent) {
    const arms = this.arms;
    if (!arms || this.trainee_) return;
    const id = event.id ?? '';
    if (this.armPath && this.current !== 'compact') {
      // Put down before the arm even took it: nothing to show.
      if (this.pending.get(id)?.kind === 'take' && event.kind === 'put') this.pending.delete(id);
      else this.pending.set(id, event);
      return;
    }
    // The knees go from how they are to what the thing asks, then to what carrying it asks.
    const from = this.gripBend;
    const spot = event.drag ? this.dragSpot(event) : undefined;
    const deep = kneesFor(spot?.y ?? event.at[1] - this.group.position.y);
    const toHull = this.bentFrame(deep).invert();
    const world = new Vector3(...event.at);
    const target = world.clone().applyMatrix4(toHull);
    const width = Math.max(event.size[0], event.size[2]);
    // Each arm moves in its own upright plane. Which hands: the game's choice (MAINS-1), the hand
    // of the thing's side or both for a wide thing between them; put down, the hands that carry it.
    const carried = event.kind === 'put' ? this.carrying.get(id) : undefined;
    const sides: ('L' | 'R')[] = carried?.sides ?? (event.by === 'both' ? ['L', 'R'] : [event.by]);
    const open = carried?.open ?? handOpening(width, sides.length);
    if (event.kind === 'put') this.carrying.delete(id);
    else this.carrying.set(id, { sides, open, mode: this.current, size: [...event.size], heavy: event.heavy === true, ...(spot ? { spot } : {}) });
    // A hand asked again before its last gesture is over leaves that one.
    for (const [other, gesture] of this.gestures) if (gesture.sides.some(side => sides.includes(side))) this.gestures.delete(other);
    if (this.current === 'compact') {
      // greg (2026-12-21 5 h 53): folded, R-01 has no arms to use; the thing stays where the game
      // puts it, and the arms take it in hand once they are out (stepGrip).
      return;
    }
    if (event.thrown) {
      // The thing is gone at once; the arms swing after it and come back.
      this.cocked = undefined;
      const { swing, back } = THROW_SECONDS;
      const keys = new Map(sides.map(side => [side, [
        { at: 0, arm: { ...arms.pose[side] }, open, close: 1 }, { at: swing, arm: this.throwPose(side, { sides, size: event.size }, 'out'), open: 1, close: 0 },
        { at: swing + back, arm: { ...this.armRest() }, open: 0, close: 0 },
      ]]));
      this.gestures.set(id, { keys, start: performance.now(), handover: 0, sides, kind: 'throw', at: world, deep: 0, from });
      this.steadyOther(sides);
      return;
    }
    const plans = sides.map(side => {
      // A block on the floor: the hands go on it and stay there, or leave it.
      if (spot) {
        const hold = event.kind === 'take' ? this.carryPose(side, this.carryBend) : { ...arms.pose[side] };
        return { side, ...gripKeys(event.kind, { ...arms.pose[side] }, hold, event.kind === 'take' ? hold : { ...this.armRest() }, open) };
      }
      const { limits, fixed } = this.gripArm(side);
      // RIG-13: the shoulder turns towards the thing; with both hands, each goes to its own side.
      const aim = [target.x + (sides.length === 2 ? (side === 'L' ? -1 : 1) * (width / 2 + (bulky(event.size) ? 0.02 : 0)) : 0), target.y, target.z] as const;
      const reach = reachPose(pose => this.handFor(side, pose), aim, { ...limits, ...GRIP_RAMS[this.current], shoulder: SHOULDER_AIM[this.current] }, fixed).pose;
      const after = event.kind === 'take' ? this.carryPose(side, this.carryBend) : { ...this.armRest() };
      return { side, ...gripKeys(event.kind, { ...arms.pose[side] }, reach, after, open) };
    });
    this.gestures.set(id, { keys: new Map(plans.map(plan => [plan.side, plan.keys])), start: performance.now(), handover: plans[0]!.handover, sides, kind: event.kind, at: world, deep, from });
    this.steadyOther(sides);
  }

  /** The thing the arms are wound up to throw (MAINS-8). */
  private cocked: string | undefined;
  cock(id: string | undefined) {
    const carrying = id === undefined ? undefined : this.carrying.get(id);
    const wanted = carrying && this.arms && !this.armPath && this.current !== 'compact' && !this.gestures.has(id!) ? id : id === undefined ? undefined : this.cocked;
    if (wanted === this.cocked) return;
    const moved = wanted ?? this.cocked!, held = this.carrying.get(moved);
    this.cocked = wanted;
    // Thrown already: its swing is under way.
    if (!held || !this.arms) return;
    this.swing(moved, held, side => (wanted ? this.throwPose(side, held, 'back') : this.carryPose(side, this.carryBend)));
  }

  private swing(id: string, held: { sides: ('L' | 'R')[]; open: number }, to: (side: 'L' | 'R') => ArmPose) {
    const keys = new Map(held.sides.map(side => [side, [
      { at: 0, arm: { ...this.arms!.pose[side] }, open: held.open, close: 1 }, { at: THROW_SECONDS.cock, arm: to(side), open: held.open, close: 1 },
    ]] as const).map(([side, steps]) => [side, [...steps]]));
    this.gestures.set(id, { keys, start: performance.now(), handover: 0, sides: held.sides, kind: 'hold', at: new Vector3(), deep: 0, from: 0 });
  }

  /** The arm drawn back before a throw, or stretched after it: under and out for the tank, over the shoulder for the humanoid. */
  private throwPose(side: 'L' | 'R', { sides, size }: { sides: readonly ('L' | 'R')[]; size: Vector3Tuple }, way: 'back' | 'out'): ArmPose {
    const { limits, fixed } = this.gripArm(side);
    const [y, z] = THROW_AT[this.current === 'humanoid' ? 'humanoid' : 'tall'][way];
    this.group.updateWorldMatrix(true, true);
    const point = new Vector3(0, y, way === 'back' && bulky(size) ? z - size[2] / 2 : z).applyMatrix4(this.group.matrixWorld).applyMatrix4(this.bentFrame(0).invert());
    const out = side === 'L' ? -1 : 1, x = sides.length === 2 && bulky(size) ? out * (Math.max(size[0], size[2]) / 2 + 0.02) : this.shoulderX(side);
    return reachPose(pose => this.handFor(side, pose), [x, point.y, point.z], { ...limits, ...GRIP_RAMS[this.current], shoulder: SHOULDER_AIM[this.current] }, fixed).pose;
  }

  /** Poses already found for a control (MAINS-6): pressing the same one again looks for nothing. */
  private readonly usePoses = new Map<string, ArmPose>();
  /** A control asked for while R-01 stands up: done once the arms are there. */
  private wanted: UseEvent | undefined;

  /** MAINS-6: a free hand comes up to a control, touches it half a second later, acts, goes back to rest. */
  operate(event: UseEvent): boolean {
    const arms = this.arms;
    if (!arms || this.trainee_ || this.current === 'compact') return false;
    if (this.armPath) {
      this.wanted = event;
      return true;
    }
    this.group.updateWorldMatrix(true, true);
    const own = new Vector3(...event.at).applyMatrix4(this.group.matrixWorld.clone().invert());
    // Behind the hull, no arm goes: the head does it (ACTIONS-1).
    if (own.z > 0.05) return false;
    // Still winding (MAINS-7): one more turn once this one ends, the hand stays on.
    const going = this.gestures.get('use');
    if (going) {
      const left = going.start / 1000 + going.handover - performance.now() / 1000;
      if (event.gesture === 'wind' && going.round && left > 0 && left < 0.1) {
        const from = going.handover, turn = going.round;
        for (const [side, keys] of going.keys) {
          const back = keys.pop()!, first = keys.findIndex(key => key.at >= USE_SECONDS.contact - 1e-6);
          const circle = keys.slice(first, first + 5).slice(1).map((key, k) => ({ ...key, at: from + (k + 1) * turn / 4 }));
          going.keys.set(side, [...keys, ...circle, { ...back, at: from + turn + USE_SECONDS.back }]);
        }
        going.handover = from + turn;
      }
      return true;
    }
    const free = (['L', 'R'] as const).filter(side => !this.carries(side) && ![...this.gestures.values()].some(gesture => gesture.sides.includes(side)));
    const both = event.apart !== undefined && free.length > 1;
    const side = free.length > 1 ? (own.x < -0.01 ? 'L' : 'R') : free[0];
    if (!side) return false;
    const sides: ('L' | 'R')[] = both ? ['L', 'R'] : [side];
    const from = this.gripBend, deep = kneesFor(own.y);
    const toHull = this.bentFrame(deep).invert();
    // Out: from the control towards R-01, level.
    const out = new Vector3(-own.x, 0, -own.z).normalize(), across = new Vector3(out.z, 0, -out.x);
    const steps = useSteps(event.gesture, both);
    const end = steps.at(-1)!.at;
    const plans = sides.map(side => {
      const { limits, fixed } = this.gripArm(side);
      const reaching = { ...limits, shoulder: (both ? SHOULDER_JOIN : SHOULDER_AIM)[this.current] };
      // Two hands on a wheel: one at each side of it, going round together. On a handle, they close on it.
      const hand = side === 'L' ? -1 : 1, half = both ? hand * event.apart! / 2 : 0, round = both && event.gesture === 'wind';
      let near: ArmPose | undefined;
      const pose = (step: { out: number; up: number; side: number }, wide = 0): ArmPose => {
        const point = own.clone().addScaledVector(out, step.out).addScaledVector(across, (round ? hand * step.up : step.side) + half + hand * wide);
        point.y = own.y + (round ? hand * step.side : step.up);
        const target = point.applyMatrix4(this.group.matrixWorld).applyMatrix4(toHull);
        const key = `${this.current}${side}${both}${[target.x, target.y, target.z].map(value => Math.round(value * 50)).join()}`;
        const known = this.usePoses.get(key);
        if (known) return near = known;
        near = reachPose(tried => this.handFor(side, tried), [target.x, target.y, target.z], reaching, fixed, near).pose;
        if (this.usePoses.size >= 64) this.usePoses.delete(this.usePoses.keys().next().value!);
        this.usePoses.set(key, near);
        return near;
      };
      const touched = steps.map(step => ({ at: step.at, arm: { ...pose(step), wrist: step.wrist }, open: 0.3, close: step.close }));
      const keys: GripKey[] = [
        { at: 0, arm: { ...arms.pose[side] }, open: 0, close: 0 },
        // The rams stay in until the hand is before the control.
        { at: USE_SECONDS.approach, arm: { ...pose({ ...steps[0]!, out: 0.05 }, both && !round ? 0.08 : 0), reach: 0, ram: 0, wrist: 0 }, open: 0.3, close: 0 },
        ...touched,
        { at: end + USE_SECONDS.back, arm: { ...this.armRest() }, open: 0, close: 0 },
      ];
      return [side, keys] as const;
    });
    this.gestures.set('use', { keys: new Map(plans), start: performance.now(), handover: end, sides, kind: 'use', at: new Vector3(...event.at), deep, from, ...(event.gesture === 'wind' ? { round: end - USE_SECONDS.contact } : {}) });
    this.steadyOther(sides);
    return true;
  }

  /**
   * MAINS-2: standing, the knees bend for one hand while the other holds something. That arm turns
   * as the hull goes down, so that its thing stays where it was instead of going through the tracks:
   * how much each joint turns, worked out once per gesture.
   */
  private readonly steady = new Map<'L' | 'R', ArmPose>();
  private steadyOther(busy: readonly ('L' | 'R')[]) {
    for (const side of busy) this.steady.delete(side);
    if (this.current !== 'humanoid') return;
    for (const side of ['L', 'R'] as const) {
      if (busy.includes(side) || !this.carries(side)) continue;
      const up = this.carryPose(side, 0);
      const down = this.carryPose(side, 1);
      this.steady.set(side, Object.fromEntries((Object.keys(up) as ArmJoint[]).map(joint => [joint, down[joint]! - up[joint]!])));
    }
  }

  /**
   * How an arm takes things in this mode: its joints' range and the joints kept. Tall tank: the
   * compact's gesture from the compact's folded pose (RIG-11b). Standing: the arm as it is, elbow in
   * front, the plate turning the hanging arm forward the short way (never round over the head).
   */
  private gripArm(side: 'L' | 'R') {
    const limits = { ...this.armLimits(side) };
    // Only the reach turns the shoulder (it gives its own range); carrying, the hinge is at rest.
    delete limits.shoulder;
    if (this.current === 'humanoid') limits.plate = [ARM_JOINTS.plate.min, -60];
    const fixed: ArmPose = { shoulder: ARM_OUT[this.current].shoulder!, wrist: 0 };
    return { limits, fixed };
  }
  /** How far the knees bend for the gesture (0 up, 1 the jump's deepest crouch), standing only. */
  private gripBend = 0;
  /** Under a heavy thing, the knees stay bent (MAINS-4). */
  private get carryBend() {
    if (this.current !== 'humanoid') return 0;
    for (const { heavy, spot } of this.carrying.values()) if (heavy || spot) return spot ? kneesFor(spot.y) : HEAVY_KNEES;
    return 0;
  }
  /** The part of it that each hand asked for its own gesture. */
  private readonly ownBend = { L: 0, R: 0 };

  /**
   * The hull's frame (robot → hull) with the knees at `bend`: 1 where the hand gets to the thing
   * (standing, crouch's humanoid pose), 0 where it carries it. Elsewhere, the frame of the last image.
   */
  private bentFrame(bend = 1) {
    const frame = this.hullFrame().clone();
    const deep = this.pickLegs;
    if (this.current !== 'humanoid' || !deep) return frame;
    const { position, rotation } = this.chassis;
    const saved = { y: position.y, z: position.z, x: rotation.x };
    // Only the hull's own lift, step forward and tilt: what crouch() adds on top of the pose now.
    const k = (bend - this.gripBend) * this.pose.stand;
    position.y += (deep.lift - this.pose.lift) * k;
    position.z += (deep.ahead - this.pose.ahead) * k;
    rotation.x += (deep.tilt - this.pose.tilt - PICK.lean) * k;
    frame.copy(this.hullFrame());
    position.y = saved.y;
    position.z = saved.z;
    rotation.x = saved.x;
    this.hullFrame();
    return frame;
  }

  /**
   * The arm that carries what `side` holds, knees at `bend`: where the game holds it, ahead of R-01;
   * standing, what both hands hold is before the chest (MAINS-3). Around a bulky thing, the shoulders
   * open to its sides; else the arm hangs ahead of its own shoulder.
   */
  private dragSpot({ at, size }: GripEvent): Spot {
    this.group.updateWorldMatrix(true, true);
    const centre = new Vector3(...at).applyMatrix4(this.group.matrixWorld.clone().invert());
    return { x: centre.x, half: size[0] / 2, y: Math.max(0.06, Math.min(DRAG_HEIGHT[this.current], centre.y + size[1] / 2 - 0.05)), z: centre.z + size[2] / 2 };
  }

  private carryPose(side: 'L' | 'R', bend = 0) {
    const { limits, fixed } = this.gripArm(side);
    const carried = [...this.carrying.values()].find(({ sides }) => sides.includes(side));
    const size = carried?.size ?? [0, 0, 0];
    const both = carried?.sides.length === 2;
    this.group.updateWorldMatrix(true, true);
    const reaching = { ...limits, ...GRIP_RAMS[this.current], shoulder: SHOULDER_AIM[this.current] };
    if (carried?.spot) {
      // On its two sides when the arms go round it, else flat on its face before each shoulder.
      const { x, half, y, z } = carried.spot, out = side === 'L' ? -1 : 1;
      const around = both && half < 0.26;
      const point = new Vector3(around ? x + out * (half + 0.01) : both ? this.shoulderX(side) : x, y, around ? z - 0.05 : z).applyMatrix4(this.group.matrixWorld).applyMatrix4(this.bentFrame(bend).invert());
      return reachPose(pose => this.handFor(side, pose), [point.x, point.y, point.z], reaching, fixed).pose;
    }
    const height = carried?.heavy ? size[1] / 2 + HEAVY_LIFT : both && this.current === 'humanoid' ? CHEST : holdHeight(size);
    const point = new Vector3(0, height, -holdAhead(size)).applyMatrix4(this.group.matrixWorld).applyMatrix4(this.bentFrame(bend).invert());
    const shoulder = this.shoulderX(side);
    const wide = both && bulky(size) && Math.max(size[0], size[2]) / 2 > Math.abs(shoulder);
    const x = wide ? (side === 'L' ? -1 : 1) * (Math.max(size[0], size[2]) / 2 + 0.02) : shoulder;
    return reachPose(pose => this.handFor(side, pose), [x, point.y, point.z], wide ? reaching : limits, fixed).pose;
  }

  private stepGrip(now: number) {
    const arms = this.arms;
    if (!arms) return;
    if (this.pending.size && !this.armPath) {
      const events = [...this.pending.values()];
      this.pending.clear();
      for (const event of events) this.grip(event);
      return;
    }
    if (this.wanted && !this.armPath) {
      const event = this.wanted;
      this.wanted = undefined;
      this.operate(event);
      return;
    }
    if (!this.gestures.size) {
      this.gripBend = this.carryBend;
      // Carried through a change of mode: the hands go back to holding once the arms are there.
      for (const [id, carrying] of this.carrying) {
        if (carrying.mode === this.current || this.armPath) continue;
        carrying.mode = this.current;
        // Folded up: the hands let go, the thing rides where the game puts it.
        if (this.current === 'compact') for (const side of carrying.sides) this.armPose(side, this.restFingers());
        else if (carrying.sides.length) {
          // Out again: the arms come to hold it.
          const plans = carrying.sides.map(side => {
            const hold = this.carryPose(side, this.carryBend);
            const keys = gripKeys('take', { ...arms.pose[side] }, hold, hold, carrying.open).keys.map(key => ({ ...key, open: carrying.open, close: 1 }));
            return { side, keys };
          });
          this.gestures.set(id, { keys: new Map(plans.map(plan => [plan.side, plan.keys])), start: now, handover: 0, sides: carrying.sides, kind: 'hold', at: new Vector3(), deep: 0, from: 0 });
        }
      }
      return;
    }
    this.gripBend = this.gestures.size ? 0 : this.carryBend;
    this.ownBend.L = this.ownBend.R = 0;
    for (const [id, gesture] of this.gestures) if (this.stepGesture(gesture, now)) this.gestures.delete(id);
  }

  /** One gesture at `now`; true once it is over. */
  private stepGesture(gesture: { keys: Map<'L' | 'R', GripKey[]>; start: number; handover: number; sides: ('L' | 'R')[]; kind: 'take' | 'put' | 'hold' | 'use' | 'throw'; deep: number; from: number }, now: number) {
    const t = (now - gesture.start) / 1000;
    // Standing, the knees bend while the hand goes down and straighten as it comes back up.
    const { hand, back } = GRIP_SECONDS;
    const ease = (x: number) => { const c = Math.max(0, Math.min(1, x)); return c * c * (3 - 2 * c); };
    const there = gesture.kind === 'use' ? USE_SECONDS.contact : gesture.handover - hand;
    // Two hands at work: the knees serve the one that needs them most.
    const low = gesture.from + (gesture.deep - gesture.from) * ease(t / there);
    const bend = gesture.kind === 'hold' ? this.carryBend : low + (this.carryBend - low) * ease((t - gesture.handover) / back);
    this.gripBend = Math.max(this.gripBend, bend);
    let done = true;
    for (const side of gesture.sides) {
      this.ownBend[side] = bend;
      const state = sampleGrip(gesture.keys.get(side)!, t);
      this.armPose(side, state.arm, gesture.kind === 'use' && gesture.sides.length > 1);
      this.hand(side, state.open, state.close);
      done &&= state.done;
    }
    if (done && (gesture.kind === 'put' || gesture.kind === 'use' || gesture.kind === 'throw')) for (const side of gesture.sides) this.armPose(side, this.restFingers());
    return done;
  }

  private shoulderX(side: 'L' | 'R') {
    return new Vector3().setFromMatrixPosition(this.relative(this.arms!.nodes.get(`${side}.plate`)!.node)).x;
  }

  /**
   * Where the view draws the carried thing now (world), or nothing: where the game puts it. Taking,
   * it stays where it lay until the hand shuts; putting down, it leaves the hand when it opens.
   */
  heldPoint(id = ''): Vector3Tuple | undefined {
    const pending = this.pending.get(id);
    if (pending?.kind === 'take') return [...pending.at];
    const gesture = this.gestures.get(id);
    const carrying = this.carrying.get(id);
    const sides = gesture?.sides ?? carrying?.sides;
    if (!sides || !this.arms || this.trainee_ || this.current === 'compact' || carrying?.mode === 'compact') return undefined;
    const frame = this.hullFrame();
    const point = new Vector3();
    for (const side of sides) point.add(this.handPoint(side));
    point.multiplyScalar(1 / sides.length).applyMatrix4(frame);
    if (gesture?.kind === 'throw') return undefined;
    if (gesture) {
      // The hand does not always get there (too far, too low): the thing slides between where it
      // lies and the hand while the hand shuts on it, or opens and lets it go.
      const t = (performance.now() - gesture.start) / 1000;
      const shut = (t - gesture.handover + GRIP_SECONDS.hand) / GRIP_SECONDS.hand;
      const letGo = (t - gesture.handover) / GRIP_SECONDS.hand;
      if (gesture.kind === 'take' && shut < 1) return gesture.at.clone().lerp(point, Math.max(0, shut) ** 2).toArray();
      if (gesture.kind === 'put' && letGo >= 1) return undefined;
      if (gesture.kind === 'put' && letGo > 0) return point.lerp(gesture.at, letGo).toArray();
    }
    return point.toArray();
  }

  /** RIG-13: the small movements of the arms that are out, added to their pose when they are drawn. */
  private readonly life = new ArmLife();
  private stagger: MoodPose['stagger'];
  private lively: Record<'L' | 'R', ArmPose> | undefined;

  private stepLife(now: number) {
    const arms = this.arms;
    if (!arms) return;
    // Neither for a still picture: in the editor, a gesture's keys are seen exactly (docs/202).
    const still = this.posed || !this.armsOut || !!this.armPath || this.gestures.size > 0 || !!this.trainee_;
    const free = (side: 'L' | 'R') => !still && !this.carries(side);
    const next = this.life.update(now / 1000, this.current, { L: free('L'), R: free('R') }, this.motion, this.stagger);
    const live = this.bodyNow;
    if (next && live) {
      // An arm that starts to take or carry leaves the stride as smoothly as its own life.
      for (const side of ['L', 'R'] as const) {
        const share = this.life.share(side);
        next[side].plate = (next[side].plate ?? 0) + share * live.plate[side];
        next[side].elbow = (next[side].elbow ?? 0) + share * live.elbow[side];
        next[side].shoulder = (next[side].shoulder ?? 0) - share * live.open;
      }
    }
    if (!next && !this.lively) return;
    this.lively = next;
    arms.dirty = true;
    this.placeArms();
  }

  /** The small gestures at rest (RIG-13): `calm` holds them back; true when a new picture is due for one. */
  restless(calm: boolean) {
    this.life.calm = this.bodyLife.calm = calm;
    return this.life.restless(performance.now() / 1000) || this.bodyLife.restless(performance.now() / 1000);
  }

  /** An arm's pose as drawn: its own, plus what makes it live, within the joints' ends. */
  private drawnPose(side: 'L' | 'R') {
    const pose = this.arms!.pose[side];
    const lively = this.lively?.[side];
    const steady = this.steady.get(side);
    const others = steady ? this.gripBend - this.ownBend[side] : 0;
    const gestured = this.gestured?.[side];
    if (!lively && others <= 0 && !gestured) return pose;
    const out = { ...pose };
    if (steady && others > 0) for (const [joint, turn] of Object.entries(steady) as [ArmJoint, number][]) out[joint] = (pose[joint] ?? 0) + turn * others;
    // The hand that reaches a thing arrives exactly: no small movement left over it.
    const share = [...this.gestures.values()].some(gesture => gesture.sides.includes(side)) ? 1 - this.gripBend : 1;
    for (const [joint, offset] of Object.entries(lively ?? {}) as [ArmJoint, number][]) {
      const { min, max } = ARM_JOINTS[joint];
      const own = out[joint]!;
      out[joint] = Math.max(Math.min(min, own), Math.min(Math.max(max, own), own + offset * share));
    }
    if (gestured) {
      const limits = this.armLimits(side);
      for (const [joint, offset] of Object.entries(gestured) as [ArmJoint, number][]) {
        const limit = limits[joint];
        // Standing, the arm at rest is at its plate's end: a little further back is the other way round.
        if (limit) out[joint] = Math.max(joint === 'plate' && limit[0] === ARM_JOINTS.plate.min ? limit[0] - ARM_BACK : limit[0], Math.min(limit[1], out[joint]! + offset));
      }
    }
    return out;
  }

  /** The arms' vertices at their pose, when it changed (one pass over a few hundred vertices). */
  private placeArms() {
    const arms = this.arms;
    if (!arms?.dirty) return;
    arms.dirty = false;
    for (const side of ['L', 'R'] as const) this.poseNodes(side, this.drawnPose(side));
    const hull = this.hullMesh!;
    const position = hull.geometry.getAttribute('position');
    const normal = hull.geometry.getAttribute('normal');
    const moves = arms.segments.map(({ node, inverse }) => this.relative(node).multiply(inverse));
    const turns = moves.map(move => new Matrix4().extractRotation(move));
    const point = new Vector3();
    for (let i = 0; i < arms.owner.length; i++) {
      const s = arms.owner[i]!;
      point.fromArray(arms.base, i * 3);
      point.applyMatrix4(moves[s]!);
      position.setXYZ(arms.start + i, point.x, point.y, point.z);
      if (normal && arms.normals) {
        point.fromArray(arms.normals, i * 3).applyMatrix4(turns[s]!);
        normal.setXYZ(arms.start + i, point.x, point.y, point.z);
      }
    }
    this.moved(hull);
    hull.geometry.computeBoundingSphere();
    this.boxes = undefined;
  }

  /**
   * The arms' way to the rest of a new mode (RIG-10). Unfolding from compact, they open sideways on
   * the shoulder hinges, turn on their plates and fold back elbow on top; folding, the same
   * backwards. Without a previous image (a level that starts), they are put there at once.
   */
  private armsTo(mode: RobotModeId) {
    const arms = this.arms;
    if (!arms) return;
    const now = { ...arms.pose.L };
    const goal = this.armRest(mode);
    const fingers = this.carrying.size ? {} : this.restFingers();
    const rest = { ...now, ...goal, ...fingers };
    const tucked = { reach: 0, ram: 0, elbow: 0, wrist: 0 };
    const keys: Record<ArmJoint, number>[] = [now];
    const add = (pose: ArmPose) => keys.push({ ...keys[keys.length - 1]!, ...pose });
    const turns = (goal.shoulder === 180) !== now.shoulder > ARM_OPEN;
    // From the arm as it is (RIG-11b: the tall tank may hold a thing with its arm turned over).
    if (turns) {
      // The fingers lift before the arm opens; they fold back last, with the arm.
      add({ ...tucked, ...(this.armsOut ? fingers : {}) });
      add({ shoulder: ARM_OPEN });
      add({ plate: goal.plate! });
    }
    keys.push(rest);
    this.armPath = { keys, start: performance.now(), seconds: this.last ? turns ? ARM_PATH_SECONDS : ARM_SWING_SECONDS : 0 };
    if (!this.last) this.stepArms(Infinity);
  }

  /** Moves the arms along their way (`armsTo`), within the joints' own limits; the mode's apply at the end. */
  private stepArms(now: number) {
    const path = this.armPath;
    const arms = this.arms;
    if (!path || !arms) return;
    const steps = path.keys.length - 1;
    const t = path.seconds > 0 ? Math.min(1, (now - path.start) / 1000 / path.seconds) : 1;
    const at = Math.min(steps - 1, Math.floor(t * steps));
    const k = t >= 1 ? 1 : ease(t * steps - at);
    const a = path.keys[at]!;
    const b = path.keys[at + 1]!;
    for (const side of ['L', 'R'] as const) {
      for (const joint of Object.keys(ARM_JOINTS) as ArmJoint[]) {
        if (this.carries(side) && joint.startsWith('finger')) continue;
        const value = a[joint] + (b[joint] - a[joint]) * k;
        if (arms.pose[side][joint] !== value) { arms.pose[side][joint] = value; arms.dirty = true; }
      }
    }
    if (t >= 1) {
      this.armPath = undefined;
      for (const side of ['L', 'R'] as const) this.armPose(side, this.carries(side) ? arms.pose[side] : { ...arms.pose[side], ...this.restFingers() });
    } else this.placeArms();
  }

  /**
   * The gripper (RIG-10): `open` spreads the two lifted fingers apart (0 together, 1 wide), `close`
   * curls their second phalanges until the tips meet (1). The fingers lift along the forearm first.
   */
  hand(side: 'L' | 'R', open: number, close: number) {
    const spread = 90 * Math.max(0, Math.min(1, open));
    const curl = fingerContact(spread) * Math.max(0, Math.min(1, close));
    return this.armPose(side, { fingerA1: FINGERS_UP + spread, fingerB1: FINGERS_UP - spread, fingerA2: curl, fingerB2: curl });
  }

  private held = false;
  holdObject(held: boolean) {
    // The hand shuts on what the robot carries, and lets go (fingers hanging again) when it drops
    // it; the hold itself (which object, how) waits for note 52.
    if (held === this.held) return;
    this.held = held;
    // RIG-11: the view gives the gestures (`grip`); this is only for a thing held without one.
    if (this.gestures.size || this.pending.size || (held && this.carrying.size)) return;
    if (!held) this.carrying.clear();
    for (const side of ['L', 'R'] as const) {
      if (held) this.hand(side, HAND_HOLD.open, HAND_HOLD.close);
      else this.armPose(side, this.restFingers());
    }
  }

  /** The pose of both tracks and belts last placed: the grousers are placed again when it changes. */
  private placed = '';
  /** Grousers of both tracks at their place along each belt (its phase: the distance it ran), in the robot's frame. */
  private placeGrousers() {
    const mesh = this.grousers[0];
    if (!mesh) return;
    const [left, right] = this.tracks;
    const key = `${left.position.y},${left.rotation.x},${right.position.y},${right.rotation.x},${this.phases[0]},${this.phases[1]}`;
    if (key === this.placed) return;
    this.placed = key;
    const { half, radius, y, z } = this.loop;
    const perimeter = 4 * half + 2 * Math.PI * radius;
    for (const [side, track] of this.tracks.entries()) {
      track.updateMatrix();
      for (let i = 0; i < GROUSERS; i++) {
        // From the top of the rear wheel, forwards along the top run, round the front, back below.
        let s = ((i * perimeter / GROUSERS + this.phases[side]!) % perimeter + perimeter) % perimeter;
        let py: number, pz: number, angle: number;
        if (s < 2 * half) { py = radius; pz = half - s; angle = 0; }
        else if ((s -= 2 * half) < Math.PI * radius) { const phi = s / radius; py = radius * Math.cos(phi); pz = -half - radius * Math.sin(phi); angle = -phi; }
        else if ((s -= Math.PI * radius) < 2 * half) { py = -radius; pz = -half + s; angle = -Math.PI; }
        else { const phi = Math.PI + (s - 2 * half) / radius; py = radius * Math.cos(phi); pz = half - radius * Math.sin(phi); angle = -phi; }
        // Half sunk into the belt (it is a plain box): no grouser lifts the robot off the floor.
        const out = -this.loop.height / 2;
        this.turn.setFromAxisAngle(this.xAxis, angle);
        this.matrix.compose(this.at.set(0, y + py + Math.cos(angle) * out, z + pz - Math.sin(angle) * out), this.turn, this.squash);
        this.matrix.premultiply(track.matrix);
        mesh.setMatrixAt(side * GROUSERS + i, this.matrix);
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  /**
   * RIG-2: the speed and the rate of turn read from the positions the view gives, smoothed; the
   * hull's springs pulled by the acceleration and the turn.
   */
  private swayWith(forward: number, turn: number) {
    const now = performance.now();
    const motion = this.motion;
    const seconds = motion.last ? Math.min(0.1, (now - motion.last) / 1000) : 0;
    motion.last = now;
    if (!(seconds > 0)) return;
    const k = 1 - Math.exp(-seconds / SPEED_SMOOTH);
    // A teleport or a load moves far at once: not a speed (R-01 never runs at 4 m/s).
    const speed = Math.abs(forward / seconds) > 4 ? motion.speed : forward / seconds;
    const before = motion.speed;
    motion.speed += (speed - motion.speed) * k;
    motion.turn += (turn / seconds - motion.turn) * k;
    motion.accel += ((motion.speed - before) / seconds - motion.accel) * k;
    // A hand that takes or puts down, a head that taps a control, the steps of a flight (their own
    // gait): the stride leaves them the body.
    const steady = !!this.stairNow || this.gestures.size > 0 || this.pending.size > 0 || this.striking() > 0;
    this.bodyNow = this.bodyLife.update(now / 1000, seconds, this.current === 'humanoid' ? this.pose.stand : 0, motion, forward, turn, steady, this.life.rest);
    const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value));
    // Speeding up (forward is −Z): the hull lags, nose up; braking, it dips; on its legs it leans
    // forwards with its speed. Turning left (heading up), it leans into the turn (the compact
    // tank, out of it) and twists behind the tracks.
    const lean = LEAN_INTO[this.current];
    // On a leaning deck (docs/195) the body leans back towards the vertical, a moment late: the springs swing past it.
    const deck = this.deckLean, back = BACK_UP[this.current];
    this.sway.pitch.update(clamp(motion.accel * SWAY.accel - motion.speed * lean.forward, SWAY.pitch) - clamp(deck.pitch * back.share, back.pitch), seconds);
    this.sway.roll.update(clamp(motion.speed * motion.turn * lean.turn, lean.roll) - clamp(deck.roll * back.share, back.roll), seconds);
    this.sway.twist.update(clamp(-motion.turn * SWAY.twist, SWAY.yaw), seconds);
    const still = !deck.pitch && !deck.roll && Math.abs(motion.accel) < 0.05 && Math.abs(motion.turn) < 0.05 && Math.abs(motion.speed) < 0.05;
    motion.swaying = !still || !(['pitch', 'roll', 'twist'] as const).every(key => this.sway[key].settled(0, 2e-3));
    if (!motion.swaying) for (const spring of Object.values(this.sway)) spring.reset(0);
  }

  update(position: Vector3Tuple, heading: number, spin = 0) {
    const last = this.previous;
    if (last) {
      const forward = -Math.sin(heading) * (position[0] - last.position[0]) - Math.cos(heading) * (position[2] - last.position[2]);
      this.swayWith(forward, Math.atan2(Math.sin(heading - last.heading), Math.cos(heading - last.heading)));
    }
    this.blend();
    if (!last) {
      this.previous = { position: [position[0], position[1], position[2]], heading, spin };
      return;
    }
    const forward = -Math.sin(heading) * (position[0] - last.position[0]) - Math.cos(heading) * (position[2] - last.position[2]) + (spin - last.spin);
    const turn = Math.atan2(Math.sin(heading - last.heading), Math.cos(heading - last.heading));
    last.position[0] = position[0]; last.position[1] = position[1]; last.position[2] = position[2];
    last.heading = heading;
    last.spin = spin;
    if (!forward && !turn) return;
    // Turning, never more than this share of the gap between two grousers an image: past half, the
    // belt of a fast spin would seem to run backwards (RIG-16).
    const most = 0.4 * (4 * this.loop.half + 2 * Math.PI * this.loop.radius) / GROUSERS;
    const spun = Math.max(-most, Math.min(most, turn * 0.15));
    this.phases[0] = this.phases[0]! + forward - spun;
    this.phases[1] = this.phases[1]! + forward + spun;
    this.placeGrousers();
  }

  private boxes: [Object3D, Box3][] | undefined;
  outline(points: number[] = []) {
    this.group.updateWorldMatrix(true, true);
    if (!this.boxes) {
      const own = (part: Object3D) => {
        const box = new Box3();
        const inverse = new Matrix4().copy(part.matrixWorld).invert();
        for (const child of part.children) {
          if (!(child instanceof Mesh || child instanceof RobotPart) || child instanceof InstancedMesh) continue;
          child.geometry.computeBoundingBox();
          box.union(child.geometry.boundingBox!.clone().applyMatrix4(new Matrix4().multiplyMatrices(inverse, child.matrixWorld)));
        }
        return box;
      };
      this.boxes = [this.chassis, this.pitch, ...this.tracks].map(part => [part, own(part)]);
    }
    for (const [part, box] of this.boxes) {
      if (box.isEmpty()) continue;
      const corners = [0, 1, 2, 3, 4, 5, 6, 7].map(index => new Vector3(
        index & 1 ? box.max.x : box.min.x, index & 2 ? box.max.y : box.min.y, index & 4 ? box.max.z : box.min.z,
      ).applyMatrix4(part.matrixWorld));
      for (let index = 0; index < 8; index++) {
        for (const bit of [1, 2, 4]) {
          if (index & bit) continue;
          const a = corners[index]!;
          const b = corners[index | bit]!;
          points.push(a.x, a.y, a.z, b.x, b.y, b.z);
        }
      }
    }
    return points;
  }

  get beltPhases(): readonly number[] {
    return this.phases;
  }

  /**
   * The LED behind the head (lot ROBOT): lit while the lamp overheated, as the view blinks it.
   * Made at the first overheat only: a level that never overheats draws no object more.
   */
  private led: Mesh | undefined;
  /** The six battery cells of the hull; none in an older model. */
  private cells: BatteryCells | undefined;

  battery(level: number) {
    this.cells?.show(level);
  }

  /** Measured on the model (PIVOT_head_pitch_mesh): the head itself is drawn with the skinned body. */
  get headSide() {
    return { node: this.pitch, at: [0.0587, -0.002, -0.034] as Vector3Tuple };
  }

  warn(lit: boolean) {
    if (!lit && !this.led) return;
    if (!this.led) {
      this.led = createOverheatLed();
      placeOnBack(this.led, this.pitch);
    }
    this.led.visible = lit;
  }

  /**
   * A trainee (lot ROBOT-3, note 43; ROBOT-3b, greg 2026-12-19): a straitjacket over the arms,
   * printed TRAINEE / SUPERVISED TRAINING on the back. It is fetched the first time only (a level
   * without trainee loads and draws nothing more); once it is there, the arms are no longer drawn
   * (their part of the hull mesh is cut off). Only the gripper is refused by the World.
   */
  trainee(on: boolean) {
    this.trainee_ = on;
    if (on && !this.vest && !this.vestLoading && this.vestBytes) {
      this.vestLoading = true;
      void this.vestBytes()
        .then(async bytes => {
          if (!bytes) return;
          const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
          const gltf = await new GLTFLoader().parseAsync(bytes.slice(0), '');
          let source: Mesh | undefined;
          gltf.scene.traverse(child => { if (child instanceof Mesh && !source) source = child; });
          if (source) this.wearVest(source.geometry as BufferGeometry);
          gltf.scene.traverse(child => { if (child instanceof Mesh) child.geometry.dispose(); });
        })
        .catch(() => undefined)
        .finally(() => { this.vestLoading = false; });
    }
    const worn = on && !!this.vest;
    if (this.hullMesh && this.hullCount) for (const skin of this.skins) skin.cut(this.hullMesh, worn ? this.hullCount : Infinity);
    if (!this.vest) return;
    // Lot SORTIE-1: taken off while worn, the jacket flies up off the robot and shrinks away in
    // DOFF_MS (the arms are drawn at once, under it). Presentation only: the World freed them already.
    if (on) {
      this.doffing = undefined;
      this.vest.position.set(0, 0, 0);
      this.vest.scale.setScalar(1);
      this.vest.rotation.set(0, 0, 0);
      this.vest.visible = true;
      return;
    }
    if (!this.vest.visible || this.gripped) return;
    const now = performance.now();
    this.doffing ??= now;
    const t = Math.min(1, (now - this.doffing) / DOFF_MS);
    if (t >= 1) {
      this.doffing = undefined;
      this.vest.visible = false;
      this.vest.position.set(0, 0, 0);
      this.vest.scale.setScalar(1);
      this.vest.rotation.set(0, 0, 0);
      return;
    }
    // Pulled up (eased in), a quarter turn, smaller as it goes.
    this.vest.position.set(0, 0.55 * t * t, -0.05 * t);
    this.vest.rotation.set(0, t * Math.PI / 2, 0.2 * t);
    this.vest.scale.setScalar(1 - 0.6 * t);
  }

  /** Start of the jacket's flight off the robot (ms, `performance.now`), while it flies. */
  private doffing: number | undefined;
  /** Lot SORTIE-3: the straitjacket's gesture being drawn, when it started (ms), and its hold. */
  private gestureKey: string | undefined;
  private gestureStart = 0;
  private gripped: { readonly offset: Matrix4; readonly world: Matrix4 } | undefined;
  private dropping = false;
  private readonly scratch = new Matrix4();

  /**
   * Lot SORTIE-3 (greg's unboxing scene): a gesture of the straitjacket. `tug`: pulled backwards in
   * vain, it stretches and snaps back (the gag of the first try; the only time it bends). `take`:
   * held by `holder` (a part of another model), it follows it rigidly as it was when taken. `drop`:
   * let go, it falls and is gone. Presentation only, on its own clock (TUG_MS, DROP_MS).
   */
  jacketGesture(gesture: { mode: 'tug' | 'take' | 'drop'; key: string } | undefined, holder: Object3D | undefined) {
    const vest = this.vest;
    if (!vest) return;
    const now = performance.now();
    if (gesture?.key !== this.gestureKey) {
      this.gestureKey = gesture?.key;
      this.gestureStart = now;
      if (gesture?.mode === 'take') {
        // Held where it is now: its world place against the holder's, kept as long as it holds.
        this.doffing = undefined;
        vest.visible = true;
        this.chassis.updateWorldMatrix(true, true);
        holder?.updateWorldMatrix(true, false);
        const world = vest.matrixWorld.clone();
        const offset = holder ? holder.matrixWorld.clone().invert().multiply(world) : new Matrix4();
        this.gripped = { offset, world };
      }
      this.dropping = gesture?.mode === 'drop' && this.gripped !== undefined;
      if (!gesture) this.gripped = undefined;
    }
    const t = (now - this.gestureStart) / 1000;
    if (gesture?.mode === 'tug' && this.trainee_) {
      // Stretched backwards (+z, the back), held a beat, then snapped back with a small wobble.
      const pull = t < TUG_SECONDS * 0.45 ? Math.sin((t / (TUG_SECONDS * 0.45)) * Math.PI / 2)
        : t < TUG_SECONDS ? Math.cos(((t - TUG_SECONDS * 0.45) / (TUG_SECONDS * 0.55)) * Math.PI * 2.5) * Math.exp(-4 * (t - TUG_SECONDS * 0.45)) : 0;
      vest.position.set(0, 0.025 * pull, 0.07 * pull);
      vest.rotation.set(-0.12 * pull, 0, 0);
      vest.scale.set(1 - 0.04 * pull, 1 + 0.05 * pull, 1 + 0.3 * pull);
      this.tugging = t < TUG_SECONDS;
      return;
    }
    this.tugging = false;
    if (!this.gripped) return;
    const place = this.gripped.world;
    if (gesture?.mode === 'take' && holder) {
      holder.updateWorldMatrix(true, false);
      place.multiplyMatrices(holder.matrixWorld, this.gripped.offset);
    }
    if (this.dropping) {
      const fall = Math.min(t, DROP_SECONDS);
      // Straight down from where it was let go, a little turn as it falls; gone at the end.
      this.scratch.makeTranslation(0, -4.9 * fall * fall, 0).multiply(place);
      if (t >= DROP_SECONDS) {
        vest.visible = false;
        this.gripped = undefined;
        this.dropping = false;
        return;
      }
    } else this.scratch.copy(place);
    vest.visible = true;
    // Back into the chassis' frame, which carries the vest.
    this.chassis.updateWorldMatrix(true, false);
    this.scratch.premultiply(this.chassis.matrixWorld.clone().invert());
    this.scratch.decompose(vest.position, vest.quaternion, vest.scale);
  }

  private tugging = false;

  /** Builds the straitjacket's mesh: the jacket and its print, one geometry, one draw call. */
  wearVest(source: BufferGeometry) {
    if (this.vest) return;
    const jacket = toFloat(source.clone());
    jacket.deleteAttribute('uv');
    const count = jacket.getAttribute('position').count;
    // The cloth reads a plain corner of the canvas; the print quad maps the whole canvas.
    const uvs = new Float32Array(count * 2).fill(0.01);
    jacket.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
    const { x, low, high, z } = VEST_PRINT;
    const print = new BufferGeometry();
    print.setAttribute('position', new Float32BufferAttribute([-x, low, z, x, low, z, x, high, z, -x, high, z], 3));
    print.setAttribute('normal', new Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
    print.setAttribute('uv', new Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    print.setIndex([0, 1, 2, 0, 2, 3]);
    const geometry = merge([jacket, print]);
    this.geometries.add(geometry);
    const material = new MeshStandardMaterial({ color: VEST_CLOTH, roughness: 0.95, metalness: 0 });
    const texture = vestPrint((high - low) / (2 * x));
    if (texture) {
      material.color.set(0xffffff);
      material.map = texture;
    }
    patchTones(material);
    this.materials.push(material);
    this.vest = new Mesh(geometry, material);
    this.vest.name = 'trainee_vest';
    this.vest.castShadow = true;
    this.vest.receiveShadow = true;
    this.chassis.add(this.vest);
    this.trainee(this.trainee_);
  }

  get isTrainee() {
    return this.trainee_;
  }

  get vestFlying() {
    return this.doffing !== undefined || this.tugging || this.gripped !== undefined;
  }

  get vestWorn() {
    return this.vest?.visible === true;
  }

  dispose() {
    if (this.led) disposeLed(this.led);
    this.cells?.dispose();
    for (const grousers of this.grousers) grousers.dispose();
    for (const geometry of this.geometries) geometry.dispose();
    for (const skin of this.skins) skin.dispose();
    for (const material of this.materials) {
      material.map?.dispose();
      material.dispose();
    }
    this.group.removeFromParent();
  }
}

/**
 * The straitjacket's canvas: cloth all over, TRAINEE in large stencil letters and SUPERVISED
 * TRAINING under it, as printed on the back of a work jacket. `aspect`: height / width of the
 * back panel. Undefined without a DOM (unit tests): the jacket is then plain cloth.
 */
function vestPrint(aspect: number) {
  if (typeof document === 'undefined') return undefined;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = Math.round(256 * aspect);
  const context = canvas.getContext('2d');
  if (!context) return undefined;
  const { width, height } = canvas;
  context.fillStyle = VEST_CLOTH;
  context.fillRect(0, 0, width, height);
  context.fillStyle = VEST_INK;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  const fit = (text: string, size: number, y: number, weight: string) => {
    context.font = `${weight} ${size}px Impact, 'Arial Black', sans-serif`;
    const scale = Math.min(1, (width * 0.9) / context.measureText(text).width);
    context.save();
    context.translate(width / 2, y);
    context.scale(scale, 1);
    context.fillText(text, 0, 0);
    context.restore();
  };
  fit('TRAINEE', Math.round(height * 0.36), height * 0.4, '900');
  context.fillRect(width * 0.08, height * 0.63, width * 0.84, Math.max(2, height * 0.025));
  fit('SUPERVISED TRAINING', Math.round(height * 0.13), height * 0.77, '700');
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** Plain float positions and normals (the quantized ones merge badly and patch no shader). */
function toFloat(geometry: BufferGeometry) {
  for (const name of ['position', 'normal', 'color'] as const) {
    const attribute = geometry.getAttribute(name);
    if (!attribute) continue;
    const size = name === 'color' ? 3 : attribute.itemSize;
    const values = new Float32Array(attribute.count * size);
    for (let i = 0; i < attribute.count; i++) {
      values[i * size] = attribute.getX(i);
      values[i * size + 1] = attribute.getY(i);
      values[i * size + 2] = attribute.getZ(i);
    }
    geometry.deleteAttribute(name);
    geometry.setAttribute(name, new Float32BufferAttribute(values, size));
  }
  // The normals of a scaled mesh: renormalised once here.
  const normal = geometry.getAttribute('normal');
  if (normal) {
    const v = new Vector3();
    for (let i = 0; i < normal.count; i++) {
      v.set(normal.getX(i), normal.getY(i), normal.getZ(i)).normalize();
      normal.setXYZ(i, v.x, v.y, v.z);
    }
  }
  return geometry;
}

/** One indexed geometry from several with the same attributes (no addon import for a dozen meshes). */
function merge(geometries: BufferGeometry[]) {
  if (geometries.length === 1) return geometries[0]!;
  const first = geometries[0]!;
  const names = Object.keys(first.attributes);
  const out = first.clone();
  let vertices = 0;
  const indices: number[] = [];
  const data = new Map<string, number[]>(names.map(name => [name, []]));
  for (const geometry of geometries) {
    for (const name of names) {
      const attribute = geometry.getAttribute(name);
      const list = data.get(name)!;
      for (let i = 0; i < attribute.count * attribute.itemSize; i++) list.push((attribute.array as ArrayLike<number>)[i]!);
    }
    const index = geometry.index;
    const count = geometry.getAttribute('position').count;
    if (index) for (let i = 0; i < index.count; i++) indices.push(index.getX(i) + vertices);
    else for (let i = 0; i < count; i++) indices.push(i + vertices);
    vertices += count;
    geometry.dispose();
  }
  for (const name of names) out.setAttribute(name, new Float32BufferAttribute(data.get(name)!, first.getAttribute(name).itemSize));
  out.setIndex(indices);
  return out;
}

/** Loads the beta R-01 (its GLB and the glTF loader, both on demand). Undefined if it cannot. */
export async function loadBetaRobot(url: string): Promise<BetaRobot | undefined> {
  // Fetched once per page: each room's view builds its own robot from the same bytes.
  file ??= fetch(url).then(response => (response.ok ? response.arrayBuffer() : undefined));
  const [bytes, { GLTFLoader }] = await Promise.all([file, import('three/addons/loaders/GLTFLoader.js')]);
  if (!bytes) {
    file = undefined;
    return undefined;
  }
  const gltf = await new GLTFLoader().parseAsync(bytes.slice(0), '');
  // Behind the Neural Boot (BOOT-1): the file read, a frame of the boot before the model is fitted.
  await sliceGap();
  const robot = new BetaRobot(gltf.scene);
  const vestUrl = url.replace(BETA_ROBOT_FILE, BETA_VEST_FILE);
  robot.vestBytes = () => fetch(vestUrl).then(response => (response.ok ? response.arrayBuffer() : undefined));
  return robot;
}
let file: Promise<ArrayBuffer | undefined> | undefined;
