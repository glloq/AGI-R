import type { AiCastId } from '../content/ai-cast';
import type { JackDecks } from './jacks';
import type { OwnMoves, OwnMovesHost } from './own-moves';
import type { Detours } from './detours';
import type { CourierLifts } from './courier-lifts';
import type { Couriers } from './couriers';
import type { Slimes, SlimeHost } from './slimes';
import { modeNow } from '../content/mode-traits';
import type { LaserHost, LaserOrder, Lasers } from './laser';
import type { PartFlow } from './part-flow';
import { mobileRobot } from '../content/mobile-robots';
import { hasParts } from '../content/parts';
import type { Dialogues, DialogueHost } from './dialogues';
import { swingBodies } from '../content/door-swing';
import { capsuleBodies, capsuleDock, capsuleExitHeading, insideCapsule, onCapsuleContacts, type CapsuleMechanism } from '../content/capsule';
import { Capsules } from './capsules';
import type { Gripper, GripperState } from './gripper';
import { collisionBodies, partAt, routeBodies, turnedOf, wholeOf, type BlockPart, type TurnedBox } from '../content/collision-bodies';
import { ambience } from '../content/engine-settings';
import { Consoles } from './consoles';
import type { PhotoProjectors } from './photo-projectors';
import { BOOST_PULL, slopeFactor, TrackedDrive } from './tracked-drive';
import type { PushBlocks } from './push-blocks';
import { PUSH_SPEED } from './push-limits';
import type { BoxContact } from './boxes2d';
import { gripHeight, robotSize, type RobotSize } from './robot';
import { TICK_SECONDS } from '../core/clock';
import type { AnimationEngine, AnimationHost, SolidTurn } from './animation/engine';
import type { Turning } from './animation/turning';
import type { Conveyors } from './animation/conveyors';
import { Speakers, type Countdown } from './announcements';
import type { Zia } from './zia';
import { ZiaMemory } from './zia-memory';
import type { CLERK_SOUNDS } from '../content/sound-cues';
import type { Companions } from './companions';
import type { ClerkHost, Clerks } from './clerks';
import type { ZPetHost, ZPets } from './z-pets';
import type { ClerkGesture } from '../content/clerk-gestures';
import type { CompanionGesture } from '../content/companion';
import type { ZPetGesture } from '../content/z-pet';
import type { Cameras, Printers } from './surveillance';
import type { DetectorReason } from './explain';
import { Sequence } from './sequence';
import { mirrorTilt, SignalGraph, type Signal } from './signals';
import { commandSource, isCommandSource } from './reaction-state';
import type { Reactions } from './reactions';
import { playedReactions } from '../content/reaction-blocks';
import { commandedInputs, type RobotState, type SayStyle, type SlimeEvent, type SlimeOrder, type Step } from '../content/reactions';
import { ZIA_ANSWER_NETWORK, type ZiaNetwork } from '../content/zia';
import type { CarriedMemories, HistoryReader, PlayerHistory } from '../content/player-history';
import { recordedStats, type StatId } from '../content/play-stats';
import { PlayStats } from './play-stats';
import { SCORE_RANGE, scoreRows } from '../content/score-board';
import { isZiaScreenModel } from '../content/zia-screens';
import { isProjector } from '../content/projectors';
import type { Terminals } from './terminals';
import type { GameVariables } from './terminals-state';
import { families, family, familyLoaded } from './families';
import type { TerminalHost } from './terminal-engine';
import { worldEventKey, type WorldEvent } from './world-events';
import type { TerminalProgram } from '../content/terminals';
import type { ProgramFace } from './console-screen';
import { reactionClips, type ReactionClips } from '../content/reaction-clips';
import type { animationCues } from '../content/animation/schema';
import { ease, type Easing } from '../content/animation/easing';
import { defaultPositions, positionAt } from '../content/positions';
import type { OpticalElement } from './optics/elements';
import { hasOptics } from './optics/has-optics';
import type { PhotoScene, ProjectorFrame, VirtualProjector } from './optics/photo-path';
import type { OpticalResult } from './optics/trace';
import { intersectTurnedBox } from '../core/segment';
import { CommandBus, EventBus } from '../core/bus';
import { SandboxCheck, type ExpectedSignal } from '../core/sandbox-check';
import { currentRoomSchema, ports, type Entity, type Mechanism, type Room } from '../content/room';
import type { Air } from './flight';
import { canThrow, handGesture, handGets, headGets, manyTurns, type HandGesture } from '../content/hand-traits';
import { selectorAngle } from '../content/selector-face';
import { mechanismTraits } from '../content/mechanism-traits';
import { worldSnapshotSchema, type WorldAction, type WorldSnapshot } from './world-snapshot';
import { type Aim, CAPSULE_LOOK_DOWN, clampAimFor, HEAD, ROBOT_MODES, type Posture, RobotBody, type RobotDriveProfile } from './robot-body';
import { driveShares, type DriveShares, type RobotDrive } from '../content/robot-drive';
import { allowedRobotModes, DEFAULT_ROBOT_MODE, liftOf, openRobotModes, startRobotMode, type RobotModeId, type RobotModeOp } from '../content/robot-modes';
import { BASE_FLOOR, curveNormal, curves, GRAVITY, groundAt, groundContact, groundNormal, isSlope, JUMP_ROOM, jumpHeight, rampTop, rampUnder, deckNormal, decks, slopeNormal, stairSteps, STEP_HEIGHT, surfaceUnder, type GroundContact } from './terrain';
import { PHYSICS_MATERIALS, NEUTRAL_SURFACE, resolveSurface, STOPPED_BELT, type SurfacePhysics } from '../content/physics-materials';
import { meshRegistry, type MeshRegistry, type SightLayer } from './mesh-registry';
import { sampleTracks, type TrackSamples } from './suspension';
import type { Elevators } from './elevators';
import { liftRiders } from '../content/lift-cabin';
import { homeYaw, ridersOf } from '../content/riders';
import { frontYaw, turnedAbout } from './facing';
import { carriedByRoutes, nextTour, robotTours, routeClipId, routeClips, type Tour, TRAP_DROP, TRAP_SHAKE, trapClipId } from '../content/route-clips';
import { BOOST_LAMP_POWER, DEFAULT_LAMP_POWER, illuminates, illumination, LAMP_POWERS, lampPower, lightEmitter, robotLampEmitter, type Illumination } from './lighting';
import { headSight, leanPitch } from './head-sight';
import { crankIndex, describe, detentIndex, INSPECT_RANGE, inspectable, type Affordance } from './affordance';
import { normalizeAnswer } from '../content/answers';
import type { CapabilityId, CapabilityOp, CapabilityStatus, CapabilitySources } from '../content/level-settings';
import { RobotCapabilities } from './capabilities';

/**
 * Campaign context of a room: capabilities of the manifest and the set of capabilities installed
 * by floppy, shared by every room of the visit (docs/30-parametres-niveau.md § 3 bis).
 */
export type WorldOptions = {
  readonly campaign?: CapabilitySources;
  readonly acquired?: Set<CapabilityId>;
  /** Variables of scope « game » of the terminals, shared by every room of the visit (docs/47). */
  readonly globals?: GameVariables;
  /** Objectives achieved in the other rooms of the visit (MUSIQUE-6). */
  readonly elsewhere?: (room: string) => number;
};

/** Where the robot is going to use a terminal (docs/47 § 4.1): transient, never saved. */
export interface TerminalApproach {
  readonly entity: string;
  readonly stand: readonly [number, number];
  /** A corner to pass first when the straight walk is blocked (cleared once reached). */
  via?: readonly [number, number] | undefined;
  readonly heading: number;
  status: 'moving' | 'arrived' | 'blocked';
  reason?: string;
  still: number;
}
/** Floor panel of a lift the robot rides (lot ESC-3). */
export interface LiftPanel {
  readonly entity: string;
  readonly floors: readonly { readonly label: string; readonly here: boolean; readonly goal: boolean }[];
  /** Floors of the decor the lift never reaches (a bigger complex than the level). */
  readonly fake: readonly string[];
}

export type TerminalResult = { readonly ok: true } | { readonly ok: false; readonly reason: string };
import type { RobotProjector } from './robot-projector';
import type { PhotoContent, ProjectorSnapshot } from './projector-state';
import { bundledImage } from '../content/image-library';
import { PROJECTOR_THROW, robotSight } from './photo-sight';
import { screenFace } from '../content/terminal-screen';

type Position = [number, number, number];

/** A place: written in `out` when given (no allocation), a new array otherwise. */
function place(out: Position | undefined, x: number, y: number, z: number): Position {
  if (!out) return [x, y, z];
  out[0] = x; out[1] = y; out[2] = z;
  return out;
}
const ORIGIN: Readonly<Position> = [0, 0, 0];
type Interaction<K extends Mechanism['type']> = (entity: Entity, mechanism: Extract<Mechanism, { type: K }>, prior: Signal | undefined) => boolean;
export const INVENTORY_CAPACITY = 4;
/**
 * A room without pushed blocks nor weight plates: what the world asks of them, answered empty,
 * without their code (ADR 0151). Nothing else is ever called: there is no block to push or carry.
 */
const NO_BLOCKS = {
  state: {}, motionState: {}, yawState: {}, activeCount: 0, dynamicCount: 0, angled: false, tests: 0,
  restore: (state: object, motion?: object, yaws?: object) => !Object.keys(state).length && !Object.keys(motion ?? {}).length && !Object.keys(yaws ?? {}).length,
  position: () => undefined, signals: () => [], load: () => undefined, intersectsMovedActuator: () => false,
  cargo: () => [], raise: () => undefined, revert: () => undefined, angle: () => 0, knocks: [], seated: new Set(),
} as unknown as PushBlocks;

/**
 * A room with nothing to take (lot MAINS-1): what the world asks of R-01's hands, answered empty,
 * without their code (docs/153). Nothing else is ever called: there is no thing to hold or to put down.
 */
const NO_HANDS = {
  held: undefined, things: [], flights: [], drag: undefined, load: undefined, heavy: undefined, pace: 1, cost: 1, holdable: () => true, turning: undefined, by: () => undefined,
  get scale() { return 1; }, piled: false, out: () => false,
  set mode(_: unknown) { /* Hands that hold nothing. */ },
  set scale(_: number) { /* The size of hands that hold nothing. */ },
  get state(): GripperState { return { held: null, pickupHeading: 0, placements: {}, angles: {} }; },
  restore: (state: GripperState) => state.held === null && state.by === undefined && !state.first && !state.drag && !state.flights && !Object.keys(state.placements).length && !Object.keys(state.angles).length,
  position: () => undefined, angle: () => 0, rotate: () => false,
} as unknown as Gripper;

/** Gap left between R-01 and the block it pushes by contact, so that the next tick starts free (m). */
const CONTACT_GAP = 1e-6;
/** Upright part of the normal of a leaning solid under which its tracks let go: 40 degrees (docs/224). */
const TOO_STEEP = 0.766;
/** Speed at which R-01 slides out of a block its hull ended up in (m/s): faster than it drives. */
const PART_SPEED = 1.5;

/**
 * A source of photo projections: the robot projector (no `entity`) or a fixed projector with the
 * photo floppy in its slot. `content` is what the logic knows of the photo; the view finds its
 * pixels by the floppy.
 */
export interface PhotoSource {
  readonly entity?: string;
  readonly disk?: string;
  readonly content: PhotoContent;
  /** Mirrors of the picture (the robot's corrections; a fixed projector has none). */
  readonly flip: readonly [boolean, boolean];
  readonly frame: ProjectorFrame;
}

/** One projection of the room with its source. */
export interface SharedProjection {
  readonly source: PhotoSource;
  readonly projection: VirtualProjector;
}

const NO_FLIP = [false, false] as const;
const NO_RECEIVERS: ReadonlySet<string> = new Set();
/** No beam: the optics of a room without optical mechanism (OPTIM-2d: no need of the photo family). */
const NO_OPTICS: OpticalResult = { segments: [], receivers: new Set(), ends: [] };
/** The fixed projectors of a room without any, while the photo family is not loaded (OPTIM-2d). */
const NO_SLIDES = {
  entities: [], disk: () => undefined, holding: () => undefined, set: () => {}, state: {},
  restore: (state: Record<string, string | null>) => Object.keys(state).length === 0,
} as unknown as PhotoProjectors;
/**
 * A level without any lift, belt, surveillance camera or printer (family « machines », lot
 * OPTIM-5): what the world reads of them, answered empty.
 */
/** How long the words of a counter that turns a file down stay (s). */
const CLERK_REFUSAL_SECONDS = 5;
const NO_MACHINES = {
  count: 0, state: {}, sheets: [], restore: (state?: object) => !Object.keys(state ?? {}).length, order: () => false, receives: () => false,
  landings: () => [], points: () => [], outputs: () => [], show: () => undefined, offset: () => undefined, offsetOf: () => undefined, call: () => false,
  speed: () => 0, travel: () => 0, pose: () => undefined, progress: () => 0, printerOf: () => undefined,
} as unknown as Elevators & Conveyors & Cameras & Printers & Clerks & ZPets;
/** A level whose AIs start no dialogue (family « IA », lot OPTIM-5). */
const NO_DIALOGUES = {
  active: false, state: { runs: [] }, start: () => false, faceOf: () => undefined, typed: () => false, awaits: () => [], waits: () => false, step: () => false, snapshot: () => undefined, restore: () => undefined,
} as unknown as Dialogues;
/** A level where R-01 has neither camera nor projector, nor any photo (family « photo », lot OPTIM-5). */
const NO_PROJECTOR = {
  on: false, slot: 'last', throwRatio: PROJECTOR_THROW.default, keystone: [0, 0], flip: [false, false], disks: new Map(), carriedDisks: [], canMemorize: false,
  get state(): ProjectorSnapshot {
    return { on: false, throwRatio: PROJECTOR_THROW.default, keystone: [0, 0], flip: [false, false], slot: 'last', disks: {} };
  },
  takePhoto: () => false, memorize: () => false, undo: () => false, change: () => false, settle: () => false, adopt: () => undefined,
  // A save of the level when it had a camera: its photos have no use left.
  restore: () => true,
} as unknown as RobotProjector;
/** The photo and optics family (OPTIM-2d, docs/119), loaded before any room that traces light. */
const photo = () => family('photo');
const NO_PROJECTIONS: readonly SharedProjection[] = [];
const NO_PROJECTORS: readonly VirtualProjector[] = [];
/** How near a source is to being read by a photo reader, in the order an author fixes it. */
const READER_STEPS = ['no-projector', 'no-photo', 'no-code', 'wrong-code', 'projector-off', 'aimed-elsewhere'] as const satisfies readonly Extract<DetectorReason, { type: 'photo-reader' }>['reason'][];
/** Result of a terminal answer (`ghost`: a decoy code, Ghost Protocol). */
export type AnswerResult = 'accepted' | 'incorrect' | 'unavailable' | 'ghost';
/** Default reaction to a decoy code when neither the terminal nor the level gives one. */
export const GHOST_MESSAGE = 'Code d’une ancienne installation du complexe : il n’ouvre plus rien ici. Les indices de cette salle mènent au bon code.';
/** Explicit console operations of the focus panel (E alone chains them, see `useConsole`). */
export type ConsoleOp = 'power-on' | 'power-off' | 'eject' | 'insert';
/** Actions that cost no battery: the head, the lamp switch, the camera and the projector. */
/** Battery level at which R-01 is folded into the compact tank (greg, 2026-12-11). */
export const LOW_BATTERY_FOLD = 0.05;
/** The boost (lot ROBOT) costs this many times the battery per metre. */
export const BOOST_BATTERY = 2;
const FREE_ACTIONS: ReadonlySet<WorldAction['type']> = new Set(['arms', 'head', 'lamp', 'lamp-power', 'read-photo', 'aim', 'photo', 'memorize', 'photo-undo', 'projector', 'terminal', 'zia-answer', 'zia-type']);



/** RIG-13 (greg 2026-12-22): on its legs, free arms out as a counterweight, R-01 turns this much faster. */
const ARMS_AGILITY = 1.2;
/** Below this speed (m/s), R-01 turns on the spot: the boost speeds up the turn (RIG-16). */
const SPOT_SPEED = 0.1;
/** A crank kept turning (MAINS-7) goes on a step every so many ticks: 6 a second. */
const WIND_TICKS = 5;
/** The same for a selector: slow enough to stop on a position. */
const SELECT_TICKS = 14;

/** Free way between two shocks of the robot against an obstacle (m, docs/36 § 6.3). */
const BUMP_TRAVEL = 0.25;
/** Share of its way the robot must lose at once to the obstacle for a shock (about 12° off the wall). */
const BUMP_SHARE = 0.2;
/** Speed lost in a shock, in ordinary top speeds, from which it is a fierce one. */
const FIERCE_BUMP = 1.1;
/** Coming down faster than this (m/s, a drop of about 40 cm: more than a plain jump) is a hard landing that knocks. */
const LANDING_SPEED = 2.8;
/** How far ahead a shock looks for what it met (m, A9): past the step short of it collisions stop at. */
const BUMP_PROBE = 0.08;
/** How long a noise of R-01 is heard (s), and through how many floors (m). */
const NOISE_SECONDS = 1, NOISE_HEIGHT = 2.5;
/** Knocks of blocks kept for the page at most (A9): more in one frame would not be heard apart. */
const MAX_KNOCKS = 8;
/** The most the folded head goes down with a slope, m: a slope of 60 cm a metre between the rear track and the eye. */
const HEAD_DIP = 0.24;
/** From R-01's rear track to its eye, and a little more, m: what a steeper slope drops over is the head's to follow. */
const HEAD_REACH = 0.42;
/** Height above the floor (m) from which the folded head no longer follows its slope: under a plain jump. */
const HEAD_FREE = 0.3;
/** Share of R-01's radius that reaches a hole that disconnects: its tracks, not its middle (PLATEFORMES-1). */
export const PIT_CONTACT = 0.8;
/** Seconds R-01 is seen falling into a pit before it comes back (lot PF-2, greg 2026-12-13). */
export const FALL_HOLD = 0.8;
/** T7: pressing against something that does not move, at least this fast (m/s), for longer than this (s). */
const STRAIN_SPEED = 0.2;
const STRAIN_DELAY = 1;
/** Balance at an edge (ADR 0132): the point under the centre of gravity is this wide (m)… */
const COG_RADIUS = 0.03;
/** …the robot steadies itself in this long once it is held up again (s)… */
const RECOVER = 0.3;
/** …and tips off at this speed, away from its support, for at most TIP_LIMIT (s; blocked: it stays). */
const TIP_SPEED = 0.9;
const TIP_LIMIT = 0.6;

/**
 * What the robot's motion looks like (ADR 0132), for the procedural reactions of the hull, the
 * tracks and the Lab's diagnostics. Presentation only: read after a tick, never saved or replayed.
 */
export interface RobotMotion {
  /** Speed of the tracks (m/s, signed along the heading). */
  wheel: number;
  /** Real speed along the heading and across it (to the right), m/s. */
  forward: number;
  lateral: number;
  /** Turn rate (rad/s, left positive). */
  turn: number;
  /** The real velocity lags behind the tracks (slippery floor, steep slope, in the air, a drift). */
  sliding: boolean;
  /** Out of control after a spin or a stumble (lot ROBOT). */
  lost: boolean;
  /** The boost is on (Maj, lot ROBOT). */
  boost: boolean;
  /** 0 steady … 1 about to tip off the edge it teeters on. */
  teeter: number;
  /** Tipping off its support. */
  tipping: boolean;
  /** Away from the support it teeters on or tips off (world x, z; 0, 0 when steady). */
  lean: [number, number];
  /** Way the tracks ran without the robot following (m, summed): slipping, or pressing on a wall. */
  spin: number;
  /** Adherence and friction in effect, roughness and damping of the ground under the robot. */
  grip: number;
  friction: number;
  rough: number;
  damping: number;
}
/** T10: ambient light at or below which a room without sun can be dark (`World.inDark`). */
export const DIM_AMBIENT = 0.6;

/** A place R-01 stood safely (lot P-3), copied so that a snapshot never shares the world's arrays. */
/** A gesture of the straitjacket (lot SORTIE-3), at the world's time `at`. */
export interface JacketGesture {
  readonly mode: 'tug' | 'take' | 'drop';
  readonly at: number;
  /** `tug`, `take`: the entity and the part (of its imported model) that hold it now. */
  readonly entity?: string;
  readonly part?: string;
  /** `tug`: the good pull, twice as far. */
  readonly hard?: boolean;
  /** `drop`: how high it comes to lie (world y, m); absent, it falls and is gone. */
  readonly rest?: number;
  /** `drop`: thrown in a high arc to there (x, z). */
  readonly into?: readonly [number, number];
}

type SafePlace = { position: Position; heading: number };
const copyPlace = (place: SafePlace): SafePlace => ({ position: [...place.position] as Position, heading: place.heading });

/** Controls R-01 presses with its head (ACTIONS-1): buttons, switches, counters. */
const PRESSED_WITH_HEAD = new Set(['switch', 'timed-button', 'step-button', 'counter']);

export class World {
  readonly room: Room;
  /** Animation players of the room (docs/39); undefined when the room has no animation at all. */
  readonly animation: AnimationEngine | undefined;
  private readonly conveyors: Conveyors;
  /** Surveillance cameras and printers (docs/engine/29). */
  private readonly cameras: Cameras;
  private readonly printers: Printers;
  /** Counters of CLERK (docs/197). */
  private readonly clerks: Clerks;
  /** Z-PETs (docs/199). */
  private readonly zPets: ZPets;
  /** Speakers and intercoms (docs/engine/30). */
  private readonly speakers: Speakers;
  /** ZIA (lots Z-3 to Z-7, docs/72 § 7): her messages, mood and network. */
  readonly zia: ZiaMemory;
  /** What makes the AIs speak: absent from a level where none ever does (docs/153). */
  private readonly voice: Zia | undefined;
  /** Lot DG-1 (docs/98): the dialogues of the level's AIs. */
  readonly dialogues: Dialogues;
  /** Statistics of the play (lot Z-12): counted each tick, saved with the world. */
  readonly stats: PlayStats;
  /**
   * Z-11: what the player did in earlier plays of this level (the session reads it from their
   * machine before the first step). Absent: a first play (the Lab, tests).
   */
  history: HistoryReader | undefined;
  /** Bodies of each solid an animation moves, and the objects a belt may carry. */
  private readonly animatedBodies = new Map<string, Entity[]>();
  /** Moving platforms played on command (`signal`, `auto`): the world tells their clip which way to go. */
  private readonly routes: Entity[];
  /** Characters whose route goes at the speed of their mode (docs/238 § 4). */
  private readonly paced: { readonly entity: Entity; readonly tours: readonly Tour[] }[];
  /** Round platforms that turn on themselves. */
  private readonly turntables: Entity[];
  /** Objects placed on a moving platform (by their parent link): the platform each one rides. */
  private readonly carriedBy: ReadonlyMap<string, string>;
  /** The walls and roof of each lift's cabin (lot ASC-1): child → lift. */
  private readonly liftRiders: ReadonlyMap<string, string>;
  /** Decor that goes along with something R-01 moves (PORTER-1): what it is on. */
  private readonly riders: ReadonlyMap<string, string>;
  /** Seconds an `auto` platform still waits at its end once R-01 left it. */
  private readonly routeWaits = new Map<string, number>();
  /** Trap platforms (v97, lot P-3), and for each: fallen or not, and seconds R-01 stood on it or since it fell. */
  private readonly traps: Entity[];
  /** Springboards (lot P-4): R-01 standing on one is thrown up; how many throws so far. */
  private readonly springs: Entity[];
  springThrows = 0;
  private readonly trapClocks = new Map<string, { down: boolean; seconds: number }>();
  /** Holes into the dark (v97, lot P-3): R-01 landing in one has fallen. */
  private readonly pits: Entity[];
  /** Checkpoints placed by the author (lot P-3b): the last one R-01 went through. */
  private readonly checkpoints: Entity[];
  private checkpoint: SafePlace | undefined;
  private readonly grippables: Entity[];
  /** The pushed blocks R-01 also drags (MAINS-5). */
  private readonly draggables: readonly Entity[];
  /** What a thing may be piled on (MAINS-9), if its top is flat: all that R-01 takes or pushes. */
  private readonly piles: readonly Entity[];
  /** Signals forced by a test tool of the Studio (never saved, never replayed). */
  private readonly forced = new Map<string, Signal>();
  /** Entities by id (per-frame lookups of the view). */
  private readonly entities: Map<string, Entity>;
  /** Sockets that take each item, and the source of each input port: asked for every entity and frame. */
  private readonly sockets = new Map<string, Entity[]>();
  private readonly inputs = new Map<string, Map<string, string>>();
  readonly player: Position;
  /**
   * The world's bus (docs/47 § 3): signal changes, messages of reactions and terminals, terminal
   * events. Flushed at the end of each tick; at most 1024 events a tick (the rest wait for the next),
   * cascades guarded. A message repeated more than 30 times in 3 s by the same source is a loop
   * (a terminal and a reaction answering each other): dropped and journaled. A signal is never
   * keyed (a state changes when it changes).
   */
  readonly events = new EventBus<WorldEvent>({ limit: 1024, overflow: 'defer', key: worldEventKey, loopLimit: 30, loopWindow: 90 });
  /** Programmable terminals (docs/47); absent when the room has none. */
  readonly terminals: Terminals | undefined;
  private readonly globals: GameVariables;
  private approaching: TerminalApproach | undefined;
  /** Sounds asked between ticks (a terminal answering at once), played with the next tick's. */
  private readonly pendingCues: (typeof animationCues)[number][] = [];
  private objectiveCheck: SandboxCheck | undefined;
  private readonly elsewhere: WorldOptions['elsewhere'];
  private readonly commands = new CommandBus<{ type: 'interact'; entity: string }>();
  private readonly outputs = new Map<string, Signal>();
  private readonly graph: SignalGraph;
  /** The links of the room, and one per input that reactions command (from its virtual source). */
  private readonly links: Room['links'];
  /** Reactions and memories of the room (v33, docs/45); undefined when it has none. */
  readonly reactions: Reactions | undefined;
  /** Sounds the reactions asked for during the last tick (presentation only, like the animations' cues). */
  readonly reactionCues: (typeof animationCues)[number][] = [];
  /** Messages the reactions show to the player: text, start and length (s of simulation). */
  /** Clips made from the reactions (v35): mouvements, shots, actions of R-01. */
  readonly reactionClips: ReactionClips | undefined;
  private readonly sayings: { text: string; start: number; seconds: number; style?: SayStyle }[] = [];
  private readonly blocks: PushBlocks;
  private readonly elevators: Elevators;
  /** Workshop capsules of R-01 (v74, ADR 0148): opening run and energy reserve of each. */
  readonly capsules: Capsules;
  /** The mode R-01 takes once out of its start capsule, when it was folded to fit inside. */
  private capsuleMode?: RobotModeId;
  /** The capsule R-01 is charging in at this tick, if any. */
  charging?: string;
  /** Source entity of each elevator `in` port (signal mode). */
  private readonly liftInputs = new Map<string, string>();
  /** Landing call buttons (lot ESC-4): button id → lift, stop, and its last signal (undefined: not read yet). */
  private readonly liftCalls = new Map<string, { lift: string; stop: number; last?: boolean }>();
  /** R-01's hands: a family loaded on demand (lot MAINS-1), `NO_HANDS` in a room with nothing to take. */
  private readonly gripper: Gripper;
  /** R-01's dimensions at its size in this level (robot.ts). */
  size: RobotSize = robotSize();
  /** The arms the player brought out (RIG-12); `arms` says whether the mode lets them be. */
  private armsOut = false;
  /** The trainee's straitjacket is worn (lots ROBOT-3, SORTIE-1): the gripper is refused. */
  private jacket: boolean;
  /** The straitjacket's last gesture (lot SORTIE-3): pulled in vain, taken by a part, dropped; the view draws it. */
  private gesture: JacketGesture | undefined;
  /** R-01 turned by what carries it (a turntable, lot SORTIE-3): heading and place turn over time. */
  private spin: { readonly turn: number; readonly seconds: number; readonly ease: Easing; elapsed: number; done: number; readonly about: readonly [number, number]; slide: number | undefined } | undefined;
  private readonly traction = new TrackedDrive();
  /** Neck height, head lamp and optional battery of R-01. */
  body: RobotBody;
  /** Robot modes this level allows (ADR 0092), in the order of the selector. */
  robotModes: readonly RobotModeId[];
  /** Modes allowed but locked now (ADR 0255): the level's locks, then what the reactions changed. */
  private lockedModes: Set<RobotModeId>;
  /** Push-blocks a reaction sends to a place not free yet (ADR 0255): the marker, '' for their own. */
  private readonly placing = new Map<string, string>();
  /** The robot projector, its last photo and the photo floppies (logical contents, robot-projector.ts). */
  readonly projector: RobotProjector;
  private readonly plates: Entity[];
  private readonly zones: Entity[];
  /** Exits taken by driving onto them (SORTIE-1). */
  private readonly walkExits: Entity[];
  /** Robots of the kit that travel on a route: what a zone set on vehicles watches for. */
  private readonly vehicles: readonly Entity[];
  /** Hidden teleports between ducts (PL-11). */
  private readonly teleports: Entity[];
  /** Where R-01 stood when the level began (PL-21): a « déconnexion » sends it back there. */
  private start: { position: Position; heading: number } | undefined;
  /** « Déconnexions » (PL-21, a hole into the dark): how many, and the time of the last. */
  disconnections = 0;
  disconnectedAt = -Infinity;
  /**
   * Where R-01 goes on after a fall into a pit (lot P-3): the place it stood safely (on firm
   * ground, not on a trap or a moving platform, not at an edge) half a second to a second before.
   * `safeNow` is the latest such place, taken every half second; `safe` the one before it.
   */
  private safe: SafePlace | undefined;
  private safeNow: SafePlace | undefined;
  /**
   * R-01 falling into a pit (lot PF-2, docs/92): where it went in (the camera stays over it), the
   * floor of the hole and how long it has been falling. Nothing else moves it meanwhile.
   */
  sinking?: { readonly at: Position; readonly floor: number; readonly hold: number; time: number; readonly pit?: Entity };
  /** Falls into a pit that sent R-01 back to its safe place. */
  falls = 0;
  private readonly facingSensors: Entity[];
  private readonly lights: Entity[];
  private readonly lightSensors: Entity[];
  /** Solid bodies that can move or be carried (they change what a projection reaches). */
  private readonly movingBodies: Entity[];
  private readonly matrices: Entity[];
  private readonly decals: Entity[];
  /** Collision boxes (props split into their colliders); logic still uses `room.entities`. */
  readonly bodies: Entity[];
  /** The bodies by subsystem (robot, camera, light), built once per room (ADR 0079). */
  readonly layers: MeshRegistry;
  /** Pushable blocks the robot runs into (ADR 0086): the only bodies a refused move looks at first. */
  private readonly pushables: readonly Entity[];
  /** The solids an animation turns (docs/224); undefined: none. */
  private readonly pivoting: Turning | undefined;
  /** Some block is met by boxes drawn on it (docs/208): bodies of their own, placed from it. */
  private readonly drawnBlocks: boolean;
  /** Solid bodies that never move (no mechanism, not carried, mounted nor animated). */
  private readonly still: ReadonlySet<Entity>;
  /** Moving bodies whose place is only stored, never computed: `where` reads it without a copy. */
  private readonly placed: ReadonlySet<Entity>;
  /** `where`, bound once: handed to the blocks at each tick of a push. */
  private readonly locate = (entity: Entity) => this.where(entity);
  /** Place of a moving body in `hits`, written at each test (lot OP-4). */
  private readonly hitScratch: Position = [0, 0, 0];
  private readonly leverSteps = new Map<string, number>();
  private readonly counts = new Map<string, number>();
  private readonly sequences: {
    id: string;
    sequence: Sequence;
    sources: Map<string, string>;
  }[] = [];
  private readonly clocked: {
    id: string;
    sample: (signals: ReadonlyMap<string, Signal>, seconds: number) => Signal;
  }[] = [];
  /**
   * Inputs that were on at the last step, per block that acts when one turns on (a pulse timer,
   * the toggle of a memory, a counter): one bit per input.
   */
  private readonly edges = new Map<string, number>();
  private readonly edged: { id: string; now: (signals: ReadonlyMap<string, Signal>) => number }[] = [];
  private readonly timers = new Map<string, number>();
  /** Accumulated true-input time of each signal timer. */
  private readonly elapsed = new Map<string, number>();
  private time = 0;
  /** AGI-R consoles: power and floppy slot. */
  readonly consoles: Consoles;
  /** Fixed photo projectors: the floppy in each slot (docs/engine/20). */
  private readonly slides: PhotoProjectors;
  /** What powers each fixed projector that asks for it (`controlled`). */
  private readonly slidePower = new Map<string, string>();
  private signals = new Map<string, Signal>();
  private optics: OpticalResult = NO_OPTICS;
  /** Whether a body of the room emits, bends, filters or receives light (else nothing is traced). */
  private optical = false;
  /** A forced signal changed since the last commit: the graph must be read again. */
  private forcedChanged = false;
  /** Mirrors and lenses of the current optical state (photo projections go through them). */
  private photoOptics: Extract<OpticalElement, { kind: 'mirror' | 'lens' | 'filter' | 'splitter' | 'prism' }>[] = [];
  private apertures: Extract<OpticalElement, { kind: 'aperture' }>[] = [];
  /** Photo projections of each source in the current state, computed on demand (see `sharedProjections`). */
  private readonly projectionCache = new Map<string, { key: string; projectors: VirtualProjector[] }>();
  /** The robot's projections with their source, kept while its list, photo and mirroring stay the same. */
  private robotShared?: { projectors: readonly VirtualProjector[]; content: PhotoContent; flip: readonly [boolean, boolean]; shared: readonly SharedProjection[] };
  private readonly inventory = new Set<string>();
  /** Travelling objects (`carry`) that are in another room or with the robot elsewhere. */
  private readonly away = new Set<string>();
  heading = 0;
  moving = false;
  /**
   * Shocks against an obstacle since the world was made (docs/36 § 6.3, T6): at more than half
   * speed, a tick that covers almost none of its way right after a tick that covered most of it.
   * Sliding along a wall or pushing a block is no shock, nor creeping the last centimetres to the
   * wall (collisions stop a step short): BUMP_TRAVEL of free way first. The way before one is saved: the
   * statistics of a play count them.
   */
  bumps = 0;
  /**
   * Lot ACTIONS-1 (greg's note 53): R-01 presses its controls with its head. Each press counts
   * here with how many taps it takes (a code: one per digit, 4 or 5), for the drawn robot only:
   * nothing of the play depends on it.
   */
  strikes = 0;
  strikeTaps = 1;
  /** The control pressed last (its id). */
  strikeTarget: string | undefined;
  /** The last shock was the rear of the robot (reversing into the obstacle). */
  bumpedBackward = false;
  /**
   * Blocks that landed or hit a solid since the page last took them (A9), with their speed (m/s).
   * Presentation only, like `bumps`: the page plays them and empties the list.
   */
  readonly blockKnocks: { readonly block: Entity; readonly speed: number; readonly landed: boolean }[] = [];
  /** What the last shock met (A9: its knock sounds like its material), undefined for none found. */
  bumpedEntity: Entity | undefined;
  /** How hard the last shock was (0.3 grazing … 1 head-on): the share of its way the robot lost. */
  bumpStrength = 1;
  /** The last shock was fierce: more speed lost at once than R-01's ordinary top speed (a boost, a skid). */
  bumpFierce = false;
  /**
   * Hard landings of R-01 since the world was made: coming down faster than
   * LANDING_SPEED. Presentation only, like `bumps`.
   */
  landings = 0;
  /** Speed (m/s) of the last hard landing, and what it landed on. */
  landingSpeed = 0;
  landedEntity: Entity | undefined;
  /** Share of its way the last tick of travel covered (0 when standing). */
  private stride = 0;
  /** Share of its way the last tick of travel lost against an obstacle (0 when standing). */
  private lost = 0;
  /** Way covered since the last shock (m). */
  private sinceBump = Infinity;
  /**
   * T7 (docs/36 § 6.3): the robot pushes a block this tick, or has pressed against something that
   * does not move for more than STRAIN_DELAY. Presentation only, like `bumps`.
   */
  straining = false;
  /**
   * T9 (docs/36 § 6.3): the floor under the still robot rose (1) or sank (-1) during this tick, as
   * a lift does; 0 otherwise. Presentation only, like `bumps`.
   */
  riding: -1 | 0 | 1 = 0;
  /** A block slid ahead of the robot during this tick. */
  private pushed = false;
  /** How long the robot has pressed against something that does not move (s). */
  private pressing = 0;
  /** Vertical speed in m/s (negative while falling). */
  private fall = 0;
  /**
   * Physical materials (v60, ADR 0132) of the bodies that have one other than the reference,
   * resolved once per room: empty in a room without `physics`, and then never looked at.
   */
  private readonly surfaces = new Map<Entity, SurfacePhysics>();
  /** Low solids that may not be climbed onto (`physics.support: false`); undefined: none. */
  private readonly barred: ReadonlySet<Entity> | undefined;
  /** What the robot stands on (or is above), from the last `touch`: the body and its material. */
  private readonly contact: GroundContact = { height: 0, entity: undefined };
  private surface: SurfacePhysics = NEUTRAL_SURFACE;
  /** On a ramp or stairs, and their normal. */
  private sloped = false;
  private readonly normal: [number, number, number] = [0, 1, 0];
  /** Balance at an edge: 0 steady … 1 it tips off; then the way it slides off, and for how long. */
  private teeter = 0;
  private tip: [number, number] | undefined;
  private tipTime = 0;
  /** The block pushed ahead at the last tick, to give it its residual speed when the robot lets go. */
  private pushing: { block: Entity; vx: number; vz: number } | undefined;
  private pushedNow: { block: Entity; vx: number; vz: number } | undefined;
  /** Where R-01 meets the block it pushes (ADR 0151), worked out in place at each tick of a push. */
  private readonly meet: BoxContact = { nx: 0, nz: 0, depth: 0, px: 0, pz: 0, t0: 0, t1: 0 };
  /** Losses of control since the room was entered (lot ROBOT): presentation and tests. */
  controlLosses = 0;
  readonly motion: RobotMotion = { wheel: 0, forward: 0, lateral: 0, turn: 0, sliding: false, lost: false, boost: false, teeter: 0, tipping: false, lean: [0, 0], spin: 0, grip: 1, friction: 1, rough: NEUTRAL_SURFACE.rough, damping: NEUTRAL_SURFACE.damping };
  /** Diagnostics (Lab, Resource Monitor): ground queries of the robot since the world was made. */
  groundQueries = 0;
  /** Track samples kept while nothing changed (the view asks for them at every frame). */
  private tracks: { revision: number; samples: TrackSamples } | undefined;
  /** Capabilities installed by floppy (shared by the rooms of one visit). */
  private readonly acquired: Set<CapabilityId>;
  /**
   * The robot's capability states (ADR 0087): sources, start states, installs, faults and what is
   * in use. The HUD subscribes to its events; the guards below ask it.
   */
  readonly capabilities: RobotCapabilities;
  /** World revision at which the in-use capabilities were last compared (lamp, projector, pince). */
  private activitySeen = -1;
  private changes = 0;
  private interactCache?: { revision: number; x: number; y: number; z: number; list: readonly Entity[] };

  /** Increments whenever something visible may have changed (renderer idles otherwise). */
  get revision() {
    return this.changes;
  }

  constructor(input: unknown, options: WorldOptions = {}) {
    this.room = currentRoomSchema.parse(input);
    this.entities = new Map(this.room.entities.map(entity => [entity.id, entity]));
    // Reactions command inputs as a link would: from a virtual source the world holds (docs/45).
    // BLOCS-1 (docs/216): the reactions that play hold a copy of each block a call gives something else to.
    const played = this.room.reactions?.length ? { ...this.room, reactions: playedReactions(this.room.reactions).reactions as NonNullable<Room['reactions']> } : this.room;
    const commanded = this.room.reactions?.length ? commandedInputs(this.room.reactions) : new Map<string, 'boolean' | 'number'>();
    // An exit of a counter that asks for more than the file hears its own yes, not the counter's (docs/197).
    const links: Room['links'] = [...families.of('machines', this.room)?.Clerks.wires(this.room.entities, this.room.links) ?? this.room.links];
    for (const key of commanded.keys()) {
      const [to, input] = key.split('/') as [string, string];
      links.push({ from: commandSource(key), to, input });
    }
    this.links = links;
    for (const entity of this.room.entities) {
      if (entity.mechanism?.type !== 'socket') continue;
      const item = entity.mechanism.item;
      this.sockets.set(item, [...this.sockets.get(item) ?? [], entity]);
    }
    for (const link of links) {
      const ports = this.inputs.get(link.to) ?? new Map<string, string>();
      // The first link of a port wins, as a search through the links in order would.
      if (!ports.has(link.input)) ports.set(link.input, link.from);
      this.inputs.set(link.to, ports);
    }
    this.globals = options.globals ?? new Map();
    this.elsewhere = options.elsewhere;
    this.acquired = options.acquired ?? new Set();
    this.jacket = this.room.settings?.trainee === true;
    this.capabilities = new RobotCapabilities({
      sources: this.jacketSources(), start: this.room.settings?.capabilityStates, campaign: options.campaign, acquired: this.acquired,
    });
    this.player = [...this.room.spawn];
    this.heading = this.startHeading;
    // The hands are a family loaded on demand (docs/153): a room with nothing to take runs without them.
    this.grippables = this.room.entities.filter(entity => entity.grippable === true);
    this.draggables = this.room.entities.filter(entity => entity.hold?.how === 'drag');
    this.piles = this.grippables.length ? this.room.entities.filter(entity => entity.grippable || entity.mechanism?.type === 'push-block') : [];
    this.gripper = this.grippables.length || this.draggables.length ? new (family('hands'))() : NO_HANDS;
    this.gripper.mode = () => this.body.mode;
    this.resize(this.room.robotScale);
    this.body = new RobotBody(this.room.battery, this.size.scale);
    // The level's robot modes (ADR 0092): the robot starts in its start mode, neck at that height.
    this.lockedModes = new Set(this.room.settings?.robotModes?.locked);
    this.robotModes = openRobotModes(this.room.settings?.robotModes);
    this.body.mode = startRobotMode(this.room.settings?.robotModes);
    this.body.head = ROBOT_MODES[this.body.mode].neck.rest;
    this.graph = new SignalGraph(this.room, links);
    // Mouvements, shots and actions of R-01 of the reactions (v35) are clips of the same engine (docs/46 § 8).
    this.reactionClips = this.room.reactions?.length ? reactionClips(played) : undefined;
    const made = this.reactionClips?.clips.length ? this.reactionClips : undefined;
    // Moving platforms (v93, lot P-2) travel by clips of the same engine, made from their routes.
    const routes = routeClips(this.room);
    const animations = made || routes.length
      ? { clips: [...(this.room.animations?.clips ?? []), ...(made?.clips ?? []), ...routes], cameras: [...(this.room.animations?.cameras ?? []), ...(made?.cameras ?? [])] }
      : this.room.animations;
    const usesAnimation = animations !== undefined && (animations.clips.length > 0 || animations.cameras.length > 0);
    // The solids an animation turns are met where they are (docs/224): bodies of their own.
    this.pivoting = usesAnimation ? family('animation').turning(animations, this.room.entities) : undefined;
    const fixed = this.pivoting ? this.room.entities.filter(entity => !this.pivoting!.holds(entity.id)) : this.room.entities;
    // A hinged door collides in two states, closed and open (content/door-swing.ts).
    this.bodies = [...collisionBodies(fixed).flatMap(swingBodies).flatMap(capsuleBodies), ...routeBodies(this.room), ...this.pivoting?.bodies ?? []];
    this.capsules = new Capsules(this.room.entities);
    // Receivers alone have nothing to trace: no beam reaches them but a laser shot (docs/165).
    this.optical = hasOptics(this.bodies.filter(body => body.mechanism?.type !== 'receiver'));
    this.layers = meshRegistry(this.bodies);
    this.pushables = [...new Set(this.layers.robot.filter(body => body.mechanism?.type === 'push-block').map(wholeOf))];
    this.drawnBlocks = this.bodies.some(body => wholeOf(body) !== body);
    // Things are piled on each of the boxes drawn on a block: the seat of a chair, not the top of its back.
    if (this.drawnBlocks) this.piles = this.piles.flatMap(entity => (entity.mechanism?.type === 'push-block' && entity.colliders ? this.bodies.filter(body => body !== entity && wholeOf(body) === entity) : [entity]));
    this.consoles = new Consoles(this.room.entities);
    // A room with a fixed projector needs the photo family before it starts (families.ts).
    this.slides = families.of('photo', this.room) ? new (photo().PhotoProjectors)(this.room.entities) : NO_SLIDES;
    for (const { id } of this.slides.entities) {
      const power = links.find(link => link.to === id && link.input === 'in');
      if (power) this.slidePower.set(id, power.from);
    }
    let barred: Set<Entity> | undefined;
    for (const body of this.bodies) {
      if (!body.physics) continue;
      const surface = resolveSurface(body.physics);
      if (surface !== NEUTRAL_SURFACE) this.surfaces.set(body, surface);
      if (!surface.support && body.solid) (barred ??= new Set()).add(body).add(wholeOf(body));
    }
    this.barred = barred;
    // Their mechanism is a family loaded on demand (ADR 0151): a room without blocks nor plates runs without it.
    this.blocks = this.bodies.some(body => body.mechanism?.type === 'push-block' || body.mechanism?.type === 'weight-plate')
      ? new (family('blocks'))(this.bodies, this.surfaces.size ? entity => (entity && this.surfaces.get(entity)) || NEUTRAL_SURFACE : undefined)
      : NO_BLOCKS;
    // The level's systems (docs/153): there, refused when it needs one not loaded, or not used at all.
    const machines = families.of('machines', this.room);
    this.conveyors = machines ? new machines.Conveyors(this.room.entities) : NO_MACHINES;
    this.cameras = machines ? new machines.Cameras(this.room.entities) : NO_MACHINES;
    this.printers = machines ? new machines.Printers(this.room.entities) : NO_MACHINES;
    this.clerks = machines ? new machines.Clerks(this.room.entities, this.room.links, this.clerkHost()) : NO_MACHINES;
    this.zPets = machines ? new machines.ZPets(this.room.entities, this.zPetHost()) : NO_MACHINES;
    this.elevators = machines ? new machines.Elevators(this.room.entities) : NO_MACHINES;
    this.speakers = new Speakers(this.room.entities);
    const ai = families.of('ai', this.room);
    this.voice = ai && new ai.Zia(this.room.floorPlan, this.room.entities, this.room.ziaReplies, this.room.settings?.voices, text => this.words(text));
    this.zia = this.voice ?? new ZiaMemory(this.room.floorPlan);
    this.dialogues = ai ? new ai.Dialogues(this.room.dialogues, this.room.ziaKeywords) : NO_DIALOGUES;
    const RobotPhotos = families.of('photo', this.room)?.RobotProjector;
    this.projector = RobotPhotos ? new RobotPhotos({
      // Without the photo memory capability (docs/30 § 3 bis), carried photo floppies are inert for
      // the projector: nothing recorded on them, nothing projected from them.
      carried: () => this.can('photoMemory') ? [...this.inventory].filter(id => this.photoDisk(id) !== undefined) : [],
      writeProtected: id => this.photoDisk(id)?.writeProtected === true,
    }) : NO_PROJECTOR;
    this.stats = new PlayStats(new Set(recordedStats(this.room.stats)));
    this.routes = this.room.entities.filter(entity => entity.route !== undefined && entity.route.mode !== 'cycle');
    this.paced = this.room.entities.filter(entity => entity.modeTraits && entity.route?.mode === 'cycle').map(entity => ({ entity, tours: robotTours(entity, this.room.entities) }));
    this.turntables = this.room.entities.filter(entity => entity.spin);
    this.traps = this.room.entities.filter(entity => entity.trap !== undefined);
    this.springs = this.room.entities.filter(entity => entity.spring !== undefined);
    // Its engine is a family loaded on demand (lot OP-6): `familiesOf` asks for it with animations or reactions.
    this.animation = usesAnimation ? new (family('animation'))(animations, this.room.entities, this.animationHost()) : undefined;
    // What rests on a moving platform (lot P-2b, greg answer 211: objects placed on it, linked to it
    // as their parent) travels with it: its place follows the platform's, its solid parts carry too.
    // A platform that appears on a signal (lot P-3b) starts hidden, at the start of its clip.
    for (const entity of this.traps) if (entity.trap!.kind === 'appear') this.animation?.seek(trapClipId(entity.id), 0);
    this.carriedBy = carriedByRoutes(this.room.entities);
    for (const id of this.animation?.offsets.keys() ?? []) {
      this.animatedBodies.set(id, this.bodies.filter(body => body.id === id || (this.carriedBy.get(body.id) === id && body.solid && body.mechanism === undefined && !body.grippable)));
    }
    this.liftRiders = liftRiders(this.room.entities);
    this.riders = ridersOf(this.room.entities);
    // Lot ASC-1: the doors and lamps of the floor where the cabin waits start open and lit.
    for (const [id, here] of this.elevators.landings()) this.outputs.set(id, here);
    for (const link of links) {
      if (this.room.entities.some(entity => entity.id === link.to && entity.mechanism?.type === 'elevator')) this.liftInputs.set(link.to, link.from);
    }
    for (const entity of this.room.entities) {
      if (entity.mechanism?.type !== 'elevator') continue;
      (entity.mechanism.calls ?? []).forEach((button, stop) => { if (button) this.liftCalls.set(button, { lift: entity.id, stop }); });
    }
    this.plates = this.room.entities.filter(entity => entity.mechanism?.type === 'plate');
    this.zones = this.room.entities.filter(entity => entity.mechanism?.type === 'zone');
    this.walkExits = this.room.entities.filter(entity => entity.mechanism?.type === 'exit' && entity.mechanism.walk);
    this.vehicles = this.room.entities.filter(entity => entity.route && mobileRobot(entity));
    this.pits = this.zones.filter(entity => entity.mechanism?.type === 'zone' && entity.mechanism.pit);
    this.checkpoints = this.zones.filter(entity => entity.mechanism?.type === 'zone' && entity.mechanism.checkpoint);
    this.teleports = this.room.entities.filter(entity => entity.mechanism?.type === 'teleport');
    this.facingSensors = this.room.entities.filter(entity => entity.mechanism?.type === 'facing-sensor');
    this.lights = this.room.entities.filter(entity => entity.mechanism?.type === 'light');
    this.lightSensors = this.room.entities.filter(entity => entity.mechanism?.type === 'light-sensor');
    this.matrices = this.room.entities.filter(entity => entity.mechanism?.type === 'photo-matrix');
    this.movingBodies = this.bodies.filter(entity => entity.solid && (entity.mechanism !== undefined || entity.grippable === true || entity.mount !== undefined || entity.slime !== undefined || this.animatedBodies.has(entity.id) || turnedOf(entity) !== undefined || this.carriedBy.has(entity.id) || this.liftRiders.has(entity.id)));
    const moving = new Set(this.movingBodies);
    this.still = new Set([...this.bodies.filter(entity => entity.solid && !moving.has(entity)), ...this.layers.robot.filter(entity => entity.id.includes('#under-')), ...this.layers.outside?.roofs ?? []]);
    // Not on a carriage, not moved by an animation, and no mechanism that travels by itself.
    this.placed = new Set(this.movingBodies.filter(entity => entity.mount === undefined && entity.slime === undefined && !this.animatedBodies.has(entity.id) && !this.carriedBy.has(entity.id) && !this.liftRiders.has(entity.id) &&
      entity.mechanism?.type !== 'elevator' && entity.mechanism?.type !== 'door' && entity.mechanism?.type !== 'slider'));
    this.decals = this.room.entities.filter(entity => entity.mechanism?.type === 'decal');
    for (const decal of this.decals) {
      if (decal.mechanism?.type === 'decal') this.outputs.set(decal.id, decal.mechanism.reveal === 'always');
    }
    // A sheet waits in its printer until the page is out.
    for (const sheet of this.printers.sheets) this.outputs.set(sheet, false);
    // A light without input link keeps its configured state as its own output.
    for (const light of this.lights) {
      if (light.mechanism?.type === 'light' && !links.some(link => link.to === light.id)) this.outputs.set(light.id, light.mechanism.on);
    }
    for (const { id, mechanism } of this.room.entities) {
      const initial = mechanism && mechanismTraits[mechanism.type].initial;
      if (mechanism && initial) this.outputs.set(id, initial(mechanism));
      if (mechanism?.type === 'tick-delay' || mechanism?.type === 'latch' || mechanism?.type === 'signal-timer' || mechanism?.type === 'count' || mechanism?.type === 'game-state') {
        const sources = new Map(this.room.links.filter(link => link.to === id).map(link => [link.input, link.from]));
        const read = (signals: ReadonlyMap<string, Signal>, input: string) =>
          signals.get(sources.get(input) ?? '') === true;
        /** Which of `names` have just turned on (bit n for the n-th); an input on from the start is not an event. */
        const watch = (names: readonly string[]) => {
          const now = (signals: ReadonlyMap<string, Signal>) => names.reduce((bits, name, index) => (read(signals, name) ? bits | 1 << index : bits), 0);
          this.edged.push({ id, now });
          return (signals: ReadonlyMap<string, Signal>) => {
            const bits = now(signals);
            const fresh = bits & ~(this.edges.get(id) ?? 0);
            this.edges.set(id, bits);
            return fresh;
          };
        };
        if (mechanism.type === 'signal-timer') {
          const duration = mechanism.seconds;
          this.elapsed.set(id, 0);
          if (mechanism.mode === 'pulse') {
            // `elapsed` holds what is left of the pulse; a new trigger starts it again.
            const rising = watch(['in']);
            this.clocked.push({ id, sample: (signals, seconds) => {
              const left = rising(signals) ? duration : Math.max(0, (this.elapsed.get(id) ?? 0) - seconds);
              this.elapsed.set(id, left);
              return left > 1e-9;
            } });
          } else if (mechanism.mode === 'repeat') {
            // `elapsed` holds the place in the cycle: on for its first half. Without a link it always runs.
            const linked = sources.has('in');
            this.clocked.push({ id, sample: (signals, seconds) => {
              if (linked && !read(signals, 'in')) {
                this.elapsed.set(id, 0);
                return false;
              }
              const phase = this.elapsed.get(id) ?? 0;
              const next = phase + seconds;
              this.elapsed.set(id, next + 1e-9 >= duration ? Math.max(0, next - duration) : next);
              return phase + 1e-9 < duration / 2;
            } });
          } else {
            this.clocked.push({ id, sample: (signals, seconds) => {
              const elapsed = read(signals, 'in') ? Math.min(duration, (this.elapsed.get(id) ?? 0) + seconds) : 0;
              this.elapsed.set(id, elapsed);
              return elapsed + 1e-9 >= duration;
            } });
          }
        } else if (mechanism.type === 'count') {
          const { min, max, wrap } = mechanism;
          const rising = watch(['up', 'down']);
          this.clocked.push({ id, sample: signals => {
            const fresh = rising(signals);
            if (read(signals, 'reset')) return min;
            const held = signals.get(id);
            const value = (typeof held === 'number' ? held : min) + (fresh & 1 ? 1 : 0) - (fresh & 2 ? 1 : 0);
            return value > max ? (wrap ? min : max) : value < min ? (wrap ? max : min) : value;
          } });
        } else if (mechanism.type === 'game-state') {
          // Read one step late, like every block with a memory: the objectives follow the signals.
          const { read: what } = mechanism;
          const index = this.room.objectives?.steps.findIndex(step => step.id === mechanism.step) ?? -1;
          this.clocked.push({ id, sample: () => what === 'started' || (what === 'complete'
            ? this.objectiveCheck?.complete === true : this.objectiveCheck?.proven.includes(index) === true) });
        } else if (mechanism.type === 'latch') {
          // `toggle` flips the memory each time it turns on; `set` and `reset` are levels and win over it.
          const rising = sources.has('toggle') ? watch(['toggle']) : undefined;
          this.clocked.push({ id, sample: signals => {
            const held = signals.get(id) === true;
            const kept = rising?.(signals) ? !held : held;
            return !read(signals, 'reset') && (read(signals, 'set') || kept);
          } });
        } else {
          this.clocked.push({ id, sample: signals => read(signals, 'in') });
        }
      }
    }
    this.reactions = this.room.reactions?.length || this.room.memories?.length ? new (family('reactions'))(played, commanded, this.reactionHost(), this.reactionClips) : undefined;
    if (this.reactions) {
      // Yes/no inputs start off (as without a link), numbers unset until a reaction gives one.
      for (const [key, type] of commanded) if (type === 'boolean') this.outputs.set(commandSource(key), false);
      for (const [id, value] of this.reactions.initialOutputs(this.room)) this.outputs.set(id, value);
    }
    for (const plate of this.plates) this.outputs.set(plate.id, this.onPlate(plate));
    for (const zone of this.zones) this.outputs.set(zone.id, this.inZone(zone));
    for (const sensor of this.facingSensors) this.outputs.set(sensor.id, false);
    for (const [id, value] of this.blocks.signals()) this.outputs.set(id, value);
    for (const [id, value] of this.clerks.outputs()) this.outputs.set(id, value);
    for (const [id, value] of this.zPets.outputs()) this.outputs.set(id, value);
    this.refreshSignals();
    for (const { id, now } of this.edged) this.edges.set(id, now(this.signals));
    for (const { id, mechanism } of this.room.entities) {
      if (mechanism?.type !== 'sequence') continue;
      const sources = new Map(this.room.links.filter(link => link.to === id).map(link => [link.input, link.from]));
      const sequence = new Sequence(mechanism.steps, port => this.signals.get(sources.get(port) ?? '') === true);
      this.sequences.push({ id, sequence, sources });
    }
    for (const id of this.initialAway()) this.away.add(id);
    // Photo floppies recorded by the room author hold their photo from the start.
    for (const { id } of this.room.entities) {
      const content = this.authoredPhoto(id);
      if (content) this.projector.disks.set(id, { revision: 0, content });
    }
    this.commands.register('interact', ({ entity }) => this.activate(entity));
    this.objectiveCheck = this.checkObjectives();
    this.reactions?.prime();
    this.terminals = this.room.terminals?.length ? new (family('terminals'))(this.room.terminals, program => this.terminalHost(program), this.events, id => this.signals.get(id)) : undefined;
    for (const program of this.room.terminals ?? []) {
      if (this.entities.get(program.entity)?.mechanism?.type === 'terminal') this.terminals!.powers.set(program.entity, program.power);
      for (const variable of program.variables) if (variable.scope === 'game' && !this.globals.has(variable.id) && variable.initial !== undefined) this.globals.set(variable.id, variable.initial);
    }
    if (this.capsules.start) this.startInCapsule(this.capsules.start);
    if (hasParts(this.room.entities)) this.parts = new (family('parts'))(this.room.entities, {
      input: (id, port) => this.inputValue(id, port),
      beltSpeed: id => this.conveyors.speed(id),
      position: entity => this.position(entity),
      turn: id => this.animation?.turn(id) ?? 0,
      clear: this.clearOfRobot,
      player: this.player,
    });
    if (this.room.entities.some(entity => entity.jacks)) this.jacks = new (family('jacks'))(this.bodies, {
      signal: id => this.signals.get(id),
      steady: this.room.settings?.deckBalance === false,
      player: this.player,
      normal: this.normal,
      robot: () => ({ deck: this.deck?.id, mode: this.body.mode, heading: this.heading }),
      carry: (x, z, yaw) => {
        if (!this.canStand(x, z)) return;
        this.player[0] = x;
        this.player[2] = z;
        this.heading = Math.atan2(Math.sin(this.heading + yaw), Math.cos(this.heading + yaw));
      },
      ground: () => this.grounded(),
      throwUp: speed => { this.fall = speed; },
      stumble: side => { if (this.traction.jolt(ROBOT_MODES[this.body.mode].drive, side)) this.controlLosses++; },
    });
    if (this.room.entities.some(entity => entity.companion)) this.companions = new (family('companions'))(this.room.entities, {
      player: this.player, locate: entity => this.where(entity, this.companionScratch), height: () => this.body.height, out: this.out, hears: this.hears,
      clear: (from, to, ignored) => this.obstruction(from, to, 0, ignored) >= 1, event: (entity, event) => this.reactions?.companion(entity, event),
    });
    if (this.animation && this.room.entities.some(entity => entity.route?.around)) this.detours = new (family('detours'))(this.room.entities, this.animation, {
      layers: this.layers, holes: this.pits, locate: entity => this.position(entity),
      // R-01 on it is no obstacle; a robot told to stay, or that queues on a production line, waits.
      robot: entity => (this.animatedBodies.get(entity.id)?.some(body => this.ridesOn(body)) ? undefined : [this.player[0], this.player[1], this.player[2], this.size.radius, this.body.height]),
      stays: id => this.companions?.stays(id) === true || this.parts?.carries(id) === true || this.couriers?.drives(id) === true, pace: entity => this.paceOf(entity),
    });
    if (this.animation && this.room.entities.some(entity => entity.courier)) this.couriers = new (family('couriers'))(this.room.entities, this.animation, {
      layers: this.layers, holes: this.pits, blocks: this.blocks, lifts: this.courierLifts(), player: this.player, radius: this.size.radius,
      height: () => this.body.height, entity: id => this.entities.get(id), locate: entity => this.position(entity), pace: entity => this.paceOf(entity),
      riding: entity => this.animatedBodies.get(entity.id)?.some(body => this.ridesOn(body)) ?? false,
      stays: id => this.companions?.stays(id) === true || this.parts?.carries(id) === true,
      ground: (x, z, below) => groundAt(this.layers.ground, this.locate, x, z, 0.01, below, this.barred),
      held: block => (block.grippable === true && this.gripper.out(block)) || this.gripper.drag?.entity === block,
      clear: this.clearOfRobot,
      leaves: id => this.detours?.forget(id),
      event: (entity, event) => { this.reactions?.courier(entity, event); this.changes++; },
      moved: () => { this.commitOutputs(this.blocks.signals(), true); this.changes++; },
    });
    if (this.room.entities.some(entity => entity.slime)) this.slimes = new (family('slimes'))(this.room.entities, this.slimeHost());
    if (this.animation && familyLoaded('moves')) this.ownMoves = new (family('moves'))(this.room.entities, this.moveHost(this.animation));
    if (familyLoaded('laser') || this.room.entities.some(entity => entity.slime?.laser) || this.capabilities.status('laser') !== 'off') this.lasers = new (family('laser').Lasers)(this.laserHost());
    this.findRests();
    this.touch();
  }

  /**
   * R-01 starts docked in its capsule (v74, ADR 0148), facing the exit. A mode too tall for the
   * capsule gives way to the tallest allowed mode that fits; R-01 takes the level's start mode
   * again once out, where it fits. Never a mode the level forbids.
   */
  private startInCapsule(capsule: Entity) {
    const [x, y, z] = capsuleDock(capsule);
    this.player.splice(0, 3, x, y, z);
    this.heading = capsuleExitHeading(capsule);
    const wanted = this.body.mode;
    // A capsule that opens only at the front (ADR 0150): R-01 leaves it with its head folded
    // (compact) where the level allows that mode, or else looking down.
    // Out of it, R-01 stands up again into the start mode unless the author keeps it folded (CX-2).
    if ((capsule.mechanism as CapsuleMechanism).opening === 'facade') {
      if (wanted !== 'compact' && this.robotModes.includes('compact')) {
        this.body.mode = 'compact';
        this.body.head = ROBOT_MODES.compact.neck.rest;
        this.body.aim = clampAimFor('compact', [0, -CAPSULE_LOOK_DOWN, 0]);
        if (!this.collides(x, z, y)) {
          if ((capsule.mechanism as CapsuleMechanism).standUp !== false) this.capsuleMode = wanted;
          return;
        }
        this.body.mode = wanted;
        this.body.head = ROBOT_MODES[wanted].neck.rest;
      }
      this.body.aim = clampAimFor(this.body.mode, [0, -CAPSULE_LOOK_DOWN, 0]);
    }
    if (!this.collides(x, z, y)) return;
    for (const mode of (['tall', 'compact'] as const)) {
      if (mode === wanted || !this.robotModes.includes(mode)) continue;
      this.body.mode = mode;
      this.body.head = ROBOT_MODES[mode].neck.rest;
      this.body.aim = clampAimFor(mode, this.body.aim);
      if (!this.collides(x, z, y)) {
        this.capsuleMode = wanted;
        return;
      }
    }
    this.body.mode = wanted;
    this.body.head = ROBOT_MODES[wanted].neck.rest;
  }

  /**
   * The start capsule under R-01's boot (greg, 2026-12-20): the simulation is held, but its door
   * opens, then its lamp lights up, on the boot's clock. `begin`: start it now (once). Nothing else
   * runs (no recharge) while R-01 is held.
   */
  openStartUnderBoot(seconds: number, begin: boolean) {
    if (begin && this.capsules.begin()) this.changes++;
    this.moveCapsules(seconds);
    this.unfoldInCapsule();
  }

  /** R-01 raises its head by itself with the door of its start capsule (`raiseHead`): until it is open. */
  get raisingHead() {
    const start = this.capsules.start?.mechanism;
    return this.capsules.starting !== undefined && start?.type === 'capsule' && start.opening === 'facade' && start.raiseHead === true;
  }

  /** The doors that open and the lamps that light up. */
  private moveCapsules(seconds: number) {
    if (this.capsules.entities.some(item => item.state.phase === 'opening')) this.changes++;
    const raising = this.raisingHead;
    const opened = this.capsules.advance(seconds);
    if (raising) {
      const t = this.capsules.state(this.capsules.start!.id)!.progress;
      this.body.aim = clampAimFor(this.body.mode, [0, -CAPSULE_LOOK_DOWN * (1 - t * t * (3 - 2 * t)), 0]);
    }
    for (const id of opened) this.commitOutput(id, true);
    if (this.capsules.light(seconds, opened)) this.changes++;
  }

  /**
   * The capsules at each tick: the start one opens, R-01 docked and still on an open one takes
   * energy from its reserve, and once out of the start capsule it stands up as the level asks.
   */
  private stepCapsules(seconds: number) {
    this.moveCapsules(seconds);
    const previous = this.charging;
    this.charging = undefined;
    const battery = this.room.battery;
    if (battery && this.body.charge !== null && this.fall === 0) {
      for (const { entity, state } of this.capsules.entities) {
        if (state.phase !== 'open' || !onCapsuleContacts(entity, this.player)) continue;
        if (this.moving) break;
        const full = this.body.charge >= battery.capacity - 1e-9;
        const amount = full ? 0 : this.capsules.recharge(entity.id, battery.capacity, this.body.charge, seconds);
        if (amount > 0) {
          const percent = Math.ceil(this.body.level * 100);
          this.body.charge = Math.min(battery.capacity, this.body.charge + amount);
          if (Math.ceil(this.body.level * 100) !== percent) this.changes++;
          this.charging = entity.id;
          // HJ-5: the reactions hear the capsule start, and fill the battery.
          if (previous !== entity.id) this.reactions?.capsule(entity.id, 'charging');
          if (this.body.charge >= battery.capacity - 1e-9) this.reactions?.capsule(entity.id, 'charged');
        }
        break;
      }
    }
    if (previous !== this.charging) this.changes++;
    this.unfoldInCapsule();
  }

  /** R-01 folded to fit in its start capsule takes the level's start mode again. */
  private unfoldInCapsule() {
    const start = this.capsules.start;
    // ROBOT-2 (note 46): a capsule that opens whole lets R-01 unfold inside it, in the opening's
    // shot, as soon as its lid is up; one open only at the front waits until R-01 is out.
    const unfolds = start?.mechanism?.type === 'capsule' && start.mechanism.opening === 'full' && this.capsules.state(start.id)?.phase === 'open';
    if (this.capsuleMode && start && (unfolds || !insideCapsule(start, this.player, 0.25))) {
      const mode = this.capsuleMode;
      if (this.modeRefusal(mode) === undefined) {
        this.capsuleMode = undefined;
        this.switchMode(mode);
      }
    }
  }

  /** What a terminal reads of the world and asks of it (intentions only, docs/47 § 3). */
  private terminalHost(program: TerminalProgram): TerminalHost {
    const id = program.entity;
    const consoleEntity = this.entities.get(id)?.mechanism?.type === 'ai-console';
    return {
      signal: item => this.signals.get(item),
      memory: item => this.reactions?.memory(item),
      declared: item => this.room.memories?.find(memory => memory.id === item),
      clip: item => this.animation?.status(item),
      carries: item => this.inventory.has(item) || this.gripper.things.some(thing => thing.id === item),
      disk: () => this.consoles.get(id)?.disk ?? null,
      capability: item => this.can(item),
      powered: () => (consoleEntity ? this.consoles.get(id)?.power === true : this.terminals?.powers.get(id) !== false),
      global: item => this.globals.get(item),
      setGlobal: (item, value) => { this.globals.set(item, value); },
      // v44 (docs/49): a step of the objectives, as the level-state block reads it.
      objective: step => {
        const index = this.room.objectives?.steps.findIndex(item => item.id === step) ?? -1;
        return index >= 0 && this.objectiveCheck?.proven.includes(index) === true;
      },
      label: item => this.entities.get(item)?.label ?? this.room.memories?.find(memory => memory.id === item)?.label ?? item,
      send: (message, correlation) => {
        this.reactions?.post(message);
        this.events.emit({ kind: 'message', message, source: `terminal:${program.id}`, correlation });
      },
      writeMemory: (memory, value, mode) => { this.reactions?.writeMemory(memory, value, mode); },
      clipCommand: (command, clip) => { if (command === 'play') this.animation?.play(clip); else this.animation?.stop(clip); },
      sound: cue => { this.pendingCues.push(cue); },
      output: value => { if (!consoleEntity) this.commitOutput(id, value); },
      power: on => {
        if (consoleEntity) this.consoleStep(id, on ? 'power-on' : 'power-off');
        else this.terminals?.powers.set(id, on);
        this.changes++;
      },
      event: (event, detail) => {
        this.reactions?.terminalEvent(program.id, event, detail);
        this.events.emit({ kind: 'terminal', terminal: program.id, event, ...(detail !== undefined ? { detail } : {}) });
        this.changes++;
      },
      // Z-10: « ZIA répond » in a dialogue shares her mood with her messages.
      ziaMood: (who?: AiCastId) => this.zia.moodOf(who ?? 'zia'),
      ziaAffection: (who?: AiCastId) => this.zia.affectionOf(who ?? 'zia'), ziaHeard: (id: string, who?: AiCastId) => this.zia.heard(id, who ?? 'zia'),
      history: () => this.history,
      stat: (id: StatId) => this.stats.value(id),
      setZiaMood: mood => { this.zia.state.mood = mood; this.changes++; },
      ziaReplies: () => this.room.ziaReplies,
    };
  }

  /** Releases what the room holds outside itself (the terminals' subscription to the bus). */
  /** The robot leaves the room (Journey): open terminal sessions close, an approach stops. */
  leave() {
    this.approaching = undefined;
    this.terminals?.disconnectAll(this.time);
  }

  dispose() {
    this.approaching = undefined;
    this.terminals?.disconnectAll(this.time);
    this.terminals?.dispose();
  }

  /** LIENS-15: why a reaction ended the play (empty: no reason given); undefined while it goes on. */
  failure: string | undefined;
  /** R-01 took an exit: nothing can lose this play any more. */
  won = false;

  private reactionHost() {
    return {
      signal: (id: string) => this.signals.get(id),
      clipStatus: (clip: string) => this.animation?.status(clip),
      clip: (command: 'play' | 'stop' | 'pause' | 'resume' | 'rewind', clip: string) => {
        const engine = this.animation;
        if (!engine) return;
        if (command === 'play') engine.play(clip);
        else if (command === 'stop') engine.stop(clip);
        else if (command === 'pause') engine.pause(clip, true);
        else if (command === 'resume') engine.pause(clip, false);
        else engine.reset(clip);
      },
      objectivesDone: () => this.objectiveCheck?.complete === true,
      command: (updates: readonly (readonly [string, Signal])[]) => this.commitOutputs(updates),
      sound: (cue: (typeof animationCues)[number]) => { this.reactionCues.push(cue); },
      terminal: (order: { terminal: string; op: import('../content/reactions').TerminalOp; target?: string | undefined; text?: string | undefined }) => this.terminals?.order(order, this.time),
      sent: (message: string, reaction: string) => this.events.emit({ kind: 'message', message, source: `reaction:${reaction}` }),
      capability: (op: CapabilityOp, id: CapabilityId) => this.changeCapability(op, id),
      zia: (step: Extract<Step, { do: 'zia' }>) => { this.voice?.post(step, this.time, this.player); this.changes++; },
      ziaNetwork: (value: ZiaNetwork | 'rooms', room?: string) => { this.zia.setNetwork(value, room); this.changes++; },
      dialogue: (id: string) => { if (this.dialogues.start(id)) this.changes++; },
      scores: (board: string | undefined) => this.showScores(board),
      slime: (entity: string, order: SlimeOrder) => { if (this.slimes?.order(entity, order)) this.changes++; },
      companion: (order: Extract<Step, { do: 'companion' }>) => { if (this.companions?.order(order.entity, order.gesture, order.seconds ?? this.ownMoves?.lasts(order.entity, order.gesture))) this.changes++; },
      courier: (order: Extract<Step, { do: 'courier' }>) => { if (this.couriers?.order(order.entity, order.order, order.load, order.to)) this.changes++; },
      clerk: (order: Extract<Step, { do: 'clerk' }>) => { if (this.clerks.order(order.entity, order)) this.changes++; },
      zPet: (order: Extract<Step, { do: 'z-pet' }>) => { if (this.zPets.order(order.entity, order)) this.changes++; },
      robotMode: (op: RobotModeOp, mode: RobotModeId) => this.lockMode(mode, op === 'lock'),
      placeBlock: (entity: string, at: string | undefined) => { this.placing.set(entity, at ?? ''); },
      lose: (text: string | undefined) => { if (this.failure === undefined && !this.won) { this.failure = text ?? ''; this.changes++; } },
      ziaMood: (who?: AiCastId) => this.zia.moodOf(who ?? 'zia'),
      ziaAffection: (who?: AiCastId) => this.zia.affectionOf(who ?? 'zia'), ziaHeard: (id: string, who?: AiCastId) => this.zia.heard(id, who ?? 'zia'),
      history: () => this.history,
      stat: (id: StatId) => this.stats.value(id),
      robot: (state: RobotState) => (state === 'lamp' ? this.body.lamp : state === 'arms' ? this.armsOut : state === 'holding' ? this.gripper.held !== undefined : this.body.mode === state),
      say: (text: string, seconds: number, style?: SayStyle) => this.announce(text, seconds, style),
    };
  }

  private announce(text: string, seconds: number, style?: SayStyle) {
    this.sayings.splice(0, this.sayings.length, ...this.sayings.filter(item => item.text !== text), { text, start: this.time, seconds, ...(style ? { style } : {}) });
    this.changes++;
  }

  /** What the player may not do now: a cinematic's lock, or the strongest lock of the reactions running (v35). */
  get controlLock(): 'none' | 'move' | 'all' {
    const clip = this.animation?.cinematic?.lock ?? 'none';
    const reaction = this.reactions?.lock;
    // A start capsule not open yet: the player's actions wait for R-01 to drive out (v74).
    if (this.capsules.starting) return clip === 'all' || reaction === 'all' ? 'all' : 'move';
    return clip === 'all' || reaction === 'all' ? 'all' : clip === 'move' || reaction === 'move' ? 'move' : 'none';
  }

  /** A check of the room's objectives from the signals as they are, with `proven` already shown. */
  private checkObjectives(proven: readonly number[] = []) {
    const objectives = this.room.objectives;
    if (!objectives) return undefined;
    const steps = objectives.steps.map((step): ExpectedSignal =>
      step.tolerance === undefined ? [step.signal, step.expected] : [step.signal, step.expected, step.tolerance]);
    return new SandboxCheck(steps, id => this.signals.get(id), objectives.order, proven);
  }

  /**
   * Objectives of the room (docs/engine/19): indexes of the proven steps, in the order proven.
   * Followed from signal changes (no polling); read by tools, never by the simulation.
   */
  get objectiveProgress(): { readonly proven: readonly number[]; readonly complete: boolean } | undefined {
    const check = this.objectiveCheck;
    return check && { proven: check.proven, complete: check.complete };
  }

  /** The floppy description of a photo floppy, if `id` is one. */
  private photoDisk(id: string) {
    const mechanism = this.entities.get(id)?.mechanism;
    return mechanism?.type === 'item' && mechanism.disk?.kind === 'photo' ? mechanism.disk : undefined;
  }

  /** Photo floppies of the room (entities), in room order. */
  get photoDisks(): Entity[] {
    return this.room.entities.filter(({ id }) => this.photoDisk(id) !== undefined);
  }

  /**
   * Stable key of a photo floppy for the robot's photo store and the save: its travelling key
   * (the same floppy from room to room), else the room and the entity.
   */
  photoDiskKey(id: string) {
    const mechanism = this.entities.get(id)?.mechanism;
    return mechanism?.type === 'item' && mechanism.carry ? mechanism.carry.key : `${this.room.id}.${id}`;
  }

  /** The photo a room author recorded on a photo floppy: the whole picture is the image. */
  authoredPhoto(id: string): PhotoContent | undefined {
    const photo = this.photoDisk(id)?.photo;
    if (!photo) return undefined;
    const picture = bundledImage(photo.image);
    return {
      ...(photo.code ? { code: photo.code } : {}),
      images: [{ image: photo.image, entity: id, rect: [0, 0, 1, 1] }],
      throwRatio: PROJECTOR_THROW.default,
      aspect: picture ? Math.min(4, Math.max(0.25, picture.width / picture.height)) : 4 / 3,
    };
  }

  /** Travelling objects that start in another room of the campaign. */
  private initialAway() {
    return this.room.entities.filter(({ mechanism }) => mechanism?.type === 'item' && mechanism.carry?.home === false).map(({ id }) => id);
  }

  private carryItem(key: string) {
    return this.room.entities.find(({ mechanism }) => mechanism?.type === 'item' && mechanism.carry?.key === key);
  }

  /** Keys of the travelling objects present in this room (on the floor, carried, in a socket…). */
  get presentKeys(): string[] {
    return this.room.entities.flatMap(({ id, mechanism }) =>
      mechanism?.type === 'item' && mechanism.carry && !this.away.has(id) ? [mechanism.carry.key] : []);
  }

  /** Whether this room knows the travelling object `key` (and where it is: here or away). */
  carries(key: string) {
    const item = this.carryItem(key);
    return item ? { here: !this.away.has(item.id), carried: this.inventory.has(item.id) } : undefined;
  }

  /**
   * The robot leaves the room: the travelling objects it carries go with it (they become away
   * here). Returns their keys. Local objects stay in this room's inventory, as before.
   */
  release(): string[] {
    const keys: string[] = [];
    for (const id of [...this.inventory]) {
      const mechanism = this.entities.get(id)?.mechanism;
      if (mechanism?.type !== 'item' || !mechanism.carry) continue;
      this.inventory.delete(id);
      this.away.add(id);
      keys.push(mechanism.carry.key);
    }
    if (keys.length) this.changes++;
    return keys;
  }

  /** The robot arrives carrying `key`: the object of this room with that key is now in its hands. */
  receive(key: string) {
    const item = this.carryItem(key);
    if (!item || !this.away.has(item.id) || this.inventory.size >= INVENTORY_CAPACITY) return false;
    this.away.delete(item.id);
    this.inventory.add(item.id);
    this.changes++;
    return true;
  }

  /** Marks the object `key` as being elsewhere (a restarted room must not duplicate it). */
  sendAway(key: string) {
    const item = this.carryItem(key);
    if (!item || this.away.has(item.id)) return false;
    this.inventory.delete(item.id);
    this.away.add(item.id);
    this.changes++;
    return true;
  }

  /**
   * Puts R-01 elsewhere before the level runs, facing `heading` (radians, 0 towards −Z, as the
   * world's heading): the Studio tests an animation from the start it supposes (docs/39 § 10.3).
   * Refused once time has run or with a value that is not a number; the height stays the start's.
   */
  placeRobot(x: number, z: number, heading: number): boolean {
    if (this.time > 0 || ![x, z, heading].every(Number.isFinite)) return false;
    this.player[0] = x;
    this.player[2] = z;
    this.heading = Math.atan2(Math.sin(heading), Math.cos(heading));
    this.touch();
    this.changes++;
    return true;
  }

  /** Complete, JSON-safe logical state (see world-snapshot.ts). */
  /**
   * Z-11: the player comes back to this level: their history is read by the conditions « Le
   * joueur… », her mood comes back, and so do the memories the author keeps between plays.
   * Called by the session before the first step.
   */
  useHistory(history: PlayerHistory) {
    const live = () => ({ falls: this.falls, disconnections: this.disconnections });
    this.history = { history, get live() { return live(); } };
    if (history.mood) this.zia.state.mood = history.mood;
    // ZA-4: her affection comes back from the player's earlier plays.
    if (history.affection !== undefined) this.zia.setAffection(history.affection);
    this.stats.add('tries', history.plays);
    if (Object.keys(history.kept).length) this.reactions?.restoreKept(history.kept);
    this.changes++;
  }

  /** Z-11: the memories kept between plays, as they are now (for the session to store). */
  keptMemories() {
    return this.reactions?.keptMemories() ?? {};
  }

  /** SOUVENIR-1: the memories found again from one level to another; undefined when the level has none. */
  carriedMemories() {
    return this.reactions?.carriedMemories();
  }
  useCarried(values: Readonly<CarriedMemories>) {
    this.reactions?.restoreCarried(values);
    this.changes++;
  }

  snapshot(): WorldSnapshot {
    const record = <V>(map: ReadonlyMap<string, V>) => Object.fromEntries(map);
    return {
      version: 2,
      room: this.room.id,
      time: this.time,
      player: [...this.player],
      heading: this.heading,
      drive: this.traction.state,
      outputs: Object.fromEntries([...this.outputs].filter(([id]) => !isCommandSource(id))),
      counts: record(this.counts),
      levers: record(this.leverSteps),
      timers: record(this.timers),
      elapsed: record(this.elapsed),
      ...(this.edges.size ? { edges: record(this.edges) } : {}),
      sequences: Object.fromEntries(this.sequences.map(({ id, sequence }) => [id, sequence.state])) as WorldSnapshot['sequences'],
      inventory: [...this.inventory],
      away: [...this.away],
      gripper: this.gripper.state,
      ...(this.armsOut ? { arms: true as const } : {}),
      blocks: this.blocks.state,
      ...(this.blocks.activeCount ? { blockMotion: this.blocks.motionState } : {}),
      ...(this.blocks.angled ? { blockYaw: this.blocks.yawState } : {}),
      ...(this.pushing ? { push: { block: this.pushing.block.id, axis: 0 as const, velocity: this.pushing.vx, across: this.pushing.vz } } : {}),
      ...(this.winding ? { winding: { ...this.winding } } : {}),
      ...(this.stride > 0 || this.sinceBump < BUMP_TRAVEL ? { travel: [this.stride, this.lost, Math.min(this.sinceBump, BUMP_TRAVEL)] as [number, number, number] } : {}),
      ...(this.teeter > 0 || this.tip ? { balance: { teeter: this.teeter, ...(this.tip ? { tip: [...this.tip] as [number, number], tipTime: this.tipTime } : {}) } } : {}),
      elevators: this.elevators.state,
      body: this.body.state,
      fall: this.fall,
      consoles: this.consoles.state,
      ...(this.slides.entities.length ? { photoProjectors: this.slides.state } : {}),
      ...(this.acquired.size ? { capabilities: [...this.acquired].sort() } : {}),
      ...(this.capabilities.snapshot ? { capabilityStates: this.capabilities.snapshot } : {}),
      ...(this.modeLocksChanged ? { lockedModes: [...this.lockedModes].sort() } : {}),
      ...(this.placing.size ? { placing: Object.fromEntries(this.placing) } : {}),
      ...(this.jacket !== (this.room.settings?.trainee === true) ? { straitjacket: this.jacket } : {}),
      ...(this.objectiveCheck ? { objectives: [...this.objectiveCheck.proven] } : {}),
      projector: this.projector.state,
      ...(this.animation && !this.animation.idle ? { animations: this.animation.snapshot() } : {}),
      ...(this.detours?.snapshot() ? { detours: this.detours.snapshot() } : {}),
      ...([...this.routeWaits.values()].some(value => value > 0) ? { routeWaits: Object.fromEntries([...this.routeWaits].filter(([, value]) => value > 0)) } : {}),
      ...([...this.trapClocks.values()].some(clock => clock.down || clock.seconds > 0) ? { traps: Object.fromEntries([...this.trapClocks].filter(([, clock]) => clock.down || clock.seconds > 0).map(([id, clock]) => [id, { ...clock }])) } : {}),
      ...(this.jacks ? { jacks: this.jacks.snapshot() } : {}),
      ...(this.slimes ? { slimes: this.slimes.snapshot() } : {}),
      ...(this.parts ? { parts: this.parts.snapshot() } : {}),
      ...(this.lasers?.state ? { laser: this.lasers.state } : {}),
      ...(this.checkpoint ? { checkpoint: copyPlace(this.checkpoint) } : {}),
      ...(this.safe ? { safe: [copyPlace(this.safe), copyPlace(this.safeNow ?? this.safe)] as [SafePlace, SafePlace] } : {}),
      ...(this.conveyors.count ? { conveyors: this.conveyors.state } : {}),
      ...(this.cameras.count ? { cameras: this.cameras.state } : {}),
      ...(this.printers.count ? { printers: this.printers.state } : {}),
      ...(this.companions ? { companions: this.companions.snapshot() } : {}),
      ...(this.couriers ? { couriers: this.couriers.snapshot() } : {}),
      ...(this.clerks.count ? { clerks: this.clerks.state } : {}),
      ...(this.zPets.count ? { zPets: this.zPets.state } : {}),
      ...(this.speakers.count ? { speakers: this.speakers.state } : {}),
      ...(this.capsules.count ? { capsules: this.capsules.snapshot, ...(this.capsuleMode ? { capsuleMode: this.capsuleMode } : {}) } : {}),
      ...(this.reactions ? { reactions: this.reactions.snapshot() } : {}),
      ...(this.terminals ? { terminals: { ...this.terminals.snapshot(), globals: this.terminalGlobals() } } : {}),
      ...(this.sayings.length ? { sayings: this.sayings.map(item => ({ ...item })) } : {}),
      ...(this.zia.snapshot() ? { zia: this.zia.snapshot() } : {}),
      ...(this.dialogues.snapshot() ? { dialogues: this.dialogues.snapshot() } : {}),
      ...(this.stats.snapshot() ? { stats: this.stats.snapshot() } : {}),
      ...(this.failure !== undefined ? { failure: this.failure } : {}),
    };
  }

  /**
   * Builds a world for `room` in the state of `input`, or undefined when the snapshot does not
   * belong to this room or describes an impossible state. Never partially applied.
   */
  static restore(room: unknown, input: unknown, options: WorldOptions = {}): World | undefined {
    const world = new World(room, options);
    const parsed = worldSnapshotSchema.safeParse(input);
    return parsed.success && world.load(parsed.data) ? world : undefined;
  }

  /** Whether a reaction changed the locks of the level's modes (the snapshot then keeps them). */
  private get modeLocksChanged() {
    const start = this.room.settings?.robotModes?.locked ?? [];
    return this.lockedModes.size !== start.length || start.some(mode => !this.lockedModes.has(mode));
  }

  /** A lever or crank output saved as an angle (snapshot version 1): its step now (1 to N). */
  private stepOf(id: string, value: Signal): Signal {
    const mechanism = this.entities.get(id)?.mechanism;
    if (typeof value !== 'number') return value;
    if (mechanism?.type === 'lever') return detentIndex(value, mechanism.detents) + 1;
    if (mechanism?.type === 'crank') return crankIndex(value, mechanism.stops) + 1;
    return value;
  }

  private load(state: WorldSnapshot) {
    const entities = new Map(this.room.entities.map(entity => [entity.id, entity]));
    const sameKeys = (a: Iterable<string>, b: Iterable<string>) => {
      const left = [...a].sort();
      const right = [...b].sort();
      return left.length === right.length && left.every((value, index) => value === right[index]);
    };
    if (state.room !== this.room.id || !sameKeys([...this.outputs.keys()].filter(id => !isCommandSource(id)), Object.keys(state.outputs))) return false;
    for (const [id, value] of Object.entries(state.outputs)) {
      if (typeof value !== typeof this.outputs.get(id)) return false;
    }
    const of = (type: string) => (id: string) => entities.get(id)?.mechanism?.type === type;
    if (!Object.keys(state.counts).every(of('counter')) || !Object.keys(state.levers).every(of('lever')) ||
        !Object.keys(state.timers).every(of('timed-button')) || !sameKeys(this.elapsed.keys(), Object.keys(state.elapsed)) ||
        !sameKeys(this.sequences.map(({ id }) => id), Object.keys(state.sequences)) ||
        !state.inventory.every(of('item'))) return false;
    // Objectives proven so far: only steps this room has, in an order its rule allows.
    const proven = state.objectives ?? [];
    const check = this.objectiveCheck;
    if (check ? !SandboxCheck.valid(check.steps, check.order, proven) : proven.length > 0) return false;
    // Snapshots made before travelling objects existed: those objects start where the room says.
    // A snapshot made before the room declared an object that starts elsewhere (`home: false`,
    // e.g. the campaign's photo floppy) does not list it: it is elsewhere, unless the snapshot
    // shows it here (carried, in an active socket or in a console).
    const placed = (id: string) => state.inventory.includes(id) ||
      Object.values(state.consoles).some(console => console.disk === id) ||
      Object.values(state.photoProjectors ?? {}).includes(id) ||
      this.room.entities.some(socket => socket.mechanism?.type === 'socket' && socket.mechanism.item === id && state.outputs[socket.id] === true);
    const away = state.away
      ? [...state.away, ...this.initialAway().filter(id => !state.away!.includes(id) && !placed(id))]
      : this.initialAway();
    const travelling = (id: string) => {
      const mechanism = entities.get(id)?.mechanism;
      return mechanism?.type === 'item' && mechanism.carry !== undefined && !state.inventory.includes(id);
    };
    if (!away.every(travelling)) return false;
    if (!this.gripper.restore(state.gripper, id => entities.get(id)?.grippable ? entities.get(id) : undefined)) return false;
    this.armsOut = state.arms === true || state.gripper.held !== null || state.gripper.drag !== undefined;
    if (!this.blocks.restore(state.blocks, state.blockMotion, state.blockYaw)) return false;
    if (!this.elevators.restore(state.elevators)) return false;
    if (!this.conveyors.restore(state.conveyors)) return false;
    if (!this.cameras.restore(state.cameras)) return false;
    if (!this.printers.restore(state.printers)) return false;
    if (!this.clerks.restore(state.clerks)) return false;
    if (!this.zPets.restore(state.zPets)) return false;
    if (!this.speakers.restore(state.speakers)) return false;
    if (state.capsules && !this.capsules.count) return false;
    if (!this.capsules.restore(state.capsules)) return false;
    // Before the modes are read: the locks as they were (absent: as the level starts).
    if (state.lockedModes) this.lockedModes = new Set(state.lockedModes);
    this.robotModes = openRobotModes(this.room.settings?.robotModes, this.lockedModes);
    if (state.placing && !Object.keys(state.placing).every(of('push-block'))) return false;
    this.placing.clear();
    for (const [id, marker] of Object.entries(state.placing ?? {})) this.placing.set(id, marker);
    if (state.capsuleMode && !this.robotModes.includes(state.capsuleMode)) return false;
    this.capsuleMode = state.capsuleMode;
    if (state.animations && !this.animation) return false;
    if (this.animation && !this.animation.restore(state.animations)) return false;
    if (this.animation) for (const [id, offset] of this.animation.offsets) if (this.pivoting?.moves(id)) this.pivoting.set(id, offset, this.animation.turns.get(id)?.angles ?? ORIGIN, this.animation.turns.get(id)?.pivot);
    this.detours?.restore(state.detours);
    if (!(this.couriers?.restore(state.couriers) ?? !state.couriers)) return false;
    if (state.routeWaits && !Object.keys(state.routeWaits).every(id => this.routes.some(entity => entity.id === id))) return false;
    this.routeWaits.clear();
    for (const [id, seconds] of Object.entries(state.routeWaits ?? {})) this.routeWaits.set(id, seconds);
    if (state.traps && !Object.keys(state.traps).every(id => this.traps.some(entity => entity.id === id))) return false;
    this.trapClocks.clear();
    for (const [id, clock] of Object.entries(state.traps ?? {})) this.trapClocks.set(id, { ...clock });
    if (state.jacks && !this.jacks?.restore(state.jacks)) return false;
    this.ownMoves?.resume();
    if (state.slimes && !this.slimes?.restore(state.slimes)) return false;
    if (!(this.companions?.restore(state.companions) ?? !state.companions)) return false;
    if (state.parts && !this.parts?.restore(state.parts, id => this.outputs.get(id) === true)) return false;
    if (state.laser && (!this.lasers || !Object.keys(state.laser.lit).every(id => entities.get(id)?.mechanism?.type === 'receiver'))) return false;
    this.lasers?.restore(state.laser);
    const [safe, safeNow] = (state.safe ?? []).map(copyPlace);
    if (state.safe && !this.pits.length) return false;
    if (state.checkpoint && !this.checkpoints.length) return false;
    this.checkpoint = state.checkpoint && copyPlace(state.checkpoint);
    this.safe = safe;
    this.safeNow = safeNow;
    // A mode the level allows, or the compact tank R-01 folds into on a low battery (5 %).
    const mode = state.body.mode ?? DEFAULT_ROBOT_MODE;
    const capacity = this.room.battery?.capacity;
    const low = capacity !== undefined && state.body.charge !== null && state.body.charge <= capacity * LOW_BATTERY_FOLD;
    if (!this.robotModes.includes(mode) && !(low && mode === 'compact')) return false;
    if (!this.body.restore(state.body)) return false;
    if (state.reactions && !this.reactions) return false;
    if (this.reactions && !this.reactions.restore(state.reactions)) return false;
    const isDisk = (id: string) => {
      const mechanism = entities.get(id)?.mechanism;
      return mechanism?.type === 'item' && mechanism.disk !== undefined && !state.inventory.includes(id);
    };
    if (!this.consoles.restore(state.consoles, isDisk)) return false;
    // A snapshot made before the room had fixed projectors leaves their slots empty.
    const inConsole = new Set(Object.values(state.consoles).map(console => console.disk));
    if (state.photoProjectors
      ? !this.slides.restore(state.photoProjectors, id => isDisk(id) && this.photoDisk(id) !== undefined && !inConsole.has(id))
      : !this.slides.restore(Object.fromEntries(this.slides.entities.map(({ id }) => [id, null])), () => false)) return false;
    this.fall = state.fall;
    for (const { id, sequence } of this.sequences) if (!sequence.restore(state.sequences[id]!)) return false;
    this.time = state.time;
    this.player.splice(0, 3, ...state.player);
    this.heading = state.heading;
    this.traction.restore(state.drive);
    const drag = state.gripper.drag && this.draggables.find(block => block.id === state.gripper.drag!.held);
    if (state.gripper.drag && !(drag && this.gripper.grab(drag, this.position(drag), this.blocks.angle(drag), this.player, this.heading, state.gripper.drag.by))) return false;
    if (state.winding && !['crank', 'selector'].includes(this.entities.get(state.winding.entity)?.mechanism?.type ?? '')) return false;
    this.winding = state.winding && { ...state.winding };
    [this.stride, this.lost, this.sinceBump] = state.travel ?? [0, 0, Infinity];
    this.teeter = state.balance?.teeter ?? 0;
    this.tip = state.balance?.tip ? [...state.balance.tip] : undefined;
    this.tipTime = state.balance?.tipTime ?? 0;
    const pushed = state.push && this.pushables.find(block => block.id === state.push!.block);
    if (state.push && !pushed) return false;
    const push = state.push;
    this.pushing = pushed && push ? { block: pushed, vx: push.axis === 0 ? push.velocity : push.across ?? 0, vz: push.axis === 2 ? push.velocity : push.across ?? 0 } : undefined;
    for (const [id, value] of Object.entries(state.outputs)) this.outputs.set(id, state.version === 1 ? this.stepOf(id, value) : value);
    const assign = (map: Map<string, number>, values: Record<string, number>) => {
      map.clear();
      for (const [id, value] of Object.entries(values)) map.set(id, value);
    };
    assign(this.counts, state.counts);
    assign(this.leverSteps, state.levers);
    assign(this.timers, state.timers);
    assign(this.elapsed, state.elapsed);
    assign(this.edges, state.edges ?? {});
    for (const [id, value] of this.reactions?.outputs() ?? []) this.outputs.set(id, value);
    for (const [id, value] of this.clerks.outputs()) this.outputs.set(id, value);
    for (const [id, value] of this.zPets.outputs()) this.outputs.set(id, value);
    this.sayings.splice(0, this.sayings.length, ...(state.sayings ?? []));
    this.zia.restore(state.zia);
    this.dialogues.restore(state.dialogues);
    this.stats.restore(state.stats);
    this.failure = state.failure;
    this.inventory.clear();
    for (const id of state.inventory) this.inventory.add(id);
    this.away.clear();
    for (const id of away) this.away.add(id);
    // After the inventory: which photo floppies the robot can read depends on it.
    if (state.projector) {
      if (Object.keys(state.projector.disks).some(id => !this.photoDisk(id)) || !this.projector.restore(state.projector)) return false;
    }
    // Programmable terminals (docs/47): their sessions, queues and variables; the game variables
    // shared by the rooms of the visit.
    if (state.terminals && !this.terminals) return false;
    if (this.terminals && state.terminals) {
      if (!this.terminals.restore(state.terminals, id => this.signals.get(id))) return false;
      for (const [id, value] of Object.entries(state.terminals.globals ?? {})) this.globals.set(id, value);
    }
    this.refreshSignals();
    this.objectiveCheck = this.checkObjectives(proven);
    this.changes++;
    if (this.collides(this.player[0], this.player[2])) return false;
    // Only once every check passed (never partially applied): installed capabilities are never lost
    // (the set is shared with the other rooms of the visit), and a lamp saved on where it is not
    // available is off.
    for (const id of state.capabilities ?? []) this.acquired.add(id);
    this.jacket = state.straitjacket ?? this.room.settings?.trainee === true;
    this.capabilities.setSources(this.jacketSources());
    this.capabilities.restore(state.capabilityStates);
    this.enforceCapabilities();
    this.syncActivity();
    // The ground under the restored robot (its material, its slope), as the next tick needs it.
    this.touch();
    this.findRests();
    return true;
  }

  /**
   * What a capability that cannot be used any more leaves behind: its lamp off, its projector off
   * (docs/30 § 5). An object held stays held: putting it down never needs the gripper.
   */
  private enforceCapabilities() {
    if (this.body.lamp && !this.can('lamp')) {
      this.body.lamp = false;
      this.refreshSignals();
      this.changes++;
    }
    if (this.projector.on && !this.can('projector')) {
      this.projector.change({ on: false });
      this.changes++;
    }
  }

  /** Capabilities in use as the world sees them, compared only when something changed. */
  private syncActivity() {
    if (this.activitySeen === this.changes) return;
    this.activitySeen = this.changes;
    this.capabilities.setActive('lamp', this.body.lamp);
    this.capabilities.setActive('projector', this.projector.on);
    this.capabilities.setActive('gripper', this.gripper.held !== undefined);
  }

  /**
   * The level's capability sources as the straitjacket leaves them: worn (a trainee, lot ROBOT-3),
   * the gripper is refused whatever the level says; taken off, the level's own sources again.
   */
  private jacketSources() {
    const sources = this.room.settings?.capabilities;
    return this.jacket ? { ...sources, gripper: 'off' as const } : sources;
  }

  /**
   * A trainee's straitjacket over R-01's arms (lot ROBOT-3) is worn now. A level starts with it as
   * its settings say (`trainee`); an action of R-01 takes it off or puts it back (lot SORTIE-1,
   * greg's note 44: the cinematic where other robots free its arms), in a clip of « Animer » or a
   * reaction of « Orchestrer ».
   */
  get straitjacket() {
    return this.jacket;
  }

  /**
   * The straitjacket's last gesture (lot SORTIE-3, greg's scene): `tug` pulled in vain (a gag: it
   * stretches and snaps back), `take` taken off by a part of another entity (it follows that part),
   * `drop` let go (it falls and is gone). `at` is the world's time of the gesture. Presentation only:
   * the gripper follows the straitjacket worn or not, never the gesture.
   */
  get jacketGesture(): JacketGesture | undefined {
    return this.gesture;
  }

  /** A gesture of the straitjacket; `take` also takes it off (the gripper comes back). */
  private jacketMove(mode: JacketGesture['mode'], more: Omit<JacketGesture, 'mode' | 'at'>) {
    if (mode === 'take') this.wearJacket(false);
    this.gesture = { mode, at: this.time, ...more };
    this.changes++;
    return true;
  }

  /** Where the straitjacket ends: thrown into `into` (its bottom, unless `rest` says higher), or straight down to `rest`. */
  private jacketBin(rest: number, into: string): Pick<JacketGesture, 'rest' | 'into'> {
    const bin = this.entities.get(into);
    if (!bin) return rest ? { rest } : {};
    const [x, y, z] = this.position(bin);
    return { rest: rest || Math.max(0.01, y - bin.size[1] / 2), into: [x, z] };
  }

  /**
   * R-01 turned by what carries it (lot SORTIE-3: the turntable of the unboxing station): its
   * heading turns to `heading` degrees (the shortest way) in `seconds`, and its place turns around
   * `about` (x, z) with it, as the turntable's visual turns. `centre`: it also ends right on `about`
   * (chocks that push it into place). It drives nothing; it never holds a clip.
   */
  private carryTurn(heading: number, seconds: number, ease: Easing, about: readonly [number, number], centre: boolean) {
    const wanted = heading * Math.PI / 180 - this.heading;
    const turn = Math.atan2(Math.sin(wanted), Math.cos(wanted));
    this.spin = { turn, seconds: Math.max(1e-3, seconds), ease, elapsed: 0, done: 0, about, slide: centre ? 0 : undefined };
    return true;
  }

  private spinOn(seconds: number) {
    const spin = this.spin!;
    spin.elapsed = Math.min(spin.seconds, spin.elapsed + seconds);
    const share = ease(spin.ease, spin.elapsed / spin.seconds);
    const delta = spin.turn * share - spin.done;
    spin.done += delta;
    // Heading 0 faces −Z and grows to the left (atan2(−x, −z)): a turn of +delta turns the place the same way.
    const [cx, cz] = spin.about;
    // Recentred as it turns (SORTIE-4): what is left of its way to `about` shrinks with the share done.
    const left = spin.slide === undefined ? 1 : share >= 1 ? 0 : (1 - share) / (1 - spin.slide);
    if (spin.slide !== undefined) spin.slide = share;
    const dx = (this.player[0] - cx) * left;
    const dz = (this.player[2] - cz) * left;
    const cos = Math.cos(delta);
    const sin = Math.sin(delta);
    this.player[0] = cx + dx * cos + dz * sin;
    this.player[2] = cz - dx * sin + dz * cos;
    this.heading = Math.atan2(Math.sin(this.heading + delta), Math.cos(this.heading + delta));
    this.changes++;
    if (spin.elapsed >= spin.seconds) this.spin = undefined;
  }

  /** Takes the straitjacket off or puts it back; its gripper follows at once. True when it changed. */
  private wearJacket(on: boolean) {
    if (this.jacket === on) return false;
    this.jacket = on;
    if (on && !this.gripper.held) this.armsOut = false;
    this.capabilities.setSources(this.jacketSources());
    if (!on && this.room.settings?.freedArms) this.setArms(true);
    // An object held stays held (putting it down needs no gripper), as with any capability taken away.
    this.changes++;
    return true;
  }

  /** A capability changed by a reaction (ADR 0087); its consequences follow at once. */
  private changeCapability(op: CapabilityOp, id: CapabilityId) {
    if (!this.capabilities.apply(op, id)) return;
    this.changes++;
    this.enforceCapabilities();
  }

  /** A mode of the level locked or unlocked by a reaction (ADR 0255); locked while in use, R-01 folds up. */
  private lockMode(mode: RobotModeId, on: boolean) {
    if (mode === 'compact' || this.lockedModes.has(mode) === on || !allowedRobotModes(this.room.settings?.robotModes).includes(mode)) return;
    if (on) this.lockedModes.add(mode);
    else this.lockedModes.delete(mode);
    this.robotModes = openRobotModes(this.room.settings?.robotModes, this.lockedModes);
    if (on && this.capsuleMode === mode) this.capsuleMode = undefined;
    if (on && this.body.mode === mode) this.switchMode('compact');
    this.changes++;
  }

  /** The push-blocks waiting for their place take it as soon as it is free (ADR 0255). */
  private placeBlocks() {
    let placed = false;
    for (const [id, marker] of this.placing) {
      const block = this.entities.get(id);
      const at = marker ? this.entities.get(marker) : undefined;
      if (!block || (marker && !at)) { this.placing.delete(id); continue; }
      const foot = at && this.position(at);
      const to: Position | undefined = at && foot && [foot[0], foot[1] - at.size[1] / 2 + block.size[1] / 2, foot[2]];
      if (this.gripper.out(block) || !this.blocks.place(block, to, this.locate, this.clearOfRobot)) continue;
      this.placing.delete(id);
      if (this.pushing?.block === block) this.pushing = undefined;
      placed = true;
    }
    if (!placed) return;
    this.commitOutputs(this.blocks.signals(), true);
    this.changes++;
  }

  /** Applies one validated player action; the result tells the UI what happened. */
  apply(action: WorldAction): boolean | 'stowed' | 'thrown' | 'behind' | ReturnType<World['toggleGrip']> | ReturnType<World['submitAnswer']> | TerminalResult {
    // An empty battery stops every powered action, a lost play too; the room has to be restarted.
    if (this.body.empty || this.failure !== undefined) return false;
    if (action.type === 'cinematic-skip') return this.animation?.skip(TICK_SECONDS) === true && this.changed(true);
    if (action.type === 'capsule-start') return this.capsules.begin() && this.changed(true);
    // Answering ZIA is not an action of the robot: allowed during a cinematic too.
    if (action.type === 'zia-answer') return this.answerZia(action.seq, action.choice);
    if (action.type === 'zia-type') return this.typeZia(action.text, action.to);
    // A cinematic that locks the controls refuses the player's actions (the head still follows the
    // camera when only driving and actions are locked).
    const lock = this.controlLock;
    // Leaving a terminal is always allowed: a sequence that takes the controls ends the session.
    const leaving = action.type === 'terminal' && (action.op === 'disconnect' || action.op === 'cancel');
    if (!leaving && (lock === 'all' || (lock === 'move' && action.type !== 'aim'))) return false;
    const result = this.perform(action);
    if (result === true || result === 'picked' || result === 'placed' || result === 'thrown' || result === 'accepted') {
      if (!FREE_ACTIONS.has(action.type)) this.body.spend(this.room.battery?.perAction ?? 0, this.posture);
    }
    return result;
  }

  private perform(action: WorldAction): boolean | 'stowed' | 'thrown' | 'behind' | ReturnType<World['toggleGrip']> | ReturnType<World['submitAnswer']> | TerminalResult {
    if (action.type === 'head') return this.moveHead(action.direction);
    if (action.type === 'mode') {
      // A mode the player chose: E no longer stands R-01 up by itself (ES-4).
      this.foldedFrom = undefined;
      return this.switchMode(action.mode);
    }
    if (action.type === 'fold') return this.autoFold();
    if (action.type === 'lamp') {
      // Switching off always works (and ends a boost); switching on needs the capability and a lamp that is not overheated.
      if (!this.body.lamp && (!this.can('lamp') || this.body.overheated)) return false;
      this.body.lamp = !this.body.lamp;
      if (!this.body.lamp) this.body.lampPower = DEFAULT_LAMP_POWER;
      this.changes++;
      return true;
    }
    if (action.type === 'lamp-power') {
      if (!LAMP_POWERS[action.power]) return false;
      const boost = action.power === BOOST_LAMP_POWER;
      // The boost lights the lamp: it needs the capability and a cool enough lamp.
      if (boost && (!this.can('lamp') || this.body.overheated)) return false;
      if (this.body.lampPower === action.power && (!boost || this.body.lamp)) return true;
      this.body.lampPower = action.power;
      if (boost) this.body.lamp = true;
      this.changes++;
      return true;
    }
    if (action.type === 'jump') return this.jump(action.power);
    if (action.type === 'laser') return this.fireLaser(action.at);
    if (action.type === 'aim') {
      const aim = clampAimFor(this.body.mode, [action.yaw, action.pitch, action.roll]);
      if (aim.every((value, axis) => value === this.body.aim[axis])) return true;
      this.body.aim = aim;
      this.changes++;
      return true;
    }
    if (action.type === 'interact') {
      const done = this.interact(action.entity);
      if (done) {
        this.stats.add('interactions');
        if (PRESSED_WITH_HEAD.has(this.room.entities.find(entity => entity.id === action.entity)?.mechanism?.type ?? '')) this.struck(1, action.entity);
      }
      return done;
    }
    if (action.type === 'call-lift') {
      // Only from the cabin: the panel is inside the lift the robot rides.
      const entity = this.ridden();
      if (!entity || entity.id !== action.entity) return false;
      const point = this.elevators.points(entity)[action.stop];
      return point !== undefined && this.elevators.call(entity.id, point) && this.changed(true);
    }
    if (action.type === 'operate') return this.operate(action.entity, action.on, action.back === true);
    if (action.type === 'set-step') return this.operated(action.entity, this.setStep(action.entity, action.index));
    if (action.type === 'enter-number') {
      const done = this.operated(action.entity, this.enterNumber(action.entity, action.value));
      // A code is typed with the head, a tap per key (4 or 5 for the usual codes).
      if (done) this.struck(Math.max(4, Math.min(5, String(action.value).length)), action.entity);
      return done;
    }
    if (action.type === 'console') return this.operateConsole(action.entity, action.op, action.item);
    if (action.type === 'terminal') return this.terminalAction(action);
    if (action.type === 'answer') { const result = this.submitAnswer(action.entity, action.text); if (result === 'accepted') this.reactions?.activate(action.entity); return result; }
    if (action.type === 'arms') return this.setArms(action.out ?? !this.arms);
    // RIG-12: stowed arms take nothing; a thing already held can always be put down.
    if (action.type === 'throw') return this.throwHeld(action.entity, action.power);
    if (action.type === 'grip') return !this.heldObject && !this.arms && this.can('gripper') ? 'stowed' : this.toggleGrip(action.entity);
    // Camera and projector capabilities (docs/30 § 3 bis); the photo memory is the projector's
    // view of the carried photo floppies (see `projector` above).
    // The camera and the projector wait for the photo family (OPTIM-2d), there long before the player.
    if ((action.type === 'photo' || action.type === 'projector') && !familyLoaded('photo')) return false;
    if (action.type === 'photo') { const taken = this.can('camera') && this.changed(this.projector.takePhoto(action.content)); if (taken) { this.stats.add('photos'); this.capabilities.learnt('camera'); } return taken; }
    if (action.type === 'memorize') return this.changed(this.projector.memorize());
    if (action.type === 'photo-undo') return this.changed(this.projector.undo(action.slot));
    if (action.type === 'projector') {
      const { type: _type, ...change } = action;
      void _type;
      // Switching on needs the projector; switching off and settings always work.
      const switchingOn = change.on === true || (change.toggle === true && !this.projector.on);
      if (switchingOn && !this.can('projector')) return false;
      return this.changed(this.projector.change(change));
    }
    if (action.type === 'read-photo') {
      const target = this.entities.get(action.entity);
      return target ? this.readPhoto(target, action.code) : false;
    }
    if (action.type === 'cinematic-skip' || action.type === 'capsule-start' || action.type === 'zia-answer' || action.type === 'zia-type') return false;
    return this.rotateGrip(action.direction);
  }

  /** Lot DG-1: what the dialogues ask of the world. */
  private readonly dialogueHost: DialogueHost = {
    post: (step, channel) => {
      const before = this.zia.state.seq;
      // Lot DG-4: a dialogue's words carry the speaker's mood (set by its « Humeur » nodes), as « ZIA écrit » did.
      const mood = step.mood ?? (step.text ? this.zia.moodOf(step.who ?? 'zia') : undefined);
      this.voice?.post(mood && mood !== 'neutral' ? { ...step, mood } : step, this.time, this.player, undefined, channel);
      return this.zia.state.seq > before ? this.zia.state.seq : 0;
    },
    answered: seq => this.voice?.answered(seq),
    replied: (who, seq, text) => this.voice?.replied(who, seq, text),
    mood: (who, mood, affection) => this.zia.setMood(who, mood, affection),
    send: message => {
      this.reactions?.post(message);
      this.events.emit({ kind: 'message', message, source: 'dialogue' });
    },
    holds: condition => this.reactions?.condition(condition) ?? false,
    network: () => this.zia.network(this.player),
  };

  /** The player answers ZIA (lot Z-6): the answer's message reaches the reactions and the terminals. */
  private answerZia(seq: number, choice: number) {
    const message = this.voice?.answer(seq, choice, this.player);
    if (!message) return false;
    // Lot DG-1: a dialogue's question goes on by itself; a choice without its own message sends none.
    if (message === family('ai').DIALOGUE_SILENT) {
      this.stats.add('zia-answers');
      return this.changed(true);
    }
    this.reactions?.post(message);
    this.stats.add('zia-answers');
    this.events.emit({ kind: 'message', message, source: 'zia' });
    return this.changed(true);
  }

  /** ZA-3: the player writes to ZIA; her keywords answer, and may send a message to the logic. */
  private typeZia(text: string, to: AiCastId = 'zia') {
    // Lot DG-1: a dialogue waiting on a typed question takes the words first; lot TEL-1: only the words written to the AI who asks.
    if (this.zia.network(this.player) >= ZIA_ANSWER_NETWORK && this.dialogues.active) {
      const clean = text.trim();
      if (clean && this.dialogues.typed(clean, this.time, this.dialogueHost, to)) {
        this.stats.add('zia-answers');
        return this.changed(true);
      }
    }
    const message = this.voice?.type(text, this.time, this.player, this.room.ziaKeywords, this.reactions?.reader, to);
    if (message === undefined) return false;
    this.stats.add('zia-answers');
    if (this.zia.babbled) this.stats.add('zia-babble');
    if (message) {
      this.reactions?.post(message);
      this.events.emit({ kind: 'message', message, source: 'zia' });
    }
    return this.changed(true);
  }

  /** A control the player operated (a step chosen, a number entered): « est actionné » for the reactions. */
  private operated(entity: string, done: boolean) {
    if (done) this.reactions?.activate(entity);
    return done;
  }

  /** Marks a visible change when `done` (the renderer idles otherwise). */
  private changed(done: boolean) {
    if (done) this.changes++;
    return done;
  }

  /** What a photo projection meets: the mirrors and lenses of the optical state, the solid bodies. */
  get photoScene(): PhotoScene {
    return {
      optics: this.photoOptics,
      apertures: this.apertures,
      bodies: this.layers.opaque,
      position: entity => this.position(entity as Entity),
      clear: (from, to, ignore) => this.obstruction([...from] as Position, [...to] as Position, 0, ignore) >= 1,
    };
  }

  /** The projector frame from the head (camera, lamp and projector share it). */
  get projectorFrame() {
    const [yaw, pitch, roll] = this.body.aim;
    const { eye, direction, up } = robotSight(this, { height: this.body.head, yaw, pitch, roll });
    return photo().projectorFrame(eye, direction, up, this.projector.throwRatio, this.projector.projected?.aspect ?? 4 / 3);
  }

  /**
   * The sources that project a photo now: the robot first, then the fixed projectors that are
   * lit with a photo floppy inside, in identifier order. The schema allows two fixed projectors
   * per room, so every source keeps at least its direct picture within the cap of the room.
   */
  private photoSources(): PhotoSource[] {
    const sources: PhotoSource[] = [];
    const robot = this.projector.on ? this.projector.projected : undefined;
    if (robot) sources.push({ content: robot, flip: this.projector.flip, frame: this.projectorFrame });
    for (const entity of this.slides.entities) {
      const source = this.slideSource(entity);
      if (source) sources.push(source);
    }
    return sources;
  }

  /** A fixed projector as a source, while it is lit with a photo floppy inside. */
  private slideSource(entity: Entity): PhotoSource | undefined {
    if (!this.active(entity.id)) return undefined;
    const disk = this.slides.disk(entity.id);
    const content = disk ? this.projector.disks.get(disk)?.content : undefined;
    return disk && content ? { entity: entity.id, disk, content, flip: NO_FLIP, frame: photo().fixedProjectorFrame(entity, this.position(entity), content.aspect) } : undefined;
  }

  /** The projections of one source: itself and its images in the optics, recomputed when its frame or the scene changed. */
  private sourceProjections(source: PhotoSource, scene: string) {
    const frame = source.frame;
    const key = `${frame.origin.join(',')}|${frame.forward.join(',')}|${frame.up.join(',')}|${frame.throwRatio}|${frame.aspect}|${scene}`;
    const slot = source.entity ?? '';
    const cached = this.projectionCache.get(slot);
    if (cached?.key === key) return cached.projectors;
    const projectors = photo().photoProjections(this.photoScene, frame);
    this.projectionCache.set(slot, { key, projectors });
    return projectors;
  }

  /**
   * Everything the projections depend on besides their source: the optics, and every body that
   * can move (doors, sliders, blocks, lifts, held objects): a stale cache would differ from a restore.
   */
  private projectionScene() {
    const moving = this.movingBodies.map(entity => this.position(entity).join(',')).join(';');
    return `${this.photoOptics.map(optic => `${optic.entity.id}:${optic.centre.join(',')}:${optic.frame.normal.join(',')}`).join(';')}|${this.apertures.map(aperture => `${aperture.entity.id}:${aperture.opening}`).join(';')}|${moving}`;
  }

  /**
   * The photo projections of the room (lots O2 and V6): each source and its images in the plane
   * mirrors, cut to their outlines, shared within the cap of 3 that every graphics profile obeys
   * (`shareProjections`: direct pictures first). Empty while nothing projects. The view draws
   * exactly these, with the photo of their source; the sensors read exactly these.
   */
  get sharedProjections(): readonly SharedProjection[] {
    // The robot's projector waits for the photo family (OPTIM-2d): nothing projects before it.
    if (!familyLoaded('photo')) return NO_PROJECTIONS;
    if (!this.slides.entities.length) {
      // The robot alone: its cached list, wrapped once per list (matrices ask every tick).
      const projectors = this.projections;
      const content = this.projector.projected;
      if (!projectors.length || !content) return NO_PROJECTIONS;
      const flip = this.projector.flip;
      const memo = this.robotShared;
      if (memo?.projectors === projectors && memo.content === content && memo.flip === flip) return memo.shared;
      const source: PhotoSource = { content, flip, frame: this.projectorFrame };
      const shared = projectors.map(projection => ({ source, projection }));
      this.robotShared = { projectors, content, flip, shared };
      return shared;
    }
    const sources = this.photoSources();
    if (!sources.length) return NO_PROJECTIONS;
    const scene = this.projectionScene();
    return photo().shareProjections(sources.map(source => this.sourceProjections(source, scene)))
      .map(({ source, item }) => ({ source: sources[source]!, projection: item }));
  }

  /** The projections alone, whatever their source (what lights a sensor). */
  get projections(): readonly VirtualProjector[] {
    if (!familyLoaded('photo')) return NO_PROJECTORS;
    // The robot alone (every room without a lit fixed projector): its own list, as cached.
    if (!this.slides.entities.length) {
      const robot = this.projector.on ? this.projector.projected : undefined;
      return robot ? this.sourceProjections({ content: robot, flip: this.projector.flip, frame: this.projectorFrame }, this.projectionScene()) : NO_PROJECTORS;
    }
    return this.sharedProjections.map(({ projection }) => projection);
  }

  /**
   * The centre of a projected photo lands on a surface, through the mirrors; a photo reader
   * there reads its code (geometry and codes, never pixels). Evaluated every tick for each
   * source that projects.
   */
  private readProjectedPhoto() {
    if (!familyLoaded('photo')) return;
    // A photo without a code reads nothing: its frame is not even computed.
    const code = this.projector.on ? this.projector.projected?.code : undefined;
    if (code) {
      const target = this.photoTarget(this.projectorFrame);
      if (target?.mechanism?.type === 'photo-reader') this.readPhoto(target, code);
    }
    for (const entity of this.slides.entities) {
      const source = this.slideSource(entity);
      const target = source?.content.code ? this.photoTarget(source.frame) : undefined;
      if (target?.mechanism?.type === 'photo-reader' && target.mechanism.code === source!.content.code) this.commitOutput(target.id, true);
    }
  }

  /** What the centre of a projection meets. */
  private photoTarget(frame: ProjectorFrame) {
    const end = photo().followRay(this.photoScene, frame.origin, frame.forward).hit;
    return end ? this.entities.get(end.entity) ?? this.bodies.find(entity => entity.id === end.entity) : undefined;
  }

  /** A fixed projector projects: a photo floppy with a photo inside, and power when it asks for it. */
  private slideProjects(entity: Entity) {
    const mechanism = entity.mechanism;
    const disk = this.slides.disk(entity.id);
    if (mechanism?.type !== 'photo-projector' || !disk || !this.projector.disks.has(disk)) return false;
    return !mechanism.controlled || this.signals.get(this.slidePower.get(entity.id) ?? '') === true;
  }

  /** The floppy in the slot of a fixed projector, if any (view, panels, diagnostics). */
  slideDisk(id: string): string | undefined {
    return this.slides.disk(id) ?? undefined;
  }

  /**
   * E on a fixed projector: the floppy inside comes back to the robot (with a free slot), else
   * the photo floppy the robot works with goes in. A refused output undoes the step.
   */
  private useSlideProjector(entity: Entity) {
    const id = entity.id;
    const inside = this.slides.disk(id);
    let undo: () => void;
    if (inside) {
      if (this.inventory.size >= INVENTORY_CAPACITY) return false;
      this.slides.set(id, null);
      this.inventory.add(inside);
      undo = () => {
        this.inventory.delete(inside);
        this.slides.set(id, inside);
      };
    } else {
      const disk = this.insertableDisk();
      if (!disk) return false;
      this.inventory.delete(disk);
      this.slides.set(id, disk);
      undo = () => {
        this.slides.set(id, null);
        this.inventory.add(disk);
      };
    }
    if (!this.commitOutput(id, this.slideProjects(entity))) {
      undo();
      return false;
    }
    this.changes++;
    return true;
  }

  /** The photo floppy a fixed projector would take: the one the robot works with, else the first carried. */
  private insertableDisk() {
    const carried = [...this.inventory].filter(item => this.photoDisk(item) !== undefined);
    return this.projector.disk !== undefined && carried.includes(this.projector.disk) ? this.projector.disk : carried[0];
  }

  /**
   * Whether the robot projector lights a sensor (directly or through mirrors): its centre or the
   * middle of one of its edges, since a photocell has an area. Geometry only, fixed samples.
   */
  private projectorLights(sensor: Entity) {
    const projections = this.projections;
    if (!projections.length) return false;
    const centre = this.position(sensor);
    const points: Position[] = [centre];
    for (const axis of [0, 1, 2] as const) {
      for (const side of [-1, 1]) {
        const point: Position = [...centre];
        point[axis] += side * sensor.size[axis] / 2;
        points.push(point);
      }
    }
    const wanted = sensor.mechanism?.type === 'light-sensor' ? sensor.mechanism.spectrum : undefined;
    return points.some(point => projections.some(projection => {
      const lit = photo().photoLights(this.photoScene, projection, point, [sensor.id]);
      // A coloured sensor wants the light of its colour (through the filters).
      return lit !== undefined && (!wanted || photo().matches(lit.rgb, wanted));
    }));
  }

  /**
   * A photosensitive matrix (lot O4): each cell centre on its face is lit when a projection
   * reaches it and the photo is bright there (authored picture content, never captured pixels;
   * light of unknown content counts as bright). True when every cell matches the pattern.
   */
  private matrixMatches(matrix: Entity, wrong?: (row: number, column: number, want: boolean) => void) {
    const mechanism = matrix.mechanism;
    if (mechanism?.type !== 'photo-matrix') return false;
    const projections = this.sharedProjections;
    const frame = photo().FRAMES[mechanism.facing];
    const axis = mechanism.facing[1] === 'x' ? 0 : mechanism.facing[1] === 'y' ? 1 : 2;
    const [w, h, d] = matrix.size;
    const extent: [number, number] = axis === 0 ? [d, h] : axis === 1 ? [w, d] : [w, h];
    const centre = this.position(matrix);
    let matches = true;
    for (let row = 0; row < mechanism.rows; row++) {
      for (let column = 0; column < mechanism.columns; column++) {
        const want = mechanism.pattern[row * mechanism.columns + column];
        if (want === '?') continue;
        const x = ((column + 0.5) / mechanism.columns - 0.5) * extent[0];
        const y = (0.5 - (row + 0.5) / mechanism.rows) * extent[1];
        const point = [0, 1, 2].map(k => centre[k]! + frame.right[k]! * x + frame.up[k]! * y + frame.normal[k]! * (matrix.size[axis]! / 2 + 0.01)) as Position;
        const lit = projections.some(({ source, projection }) => {
          const hit = photo().photoLights(this.photoScene, projection, point, [matrix.id]);
          if (!hit) return false;
          const brightness = (photo().contentLuminance(source.content, hit.slide, source.flip) ?? 1) * Math.max(...hit.rgb);
          return brightness >= 0.5;
        });
        if (lit === (want === '1')) continue;
        // The tick stops at the first cell that differs; the diagnostic wants them all.
        if (!wrong) return false;
        wrong(row, column, want === '1');
        matches = false;
      }
    }
    return matches;
  }

  /**
   * Why a detector reads what it reads (Lab diagnostic, never called by the tick): the tests of
   * the tick itself, with what they found. Undefined for an entity that has no such reason.
   */
  detectorReason(id: string): DetectorReason | undefined {
    const entity = this.entities.get(id);
    const mechanism = entity?.mechanism;
    if (!entity || !mechanism) return undefined;
    if (mechanism.type === 'photo-reader') {
      type Reason = Extract<DetectorReason, { type: 'photo-reader' }>;
      if (this.active(id)) return { type: 'photo-reader', reason: 'read' };
      // How far one source is from being read: its photo, its light, then where it lands.
      const of = (content: PhotoContent | undefined, lit: boolean, frame: () => ProjectorFrame): Reason => {
        if (!content) return { type: 'photo-reader', reason: 'no-photo' };
        if (!content.code) return { type: 'photo-reader', reason: 'no-code' };
        if (content.code !== mechanism.code) return { type: 'photo-reader', reason: 'wrong-code' };
        if (!lit) return { type: 'photo-reader', reason: 'projector-off' };
        const hit = this.photoTarget(frame())?.id;
        return hit === undefined ? { type: 'photo-reader', reason: 'aimed-elsewhere' } : { type: 'photo-reader', reason: 'aimed-elsewhere', hit };
      };
      // The photo the robot would project (its projector never stays on without one).
      const robot: Reason = this.can('projector') ? of(this.projector.projected, this.projector.on, () => this.projectorFrame) : { type: 'photo-reader', reason: 'no-projector' };
      const fixed = this.slides.entities.map((entity): Reason => {
        const disk = this.slides.disk(entity.id);
        const content = disk ? this.projector.disks.get(disk)?.content : undefined;
        return { ...of(content, this.active(entity.id), () => photo().fixedProjectorFrame(entity, this.position(entity), content!.aspect)), source: entity.id };
      });
      // The source that is nearest to being read speaks; the robot first when they are level.
      const rank = (reason: Reason) => (READER_STEPS as readonly string[]).indexOf(reason.reason);
      return [robot, ...fixed].reduce((best, next) => rank(next) > rank(best) ? next : best);
    }
    if (mechanism.type === 'photo-matrix') {
      const wrong: { row: number; column: number; want: boolean }[] = [];
      this.matrixMatches(entity, (row, column, want) => wrong.push({ row, column, want }));
      return { type: 'photo-matrix', projecting: this.sharedProjections.length > 0, cells: [...mechanism.pattern].filter(cell => cell !== '?').length, wrong };
    }
    if (mechanism.type === 'weight-plate') {
      const load = this.blocks.load(id);
      return load && { type: 'weight-plate', ...load };
    }
    if (mechanism.type === 'sequence') {
      const found = this.sequences.find(item => item.id === id);
      return found && {
        type: 'sequence', progress: found.sequence.state.progress, steps: mechanism.steps,
        reset: this.signals.get(found.sources.get('reset') ?? '') === true,
      };
    }
    return undefined;
  }

  active(id: string): boolean {
    return this.signal(id) === true;
  }

  /** The active state of this control ends by itself (a timed button while its delay runs). */
  temporary(id: string): boolean {
    return this.timers.has(id);
  }

  /** At least one temporary state is running. */
  get countingDown(): boolean {
    return this.timers.size > 0;
  }

  /**
   * Visible turn of an entity (radians, view and gripper). v16 (docs/35): a lever shows its
   * detent and a crank its step for the step it sends; a transmission turns by its positions for
   * the number it receives; a mirror, lens, splitter or prism by the orientation its own
   * positions give (its value in the signal graph).
   */
  /** Turn of a pushed block about the vertical (radians, ADR 0151): the view turns its model by it. */
  blockAngle(entity: Entity) {
    return this.gripper.out(entity) ? this.gripper.angle(entity.id, this.heading) : this.blocks.angle(entity);
  }

  /** How a crate leans with the robot that takes it up a slope (docs/217). */
  blockLean(entity: Entity) { return this.couriers?.leans(entity.id); }

  /** Whether some decor goes along with what R-01 moves, and with which thing one does (PORTER-1). */
  get carriesDecor() {
    return this.riders.size > 0;
  }

  riderOn(id: string) {
    return this.riders.get(id);
  }

  /** How far what a decor stands on has turned since the start of the level (PORTER-1); 0 for all the rest. */
  riderAngle(id: string): number {
    const under = this.riders.size ? this.riders.get(id) : undefined;
    const base = under === undefined ? undefined : this.entities.get(under);
    return base ? this.turned(base) - homeYaw(base) : 0;
  }

  /** The entity as it stands now: itself, or moved and turned with what R-01 moves under it (PORTER-2). */
  standing(entity: Entity): Entity {
    if (!this.riders.has(entity.id)) return entity;
    return { ...entity, position: this.position(entity), angle: (entity.angle ?? 0) + this.riderAngle(entity.id) * 180 / Math.PI };
  }

  angle(id: string): number {
    const offset = this.gripper.angle(id, this.heading);
    const value = this.signal(id);
    const mechanism = this.entities.get(id)?.mechanism;
    const step = typeof value === 'number' ? Math.round(value) : 1;
    if (mechanism?.type === 'lever') return offset + mechanism.detents[Math.min(mechanism.detents.length - 1, Math.max(0, step - 1))]!;
    if (mechanism?.type === 'crank') return offset + (step - 1) * 2 * Math.PI / (mechanism.perTurn ?? mechanism.stops);
    // A selector points its knob at the mark of its position, clockwise.
    if (mechanism?.type === 'selector') return offset - selectorAngle(mechanism.labels.length, Math.min(mechanism.labels.length, Math.max(1, step)) - 1);
    if (mechanism?.type === 'gear') {
      const input = this.inputValue(id, 'in');
      const turn = typeof input === 'number' ? positionAt(mechanism.positions ?? defaultPositions.turn, input)
        : mechanism.positions ? positionAt(mechanism.positions, 1) : 0;
      return offset + turn * Math.PI / 180;
    }
    return offset + (typeof value === 'number' ? value : 0);
  }

  /** Tilt of a gimbal mirror (radians) for the number reaching its `tilt` input, by its tilt positions. */
  tilt(id: string): number {
    const mechanism = this.entities.get(id)?.mechanism;
    return mechanism?.type === 'mirror' ? mirrorTilt(mechanism, this.inputValue(id, 'tilt')) : 0;
  }

  get carriedItem() {
    return this.inventory.values().next().value ?? null;
  }

  get carriedCount() {
    return this.inventory.size;
  }

  /** What R-01 carries that still has a use: not a system floppy it has taken in, where no console reads floppies (REJEU-2). */
  get cargoCount() {
    if (this.consoles.any) return this.inventory.size;
    return [...this.inventory].filter(id => !this.isDisk(id) || this.photoDisk(id) !== undefined).length;
  }

  /**
   * Whether a robot capability can be used now: level settings, then campaign, then the engine
   * default; `disk` ones once installed (docs/30-parametres-niveau.md § 3 bis). Every action that
   * needs one is refused here, whatever its entry point.
   */
  can(id: CapabilityId): boolean {
    return this.capabilities.can(id);
  }

  /**
   * `ready`, `locked` (its floppy is not installed yet), `off` (forbidden in this room),
   * `suspended` (switched off by a reaction) or `faulty` (ADR 0087).
   */
  capability(id: CapabilityId): CapabilityStatus {
    return this.capabilities.status(id);
  }

  /** Capabilities installed by floppy so far (this visit). */
  get installed(): readonly CapabilityId[] {
    return [...this.acquired];
  }

  visible(entity: Entity) {
    // A backstage logic block computes but is never there for the player.
    if (entity.backstage) return false;
    // A hidden marking is only painted while revealed (robot lamp or its light).
    if (entity.mechanism?.type === 'decal') return this.active(entity.id);
    return entity.mechanism?.type !== 'item' || (
      !this.inventory.has(entity.id) && !this.away.has(entity.id) && this.consoles.holding(entity.id) === undefined &&
      this.slides.holding(entity.id) === undefined &&
      !this.sockets.get(entity.id)?.some(socket => this.active(socket.id))
    );
  }

  signalValue(id: string): Signal | undefined {
    return this.signals.get(id);
  }

  private signal(id: string): Signal {
    return this.signals.get(id) ?? false;
  }

  /** Beam segments as [start, end] pairs (view, tests). */
  get beams() {
    return this.optics.segments.map(segment => [segment.start, segment.end] as const);
  }

  /** Colour of each beam segment, 0..1 per channel. */
  get beamColors() {
    return this.optics.segments.map(segment => segment.rgb);
  }

  /** The full optical result: segments, lit receivers and how each path ended. */
  get opticalResult(): OpticalResult {
    return this.optics;
  }

  /**
   * Test tool of the Studio: holds the signal of `id` at `value` whatever its inputs say
   * (undefined releases it). Never saved nor replayed; the Studio marks forced signals.
   */
  force(id: string, value: Signal | undefined) {
    if (!this.entities.get(id)?.mechanism) return false;
    if (value === undefined) this.forced.delete(id);
    else this.forced.set(id, value);
    this.forcedChanged = true;
    this.commitOutputs([], true);
    this.changes++;
    return true;
  }

  get forcedSignals(): ReadonlyMap<string, Signal> {
    return this.forced;
  }

  /** Test tool of the Lab: R-01 stands at `position` now, still; false where it does not fit. */
  testPlace(position: Position, heading: number) {
    if (!this.canSpawn(position)) return false;
    this.sinking = this.spin = undefined;
    this.putBack({ position: [...position], heading });
    // A level without a pit keeps no safe place (its snapshot would not be read back).
    if (this.pits.length) this.safe = this.safeNow = { position: [...position], heading };
    return true;
  }

  /** Seconds played, for the test tools of the Lab. */
  get playedTime() { return this.time; }

  /** Test tool of the Lab: every capability and mode the level gives sooner or later, given now. */
  testUnlock() {
    for (const { id, status } of this.capabilities.views()) {
      if (status === 'off' || status === 'ready') continue;
      this.changeCapability('enable', id);
      this.changeCapability('grant', id);
    }
    for (const mode of [...this.lockedModes]) this.lockMode(mode, false);
  }

  private refreshSignals() {
    // Forced signals take the place of an output: the graph then never computes that entity.
    const outputs = this.forced.size ? new Map([...this.outputs, ...this.forced]) : this.outputs;
    return this.refreshFrom(outputs);
  }

  private refreshFrom(outputs: ReadonlyMap<string, Signal>) {
    // The receivers a laser shot has just lit stay so for a moment (docs/165).
    const shot = this.lasers?.lit;
    const direct = this.graph.evaluate(outputs, shot?.size ? new Set(shot.keys()) : NO_RECEIVERS);
    if (!this.optical) {
      // Nothing emits, bends or receives light here: the empty result made with the room stays
      // (the same object, so the view does not rebuild its beams when a block moves).
      this.signals = direct;
      return;
    }
    // Validation excludes immediate feedback from detectors to optical controls.
    const scene = photo().opticalScene(this.bodies, id => {
      const value = direct.get(id);
      const offset = this.gripper.angle(id, this.heading);
      return offset ? Number(value ?? 0) + offset : value;
    }, entity => this.position(entity, direct), this.gripper.things, (id, port) => this.inputValue(id, port, direct), entity => this.blockAngle(entity));
    this.optics = photo().traceOptics(scene.elements, scene.sources);
    this.photoOptics = scene.elements.filter(element => ['mirror', 'lens', 'filter', 'splitter', 'prism'].includes(element.kind)) as typeof this.photoOptics;
    this.apertures = scene.elements.filter(element => element.kind === 'aperture') as typeof this.apertures;
    this.signals = !this.optics.receivers.size ? direct
      : this.graph.evaluate(outputs, shot?.size ? new Set([...this.optics.receivers, ...shot.keys()]) : this.optics.receivers);
  }

  /** Value reaching input `port` of entity `id` (a gimbal mirror's `tilt`). */
  inputValue(id: string, port: string, values: ReadonlyMap<string, Signal> = this.signals): Signal | undefined {
    const from = this.inputs.get(id)?.get(port);
    return from === undefined ? undefined : values.get(from);
  }

  /**
   * Where `entity` is at this tick. `out`, when given, receives the place and is returned: the
   * collision tests, run for every body at every tick, then allocate nothing (lot OP-4, docs/61).
   */
  position(entity: Entity, values: ReadonlyMap<string, Signal> = this.signals, out?: Position): Position {
    if (this.drawnBlocks) {
      // In R-01's hands, its boxes stop nothing: they are where `where` puts it.
      const whole = wholeOf(entity);
      if (whole !== entity) return partAt(entity as BlockPart, this.where(whole), this.blocks.angle(entity));
    }
    if (this.pivoting?.holds(entity.id)) {
      const [x, y, z] = turnedOf(entity) ? entity.position : this.pivoting.centre(entity);
      return place(out, x, y, z);
    }
    // Optical bench: an entity mounted on a carriage moves with its slider.
    if (entity.mount !== undefined && !this.gripper.position(entity, this.player, this.heading)) {
      const carrier = this.entities.get(entity.mount);
      if (carrier) {
        const moved = this.position(carrier, values);
        return place(out, entity.position[0] + moved[0] - carrier.position[0], entity.position[1] + moved[1] - carrier.position[1], entity.position[2] + moved[2] - carrier.position[2]);
      }
    }
    const under = this.riders.size ? this.riders.get(entity.id) : undefined;
    if (under !== undefined) {
      const base = this.entities.get(under)!;
      const at = this.position(base, values);
      const turn = this.riderAngle(entity.id), cos = Math.cos(turn), sin = Math.sin(turn);
      const dx = entity.position[0] - base.position[0], dz = entity.position[2] - base.position[2];
      return place(out, at[0] + dx * cos + dz * sin, at[1] + entity.position[1] - base.position[1], at[2] - dx * sin + dz * cos);
    }
    const chasing = entity.slime && this.slimes?.place(entity.id);
    if (chasing) return place(out, chasing[0], chasing[1], chasing[2]);
    const source = this.gripper.position(entity, this.player, this.heading) ?? this.blocks.position(entity) ?? entity.position;
    let x = source[0];
    let base = source[1];
    let z = source[2];
    const mechanism = entity.mechanism;
    if (!mechanism && this.animatedBodies.size) {
      // A solid moved by an animation: where its clips put it at this tick.
      const shift = this.animation!.offsets.get(entity.id);
      if (shift) return place(out, x + shift[0], base + shift[1], z + shift[2]);
    }
    // Placed on a moving platform and never taken since: where the platform took it.
    const rides = source === entity.position ? this.carriedBy.get(entity.id) : undefined;
    const ride = rides !== undefined ? this.animation?.offsets.get(rides) : undefined;
    if (ride) {
      x += ride[0];
      base += ride[1];
      z += ride[2];
    }
    // A wall of a cabin (lot ASC-1) rides its lift.
    const cabin = this.liftRiders.get(entity.id);
    if (cabin !== undefined) base += this.elevators.offsetOf(cabin) ?? 0;
    const y = mechanism?.type === 'elevator' ? base + (this.elevators.offset(entity) ?? 0) : base;
    // A hinged door turns about its hinge as drawn: its place stays the closed one (the view
    // turns it; its collision states are bodies of their own, content/door-swing.ts).
    if (mechanism?.type === 'door' && !mechanism.swing && values.get(entity.id) === true) {
      return place(out, x + mechanism.travel[0], y + mechanism.travel[1], z + mechanism.travel[2]);
    }
    if (mechanism?.type === 'slider') {
      // Share of its travel from its positions (signal graph), 0 when nothing drives it.
      const fraction = Math.max(0, Math.min(1, Number(values.get(entity.id) ?? 0)));
      return place(out, x + fraction * mechanism.travel[0], y + fraction * mechanism.travel[1], z + fraction * mechanism.travel[2]);
    }
    return place(out, x, y, z);
  }

  private collides(x: number, z: number, floor = this.player[1]) {
    for (const entity of this.layers.robot) if (this.hits(entity, x, z, floor)) return true;
    return false;
  }

  /** The solid a little ahead of the robot along (`dx`, `dz`), on a shock only (A9). */
  private obstacleAhead(dx: number, dz: number) {
    const x = this.player[0] + dx * BUMP_PROBE;
    const z = this.player[2] + dz * BUMP_PROBE;
    for (const entity of this.layers.robot) if (this.hits(entity, x, z, this.player[1])) return entity;
    return undefined;
  }

  /** Whether the robot standing at (`x`, `z`) with its feet at `floor` would be inside this body. */
  private hits(entity: Entity, x: number, z: number, floor: number) {
    // What R-01 drags goes with it (MAINS-5).
    if (!entity.solid || this.gripper.drag?.entity === entity || (this.within.size > 0 && this.within.has(entity))) return false;
    if (this.drawnBlocks) {
      const whole = wholeOf(entity);
      if (whole !== entity && (this.gripper.drag?.entity === whole || this.within.has(whole))) return false;
    }
    // Read at once and never kept: the place of a moving body is written in a scratch array.
    const at = this.where(entity, this.hitScratch);
    const size = entity.size;
    // Ledges up to a step are climbed (terrain), not walls.
    if (!(at[1] - size[1] / 2 < floor + this.body.height &&
      at[1] + size[1] / 2 > floor + (this.barred !== undefined && this.barred.has(entity) ? 0 : STEP_HEIGHT) + 1e-9)) return false;
    // A block to push meets the hull turned with the robot, and its own turn (ADR 0151).
    if (entity.mechanism?.type === 'push-block') {
      return this.touches(entity, at, x, z, floor);
    }
    const { radius } = this.size;
    if (!(Math.abs(x - at[0]) < radius + size[0] / 2 && Math.abs(z - at[2]) < radius + size[2] / 2)) return false;
    // Overhead (the frame of a duct's mouth), the hull lying on a ramp is lower down the slope: coming
    // back down fast, R-01 wedged its rear under the frame its front was clear of (greg 2027-01-01).
    if (this.lying) {
      const ramp = this.contact.entity!;
      const lower = this.player[1] - rampUnder(ramp, this.where(ramp), x, z, radius, at, size);
      if (lower > 0 && at[1] - size[1] / 2 >= floor - lower + this.body.height) return false;
    }
    // One that an animation turns: its cells cover it from a little too far, its box itself decides.
    const turned = this.pivoting && turnedOf(entity);
    return !turned || this.meetsTurned(turned, this.barred?.has(entity) === true, x, z, floor);
  }

  /** The same, for a box an animation turns, at its exact angle. */
  private meetsTurned(box: TurnedBox, barred: boolean, x: number, z: number, floor: number) {
    const { radius } = this.size;
    // Its leaning face is ground, as a ramp: no wall as long as the next step gets on it.
    if (box.lean && !barred && box.top(x, z) <= floor + STEP_HEIGHT + 1e-9) return false;
    const low = floor + (barred ? 0 : STEP_HEIGHT), high = floor + this.body.height;
    return box.meets(x, (low + high) / 2, z, radius, (high - low) / 2, radius);
  }

  /** Whether R-01's hull, its feet at `floor`, is in this block; `touch`: how (a block of several boxes: only those at its height). */
  private touches(block: Entity, at: Position, x: number, z: number, floor: number, touch?: BoxContact) {
    const { radius } = this.size;
    return this.blocks.contact(block, at, this.blocks.angle(block), x, z, radius, radius, this.heading,
      floor + (this.barred !== undefined && this.barred.has(block) ? 0 : STEP_HEIGHT), floor + this.body.height, touch);
  }

  /**
   * Elevators move before the robot: a rider is carried by the terrain rule (each tick's rise is
   * below a step). A platform never moves into the robot or a solid, and a ride that would push
   * the robot into the ceiling is refused.
   */
  /** The robot over a lift's platform, and the platform's top and bottom heights. */
  private liftFootprint(entity: Entity) {
    const [cx, cy, cz] = this.position(entity);
    return {
      over: Math.abs(this.player[0] - cx) < entity.size[0] / 2 + this.size.radius &&
        Math.abs(this.player[2] - cz) < entity.size[2] / 2 + this.size.radius,
      top: cy + entity.size[1] / 2,
      bottom: cy - entity.size[1] / 2,
    };
  }

  /** The auto lift with floors that the robot stands on (lot ESC-3), or undefined. */
  private ridden() {
    return this.room.entities.find(entity => {
      const config = entity.mechanism?.type === 'elevator' ? entity.mechanism : undefined;
      if (!config || config.mode !== 'auto' || this.elevators.points(entity).length < 2) return false;
      const { over, top } = this.liftFootprint(entity);
      return over && Math.abs(this.player[1] - top) < 0.02;
    });
  }

  /**
   * The floor panel shown while the robot rides an auto lift (lot ESC-3): one button per stop, in
   * order from the bottom, the floors of the decor that it never reaches greyed after them.
   */
  get liftPanel(): LiftPanel | undefined {
    const entity = this.ridden();
    if (entity?.mechanism?.type !== 'elevator') return undefined;
    const points = this.elevators.points(entity);
    const state = this.elevators.state[entity.id];
    const offset = this.elevators.offset(entity) ?? 0;
    const labels = entity.mechanism.labels ?? [];
    return {
      entity: entity.id,
      floors: points.map((point, index) => ({
        label: labels[index] ?? (index === 0 ? 'Bas' : index === points.length - 1 ? 'Haut' : `Arrêt ${index}`),
        here: Math.abs(point - offset) < 0.02,
        goal: state?.goal !== undefined && Math.abs(state.goal - point) < 1e-6,
      })),
      fake: [...(entity.mechanism.fake ?? [])],
    };
  }

  /** A landing button pressed (its signal rising) calls its lift to its floor (lot ESC-4). */
  private answerLiftCalls() {
    for (const [button, call] of this.liftCalls) {
      const on = this.signals.get(button) === true;
      // Read first after a start or a restore: a button already lit is not a new call.
      if (on && call.last === false) {
        const entity = this.room.entities.find(item => item.id === call.lift);
        const point = entity ? this.elevators.points(entity)[call.stop] : undefined;
        if (point !== undefined) this.elevators.call(call.lift, point);
      }
      call.last = on;
    }
  }

  /**
   * R-01 riding a cabin with doors on its way (lot ASC-2, greg 2026-12-21: « une cinématique avec
   * la caméra derrière la tête du robot le temps que ça monte, et le robot tourné vers la porte »):
   * the lift, and the heading that faces the door it will open on (the floor called, else its own).
   */
  get liftRide(): { lift: string; facing: number } | undefined {
    for (const entity of this.room.entities) {
      const config = entity.mechanism?.type === 'elevator' ? entity.mechanism : undefined;
      if (!config?.landings?.length) continue;
      const state = this.elevators.state[entity.id];
      if (!state || (state.direction === 0 && state.goal === undefined)) continue;
      const { over, top } = this.liftFootprint(entity);
      if (!over || Math.abs(this.player[1] - top) > 0.05) continue;
      const points = this.elevators.points(entity);
      const stop = state.goal !== undefined ? points.findIndex(point => Math.abs(point - state.goal!) < 1e-6) : state.direction > 0 ? points.length - 1 : 0;
      const ids = config.landings[stop] ?? [];
      // The cabin's door on the side of that floor's landing door (a leaf of it: off its middle).
      const landing = this.entities.get(ids.find(id => id.startsWith('plan-door-')) ?? '');
      const own = ids.flatMap(id => (this.liftRiders.get(id) === entity.id ? [this.entities.get(id)!] : []));
      const away = (item: Entity) => (landing ? Math.hypot(item.position[0] - landing.position[0], item.position[2] - landing.position[2]) : 0);
      const door = own.sort((a, b) => away(a) - away(b))[0];
      if (!door) continue;
      const [cx, , cz] = this.position(entity);
      // Square to the wall of that door (ASC-3: its two leaves stand off the cabin's middle).
      const [dx, dz] = [door.position[0] - cx, door.position[2] - cz];
      const [nx, nz] = Math.abs(dx) / entity.size[0] > Math.abs(dz) / entity.size[2] ? [Math.sign(dx), 0] : [0, Math.sign(dz)];
      return { lift: entity.id, facing: Math.atan2(-nx, -nz) };
    }
    return undefined;
  }

  /** The solid walls of a lift's cabin (lot ASC-1). */
  private cabinOf(lift: Entity) {
    if (!this.liftRiders.size) return [];
    return this.movingBodies.filter(body => this.liftRiders.get(body.id) === lift.id);
  }

  /** The lifts, as the mobile robots use them (docs/232). */
  private courierLifts(): CourierLifts {
    const { elevators } = this;
    return {
      all: this.room.entities.filter(entity => entity.mechanism?.type === 'elevator' && entity.solid),
      points: lift => elevators.points(lift), offset: lift => elevators.offset(lift) ?? 0, idle: lift => elevators.idle(lift.id),
      call: (lift, offset) => elevators.call(lift.id, offset), cabin: lift => this.cabinOf(lift),
    };
  }

  private moveElevators(seconds: number) {
    if (this.liftCalls.size) this.answerLiftCalls();
    // Lot ASC-1: a landing's doors close as soon as the cabin is called away (refused while R-01 stands in them).
    const landings = this.elevators.landings();
    if (landings.length) this.commitOutputs(landings);
    const footprint = (entity: Entity) => this.liftFootprint(entity);
    const carried = new Map<string, Entity[]>(), robots = new Map<string, Entity[]>();
    let shifted = false;
    const moved = this.elevators.advance(seconds, {
      input: id => this.signals.get(this.liftInputs.get(id) ?? '') === true,
      rider: entity => {
        const { over, top } = footprint(entity);
        return over && Math.abs(this.player[1] - top) < 0.02;
      },
      blocked: (entity, offset) => {
        const current = this.elevators.offset(entity) ?? 0;
        const { over, top, bottom } = footprint(entity);
        const delta = offset - current;
        // Blocks resting on the platform ride with it: they move too, and must not hit anything.
        const cargo = this.blocks.cargo(entity, this.locate);
        // So do the mobile robots driven onto it; one half on it holds it.
        const drivers = this.couriers ? this.couriers.cargo(entity) : [];
        if (!drivers) return true;
        const riding = [entity, ...cargo, ...this.cabinOf(entity), ...drivers];
        const hits = (item: Entity) => {
          const [cx, cy, cz] = this.position(item);
          const moved = [cx, cy + delta, cz];
          return this.bodies.some(other => {
            if (!other.solid || riding.includes(wholeOf(other))) return false;
            const at = this.where(other);
            return [0, 1, 2].every(axis => Math.abs(moved[axis]! - at[axis]!) < (item.size[axis]! + other.size[axis]!) / 2 - 1e-6);
          });
        };
        // Never move through another solid (blocks, walls, other lifts); touching faces are fine.
        if (riding.some(hits)) return true;
        // Nor carry a block into the robot.
        if ([...cargo, ...drivers].some(block => {
          const [bx, by, bz] = this.position(block);
          return Math.abs(this.player[0] - bx) < block.size[0] / 2 + this.size.radius &&
            Math.abs(this.player[2] - bz) < block.size[2] / 2 + this.size.radius &&
            by + delta - block.size[1] / 2 < this.player[1] + this.body.height && by + delta + block.size[1] / 2 > this.player[1] + 1e-6;
        })) return true;
        carried.set(entity.id, cargo);
        robots.set(entity.id, drivers);
        // Coming down onto the robot, or rising under it while something blocks its head.
        if (over && delta < 0 && bottom + delta < this.player[1] + this.body.height && top > this.player[1] + STEP_HEIGHT) return true;
        if (over && delta > 0 && Math.abs(this.player[1] - top) < 0.02) {
          this.player[1] += delta;
          const stuck = this.collides(this.player[0], this.player[2]);
          this.player[1] -= delta;
          if (stuck) return true;
        }
        return false;
      },
      // Its doors, not its lamps: a lamp stays lit while the cabin waits doors shut (ASC-3).
      shut: entity => entity.mechanism?.type !== 'elevator' || !(entity.mechanism.landings ?? []).some(ids => ids.some(id => this.outputs.get(id) === true && this.entities.get(id)?.mechanism?.type !== 'lamp')),
      moved: (entity, delta) => {
        const cargo = carried.get(entity.id) ?? [];
        this.couriers?.lifted(robots.get(entity.id) ?? [], delta);
        if (!cargo.length) return;
        this.blocks.raise(cargo, delta, this.locate);
        shifted = true;
      },
    });
    if (shifted) this.commitOutputs(this.blocks.signals(), true);
    // ASC-2: on its way, R-01 turns to face the door it will leave by.
    const ride = this.liftRiders.size ? this.liftRide : undefined;
    if (ride) {
      const gap = Math.atan2(Math.sin(ride.facing - this.heading), Math.cos(ride.facing - this.heading));
      const step = Math.sign(gap) * Math.min(Math.abs(gap), 2.5 * seconds);
      if (step) {
        this.heading = Math.atan2(Math.sin(this.heading + step), Math.cos(this.heading + step));
        this.changes++;
      }
    }
    if (moved) {
      this.commitOutputs([...this.elevators.atTop(), ...this.elevators.landings()], true);
      this.changes++;
    }
  }

  /** Robot standing on the top face of `entity` (its footprint under the robot, feet on its top). */
  private ridesOn(entity: Entity) {
    const [cx, cy, cz] = this.position(entity);
    return this.fall === 0 && Math.abs(this.player[1] - (cy + entity.size[1] / 2)) < 0.02 &&
      Math.abs(this.player[0] - cx) < entity.size[0] / 2 + this.size.radius && Math.abs(this.player[2] - cz) < entity.size[2] / 2 + this.size.radius;
  }

  /**
   * Moving platforms on command (v93, lot P-2): towards their last point while their signal is
   * on (`signal`) or while R-01 stands on them (`auto`, which waits `dwell` before coming back).
   */
  private steerRoutes(seconds: number) {
    for (const entity of this.routes) {
      const route = entity.route!;
      let forward: boolean;
      if (route.mode === 'signal') forward = this.signals.get(route.on ?? '') === true;
      else {
        const riding = this.animatedBodies.get(entity.id)?.some(body => this.ridesOn(body)) ?? false;
        const left = riding ? route.dwell : Math.max(0, (this.routeWaits.get(entity.id) ?? 0) - seconds);
        this.routeWaits.set(entity.id, left);
        forward = riding || left > 0;
      }
      this.animation?.follow(routeClipId(entity.id), forward);
    }
  }

  /**
   * Trap platforms (v97, lot P-3, greg answer 133): one that R-01 stood on for `after` seconds
   * shakes and falls, then comes back by itself `back` seconds later; one on a signal falls away
   * while its signal is on. Their clip is played forward to fall, backward to come back.
   */
  private steerTraps(seconds: number) {
    for (const entity of this.traps) {
      const trap = entity.trap!;
      let clock = this.trapClocks.get(entity.id);
      if (!clock) this.trapClocks.set(entity.id, clock = { down: false, seconds: 0 });
      // On a signal it falls away (`signal`), or rises into place (`appear`, its clip forward).
      if (trap.kind !== 'collapse') clock.down = this.signals.get(trap.on ?? '') === true;
      else if (!clock.down) {
        const riding = this.animatedBodies.get(entity.id)?.some(body => this.ridesOn(body)) ?? false;
        clock.seconds = riding ? clock.seconds + seconds : 0;
        if (clock.seconds >= trap.after - 1e-9) {
          clock.down = true;
          clock.seconds = 0;
        }
      } else {
        clock.seconds += seconds;
        if (clock.seconds >= TRAP_SHAKE + TRAP_DROP + trap.back - 1e-9) {
          clock.down = false;
          clock.seconds = 0;
        }
      }
      this.animation?.follow(trapClipId(entity.id), clock.down);
    }
  }

  /**
   * A springboard (lot P-4, greg answer 134): R-01 standing on its top is thrown up its `height`,
   * as a jump of that height (gravity does the rest; a ceiling stops it). It keeps the speed it
   * drives at: driving on during the flight carries it forward, off the board.
   */
  private spring() {
    if (this.fall !== 0) return;
    const board = this.contact.entity;
    const height = board?.spring?.height ?? this.springs.find(entity => this.ridesOn(entity))?.spring?.height;
    if (height === undefined) return;
    this.fall = Math.sqrt(2 * GRAVITY * height);
    this.springThrows++;
    this.moving = true;
    this.changes++;
  }

  /** R-01 landed in a hole into the dark (lot P-3): its centre over it, its tracks on its floor. */
  /** What a fall into this pit does: its own rule (PLATEFORMES-1), else the level's. */
  private pitRule(pit: Entity) {
    return (pit.mechanism?.type === 'zone' ? pit.mechanism.fall : undefined) ?? this.room.settings?.fall;
  }

  private inPit(pit: Entity) {
    const [x, y, z] = this.player;
    const [px, py, pz] = pit.position;
    // A hole that disconnects (PLATEFORMES-1, note 40 of greg) takes R-01 as soon as a track touches it.
    const touch = this.pitRule(pit) === 'disconnect' ? this.size.radius * PIT_CONTACT : 0;
    return this.fall === 0 && Math.abs(y - (py - pit.size[1] / 2)) <= 0.03 && Math.abs(x - px) <= pit.size[0] / 2 + touch && Math.abs(z - pz) <= pit.size[2] / 2 + touch;
  }

  /**
   * Firm ground under R-01, kept at each half second of the level's clock as the place a fall
   * sends it back to: not a trap, a moving platform or what one carries, not a pit, not at an
   * edge, not in the air. Only in a level with a pit (the others save nothing more).
   */
  private keepSafe(seconds: number) {
    if (Math.floor((this.time + seconds) * 2) === Math.floor(this.time * 2)) return;
    const support = this.contact.entity;
    const firm = this.fall === 0 && this.teeter === 0 && this.tip === undefined
      && (support === undefined || (support.trap === undefined && support.route === undefined && !this.carriedBy.has(support.id) && support.mechanism?.type !== 'push-block' && support.mechanism?.type !== 'elevator'))
      && !this.pits.some(pit => this.inPit(pit));
    if (!firm) return;
    this.safe = this.safeNow;
    this.safeNow = { position: [...this.player], heading: this.heading };
    this.safe ??= this.safeNow;
  }

  /** R-01 is put back at `place`, still, on whatever ground is there. */
  private putBack(place: { position: Position; heading: number }) {
    [this.player[0], this.player[1], this.player[2]] = place.position;
    this.heading = place.heading;
    this.traction.restore({ speed: 0, angularSpeed: 0 });
    this.fall = 0;
    this.teeter = 0;
    this.tip = undefined;
    this.touch();
    this.changes++;
  }

  /** How the level has R-01 drive in its form (docs/238 § 4); undefined: as always. */
  private get tuned() {
    const drive = this.room.settings?.robotDrive, { mode } = this.body;
    if (!drive) return undefined;
    if (this.tuning?.drive !== drive || this.tuning.mode !== mode) {
      const shares = driveShares(drive, mode), usual = ROBOT_MODES[mode].drive;
      this.tuning = { drive, mode, shares, profile: { ...usual, climb: usual.climb * shares.climb, boost: 1 + (usual.boost - 1) * shares.boost,
        grip: usual.grip * shares.grip, push: usual.push * shares.push, drift: shares.skid ? Math.min(1, usual.drift / shares.skid) : 1, spinOut: shares.skid ? usual.spinOut / shares.skid : Infinity } };
    }
    return this.tuning;
  }
  private tuning: { drive: RobotDrive; mode: RobotModeId; shares: Required<DriveShares>; profile: RobotDriveProfile } | undefined;

  /** What it drives with now: the usual figures while a cinematic drives it. */
  get driving(): RobotDriveProfile {
    const tuned = this.tuned;
    return tuned && !this.animation?.robotDrive() ? tuned.profile : ROBOT_MODES[this.body.mode].drive;
  }

  /** How high a jump of that power takes R-01 in this level, in its form (m). */
  jumpRise(power = 0) {
    return jumpHeight(power) * (this.tuned?.shares.jump ?? 1);
  }

  /** R-01's size in the level: its body, eyes, arm and speed at once. */
  private resize(scale?: number) {
    this.size = robotSize(scale);
    this.gripper.scale = this.size.scale;
    this.traction.top = this.size.speed;
  }

  /** Where the level turns R-01 at its start (radians). */
  private get startHeading() {
    return (this.room.spawnHeading ?? 0) * Math.PI / 180;
  }

  /**
   * Editor (greg 2026-12-22): R-01's battery, modes or straitjacket set in the Lab, the view kept
   * (paused, nothing simulated): it stands at once as the level will start it.
   */
  editRobot({ battery, settings, robotScale }: Pick<Room, 'battery' | 'settings' | 'robotScale'>) {
    Object.assign(this.room, { battery, settings, robotScale });
    this.resize(robotScale);
    this.jacket = settings?.trainee === true;
    this.lockedModes = new Set(settings?.robotModes?.locked);
    this.robotModes = openRobotModes(settings?.robotModes);
    this.body = new RobotBody(battery, this.size.scale);
    this.body.mode = startRobotMode(settings?.robotModes);
    this.body.head = ROBOT_MODES[this.body.mode].neck.rest;
    if (this.capsules.start) this.startInCapsule(this.capsules.start);
    this.changes++;
  }

  /**
   * Editor (lot BUGS-1): the start moved in the Lab, the view kept (paused, nothing simulated).
   * Without a start capsule R-01 stands at `spawn`; with one moved, turned or resized (same id),
   * it is docked in it again. False when the change needs a new world (another capsule).
   */
  editStart(spawn: Position, capsule?: Entity, heading = 0) {
    if (capsule) {
      if (this.capsules.start?.id !== capsule.id || !this.capsules.replace(capsule)) return false;
      const [x, y, z] = capsuleDock(capsule);
      this.putBack({ position: [x, y, z], heading: capsuleExitHeading(capsule) });
      return true;
    }
    if (this.capsules.start) return false;
    this.putBack({ position: spawn, heading: heading * Math.PI / 180 });
    return true;
  }

  /** « Déconnexion » (PL-21, lot P-3): R-01 starts again where the level began. */
  private disconnect() {
    this.putBack(this.start ?? { position: this.room.spawn, heading: this.startHeading });
    // Rebooted at the start: the head as it stands after a start.
    this.body.head = ROBOT_MODES[this.body.mode].neck.rest;
    this.disconnections++;
    this.stats.add('disconnections');
    this.disconnectedAt = this.time;
  }

  /**
   * R-01 standing in a checkpoint (lot P-3b): its middle, on the ground R-01 stands on,
   * facing the way R-01 faced when it came in, becomes the place a fall sends it back to.
   */
  private passCheckpoints() {
    if (this.fall !== 0) return;
    const [x, y, z] = this.player;
    for (const point of this.checkpoints) {
      const [px, py, pz] = point.position;
      if (Math.abs(x - px) > point.size[0] / 2 || Math.abs(z - pz) > point.size[2] / 2 || y < py - point.size[1] / 2 - 0.03 || y > py + point.size[1] / 2) continue;
      if (this.checkpoint && this.checkpoint.position[0] === px && this.checkpoint.position[2] === pz) return;
      this.checkpoint = { position: [px, y, pz], heading: this.heading };
      this.changes++;
      return;
    }
  }

  /**
   * R-01 goes into the pit (lot PF-2, docs/92, greg 2026-12-13): it really falls a few centimetres
   * below the black plane (the floor hides it), the camera kept over the hole, `fallHold` seconds
   * (0.8 by default), then the level's rule sends it on. 0: at once, as before.
   */
  private fallIn(pit: Entity) {
    // The pit's own time (answer 728) first, else the level's.
    const own = pit.mechanism?.type === 'zone' ? pit.mechanism.hold : undefined;
    const hold = own ?? this.room.settings?.fallHold ?? FALL_HOLD;
    if (hold <= 0) return this.fallen(pit);
    this.sinking = { at: [...this.player], floor: this.player[1], hold, time: 0, pit };
    // Disconnected, the head folds as it goes down (PLATEFORMES-1).
    if (this.pitRule(pit) === 'disconnect') this.body.head = ROBOT_MODES[this.body.mode].neck.min;
    this.moving = false;
    this.traction.restore({ speed: 0, angularSpeed: 0 });
    this.changes++;
  }

  private sink(seconds: number) {
    const sinking = this.sinking!;
    sinking.time += seconds;
    // Free fall, down to its full height (and a little) under the floor: out of sight, never in a floor below.
    const depth = Math.min(this.size.height + 0.07, 4.9 * sinking.time * sinking.time);
    this.player[1] = sinking.floor - depth;
    this.moving = false;
    this.changes++;
    if (sinking.time + 1e-9 < sinking.hold) return;
    this.sinking = undefined;
    this.fallen(sinking.pit);
  }

  /**
   * A fall into a pit (lot P-3, greg answers 131, 214): the level's rule says where R-01 goes on,
   * the last checkpoint it went through first, else the last safe place.
   */
  private fallen(pit?: Entity) {
    if ((pit ? this.pitRule(pit) : this.room.settings?.fall) === 'disconnect') return this.disconnect();
    this.putBack(this.checkpoint ?? this.safe ?? this.start ?? { position: this.room.spawn, heading: this.startHeading });
    this.safeNow = this.safe;
    this.falls++;
    this.stats.add('pit-falls');
  }

  /** What the animation engine may ask of the world: signals, solids that move, the robot's real actions. */
  /** Slimes of the room (docs/147); undefined in a room without one. */
  slimes: Slimes | undefined;
  /** Mobile robots that go round what bars their way (ROBOTS-2, docs/217); only with one. */
  private detours: Detours | undefined;
  /** Mobile robots that follow R-01 or carry a crate (ROBOTS-3, docs/229); only with one. */
  private couriers: Couriers | undefined;
  /** Quadrupeds that mind R-01 (docs/201); undefined in a room without one. */
  companions: Companions | undefined;
  private readonly companionScratch: Position = [0, 0, 0];
  /** Pieces of the production lines (docs/161); undefined in a room without one. */
  parts: PartFlow | undefined;
  /** What slimes just did, for their sounds; the page takes them (SLIME-2). */
  readonly slimeCues: { readonly entity: string; readonly event: SlimeEvent }[] = [];
  /** What counters just did, for their sounds; the page takes them (CLERK-1). */
  readonly clerkCues: { readonly entity: string; readonly event: keyof typeof CLERK_SOUNDS }[] = [];
  private clerkHost(): ClerkHost {
    return {
      player: this.player, out: this.out, hears: this.hears,
      input: (id, port) => this.inputValue(id, port),
      signal: id => this.signals.get(id),
      event: (entity, event) => {
        this.reactions?.clerk(entity, event);
        if ((event === 'arrives' || event === 'stamps' || event === 'denied') && this.clerkCues.length < MAX_KNOCKS) this.clerkCues.push({ entity, event });
      },
      say: text => this.announce(text, CLERK_REFUSAL_SECONDS),
    };
  }
  /** What a counter is doing and what its display says; undefined for anything else. */
  clerk(id: string) {
    return this.clerks.show(id);
  }
  /** What Z-PETs just started to do, for their voice; undefined: it goes quiet. The page takes them. */
  readonly zPetCues: { readonly entity: string; readonly gesture: ZPetGesture | undefined }[] = [];
  private zPetHost(): ZPetHost {
    return {
      player: this.player, out: this.out, hears: this.hears,
      input: (id, port) => this.inputValue(id, port),
      position: id => this.position(this.entities.get(id)!),
      event: (entity, event) => this.reactions?.zPet(entity, event),
      // Only what it does last is heard: a reaction may have changed its mind at once.
      sound: (entity, gesture) => {
        const before = this.zPetCues.findIndex(cue => cue.entity === entity);
        if (before >= 0) this.zPetCues.splice(before, 1);
        this.zPetCues.push({ entity, gesture });
      },
    };
  }
  /** What a Z-PET is doing; undefined for anything else. */
  zPet(id: string) {
    return this.zPets.show(id);
  }
  /** The robots whose modes have a speed or a way of their own, before their clips go on (docs/238 § 4). */
  private stepModes(seconds: number) {
    for (const { entity, tours } of this.paced) {
      const id = routeClipId(entity.id), speed = this.paceOf(entity), clip = this.animation!.route(id);
      this.animation!.pace(id, speed);
      if (!clip || !tours.length) continue;
      const loops = Math.floor(clip.head / clip.duration) * clip.duration;
      const mode = modeNow(this.room, entity, this.signals.get(entity.modes!));
      const next = nextTour(tours, mode, clip.head - loops, seconds * speed, entity.route!.dwell);
      if (next !== undefined) this.animation!.stray(id, undefined, loops + next);
    }
  }

  private moveHost(animation: AnimationEngine): OwnMovesHost {
    const seconds = () => this.seconds;
    return {
      room: this.room, animation, companions: this.companions, slimes: this.slimes, get seconds() { return seconds(); },
      clerk: id => this.clerks.show(id), zPet: id => this.zPets.show(id), traits: entity => this.traits(entity),
      locate: entity => this.slimes?.actor(entity.id)?.at ?? this.position(entity),
      gesture: ({ id }, gesture) => (this.companions?.order(id, gesture as CompanionGesture, this.ownMoves?.lasts(id, gesture)) ?? false) || this.clerks.order(id, { gesture: gesture as ClerkGesture }) || this.zPets.order(id, { gesture: gesture as ZPetGesture }),
    };
  }

  /** The life left of the characters that show it, 0 to 1, as long as R-01 has its laser; those out of action show none. */
  get lives(): ReadonlyMap<string, number> | undefined {
    if (!this.lasers || !this.can('laser')) return undefined;
    return this.lasers.lives(this.room, entity => modeNow(this.room, entity, entity.modes && this.signals.get(entity.modes)), id => this.slimes?.actor(id)?.order === 'asleep');
  }

  /** What a character has of its own in the mode it is in (docs/238 § 4). */
  private traits(entity: Entity) {
    const mode = entity.modeTraits && modeNow(this.room, entity, this.signals.get(entity.modes!));
    return mode === undefined ? undefined : entity.modeTraits![mode];
  }

  /** Times its own speed; 0: it stays where it is. */
  private paceOf(entity: Entity) { const traits = this.traits(entity); return traits?.out ? 0 : traits?.speed ?? 1; }
  /** Beaten, broken down or asleep in the mode it is in (docs/238 § 7). */
  private readonly out = (entity: Entity) => this.traits(entity)?.out !== undefined;
  /** When R-01 last made a noise (world s): the boost, a hard landing, a shock (docs/238 § 8). */
  private noise = -Infinity;
  /** Whether a character that hears was near enough of it. */
  private readonly hears = ({ hears }: Entity, at: readonly number[]) => {
    const since = this.seconds - this.noise;
    return hears !== undefined && since >= 0 && since < NOISE_SECONDS && Math.hypot(this.player[0] - at[0]!, this.player[2] - at[2]!) < hears && Math.abs(this.player[1] - at[1]!) < NOISE_HEIGHT;
  };

  private slimeHost(): SlimeHost {
    const body = this.body;
    return {
      layers: this.layers, player: this.player, playerRadius: this.size.radius, holes: this.pits, hears: this.hears,
      playerHeight: () => body.height,
      locate: entity => this.where(entity, this.slimeScratch), traits: entity => this.traits(entity),
      event: (entity, event) => {
        this.reactions?.slime(entity, event);
        if (this.slimeCues.length < MAX_KNOCKS) this.slimeCues.push({ entity, event });
      },
      clear: (from, to, ignored) => this.obstruction(from, to, 0, ignored) >= 1,
      shoot: (shooter, from, direction) => this.shootLaser({ shooter, from, direction })?.ends.some(end => end.robot) ?? false,
      struck: (damage, side) => {
        if (this.failure !== undefined || this.won || this.body.empty) return;
        const hurt = this.body.hurt(damage / 100);
        if (this.body.empty) {
          this.body.lamp = false;
          this.traction.stop();
        } else if (side && this.traction.jolt(ROBOT_MODES[this.body.mode].drive, side)) this.controlLosses++;
        else if (!hurt) return;
        this.changes++;
      },
    };
  }
  private readonly slimeScratch: Position = [0, 0, 0];

  /** Laser shots (docs/165); undefined while their code is not loaded, in a level without any. */
  lasers: Lasers | undefined;
  /** Someone may shoot here, R-01 (now or once it gets its laser) or a slime: the shots are worth preparing. */
  get shoots() {
    return Boolean(this.lasers && (this.capabilities.status('laser') !== 'off' || this.slimes?.armed));
  }
  private laserHost(): LaserHost {
    return {
      bodies: this.bodies, opaque: this.layers.opaque,
      signal: id => {
        const value = this.signals.get(id);
        const offset = this.gripper.angle(id, this.heading);
        return offset ? Number(value ?? 0) + offset : value;
      },
      position: entity => this.position(entity),
      held: () => this.gripper.things,
      input: (id, port) => this.inputValue(id, port),
      turn: entity => this.blockAngle(entity),
      robot: () => {
        const { height } = this.body;
        const width = this.size.radius * 2;
        return { centre: [this.player[0], this.player[1] + height / 2, this.player[2]], size: [width, height, width] };
      },
    };
  }

  /**
   * Fires a laser, whoever does (R-01, an object of the room): its receivers light up, what it
   * stops on tells the reactions (« reçoit un tir laser »). The result says what it met.
   */
  shootLaser(order: LaserOrder) {
    const lasers = this.lasers;
    if (!lasers) return undefined;
    const lit = lasers.lit.size;
    const shot = lasers.fire(order);
    this.changes++;
    for (const { entity, at } of shot.ends) if (entity !== undefined) this.takeShot(entity, at);
    if (lasers.lit.size > lit) this.relight();
    return shot;
  }

  /** A shot stops on an object: its weak points and what it can take say what it is told (docs/238 § 7). `at` unknown: on a weak point. */
  takeShot(id: string, at?: readonly [number, number, number]) {
    const entity = this.entities.get(id), traits = entity && this.traits(entity), armor = traits?.armor ?? entity?.armor;
    if (!entity || !armor || !this.lasers || traits?.out) return this.reactions?.shot(id);
    const slime = this.slimes?.actor(id), yaw = slime?.yaw ?? frontYaw(entity) + (this.animation?.turn(id) ?? 0);
    const done = this.lasers.blow(id, armor, at && family('laser').sideOf(slime?.at ?? this.position(entity), entity.size, yaw, at));
    this.reactions?.shot(id, done === 'parried' ? done : 'hit');
    if (done === 'blow') this.reactions?.shot(id);
  }

  /** R-01 runs into a quadruped, losing `force` m/s against it (docs/238 § 9). */
  knock(entity: Entity, force: number) {
    this.companions?.knocked(entity.id, force, frontYaw(entity) + (this.animation?.turn(entity.id) ?? 0), gesture => this.ownMoves?.lasts(entity.id, gesture));
  }

  /** R-01 fires from the side of its head at what is in the centre of the player's view. */
  private fireLaser(at: readonly [number, number, number]) {
    if (!this.lasers || !this.can('laser') || this.lasers.wait > 0 || !at.every(Number.isFinite)) return false;
    const [yaw, pitch, roll] = this.body.aim;
    const sight = robotSight(this, { height: this.body.head, yaw, pitch, roll });
    const shot = family('laser').headShot(sight, at, this.size.scale, (from, to) => this.obstruction(from, to) >= 1);
    if (shot === 'behind') return shot;
    this.lasers.wait = family('laser').LASER.cooldown;
    this.shootLaser(shot);
    this.stats.add('laser-shots');
    return true;
  }

  /** Receivers lit by a shot, or dark again: the signals are read once more. */
  private relight() {
    this.forcedChanged = true;
    this.commitOutputs([], true);
  }

  private stepLasers(lasers: Lasers) {
    const { drawn, relit } = lasers.step();
    if (relit) this.relight();
    if (drawn) this.changes++;
  }

  private animationHost(): AnimationHost {
    const seconds = () => this.time;
    const overlaps = (a: Position, sizeA: readonly number[], b: Position, sizeB: readonly number[]) =>
      Math.abs(a[0] - b[0]) < (sizeA[0]! + sizeB[0]!) / 2 - 1e-6 && Math.abs(a[1] - b[1]) < (sizeA[1]! + sizeB[1]!) / 2 - 1e-6 &&
      Math.abs(a[2] - b[2]) < (sizeA[2]! + sizeB[2]!) / 2 - 1e-6;
    // The bodies of a room never change: the blocks an animated solid may run into are listed once.
    const pushables = this.bodies.filter(body => body.mechanism?.type === 'push-block');
    return {
      get seconds() { return seconds(); },
      input: (entity, port) => this.inputValue(entity, port),
      signal: entity => this.signals.get(entity),
      output: entity => this.outputs.get(entity),
      commit: updates => this.commitOutputs(updates),
      blocked: (id, offset, turn) => {
        if (this.pivoting?.moves(id)) return this.turnTo(id, offset, turn, true);
        const bodies = this.animatedBodies.get(id);
        const current = this.animation?.offsets.get(id);
        if (!bodies || !current) return true;
        if (this.companions?.stays(id)) return true;
        // Called for every moving solid at every tick: nothing is allocated here beyond positions.
        const [sx, sy, sz] = current;
        let riding = false;
        for (const body of bodies) riding ||= this.ridesOn(body);
        const [px, py, pz] = this.player;
        current[0] = offset[0]; current[1] = offset[1]; current[2] = offset[2];
        let hit = false;
        if (riding) {
          // Carried along: the robot must be free of everything where the solid takes it.
          this.player[0] += offset[0] - sx;
          this.player[2] += offset[2] - sz;
          if (offset[1] > sy) this.player[1] += offset[1] - sy;
          hit = this.collides(this.player[0], this.player[2]);
          this.player[0] = px; this.player[1] = py; this.player[2] = pz;
        } else {
          // The robot stays where it is: only the solid that moves can come onto it.
          for (const body of bodies) hit ||= this.hits(body, px, pz, py);
        }
        if (hit) this.companions?.stopped(id);
        if (!hit && pushables.length) {
          for (const body of bodies) {
            if (!body.solid) continue;
            const place = this.position(body);
            for (const block of pushables) hit ||= overlaps(place, body.size, this.position(block), block.size) && !this.couriers?.bears(id, block.id);
          }
        }
        // The vehicles of a production line keep their distance: one waits behind the other.
        const mine = this.parts?.carries(id) ? this.entities.get(id) : undefined;
        if (!hit && mine) {
          const next = this.position(mine);
          for (const other of this.vehicles) {
            if (other === mine || !this.parts!.carries(other.id)) continue;
            const at = this.position(other);
            const before = Math.hypot(mine.position[0] + sx - at[0], mine.position[2] + sz - at[2]);
            hit ||= overlaps(next, mine.size, at, other.size) && Math.hypot(next[0] - at[0], next[2] - at[2]) < before;
          }
        }
        current[0] = sx; current[1] = sy; current[2] = sz;
        return hit;
      },
      shift: (id, offset, turn) => {
        if (this.pivoting?.moves(id)) { this.turnTo(id, offset, turn); return; }
        const bodies = this.animatedBodies.get(id);
        const current = this.animation?.offsets.get(id);
        if (!bodies || !current) return;
        if (bodies.some(body => this.ridesOn(body))) {
          this.player[0] += offset[0] - current[0];
          this.player[2] += offset[2] - current[2];
          if (offset[1] > current[1]) this.player[1] += offset[1] - current[1];
          this.moving = true;
        }
      },
      moved: () => {
        this.commitOutputs([], true);
        this.changes++;
      },
      robot: action => {
        switch (action.do) {
          case 'look': return this.perform({ type: 'aim', yaw: action.yaw * Math.PI / 180, pitch: action.pitch * Math.PI / 180, roll: 0 }) === true;
          case 'head': {
            let done = false;
            for (let step = 0; step < action.steps; step++) done = this.moveHead(action.direction === 'up' ? 1 : -1) || done;
            return done;
          }
          case 'jump': return this.jump(action.power);
          case 'lamp': return this.body.lamp === action.on || this.perform({ type: 'lamp' }) === true;
          case 'interact': {
            // An author's scene (MAINS-6) acts from where it was laid out, as before the arms had their reach.
            this.directed = true;
            this.interactCache = undefined;
            try { return this.interact(action.entity); } finally { this.directed = false; this.interactCache = undefined; }
          }
          // An author's gesture brings the arms out by itself (RIG-12).
          // It puts down what R-01 holds, whatever lies in front (one thing at a time, as when it was written).
          case 'grip': { if (this.can('gripper')) this.armsOut = true; const result = this.toggleGrip(this.gripper.held?.id); return result === 'picked' || result === 'placed'; }
          case 'straitjacket': this.wearJacket(action.on); return true;
          case 'jacket-tug': return this.jacketMove('tug', { ...(action.hard ? { hard: true } : {}), ...(action.entity && action.part ? { entity: action.entity, part: action.part } : {}) });
          case 'jacket-take': return this.jacketMove('take', { entity: action.entity, part: action.part });
          case 'jacket-drop': return this.jacketMove('drop', this.jacketBin(action.rest, action.into));
          case 'arms': return this.setArms(action.out);
          case 'carried': return this.carryTurn(action.heading, action.seconds, action.ease, action.about, action.centre);
          default: return false;
        }
      },
      robotPose: () => ({ position: this.player, heading: this.heading, turning: this.traction.state.angularSpeed }),
      locate: id => { const entity = this.entities.get(id); return entity && this.position(entity); },
    };
  }

  /**
   * Turns a solid, and what it carries, to where its clips want it (docs/224). R-01 standing on it goes
   * along, lying on it when it leans; crates too, and those in its way are pushed (ADR 0319). With
   * `trying`, all is put back: true when R-01, or a crate that cannot go, is in the way.
   */
  private turnTo(id: string, offset: Readonly<Position>, turn: SolidTurn | undefined, trying = false): boolean {
    const turning = this.pivoting!, engine = this.animation!, { blocks } = this;
    const boxes = turning.boxes(id), [px, py, pz] = this.player;
    const under = this.contact.entity && turnedOf(this.contact.entity);
    const riding = this.fall === 0 && boxes.some(box => box.lean ? box === under && Math.abs(box.top(px, pz) - py) < 0.02 : box.cells.some(cell => this.ridesOn(cell)));
    // What R-01 holds is not free to go; what it drags goes when R-01 does.
    const crates = this.pushables.length ? this.pushables.filter(block => !this.gripper.out(block) && (riding || this.gripper.drag?.entity !== block)) : this.pushables;
    const riders = crates.length ? turning.riders(id, blocks, crates, this.locate) : [];
    // A try needs the boxes alone, unless something rides them: its new place is asked of all bodies.
    let whole = !trying || riding || riders.length > 0;
    turning.set(id, offset, turn?.angles ?? ORIGIN, turn?.pivot, whole);
    const carried = riding ? turning.carry(id, this.player) : undefined;
    // The robot action « tourne avec ce qui le porte » (`carried`) turns it already: not twice.
    const follows = carried !== undefined && !this.spin;
    if (follows) [this.player[0], this.player[2]] = [carried.to[0], carried.to[2]];
    if (carried && carried.to[1] > py) this.player[1] = carried.to[1];
    const [x, y, z] = this.player;
    const meets = (block: Entity) => blocks.pieces(block).some(piece => {
      const at = this.position(piece), [w, h, d] = piece.size;
      return boxes.some(box => box.meets(at[0], at[1], at[2], w / 2, h / 2, d / 2, blocks.angle(block)));
    });
    let hit = false, pushed = false;
    if (riders.length || this.pushables.some(meets)) {
      if (!whole) turning.cover(id);
      whole = true;
      pushed = turning.sweep(id, riders, blocks, crates, this.locate);
      hit = !pushed || this.pushables.some(block => meets(block) || blocks.pieces(block).some(piece => this.hits(piece, x, z, y)));
    }
    if (!trying) {
      if (follows) {
        this.heading = Math.atan2(Math.sin(this.heading + carried.turn), Math.cos(this.heading + carried.turn));
        this.moving = true;
      }
      if (pushed) this.commitOutputs(blocks.signals(), true);
      return false;
    }
    hit ||= riding ? this.collides(x, z) : boxes.some(box => !box.cells.some(cell => this.within.has(cell)) && this.meetsTurned(box, this.barred !== undefined && box.cells.some(cell => this.barred!.has(cell)), x, z, y));
    if (pushed) blocks.revert();
    this.player[0] = px; this.player[1] = py; this.player[2] = pz;
    const now = engine.turns.get(id);
    turning.set(id, engine.offset(id), now?.angles ?? ORIGIN, now?.pivot, whole);
    return hit;
  }

  /** R-01 on a turntable goes round with it, its heading too, unless something is in its way. */
  private stepTurntables(seconds: number) {
    const table = this.turntables.find(entity => this.ridesOn(entity));
    if (!table) return;
    const [cx, , cz] = this.position(table);
    const [x, , z] = this.player;
    // Off the disc by the corner of its box: nothing holds R-01 there.
    if (Math.hypot(x - cx, z - cz) > table.size[0] / 2 + this.size.radius) return;
    const turn = table.spin! * Math.PI / 180 * seconds;
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    const to = [cx + (x - cx) * cos + (z - cz) * sin, cz - (x - cx) * sin + (z - cz) * cos] as const;
    if (!this.canStand(to[0], to[1])) return;
    this.player[0] = to[0];
    this.player[2] = to[1];
    this.heading = Math.atan2(Math.sin(this.heading + turn), Math.cos(this.heading + turn));
    this.moving = true;
  }

  /**
   * Belts run after the lifts and before the robot drives: what stands on a belt (robot, pushed
   * blocks, objects put down) is carried one step, unless something is in its way.
   */
  private moveConveyors(seconds: number) {
    let shifted = false;
    // Lot TAPIS-37b: where R-01 is carried this tick, to turn it with the belt round a corner.
    let carriedX = 0;
    let carriedZ = 0;
    const locate = (item: Entity) => this.position(item);
    const { outputs, ran } = this.conveyors.advance(seconds, {
      input: (id, port) => this.inputValue(id, port),
      near: (belt, distance) => {
        const [cx, cy, cz] = this.position(belt);
        const out = (value: number, centre: number, half: number) => Math.max(0, Math.abs(value - centre) - half);
        const [x, y, z] = this.player;
        return Math.hypot(out(x, cx, belt.size[0] / 2), out(y, cy, belt.size[1] / 2), out(z, cz, belt.size[2] / 2)) <= distance;
      },
      beyond: (belt, axis) => {
        const k = axis === 'x' ? 0 : 2;
        const out = this.player[k]! - this.position(belt)[k]!;
        return Math.abs(out) < belt.size[k]! / 2 + this.size.radius ? 0 : out > 0 ? 1 : -1;
      },
      carry: (belt, dx, dz) => {
        const [cx, cy, cz] = this.position(belt);
        const top = cy + belt.size[1] / 2;
        // A belt that turns (docs/223): `dx` is then how far its middle line ran.
        const turning = belt.shape === 'curve' ? curves.belt : undefined;
        const surface = turning ? (x: number, z: number) => turning.curveHeight(belt, [cx, cy, cz], x, z, 0, 0) : undefined;
        const over = (x: number, z: number) => (surface ? surface(x, z) !== undefined : Math.abs(x - cx) <= belt.size[0] / 2 && Math.abs(z - cz) <= belt.size[2] / 2);
        const ahead = (x: number, z: number, out = 0): readonly [number, number, number?] => (turning ? turning.curveStep(belt, [cx, cy, cz], x, z, dx, out) : [dx, dz]);
        let occupied = false;
        // On a sloped belt (ES-5, stairwell of the tank), at its height there: not on the roof of its duct, nor under it (CONDUITS-31).
        const bend = surface?.(this.player[0], this.player[2]);
        const on = bend !== undefined ? this.player[1] > bend - 0.02 && this.player[1] < bend + Math.max(0.07, 0.6 * this.size.radius + 0.02) : belt.slope && (belt.shape === 'stairs' || belt.shape === 'ramp')
          ? Math.abs(this.player[1] - (surfaceUnder(belt, [cx, cy, cz], this.player[0], this.player[2], this.size.radius) ?? Infinity)) <= Math.max(0.07, 0.6 * this.size.radius + 0.02)
          // Lot PF-6 (answer 704): still carried when the foot of the next, sloped piece lifts R-01 a little.
          // On that foot already, by as much as the steepest line (60 cm a metre) lifts its front.
          : this.player[1] > top - 0.02 && this.player[1] < top + (this.sloped ? Math.max(0.07, 0.6 * this.size.radius + 0.02) : 0.07);
        if (this.fall === 0 && on && over(this.player[0], this.player[2])) {
          occupied = true;
          // Too fast for the turn, R-01 slips outwards (a bank holds it).
          const [mx, mz] = ahead(this.player[0], this.player[2], turning && turning.slipSpeed(belt, dx / seconds) * seconds);
          if (mx !== 0 && this.canStand(this.player[0] + mx, this.player[2])) { this.player[0] += mx; this.moving = true; carriedX += mx; }
          if (mz !== 0 && this.canStand(this.player[0], this.player[2] + mz)) { this.player[2] += mz; this.moving = true; carriedZ += mz; }
        }
        const cargo = this.blocks.cargo(belt, locate);
        if (cargo.length || this.parts?.onBelt(belt.id)) occupied = true;
        // A block is not carried into the robot.
        const free = this.clearOfRobot;
        if (dx !== 0 || dz !== 0) for (const block of cargo) {
          const at = locate(block);
          const [mx, mz, turn] = ahead(at[0], at[2]);
          shifted = this.blocks.carry(block, mx, mz, locate, free, turn ?? 0, seconds) || shifted;
        }
        for (const item of this.grippables) {
          if (item.solid || this.gripper.things.includes(item) || this.gripper.flying(item) || !this.visible(item)) continue;
          const at = this.position(item);
          if (Math.abs(at[1] - item.size[1] / 2 - (surface ? surface(at[0], at[2]) ?? top : top)) > 0.03 || !over(at[0], at[2])) continue;
          occupied = true;
          if (dx === 0 && dz === 0) continue;
          const [mx, mz] = ahead(at[0], at[2]);
          const next: Position = [at[0] + mx, at[1], at[2] + mz];
          if (surface) next[1] = (surface(next[0], next[2]) ?? top) + item.size[1] / 2;
          // Past the end of the belt, the object rests on what is under it (the floor: 0).
          if (!over(next[0], next[2])) {
            let support = 0;
            for (const body of this.bodies) {
              if (!body.solid || body.id === item.id || body.id === belt.id) continue;
              const [bx, by, bz] = this.where(body);
              const bodyTop = by + body.size[1] / 2;
              if (Math.abs(next[0] - bx) < body.size[0] / 2 && Math.abs(next[2] - bz) < body.size[2] / 2 && bodyTop <= top + 1e-6 && bodyTop > support) support = bodyTop;
            }
            next[1] = support + item.size[1] / 2;
          }
          this.gripper.shift(item, next);
          shifted = true;
        }
        return occupied;
      },
    });
    if (shifted) this.commitOutputs(this.blocks.signals(), true);
    this.commitOutputs(outputs);
    if (ran) this.changes++;
    this.turnWithBelt(carriedX, carriedZ);
  }

  /**
   * How far what carries R-01 (a belt, a platform, a lift) took it this tick (x, z), apart from its
   * own way: counted in its slide, a belt pushed it a little faster at every tick (greg 2026-12-24).
   */
  private readonly borne: [number, number] = [0, 0];

  /** Way R-01 was carried the tick before (radians, as the heading), while a belt carries it. */
  private carriedWay: number | undefined;

  /**
   * Lot TAPIS-37b (greg 2026-12-20): a belt that turns turns R-01 with it. Its heading follows the
   * change of the way it is carried (round a corner of two belts: by 45° then 90°), never a
   * reversal (a belt run the other way does not spin it round).
   */
  private turnWithBelt(dx: number, dz: number) {
    if (Math.hypot(dx, dz) < 1e-4) {
      this.carriedWay = undefined;
      return;
    }
    const way = Math.atan2(-dx, -dz);
    const before = this.carriedWay;
    this.carriedWay = way;
    if (before === undefined) return;
    const delta = Math.atan2(Math.sin(way - before), Math.cos(way - before));
    if (Math.abs(delta) < 1e-3 || Math.abs(delta) > 2.1) return;
    const heading = this.heading;
    this.heading = Math.atan2(Math.sin(heading + delta), Math.cos(heading + delta));
    if (this.pushables.length && !this.turnClear()) this.heading = heading;
  }

  /** Cameras look after R-01 has moved: what each sees is this tick's picture (docs/engine/29). */
  private watch(seconds: number) {
    const body: Position = [this.player[0], this.player[1] + this.body.height / 2, this.player[2]];
    const eye: Position = [this.player[0], this.player[1] + this.size.eyeHeight, this.player[2]];
    // Its own sight, linked or not (lot CM-1: a camera alone still follows R-01 and darkens its cone).
    const { outputs, moved } = this.cameras.advance(seconds, id => this.cameraSees(id), {
      input: (id, port) => this.inputValue(id, port),
      position: entity => this.position(entity),
      targets: () => [body, eye],
      clear: (from, to, camera) => this.obstruction(from, to, 0, camera.id) >= 1,
    });
    this.commitOutputs(outputs);
    if (moved) this.changes++;
  }

  /** True while camera `id` sees R-01 (its own output, whether anything is linked to it or not). */
  cameraSees(id: string) {
    return this.outputs.get(id) === true;
  }

  /** World yaw and pitch of a surveillance camera's head (the view turns its model by them). */
  cameraPose(id: string) {
    return this.cameras.pose(id);
  }

  /** How far a printer's page is out, 0 to 1 (the view slides the sheet by it). */
  printProgress(id: string) {
    return this.printers.progress(id);
  }

  /** Printer that holds the sheet `id`, if any. */
  printerOf(sheet: string) {
    return this.printers.printerOf(sheet);
  }

  /** Whether a speaker plays its music now (MUSIQUE-1, docs/136). */
  musicOn(id: string) { return this.speakers.musicOn(id, this.inputValue(id, 'in')); }

  /** How far the player is for a music that follows (MUSIQUE-5, docs/243): its counter, else the objectives achieved. */
  musicStage({ follow, whole }: { readonly follow?: string | undefined; readonly whole?: true | undefined }) {
    if (follow !== undefined) return Number(this.reactions?.memory(follow) ?? 0);
    return this.objectivesProven + (whole ? this.elsewhere?.(this.room.id) ?? 0 : 0);
  }

  /** Which tracks of a music the level lets play now (MUSIQUE-7); undefined when none waits for a memory. */
  musicTracks({ tracks }: { readonly tracks: readonly { readonly flag?: string | undefined }[] }): readonly boolean[] | undefined {
    return tracks.some(track => track.flag !== undefined) ? tracks.map(({ flag }) => flag === undefined || this.reactions?.memory(flag) === true) : undefined;
  }

  /** Objectives of this level achieved so far. */
  get objectivesProven() { return this.objectiveCheck?.proven.length ?? 0; }

  /** Announcements being made by speakers, the latest first (the session shows the subtitle). */
  announcements() {
    if (!this.sayings.length) return this.speakers.current;
    // Messages of the reactions (docs/45) are said like an announcement, without a speaker.
    const said = this.sayings.map(item => ({ entity: { id: `message-${item.start}`, label: 'Message' }, message: item.text, tones: '', progress: Math.min(1, (this.time - item.start) / item.seconds), style: item.style }));
    return [...said.reverse(), ...this.speakers.current];
  }

  /** VALEURS-1: a text with the values the memories it names have now. */
  words(text: string): string { return this.reactions?.words(text) ?? text; }

  /** Countdowns shown to the player: counters of the level marked for the screen, while above zero. */
  countdowns(): readonly Countdown[] { return this.reactions?.countdowns() ?? []; }

  /** Speed of a conveyor belt now, in m/s (0 when stopped; the sound of its motor follows it, A5). */
  beltSpeed(id: string) {
    return this.conveyors.speed(id);
  }

  /** Distance run by a conveyor belt, in metres (the view scrolls its texture by it). */
  beltTravel(id: string) {
    return this.conveyors.travel(id);
  }

  /**
   * The robot drives at (`dx`, `dz`) into a pushable block (ADR 0151): when that block alone is in
   * the way, it moves as the quasi-static push of the robot's front gives (`PushBlocks.twist`):
   * along the heading when the front's friction holds it, sliding along the front otherwise, turning
   * when pushed off its centre. The friction of the floor and the robot's mode set the pace (ADR
   * 0132), the grip of the tracks on the floor what they can push. Returns the speed the robot then
   * drives at. Nothing runs while the robot drives freely: only a move into a block looks further.
   * Small blocks (PORTER-3) go together, side by side or one behind the other, while their masses
   * added stay within what the mode pushes; two big ones at once still stop the robot.
   */
  private pushPivot(dx: number, dz: number, speed: number, seconds: number) {
    const x = this.player[0] + dx * speed * seconds;
    const z = this.player[2] + dz * speed * seconds;
    const floor = this.player[1];
    let block: Entity | undefined;
    let beside: Entity[] | undefined;
    for (const entity of this.pushables) {
      if (!this.hits(entity, x, z, floor)) continue;
      // On a robot (docs/229): like a wall.
      if (this.blocks.seated.has(entity.id)) return speed;
      if (!block) block = entity;
      // Two blocks at once: only small ones go along with the first.
      else if (this.blocks.small(entity)) (beside ??= []).push(entity);
      else if (this.blocks.small(block)) { (beside ??= []).push(block); block = entity; }
      else return speed;
    }
    if (!block) return speed;
    const front = beside ? [block, ...beside] : [block];
    const ahead = this.blocks.ahead(front, dx * speed * seconds, dz * speed * seconds, this.locate);
    const extra = beside || ahead.length ? this.blocks.loadOf(beside ? [...beside, ...ahead] : ahead, this.locate) : 0;
    // A block with a physical mass (ADR 0132): too heavy for this mode it stays, heavy it goes slower;
    // on a slippery floor the tracks spin before they push their full load.
    const drive = this.driving;
    const share = this.blocks.dynamicCount
      ? this.blocks.effort(block, drive.push * Math.min(1, this.surface === NEUTRAL_SURFACE ? 1 : this.surface.grip * drive.grip), this.pushing?.block === block, this.locate, extra)
      : 1;
    if (share === 0) return 0;
    const pace = Math.min(speed, share === 1 ? PUSH_SPEED : PUSH_SPEED * share);
    this.traction.limit(pace);
    this.blocks.begin();
    for (const entity of front) this.pushOne(entity, dx, dz, pace, seconds, ahead.length > 0 || beside !== undefined);
    this.blocks.end();
    if (!this.pushedNow) return pace;
    if (!this.commitOutputs(this.blocks.signals(), true)) {
      this.blocks.revert();
      this.pushedNow = undefined;
      return 0;
    }
    this.pushed = true;
    this.changes++;
    return pace;
  }

  /** One block in front of R-01 going at `pace` (`pushPivot`), those in its way first (`chain`); `pushedNow`: the first that moved. */
  private pushOne(block: Entity, dx: number, dz: number, pace: number, seconds: number, chain: boolean) {
    const touch = this.meet;
    const at = this.position(block);
    // Where the front meets the block once it has moved at that pace.
    if (!this.touches(block, at, this.player[0] + dx * pace * seconds, this.player[2] + dz * pace * seconds, this.player[1], touch)) return;
    // Two faces flat together push through the point of their contact nearest the block's centre:
    // through the centre itself when it lies in front of the contact (a steady push, no turn).
    const tx = -touch.nz, tz = touch.nx;
    const along = Math.min(touch.t1, Math.max(touch.t0, at[0] * tx + at[2] * tz));
    const normal = touch.px * touch.nx + touch.pz * touch.nz;
    const twist = this.blocks.twist(block, this.locate, touch.nx * normal + tx * along, touch.nz * normal + tz * along, dx * pace, dz * pace, touch.nx, touch.nz);
    // Only what the front would sink into the block moves it: the robot ends the tick against it,
    // a hair away (CONTACT_GAP), whatever gap was left at the last tick.
    const into = (dx * touch.nx + dz * touch.nz) * pace * seconds;
    const scale = into > 1e-12 ? Math.min(1, (touch.depth + CONTACT_GAP) / into) : 1;
    const vx = twist.vx * scale, vz = twist.vz * scale, w = twist.w * scale;
    if (chain) this.blocks.shove(block, vx * seconds, vz * seconds, this.locate);
    const movedX = this.blocks.slide(block, 0, vx * seconds, this.locate, true);
    const movedZ = this.blocks.slide(block, 2, vz * seconds, this.locate, true);
    // The turn rate is about the vertical with x towards z; the block's yaw turns x towards −z.
    const turned = this.blocks.turn(block, -w * seconds, this.locate);
    if (movedX !== 0 || movedZ !== 0 || turned) this.pushedNow ??= { block, vx: movedX / seconds, vz: movedZ / seconds };
  }

  /** Blocks R-01's hull is in and that it is sliding out of: they do not hold it (PORTER-3). */
  private readonly within = new Set<Entity>();

  /**
   * R-01's hull may end up in a block: coming down off the edge of a low table, its corners are
   * still over it; folding, unfolding or a save may leave it there too. Every move was then refused
   * and it stayed stuck (greg 2026-12-25). It slides out by the nearest side; with no room there the
   * block goes, and with no room at all R-01 can still drive away.
   */
  private partHull(seconds: number) {
    for (const block of this.pushables) {
      if (!this.hits(block, this.player[0], this.player[2], this.player[1])) continue;
      const at = this.position(block);
      const touch = this.meet;
      if (!this.touches(block, at, this.player[0], this.player[2], this.player[1], touch)) continue;
      const out = Math.min(touch.depth + CONTACT_GAP, PART_SPEED * seconds);
      const { nx, nz } = touch;
      const free = out > touch.depth;
      this.within.add(block);
      const x = this.player[0] - nx * out, z = this.player[2] - nz * out;
      if (this.canStand(x, z) && this.loadClear(x, z)) {
        this.player[0] = x;
        this.player[2] = z;
        if (free) this.within.delete(block);
      } else {
        this.blocks.begin();
        this.blocks.shove(block, nx * out, nz * out, this.locate);
        this.blocks.slide(block, 0, nx * out, this.locate, true);
        this.blocks.slide(block, 2, nz * out, this.locate, true);
        this.blocks.end();
        if (!this.commitOutputs(this.blocks.signals(), true)) this.blocks.revert();
      }
      this.changes++;
    }
  }

  /** The speed R-01 drives at with a block in tow. */
  private haulPace(block: Entity, speed: number) {
    const pace = Math.min(speed, PUSH_SPEED * this.haulShare(block));
    this.traction.limit(pace);
    return pace;
  }

  /** Moves R-01's block by as much of (dx, dz) as both can go; R-01 follows by what is returned. */
  private haulBy(dx: number, dz: number, block: Entity, seconds: number): readonly [number, number] {
    const [mx, mz] = this.gripper.haul(this.blocks, this.locate, this.player, dx, dz, (x, z) => this.canStand(x, z));
    if (mx === 0 && mz === 0) return [0, 0];
    if (!this.commitOutputs(this.blocks.signals(), true)) {
      this.blocks.revert();
      return [0, 0];
    }
    this.pushed = true;
    this.pushedNow = { block, vx: mx / seconds, vz: mz / seconds };
    this.changes++;
    return [mx, mz];
  }

  /** Swings the block with R-01's turn, or refuses it. */
  private haulSwing(from: number, to: number) {
    if (!this.gripper.swing(this.blocks, this.locate, this.player, from, to)) return false;
    if (this.commitOutputs(this.blocks.signals(), true)) return true;
    this.blocks.revert();
    return false;
  }

  /**
   * A turn on the spot that swings the hull into a block shoves it out of the way; a block that
   * cannot go keeps the robot from turning (ADR 0151). Returns whether the turn may stand.
   */
  private turnClear() {
    for (const block of this.pushables) {
      const at = this.position(block);
      if (!this.hits(block, this.player[0], this.player[2], this.player[1])) continue;
      this.touches(block, at, this.player[0], this.player[2], this.player[1], this.meet);
      const depth = this.meet.depth + CONTACT_GAP;
      this.blocks.begin();
      this.blocks.shove(block, this.meet.nx * depth, this.meet.nz * depth, this.locate);
      this.blocks.slide(block, 0, this.meet.nx * depth, this.locate);
      this.blocks.slide(block, 2, this.meet.nz * depth, this.locate);
      this.blocks.end();
      if (this.hits(block, this.player[0], this.player[2], this.player[1]) || !this.commitOutputs(this.blocks.signals(), true)) {
        this.blocks.revert();
        return false;
      }
      this.changes++;
    }
    return true;
  }

  /** The farthest the robot gets towards `next` along `axis` while it pushes: up to the block. */
  private creep(axis: 0 | 2, next: number) {
    const from = this.player[axis];
    const stand = (value: number) => axis === 0 ? this.canStand(value, this.player[2]) : this.canStand(this.player[0], value);
    let free = from;
    for (let step = 0, blocked = next; step < 12; step++) {
      const middle = (free + blocked) / 2;
      if (stand(middle)) free = middle; else blocked = middle;
    }
    return free === from ? undefined : free;
  }

  /** Whether a box is clear of the robot: a block is never carried, slid or dropped into it. */
  private readonly clearOfRobot = (at: Position, size: Position, block?: Entity) => block && this.blocks.drawn(block) ? this.clearOfHull(block, at, this.blocks.angle(block)) : !(Math.abs(this.player[0] - at[0]) < size[0] / 2 + this.size.radius &&
    Math.abs(this.player[2] - at[2]) < size[2] / 2 + this.size.radius &&
    at[1] - size[1] / 2 < this.player[1] + this.body.height && at[1] + size[1] / 2 > this.player[1] + 1e-6);

  /** Whether R-01's hull, as it is turned, leaves room for a block turned by `yaw` at `at`. */
  private clearOfHull(block: Entity, at: Position, yaw: number) {
    const { size } = block;
    return at[1] - size[1] / 2 >= this.player[1] + this.body.height - 1e-6 || at[1] + size[1] / 2 <= this.player[1] + 1e-6 ||
      !this.blocks.contact(block, at, yaw, this.player[0], this.player[2], this.size.radius, this.size.radius, this.heading, this.player[1] + 1e-6, this.player[1] + this.body.height);
  }

  /**
   * Where a body is now, for the collision tests that run at every tick: a solid that never moves
   * is read where the room puts it, without the copy `position` makes (ADR 0086, « astuce 3 »).
   * `out` receives the place of a body that moves (read at once by the caller, never kept).
   */
  private where(entity: Entity, out?: Position): Position {
    if (this.drawnBlocks) {
      const whole = wholeOf(entity);
      if (whole !== entity) return partAt(entity as BlockPart, this.where(whole), this.blocks.angle(entity));
    }
    if (this.still.has(entity) || (this.pivoting && turnedOf(entity))) return entity.position;
    // A block in R-01's hands or in the air (MAINS-9) stops nothing.
    if (entity.solid && entity.grippable && this.gripper.out(entity)) return this.blocks.position(entity) ?? entity.position;
    // A body whose place is only stored (a pushed block, an object put down, a switch): where
    // the blocks, the gripper or the room last put it. `position` would only copy that place.
    // Those places are replaced, never written in, so the array itself is safe to hand out
    // (64 sleeping blocks: 64 copies less per ground or wall test).
    if (this.placed.has(entity)) return this.gripper.position(entity, this.player, this.heading) ?? this.blocks.position(entity) ?? entity.position;
    return this.position(entity, this.signals, out);
  }

  /** Whether R-01 is in a sloping duct, or under it: the top of its roof is then no ground for it (CONDUITS-31). */
  private underRoof = false;
  /** What R-01 may stand on where it is. */
  private get underfoot(): Pick<MeshRegistry, 'ground' | 'slopes'> {
    return this.underRoof ? this.layers : this.layers.outside ?? this.layers;
  }
  /** On a roof of a duct that slopes. */
  private get onRoof() {
    return !this.underRoof && this.contact.entity !== undefined && this.layers.outside?.roofs.includes(this.contact.entity) === true;
  }
  /** Known as long as R-01 is on something: in a jump, it stays on the side it left from. */
  private lookUp() {
    const roofs = this.layers.outside?.roofs;
    if (!roofs) return;
    const [x, y, z] = this.player;
    const { radius } = this.size;
    // On the slope inside: R-01 stands at the height of its highest edge, over the roof of its lowest on a steep one.
    const support = this.contact.entity;
    const inside = support !== undefined && isSlope(support) && !roofs.includes(support);
    this.underRoof = roofs.some(roof => {
      // Its whole hull counts along the duct, its centre across: about to come in, or beside it.
      const along = roof.size[0] > roof.size[2] ? 0 : 2;
      const near = (axis: 0 | 2, at: number) => Math.abs(at - roof.position[axis]) < roof.size[axis] / 2 + (axis === along ? radius + 0.1 : 0);
      if (!near(0, x) || !near(2, z)) return false;
      const clamp = (axis: 0 | 2, at: number) => Math.max(roof.position[axis] - roof.size[axis] / 2 + 1e-4, Math.min(roof.position[axis] + roof.size[axis] / 2 - 1e-4, at));
      return inside || y < surfaceUnder(roof, roof.position, clamp(0, x), clamp(2, z), 0)! - STEP_HEIGHT - 1e-6;
    });
  }

  /** Free of walls and not against the high side of a ramp. */
  private canStand(x: number, z: number) {
    return !this.collides(x, z) &&
      rampTop(this.underfoot.slopes, this.locate, x, z, this.size.radius, this.player[1], this.player[1] + this.body.height, this.body.mode === 'humanoid') <= this.player[1] + STEP_HEIGHT + 1e-9;
  }

  /**
   * Out of a wedge (CONDUITS-25, greg 2026-12-29): at the foot of a slope too steep for a small duct,
   * the slope lifts R-01's front and its top ends up in the roof, where no move was free any more, not
   * even back. From there it may go back down, into nothing it is not in already.
   */
  private backsOut(x: number, z: number) {
    if (!this.sloped) return false;
    const [ownX, floor, ownZ] = this.player;
    const lower = groundAt(this.underfoot.ground, this.locate, x, z, this.size.radius, floor, this.barred);
    if (lower >= floor - 1e-9 || rampTop(this.underfoot.slopes, this.locate, x, z, this.size.radius, floor, floor + this.body.height, this.body.mode === 'humanoid') > floor) return false;
    let wedged = false;
    for (const entity of this.layers.robot) {
      const inside = this.hits(entity, ownX, ownZ, floor);
      if (!inside && this.hits(entity, x, z, lower)) return false;
      wedged ||= inside;
    }
    return wedged;
  }

  /**
   * A jump: only standing on the ground, with a little room above the head (a low beam refuses
   * it). It rises as high as its power says (0: a press of Space) and the room above allows. Gravity does the rest (settle); the speed is in the snapshot.
   */
  private jump(power = 0) {
    if (!this.can('jump') || this.fall !== 0 || this.gripper.heavy || this.gripper.drag || !Number.isFinite(power) || power < 0 || power > 1) return false;
    const [x, floor, z] = this.player;
    const ground = groundAt(this.underfoot.ground, this.locate, x, z, this.size.radius, floor, this.barred);
    if (Math.abs(ground - floor) > 1e-6 || this.collides(x, z, floor + JUMP_ROOM)) return false;
    // The highest clear rise, tested every few centimetres from the floor (a beam stops it).
    let height = JUMP_ROOM;
    for (const goal = this.jumpRise(power); height < goal - 1e-9;) {
      const next = Math.min(goal, height + 0.04);
      if (this.collides(x, z, floor + next)) break;
      height = next;
    }
    this.fall = Math.sqrt(2 * GRAVITY * height);
    this.stats.add('jumps');
    this.moving = true;
    this.changes++;
    return true;
  }

  /** Vertical motion after a horizontal move: climb a step or slope, stick to it, or fall. */
  private settle(seconds: number, fromX: number, fromZ: number) {
    const floor = this.player[1];
    const falling = this.fall;
    this.groundQueries++;
    const before = this.contact.entity;
    const ground = groundContact(this.underfoot.ground, this.locate, this.player[0], this.player[2], this.size.radius, floor, this.contact, this.barred, this.body.mode === 'humanoid').height;
    let next: number;
    // Down a ramp it keeps to it at any speed: by more than a step a tick on a steep one, it took off and
    // came out through the roof of its duct (CONDUITS-25, greg 2026-12-29).
    let along = 0;
    if (this.fall === 0 && floor - ground > STEP_HEIGHT) {
      for (const ramp of [before, this.contact.entity]) {
        const face = ramp && turnedOf(ramp);
        if (face?.lean) along = Math.max(along, Math.hypot(this.player[0] - fromX, this.player[2] - fromZ) * Math.hypot(face.normal[0]!, face.normal[2]!) / face.normal[1]!);
        if (ramp?.shape !== 'ramp' || !ramp.slope) continue;
        along = Math.max(along, Math.hypot(this.player[0] - fromX, this.player[2] - fromZ) * ramp.size[1] / ramp.size[ramp.slope[1] === 'x' ? 0 : 2]);
      }
    }
    // Rising (a hop) never lands: the climb is over when gravity has turned the speed down.
    if (this.fall <= 0 && (ground >= floor - 1e-9 || (this.fall === 0 && floor - ground <= STEP_HEIGHT + along))) {
      next = ground;
      this.fall = 0;
    } else {
      // Exact over the tick (constant gravity): a hop reaches its height whatever the tick length.
      next = Math.max(ground, floor + this.fall * seconds - GRAVITY * seconds * seconds / 2);
      this.fall -= GRAVITY * seconds;
      if (next === ground) this.fall = 0;
      // Rising into something (driving under a shelf mid-jump): the head stops it, it falls back.
      else if (next > floor && this.collides(this.player[0], this.player[2], next)) {
        next = floor;
        this.fall = Math.min(0, this.fall);
      }
    }
    if (next !== floor) {
      this.player[1] = next;
      this.moving = true;
    }
    if (this.fall === 0) this.lookUp();
    this.grounded();
    if (falling < -LANDING_SPEED && this.fall === 0) {
      this.landings++;
      this.noise = this.seconds;
      this.landingSpeed = -falling;
      this.landedEntity = this.contact.entity;
    }
  }

  /** The platforms on jacks of the level (docs/195); undefined: it has none. */
  jacks: JackDecks | undefined;
  /** The author's versions of the movements of its characters (docs/238 § 6); undefined: none has any. */
  private ownMoves: OwnMoves | undefined;
  /** The body of the deck on jacks R-01 stands on. */
  private get deck(): Entity | undefined {
    const support = this.contact.entity;
    return this.fall === 0 && support?.jacks ? support : undefined;
  }

  /** The box R-01 stands on that an animation makes lean (docs/224). */
  private get tilted(): TurnedBox | undefined {
    const box = this.fall === 0 && this.pivoting && this.contact.entity ? turnedOf(this.contact.entity) : undefined;
    return box?.lean ? box : undefined;
  }

  /** Ground normal of the deck on jacks, or of the leaning solid, R-01 stands on: the view lays its picture along it. */
  get deckNormal(): readonly [number, number, number] | undefined {
    return (this.deck || this.tilted) && this.normal;
  }

  /** What the robot stands on, looked up afresh (a new world, a restored one, a robot put elsewhere). */
  private touch() {
    this.lookUp();
    groundContact(this.underfoot.ground, this.locate, this.player[0], this.player[2], this.size.radius, this.player[1], this.contact, this.barred, this.body.mode === 'humanoid');
    this.grounded();
  }

  /**
   * The ground the next tick drives on, from the body `contact` names (ADR 0132): its physical
   * material and, on a ramp or stairs, its normal. No search: the body was found by `settle`.
   */
  private grounded() {
    const support = this.contact.entity;
    this.surface = support !== undefined && this.surfaces.size ? this.surfaces.get(support) ?? NEUTRAL_SURFACE : NEUTRAL_SURFACE;
    this.sloped = support !== undefined && this.fall === 0 && isSlope(support) && support.slope !== undefined;
    const deck = support?.jacks && this.fall === 0 ? decks.get(support) : undefined;
    if (deck) {
      // On jacks (docs/195): a steel deck, unless the author chose what it is made of.
      if (this.surface === NEUTRAL_SURFACE && !support!.physics) this.surface = PHYSICS_MATERIALS.metal;
      this.sloped = deck.gx !== 0 || deck.gz !== 0;
      deckNormal(deck, this.normal);
    } else if (this.tilted) {
      for (let axis = 0; axis < 3; axis++) this.normal[axis] = this.tilted.normal[axis]!;
      this.sloped = true;
    } else if (support?.shape === 'curve' && this.fall === 0) {
      // Level at both ends, leaning in between.
      curveNormal(support, this.where(support), this.player[0], this.player[2], this.normal);
      this.sloped = this.normal[1] < 0.9999;
    } else if (this.sloped) slopeNormal(support!, this.normal);
    // A ramp's belt stopped (greg 2026-12-11): the tracks slip on it, R-01 slides back down.
    if (this.sloped && support!.shape === 'ramp' && support!.mechanism?.type === 'conveyor' && Math.abs(this.conveyors.speed(support!.id)) < 0.05) this.surface = STOPPED_BELT;
  }

  /**
   * Balance at an edge (ADR 0132), only looked at above the base floor. The robot is held up while
   * the point under its centre of gravity — which leads it by the mode's `lead` at speed — has
   * ground within a step: it may overhang an edge by nearly half its length. Past it, it teeters
   * for the mode's `tip` seconds (backing off in time steadies it), then tips off: it slides away
   * from its support until its tracks leave it, and gravity does the rest.
   */
  private balance(seconds: number, vx: number, vz: number) {
    const support = this.contact.entity;
    const y = this.player[1];
    if (this.fall !== 0 || support === undefined || y <= BASE_FLOOR + 1e-6 || isSlope(support)) {
      this.teeter = 0;
      this.tip = undefined;
      return;
    }
    if (this.tip) {
      // Tipping off: carried away from the support, never into a wall (blocked too long, it stays).
      const dx = this.tip[0] * TIP_SPEED * seconds;
      const dz = this.tip[1] * TIP_SPEED * seconds;
      if (dx !== 0 && this.canStand(this.player[0] + dx, this.player[2])) { this.player[0] += dx; this.moving = true; }
      if (dz !== 0 && this.canStand(this.player[0], this.player[2] + dz)) { this.player[2] += dz; this.moving = true; }
      this.tipTime += seconds;
      if (this.tipTime > TIP_LIMIT) {
        this.tip = undefined;
        this.teeter = 0;
      }
      return;
    }
    const profile = ROBOT_MODES[this.body.mode].drive;
    const cx = this.player[0] + vx * profile.lead;
    const cz = this.player[2] + vz * profile.lead;
    const at = this.where(support);
    let held = Math.abs(cx - at[0]) <= support.size[0] / 2 && Math.abs(cz - at[2]) <= support.size[2] / 2 || this.tilted?.over(cx, cz) === true;
    if (!held) {
      // Past the edge of its support: another body may carry on at the same height.
      this.groundQueries++;
      held = groundAt(this.underfoot.ground, this.locate, cx, cz, COG_RADIUS, y, this.barred) >= y - STEP_HEIGHT - 1e-9;
    }
    if (held) {
      if (this.teeter > 0) this.teeter = Math.max(0, this.teeter - seconds / RECOVER);
      return;
    }
    this.teeter += seconds / profile.tip;
    // Away from the support: from its nearest point to the robot (or to its centre of gravity).
    let ox = this.player[0] - Math.max(at[0] - support.size[0] / 2, Math.min(at[0] + support.size[0] / 2, this.player[0]));
    let oz = this.player[2] - Math.max(at[2] - support.size[2] / 2, Math.min(at[2] + support.size[2] / 2, this.player[2]));
    if (ox === 0 && oz === 0) {
      ox = cx - Math.max(at[0] - support.size[0] / 2, Math.min(at[0] + support.size[0] / 2, cx));
      oz = cz - Math.max(at[2] - support.size[2] / 2, Math.min(at[2] + support.size[2] / 2, cz));
    }
    const length = Math.hypot(ox, oz) || 1;
    this.motion.lean[0] = ox / length;
    this.motion.lean[1] = oz / length;
    if (this.teeter >= 1) {
      this.teeter = 1;
      this.tip = [ox / length, oz / length];
      this.tipTime = 0;
    }
  }

  /**
   * A hidden marking appears while lit by the robot lamp or by its designated light. The test
   * point sits 1 cm in front of the painted face so the host wall never occludes it.
   */
  private isRevealed(decal: Entity) {
    const marking = decal.mechanism;
    if (marking?.type !== 'decal') return true;
    const point = this.interactionPoint(decal);
    const blocked = (start: Position, end: Position, ignore?: string) => this.obstruction(start, end, 0, ignore);
    if (marking.reveal === 'robot-lamp') return this.body.lamp && illuminates(robotLampEmitter(this.player, this.heading, this.body.head - this.headDip / this.size.scale, this.leaningAim, ROBOT_MODES[this.body.mode].ahead, this.body.lampPower, this.size.scale), point, blocked);
    const light = this.lights.find(entity => entity.id === marking.light);
    return light !== undefined && this.active(light.id) && illuminates(this.emitter(light), point, blocked);
  }

  /** What a light of the room lights now, from where it is. */
  private emitter(light: Entity) {
    return lightEmitter(light, this.position(light), this.riderAngle(light.id));
  }

  /** A light sensor sees an active room light or, if allowed, the robot head lamp. */
  private isLit(sensor: Entity) {
    const point = this.position(sensor);
    const blocked = (start: Position, end: Position, ignore?: string) =>
      this.obstruction(start, end, 0, ignore ? [ignore, sensor.id] : sensor.id);
    if (sensor.mechanism?.type === 'light-sensor' && sensor.mechanism.robotLamp && this.body.lamp &&
        illuminates(robotLampEmitter(this.player, this.heading, this.body.head - this.headDip / this.size.scale, this.leaningAim, ROBOT_MODES[this.body.mode].ahead, this.body.lampPower, this.size.scale), point, blocked)) return true;
    if (sensor.mechanism?.type === 'light-sensor' && sensor.mechanism.projector && this.projectorLights(sensor)) return true;
    return this.lights.some(light => this.active(light.id) && illuminates(this.emitter(light), point, blocked));
  }

  /**
   * Why a light sensor is lit or dark, light by light (Lab diagnostic, never called by the tick):
   * the same tests as `isLit`, with the first one that fails. `off`: the light is switched off.
   */
  lightReasons(id: string): { readonly light: string; readonly reason: Illumination | 'off' }[] {
    const sensor = this.entities.get(id);
    if (sensor?.mechanism?.type !== 'light-sensor') return [];
    const point = this.position(sensor);
    const blocked = (start: Position, end: Position, ignore?: string) =>
      this.obstruction(start, end, 0, ignore ? [ignore, sensor.id] : sensor.id);
    return this.lights.map(light => ({
      light: light.id,
      reason: this.active(light.id) ? illumination(this.emitter(light), point, blocked) : 'off' as const,
    }));
  }

  /**
   * T10 (read only, never called by the tick): the robot's eye is in the dark. Only in a dim room
   * (no overhead sun, ambient at most DIM_AMBIENT) that has lights: the head lamp is off and no
   * active light of the room reaches the eye. A bright room, or one without lights, is never dark.
   */
  inDark() {
    const lighting = this.room.lighting;
    if (!this.lights.length || this.body.lamp || lighting.sun || ambience(lighting) > DIM_AMBIENT) return false;
    const { eye } = headSight(this.player, this.heading, this.body.head, [0, 0, 0], 0, this.size.scale);
    const blocked = (start: Position, end: Position, ignore?: string) => this.obstruction(start, end, 0, ignore);
    return !this.lights.some(light => this.active(light.id) && illuminates(this.emitter(light), eye, blocked));
  }

  /** Blocks with dynamics (`physics`) and how many are awake (Lab diagnostics, Resource Monitor). */
  get blockStats() {
    return { dynamic: this.blocks.dynamicCount, awake: this.blocks.activeCount, tests: this.blocks.tests };
  }

  /**
   * What the robot stands on and how steady it is (Lab diagnostics, ADR 0132): read only, never
   * called by the tick. `pushing`: the block pushed ahead at the last tick.
   */
  get footing() {
    return { support: this.contact.entity, surface: this.surface, sloped: this.sloped, normal: this.normal as readonly [number, number, number], teeter: this.teeter, tip: this.tip as readonly [number, number] | undefined, pushing: this.pushing?.block };
  }

  /**
   * A pushed block as its dynamics see it (Lab diagnostics): awake or asleep, the effort to start
   * and to keep it moving (kg-equivalent, against the mode's push capacity). Undefined: a block
   * without `physics`, moved as before v60.
   */
  blockState(block: Entity) {
    const need = this.blocks.need(block, this.locate);
    return this.blocks.dynamic(block) ? { awake: this.blocks.awake(block.id), need } : undefined;
  }

  /** The solid R-01 stands on (its floor, a crate, a ramp…), undefined in the air or on nothing (MS-4: its rolling noise). */
  get groundEntity(): Entity | undefined {
    return this.fall === 0 ? this.contact.entity : undefined;
  }

  /**
   * The block rubbing on the floor (docs/228): the one R-01 pushes or drags, else the fastest one
   * gliding on its own; its speed (m/s) and what is under it. Presentation only, read by the page.
   */
  get rubbing(): { readonly block: Entity; readonly speed: number; readonly floor: Entity | undefined } | undefined {
    const pushed = this.pushing;
    const moving = pushed ? { block: pushed.block, speed: Math.hypot(pushed.vx, pushed.vz) } : this.blocks.activeCount ? this.blocks.gliding() : undefined;
    const footing = moving && this.blocks.footing(moving.block, this.locate);
    return footing && { ...moving, floor: footing.floor };
  }

  /** What a block rests on now (its landing's sound); none in the air. */
  floorUnder(block: Entity): Entity | undefined {
    return this.blocks.footing(block, this.locate)?.floor;
  }

  /** In the air: rising from a hop or falling (the tracks hang at full travel). */
  get airborne() {
    return this.fall !== 0;
  }

  /** Ground under the front and rear of each track (the visual suspension follows it). */
  trackSamples() {
    // Kept while nothing visible changed (ADR 0132): a robot at rest costs no ground query per frame.
    if (this.deck || this.tilted) {
      // Its picture lies along the deck (`deckNormal`): both tracks flat on it.
      const flat = { front: this.player[1], rear: this.player[1] };
      return { left: flat, right: flat };
    }
    if (this.tracks?.revision !== this.changes) {
      this.groundQueries += 4;
      this.tracks = { revision: this.changes, samples: sampleTracks(this.underfoot.ground, this.locate, this.player as [number, number, number], this.heading, this.size.scale, this.contact.entity?.shape === 'ramp' ? this.contact.entity : undefined) };
    }
    return this.tracks.samples;
  }

  /**
   * Deepest drop just in front of the chassis (m; 0 on level ground or facing a wall), sampled
   * at `distances` from the robot's centre along its heading. Read only: the robot's moods use it
   * (vertigo at an edge), the movement never does.
   */
  dropAhead(distances: readonly number[] = [0.25, 0.4]) {
    const [x, y, z] = this.player;
    let drop = 0;
    for (const distance of distances) {
      const ground = groundAt(this.underfoot.ground, this.locate, x - Math.sin(this.heading) * distance, z - Math.cos(this.heading) * distance, 0.03, y, this.barred);
      drop = Math.max(drop, y - ground);
    }
    return drop;
  }

  /** Ground normal under the robot (tilts the visual on ramps). */
  get groundNormal() {
    return groundNormal(this.underfoot.slopes, this.locate, this.player[0], this.player[2], this.player[1]);
  }

  /**
   * T8 (read only): nose-up angle (rad) of the ramp or stairs under the robot along its heading;
   * positive climbing, negative going down, 0 on flat ground or in the air.
   */
  groundPitch() {
    // Asked at every image by the moods: a room without ramp nor stairs has no slope to look for.
    const face = this.tilted;
    if (this.fall !== 0 || (this.underfoot.slopes.length === 0 && !face)) return 0;
    const normal = face ? this.normal : this.groundNormal;
    return Math.atan2(normal[0] * Math.sin(this.heading) + normal[2] * Math.cos(this.heading), normal[1]);
  }

  private readonly flightUnder = { riser: 0, tread: 0, steps: 0, along: 0, height: 0, facing: 0 };
  /**
   * RIG-18 (read only, for the drawing): the flight of human steps
   * the humanoid stands on or is about to set a foot on. `along`: its centre from the first riser,
   * along the flight (m); `height`: its feet above the foot of the flight (m); `facing`: 1 facing up
   * the flight, −1 facing down. The same object at each call. Nothing in the simulation reads it.
   */
  stairsUnder() {
    const slopes = this.underfoot.slopes;
    // A room without stairs, another form, a jump that rises: nothing to look for.
    if (slopes.length === 0 || this.body.mode !== 'humanoid' || this.fall > 0) return undefined;
    const x = this.player[0], y = this.player[1], z = this.player[2];
    for (const entity of slopes) {
      const riser = entity.riser;
      if (entity.shape !== 'stairs' || !entity.slope || riser === undefined || riser <= STEP_HEIGHT) continue;
      const at = this.locate(entity);
      const axis = entity.slope[1] === 'x' ? 0 : 2;
      const rising = entity.slope[0] === '+' ? 1 : -1;
      const size = entity.size;
      const run = size[axis], steps = stairSteps(size[1], riser), tread = run / steps, rise = size[1] / steps;
      const along = ((axis === 0 ? x : z) - (at[axis] - rising * run / 2)) * rising;
      if (along >= run) continue;
      // Before the flight: a step's depth. Further only while it falls off the first step, backing
      // down (as far as half a second takes it): the drawing holds its feet on the floor until it lands.
      if (along <= -tread && !(this.fall < 0 && along > -(this.size.radius + this.traction.top / 2))) continue;
      if (Math.abs(axis === 0 ? z - at[2] : x - at[0]) > (axis === 0 ? size[2] : size[0]) / 2) continue;
      const height = y - (at[1] - size[1] / 2);
      // Where the game holds a robot that stands there: on the tread under the leading edge of its
      // footprint. Anywhere else (under an open flight, high in a jump), it is not on these steps.
      const edge = along + this.size.radius;
      const expected = edge <= 0 ? 0 : Math.min(steps, Math.floor(edge / tread + 1e-9) + 1) * rise;
      if (Math.abs(height - expected) > rise * 1.25) continue;
      const out = this.flightUnder;
      out.riser = rise;
      out.tread = tread;
      out.steps = steps;
      out.along = along;
      out.height = height;
      out.facing = (axis === 0 ? -Math.sin(this.heading) : -Math.cos(this.heading)) * rising;
      return out;
    }
    return undefined;
  }

  /** The robot's centre (feet height) inside a trigger volume. */
  private inZone(entity: Entity) {
    const zone = entity.mechanism?.type === 'zone' ? entity.mechanism : undefined;
    if (zone?.part) return this.parts?.inside(entity, zone.part, zone.partColor, zone.partMark) ?? false;
    const watched = zone?.vehicle;
    if (watched) {
      return this.vehicles.some(vehicle => {
        const [x, y, z] = this.position(vehicle);
        return zoneHolds(entity, x, y, z) && (watched === 'any' || (watched === 'full' ? this.parts?.full(vehicle.id) ?? false : (this.parts?.loaded(vehicle.id) ?? false) === (watched === 'loaded')));
      });
    }
    return zoneHolds(entity, this.player[0], this.player[1] + 0.05, this.player[2]);
  }

  private onPlate(entity: Entity) {
    return Math.abs(this.player[0] - entity.position[0]) <= entity.size[0] / 2 &&
      Math.abs(this.player[1] - entity.position[1]) <= entity.size[1] / 2 + 0.15 &&
      Math.abs(this.player[2] - entity.position[2]) <= entity.size[2] / 2;
  }

  private facesSensor(entity: Entity) {
    const sensor = entity.mechanism;
    if (sensor?.type !== 'facing-sensor') return false;
    const eye: Position = [this.player[0], this.player[1] + this.size.eyeHeight, this.player[2]];
    const dx = entity.position[0] - eye[0];
    const dy = entity.position[1] - eye[1];
    const dz = entity.position[2] - eye[2];
    const distance = Math.hypot(dx, dy, dz);
    if (distance > sensor.range || distance === 0) return false;
    const alignment = (-Math.sin(this.heading) * dx - Math.cos(this.heading) * dz) / distance;
    return alignment >= Math.cos(sensor.halfAngle) &&
      this.obstruction(eye, entity.position, 0, entity.id) >= 1;
  }

  stopDrive() {
    this.traction.stop();
  }

  /** Maj held and allowed this tick (lot ROBOT): the motor's boost. Presentation and battery only. */
  driveBoost = false;
  /** That boost turns R-01 on the spot this tick (RIG-16). */
  spotBoost = false;
  /** How much faster than usual R-01 turns this tick (its steps: `SPIN_STEPS`). */
  private spinAgility = 1;

  /**
   * The player's drive for one tick: throttle, steering and, held, the boost (Maj, lot ROBOT,
   * greg 2026-12-16): the top speed rises by the mode's `boost`, the tracks pull twice as hard,
   * and above the normal top speed the robot drifts in bends and may lose control. Turning on the
   * spot, it turns faster and faster, in steps, without a skid (RIG-16); less so seen through its
   * own `eyes`.
   */
  drive(throttle: number, steering: number, seconds: number, boost = false, eyes = false) {
    if (this.winding) this.windStep();
    if (this.gripper.piled && this.gripper.follow(this.stood, this.turned)) this.changes++;
    if (this.gripper.flights.length) this.flightStep(seconds);
    this.body.powerStep(seconds);
    // The heat of the boost (HJ-1): an overheated lamp switches itself off.
    const heat = this.body.heatStep(seconds);
    if (heat === 'overheat' || heat === 'cooled') {
      if (heat === 'overheat') this.refreshSignals();
      this.changes++;
    }
    // Walking to a terminal: the player's controls wait (docs/47 § 5).
    if (this.approaching?.status === 'moving') {
      this.approachStep(seconds);
      return;
    }
    // A cinematic drives the robot through its tracks, or at least keeps the player from doing so;
    // so does a reaction that « prend la main » (v35).
    const directed = this.animation?.robotDrive();
    if (this.failure !== undefined) throttle = steering = 0;
    else if (directed) ({ throttle, steering } = directed);
    else if (this.animation?.locked || this.reactions?.lock) throttle = steering = 0;
    // Closed in its start capsule (v74): the first move opens it; R-01 waits, spending nothing.
    const starting = this.capsules.starting;
    if (starting) {
      if (starting === 'closed' && (throttle || steering) && this.capsules.begin()) this.changes++;
      this.driveStep(0, 0, seconds);
      return;
    }
    const heading = this.heading;
    const [x, , z] = this.player;
    const empty = this.body.empty;
    if (empty) this.traction.stop();
    // The boost needs the tracks driving forward, a battery not folded down, and the capability.
    // Or (RIG-16, greg 2026-12-22) turning on the spot: the tracks turn faster, and nothing else.
    const spot = throttle === 0 && steering !== 0 && !directed && Math.abs(this.traction.trackSpeed) < SPOT_SPEED;
    const boosting = boost && !empty && (throttle > 0 || spot) && !this.lowBatteryFold && !this.gripper.load && !this.gripper.drag && this.can('boost');
    this.spotBoost = boosting && spot;
    this.spinAgility = this.traction.spinUp(this.spotBoost ? steering : 0, seconds, eyes);
    if (boosting !== this.driveBoost) {
      this.driveBoost = boosting;
      this.changes++;
    }
    this.driveStep(empty ? 0 : throttle, empty ? 0 : steering, seconds, eyes, directed ? undefined : this.tuned);
    const battery = this.room.battery;
    if (battery && !empty) {
      const percent = Math.ceil(this.body.level * 100);
      const turned = Math.abs(Math.atan2(Math.sin(this.heading - heading), Math.cos(this.heading - heading)));
      this.body.spend(Math.hypot(this.player[0] - x, this.player[2] - z) * battery.perMetre * (this.driveBoost ? BOOST_BATTERY : 1) + turned * battery.perRadian * (this.spotBoost ? BOOST_BATTERY : 1) +
        (this.docked ? 0 : this.restCost * seconds), this.posture);
      if (this.lowBatteryFold && this.body.mode !== 'compact') {
        this.body.mode = 'compact';
        this.body.head = ROBOT_MODES.compact.neck.rest;
        this.body.aim = clampAimFor('compact', this.body.aim);
        this.foldedFrom = undefined;
        this.changes++;
      }
      if (this.body.empty) {
        this.body.lamp = false;
        this.traction.stop();
        this.changes++;
      } else if (Math.ceil(this.body.level * 100) !== percent) {
        // Redraw the gauge on the robot's back even when the robot is standing still.
        this.changes++;
      }
    }
    if (this.moving || this.heading !== heading) this.changes++;
  }

  /**
   * How far the folded head goes down with the slope under it, m (greg 2026-12-23: in a duct going
   * down, the view came out through the roof). R-01 stands at the height of its highest track; its
   * eye, `ahead` of its centre, is over a lower floor. 0 on the flat, and with the head raised.
   */
  get headDip() {
    const { folded, ahead } = ROBOT_MODES[this.body.mode];
    if (!folded || !this.underfoot.slopes.length) return 0;
    const [floor, share] = this.headGround;
    return share && share * (floor - this.rampLevel(ahead * this.size.scale, floor));
  }

  /**
   * The floor the folded head follows, and how much (1: on it). In a jump it is the one under the
   * tank, less and less as R-01 rises, not at all from `HEAD_FREE` on: the view leaves a slope and
   * comes back to it without a jolt.
   */
  private get headGround(): readonly [floor: number, share: number] {
    const [x, y, z] = this.player;
    if (!this.fall) return [y, 1];
    const floor = groundAt(this.underfoot.ground, this.locate, x, z, this.size.radius, y, this.barred);
    return [floor, Math.max(0, Math.min(1, 1 - (y - floor) / HEAD_FREE))];
  }

  /**
   * How much the folded head leans with the slope under the tank, radians (up positive): added to
   * the player's aim, so that a duct is looked along whether it climbs or goes down. Measured from
   * the rear track to the eye: it comes and goes smoothly as R-01 drives onto a slope and off it.
   */
  get headTilt() {
    const { folded, ahead } = ROBOT_MODES[this.body.mode];
    if (folded && (this.deck || this.tilted)) return this.groundPitch();
    if (!folded || !this.underfoot.slopes.length) return 0;
    const [front, rear] = [ahead * this.size.scale, this.size.radius];
    const [floor, share] = this.headGround;
    return share && share * Math.atan2(this.rampLevel(front, floor) - this.rampLevel(-rear, floor), front + rear);
  }

  /** Where the head looks once it leans with the slope: the aim of the lamp and the camera. */
  get leaningAim(): Aim {
    const [yaw, pitch, roll] = this.body.aim;
    return [yaw, leanPitch(pitch, this.headTilt), roll];
  }

  /** Height of the floor `along` metres ahead of R-01's centre where a ramp is involved; its own `floor` elsewhere. */
  private rampLevel(along: number, floor: number) {
    const [x, z] = [this.player[0] - Math.sin(this.heading) * along, this.player[2] - Math.cos(this.heading) * along];
    let deepest = floor - HEAD_DIP * this.size.scale;
    const support = this.contact.entity;
    // Leaving a ramp by its foot: no lower than that foot, whatever is beyond it.
    let lowest = support?.shape === 'ramp' ? this.where(support)[1] - support.size[1] / 2 : Infinity;
    for (const slope of this.underfoot.slopes) {
      if (slope.shape !== 'ramp') continue;
      const top = surfaceUnder(slope, this.where(slope), x, z, 0);
      if (top === undefined) continue;
      // A steep one (down a duct, CONDUITS-25) falls away further between the rear track and the eye.
      const reach = floor - Math.max(HEAD_DIP * this.size.scale, HEAD_REACH * this.size.scale * slope.size[1] / slope.size[slope.slope?.[1] === 'x' ? 0 : 2]);
      if (top <= reach) continue;
      lowest = Math.min(lowest, top);
      deepest = Math.min(deepest, reach);
    }
    if (lowest === Infinity) return floor;
    return Math.min(floor, Math.max(deepest, lowest, groundAt(this.underfoot.ground, this.locate, x, z, 0.01, floor, this.barred)));
  }

  /** Folded on a ramp: its hull lies along it, under the roof of a sloping duct (CONDUITS-25). */
  get lying() {
    return this.sloped && this.contact.entity?.shape === 'ramp' && ROBOT_MODES[this.body.mode].folded;
  }

  /** What the battery counts of R-01's body: its mode, its arms, the thing it holds. */
  get posture(): Posture {
    return { mode: this.body.mode, arms: this.arms, held: this.gripper.held !== undefined || this.gripper.drag !== undefined, load: this.gripper.cost };
  }

  /** What R-01 spends per second without moving, before the share of its posture: standing by and its lamp. */
  get restCost() {
    const battery = this.room.battery;
    return battery ? battery.idlePerSecond + (this.body.lamp ? battery.lampPerSecond * lampPower(this.body.lampPower).use : 0) : 0;
  }

  /** Still on the contacts of an open capsule that has energy left: the capsule feeds the rest cost. */
  private get docked() {
    return !this.moving && this.capsules.entities.some(({ entity, state }) => state.phase === 'open' && state.reserve > 0 && onCapsuleContacts(entity, this.player));
  }

  /**
   * Why the robot cannot take `mode` now (ADR 0092): `off`, the level does not allow it; `load`,
   * what it holds is too heavy for it (MAINS-4); `space`, no room above the robot to rise into it. Undefined: it can (or already has it).
   */
  modeRefusal(mode: RobotModeId): 'off' | 'space' | 'battery' | 'load' | undefined {
    if (mode !== 'compact' && this.lowBatteryFold) return 'battery';
    if (!this.robotModes.includes(mode)) return 'off';
    if (!this.gripper.holdable(mode)) return 'load';
    return this.fitsNeck(ROBOT_MODES[mode].neck.rest) ? undefined : 'space';
  }

  /** Whether the robot fits where it stands with its neck at `head` (lowering always fits). */
  private fitsNeck(head: number) {
    const previous = this.body.head;
    if (head <= previous) return true;
    this.body.head = head;
    const fits = !this.collides(this.player[0], this.player[2]);
    this.body.head = previous;
    return fits;
  }

  /**
   * Takes another robot mode (ADR 0092): the neck goes to the mode's height, the head aim within
   * its limits. Refused when the level does not allow it, or when rising would hit something.
   */
  private switchMode(mode: RobotModeId) {
    if (mode === this.body.mode) return this.robotModes.includes(mode) || (mode === 'compact' && this.lowBatteryFold);
    if (this.modeRefusal(mode)) return false;
    this.body.mode = mode;
    this.body.head = ROBOT_MODES[mode].neck.rest;
    this.body.aim = clampAimFor(mode, this.body.aim);
    this.changes++;
    return true;
  }

  /**
   * At 5 % of battery or less (greg, 2026-12-11), R-01 folds up into the compact tank, its head
   * on the front (the robot view), whatever modes the level allows, and stays so until it charges.
   */
  get lowBatteryFold() {
    return Boolean(this.room.battery) && !this.body.empty && this.body.level <= LOW_BATTERY_FOLD;
  }

  /**
   * R-01 in or at the mouth of a start capsule that opens only at the front (ADR 0150): the
   * player sees through its eyes until it is out.
   */
  get capsuleView() {
    const start = this.capsules.start;
    return Boolean(start && (start.mechanism as CapsuleMechanism).opening === 'facade' && insideCapsule(start, this.player, 0.25));
  }

  /** The mode R-01 had before E folded it (ES-4), to stand it up again once out. */
  private foldedFrom: RobotModeId | undefined;

  /** Whether a point at R-01's height is in a duct or in a stairwell of the tank (ES-4). */
  private foldZoneAt(x: number, z: number) {
    const y = this.player[1] + 0.05;
    return !this.onRoof && this.zones.some(zone => zone.mechanism?.type === 'zone' && (zone.mechanism.duct || zone.mechanism.fold) && zoneHolds(zone, x, y, z));
  }

  /**
   * What E does when nothing is within reach (lot ES-4, greg 2026-12-10, q. 166): in front of a
   * duct or a stairwell of the tank, fold up (compact); folded that way and out again, stand up
   * as before. Undefined: nothing to do (or the level turned it off for a puzzle).
   */
  foldOffer(): RobotModeId | undefined {
    if (this.room.settings?.robotModes?.autoFold === false || !this.robotModes.includes('compact')) return undefined;
    const [x, , z] = this.player;
    const ahead = (reach: number) => this.foldZoneAt(x - Math.sin(this.heading) * reach, z - Math.cos(this.heading) * reach);
    if (this.body.mode !== 'compact') return ahead(0.45) || ahead(0.7) ? 'compact' : undefined;
    const back = this.foldedFrom;
    if (!back || this.foldZoneAt(x, z) || ahead(0.45) || this.modeRefusal(back)) return undefined;
    return back;
  }

  /** Takes the mode `foldOffer` names (ES-4): true when R-01 folded or stood up. */
  autoFold() {
    const mode = this.foldOffer();
    if (!mode) return false;
    const from = this.body.mode;
    if (!this.switchMode(mode)) return false;
    this.foldedFrom = mode === 'compact' ? from : undefined;
    return true;
  }

  /**
   * Whether R-01 is in a ventilation duct (PL-10, docs/57 § 2.2): the session holds the robot
   * view there. The duct is too low for the robot standing: the player folds it up (compact) to
   * get in, and stands it up again after, as anywhere else.
   */
  get inDuct() {
    return !this.onRoof && this.zones.some(zone => zone.mechanism?.type === 'zone' && zone.mechanism.duct && this.inZone(zone));
  }

  /**
   * Hidden teleports (PL-11, docs/57 § 2.3): R-01 that crossed the middle plane of one this tick,
   * the way it points, goes on from its target at the same offset, turned by its quarter turns,
   * heading and sliding too. Nothing else moves: both places look alike.
   */
  private teleport(startX: number, startZ: number) {
    for (const gate of this.teleports) {
      const mechanism = gate.mechanism;
      if (mechanism?.type !== 'teleport') continue;
      const [gx, gy, gz] = gate.position;
      const axis = mechanism.axis === 'x' ? 0 : 2;
      const before = ((axis ? startZ : startX) - gate.position[axis]) * mechanism.direction;
      const after = (this.player[axis] - gate.position[axis]) * mechanism.direction;
      const across = axis ? this.player[0] - gx : this.player[2] - gz;
      if (before >= 0 || after < 0 || Math.abs(across) > gate.size[axis ? 0 : 2] / 2 || Math.abs(this.player[1] + 0.05 - gy) > gate.size[1] / 2) continue;
      // A hole into the dark (PL-21): « déconnexion », R-01 starts again where the level began.
      if (mechanism.lost) {
        this.disconnect();
        return;
      }
      // A quarter turn of a ground vector, the way the heading turns: (x, z) → (z, −x).
      const turned = ([x, z]: readonly [number, number]): [number, number] => {
        for (let i = 0; i < mechanism.turn; i++) [x, z] = [z, -x];
        return [x, z];
      };
      const [dx, dz] = turned([this.player[0] - gx, this.player[2] - gz]);
      this.player[0] = mechanism.target[0] + dx;
      this.player[2] = mechanism.target[2] + dz;
      // A teleport to another storey (PL-6b): its target carries the climb.
      if (mechanism.target[1]) this.player[1] += mechanism.target[1];
      const heading = this.heading + mechanism.turn * Math.PI / 2;
      this.heading = Math.atan2(Math.sin(heading), Math.cos(heading));
      const drive = this.traction.state;
      if (drive.slip) this.traction.restore({ ...drive, slip: turned(drive.slip) });
      this.changes++;
      return;
    }
  }

  /** Raises or lowers the neck by one step; raising needs free space above the robot. */
  private moveHead(direction: -1 | 1) {
    const previous = this.body.head;
    const { neck } = ROBOT_MODES[this.body.mode];
    const next = Math.round(Math.max(neck.min, Math.min(neck.max, previous + direction * HEAD.step)) * 1000) / 1000;
    if (next === previous) return false;
    this.body.head = next;
    if (direction > 0 && this.collides(this.player[0], this.player[2])) {
      this.body.head = previous;
      return false;
    }
    this.changes++;
    return true;
  }

  private driveStep(throttle: number, steering: number, seconds: number, eyes = false, tuned?: World['tuned']) {
    // The pose of the first step is the level's start (PL-21: where a « déconnexion » sends R-01 back).
    this.start ??= { position: [...this.player], heading: this.heading };
    const profile = tuned?.profile ?? ROBOT_MODES[this.body.mode].drive;
    const top = this.traction.top = this.size.speed * (tuned?.shares.speed ?? 1);
    const surface = this.surface;
    const neutral = surface === NEUTRAL_SURFACE;
    const airborne = this.fall !== 0;
    // What the ground takes from the top speed: its resistance, and the slope along the way driven.
    let factor = 1;
    if (!airborne) {
      if (!neutral && surface.drag !== 0) factor = 1 - surface.drag;
      if (this.sloped && throttle !== 0) factor *= slopeFactor((this.normal[0] * Math.sin(this.heading) + this.normal[2] * Math.cos(this.heading)) * Math.sign(throttle), profile);
    }
    if (this.driveBoost) factor *= profile.boost;
    else if (this.gripper.heavy) factor *= this.gripper.pace;
    const { speed, turn: asked } = this.traction.advance(throttle, steering, seconds, factor, (this.driveBoost ? BOOST_PULL : 1) * (tuned?.shares.pull ?? 1),
      (this.body.mode === 'humanoid' && this.arms && !this.gripper.held && !this.gripper.drag ? ARMS_AGILITY : 1) * this.spinAgility * (tuned?.shares.turn ?? 1), tuned?.shares.brake);
    // Above the normal top speed the ground no longer holds as on concrete (lot ROBOT): the robot drifts.
    const fast = Math.abs(speed) > top + 1e-6 || (this.traction.sliding && Math.hypot(this.traction.velocityX, this.traction.velocityZ) > top + 1e-6);
    // Whirling after a loss of control, the tracks do not bite again before the end.
    // Off balance on a leaning deck (docs/195), it slides down it.
    // Neither do they on a solid that an animation leans too much (docs/224).
    const steep = this.tilted !== undefined && this.normal[1] < TOO_STEEP;
    this.traction.rub = steep || (this.traction.lost > 0 && this.deck) ? 0.35 : 1;
    this.traction.hold = this.traction.rub < 1 ? this.traction.rub : fast || (this.traction.lost > 0 && profile.gait === 'tracks') ? profile.drift : 1;
    // A dragged block swings round R-01 no faster than it is pushed (MAINS-5).
    const drag = this.gripper.drag;
    const most = drag && asked !== 0 ? this.gripper.haulTurn(this.haulShare(drag.entity), seconds) : Infinity;
    const turn = Math.max(-most, Math.min(most, asked));
    const middle = this.heading + turn / 2;
    // Normalising through atan2 is not idempotent to the last bit: only do it when turning.
    if (turn !== 0) {
      const before = this.heading;
      const after = Math.atan2(Math.sin(this.heading + turn), Math.cos(this.heading + turn));
      if (drag ? this.haulSwing(before, after) : this.loadClear(this.player[0], this.player[2], after)) {
        this.heading = after;
        if (this.pushables.length && !this.turnClear()) {
          this.heading = before;
          // Kept from turning by another block: the one it drags comes back with it.
          if (drag) this.haulSwing(after, before);
        }
      }
    }
    const sign = Math.sign(speed);
    // A level that sets its adherence has it on bare floors too.
    const bare = neutral && (tuned?.shares.grip ?? 1) === 1;
    const bumps = this.bumps;
    const fx = -Math.sin(middle);
    const fz = -Math.cos(middle);
    const x = this.player[0];
    const z = this.player[2];
    // On level concrete, tracks and ground agree: the robot goes where its tracks point, as before
    // ADR 0132. Elsewhere (a slippery floor, a slope it cannot hold, the air) the ground decides.
    if ((bare && !airborne && !this.traction.sliding && !fast && !steep) ||
        !this.traction.slide(fx, fz, -Math.sin(middle - turn), -Math.cos(middle - turn), seconds, surface, profile, bare, airborne, this.sloped ? this.normal[0] : 0, this.sloped ? this.normal[1] : 1, this.sloped ? this.normal[2] : 0)) {
      this.step(fx * sign, fz * sign, seconds, false, Math.abs(speed));
    } else {
      const vx = this.traction.velocityX;
      const vz = this.traction.velocityZ;
      this.step(vx, vz, seconds, false, Math.hypot(vx, vz));
      this.traction.covered((this.player[0] - x - this.borne[0]) / seconds, (this.player[2] - z - this.borne[1]) / seconds);
    }
    if (this.bumps !== bumps) this.bumpedBackward = sign < 0;
    // What the hull, the tracks and the diagnostics show of it (presentation).
    const motion = this.motion;
    const dx = (this.player[0] - x - this.borne[0]) / seconds;
    const dz = (this.player[2] - z - this.borne[1]) / seconds;
    motion.wheel = speed;
    motion.forward = dx * fx + dz * fz;
    motion.lateral = dx * -fz + dz * fx;
    motion.turn = turn / seconds;
    if (Math.abs(speed - motion.forward) > 1e-6 && this.fall === 0) motion.spin += (speed - motion.forward) * seconds;
    // Too fast and skidding too far sideways: the tank spins out, the humanoid stumbles (lot ROBOT).
    if (fast && !airborne && this.traction.sliding && this.traction.loseControl(motion.lateral, profile, bare ? 1 : surface.grip * profile.grip, eyes)) {
      this.controlLosses++;
      this.changes++;
    }
    motion.sliding = this.traction.sliding;
    motion.lost = this.traction.lost > 0;
    motion.boost = this.driveBoost;
    if (this.driveBoost) this.noise = this.seconds;
    motion.teeter = this.teeter;
    motion.tipping = this.tip !== undefined;
    motion.grip = bare ? 1 : surface.grip * profile.grip;
    motion.friction = surface.friction;
    motion.rough = surface.rough;
    motion.damping = surface.damping;
  }

  step(x: number, z: number, seconds: number, turn = true, speed: number = this.size.speed) {
    this.reactionCues.length = 0;
    if (this.pendingCues.length) this.reactionCues.push(...this.pendingCues.splice(0));
    // T9: the height before anything moves (a lift carries its rider before the robot's own move).
    const [startX, floor, startZ] = this.player;
    const grounded = this.fall === 0;
    // Animations first: controllers read the signals of the previous tick, solids move, outputs follow.
    if (this.routes.length) this.steerRoutes(seconds);
    if (this.paced.length) this.stepModes(seconds);
    if (this.turntables.length) this.stepTurntables(seconds);
    if (this.traps.length) this.steerTraps(seconds);
    if (this.animation && !this.animation.idle) this.animation.step(seconds);
    this.detours?.step(seconds);
    this.couriers?.step(seconds);
    if (this.spin) this.spinOn(seconds);
    if (this.elevators.count) this.moveElevators(seconds);
    if (this.conveyors.count) this.moveConveyors(seconds);
    if (this.placing.size) this.placeBlocks();
    // Awake blocks (ADR 0132): gliding, falling, sliding down a ramp. None awake: nothing runs.
    if (this.blocks.activeCount && this.blocks.advance(seconds, this.locate, this.clearOfRobot)) {
      this.commitOutputs(this.blocks.signals(), true);
      this.changes++;
    }
    // A9: the knocks of this tick, kept until the page takes them (a few at most: one per block).
    if (this.blocks.knocks.length && this.blockKnocks.length < MAX_KNOCKS) this.blockKnocks.push(...this.blocks.knocks.slice(0, MAX_KNOCKS - this.blockKnocks.length));
    if (this.parts) {
      const { outputs, moved } = this.parts.step(seconds);
      if (outputs.length) this.commitOutputs(outputs);
      if (moved) this.changes++;
    }
    if (this.jacks?.step(seconds)) this.changes++;
    if (this.slimes?.step(seconds)) this.changes++;
    if (this.companions?.step(seconds)) this.changes++;
    this.ownMoves?.step(seconds);
    if (this.lasers) this.stepLasers(this.lasers);
    this.borne[0] = this.player[0] - startX;
    this.borne[1] = this.player[2] - startZ;
    // Lot PF-2: falling in the dark, R-01 answers nothing until it comes back.
    if (this.sinking) return this.sink(seconds);
    const length = Math.hypot(x, z);
    this.moving = false;
    this.pushed = false;
    this.pushedNow = undefined;
    if (this.pushables.length) this.partHull(seconds);
    if (length > 0) {
      const [fromX, , fromZ] = this.player;
      let nextX = this.player[0] + x / length * speed * seconds;
      let nextZ = this.player[2] + z / length * speed * seconds;
      if (turn) this.heading = Math.atan2(-x, -z);
      // Against a pushable block, the robot pushes it ahead, slower, at its angle (ADR 0151); then
      // drives axis by axis as before, up to the block it pushed.
      const drag = this.gripper.drag;
      const pace = drag ? this.haulPace(drag.entity, speed) : this.pushables.length ? this.pushPivot(x / length, z / length, speed, seconds) : speed;
      if (pace !== speed) {
        nextX = this.player[0] + x / length * pace * seconds;
        nextZ = this.player[2] + z / length * pace * seconds;
      }
      if (drag) {
        const [mx, mz] = this.haulBy(nextX - this.player[0], nextZ - this.player[2], drag.entity, seconds);
        this.moving = mx !== 0 || mz !== 0;
        this.player[0] += mx;
        this.player[2] += mz;
      }
      const reachedX = drag ? undefined : (this.canStand(nextX, this.player[2]) || this.backsOut(nextX, this.player[2])) && this.loadClear(nextX, this.player[2]) ? nextX : this.pushed ? this.creep(0, nextX) : undefined;
      if (reachedX !== undefined) {
        this.moving ||= this.player[0] !== reachedX;
        this.player[0] = reachedX;
      }
      const reachedZ = drag ? undefined : (this.canStand(this.player[0], nextZ) || this.backsOut(this.player[0], nextZ)) && this.loadClear(this.player[0], nextZ) ? nextZ : this.pushed ? this.creep(2, nextZ) : undefined;
      if (reachedZ !== undefined) {
        this.moving ||= this.player[2] !== reachedZ;
        this.player[2] = reachedZ;
      }
      const way = speed * seconds;
      const covered = Math.hypot(this.player[0] - fromX, this.player[2] - fromZ);
      const stride = way > 0 ? covered / way : 0;
      this.sinceBump += covered;
      // The way lost against something, axis by axis (greg, 2026-12-17): a wall met at an angle
      // stops one axis only and the robot slides along it, so the share lost on the stopped axis
      // makes the shock, from any side and reversing alike. Sliding on stays at the same share.
      const wantX = nextX - fromX;
      const wantZ = nextZ - fromZ;
      const lostX = Math.max(0, Math.abs(wantX) - Math.abs(this.player[0] - fromX));
      const lostZ = Math.max(0, Math.abs(wantZ) - Math.abs(this.player[2] - fromZ));
      const lost = way > 0 ? Math.min(1, Math.hypot(lostX, lostZ) / way) : 0;
      if (lost - this.lost >= BUMP_SHARE && this.stride >= 0.5 && speed >= this.size.speed / 2 && this.sinceBump >= BUMP_TRAVEL) {
        this.bumps++;
        this.noise = this.seconds;
        this.stats.add('bumps');
        this.sinceBump = 0;
        this.bumpStrength = Math.min(1, 0.3 + 0.7 * lost);
        this.bumpFierce = speed * lost > this.size.speed * FIERCE_BUMP;
        const px = Math.sign(wantX) * lostX;
        const pz = Math.sign(wantZ) * lostZ;
        const probe = Math.hypot(px, pz);
        this.bumpedEntity = (probe > 0 ? this.obstacleAhead(px / probe, pz / probe) : undefined) ?? this.obstacleAhead(x / length, z / length);
        if (this.bumpedEntity?.companion) this.knock(this.bumpedEntity, speed * lost);
      }
      this.lost = lost;
      this.stride = stride;
      this.pressing = stride < 0.1 && speed >= STRAIN_SPEED ? this.pressing + seconds : 0;
    } else this.stride = this.lost = this.pressing = 0;
    this.within.clear();
    this.straining = this.pushed || this.pressing > STRAIN_DELAY;
    // Let go of a block: it keeps the share of its speed its inertia gives it.
    const ahead = this.pushedNow as World['pushing'];
    if (this.pushing && ahead?.block !== this.pushing.block && this.gripper.drag?.entity !== this.pushing.block) this.blocks.release(this.pushing.block, this.pushing.vx, this.pushing.vz);
    this.pushing = ahead;
    this.settle(seconds, startX, startZ);
    if (this.player[1] > BASE_FLOOR + 1e-6 || this.teeter > 0) this.balance(seconds, (this.player[0] - startX) / seconds, (this.player[2] - startZ) / seconds);
    // T9: carried up or down by a lift while standing still (its own moves are not a ride).
    const rise = this.player[1] - floor;
    const still = this.player[0] === startX && this.player[2] === startZ;
    this.riding = grounded && this.fall === 0 && still && Math.abs(rise) > 1e-6 ? Math.sign(rise) as 1 | -1 : 0;
    if (this.springs.length) this.spring();
    if (this.teleports.length) this.teleport(startX, startZ);
    // Parted from R-01 (a ledge, a belt, a lift, a teleport), the dragged block is let go (MAINS-5).
    const hauled = this.gripper.drag?.entity;
    if (hauled && !this.gripper.follows(this.where(hauled), this.blocks.angle(hauled), this.player, this.heading)) this.letGo();
    if (this.checkpoints.length) this.passCheckpoints();
    if (this.pits.length) {
      const pit = this.pits.find(item => this.inPit(item));
      if (pit) this.fallIn(pit);
      else this.keepSafe(seconds);
    }
    if (this.capsules.count) this.stepCapsules(seconds);
    for (const plate of this.plates) this.commitOutput(plate.id, this.onPlate(plate));
    for (const zone of this.zones) this.commitOutput(zone.id, this.inZone(zone));
    // Fixed projectors before the sensors their light may reach.
    for (const entity of this.slides.entities) this.commitOutput(entity.id, this.slideProjects(entity));
    const hidden = this.decals.filter(entity => entity.mechanism?.type === 'decal' && entity.mechanism.reveal !== 'always');
    if (hidden.length) this.commitOutputs(hidden.map(entity => [entity.id, this.isRevealed(entity)]));
    if (this.lightSensors.length) {
      this.commitOutputs(this.lightSensors.map(entity => [entity.id, this.isLit(entity)]));
    }
    if (this.facingSensors.length) {
      this.commitOutputs(this.facingSensors.map(entity => [entity.id, this.facesSensor(entity)]));
    }
    if (this.cameras.count) this.watch(seconds);
    if (this.printers.count) {
      const { outputs, moved } = this.printers.advance(seconds, (id, port) => this.inputValue(id, port));
      this.commitOutputs(outputs);
      if (moved) this.changes++;
    }
    if (this.clerks.count) {
      const { outputs, moved } = this.clerks.step(seconds);
      this.commitOutputs(outputs);
      if (moved) this.changes++;
    }
    if (this.zPets.count) {
      const { outputs, moved } = this.zPets.step(seconds);
      this.commitOutputs(outputs);
      if (moved) this.changes++;
    }
    if (this.speakers.count) {
      const changes = this.speakers.advance(seconds, (id, port) => this.inputValue(id, port));
      if (changes.length) this.commitOutputs(changes);
    }
    // A floppy put down or inserted takes its photo with it: nothing left to project, off.
    if (this.projector.settle()) this.changes++;
    if (this.matrices.length) this.commitOutputs(this.matrices.map(entity => [entity.id, this.matrixMatches(entity)]));
    this.readProjectedPhoto();
    this.time += seconds;
    for (const [id, deadline] of this.timers) {
      if (this.time + 1e-9 < deadline) continue;
      if (this.commitOutput(id, false)) this.timers.delete(id);
    }
    const sampledSignals = this.signals;
    for (const { id, sequence, sources } of this.sequences) {
      sequence.sample(
        port => sampledSignals.get(sources.get(port) ?? '') === true,
        value => this.commitOutput(id, value),
      );
    }
    if (this.clocked.length) {
      const updates = this.clocked.map(({ id, sample }) => [id, sample(sampledSignals, seconds)] as const);
      this.commitOutputs(updates);
    }
    // Reactions last: they read the signals of this tick and command the objects at once (docs/45).
    if (this.reactions) {
      this.reactions.step(this.time, seconds);
      if (this.sayings.length && this.sayings.some(item => this.time >= item.start + item.seconds)) {
        this.sayings.splice(0, this.sayings.length, ...this.sayings.filter(item => this.time < item.start + item.seconds));
        this.changes++;
      }
    }
    // Lot DG-1: the dialogues walk their graphs (after the reactions that start them).
    if (this.dialogues.active && this.dialogues.step(this.time, this.dialogueHost)) this.changes++;
    // ZIA's messages that waited for her network come once R-01 has it.
    if (this.zia.state.pending.length && this.voice?.deliver(this.time, this.player)) this.changes++;
    // Terminals after the reactions: what both sent this tick is heard at the next one (docs/47).
    if (this.terminals) {
      const revision = this.terminals.revision;
      this.terminals.step(this.time);
      if (this.terminals.revision !== revision) this.changes++;
      this.reactionCues.push(...this.pendingCues.splice(0));
    }
    this.events.flush();
    this.syncActivity();
    this.capabilities.flush();
    this.stats.observe({
      player: this.player, time: this.time, fall: this.fall,
      battery: this.body.level, boosting: this.body.boosting, holding: this.gripper.held !== undefined,
      objectives: this.objectiveCheck?.proven.length ?? 0, room: this.zia.roomAt(this.player)?.id, ziaMessages: this.zia.state.seq,
    });
    // Lot Z-13: a score board set to come on « à l'approche » lights when R-01 comes near.
    for (const board of this.scoreBoards) {
      if (board.screen?.scores?.when !== 'logic' && this.stats.board(board.id) === undefined && this.nearBoard(board)) this.showScores(board.id);
    }
  }

  /** Lot Z-13: the score boards of the room (flat screens and projectors of the kit showing `scores`). */
  private scoreBoardList?: readonly Entity[];
  get scoreBoards(): readonly Entity[] {
    return this.scoreBoardList ??= this.room.entities.filter(entity => entity.screen?.show === 'scores' && (isZiaScreenModel(entity.model) || isProjector(entity.model)));
  }

  private nearBoard(board: Entity) {
    const [x, y, z] = this.player;
    // A projector hangs from the ceiling, its picture is on the wall.
    return Math.abs(board.position[1] - y) < (isProjector(board.model) ? 6 : 2.5) && Math.hypot(board.position[0] - x, board.position[2] - z) <= SCORE_RANGE;
  }

  /** Lot Z-13: a score board (absent: every one) comes on; again, its random lines change. */
  showScores(board?: string) {
    for (const item of this.scoreBoards) {
      if ((board === undefined || item.id === board) && this.stats.showBoard(item.id, this.time)) this.changes++;
    }
  }

  private readonly scoreCache = new Map<string, [string, string][]>();
  /**
   * Lot Z-13: what a score board shows, undefined while it is dark. Read again while R-01 is near
   * (the board follows the play); farther, its last rows stay.
   */
  scoreBoardRows(entity: Entity): readonly (readonly [string, string])[] | undefined {
    const seed = this.stats.board(entity.id);
    if (seed === undefined) return undefined;
    const cached = this.scoreCache.get(entity.id);
    if (cached && !this.nearBoard(entity)) return cached;
    const names = Object.fromEntries((this.room.floorPlan?.rooms ?? []).map(room => [room.id, room.label]));
    const rows = scoreRows(entity.screen?.scores, { values: this.stats.state.values, roomTimes: this.stats.state.roomTimes, roomNames: names, recorded: this.stats.recorded, seed });
    if (cached && cached.length === rows.length && cached.every((row, index) => row[0] === rows[index]![0] && row[1] === rows[index]![1])) return cached;
    this.scoreCache.set(entity.id, rows);
    return rows;
  }

  /**
   * Share of the segment that is clear, for one layer: light by default (sight lines, beams,
   * projections, lamps), the robot's reach (`robot`) or the camera (`camera`).
   */
  obstruction(start: Position, end: Position, margin = 0, ignored?: string | readonly string[], layer: SightLayer = 'opaque') {
    let fraction = 1;
    for (const entity of this.layers[layer]) {
      if (entity.id === ignored || (Array.isArray(ignored) && ignored.includes(entity.id))) continue;
      // A pushed block that pivoted stops a sight line where its turned box is (ADR 0151).
      const contact = intersectTurnedBox(start, end, this.where(entity), entity.size, this.blocks.angle(entity), margin);
      if (contact !== null) fraction = Math.min(fraction, contact);
    }
    return fraction;
  }

  /**
   * `obstruction` for many segments that leave one point, none longer than `reach`: the camera tries
   * up to a hundred of them per frame, and only what stands around R-01 can stop one.
   */
  obstructionAround(centre: Position, reach: number, layer: SightLayer) {
    const near: { readonly at: Position; readonly size: Position; readonly angle: number }[] = [];
    for (const entity of this.layers[layer]) {
      const [x, y, z] = this.where(entity);
      const { size } = entity;
      const angle = this.blocks.angle(entity);
      // A turned box stays within half its diagonal; the 10 cm leave room for the margins asked.
      const wide = angle ? Math.hypot(size[0], size[2]) : size[0];
      const deep = angle ? wide : size[2];
      const gap = Math.hypot(
        Math.max(0, Math.abs(x - centre[0]) - wide / 2), Math.max(0, Math.abs(y - centre[1]) - size[1] / 2), Math.max(0, Math.abs(z - centre[2]) - deep / 2),
      );
      if (gap <= reach + 0.1 * Math.SQRT2) near.push({ at: [x, y, z], size, angle });
    }
    return (start: Position, end: Position, margin = 0) => {
      let fraction = 1;
      for (const { at, size, angle } of near) {
        const contact = intersectTurnedBox(start, end, at, size, angle, margin);
        if (contact !== null) fraction = Math.min(fraction, contact);
      }
      return fraction;
    };
  }

  /** The last thing taken: the one G puts down. */
  get heldObject() {
    return this.gripper.held;
  }

  /** Everything in R-01's hands, the last taken at the end (MAINS-2): two things at most. */
  get heldObjects(): readonly Entity[] {
    return this.gripper.things;
  }

  /** The hand, or hands, that hold the thing held (lot MAINS-1): the arms show it, they do not choose it. */
  get heldBy() {
    return this.gripper.by();
  }

  /** The thing held when it is heavy for R-01 as it stands (MAINS-4): carried slowly, just off the floor. */
  get heavyObject() {
    return this.gripper.heavy;
  }

  /** The same for one of `heldObjects`. */
  handOf(entity: Entity) {
    return this.gripper.by(entity);
  }

  /**
   * R-01's arms are out (RIG-12, greg 2026-12-22): only then does the gripper take things. The
   * compact tank keeps them folded, they come back as they were once it stands up; a level that
   * only has the compact tank lets them out there, or nothing could be taken.
   */
  get arms() {
    return this.armsOut && (this.body.mode !== 'compact' || !this.upright);
  }

  /** The mode R-01 takes to use its arms when it is folded: the tall tank, else the humanoid. */
  private get upright(): RobotModeId | undefined {
    return (['tall', 'humanoid'] as const).find(mode => this.robotModes.includes(mode));
  }

  /** Why the arms cannot come out or go in now: a thing held, no gripper, or no way to stand up. */
  armsRefusal(out = !this.arms): 'held' | 'gripper' | ReturnType<World['modeRefusal']> {
    if (!out) return this.gripper.held || this.gripper.drag ? 'held' : undefined;
    if (!this.can('gripper')) return 'gripper';
    return this.body.mode === 'compact' && this.upright ? this.modeRefusal(this.upright) : undefined;
  }

  /** Brings the arms out (folded, R-01 stands up first) or stows them; refused as `armsRefusal` says. */
  private setArms(out: boolean) {
    if (out === this.arms) return true;
    if (this.armsRefusal(out)) return false;
    if (out && this.body.mode === 'compact' && this.upright) {
      this.foldedFrom = undefined;
      this.switchMode(this.upright);
    }
    this.armsOut = out;
    this.changes++;
    return true;
  }

  rotateGrip(direction: -1 | 1) {
    if (!this.can('gripper')) return false;
    const { load } = this.gripper;
    const [x, feet, z] = this.player;
    const meets = () => this.gripper.loadMeets(this.layers.robot, this.locate, this.turnOf, x, z, feet, this.heading);
    const stuck = load !== undefined && meets();
    const rotated = this.gripper.rotate(direction);
    // What both hands hold does not turn into a wall.
    if (rotated && load && !stuck && meets()) {
      this.gripper.rotate(direction === 1 ? -1 : 1);
      return false;
    }
    if (rotated) this.changes++;
    return rotated;
  }

  /** The thing G would take from here with a free hand, arms out or not (TACTILE-1: its button is on it). */
  get gripTarget(): Entity | undefined {
    return this.takeable();
  }

  /** The nearest thing a free hand reaches from here; `only`: that one, if it does. */
  private takeable(only?: string): Entity | undefined {
    const { things } = this.gripper;
    if (things.length > 1 || !(this.grippables.length || this.draggables.length) || !this.can('gripper')) return undefined;
    const origin: Position = [this.player[0], this.player[1] + gripHeight * this.size.scale, this.player[2]];
    let nearest: Entity | undefined;
    let reach = Infinity;
    for (const entity of this.grippables) {
      if ((only !== undefined && entity.id !== only) || this.blocks.seated.has(entity.id)) continue;
      if (this.gripper.flying(entity) || (things.length && (things.includes(entity) || !this.gripper.free(entity)))) continue;
      const contact = this.position(entity);
      const distance = this.gripper.reaches(entity, contact, this.player, this.heading);
      // From the palm, or from above for a thing on a table: the arm goes over its edge.
      if (distance !== undefined && distance <= reach && (this.obstruction(origin, contact, 0, entity.id, 'robot') >= 1 ||
        (contact[1] > origin[1] && this.obstruction([origin[0], contact[1], origin[2]], contact, 0, entity.id, 'robot') >= 1))) {
        nearest = entity;
        reach = distance;
      }
    }
    // Of a pile, the one on top, if the hands get to it (MAINS-9).
    const top = nearest && only === undefined && this.gripper.topmost(nearest, this.grippables, this.stood, this.turned);
    if (top && top !== nearest && this.gripper.reaches(top, this.position(top), this.player, this.heading) !== undefined && (!things.length || this.gripper.free(top))) nearest = top;
    // Nothing to take: a block to drag (MAINS-5).
    if (!nearest && !this.gripper.drag) for (const entity of this.draggables) {
      if ((only !== undefined && entity.id !== only) || this.blocks.seated.has(entity.id)) continue;
      const distance = this.gripper.grabs(entity, this.position(entity), this.blocks.angle(entity), this.player, this.heading);
      if (distance !== undefined && distance < reach) {
        nearest = entity;
        reach = distance;
      }
    }
    return nearest;
  }

  /** The block R-01 drags (MAINS-5), and with which hands. */
  get dragged() {
    return this.gripper.drag;
  }

  /** What share of the push speed the dragged block goes at under R-01 as it stands: 0, too heavy. */
  private haulShare(block: Entity) {
    const { push, grip } = this.driving;
    return this.blocks.effort(block, push * Math.min(1, this.surface === NEUTRAL_SURFACE ? 1 : this.surface.grip * grip), this.pushing?.block === block, this.locate);
  }

  /** Lets go of the dragged block: its inertia does the rest. */
  private letGo() {
    this.gripper.drag = undefined;
    this.changes++;
    return 'placed' as const;
  }

  /** The held thing that turns with R and T (a mirror, a lens, a splitter, a prism): the last taken of them. */
  get turning(): Entity | undefined {
    return this.can('gripper') ? this.gripper.turning : undefined;
  }

  /** G (`entity`: that thing only, put down if it is held, else taken if it is in reach). */
  toggleGrip(entity?: string): 'picked' | 'placed' | 'blocked' | 'empty' | 'heavy' {
    const held = entity === undefined ? undefined : this.gripper.things.find(thing => thing.id === entity);
    if (held) return this.putDown(held);
    if (entity !== undefined && this.gripper.drag?.entity.id === entity) return this.letGo();
    const target = this.takeable(entity);
    if (target?.mechanism?.type === 'push-block' && !target.grippable) {
      if (this.haulShare(target) === 0) return 'heavy';
      this.gripper.grab(target, this.position(target), this.blocks.angle(target), this.player, this.heading);
      this.changes++;
      return 'picked';
    }
    // Too heavy as R-01 stands (MAINS-4): said, unless G has something to put down.
    if (target && !liftOf(target, this.body.mode) && (entity !== undefined || !this.gripper.held)) return 'heavy';
    if (!target || !liftOf(target, this.body.mode)) {
      if (entity === undefined && this.gripper.drag) return this.letGo();
      // Without the gripper nothing is picked up; an object already held can always be put down.
      if (entity === undefined && this.gripper.held) return this.putDown(this.gripper.held);
      return this.can('gripper') ? 'empty' : 'blocked';
    }
    // Which hand takes it: the one on its side of the robot's axis (to the right: positive), if it is free.
    const at = this.position(target);
    const lateral = (at[0] - this.player[0]) * Math.cos(this.heading) - (at[2] - this.player[2]) * Math.sin(this.heading);
    if (target.solid) {
      // A block leaves the floor (MAINS-9): what R-01 was pushing, it holds.
      this.gripper.lift(target, at, this.blocks.angle(target), this.heading, lateral);
      if (this.pushing?.block === target) this.pushing = undefined;
      const back = this.blocks.lift(target, this.locate);
      if (this.commitOutputs(this.blocks.signals(), true)) return 'picked';
      back();
      this.gripper.release();
      this.gripper.settle(target);
      return 'blocked';
    }
    this.gripper.take(target, this.heading, lateral);
    if (this.commitOutputs([], true)) return 'picked';
    this.gripper.release();
    return 'blocked';
  }

  /**
   * Puts a held thing down in front, or beside when the place is taken (a thing held by one hand): on
   * the highest support the hands reach there (MAINS-3: a table, a shelf, a belt), else on the floor.
   */
  private putDown(held: Entity): 'placed' | 'blocked' {
    const angle = this.angle(held.id);
    const halfWidth = (Math.abs(Math.cos(angle)) * held.size[0] + Math.abs(Math.sin(angle)) * held.size[2]) / 2;
    const halfDepth = (Math.abs(Math.sin(angle)) * held.size[0] + Math.abs(Math.cos(angle)) * held.size[2]) / 2;
    for (const side of this.gripper.sides(held)) {
      const palm = this.gripper.front(this.player, this.heading, gripHeight * this.size.scale, side, held);
      const highest = this.gripper.highest(held);
      let ground = this.supportAt(palm[0], palm[2], highest, held);
      // On a pile (MAINS-9), well on it.
      const pile = this.gripper.perch(this.piles, this.stood, this.turned, held, palm[0], palm[2], ground, this.player[1] + highest + 1e-6, true);
      if (pile) [ground, palm[0], palm[2]] = [pile.top, pile.x, pile.z];
      if (!this.gripper.lands(ground, this.player[1])) continue;
      const drop: Position = [palm[0], ground + held.size[1] / 2, palm[2]];
      if (drop[1] > palm[1] && (pile || ground > this.player[1] + STEP_HEIGHT)) palm[1] = drop[1];
      const origin: Position = [this.player[0], palm[1], this.player[2]];
      const blocked = this.bodies.some(entity => {
        // A block is tried against the solids by its own box (`land`).
        if (!(entity.solid || entity.grippable) || (held.solid && entity.solid) || this.gripper.things.includes(entity)) return false;
        const [x, y, z] = this.position(entity);
        const radius = entity.grippable && !entity.solid ? Math.hypot(entity.size[0], entity.size[2]) / 2 : undefined;
        return Math.abs(drop[0] - x) < halfWidth + (radius ?? entity.size[0] / 2) &&
          Math.abs(drop[1] - y) < (held.size[1] + entity.size[1]) / 2 - 1e-6 &&
          Math.abs(drop[2] - z) < halfDepth + (radius ?? entity.size[2] / 2);
      });
      if (blocked || this.obstruction(origin, palm, 0, undefined, 'robot') < 1) continue;
      const undo = this.gripper.place(held, drop, this.heading);
      if (held.solid) {
        if (this.blocks.land(held, drop, angle, this.locate, place => this.clearOfHull(held, place, angle))) {
          this.gripper.settle(held);
          this.commitOutputs(this.blocks.signals(), true);
          this.changes++;
          return 'placed';
        }
      } else if (this.commitOutputs([], true)) {
        this.gripper.restOn(held, this.piles, this.stood, this.turned);
        return 'placed';
      }
      undo();
    }
    return 'blocked';
  }

  /** The thing G held throws from here (MAINS-8): the last taken, when it may be thrown as R-01 stands. */
  get throwable(): Entity | undefined {
    const held = this.gripper.held;
    return held && this.can('gripper') && canThrow(held) && this.gripper.throwFrom(held, this.player, this.heading) ? held : undefined;
  }

  /** The things thrown, still in the air. */
  get flights(): readonly { readonly entity: Entity }[] {
    return this.gripper.flights;
  }
  /** The last thing thrown that went back where it was: in a pit, or where nothing keeps it. */
  strayed: Entity | undefined;

  /** Throws a thing held where the head looks; a wall right before the hand refuses it, as it refuses to put it down. */
  private throwHeld(id: string, power: number): 'thrown' | 'blocked' | 'heavy' {
    const held = this.gripper.things.find(thing => thing.id === id);
    if (!held || !this.can('gripper') || !canThrow(held) || !Number.isFinite(power) || power < 0 || power > 1) return 'blocked';
    const from = this.gripper.throwFrom(held, this.player, this.heading);
    if (!from) return this.gripper.heavy === held ? 'heavy' : 'blocked';
    if (this.obstruction([this.player[0], from[1], this.player[2]], from, 0, undefined, 'robot') < 1) return 'blocked';
    const [yaw, pitch] = this.body.aim;
    const undo = this.gripper.toss(held, from, this.player, this.heading, yaw, pitch, power);
    this.strayed = undefined;
    if (this.commitOutputs([], true)) return 'thrown';
    undo();
    return 'blocked';
  }

  /**
   * Where the thing G held would go, thrown now at that power (greg 2026-12-25): the points of its middle, up to
   * the first thing it touches, and whether it comes down there. The very flight of the game, played ahead.
   */
  throwPath(id: string, power: number, seconds = 1 / 30): { readonly points: readonly Position[]; readonly down: boolean } | undefined {
    const held = this.gripper.things.find(thing => thing.id === id);
    const from = held && this.can('gripper') && canThrow(held) ? this.gripper.throwFrom(held, this.player, this.heading) : undefined;
    if (!held || !from || this.obstruction([this.player[0], from[1], this.player[2]], from, 0, undefined, 'robot') < 1) return undefined;
    const [yaw, pitch] = this.body.aim;
    return this.gripper.foresee(held, from, this.player, this.heading, yaw, pitch, power, seconds, this.air);
  }

  /** What a thing in the air meets. */
  private readonly air: Air = {
    clear: (from, to, margin) => this.obstruction(from, to, margin, undefined, 'robot'),
    under: (x, z, below, held) => {
      const { height, entity } = groundContact(this.layers.ground, this.locate, x, z, 0.01, below - STEP_HEIGHT + 1e-6, { height: 0, entity: undefined });
      const pile = this.gripper.perch(this.piles, this.stood, this.turned, held, x, z, height, below + 1e-6);
      if (pile) return { height: pile.top, rests: true };
      return { height, rests: !entity || entity.structure !== undefined || ((this.still.has(entity) || isSlope(entity) || entity.mechanism?.type === 'conveyor') && Math.min(entity.size[0], entity.size[2]) >= 0.1) };
    },
  };

  /** A tick of the things in the air. */
  private flightStep(seconds: number) {
    const ended = this.gripper.flyAll(seconds, this.air, (entity, [x, y, z]) => this.pits.some(({ position: [px, py, pz], size: [w, h, d] }) =>
      Math.abs(x - px) <= w / 2 && Math.abs(z - pz) <= d / 2 && Math.abs(y - entity.size[1] / 2 - (py - h / 2)) <= 0.03));
    this.changes++;
    for (const { entity, back } of ended) {
      if (back) this.strayed = entity;
      if (entity.solid) this.landBlock(entity);
      else this.gripper.restOn(entity, this.piles, this.stood, this.turned);
    }
    if (ended.length) this.commitOutputs(this.blocks.signals(), true);
  }

  /** A thrown block comes down (MAINS-9): where it fell, or as near as nothing stands; else back at its place in the room. */
  private landBlock(block: Entity) {
    const { at: [x, y, z], yaw } = this.gripper.settle(block);
    for (let ring = 0; ring <= 4; ring++) for (let i = 0; i < (ring ? 8 : 1); i++) {
      const way = i * Math.PI / 4, out = ring * 0.12;
      if (this.blocks.land(block, [x + out * Math.cos(way), y, z + out * Math.sin(way)], yaw, this.locate, place => this.clearOfHull(block, place, yaw))) return;
    }
    if (!this.blocks.place(block, undefined, this.locate, this.clearOfRobot)) this.blocks.land(block, [x, y, z], yaw, this.locate, () => true);
  }

  /** What stands on what (MAINS-9), in a room just made or restored. */
  private findRests() {
    if (this.grippables.length) this.gripper.restAll(this.grippables, this.piles, this.stood, this.turned);
  }

  /** Where a thing R-01 takes or pushes stands, and its turn. */
  private readonly stood = (entity: Entity) => this.position(entity);
  private readonly turned = (entity: Entity) => (entity.solid ? this.blockAngle(entity) : this.gripper.angle(entity.id, this.heading));

  /** What `held` rests on at a point, no higher than `highest` above the feet: above a step, nothing that moves nor narrower than half of it. */
  private supportAt(x: number, z: number, highest: number, held: Entity) {
    const feet = this.player[1];
    this.groundQueries++;
    const found = groundContact(this.layers.ground, this.locate, x, z, 0.01, feet + Math.max(highest - STEP_HEIGHT, 0), { height: 0, entity: undefined });
    const { height, entity } = found;
    if (height <= feet + STEP_HEIGHT || !entity) return height;
    const wide = entity.size[0] >= held.size[0] / 2 && entity.size[2] >= held.size[2] / 2;
    if (wide && (this.still.has(entity) || entity.mechanism?.type === 'conveyor')) return height;
    return groundAt(this.layers.ground, this.locate, x, z, 0.01, feet);
  }

  /** Whether what both hands hold may go there with R-01 (MAINS-3); already in a wall, it may turn and back out. */
  private loadClear(x: number, z: number, heading = this.heading) {
    if (!this.gripper.load) return true;
    const [px, feet, pz] = this.player;
    const meets = (mx: number, mz: number, way: number) => this.gripper.loadMeets(this.layers.robot, this.locate, this.turnOf, mx, mz, feet, way);
    return !meets(x, z, heading) || (-(x - px) * Math.sin(heading) - (z - pz) * Math.cos(heading) <= 1e-9 && meets(px, pz, this.heading));
  }
  private readonly turnOf = (entity: Entity) => this.blocks.angle(entity);

  /**
   * Everything E can act on or read from here: controls first, then things only read, each group
   * nearest first, an exact tie going to the later one in the room as before (the stable order of target selection, Tab). A clue marking
   * never takes E from the socket it points to. Controls must be within the robot's reach; things
   * only read (a clue marking, an `inspect` text) within sight range. All visible and unoccluded.
   */
  interactables(): readonly Entity[] {
    // Asked at every pass of the session, moving or not: the answer only changes with the world.
    // The key is `changes` and where the robot stands (placing it directly, as a journey does,
    // changes no revision), proved against a fresh search in every shipped room
    // (tests/interactables-cache.test.ts).
    const [x, y, z] = this.player;
    const cache = this.interactCache;
    if (cache?.revision === this.changes && cache.x === x && cache.y === y && cache.z === z) return cache.list;
    return (this.interactCache = { revision: this.changes, x, y, z, list: this.findInteractables() }).list;
  }

  /** A scene of the author is acting for R-01. */
  private directed = false;

  private findInteractables(): Entity[] {
    const eye: Position = [this.player[0], this.player[1] + this.size.eyeHeight, this.player[2]];
    const found: { entity: Entity; distance: number; control: boolean; order: number }[] = [];
    for (const [order, entity] of this.room.entities.entries()) {
      const interactive = entity.mechanism !== undefined && ports[entity.mechanism.type].interactive === true;
      // Lot Z-13 (greg's answer 660): a lit score board is read in large with E.
      const board = entity.screen?.show === 'scores' && this.stats.board(entity.id) !== undefined;
      if ((!interactive && !inspectable(entity) && !board) || !this.visible(entity)) continue;
      // Taken by driving onto it (SORTIE-1): E has nothing to do there.
      if (entity.mechanism?.type === 'exit' && entity.mechanism.walk) continue;
      if (entity.mechanism?.type === 'item' && this.inventory.size >= INVENTORY_CAPACITY) continue;
      // A fixed projector answers E only when it can: give its floppy back, or take one.
      if (entity.mechanism?.type === 'photo-projector' &&
        (this.slides.disk(entity.id) ? this.inventory.size >= INVENTORY_CAPACITY : !this.insertableDisk())) continue;
      if (entity.mechanism?.type === 'socket' &&
        (this.active(entity.id) ? this.inventory.size >= INVENTORY_CAPACITY : !this.inventory.has(entity.mechanism.item))) continue;
      const point = this.interactionPoint(entity);
      const distance = Math.hypot(point[0] - eye[0], point[1] - eye[1], point[2] - eye[2]);
      const hand = interactive && !this.directed && !this.terminals?.of(entity.id) ? handGesture(entity) : undefined;
      // CLERK answers whoever stands before its counter, wide as it is (CLERK-2).
      if (entity.mechanism?.type === 'z-pet' && !this.zPets.receives(entity.id)) continue;
      if (entity.mechanism?.type === 'clerk' ? !this.clerks.receives(entity.id) : hand ? !this.handsOn(entity, hand) : distance > (interactive ? this.size.reach : INSPECT_RANGE)) continue;
      // A control is reached by the arm (robot layer), a plaque is read by sight (light). The hand also comes
      // over the edge of what carries the control, higher than the eyes: a switch on its post.
      const layer = interactive ? 'robot' : 'opaque';
      if (this.obstruction(eye, point, 0, entity.id, layer) < 1 &&
        !(hand && point[1] > eye[1] && this.obstruction([eye[0], point[1], eye[2]], point, 0, entity.id, layer) >= 1)) continue;
      // A locked exit has nothing to offer E: a control beside it comes first (LIENS-33, docs/140).
      found.push({ entity, distance, control: interactive && (entity.mechanism?.type !== 'exit' || this.canExit(entity)), order });
    }
    return found.sort((a, b) => Number(b.control) - Number(a.control) || a.distance - b.distance || b.order - a.order)
      .map(({ entity }) => entity);
  }

  /** The form whose hands get to a control from here (MAINS-6): R-01's own, or folded, the one it stands up in; nothing: too far, or too high. */
  private handsOn(entity: Entity, gesture: HandGesture): RobotModeId | undefined {
    const { mode } = this.body;
    if (this.handsTaken(entity, gesture)) return undefined;
    const at = this.where(entity), [w, h, d] = entity.size, [x, feet, z] = this.player;
    const far = Math.hypot(Math.max(0, Math.abs(at[0] - x) - w / 2), Math.max(0, Math.abs(at[2] - z) - d / 2));
    // In a straitjacket, or its hands full, its head presses: its neck has a reach of its own (TETE-1).
    const head = gesture === 'press' && this.headPresses(entity);
    const gets = (form: RobotModeId) => head ? headGets(far, at[1] - h / 2 - feet, at[1] + h / 2 - feet, this.size.scale) : handGets(form, far, at[1] - h / 2 - feet, at[1] + h / 2 - feet, this.size.scale);
    if (gesture === 'press') {
      const pressing = this.pressForms(entity);
      if (mode !== 'compact') return pressing.includes(mode) && gets(mode) ? mode : undefined;
      return pressing.find(form => gets(form) && this.modeRefusal(form) === undefined);
    }
    if (mode !== 'compact') return gets(mode) ? mode : undefined;
    const forms = (['tall', 'humanoid'] as const).filter(form => this.robotModes.includes(form));
    return (forms.length ? forms : ['tall'] as const).find(gets);
  }

  /** The forms that press a button (greg, 2026-12-24): a hand does it; with no hand left (straitjacket, or full where the level says so), the head, raised. Folded, neither. */
  private pressForms(entity: Entity): readonly RobotModeId[] {
    return this.headPresses(entity) ? ['tall'] : ['tall', 'humanoid'];
  }

  private headPresses(entity: Entity) {
    return this.jacket || this.handsTaken(entity, 'pull');
  }

  /** MAINS-7, where the level says so: whether what R-01 holds leaves it too few hands for this control. Its head still presses the buttons. */
  private handsTaken(entity: Entity, gesture: HandGesture) {
    if (!this.room.settings?.hands?.busy) return false;
    const { things, drag } = this.gripper;
    if (!things.length && !drag) return false;
    if (entity.hold?.hands === 2) return true;
    if (gesture === 'press') return false;
    return [...things.map(thing => this.gripper.by(thing)), drag?.by].some(by => by === 'both') || things.length + (drag ? 1 : 0) > 1;
  }

  /** What E takes to work `entity` (MAINS-6): the gesture, whether the head does it, and the form R-01 stands up in first when it is folded; nothing: no hand (an exit, a screen). */
  handFor(entity: Entity): { readonly gesture: HandGesture; readonly head?: true; readonly stand?: RobotModeId } | undefined {
    const gesture = this.terminals?.of(entity.id) ? undefined : handGesture(entity);
    if (!gesture) return undefined;
    const form = this.handsOn(entity, gesture);
    const press = gesture === 'press';
    return { gesture, ...(press && this.headPresses(entity) ? { head: true } : {}), ...(form && form !== this.body.mode && (press || this.can('gripper')) && this.modeRefusal(form) === undefined ? { stand: form } : {}) };
  }

  /** Why E does nothing here though a control is near (MAINS-6): too far, or too high for this form, with the one that reaches it; `press`: this form presses no button. */
  handRefusal(): { readonly entity: Entity; readonly busy?: true; readonly press?: 'folded' | 'head'; readonly high: boolean; readonly form?: RobotModeId } | undefined {
    const near = this.size.reach + 0.15;
    let found: Entity | undefined, nearest = Infinity;
    for (const entity of this.room.entities) {
      if (!handGesture(entity) || entity.mechanism?.type === 'item' || this.terminals?.of(entity.id) || !this.visible(entity)) continue;
      const at = this.where(entity), far = Math.hypot(at[0] - this.player[0], at[2] - this.player[2]);
      if (far >= nearest || far - Math.max(entity.size[0], entity.size[2]) / 2 > near || at[1] < this.player[1] || at[1] - this.player[1] > 1.6 * this.size.scale) continue;
      if (this.obstruction([this.player[0], this.player[1] + this.size.eyeHeight, this.player[2]], this.position(entity), 0, entity.id, 'robot') < 1) continue;
      found = entity;
      nearest = far;
    }
    if (!found) return undefined;
    if (this.handsTaken(found, handGesture(found)!)) return { entity: found, busy: true, high: false };
    if (handGesture(found) === 'press') {
      const { mode } = this.body, pressing = this.pressForms(found);
      if (mode === 'compact' ? !pressing.some(form => this.modeRefusal(form) === undefined) : !pressing.includes(mode)) {
        return { entity: found, press: mode === 'compact' ? 'folded' : 'head', high: false };
      }
    }
    const low = this.where(found)[1] - found.size[1] / 2 - this.player[1];
    const head = handGesture(found) === 'press' && this.headPresses(found);
    const gets = (form: RobotModeId) => head ? form === 'tall' && headGets(0.2 * this.size.scale, low, low + found!.size[1], this.size.scale) : handGets(form, 0.2 * this.size.scale, low, low + found!.size[1], this.size.scale);
    const high = !gets(this.body.mode === 'compact' ? 'tall' : this.body.mode);
    const form = high ? this.robotModes.find(mode => mode !== 'compact' && gets(mode)) : undefined;
    return { entity: found, high, ...(form ? { form } : {}) };
  }

  nearestInteractable(): Entity | undefined {
    return this.interactables()[0];
  }

  /** A painted marking is reached 1 cm in front of its face (its host wall never hides it). */
  private interactionPoint(entity: Entity): Position {
    const point = this.position(entity);
    const marking = entity.mechanism;
    if (marking?.type !== 'decal') return point;
    const axis = marking.facing[1] === 'x' ? 0 : marking.facing[1] === 'y' ? 1 : 2;
    const ahead: Position = [0, 0, 0];
    ahead[axis] = (marking.facing[0] === '+' ? 1 : -1) * (entity.size[axis] / 2 + 0.01);
    const [x, y, z] = turnedAbout(ahead, this.riderAngle(entity.id));
    return [point[0] + x, point[1] + y, point[2] + z];
  }

  /** The target `id` if E can reach it now (any of the interactables, not only the nearest). */
  private reachable(id: string) {
    return this.interactables().find(entity => entity.id === id);
  }

  /** What the focus panel of `id` offers now, or undefined when it is out of reach. */
  affordance(id: string): Affordance | undefined {
    const entity = this.reachable(id);
    if (!entity) return undefined;
    if (!entity.mechanism || !ports[entity.mechanism.type].interactive) return { kind: 'read' };
    const entities = new Map(this.room.entities.map(item => [item.id, item]));
    return describe(entity, {
      output: this.outputs.get(id),
      solved: this.active(id),
      console: this.consoles.get(id),
      accepted: this.consoles.output(id),
      carried: [...this.inventory].flatMap(item => entities.get(item) ?? []),
      handsFull: this.inventory.size >= INVENTORY_CAPACITY,
      entity: item => entities.get(item),
    });
  }

  switchState(): Record<string, boolean> {
    return Object.fromEntries(this.room.entities.flatMap(entity =>
      entity.mechanism?.type === 'switch' ? [[entity.id, this.active(entity.id)]] : [],
    ));
  }

  restoreSwitches(values: Record<string, boolean>) {
    const switches = Object.keys(this.switchState());
    if (switches.length !== Object.keys(values).length ||
        switches.some(id => !Object.hasOwn(values, id))) return false;
    for (const id of switches) this.outputs.set(id, values[id]!);
    this.refreshSignals();
    this.changes++;
    return true;
  }

  canSpawn([x, y, z]: Position) {
    return !this.collides(x, z, y);
  }

  canExit(entity: Entity) {
    return entity.mechanism?.type === 'exit' && (!entity.mechanism.locked || this.active(entity.id));
  }

  /** The open exit R-01 has just driven onto, among those taken without E (SORTIE-1); once each time it comes on it. */
  takeWalkedExit(): Entity | undefined {
    const [x, y, z] = this.player;
    const on = this.walkExits.find(entity => {
      const at = this.where(entity), [w, h, d] = entity.size;
      return Math.abs(x - at[0]) <= w / 2 && Math.abs(z - at[2]) <= d / 2 && Math.abs(y - (at[1] - h / 2)) < 0.3 && this.canExit(entity);
    });
    const fresh = on && on.id !== this.walkedExit ? on : undefined;
    this.walkedExit = on?.id;
    return fresh;
  }
  private walkedExit: string | undefined;

  /** A photo of the matching clue projected on a photo reader (codes compared, never pixels). */
  readPhoto(target: Entity, code: string) {
    const reader = target.mechanism;
    if (reader?.type !== 'photo-reader' || reader.code !== code || !this.can('projector')) return false;
    return this.commitOutput(target.id, true);
  }

  /** Game-scope variables this room's terminals declare (saved with the room, shared by the visit). */
  private terminalGlobals() {
    const ids = new Set((this.room.terminals ?? []).flatMap(program => program.variables.filter(variable => variable.scope === 'game').map(variable => variable.id)));
    return Object.fromEntries([...this.globals].filter(([id]) => ids.has(id)));
  }

  /** The robot walking to a terminal, if it is (the session follows its status). */
  get approach(): Readonly<TerminalApproach> | undefined {
    return this.approaching;
  }

  /**
   * Whether the robot can use the terminal `id` now, and where it would stand: within reach of
   * activation, the terminal on and accessible, a free place in front of a side of its box and a
   * straight path to it (the nearest side first).
   */
  terminalPlan(id: string): TerminalResult & { stand?: [number, number]; via?: [number, number]; heading?: number } {
    const engine = this.terminals?.of(id);
    const entity = this.entities.get(id);
    if (!engine || !entity) return { ok: false, reason: 'Ce terminal n’est pas programmable.' };
    const approach = engine.program.approach;
    const [cx, , cz] = this.position(entity);
    const [px, , pz] = this.player;
    const reach = (approach?.range ?? 3) + Math.max(entity.size[0], entity.size[2]) / 2;
    if (Math.hypot(cx - px, cz - pz) > reach) return { ok: false, reason: 'Trop loin du terminal.' };
    const off = engine.unavailable();
    if (off) return { ok: false, reason: off };
    if (approach?.if && !engine.evaluate(approach.if).holds) return { ok: false, reason: approach.refusal ?? 'Accès refusé.' };
    const gap = approach?.distance ?? 0.6;
    // A console or a terminal is used from the side its screen faces; that side is tried first,
    // the others (nearest first) only when it is blocked. Any other object: the nearest side.
    const screen = entity.mechanism?.type === 'ai-console' || entity.mechanism?.type === 'terminal' ? screenFace(this.standing(entity)).normal : undefined;
    const facing = (nx: number, nz: number) => (screen && nx * screen[0] + nz * screen[2] > 0.7 ? 0 : 1);
    const sides: [number, number][] = approach?.stand ? [[approach.stand[0], approach.stand[1]]]
      : ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const)
        .map(([nx, nz]) => ({ rank: facing(nx, nz), at: [cx + nx * (entity.size[0] / 2 + gap), cz + nz * (entity.size[2] / 2 + gap)] as [number, number] }))
        .sort((a, b) => a.rank - b.rank || Math.hypot(a.at[0] - px, a.at[1] - pz) - Math.hypot(b.at[0] - px, b.at[1] - pz))
        .map(side => side.at);
    // A straight walk: every 5 cm the robot must fit (walls, furniture, the terminal itself).
    const walk = (ax: number, az: number, bx: number, bz: number) => {
      const samples = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.05);
      for (let i = 1; i < samples; i++) if (!this.canStand(ax + (bx - ax) * i / samples, az + (bz - az) * i / samples)) return false;
      return true;
    };
    for (const [sx, sz] of sides) {
      if (!this.canStand(sx, sz)) continue;
      const heading = Math.atan2(-(cx - sx), -(cz - sz));
      if (walk(px, pz, sx, sz)) return { ok: true, stand: [sx, sz], heading };
      // Round the corner of the terminal: one turn (along x then z, or z then x), each leg straight.
      for (const [vx, vz] of [[sx, pz], [px, sz]] as const) {
        if (this.canStand(vx, vz) && walk(px, pz, vx, vz) && walk(vx, vz, sx, sz)) return { ok: true, stand: [sx, sz], via: [vx, vz], heading };
      }
    }
    return { ok: false, reason: 'Le robot ne peut pas atteindre le terminal.' };
  }

  /** One tick of the walk to a terminal: forward until there, then turn to face it. */
  private approachStep(seconds: number) {
    const approach = this.approaching!;
    const [x, , z] = this.player;
    if (approach.via && Math.hypot(approach.via[0] - x, approach.via[1] - z) <= 0.02) approach.via = undefined;
    const goal = approach.via ?? approach.stand;
    const dx = goal[0] - x;
    const dz = goal[1] - z;
    const distance = Math.hypot(dx, dz);
    if (distance > 0.02) {
      this.step(dx, dz, seconds, true, Math.min(this.size.speed, distance / seconds));
      const moved = Math.hypot(this.player[0] - x, this.player[2] - z);
      approach.still = moved < 1e-4 ? approach.still + 1 : 0;
      if (approach.still > 10) {
        approach.status = 'blocked';
        approach.reason = 'Le robot ne peut pas atteindre le terminal.';
      }
    } else {
      const diff = Math.atan2(Math.sin(approach.heading - this.heading), Math.cos(approach.heading - this.heading));
      const turn = 4 * seconds;
      if (Math.abs(diff) <= turn) {
        this.heading = approach.heading;
        approach.status = 'arrived';
      } else this.heading = Math.atan2(Math.sin(this.heading + Math.sign(diff) * turn), Math.cos(this.heading + Math.sign(diff) * turn));
      this.step(0, 0, seconds, false);
    }
    this.changes++;
  }

  /** The terminal actions of the player (docs/47 § 4): approach, session, typing, choices, hints. */
  private terminalAction(action: Extract<WorldAction, { type: 'terminal' }>): TerminalResult {
    const engine = this.terminals?.of(action.entity);
    if (!engine) return { ok: false, reason: 'Ce terminal n’est pas programmable.' };
    const fail = (reason: string) => ({ ok: false, reason }) as const;
    switch (action.op) {
      case 'approach': {
        const plan = this.terminalPlan(action.entity);
        if (!plan.ok) return plan;
        this.traction.stop();
        this.approaching = { entity: action.entity, stand: plan.stand!, via: plan.via, heading: plan.heading!, status: 'moving', still: 0 };
        return { ok: true };
      }
      case 'cancel':
        this.approaching = undefined;
        return { ok: true };
      case 'connect': {
        this.approaching = undefined;
        const plan = this.terminalPlan(action.entity);
        if (!plan.ok && plan.reason !== 'Le robot ne peut pas atteindre le terminal.') return plan;
        const result = engine.connect(this.time);
        this.changes++;
        return result;
      }
      case 'disconnect': engine.disconnect(this.time); this.changes++; return { ok: true };
      case 'submit': return engine.submit(action.text ?? '', this.time) ? { ok: true } : fail('Saisie refusée.');
      case 'choose': return engine.choose(action.choice ?? '', this.time) ? { ok: true } : fail('Choix indisponible.');
      case 'hint': return engine.requestHint(this.time) ? { ok: true } : fail('Aucun indice.');
    }
  }

  /** What the screen of a console driven by a program shows: its face, speaking or not (docs/47 § 12). */
  terminalFace(entity: string): ProgramFace | undefined {
    const engine = this.terminals?.of(entity);
    if (!engine || !engine.powered) return undefined;
    return { face: engine.face, faceAt: engine.faceAt, speaking: this.time < engine.speakingUntil, image: engine.image, spontaneous: engine.program.spontaneous };
  }

  /**
   * `ghost`: a decoy code of a former installation (Ghost Protocol, enabled by the level): the
   * terminal answers with its message and nothing changes (docs/31-ghost-protocol.md).
   */
  submitAnswer(id: string, answer: string): AnswerResult {
    const entity = this.reachable(id);
    if (entity?.mechanism?.type !== 'terminal') return 'unavailable';
    if (answer.length > 80) return 'incorrect';
    const given = normalizeAnswer(answer);
    if (entity.mechanism.answers.some(value => normalizeAnswer(value) === given)) {
      return this.commitOutput(id, true) ? 'accepted' : 'unavailable';
    }
    const ghost = this.room.settings?.ghostProtocol?.enabled ? entity.mechanism.ghost : undefined;
    return ghost?.answers.some(value => normalizeAnswer(value) === given) ? 'ghost' : 'incorrect';
  }

  /** Reaction of a terminal to a decoy code: its own message, the level's, or a generic one. */
  ghostMessage(id: string): string {
    const mechanism = this.entities.get(id)?.mechanism;
    const own = mechanism?.type === 'terminal' ? mechanism.ghost?.message : undefined;
    return own ?? this.room.settings?.ghostProtocol?.message ?? GHOST_MESSAGE;
  }

  interact(entity: string): boolean {
    return this.commands.dispatch({ type: 'interact', entity });
  }

  /**
   * What pressing E does, per mechanism type. Types without an entry are not interactive here
   * (exits and terminals are handled by the session UI).
   */
  private readonly interactions: { [K in Mechanism['type']]?: Interaction<K> } = {
    'push-block': entity => (!this.blocks.dynamicCount || this.blocks.effort(entity, this.driving.push, false, this.locate) > 0) && this.blocks.push(entity, this.player, item => this.position(item),
      () => this.commitOutputs(this.blocks.signals(), true)),
    'photo-projector': entity => this.useSlideProjector(entity),
    item: ({ id }) => {
      this.inventory.add(id);
      this.changes++;
      this.events.emit({ kind: 'signal', entity: id, value: true });
      return true;
    },
    counter: ({ id }, { presses }, prior) => {
      if (prior === undefined) return false;
      const count = ((this.counts.get(id) ?? 0) + 1) % (presses + 1);
      if (!this.commitOutput(id, count === presses)) return false;
      this.counts.set(id, count);
      return true;
    },
    'timed-button': ({ id }, { seconds }, prior) => {
      if (prior === undefined || !this.commitOutput(id, true)) return false;
      this.timers.set(id, this.time + seconds);
      return true;
    },
    switch: ({ id }, _, prior) => prior !== undefined && this.commitOutput(id, !prior),
    'ai-console': ({ id }) => this.useConsole(id),
    socket: ({ id }, { item }, prior) => {
      if (prior === undefined || !this.commitOutput(id, !prior)) return false;
      if (prior) this.inventory.add(item);
      else this.inventory.delete(item);
      return true;
    },
    // v16: a lever and a crank send their step, 1 to N (docs/35).
    lever: ({ id }, { detents }, prior) => {
      if (prior === undefined) return false;
      const end = detents.length - 1;
      const cycle = (this.leverSteps.get(id) ?? 0) + 1;
      const index = cycle > end ? 2 * end - cycle : cycle;
      if (!this.commitOutput(id, index + 1)) return false;
      this.leverSteps.set(id, cycle % (2 * end));
      return true;
    },
    crank: ({ id }) => this.wind(id, false),
    // v18: E moves a selector or a step button to its next step, back to 1 after the last.
    selector: ({ id }, { labels }, prior) => typeof prior === 'number' && this.commitOutput(id, (Math.round(prior) % labels.length) + 1),
    'step-button': ({ id }, { count }, prior) => typeof prior === 'number' && this.commitOutput(id, (Math.round(prior) % count) + 1),
    // A keypad is typed on in its panel (`enter-number`); E alone does nothing.
    keypad: () => false,
    // v30: E on a speaker or an intercom makes its announcement again (docs/engine/30).
    speaker: ({ id }) => this.speakers.start(id) && this.commitOutput(id, true),
    // CLERK-2: E presents the file, or presses the one who looks at it.
    clerk: ({ id }) => {
      if (!this.clerks.call(id)) return false;
      this.changes++;
      return true;
    },
    // Z-PET-1: E strokes the toy, which answers.
    'z-pet': ({ id }) => {
      if (!this.zPets.call(id)) return false;
      this.changes++;
      return true;
    },
  };

  private activate(id: string): boolean {
    const target = this.reachable(id);
    const mechanism = target?.mechanism;
    if (!target || !mechanism) return false;
    const interaction = this.interactions[mechanism.type] as Interaction<Mechanism['type']> | undefined;
    const done = interaction ? interaction(target, mechanism, this.outputs.get(id)) : false;
    if (done) this.reactions?.activate(id);
    return done;
  }

  /** A step of a crank, or of a selector with its names around it, one way or the other; between its two ends when a crank has some (MAINS-7). */
  private wind(id: string, back: boolean): boolean {
    const mechanism = this.entities.get(id)?.mechanism, prior = this.outputs.get(id);
    if (!mechanism || !manyTurns({ mechanism }) && mechanism.type !== 'crank' || typeof prior !== 'number') return false;
    const { stops, ends } = mechanism.type === 'crank' ? mechanism : { stops: (mechanism as Extract<Mechanism, { type: 'selector' }>).labels.length, ends: false };
    const next = Math.round(prior) + (back ? -1 : 1);
    if (ends && (next < 1 || next > stops)) return false;
    return this.commitOutput(id, (next - 1 + stops) % stops + 1);
  }

  /** The crank kept turning (MAINS-7), and how long until its next step. */
  private winding: { entity: string; back: boolean; ticks: number } | undefined;
  /** The crank E keeps turning now. */
  get wound() { return this.winding?.entity; }

  private operate(id: string, on: boolean, back: boolean): boolean {
    if (!on) {
      if (this.winding?.entity !== id) return false;
      this.winding = undefined;
      this.changes++;
      return true;
    }
    const target = this.reachable(id);
    if (!target || !this.wind(id, back)) return false;
    this.reactions?.activate(id);
    this.winding = { entity: id, back, ticks: 0 };
    return true;
  }

  /** A tick of the crank kept turning: out of reach, at its end or refused, it stops. */
  private windStep() {
    const winding = this.winding!;
    if (++winding.ticks < (this.entities.get(winding.entity)?.mechanism?.type === 'selector' ? SELECT_TICKS : WIND_TICKS)) return;
    winding.ticks = 0;
    if (!this.reachable(winding.entity) || !this.wind(winding.entity, winding.back)) this.winding = undefined;
    this.changes++;
  }

  /**
   * A chosen step of a crank (0..stops-1) or lever detent (0..n-1), from the focus panel. Indices,
   * never angles from the interface: replays stay exact. Refused out of reach, out of range, when
   * already there, or when the output is refused (a door would close on the robot).
   */
  private setStep(id: string, index: number): boolean {
    const mechanism = this.reachable(id)?.mechanism;
    if (!Number.isInteger(index) || index < 0) return false;
    if (mechanism?.type === 'crank') {
      if (index >= mechanism.stops || this.outputs.get(id) === index + 1) return false;
      return this.commitOutput(id, index + 1);
    }
    if (mechanism?.type === 'selector' || mechanism?.type === 'step-button') {
      const count = mechanism.type === 'selector' ? mechanism.labels.length : mechanism.count;
      if (index >= count || this.outputs.get(id) === index + 1) return false;
      return this.commitOutput(id, index + 1);
    }
    if (mechanism?.type === 'lever') {
      if (index >= mechanism.detents.length || this.outputs.get(id) === index + 1 || !this.commitOutput(id, index + 1)) return false;
      // The next E goes on from this detent (towards the far end first).
      this.leverSteps.set(id, index);
      return true;
    }
    return false;
  }

  /**
   * A number typed on a keypad and confirmed (v18): an integer from 0 with at most `digits`
   * digits, within reach. Refused otherwise; the same number again changes nothing.
   */
  /** A press of the head on a control (ACTIONS-1): counted for the drawn robot. */
  private struck(taps: number, target: string) {
    this.strikes++;
    this.strikeTaps = taps;
    this.strikeTarget = target;
    this.changes++;
  }

  private enterNumber(id: string, value: number): boolean {
    const mechanism = this.reachable(id)?.mechanism;
    if (mechanism?.type !== 'keypad' || !Number.isInteger(value) || value < 0 || value >= 10 ** mechanism.digits) return false;
    if (this.outputs.get(id) === value) return true;
    return this.commitOutput(id, value);
  }

  /** E on an AGI-R console: power it on; when on, eject the floppy inside, else insert the first carried one, else power off. */
  private useConsole(id: string) {
    const state = this.consoles.get(id);
    if (!state) return false;
    if (!state.power) return this.consoleStep(id, 'power-on');
    if (state.disk) return this.consoleStep(id, 'eject');
    const carried = [...this.inventory].find(item => this.isDisk(item));
    return carried ? this.consoleStep(id, 'insert', carried) : this.consoleStep(id, 'power-off');
  }

  /** An explicit console operation from the focus panel (the console must be within reach). */
  private operateConsole(id: string, op: ConsoleOp, item?: string) {
    return this.reachable(id)?.mechanism?.type === 'ai-console' && this.consoleStep(id, op, item);
  }

  private isDisk(id: string) {
    const mechanism = this.entities.get(id)?.mechanism;
    return mechanism?.type === 'item' && mechanism.disk !== undefined;
  }

  /**
   * One console step, atomic: power on or off (the floppy stays inside), eject the floppy into
   * the inventory (powered, with a free hand) or insert a carried floppy (powered, slot empty).
   * A refused output undoes the step.
   */
  private consoleStep(id: string, op: ConsoleOp, item?: string) {
    const state = this.consoles.get(id);
    if (!state) return false;
    const commit = (undo: () => void, move?: () => void, rollback?: () => void) => {
      move?.();
      if (this.commitOutput(id, this.consoles.output(id))) {
        this.install(id);
        this.changes++;
        return true;
      }
      undo();
      rollback?.();
      return false;
    };
    if (op === 'power-on') return !state.power && commit(this.consoles.change(id, { power: true, poweredAt: this.time }));
    if (op === 'power-off') return state.power && commit(this.consoles.change(id, { power: false }));
    if (!state.power) return false;
    if (op === 'eject') {
      const disk = state.disk;
      if (!disk || this.inventory.size >= INVENTORY_CAPACITY) return false;
      return commit(this.consoles.change(id, { disk: null, diskAt: this.time }), () => this.inventory.add(disk), () => this.inventory.delete(disk));
    }
    if (state.disk || !item || !this.inventory.has(item) || !this.isDisk(item)) return false;
    return commit(this.consoles.change(id, { disk: item, diskAt: this.time }), () => this.inventory.delete(item), () => this.inventory.add(item));
  }

  /**
   * A powered console that accepts the capability floppy inside installs it, for good: ejecting
   * the floppy or restarting the room does not remove it.
   */
  private install(consoleId: string) {
    const disk = this.consoles.get(consoleId)?.disk;
    if (!disk || !this.consoles.output(consoleId)) return;
    const mechanism = this.entities.get(disk)?.mechanism;
    const grants = mechanism?.type === 'item' && mechanism.disk?.kind === 'capability' ? mechanism.disk.grants : undefined;
    // Installing again repairs a faulty module (ADR 0087).
    if (grants && this.capabilities.apply('grant', grants)) this.changes++;
  }

  /** World time in seconds (console animations read it; the view never writes it). */
  get seconds() {
    return this.time;
  }

  private commitOutput(id: string, value: Signal) {
    return this.commitOutputs([[id, value]]);
  }

  private commitOutputs(updates: readonly (readonly [string, Signal])[], geometryChanged = false) {
    const changed = new Map<string, Signal | undefined>();
    for (const [id, value] of updates) {
      const prior = this.outputs.get(id);
      // A number commanded by a reaction has no value before its first command (as an input without link).
      if (prior === undefined && !isCommandSource(id)) return false;
      if (!Object.is(prior, value)) changed.set(id, prior);
    }
    if (!changed.size && !geometryChanged) return true;
    for (const [id, value] of updates) this.outputs.set(id, value);
    const previousSignals = this.signals;
    const previousOptics = this.optics;
    // Only bodies moved, in a room without optics: no output changed, so no signal can, and no
    // door or slider moved. The graph is not evaluated again (a pushed block: once per tick).
    const settled = !changed.size && !this.optical && !this.forcedChanged;
    this.forcedChanged = false;
    if (!settled) this.refreshSignals();
    if (this.collides(this.player[0], this.player[2]) ||
        (!settled && this.blocks.intersectsMovedActuator(entity => this.position(entity, previousSignals), entity => this.position(entity)))) {
      for (const [id, prior] of changed) if (prior === undefined) this.outputs.delete(id); else this.outputs.set(id, prior);
      this.signals = previousSignals;
      this.optics = previousOptics;
      return false;
    }
    for (const [entity, value] of this.signals) {
      if (Object.is(value, previousSignals.get(entity))) continue;
      this.events.emit({ kind: 'signal', entity, value });
      this.objectiveCheck?.observe(entity, value);
    }
    this.changes++;
    return true;
  }
}

/** Whether a point is in a zone: in its box, or in one of its parts (`colliders`, v92: a whole duct). */
function zoneHolds(zone: Entity, x: number, y: number, z: number) {
  const point = [x, y, z];
  if (!zone.colliders) return [0, 1, 2].every(axis => Math.abs(point[axis]! - zone.position[axis]!) <= zone.size[axis]! / 2);
  return zone.colliders.some(({ min, max }) => [0, 1, 2].every(axis => {
    const low = zone.position[axis]! + (min[axis]! - 0.5) * zone.size[axis]!;
    const high = zone.position[axis]! + (max[axis]! - 0.5) * zone.size[axis]!;
    return point[axis]! >= low - 1e-9 && point[axis]! <= high + 1e-9;
  }));
}
