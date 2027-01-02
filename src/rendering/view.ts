import { compactModel } from '../content/arcade-variants';
import type { LaidBoard } from '../content/tables/kinds';
import { fillHarmonics } from './fill-light';
import { cutsView } from './cutaway';
import { ceilingsOf, shellOf } from './ink-feet';
import { fullLook, type GraphicsProfile } from '../core/graphics-profiles';
import { DEFAULT_REFLECTIONS, operated, ports } from '../content/room';
import { ACTIVE_GLOW, blinkOn, blinkPhase, blinks, nightGlow } from '../content/light-language';
import { BOOT_SLICE_MS, bootPacing, nextPaint, sliceGap } from '../loading/browser';
import { castsShadow, drawnInPlay, emissiveMechanisms, glbIndicator, isStatic, KitLibrary, markStanding, receivesShadow, STATIC_ZONE, TURNING_PART, type Indicator } from './kit/scene';
import { fixedPosters } from '../content/static-entity';
import { entityFamily } from '../content/material-sounds';
import { behindDoors } from '../content/cabinet-doors';
import type { ParticleJet } from '../content/particles';
import type { RoomParticles } from './particles/room';
import type { RobotDust } from './robot-dust';
import type { LivingMachines } from './living-machines';
import type { Breeze } from './breeze';
import type { Puddles } from './puddles';
import type { Papers } from './papers';
import type { Scrapes } from './scrapes';
import type { FanShades } from './fan-shades';
import type { LiftLights } from './lift-lights';
import type { Presses } from './presses';
import type { Sway } from './sway';
import type { DoorLight } from './door-light';
import type { Mist } from './mist';
import type { DoorSpill } from './door-spill';
import { isLevelEnd, unseenVolume } from '../content/unseen-volumes';
import { PushedShadows } from './pushed-shadows';
import { robotSight, type PhotoAim } from '../runtime/photo-sight';
import { lampPower, ROBOT_LAMP, robotLampEmitter } from '../runtime/lighting';
import { HEAD_LAMP_PENUMBRA, visualAngle, visualRange } from '../content/light-shape';
import { aimRange, REST_AIM, ROBOT_MODES } from '../runtime/robot-body';
import { FOLDED_NEAR, leanPitch } from '../runtime/head-sight';
import type { PhotoProjection, RobotPhoto, SlideAdjust } from './robot-photo';
import { photoProjection } from './no-photo';
import { visuals } from './visuals';
import { installProjectionClip, OPTIC_LAYER, setProjectionClip } from './projection-clip';
import { installVivid } from './vivid';
import { applyShadowFilter, installShadowFilter, SHADOW_RADIUS } from './shadow-filter';
import { needsLights } from './lit-material';
import { ambience, darkRoom, darkRooms, defaultReflections, lampShadowRule, shadowFilter, type EngineSettings } from '../content/engine-settings';
import { acquireRenderer, releaseRenderer } from './renderer-pool';
import type { PartsLot } from './parts/lot';
import type { JackLot } from './jacks/lot';
import type { WindowLot } from './windows/lot';
import type { SlimeLot } from './slime/lot';
import { slimePlace } from './slime/place';
import { Outlines, outlinedEntity } from './outline';
import type { Glint } from './glint';
import { leanShadowMap } from './shadow-target';
import { ShadowReach } from './shadow-reach';
import { casterKind, inScene, meshKind, warmDraw, type WarmDraw } from './warm-draw';
import { bdTones } from './bd-tones';
import { applyReflections, installSpecularReflections } from './reflections';
import { keepPrograms, releaseLinkedShaders } from './shader-release';
import { hasReflectionEnvironment, reflectionEnvironment } from './reflection-environment';

// Before any lit material compiles: mirror images of the projector light only in front of their mirror.
installProjectionClip();
installShadowFilter();
installVivid();
installSpecularReflections();

/** How long the warm-up works in one go, and how often it looks whether its draws are done (ms). */
const WARM_SLICE = 8;
const WARM_DRAW_WAIT = 500;
/** Longest warm-up before the game shows; what is left is paid frame by frame, as it was (ms). */
const WARM_AHEAD_MS = 30_000;
/** The height (m) the raised head aims at on a tall control (TETE-1). */
const HEAD_TOP = 0.5;
/** Longest wait for the robot's file before the room's shaders, behind a Neural Boot (ms). */
const ROBOT_ARRIVAL_MS = 1500;
/** Past this (ms), a robot still on its way is replaced by the low-poly one until it is there. */
export const STAND_IN_MS = 20_000;
import { ContactShadows, contactPatches, standingDecor, staysPut } from './contact-shadows';
import { MovingContacts } from './moving-contacts';
import type { AnimationBinder } from './animation/binder';
import type { BeltLot, BeltVisual, CameraMount, ViewCone } from './machine-visuals';
import { hasBodyJoints } from '../content/body-joints';
import { COMPANION_MARK } from '../content/companion';
import { kitRigs, type KitModel, type KitRig, type RigWork } from './kit/rigs';
import { cameraHeadPitches, cameraWallArm, coneColour, hasBracket } from '../content/camera-aim';
import { frontYaw } from '../runtime/facing';
import { animatedEntities } from '../content/animation/validate';
import { inkAssembly } from '../content/mesh-config';
import type { AnimationEngine, CameraPose } from '../runtime/animation/engine';
import type { DebugLayers } from './debug-layers';
import { EditorAids } from './editor-aids';
import { EditorPivot } from './editor-pivot';
import { BASE_FLOOR, groundAt, isSlope, STEP_HEIGHT, stairSteps, surfaceUnder } from '../runtime/terrain';

/** Lab debug layers (colliders, lights, zones, optics): their module loads when one is first ticked. */
type DebugModule = typeof import('./debug-layers');
/** Volumes that only the editor shows: trigger zones and hidden teleports. */
/** A machine of a production line (docs/161): its parts follow what it does. */
const lineMachine = (entity: Entity) => entity.mechanism?.type === 'part-source' || entity.mechanism?.type === 'part-station' || entity.mechanism?.type === 'part-arm';
/** A character of the kit whose rig follows what the world makes it do: CLERK (docs/197), the Z-PET (docs/199). */
/** A robot that starts on the ground, then flies. */
const takesOff = (entity: Entity) => entity.courier !== undefined || (entity.route?.points[0]?.[1] ?? 0) > 0.05;
const isPuppet = (entity: Entity) => entity.mechanism?.type === 'clerk' || entity.mechanism?.type === 'z-pet';
/** Further than this from the camera (m), it moves less often. */
const PUPPET_FAR = 6;
/** What a character looks at instead of R-01 (docs/238 § 4). */
const lookedAt = (world: World, life: Life | undefined) => {
  const goal = life?.watch === undefined ? undefined : world.room.entities.find(({ id }) => id === life.watch);
  return goal && world.position(goal);
};
const puppetSphere = new T.Sphere(), puppetFrustum = new T.Frustum(), puppetMatrix = new T.Matrix4();
function puppetWork(entity: Entity, world: World, camera: T.Camera, object: T.Object3D, still: boolean, life: Life | undefined): RigWork | undefined {
  const clerk = world.clerk(entity.id), pet = clerk ? undefined : world.zPet(entity.id);
  if (!clerk && !pet) return undefined;
  puppetSphere.set(object.position, Math.hypot(...entity.size) / 2);
  puppetFrustum.setFromProjectionMatrix(puppetMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const goal = still ? undefined : lookedAt(world, life), seen = { robot: goal ?? world.player, still, far: camera.position.distanceTo(object.position) > PUPPET_FAR, hidden: !puppetFrustum.intersectsSphere(puppetSphere) };
  return { on: true, ...(clerk ? { clerk: { ...clerk, ...seen } } : { pet: { ...pet!, ...seen, ...(goal ? { near: true } : {}), reach: life?.reach } }) };
}
function workOf(entity: Entity, world: World, life?: Life): RigWork | undefined {
  if (entity.mechanism?.type === 'count') {
    // A memory of the level is a signal too; one shown in tenths on the screen is read in tenths here.
    const { memory } = entity.mechanism, shown = Number(world.signalValue(memory ?? entity.id) ?? 0);
    const tenths = memory !== undefined && world.room.memories?.some(item => item.id === memory && item.kind === 'counter' && item.hud === 'tenths');
    return { on: false, value: tenths ? shown / 10 : shown };
  }
  // The other robots that mind R-01 have no gesture of their own (docs/238 § 10).
  const companion = entity.companion && entity.model === 'quadruped' && world.companions?.show(entity.id);
  if (companion) {
    const goal = lookedAt(world, life);
    return { on: true, companion: { ...companion, ...(goal ? { watch: true } : {}), robot: goal ?? world.player, life } };
  }
  const { parts } = world;
  if (!parts || !lineMachine(entity)) return undefined;
  const { id } = entity;
  if (entity.mechanism?.type === 'part-source') return standing(entity) ? { on: world.inputValue(id, 'in') !== false, share: parts.making(id) } : { on: world.active(id) };
  if (entity.mechanism?.type === 'part-arm') return { on: true, hand: parts.armPose(id)?.hand };
  // What bars the belt goes up for the piece it lets go.
  return { on: entity.model === 'part-gate' ? parts.letting(id) : world.inputValue(id, 'in') !== false, share: parts.working(id)?.share };
}
/** A hole into the dark (lot P-3) and a checkpoint (lot P-3b) are drawn in play too, on the floor. */
const pitOf = (entity: Entity) => entity.mechanism?.type === 'zone' && entity.mechanism.pit === true;
const markedOnFloor = (entity: Entity) => entity.mechanism?.type === 'zone' && (entity.mechanism.pit === true || entity.mechanism.checkpoint === true);
/** The end of the level its author made visible (CHOIX-30). */
const markedEnd = (entity: Entity) => entity.mechanism?.type === 'exit' && entity.mechanism.mark === true && isLevelEnd(entity);
const neverDrawn = (entity: Entity) => unseenVolume(entity) && !markedEnd(entity);
/** Entities laid on an outlined object they are attached to (lot RENDU-1): their foot takes no ink. */
function footless(entities: readonly Entity[]) {
  const byId = new Map(entities.map(entity => [entity.id, entity]));
  return new Set(entities.filter(entity => {
    const parent = entity.parent ? byId.get(entity.parent) : undefined;
    return parent !== undefined && outlinedEntity(parent);
  }).map(entity => entity.id));
}
/** The assembly R-01 is outlined as (lot RENDU-1). */
const ROBOT_INK = 'robot';
/** The robot's ground rules, handed to the floor lines. */
const GROUND_RULES = { BASE_FLOOR, STEP_HEIGHT, isSlope, stairSteps, surfaceUnder } as const;
const NO_DEBUG: DebugLayers = { colliders: false, lights: false, zones: false, optics: false, physics: false };
import { pushOnly } from '../runtime/action-spots';
import { orbitLook, placeOrbit, roomInterior, TIGHT, tightness, type Interior, type Orbit } from '../runtime/orbit-camera';
import { noRobot, type GripEvent, type RobotRig } from './robot-rig';
import type { HandGesture } from '../content/hand-traits';
import { robotDimensions } from '../runtime/robot';
import * as T from 'three';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import type { RoomModel } from './glb';
import type { KitPack } from './kit/pack';
import type { ImportedModels, ModelRig } from './imported-model';
import { ResourceLease } from './lease';
import { RoomLights, type ShadowPlan } from './room-lights';
import { INDICATOR_GLOW, LampGlows, type GlowLamp } from './lamp-glows';
import type { EditBatches } from './edit-batches';
import type { LampBeam } from './lamp-beam';
import type { LaserShow } from './laser-show';
import type { LifeBars, LifeSpot } from './life-bars';
import type { ThrowAim } from './throw-aim';
import { FIXED_GRID, reachedByLamps } from './fixed-lights';
import { decorInk, inkBox, inkClasses, inkUnion, type InkBox } from './ink-classes';
import { SuspensionRig } from './suspension-rig';
import { NEUTRAL_MOOD, type MoodPose } from '../runtime/robot-mood';

/** World x, y and z: the axes a hinged leaf turns about (docs/engine/28). */
const WORLD_AXES = [new T.Vector3(1, 0, 0), new T.Vector3(0, 1, 0), new T.Vector3(0, 0, 1)] as const;

export type EditLight = 'work' | 'lit' | 'start';
import { SurfaceLibrary, type TextureSource } from './surfaces/library';
import { surfacePreviewOptions } from './surfaces/surface-preview';
import { mechanismTraits } from '../content/mechanism-traits';
import type { World } from '../runtime/world';
import type { Life } from '../content/character-life';
import { limitsIn, modeNow } from '../content/mode-traits';
import type { Entity } from '../content/room';
import { localSize, visualQuarterTurns } from '../content/room-edit';
import { ZIA_MOODS } from '../content/zia';
import { castOf } from '../content/ai-cast';
import type { ProjectorPicture } from './projector-picture';
import type { Caster } from './projector-shadow';
import type { ScreenView } from '../runtime/console-screen';
import { isProjector } from '../content/projectors';
import { isZiaScreenModel, screenColours, ziaCanvasSize, ziaScreenRect } from '../content/zia-screens';
import type { ConsoleScreen } from './screen-visuals';
type ArcadeFaces = import('./kit/arcade-faces').ArcadeFaces;
import { acrossDark, ductBoxesFor, RoomLightMask, roomMaskUniforms } from './room-mask';
import { DoorMotion, doorPose, doorSeconds } from './door-motion';
import type { FloorLines } from './floor-lines';
import { kitAssetRules, type KitAssetRule } from '../content/asset-kit';
import { hasRoomSight, wallsHide } from '../content/room-sight-rule';
import type { RoomSight } from '../content/room-sight';
import type { WallShade } from './wall-shade';
import { capsuleScale } from '../content/capsule';
import { standing } from '../content/parts';
import type { CapsuleMaterials, CapsuleVisual } from './capsule-visual';

/** From the hand to its flight, a thing thrown takes this long to join (s). */
const TOSS_JOIN = 0.15;
/** docs/202: the arms come out for an author's gesture in this many seconds. */
const GESTURE_ARMS_SECONDS = 0.5;
/** Both hands side by side on one handle: from one to the other (m). */
const HANDS_TOGETHER = 0.06;

export interface RobotLook extends PhotoAim {
  firstPerson: boolean;
  projecting: boolean;
  /** Projector throw ratio (smaller: wider angle, larger picture). */
  throwRatio?: number;
  /** Seconds Space has been held to charge a jump (0: not charging). */
  charge?: number;
  /** MAINS-8: the thing G is about to throw. */
  toss?: { readonly id: string; /** Nothing: G was only just pressed. */ readonly power: number | undefined } | undefined;
  /** Corrections of the projected picture (keystone, mirrors). */
  adjust?: SlideAdjust;
  /** Mood offsets of the low poly robot (runtime/robot-mood.ts); absent: neutral. */
  mood?: MoodPose;
  /** A cinematic camera frames the picture instead of the orbit or the robot's eye. */
  cinematic?: CameraPose | undefined;
  /**
   * Leaving the start capsule (lot ROBOT-2, note 47): the camera glides slowly from the capsule's
   * shot, or from the robot's eye, to the game's view (INTRO_TRANSITION instead of VIEW_TRANSITION).
   */
  slowTransition?: boolean;
  /** JOUEUR-2: R-01 is about to play, without a start capsule: the camera waits farther back, then settles behind it. */
  arriving?: boolean;
  /** R-01's laser (docs/165): 0 behind its hatch, 1 out; absent, it has none. Out, the camera looks over its head. */
  laser?: number | undefined;
}

/** A strip lamp under the roof of a sloping duct leans with it (CONDUITS-25). */
function leanLamp({ mechanism, size }: Entity, object: T.Object3D) {
  const lean = mechanism?.type === 'light' ? mechanism.lean : undefined;
  if (!lean) return;
  if (size[0] >= size[2]) object.rotation.z += lean;
  else object.rotation.x -= lean;
}

/**
 * While the laser is out, seen from outside: how far above R-01's eyes the camera turns (m, at full
 * size) and how much it looks up (rad). R-01 leaves the middle of the picture, which aims ahead of
 * it instead of at the floor.
 */
const LASER_VIEW = { rise: 0.15, tilt: 0.17 } as const;

/** Duration of the camera glide between the third-person view and the robot's eye (ms). */
const VIEW_TRANSITION = 450;
/** The same glide out of the start capsule's shot or eyes, slowed (lot ROBOT-2). */
export const INTRO_TRANSITION = 1600;

/** Surfaced boxes and markings keep their authored look: a kit pack never replaces them. */
const packable = (entity: Entity) => !entity.surface && !compactModel(entity) && entity.mechanism?.type !== 'decal';


/** How long the first-person eye glides to its new height after a change of mode (ms). */
const EYE_EASE_MS = 900;

/** Where the small picture of a camera is drawn over the view (CSS pixels). */
/** What E would act on or take from where R-01 stands; nothing it only reads, nor only pushes (greg: nothing says so). */
const usefulNow = (world: World) => world.interactables().find(entity => entity.mechanism && ports[entity.mechanism.type].interactive && !pushOnly(entity))?.id ?? world.gripTarget?.id;

/** The boost widens the view this much (degrees) at this speed of the tracks (m/s) and over. */
const RUSH = { most: 7, at: 2 } as const;
/** A puddle of the kit, drawn as a wet film (puddles.ts). */
const wetFloor = (entity: Entity) => entity.model === 'puddle' && !entity.mechanism && !entity.surface;

/** `near`: what stands closer to the camera (m) is cut away. */
export interface InsetBox { readonly left: number; readonly top: number; readonly width: number; readonly height: number; readonly near?: number }

type VisualMaker = (entity: Entity) => { object: T.Object3D; rig?: ModelRig; model?: KitModel } | undefined;
const modelVisual = (models: ImportedModels, entity: Entity) => entity.mechanism?.type === 'decal' ? undefined : models.instantiate(entity);

export class View {
  readonly renderer: T.WebGLRenderer;
  readonly camera = new T.PerspectiveCamera(52, 1, 0.1, 100);
  readonly scene = new T.Scene();
  readonly robot = new T.Group();
  private readonly cube = new T.BoxGeometry();
  private readonly materials = new Map<string, T.MeshStandardMaterial>();
  private readonly heading = new T.Quaternion();
  private readonly tilt = new T.Quaternion();
  private readonly up = new T.Vector3(0, 1, 0);
  private readonly normal = new T.Vector3();
  private readonly kit: KitLibrary;
  /** The surfaces of walls, floors and ceilings (shared with the kit): their relief follows the look (MS-5). */
  private readonly surfaces: SurfaceLibrary;
  /** View-owned copies of resources shared with later sessions (robot template, kit pack). */
  private readonly lease = new ResourceLease();
  /** Entities that can move, rotate, vanish or light up; static props live in merged batches. */
  private readonly dynamic: {
    entity: World['room']['entities'][number]; object: T.Object3D; indicator?: Indicator; lit?: boolean; imported?: boolean;
    /** Drawn with an imported model (docs/37): a kit pack never replaces it. */
    own?: boolean;
    /** Its geometry is its own: a components table the player wired (setBoard). */
    board?: boolean;
    /** A sign that shows memories (VALEURS-1): what is written on it now, and how to write again. */
    words?: { readonly text: string; shown: string; readonly write: (text: string) => void };
    /** Parts and clips of an articulated imported model. */
    rig?: ModelRig;
    /** Written by the animation binder: final place, hidden, parts posed (animation/binder.ts). */
    place?: [number, number, number] | undefined;
    shown?: boolean | undefined;
    posed?: boolean | undefined;
    /** The rooms it stands in, where it was drawn last (docs/162). */
    zones?: { readonly x: number; readonly z: number; readonly rooms: readonly number[] };
    /** Scrolling surface of a functional conveyor (animation/belt.ts). */
    belt?: BeltVisual;
    /** Drawn motion of a door, and its rotation about y when closed (door-motion.ts). */
    door?: { motion: DoorMotion; rest: T.Quaternion; turn: number };
    /** Edit mode, « Essayer » of the Assemblage panel (lot OU-3b): its orientation before the trial. */
    trial?: { rest: T.Quaternion; turn: number; share: number };
    /** Field of view of a surveillance camera (animation/view-cone.ts). */
    cone?: ViewCone;
    /** Lot CM-1: the plate and arm under a camera head, still while the head turns. */
    mount?: CameraMount;
    /** Wheels, legs or propellers of a mobile robot that travels (lot ROBOTS-1). */
    walker?: KitRig | undefined;
    /** A slime (docs/147), with the joints an animation drives: drawn by the room's lot, not by its object. */
    slime?: Map<string, number>;
    /** Share of its particles an animation lets out (docs/175). */
    flow?: number | undefined;
    /** Workshop capsule (ADR 0148): its parts follow the World's pose (capsule-visual.ts). */
    capsule?: CapsuleVisual;
  }[] = [];
  /** Material of the camera mounts (lot CM-1), created with the first one. */
  private mountMaterial?: T.Material;
  /** Materials of the capsules, created with the first one. */
  private capsuleMaterials?: CapsuleMaterials;
  /** Entities an animation moves, turns or recolours: never merged into the static batches. */
  private readonly animated: ReadonlySet<string>;
  /** There with the first engine shown (`visuals.ts`). */
  private binder?: AnimationBinder;
  private binderAsked = false;
  private boundEngine: AnimationEngine | undefined;
  private bindingDirty = true;
  /** Edit mode: the engine of the Studio's preview (the document's animations, never the world's). */
  private previewEngine: AnimationEngine | undefined;
  private statics: World['room']['entities'] = [];
  /** Belts over stairs merged with the static decor (ES-5): only their surface scrolls. */
  /** Belts of conveyors merged with the decor, waiting for the lot of their picture, then the lots. */
  private staticBelts: { readonly entity: Entity; readonly belt: BeltVisual }[] = [];
  private beltLots: BeltLot[] = [];
  /** A belt came or went: those beside it go on from other ones. */
  private beltsLoose = false;
  /** Plain posters that never change: merged with the static decor (one draw call from the atlas). */
  private fixedPosters: ReadonlySet<string> = new Set();
  private staticMeshes: T.Mesh[] = [];
  /** Static props drawn with a kit pack or an imported model instead of the merged batches. */
  private packed: { entity: Entity; object: T.Object3D; own?: boolean }[] = [];
  /** Imported models of the room (docs/37), once loaded. */
  private models?: ImportedModels;
  private readonly imported: { dispose(): void }[] = [];
  private readonly projection: PhotoProjection;
  private readonly placeholder = new T.Group();
  /** The robot drawn: the beta model once loaded (robot-beta.ts); before, none, or the low-poly one if that fails. */
  private rig: RobotRig = noRobot();
  /** RIG-18: the flight under the robot, in the units of its model. */
  private readonly stairFlight = { riser: 0, tread: 0, steps: 0 };
  /**
   * RIG-11: the carried thing as the arms show it. `held` is the one the game holds (as last seen),
   * `drawn` the one drawn at the hand (until the hand lets it go), `event` the gesture to start.
   */
  private readonly gripView: { drag?: World['dragged']; things: readonly Entity[]; readonly by: Map<string, GripEvent['by']>; readonly drawn: Set<string>; readonly tossed: Map<string, { readonly from: T.Vector3; readonly start: number }>; readonly events: (GripEvent & { id: string })[] } = { things: [], by: new Map(), drawn: new Set(), tossed: new Map(), events: [] };
  /** First person: the eye's offset from the robot, eased for a while after a change of mode. */
  private readonly eyeOffset = new T.Vector3();
  private eyeMode: string | undefined;
  private eyeEaseUntil = 0;
  private eyeEaseLast = 0;
  /** Suspension of the drawn robot (tracks and chassis springs). */
  private readonly suspension = new SuspensionRig();
  private readonly sun = new T.DirectionalLight('#fff1db', 2.4);
  private readonly roomLights: RoomLights;
  /**
   * Soft glows round the lit lamps (GR-13): one draw call. Built only while the Lab's « Halos »
   * button shows them: the game and « Tester » draw none (greg, 2026-12-21, a white halo round each lamp).
   */
  private lampGlows?: LampGlows;
  private glowsShown = false;
  /** The glows of the lamps and of the head lamp; those of the indicators are added to them (GR-15). */
  private baseGlows: readonly GlowLamp[];
  /** Which rooms of the plan are dark, as the view was built (lot LAMPES-1). */
  private darkKey = '';
  /** The programs of lights changed in the editor are being built: the view keeps its picture. */
  private lightsHeld = false;
  private lightsRun = 0;
  /** The objects whose indicator glows now, in the order of their glows. */
  private glowing: readonly Parameters<typeof indicatorGlow>[0][] = [];
  /** The visible beam of the head lamp, seen from outside (GR-14): one draw call, loaded when the lamp is first lit. */
  private lampBeam?: LampBeam;
  private beamLoading?: Promise<void>;
  /** Lamps of a floor-plan room light only their own room (no light through walls). */
  private readonly roomMask: RoomLightMask;
  /** The plane under the storey above the robot (lot GR-12): kept below it, far up on the top storey. */
  private readonly storeyCut = new T.Plane(new T.Vector3(0, -1, 0), 1e6);
  // Wider than the logical cone and range of the head lamp (content/light-shape.ts).
  private readonly lamp = new T.SpotLight(0xe0faff, 0, visualRange(ROBOT_LAMP.range), visualAngle(ROBOT_LAMP.angle, HEAD_LAMP_PENUMBRA), HEAD_LAMP_PENUMBRA);
  private readonly beam = new T.LineSegments(new T.BufferGeometry(), new T.LineBasicMaterial({
    vertexColors: true, depthTest: true,
  }));
  private lastOptics: World['opticalResult'] | undefined;
  private readonly previews = new Map<string, readonly [number, number, number]>();
  /** Editor: the fixed structure merged by material (lot OP-12), its module once loaded, and when to rebuild it. */
  private editBatches: EditBatches | undefined;
  private batchModule: typeof import('./edit-batches') | undefined;
  private batchLoading = false;
  private batchDue = 0;
  /** Edit mode: share (0..1) of its action a moving piece is drawn at while « Essayer » is held (lot OU-3b). */
  private readonly trials = new Map<string, number>();
  /** CRT screens of AGI-R consoles, children of their console visual. */
  private readonly screens = new Map<string, { entity: Entity; screen: ConsoleScreen }>();
  /** Lot Z-2 (docs/72): the screens of the kit where ZIA shows her face; `painted` once drawn. */
  /** Lot BA-1: the title and picture of each arcade cabinet, painted for its game. */
  private readonly arcadeFaces = new Map<string, Pick<ArcadeFaces, 'dispose'>>();
  /** Lot PROJ-1 (docs/135): what each projector throws, once its module is there. */
  private readonly projections = new Map<string, ProjectorPicture>();
  private readonly ziaScreens = new Map<string, { entity: Entity; screen: ConsoleScreen; painted: boolean }>();
  /** Frames, wires, guides and handles of an edit view: see `aids`. */
  private editorAids: EditorAids | undefined;
  /** Made when first asked for. Drawn in an edit view only: a Lab tool may still set them while the level is tried. */
  private get aids() {
    return this.editorAids ??= new EditorAids();
  }
  private ghostMoods: readonly MoodPose[] = [];
  private ghostKey = '';
  private focus: readonly [number, number, number] | undefined;
  private readonly smoothed = new T.Vector3();
  private readonly smoothedLook = new T.Vector3();
  /** Pivot of the edit camera (editor only, made the first time it is shown). */
  private pivot: EditorPivot | undefined;
  private pivotShown = false;
  private cutKey = '';
  private readonly hemisphere = new T.HemisphereLight('#e8f8ff', '#445260', 2);
  /**
   * Fill light: three faint suns 120° apart as one light probe (fill-light.ts). Always in the
   * scene (zero when the room has none) so switching it never recompiles the shaders.
   */
  private readonly fill = new T.LightProbe();
  private readonly contact = new ContactShadows();
  /** The contact shadows of what moves (docs/244). */
  private readonly moved = new MovingContacts(this.contact.material);
  private contactDirty = true;
  /** The objects of the room by id, while some have a shadow that follows them. */
  private contactItems: Map<string, { readonly object: T.Object3D }> | undefined;
  private readonly contactTurn = new T.Quaternion();
  /** What was seen away from its place in the room: its contact shadow follows it (docs/244). */
  private readonly strayed = new Set<string>();
  /** Presses of the head already shown (ACTIONS-1). */
  private strikesSeen = 0;
  /** When a hand last worked a control (MAINS-6). */
  private handAt = -Infinity;
  private strikeWorld: World | undefined;
  /** The lamps lit when the still shadows were last stretched (RENDU-2). */
  private contactLit = '';
  /** Debug layers of the Studio (collision boxes, lights, zones); off by default. */
  private debug?: { module: DebugModule; overlay: InstanceType<DebugModule['DebugOverlay']> };
  private debugLayers: DebugLayers = NO_DEBUG;
  /** Entities whose contact shadow follows them (looked up by id every frame). */
  private get moving() {
    if (!this.movingIndex || this.movingIndex.room !== this.world?.room) {
      const room = this.world?.room;
      this.movingIndex = { room, byId: new Map((room?.entities ?? []).map(entity => [entity.id, entity])) };
    }
    return this.movingIndex.byId;
  }
  private movingIndex: { room: World['room'] | undefined; byId: Map<string, World['room']['entities'][number]> } | undefined;
  /** Which lights got a shadow slot in the current profile (sun, robot lamp, room lights). */
  /** The static decor was built cut for the lamps lit at the vertices (docs/engine/22). */
  private staticCut = false;
  /** Ink outline of the objects, when the view draws it. */
  private readonly outlines = new Outlines();
  /** Comes with the dust (`loadDust`): none in Éco. */
  private glint?: Glint;
  private presses?: Presses;
  private sway?: Sway;
  /** Its projection is bent by a shock (GRAPHISME-30). */
  private bent = false;
  /** How much the view is widened by the speed (degrees, GRAPHISME-25). */
  private rush = 0;
  private rushAt = 0;
  /** The hulls that outline the merged static decor, one per assembly. */
  private decorHulls: T.Mesh[] = [];

  /**
   * The decor is cut for the lamps lit at the vertices, in the profiles that have some, and in a
   * plan with a dark room: its vertices then know the centre of their cell.
   */
  private get cutsStatics() {
    return this.roomLights.fixable.length > 0 || this.darkPlan || this.roomMask.spills.length > 0;
  }

  /**
   * Builds the merged static decor. When the profile lights lamps at the vertices, the large
   * faces those lamps reach are cut into a grid, and so are the faces across the limit of a dark
   * room; otherwise the decor keeps its few triangles.
   */
  private buildStatics() {
    for (const mesh of this.staticMeshes) this.kit.release(mesh);
    this.postersLater = this.postersLater.filter(({ loose }) => loose);
    this.staticCut = this.cutsStatics;
    const reached = reachedByLamps(this.roomLights.fixable);
    const across = acrossDark(this.roomMask.dark, undefined, this.roomMask.spills, this.roomMask.ids);
    const grid = this.staticCut ? { maxEdge: FIXED_GRID, wanted: (corners: Parameters<typeof reached>[0], normal: Parameters<typeof reached>[1]) => across(corners, normal) || reached(corners, normal) } : undefined;
    // Outlined props are merged in a few ink classes (lot RENDU-1, rendering/ink-classes.ts): each
    // class draws its own number in the stencil, so the line goes around each assembly and never
    // between its parts, and stays between neighbours; the shell and the props without outline
    // stay merged together.
    const shell: Entity[] = [];
    const members = new Map<string, Entity[]>();
    const boxes = new Map<string, InkBox>();
    // The rooms out of sight are not drawn (docs/162): the decor is merged room by room.
    const sight = this.sight;
    const zones = new Map<string, number>();
    // A prop at a free angle keeps the line of its own assembly (lot DESSINS-1): the cartons laid
    // on one shelf make one batch and one hull, never mixed with the decor behind them.
    const turned = new Map<string, Entity[]>();
    for (const entity of this.statics) {
      if (!outlinedEntity(entity) || entity.mechanism?.type === 'decal') { shell.push(entity); continue; }
      const zone = sight?.zoneOf(entity) ?? -1;
      const ink = this.inkKey(entity);
      const key = zone < 0 ? ink : `${zone}~${ink}`;
      zones.set(key, zone);
      if (entity.angle) {
        const list = turned.get(key);
        if (list) list.push(entity);
        else turned.set(key, [entity]);
        continue;
      }
      const box = inkBox(entity);
      const known = boxes.get(key);
      boxes.set(key, known ? inkUnion(known, box) : box);
      const list = members.get(key);
      if (list) list.push(entity);
      else members.set(key, [entity]);
    }
    for (const group of this.zoneGroups.values()) group.removeFromParent();
    this.zoneGroups.clear();
    const parentOf = (zone: number): T.Object3D => {
      if (zone < 0) return this.scene;
      let group = this.zoneGroups.get(zone);
      if (!group) {
        this.zoneGroups.set(zone, group = new T.Group());
        group.name = `zone-${zone}`;
        this.scene.add(group);
      }
      return group;
    };
    this.staticMeshes = this.kit.buildStatic(shell, grid, sight && { of: (entity, patch) => (patch ? sight.faceZone(entity, patch) : sight.zoneOf(entity)), join: areas => sight.join(areas) },
      // The pictures of its posters load when their room is first in sight (lot OPTIM-6).
      sight && ((entity, start) => this.postersLater.push({ rooms: sight.zonesOf(entity.position, entity.size), start })));
    for (const mesh of this.staticMeshes) parentOf((mesh.userData[STATIC_ZONE] as number | undefined) ?? -1).add(mesh);
    const groups: { key: string; batches: T.Mesh[]; parent: T.Object3D }[] = [];
    for (const zone of new Set(zones.values())) {
      const parent = parentOf(zone);
      const near = new Map([...boxes].filter(([key]) => zones.get(key) === zone));
      inkClasses(near).forEach((keys, index) => groups.push({ key: decorInk(zone, index), batches: this.kit.buildStatic(keys.flatMap(key => members.get(key)!), grid), parent }));
      for (const [key, list] of turned) if (zones.get(key) === zone) groups.push({ key, batches: this.kit.buildStatic(list, grid), parent });
    }
    for (const { batches, parent } of groups) {
      this.staticMeshes.push(...batches);
      for (const mesh of batches) parent.add(mesh);
    }
    this.decorHulls = this.outlines.decor(this.scene, groups);
    // The merged decor never moves: its place is not worked out again at every image.
    for (const still of [...this.zoneGroups.values(), ...this.staticMeshes]) {
      still.updateMatrix();
      still.matrixAutoUpdate = false;
    }
    this.reflectionsDirty = true;
  }

  /** Every render first gives each lamp its room, and each new lit material the room's lamps: one walk of the scene. */
  private prepareLights(scene: T.Scene, camera: T.Camera, led?: { readonly at: T.Vector3; readonly aim: T.Vector3 }) {
    this.roomMask.prepare(scene, camera, this.lamp, led, this.roomLights.patchMaterial);
    this.roomLights.prepare();
    this.mist?.update(camera);
  }

  /** What the rooms see of each other (a plan of several rooms), and the merged decor of each. */
  private sight?: RoomSight | undefined;
  private readonly zoneGroups = new Map<number, T.Group>();
  /** Posters of rooms not seen yet: their picture is not asked for. `loose`: apart from the merged decor. */
  private postersLater: { readonly rooms: readonly number[]; readonly start: () => void; readonly loose?: boolean }[] = [];
  /** Fixed posters the air of a grille moves: they wait for their room like the merged ones. */
  private loosePosters: { readonly entity: Entity; readonly start: () => void }[] = [];
  /** The rooms a merged piece of decor is drawn with; undefined: all of them. */
  private readonly zonesOfObject = (object: T.Object3D) => {
    const zone = [...this.zoneGroups].find(([, group]) => group === object.parent)?.[0];
    return zone === undefined ? undefined : this.sight?.roomsOf(zone);
  };

  /** Draws only the rooms in sight, once their module is there (docs/162); never in the editor. */
  followSight(room: World['room']) {
    const module = visuals.loaded('sight');
    if (!module || this.sight || this.editable || !room.floorPlan || !hasRoomSight(room)) return;
    this.sight = new module.RoomSight({ floorPlan: room.floorPlan, entities: room.entities });
    if (!this.staticMeshes.length) return;
    this.buildStatics();
    this.shadowsDirty = this.contactDirty = true;
    this.changes++;
  }

  /** What is out of sight is left out of the picture and of its shadows. The lamps stay: their number is in every program. */
  private hideUnseen(world: World) {
    const { sight } = this;
    if (!sight) return;
    // Also while the programs are prepared: warm-draw.ts draws what is hidden by itself.
    if (sight.update(this.camera.position.toArray(), world.player, leaf => this.leaves.get(leaf) ?? 0)) this.shadowsDirty = true;
    for (const [zone, group] of this.zoneGroups) group.visible = sight.zoneShown(zone);
    if (this.postersLater.length) this.postersLater = this.postersLater.filter(({ rooms, start }) => {
      if (!sight.shown(rooms)) return true;
      start();
      return false;
    });
    for (const item of this.dynamic) {
      const { object } = item;
      if (!object.visible) continue;
      const { x, y, z } = object.position;
      if (!item.zones || item.zones.x !== x || item.zones.z !== z) item.zones = { x, z, rooms: sight.zonesOf([x, y, z], item.entity.size) };
      if (!sight.shown(item.zones.rooms)) object.visible = false;
    }
    if (this.pieces) this.pieces.mesh.visible = sight.shown(this.pieceRooms ??= [...new Set(world.room.entities.flatMap(entity => (entity.mechanism?.type === 'part-source' || entity.mechanism?.type === 'conveyor' ? [...sight.zonesOf(entity.position, entity.size)] : [])))]);
    this.expose('roomsInSight', `${sight.seen.slice(0, -1).filter(Boolean).length}/${sight.seen.length - 1}`);
  }

  private pieceRooms?: readonly number[];

  /** What the full walls hide from the camera, left out of the picture (docs/141); never in the editor. */
  private shade?: WallShade | undefined;

  /** Holds the picture against the walls of the merged decor, once their module is there. */
  followWalls() {
    const module = visuals.loaded('shade');
    this.shade = module && !this.editable && wallsHide(this.world?.room.floorPlan) ? new module.WallShade(this.statics, this.world!.room.entities) : undefined;
  }

  private shadowPlan: ShadowPlan = { sun: true, robotLamp: false, roomLights: 0 };
  /** Pose of the robot when its lamp's shadow was last drawn. */
  private lampShadowKey = 'init';
  /**
   * Edit view only: `work` adds a work light (the room stays readable when it is dark), `lit`
   * shows the game lighting with every lamp lit, `start` the game lighting as the room starts.
   */
  private editLight: EditLight = 'work';
  private sunOn = true;
  private environment: T.Texture | undefined;
  /** The editor's environment, waited for until its first frame is drawn (OP-5). */
  private environmentLater = false;
  private profile: GraphicsProfile = 'normal';
  private engine: EngineSettings | undefined;
  private world: World | undefined;
  private lighting: World['room']['lighting'] | undefined;
  /** The plan has a dark room (ADR 0137): the robot lamp casts its shadow in every profile. */
  private darkPlan = false;
  private cutIds = new Set<string>();
  /** Floors of the storey shown alone: never cut away from above (greg, 2026-12-22). */
  private uncutFloors: ReadonlySet<string> = new Set();
  get cutaway(): ReadonlySet<string> { return this.unseen; }
  /** Cut away or hidden: the pointer reaches what is behind, the floor of a room under its hidden ceiling (LIENS-22). */
  private unseen: ReadonlySet<string> = this.cutIds;
  /** Edit mode: whether the walls and ceiling between the camera and its focus are cut away (lot C2). */
  private cutawayOn = true;
  setCutaway(on: boolean) {
    if (on === this.cutawayOn) return;
    this.cutawayOn = on;
    if (!on) this.applyCut(new Set());
    this.renderer.domElement.dataset.editCutawayOn = String(on);
    this.changes++;
  }
  private hiddenIds: ReadonlySet<string> = new Set();
  private readonly zoneResources: { dispose(): void }[] = [];
  /** Fill and edge of the editor's trigger boxes, one pair per colour (not one per zone). */
  private readonly zoneLooks = new Map<number, { fill: T.MeshBasicMaterial; line: T.LineBasicMaterial }>();
  private cameraReady = false;
  /** Camera move between the third-person view and the robot's eye (or back), and its start pose. */
  private transition?: { start: number; position: T.Vector3; quaternion: T.Quaternion; toRobot: boolean; ms: number };
  /** The last picture was a cinematic shot (the next one may glide from it, lot ROBOT-2). */
  private wasShot = false;
  /** How much closer the tight place R-01 is in brings the camera (0 to 1, eased). */
  private tight = 0;
  private robotView = false;

  /** True while the camera glides between views (a photo waits for the robot's own eye). */
  get transitioning() {
    return this.transition !== undefined;
  }
  private lastCameraTime: number | undefined;
  /** True while the orbit camera is still easing towards its placement (frames continue). */
  settling = false;
  /** A presentation of R-01 runs on its own clock (the straitjacket flying off, lot SORTIE-1): draw every frame. */
  get robotBusy() {
    // RIG-13: arms that are out move a little at rest, not under « animations réduites » nor in its own view.
    return this.rig.vestFlying === true || (!this.editable && this.rig.restless?.(this.steadyIndicators || !this.robot.visible) === true);
  }
  /** Whether R-01 wears its straitjacket: it is fetched late, a still picture must then be drawn again. */
  get vestWorn() {
    return this.rig.vestWorn === true;
  }
  private shadowsDirty = true;
  /** Shadow maps of pushed blocks, redrawn at most 5 times a second while they slide (ADR 0086). */
  private readonly pushedShadows = new PushedShadows();
  private shadowRedraws = 0;
  /**
   * Lights whose shadow alone must be redrawn (the projector or the robot lamp moved): the others
   * keep their cached map (docs/32 § 5, M4). `shadowsDirty` still redraws them all.
   */
  private readonly dirtyLights = new Set<T.Object3D>();
  private readonly shadowReach = new ShadowReach();
  /** The shadow-casting lights of this view (all created with it), found once. */
  private castingLights?: (T.Object3D & { shadow: T.LightShadow })[];
  /** The first shadow maps drawn (at once, or one light per frame behind a Neural Boot). */
  private shadowsWarm = false;
  /** Behind a Neural Boot: the lights whose first shadow map is still to draw, one per frame. */
  private shadowQueue?: (T.Object3D & { shadow: T.LightShadow })[];
  private shadowsOwed = false;
  private disposed = false;
  private changes = 0;
  /** Floor lines of the level (docs/54): one mesh, rebuilt in edit mode when a route or the ground changes. */
  private lines: FloorLines | undefined;
  private routes: Readonly<NonNullable<World['room']['routes']>> = [];
  /** The entities as authored (and as edited in edit mode): the ground the lines are painted on. */
  private readonly lineEntities = new Map<string, Entity>();
  private linesDirty = false;
  /** Edit mode: an object changed; the lines are built again only if their ground did (`groundKey`). */
  private groundTouched = false;
  private linesGround: string | undefined;
  /**
   * The routes the lines and tubes were last built from (JSON). A tool shows the routes again at
   * every move of the pointer, mostly unchanged: those are not built again (docs/55 § 11).
   */
  private linesBuilt: string | undefined;
  /** Builds of the lines and tubes so far (diagnostic for the tests: `data-route-builds`). */
  private lineBuilds = 0;
  /** Strength of the environment reflections (0: none) and whether materials wait for them. */
  private reflections = 0;
  private reflectionsDirty = false;
  private readonly nightGlow: number;
  private readonly blinking: boolean;
  /** Night glow now applied: the level's in a dark room, none in a room its ambience lights. */
  private idleGlow = 0;
  /** Indicators of imported controls, whose night glow follows the room's lighting. */
  private readonly glows: { setIdle(glow: number): void }[] = [];
  /** « Animations réduites » : blinking indicators stay steady (set by the session). */
  steadyIndicators = false;
  /** Increments when the view needs a new frame for reasons outside the world (resize, model, shadows). */
  get revision() { return this.changes; }
  /**
   * « Mode BD » (a preference of the player, « Réglages »): ink outline of the objects and flat
   * tones of light on them. Two switches, a material hidden and a uniform: nothing is rebuilt.
   */
  /** The player's brightness (HJ-2, the gear of the view): the exposure of the tone mapping, a uniform, nothing rebuilt. */
  set exposure(value: number) {
    if (this.renderer.toneMappingExposure === value) return;
    this.renderer.toneMappingExposure = value;
    this.changes++;
  }
  get comic() { return this.outlines.material.visible; }
  set comic(on: boolean) {
    // The uniform is shared by the views of the page, which follow the same preference.
    bdTones.value = on ? 1 : 0;
    if (this.outlines.material.visible === on) return;
    this.outlines.material.visible = on;
    this.changes++;
  }
  /** Run of the background shader warm-up; a new run or dispose() stops the previous one. */
  private warmRun = 0;
  /** Light sets to warm (set by the session), kept for the robot model that arrives later. */
  private warmPlan?: { lamp: boolean; laser?: boolean; spots: number };
  /** The head lamp counts among the lights of the room, lit or not: one set of programs for both. */
  private lampSteady = false;
  /** The lamp's shadow map once something was drawn in it. */
  private lampMap: T.LightShadow['map'] = null;
  /** The warm-up runs before the game shows (`warmAhead`): it draws by itself, no frame around it. */
  private warmFirst: { progress(share: number): void; end(): void } | undefined;
  /** What the warm-up has drawn once already (material, kind of mesh, set of lights). */
  private readonly warmed = new Set<string>();
  /** The sets of the projector were compiled once: not again for a robot model or another profile. */
  private warmedSpots = false;
  /** The first draws the next frames owe to the warm-up (warm-draw.ts). */
  private warmOwed: (WarmDraw & { readonly id: string })[] = [];
  /** A mesh left the scene before its draw (static batches built again): the pass is made once more. */
  private warmMissed = false;
  private width = 0;
  private height = 0;
  private hostWidth = 0;
  private hostHeight = 0;
  private readonly observer: ResizeObserver;
  readonly software: boolean | undefined;
  /** GPU and driver as the browser reports them (benchmark exports), when it does. */
  readonly gpuName: string | undefined;
  /** Camera volume of the closed room (orbit view never leaves it). */
  readonly interior: Interior | undefined;
  readonly textureLimit: number;

  constructor(
    private readonly host: HTMLElement, world: World, photo: RobotPhoto, private readonly model?: RoomModel,
    private kitPack?: KitPack, textures?: TextureSource,
    /** Edit mode (E1): no merged batches, every entity is its own object and can be replaced in place. */
    readonly editable = false,
    /**
     * The graphics profile of the first frame (OP-5): built in the profile it is shown in, the
     * view never builds the lights, shadow maps or reflections of another profile first.
     */
    profile?: GraphicsProfile,
    /** Imported models already loaded: the fixed props wear them at once, the merged decor is built once. */
    models?: ImportedModels,
  ) {
    if (profile) this.profile = profile;
    // The view also draws the lenses' layer (lot O3).
    this.camera.layers.enable(OPTIC_LAYER);
    // Imported textures arrive after the first frame: a loaded image asks for one more frame.
    let importedTextures = 0;
    const surfacePreview = surfacePreviewOptions(globalThis.location?.search);
    this.kit = new KitLibrary(this.surfaces = new SurfaceLibrary(textures, 256, () => {
      // The canvas goes to the next view once this one is disposed.
      if (this.disposed) return;
      this.changes++;
      // Diagnostic for tests and Studio: imported textures actually shown in this room.
      this.renderer.domElement.dataset.importedTextures = String(++importedTextures);
    }, surfacePreview.patternRelief, surfacePreview));
    // Light language of the level (content/light-language.ts): read once, a change rebuilds the view.
    const language = world.room.settings?.lightLanguage;
    this.nightGlow = nightGlow(language);
    this.blinking = blinks(language);
    // The visit's renderer (renderer-pool.ts): no new WebGL context for each scene.
    // The context's facts come from the pool: a query here would wait for the GPU to finish
    // freeing the previous scene (~300 ms measured).
    const { renderer, gpuName, textureLimit } = acquireRenderer();
    const canvas = renderer.domElement;
    canvas.setAttribute('aria-label', 'Vue 3D du robot et de la salle');
    this.gpuName = gpuName;
    this.software = this.gpuName === undefined ? undefined : /swiftshader|llvmpipe|software/i.test(this.gpuName);
    this.textureLimit = textureLimit;
    this.interior = roomInterior(world.room);
    this.renderer = renderer;
    if (editable) this.renderer.domElement.dataset.editLight = this.editLight;
    // Diagnostic: roots of a room GLB imported from Blender dressing this room.
    if (model) this.renderer.domElement.dataset.roomModel = String(model.nodes.size);
    this.renderer.info.autoReset = false;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.autoUpdate = false;
    // Highlights roll off instead of clipping to white; mid-tones and colours stay as authored.
    this.renderer.toneMapping = T.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1;
    this.projection = photoProjection(world.room, photo, this.scene);
    this.scene.background = new T.Color('#101d27');
    // Room lighting: ambient level and colour, optional overhead sun (closed rooms may omit it).
    this.scene.add(this.hemisphere, this.fill, this.contact.group.add(this.moved.group));
    const sun = this.sun;
    this.roomLights = new RoomLights(this.scene, world);
    // No glow on the robot's head lamp: seen from behind in third person it flashed white round the
    // head (greg, 2026-12-12); its beam shows where it lights.
    this.baseGlows = this.roomLights.glowLamps();
    this.animated = animatedEntities(world.room);
    const dark = world.room.floorPlan ? darkRooms(world.room.floorPlan, world.room.entities) : [];
    this.darkPlan = dark.includes(true);
    this.darkKey = JSON.stringify(dark);
    this.roomMask = new RoomLightMask(world.room.floorPlan, dark, editable, world.room.entities, ductBoxesFor(this.renderer.capabilities.maxFragmentUniforms));
    // A plan of several storeys: the storey above the robot is cut away while it is under it (GR-12).
    this.renderer.clippingPlanes = this.roomMask.storeyed && !editable ? [this.storeyCut] : [];
    // Every render (the frame, a photo, a thumbnail) first gives each lamp its room.
    this.scene.onBeforeRender = (_renderer, scene, camera) => {
      this.prepareLights(scene as T.Scene, camera, this.led());
    };
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.normalBias = 0.025;
    this.scene.add(sun, sun.target);
    this.engine = world.room.settings?.engine;
    this.setLighting(world.room.lighting, world);

    // Before any visual is built: decor that stands on something casts a shadow.
    markStanding(standingDecor(world.room.entities));
    // The walls the faces of the shell measure their corners against (lot GR-7).
    this.kit.shell = shellOf(world.room.entities);
    this.kit.ceilings = ceilingsOf(world.room.entities);
    this.kit.footless = footless(world.room.entities);
    const statics = [];
    this.fixedPosters = fixedPosters(world.room);
    const breeze = this.editable ? undefined : visuals.loaded('breeze');
    if (breeze) {
      this.breeze = new breeze.Breeze(world.room.entities.filter(drawnInPlay), entity => (isStatic(entity) || this.fixedPosters.has(entity.id)) && !this.animated.has(entity.id));
      if (this.breeze.mesh) this.scene.add(this.breeze.mesh);
      this.zoneResources.push(this.breeze);
    }
    this.playing = this.editable ? undefined : world.room.entities;
    const papers = this.editable ? undefined : visuals.loaded('papers');
    if (papers) this.zoneResources.push(this.papers = new papers.Papers());
    const scrapes = this.editable ? undefined : visuals.loaded('scrapes');
    if (scrapes) {
      this.zoneResources.push(this.scrapes = new scrapes.Scrapes());
      this.scene.add(this.scrapes.mesh);
    }
    let backstage = 0;
    for (const entity of world.room.entities) {
      // Backstage logic blocks are part of the simulation only: in play they have no object at all,
      // like a mesh the author hid (an invisible wall still collides, Config Mesh v34).
      if (!drawnInPlay(entity) && !this.editable) {
        if (entity.backstage) backstage++;
        continue;
      }
      if (!this.addEntity(entity)) statics.push(entity);
    }
    // Read by the browser tests: logic blocks kept out of the picture.
    if (!this.editable) this.renderer.domElement.dataset.backstage = String(backstage);
    if (this.editable) this.scene.add(...this.aids.objects);
    if (this.stillWindows.length) {
      const group = this.windows!.still(this.stillWindows);
      this.scene.add(group);
      this.outlines.add(group, 'agi-windows');
    }
    this.statics = statics;
    this.followSight(world.room);
    for (const { entity, start } of this.loosePosters) {
      if (this.sight) this.postersLater.push({ rooms: this.sight.zonesOf(entity.position, entity.size), start, loose: true });
      else start();
    }
    this.loosePosters = [];
    const doors = this.editable ? undefined : visuals.loaded('doorlight');
    if (doors) {
      this.doorLight = new doors.DoorLight(world.room.entities.filter(drawnInPlay), this.roomLights.glowLamps(), (x, y, z) => this.roomLights.roomAt(x, y, z));
      if (this.doorLight.count) this.scene.add(this.doorLight.mesh);
      this.zoneResources.push(this.doorLight);
    }
    const spill = this.editable || !world.room.floorPlan ? undefined : visuals.loaded('doorspill');
    if (spill) {
      this.doorSpill = new spill.DoorSpill(world.room.floorPlan!, world.room.entities, this.roomLights.glowLamps(), (x, y, z) => this.roomLights.roomAt(x, y, z), room => this.roomMask.ambienceOf(room));
      this.roomLights.through(this.doorSpill.stills);
    }
    const shades = this.editable ? undefined : visuals.loaded('fanshades');
    if (shades) {
      this.zoneResources.push(this.fanShades = new shades.FanShades(world.room.entities.filter(drawnInPlay)));
      if (this.fanShades.count) this.scene.add(this.fanShades.mesh);
    }
    const glass = this.editable ? undefined : visuals.loaded('panes');
    if (glass) {
      const panes = new glass.Panes(world.room.entities.filter(drawnInPlay), entity => this.dynamic.some(item => item.entity.id === entity.id));
      this.zoneResources.push(panes);
      this.scene.add(panes.mesh);
      for (const { entity, object } of this.dynamic) if (panes.leaves.has(entity.id)) object.add(panes.leaves.get(entity.id)!);
    }
    const lifts = this.editable ? undefined : visuals.loaded('liftlights');
    if (lifts) {
      this.zoneResources.push(this.liftLights = new lifts.LiftLights(world.room.entities));
      for (const { mesh } of this.liftLights.cabins) this.scene.add(mesh);
    }
    const living = this.editable ? undefined : visuals.loaded('living');
    if (living) {
      this.living = new living.LivingMachines(statics);
      if (this.living.count) this.scene.add(this.living.mesh);
      this.zoneResources.push(this.living);
    }
    if (models) this.dressStatics(entity => modelVisual(models, entity), true);
    this.buildStatics();
    this.followWalls();
    this.routes = world.room.routes ?? [];
    for (const entity of world.room.entities) this.lineEntities.set(entity.id, entity);
    this.buildLines(world.room.entities);

    this.loadBetaRobot(() => world.straitjacket);
    this.placeLamp(REST_AIM, 0);
    // The head lamp casts shadows when the profile leaves it a slot (dark rooms): a small map,
    // starting past the robot's own head, redrawn only while the lamp is on and the robot moves.
    this.lamp.shadow.mapSize.set(512, 512);
    this.lamp.shadow.camera.near = 0.12;
    // As far as the lamp's light goes: past the far plane of its shadow, three.js lights every
    // fragment, and the lamp lit through walls and shut doors there (greg, 2026-12-10).
    this.lamp.shadow.camera.far = this.lamp.distance;
    // Falling off as the distance (not its square): as bright near the robot, it lights far (GR-9).
    this.lamp.decay = 1;
    this.lamp.shadow.bias = -0.0008;
    this.lamp.shadow.normalBias = 0.02;
    this.robot.add(this.placeholder, this.lamp, this.lamp.target);
    // Shadow maps are cached (rendered only when the room changes): R-01 stays out of them, or
    // its shadow would stay where it was. Its own soft shadow follows it (ContactShadows).
    this.noCachedShadow(this.robot);
    // R-01 is one assembly: no line between its parts, whatever they do (RENDU-1).
    this.outlines.add(this.robot, ROBOT_INK);
    this.beam.frustumCulled = false;
    this.scene.add(this.robot, this.beam);

    host.prepend(canvas);
    this.hostWidth = host.clientWidth;
    this.hostHeight = host.clientHeight;
    this.observer = new ResizeObserver(([entry]) => {
      // Cached here so draw() never forces a synchronous layout read.
      this.hostWidth = entry ? Math.round(entry.contentRect.width) : host.clientWidth;
      this.hostHeight = entry ? Math.round(entry.contentRect.height) : host.clientHeight;
      this.changes++;
    });
    this.observer.observe(host);
    // `data-robot-model` (loading, then lowpoly) is set by the session at the first frame, once
    // the room is playable: the canvas is in the page earlier, while its shaders compile.
  }

  private box(color: string, w: number, h: number, d: number, x = 0, y = 0, z = 0) {
    let material = this.materials.get(color);
    if (!material) {
      material = new T.MeshStandardMaterial({ color, roughness: 0.86 });
      this.materials.set(color, material);
    }
    const mesh = new T.Mesh(this.cube, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    return mesh;
  }

  /** How open each door leaf is drawn (0 to 1), by entity: the light through it follows (GR-5c). */
  private readonly leaves = new Map<string, number>();
  /** What is behind the door of a cabinet (docs/172), of the room it was looked for in. */
  private behind: { readonly entities: readonly Entity[]; readonly doors: ReadonlyMap<string, string> } | undefined;

  /** Whether this object is behind a cabinet door that is shut, and drawn so: nobody sees it. */
  private shutIn(world: World, id: string) {
    const { entities } = world.room;
    if (this.behind?.entities !== entities) this.behind = { entities, doors: behindDoors(entities) };
    const door = this.behind.doors.get(id);
    return door !== undefined && !world.active(door) && !this.leaves.get(door);
  }

  private readonly ledAt = { at: new T.Vector3(), aim: new T.Vector3() };
  /** The head as last drawn (neck height, aim with the mood): the lamp follows it. */
  private readonly drawnHead: { lift: number; aim: [number, number, number] } = { lift: 0, aim: [0, 0, 0] };
  /**
   * The LED of R-01 in the world (lots GR-5b, GR-9): round the camera of the head, where the head
   * lamp is, looking where it looks. Nothing while the robot is not drawn.
   */
  private led() {
    if (!this.robot.visible || !this.robot.parent) return undefined;
    this.robot.updateMatrixWorld();
    const { at, aim } = this.ledAt;
    this.lamp.getWorldPosition(at);
    this.lamp.target.getWorldPosition(aim);
    aim.sub(at).normalize();
    return this.ledAt;
  }

  /** R-01 drawn at its size in the level; a small one looks from nearer the walls. */
  private sizeRobot(scale: number) {
    if (this.robot.scale.x === scale) return;
    this.robot.scale.setScalar(scale);
    // Read by the browser tests.
    this.expose('robotScale', String(scale));
    this.changes++;
  }

  /** The head lamp in the robot's own frame (heading applied by its group): eye, aim, neck. */
  private placeLamp(aim: readonly number[], head: number, ahead = 0) {
    const lamp = robotLampEmitter([0, 0, 0], 0, head, aim, ahead);
    this.lamp.position.set(...lamp.origin);
    this.lamp.target.position.set(...lamp.origin.map((value, axis) => value + lamp.cone!.direction[axis]! * 2) as [number, number, number]);
  }

  /** Edit view lighting (work light, every lamp lit, or the room as it starts). */
  setEditLight(mode: EditLight) {
    if (!this.editable || mode === this.editLight) return;
    const look = this.lookProfile;
    this.editLight = mode;
    this.renderer.domElement.dataset.editLight = mode;
    // Leaving the work light (or coming back to it) changes the look budget: lights, shadows, filter.
    if (look !== this.lookProfile) this.applyShadowPlan();
    if (this.world && this.lighting) this.setLighting(this.lighting, this.world);
    this.changes++;
  }

  /** Shows the debug layers asked for (Studio, Tests panel); a new frame follows. */
  setDebug(layers: DebugLayers) {
    this.debugLayers = layers;
    this.changes++;
    if (this.debug || !Object.values(layers).some(Boolean)) return;
    // First layer ticked: the overlay's module (geometry of colliders, cones, zones, rays) loads now.
    void import('./debug-layers').then(module => {
      if (this.disposed || this.debug) return;
      this.debug = { module, overlay: new module.DebugOverlay() };
      this.scene.add(this.debug.overlay.group);
      this.changes++;
    });
  }

  draw(world: World, orbit: Orbit, zoom: number, scale: number, ticks: number, lamp: boolean, look: RobotLook) {
    // Lamps edited (LAMPES-1): their programs are built first, the last picture stays meanwhile.
    if (this.lightsHeld) return;
    // Edits since the last frame rebuild the lines once, never more often than frames are drawn.
    if (this.linesDirty || this.groundTouched) this.refreshLines();
    this.stage(world, orbit, zoom, scale, ticks, lamp, look);
    // After the cut-away of this frame: the merged structure shows what the frame shows (OP-12).
    if (this.editable) this.syncEditBatches();
    this.payWarmDraws();
    // The queue of first shadow maps is through and something changed meanwhile: all again.
    if (this.shadowsOwed && !this.shadowQueue) {
      this.shadowsOwed = false;
      this.shadowsDirty = true;
    }
    const pushed = this.pushedShadows.due(world.seconds, this.shadowsDirty);
    if (pushed.redraw) this.shadowsDirty = true;
    // A redraw still owed (the block slides on): the next frame comes even if nothing else moves.
    if (pushed.waiting) this.changes++;
    if (this.shadowsDirty || this.dirtyLights.size || this.shadowQueue) {
      if (!this.castingLights) {
        this.castingLights = this.lights();
        // Lights created since the last plan (projection spots) take the level's filter too.
        const radius = SHADOW_RADIUS[shadowFilter(this.lookProfile, this.engine)];
        for (const light of this.castingLights) light.shadow.radius = radius;
      }
      // Behind a Neural Boot (greg, 2026-12-14), the first shadow maps are drawn one light per
      // frame (all of them at once: the longest freeze of the load), the boot moving in between.
      const started = this.shadowsDirty && !this.shadowsWarm && !this.editable && bootPacing();
      if (started) this.shadowQueue = [...this.castingLights];
      // A change while the queue runs: every map is drawn again once it is through.
      else if (this.shadowQueue && (this.shadowsDirty || this.dirtyLights.size)) this.shadowsOwed = true;
      const next = this.shadowQueue?.shift();
      for (const light of this.castingLights) {
        // Before Three.js creates the map: ours has no colour image to keep (shadow-target.ts).
        leanShadowMap(this.renderer, light as T.Light & { shadow: T.LightShadow });
        light.shadow.autoUpdate = false;
        light.shadow.needsUpdate = this.shadowQueue ? light === next || (this.dirtyLights.has(light) && !this.shadowQueue.includes(light)) : this.shadowsDirty || this.dirtyLights.has(light);
        // The lamp is off: nobody reads its map, drawn again when it is lit (`lampShadowKey`). Drawn
        // once all the same: some drivers finish a program again when a real map replaces none.
        if (light === this.lamp && !this.lamp.intensity && light.shadow.map === this.lampMap) light.shadow.needsUpdate = false;
        if (light === this.lamp && light.shadow.needsUpdate) this.lampMap = light.shadow.map;
      }
      this.shadowsWarm = true;
      if (this.shadowQueue) {
        if (this.shadowQueue.length) this.changes++;
        else this.shadowQueue = undefined;
      }
      this.renderer.shadowMap.needsUpdate = true;
      // Diagnostics: frames whose shadow maps were redrawn (tests of ADR 0086).
      this.renderer.domElement.dataset.shadowRedraws = String(++this.shadowRedraws);
    } else this.renderer.shadowMap.needsUpdate = false;
    this.shadowsDirty = false;
    this.dirtyLights.clear();
    this.renderer.info.reset();
    // View-space clip planes of the projector's mirror images (they follow the camera).
    this.camera.updateMatrixWorld();
    setProjectionClip(this.projection.clips, this.camera);
    if (this.reflectionsDirty) this.applyReflections();
    if (this.projections.size) this.shadeProjections();
    const { shade } = this;
    if (shade) {
      // The matrices of this frame, worked out once: here rather than by the render.
      this.scene.updateMatrixWorld();
      this.scene.matrixWorldAutoUpdate = false;
      shade.follow(leaf => this.leaves.get(leaf.id) === 0 && world.visible(leaf));
      shade.hide(this.scene, this.camera, this.renderer.domElement.height, this.renderer.shadowMap.needsUpdate, this.renderer.clippingPlanes.length ? this.storeyCut.constant : Infinity);
    }
    this.renderer.render(this.scene, this.camera);
    if (shade) {
      this.scene.matrixWorldAutoUpdate = true;
      shade.restore();
      this.expose('wallShade', String(shade.hidden));
    }
    for (const picture of this.projections.values()) picture.light(this.renderer, this.camera);
    if (this.editable && this.inset && !look.cinematic) this.drawInset(this.inset);
    if (this.environmentLater) this.buildEnvironmentLater();
    // Diagnostics: lit materials that keep lamps in their room (« off » without a floor plan).
    const mask = this.roomMask.active ? String(this.roomMask.patched) : 'off';
    if (this.renderer.domElement.dataset.roomMask !== mask) this.renderer.domElement.dataset.roomMask = mask;
  }

  /**
   * Prepares the first frame without drawing it: the scene in the state of that frame, then its
   * shader programs compiled with `compileAsync` (docs/32 § 6, C3). Where the browser compiles in
   * parallel (KHR_parallel_shader_compile) the page stays responsive until they are ready;
   * elsewhere the first draw still waits for their link (linking them one per frame was measured:
   * no gain, and ten more frames before the room is playable).
   */
  async precompile(world: World, orbit: Orbit, zoom: number, scale: number, ticks: number, lamp: boolean, look: RobotLook): Promise<void> {
    // Behind a Neural Boot (docs/196): R-01 in the scene first, or its first draw would come cold in
    // the room's first frame, a freeze of the mini-world. A slow network is not waited for long.
    if (bootPacing() && !this.editable) {
      await Promise.race([this.robotArrival, new Promise<void>(resolve => { setTimeout(resolve, ROBOT_ARRIVAL_MS); })]);
      if (this.disposed) return;
    }
    this.stage(world, orbit, zoom, scale, ticks, lamp, look);
    this.camera.updateMatrixWorld();
    // The lamps' room mask patches the lit materials before their programs are built.
    this.prepareLights(this.scene, this.camera);
    if (this.reflectionsDirty) this.applyReflections();
    // Behind a Neural Boot (greg, 2026-12-14): without parallel compilation (Firefox, software
    // rendering) the first draw would link every program in one frozen task, and some stacks
    // finish them only at their first draw: linked, sent and drawn a few at a time instead, the
    // boot drawing and moving between two slices.
    if (bootPacing() && !this.editable) await this.compileInSlices();
    else await this.renderer.compileAsync(this.scene, this.camera).catch(() => undefined);
    // A view that never plays (edit mode) has no warm-up to release them later.
    if (!this.disposed && !this.renderer.getContext().isContextLost()) releaseLinkedShaders(this.renderer);
  }

  /**
   * The scene's programs built and linked one object at a time (one per material and kind of
   * mesh), then its textures sent: each slice at most BOOT_SLICE_MS, a gap for the boot after it.
   * A program is linked for good when its uniforms are read (what the first draw would wait for).
   */
  private async compileInSlices(root: T.Object3D = this.scene) {
    const firsts = new Map<string, T.Object3D>();
    const textures = new Set<T.Texture>();
    root.traverse(object => {
      const material = (object as T.Mesh).material as T.Material | T.Material[] | undefined;
      if (!material || !(object instanceof T.Mesh || object instanceof T.Points || object instanceof T.Line || object instanceof T.Sprite)) return;
      for (const one of Array.isArray(material) ? material : [material]) {
        const kind = `${one.uuid}:${(object as T.InstancedMesh).isInstancedMesh ? 'i' : ''}${(object as T.SkinnedMesh).isSkinnedMesh ? 's' : ''}${object.type}`;
        if (!firsts.has(kind)) firsts.set(kind, object);
        for (const value of Object.values(one)) if (value instanceof T.Texture && !(value as T.Texture & { isRenderTargetTexture?: boolean }).isRenderTargetTexture) textures.add(value);
      }
    });
    let since = performance.now();
    const slice = async () => {
      if (performance.now() - since < BOOT_SLICE_MS) return;
      await sliceGap();
      since = performance.now();
    };
    // Where the browser links in parallel, it does so without blocking the page.
    if (this.renderer.extensions.has('KHR_parallel_shader_compile')) await this.renderer.compileAsync(root, this.camera, this.scene).catch(() => undefined);
    else for (const object of firsts.values()) {
      if (this.disposed || this.renderer.getContext().isContextLost()) return;
      // Its parents' matrices are already up to date (stage); an object alone keeps them.
      const materials = this.renderer.compile(object, this.camera, this.scene);
      for (const material of materials) (this.renderer.properties.get(material) as { currentProgram?: { getUniforms(): unknown } }).currentProgram?.getUniforms();
      await slice();
    }
    for (const texture of textures) {
      if (this.disposed || this.renderer.getContext().isContextLost()) return;
      if (texture.image) this.renderer.initTexture(texture);
      await slice();
    }
    if (root === this.scene) await this.warmDraws([...firsts.values()], slice);
  }

  /**
   * Some graphics stacks (software rendering, some drivers) finish a program only at its first
   * draw: each kind of object is drawn once alone, on one pixel of the view, with the room's lights (same
   * programs as the real frame), before the first frame. The pixel read waits for the draw.
   */
  private async warmDraws(objects: T.Object3D[], slice: () => Promise<void>) {
    const gl = this.renderer.getContext();
    const pixel = new Uint8Array(4);
    const drawn: T.Object3D[] = [];
    this.scene.traverse(object => { if ((object as T.Mesh).isMesh || (object as T.Points).isPoints || (object as T.Line).isLine || (object as T.Sprite).isSprite) drawn.push(object); });
    const saved = drawn.map(object => [object.visible, object.frustumCulled] as const);
    const shadows = this.renderer.shadowMap.needsUpdate;
    const restore = () => drawn.forEach((object, index) => { const [visible, culled] = saved[index]!; object.visible = visible; object.frustumCulled = culled; });
    try {
      for (const object of objects) {
        if (this.disposed || gl.isContextLost()) return;
        const index = drawn.indexOf(object);
        if (index < 0 || !saved[index]![0]) continue;
        for (const other of drawn) other.visible = false;
        object.visible = true;
        object.frustumCulled = false;
        this.renderer.shadowMap.needsUpdate = false;
        // In the view's own image (its formats), one pixel only: hidden under the boot.
        this.renderer.setScissor(0, 0, 1, 1);
        this.renderer.setScissorTest(true);
        this.renderer.render(this.scene, this.camera);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
        this.renderer.setScissorTest(false);
        restore();
        await slice();
      }
    } finally {
      restore();
      this.renderer.setScissorTest(false);
      this.renderer.shadowMap.needsUpdate = shadows;
    }
  }

  /** The scene and camera as the next frame shows them (no GPU work). */
  private stage(world: World, orbit: Orbit, zoom: number, scale: number, ticks: number, lamp: boolean, look: RobotLook) {
    const debug = this.debug;
    if (debug && (this.debugLayers.colliders || this.debugLayers.lights || this.debugLayers.zones || this.debugLayers.optics || this.debugLayers.physics || debug.overlay.group.children.some(child => child.visible))) {
      if (debug.overlay.update(world, this.debugLayers)) this.changes++;
      const counts = debug.overlay.counts;
      this.renderer.domElement.dataset.debugLayers = `${this.debugLayers.colliders ? counts.colliders : 0},${this.debugLayers.lights ? counts.lights : 0},${this.debugLayers.zones ? counts.zones : 0},${this.debugLayers.optics ? counts.optics : 0},${this.debugLayers.physics ? counts.physics : 0}`;
      const filled = String(this.debugLayers.colliders ? debug.overlay.filled : 0);
      if (this.renderer.domElement.dataset.collisionFill !== filled) this.renderer.domElement.dataset.collisionFill = filled;
      // Why each beam ended (Lab): written when it changes, read by the debug panel.
      if (this.debugLayers.optics) {
        const label = (id: string) => world.room.entities.find(entity => entity.id === id)?.label ?? id;
        const reasons = world.opticalResult.ends.map(({ source, end }) => `${label(source)} : ${debug.module.opticReason(end, label)}`).join('\n');
        if (this.renderer.domElement.dataset.opticReasons !== reasons) this.renderer.domElement.dataset.opticReasons = reasons;
      }
      // What the movement is doing (Lab, ADR 0132): written when it changes, read by the monitor.
      const reading = this.debugLayers.physics ? debug.overlay.physicsReading : '';
      if ((this.renderer.domElement.dataset.physicsProbe ?? '') !== reading) this.renderer.domElement.dataset.physicsProbe = reading;
    }
    const { hostWidth, hostHeight } = this;
    const factor = Math.min(scale, 1920 / Math.max(1, hostWidth), 1080 / Math.max(1, hostHeight));
    const width = Math.max(1, Math.floor(hostWidth * factor));
    const height = Math.max(1, Math.floor(hostHeight * factor));
    if (width !== this.width || height !== this.height || this.lensShift !== this.appliedShift || this.lensRise !== this.appliedRise) {
      this.width = width;
      this.height = height;
      this.camera.aspect = width / height;
      this.renderer.setSize(width, height, false);
      this.outlines.setViewport(hostWidth, hostHeight, height);
      // The terminal's split view (docs/47 § 5): the picture's centre moves right, under the text.
      this.appliedShift = this.lensShift;
      this.appliedRise = this.lensRise;
      if (this.lensShift || this.lensRise) this.camera.setViewOffset(width, height, -this.lensShift * width, this.lensRise * height, width, height);
      else this.camera.clearViewOffset();
      this.camera.updateProjectionMatrix();
    }
    let posed = false;
    let indicators = false;
    if (this.beltsLoose) {
      this.beltsLoose = false;
      if (visuals.get('machines').joinBelts([...this.staticBelts, ...this.dynamic])) this.changes++;
    }
    if (this.staticBelts.length) {
      for (const key of new Set(this.staticBelts.map(item => item.belt.key))) {
        const lot = new (visuals.get('machines').BeltLot)(this.staticBelts.filter(item => item.belt.key === key));
        this.scene.add(lot.mesh);
        this.beltLots.push(lot);
      }
      this.staticBelts = [];
    }
    for (const lot of this.beltLots) if (lot.update(id => world.beltTravel(id), entity => world.visible(entity))) this.changes++;
    this.slimes?.begin();
    this.jacks?.begin();
    for (const item of this.dynamic) {
      const { entity, object } = item;
      // Edit mode shows the document: every entity (hidden markings too) at its authored place.
      // A piece being tried (« Essayer ») stays shown even where the view cuts its wall away.
      object.visible = (this.editable ? !this.hiddenIds.has(entity.id) && (!this.cutIds.has(entity.id) || this.trials.has(entity.id)) && (!this.live || (!neverDrawn(entity) && world.visible(entity))) : !neverDrawn(entity) && world.visible(entity) && !this.shutIn(world, entity.id)) && item.shown !== false;
      // An animated visual is where its animation puts it (an entity being dragged in the editor comes first).
      let [x, y, z] = this.still ? item.place ?? entity.position : item.slime ? slimePlace(entity.position, world.position(entity), item.place) : item.place ?? world.position(entity);
      const dragged = this.editable ? this.previews.get(entity.id) : undefined;
      if (dragged) {
        // Dragged from its place in the room: an animated pose moves by the same amount.
        x += dragged[0] - entity.position[0];
        y += dragged[1] - entity.position[1];
        z += dragged[2] - entity.position[2];
      }
      const mechanism = entity.mechanism;
      const trial = this.editable ? this.trials.get(entity.id) : undefined;
      if (trial !== undefined && !item.place) {
        // « Essayer » (lot OU-3b): the piece drawn at a share of its action, the document unchanged.
        let turn = 0;
        let axis: 0 | 1 | 2 = 1;
        if (mechanism?.type === 'door') ({ position: [x, y, z], turn, axis } = doorPose(entity, [x, y, z], trial));
        else if (mechanism?.type === 'slider') [x, y, z] = [x + trial * mechanism.travel[0], y + trial * mechanism.travel[1], z + trial * mechanism.travel[2]];
        else if (mechanism?.type === 'elevator') y += trial * mechanism.travel;
        item.trial ??= { rest: object.quaternion.clone(), turn: 0, share: 0 };
        // Drawn again once posed (the frame may have been drawn before this pose).
        if (item.trial.share !== trial) {
          item.trial.share = trial;
          this.changes++;
        }
        if (item.trial.turn !== turn) {
          item.trial.turn = turn;
          object.quaternion.setFromAxisAngle(WORLD_AXES[axis], turn).multiply(item.trial.rest);
          this.shadowMoved(entity, object);
        }
      } else if (item.trial) {
        object.quaternion.copy(item.trial.rest);
        item.trial = undefined;
        this.shadowMoved(entity, object);
        this.changes++;
      }
      if (!this.still && !item.place && mechanism?.type === 'door') {
        // The world opens a door at once; its leaf is drawn sliding or turning there (docs/engine/28).
        const open = world.active(entity.id);
        item.door ??= { motion: new DoorMotion(open, world.seconds), rest: object.quaternion.clone(), turn: 0 };
        const { progress, moving } = item.door.motion.update(open, world.seconds, doorSeconds(entity));
        this.leaves.set(entity.id, progress);
        const closed: [number, number, number] = open && !mechanism.swing
          ? [x - mechanism.travel[0], y - mechanism.travel[1], z - mechanism.travel[2]] : [x, y, z];
        const pose = doorPose(entity, closed, progress);
        [x, y, z] = pose.position;
        if (item.door.turn !== pose.turn) {
          // About the world axis of its hinge line, after its own orientation (yaw of the model).
          item.door.turn = pose.turn;
          object.quaternion.setFromAxisAngle(WORLD_AXES[pose.axis], pose.turn).multiply(item.door.rest);
          this.shadowMoved(entity, object);
        }
        if (moving) this.changes++;
      }
      if (item.words && object.visible) {
        const words = world.words(item.words.text);
        if (words !== item.words.shown) {
          item.words.write(item.words.shown = words);
          this.changes++;
        }
      }
      if (!this.still && !item.place && mechanism?.type === 'decal') {
        // A printed sheet is drawn coming out of its printer while the page prints (docs/engine/29).
        const printer = world.printerOf(entity.id);
        const progress = printer ? world.printProgress(printer.id) : 0;
        if (printer && progress > 0 && progress < 1) {
          object.visible = item.shown !== false;
          const slot = printer.model ? (kitAssetRules[printer.model] as KitAssetRule).slot : undefined;
          [x, y, z] = visuals.get('machines').sheetPosition(printer, world.position(printer), entity, [x, y, z], progress, slot);
          this.changes++;
        }
      }
      if (this.still && !item.place && mechanism?.type === 'security-camera') {
        // Lot CM-1: in the editor the head looks where it is aimed (the middle of its sweep, its pitch).
        const yaw = frontYaw(entity) + mechanism.yaw;
        const pitch = cameraHeadPitches(entity.model) ? mechanism.pitch : 0;
        if (object.rotation.order !== 'YXZ' || object.rotation.y !== yaw || object.rotation.x !== pitch) {
          object.rotation.set(pitch, yaw, 0, 'YXZ');
          this.changes++;
        }
      }
      if (!this.still && !item.place && mechanism?.type === 'security-camera') {
        // The head turns about its centre: yaw of the sweep, then pitch down (docs/engine/29).
        const pose = world.cameraPose(entity.id);
        const pitch = pose && cameraHeadPitches(entity.model) ? pose.pitch : 0;
        if (pose && (object.rotation.order !== 'YXZ' || object.rotation.y !== pose.yaw || object.rotation.x !== pitch)) {
          object.rotation.set(pitch, pose.yaw, 0, 'YXZ');
          this.changes++;
        }
      }
      // RIG-11: a thing taken starts from where it was drawn; a thing put down goes where it lands.
      // Looked at only when what the hands hold has changed (the list is another one then).
      if (!this.editable && this.rig.grip && this.gripView.things !== world.heldObjects) {
        // MAINS-1: the hands are the game's choice; put down, the hands that held it.
        const grip = this.gripView, was = grip.by.get(entity.id), by = world.handOf(entity);
        if (by && !was) grip.events.push({ id: entity.id, kind: 'take', at: object.position.toArray(), size: [...entity.size], by, heavy: world.heavyObject === entity });
        else if (was && !by) grip.events.push({ id: entity.id, kind: 'put', at: [x, y, z], size: [...entity.size], by: was, ...(world.flights.some(flight => flight.entity === entity) ? { thrown: true } : {}) });
      }
      if (object.position.x !== x || object.position.y !== y || object.position.z !== z) {
        object.position.set(x, y, z);
        if (!this.strayed.has(entity.id)) {
          this.strayed.add(entity.id);
          // Known to move from the start, in play: its shadow follows it already.
          if (this.editable || (staysPut(entity) && !this.animated.has(entity.id))) this.contactDirty = true;
        }
        // A block pushed in play: its shadow map at most 5 times a second, exact at rest (ADR 0086).
        if (!this.still && mechanism?.type === 'push-block') {
          if (castsShadow(entity)) this.pushedShadows.slid();
        } else this.shadowMoved(entity, object);
      }
      // A pushed block that pivoted turns its model about the vertical (ADR 0151), from its own turn.
      if (!this.still && mechanism?.type === 'push-block') {
        // Its authored angle is in the model's own turn as well as in the block's.
        const base = (object.userData.agiBaseYaw ??= object.rotation.y - (entity.angle ?? 0) * Math.PI / 180) as number;
        const yaw = base + world.blockAngle(entity), lean = world.blockLean(entity);
        if (lean || object.userData.agiLean) {
          // On a robot that climbs: along the slope, as the robot under it.
          object.rotation.set(-Math.atan(lean?.[1] ?? 0), yaw, Math.atan(lean?.[0] ?? 0), lean?.[0] ? 'ZYX' : 'XYZ');
          object.userData.agiLean = lean !== undefined;
        }
        if (object.rotation.y !== yaw) {
          object.rotation.y = yaw;
          if (castsShadow(entity)) this.pushedShadows.slid();
        }
      }
      // A bulky thing in both hands turns with R-01, and stays as it was put down (MAINS-3).
      if (!this.still && !mechanism && entity.grippable) {
        const base = (object.userData.agiBaseYaw ??= object.rotation.y) as number;
        const yaw = base + world.angle(entity.id);
        if (object.rotation.y !== yaw) {
          object.rotation.y = yaw;
          this.shadowMoved(entity, object);
          this.changes++;
        }
      }
      if (mechanism && 'axis' in mechanism && mechanismTraits[mechanism.type].rotates) {
        let angle = world.angle(entity.id);
        // A control drawn with its own handle (lot ACT-2) turns the handle alone; its mount stays.
        // The handle lives in the frame of the turned model: a quarter turn swaps the world's x and z.
        const handle = object.userData[TURNING_PART] as T.Object3D | undefined;
        const turning = handle ?? object;
        const axis = handle && mechanism.axis !== 'y' && visualQuarterTurns(entity) % 2 ? (mechanism.axis === 'x' ? 'z' : 'x') : mechanism.axis;
        // Without a handle it turns whole: what it stands on turns it about the vertical first (PORTER-2).
        const under = !handle && !this.still && world.carriesDecor ? world.riderAngle(entity.id) : 0;
        if (axis === 'y') angle += under;
        else if (under || object.userData.agiRiderTurn) {
          const rest = (object.userData.agiBaseYaw ??= object.rotation.y) as number;
          object.userData.agiRiderTurn = under;
          if (object.rotation.y !== rest + under) {
            object.rotation.order = 'YXZ';
            object.rotation.y = rest + under;
            this.shadowMoved(entity, object);
            this.changes++;
          }
        }
        if (turning.rotation[axis] !== angle) {
          turning.rotation[axis] = angle;
          this.shadowMoved(entity, object);
        }
        // A gimbal mirror also pitches around its horizontal axis (lot O6, same frame as the optics).
        if (mechanism.type === 'mirror' && mechanism.gimbal && mechanism.axis === 'y') {
          const tilt = -world.tilt(entity.id);
          if (object.rotation.order !== 'YXZ' || object.rotation.x !== tilt) {
            object.rotation.order = 'YXZ';
            object.rotation.x = tilt;
            this.shadowMoved(entity, object);
          }
        }
      }
      // What goes along with something R-01 moves turns with it, whatever way it lies (PORTER-1, PORTER-2).
      // A control without a handle of its own turns whole, just above.
      const whole = mechanism && 'axis' in mechanism && mechanismTraits[mechanism.type].rotates && !object.userData[TURNING_PART];
      if (!this.still && !whole && world.carriesDecor && world.riderOn(entity.id) !== undefined) {
        const turn = world.riderAngle(entity.id);
        if (((object.userData.agiRiderTurn as number | undefined) ?? 0) !== turn) {
          const rest = (object.userData.agiRiderRest ??= object.quaternion.clone()) as T.Quaternion;
          object.userData.agiRiderTurn = turn;
          object.quaternion.setFromAxisAngle(WORLD_AXES[1], turn).multiply(rest);
          this.shadowMoved(entity, object);
          this.changes++;
        }
      }
      if (entity.jacks && this.jacks?.pose(entity, object, this.still ? undefined : world.jacks?.pose(entity.id))) {
        this.shadowMoved(entity, object);
        this.changes++;
      }
      const life = item.slime ? this.lifeNow(entity) : undefined;
      if (item.slime && this.slimes?.pose(entity, object, this.still ? undefined : world.slimes?.actor(entity.id), world.player, this.camera, this.renderer.domElement.height, this.still, item.slime, item.slime.size ? this.limitsNow(entity) : undefined, life, world.seconds, this.still ? undefined : lookedAt(world, life))) this.changes++;
      if (item.capsule) {
        const pose = world.capsules.pose(entity.id);
        if (pose && item.capsule.update(pose)) {
          this.outlines.repose(item.capsule.object);
          this.shadowMoved(entity, object);
          this.changes++;
        }
      }
      // The belt's surface scrolls by what the simulation ran (still in the editor).
      item.belt?.update(object.position, this.still ? 0 : world.beltTravel(entity.id), object.visible);
      const puppet = isPuppet(entity);
      if (object.visible && item.walker?.update(object, world.seconds, puppet ? puppetWork(entity, world, this.camera, object, this.still, this.lifeNow(entity)) : this.still && entity.companion ? undefined : workOf(entity, world, this.lifeNow(entity)))) {
        this.changes++;
        // The gestures of CLERK or of a Z-PET leave its shadow as it is: drawn again with each picture, it would cost more than it shows.
        if (!puppet) this.shadowMoved(entity, object);
      }
      if (item.mount?.update(object.position, frontYaw(entity), object.visible)) this.changes++;
      // The sign of a hole blinks while R-01 is within a metre of it (PLATEFORMES-1), in play.
      if (!this.editable && pitOf(entity)) {
        const sign = object.getObjectByName('pit-sign') as T.Mesh | undefined;
        const [px, , pz] = world.player;
        const near = Math.abs(px - entity.position[0]) < entity.size[0] / 2 + 1 && Math.abs(pz - entity.position[2]) < entity.size[2] / 2 + 1;
        const lit = !near || Math.floor(world.seconds * 4) % 2 === 0;
        const count = lit ? Infinity : sign?.userData.signFrom as number;
        if (sign && sign.geometry.drawRange.count !== count) {
          sign.geometry.setDrawRange(0, count);
          this.changes++;
        }
      }
      const shown = this.editable || (entity.mechanism?.type === 'security-camera' && entity.mechanism.cone && world.inputValue(entity.id, 'in') !== false);
      if (item.cone?.update(object, object.visible && !!shown, !this.still && world.cameraSees(entity.id))) {
        this.changes++;
        // Diagnostic for tests (OUTILS-3): the cameras whose cone is drawn.
        this.renderer.domElement.dataset.viewCones = String(this.dynamic.filter(other => other.cone?.mesh.visible).length);
      }
      if (item.rig && !item.posed && !(item.walker && (puppet || hasBodyJoints(entity.model)))) {
        // Parts and clips follow the inputs over simulation time (deterministic, visual only).
        const value = world.inputValue(entity.id, 'value');
        const { changed, moving } = item.rig.update(world.active(entity.id), value, world.seconds, workOf(entity, world));
        if (moving) this.changes++;
        if (changed) {
          this.shadowMoved(entity, object);
          posed = true;
        }
      }
      if (item.indicator) {
        // A temporary state blinks on the common clock (the frame signature holds its phase).
        const lit = world.active(entity.id) && (!this.blinks || !world.temporary(entity.id) || blinkOn(world.seconds));
        if (lit !== item.lit) {
          item.lit = lit;
          item.indicator(lit);
          indicators = true;
        }
      }
    }
    this.slimes?.end(this.comic);
    this.jacks?.end();
    this.drawPieces(world);
    // Light through the openings follows their leaves (lot GR-5c); in the editor, every door is open.
    if (this.roomMask.openSpills(leaf => this.editable ? 1 : this.leaves.get(leaf))) this.changes++;
    // Pieces of line on a floor hatch follow it (docs/54 § 4.3).
    this.lines?.follow();
    // Signal cables glow with their object, blinking like its indicator (docs/55 § 8.2).
    if (this.lines?.light(id => (world.active(id) && (!this.blinks || !world.temporary(id) || blinkOn(world.seconds)) ? ACTIVE_GLOW : 0))) this.changes++;
    // Diagnostic for tests: the indicators lit in the last frame drawn, written when one changes.
    if (indicators) this.renderer.domElement.dataset.indicatorsLit = this.dynamic.filter(item => item.lit).map(item => item.entity.id).join(',');
    // Diagnostic for tests and the Studio: pose of the articulated models, written when it changes.
    if (posed || (this.renderer.domElement.dataset.modelParts === undefined && this.dynamic.some(item => item.rig))) this.renderer.domElement.dataset.modelParts = this.dynamic.filter(item => item.rig).map(item => `${item.entity.id}: ${item.rig!.describe()}`).join('; ');
    for (const { entity, screen } of this.screens.values()) {
      const view = this.screenView(world, entity);
      if (view && screen.update(view, world.seconds)) this.changes++;
    }
    if (this.screens.size) this.expose('consoleScreens', this.consoleKey(world));
    if (this.ziaScreens.size) {
      // Only the nearest few move (greg, answer 104); the others keep their last picture.
      const moving = visuals.get('screens').animatedZiaScreens(this.ziaScreens.values(), world.player);
      let key = '';
      for (const item of this.ziaScreens.values()) {
        if (item.painted && !moving.has(item) && !visuals.get('screens').changesAlone(item.entity, world.player)) continue;
        const view = this.screenOf(world, item.entity);
        if (item.screen.update(view, world.seconds)) this.changes++;
        item.painted = true;
        key += `${item.entity.id}:${view.face ?? view.image ?? view.mode}${view.gaze ? `@${view.gaze.join(',')}` : ''};`;
      }
      this.expose('ziaScreens', key);
    }
    if (this.projections.size) {
      const shown: string[] = [];
      for (const [picture, view] of this.projectorViews(world)) {
        const { id } = picture.entity;
        const item = this.dynamic.find(other => other.entity.id === id);
        if (!item) continue;
        if (picture.update(view, item.object.visible && this.projecting(world, picture.entity), item.object.position, world.seconds)) this.changes++;
        shown.push(`${id}:${picture.group.visible ? picture.placed : 'off'}`);
      }
      this.expose('projectors', shown.join(';'));
    }
    if (this.lastOptics !== world.opticalResult) {
      this.lastOptics = world.opticalResult;
      this.beam.geometry.dispose();
      this.beam.geometry = new T.BufferGeometry();
      this.beam.geometry.setAttribute('position', new T.Float32BufferAttribute(world.opticalResult.segments.flatMap(segment => [...segment.start, ...segment.end]), 3));
      this.beam.geometry.setAttribute('color', new T.Float32BufferAttribute(world.opticalResult.segments.flatMap(({ rgb }) => [...rgb, ...rgb]), 3));
      this.beam.visible = world.opticalResult.segments.length > 0;
    }
    this.robot.position.set(...world.player);
    this.sizeRobot(world.size.scale);
    if (this.renderer.clippingPlanes.length) {
      const cut = this.roomMask.cutAbove(world.player[1], world.player[0], world.player[2]) ?? 1e6;
      if (this.storeyCut.constant !== cut) {
        this.storeyCut.constant = cut;
        this.renderer.domElement.dataset.storeyCut = cut < 1e6 ? cut.toFixed(2) : 'none';
        this.changes++;
      }
    }
    // Heading only: the suspension (rig) gives each track its height and slope and keeps the
    // chassis nearly level.
    this.heading.setFromAxisAngle(this.up, world.heading);
    this.robot.quaternion.copy(this.heading);
    const pose = this.suspension.update(world);
    // RIG-18: on a flight of human steps the humanoid walks. Asked
    // before the pose (the hull goes where the gait puts it). Facing up or down the flight within 20° it
    // walks, beyond 35° it rides its tracks as before, in between a share of each. In the units of
    // the model (a robot drawn half as big climbs steps twice as high).
    const flight = this.rig.climb ? world.stairsUnder() : undefined;
    if (flight) {
      const scale = world.size.scale;
      const share = Math.max(0, Math.min(1, (Math.abs(flight.facing) - 0.819) / (0.94 - 0.819)));
      this.stairFlight.riser = flight.riser / scale;
      this.stairFlight.tread = flight.tread / scale;
      this.stairFlight.steps = flight.steps;
      this.rig.climb?.(this.stairFlight, flight.along / scale, flight.height / scale, share * share * (3 - 2 * share), flight.facing < 0);
    } else this.rig.climb?.(undefined);
    if (!this.jacks && !this.editable && world.deckNormal) this.drawJacks();
    if (this.jacks?.lean(this.placeholder.quaternion, this.editable ? undefined : world.deckNormal, this.heading, world.room.settings?.deckBalance === false ? undefined : this.rig)) this.changes++;
    this.rig.setPose(pose);
    if (this.suspension.moving || this.rig.moving) this.changes++;
    this.expose('suspension', [pose.left.lift, pose.right.lift, pose.chassis.roll, pose.chassis.pitch].map(value => value.toFixed(3)).join(','));
    // The power the player chose (L, GR-10): brighter and further, or fainter and nearer.
    const power = lampPower(world.body.lampPower);
    this.lamp.intensity = lamp ? power.intensity : 0;
    const distance = visualRange(power.range);
    if (this.lamp.distance !== distance) {
      this.lamp.distance = distance;
      this.lamp.shadow.camera.far = distance;
      this.lamp.shadow.camera.updateProjectionMatrix();
      this.lampShadowKey = '';
    }
    if (!this.editable && world.carriesDecor) {
      const carried = this.roomLights.carry(world);
      if (carried !== 'none') this.changes++;
      if (carried === 'casting') this.pushedShadows.slid();
    }
    if (this.roomLights.update(world, this.editable && this.editLight === 'lit')) {
      this.shadowsDirty = true;
      // The still shadows stretch away from the lamps that are lit (RENDU-2): rebuilt when one is
      // switched on or off, not while a capsule's glow brightens.
      const lit = this.roomLights.litKey();
      if (lit !== this.contactLit) {
        this.contactLit = lit;
        this.contactDirty = true;
      }
    }
    // A duct glows as its strips do.
    if (this.roomMask.glowDucts(duct => this.roomLights.ductGlow(duct))) this.changes++;
    // Glows follow their lamps (switched, dimmed, tinted): a frame only when one changed.
    this.syncIndicatorGlows();
    if (this.editable && this.lampGlows?.update()) {
      this.changes++;
      this.expose('lampGlows', String(this.lampGlows.lit));
      this.expose('indicatorGlows', String(this.lampGlows.indicators));
    }
    if (this.lampBeam?.update(this.lamp, this.camera, this.robot.visible && this.placeholder.visible)) {
      this.changes++;
      this.expose('lampBeam', this.lampBeam.mesh.visible ? 'on' : 'off');
    } else if (!this.lampBeam && !this.beamLoading && this.lamp.intensity > 0) {
      void this.loadBeam();
    }
    this.lampBeam?.float(this.lamp, this.profile !== 'eco' && !this.hiddenIds.has('@robot'), world.seconds, this.height / 2);
    // The dynamic lights of the budget go to the robot's room (to the camera's in the editor).
    if (this.roomLights.follow(this.editable ? this.camera.position.toArray() : world.player)) {
      this.shadowsDirty = true;
      this.changes++;
    }
    if (this.contactDirty) {
      // Play: merged patches of the props that never move; editor: of every solid (rebuilt on edits).
      const entities = this.editable ? this.dynamic.map(item => item.entity).filter(entity => !this.hiddenIds.has(entity.id)) : world.room.entities.filter(drawnInPlay);
      // The Lab: what is back in its place joins the others again.
      if (this.editable) for (const { entity, object } of this.dynamic) if (this.strayed.has(entity.id) && entity.position.every((value, axis) => value === object.position.getComponent(axis))) this.strayed.delete(entity.id);
      // What moves has no merged patch (it would stay behind): characters, what is carried, pushed, animated or dragged.
      const still = (entity: Entity) => !this.strayed.has(entity.id) && (this.editable || (staysPut(entity) && !this.animated.has(entity.id)));
      // Without sun, each standing object also stretches a light shadow away from its closest lit lamp (RENDU-2).
      const towards = this.sunOn ? undefined : (at: readonly [number, number, number]) => this.roomLights.towardsNearestLit(at, true);
      this.contact.setPatches(contactPatches(entities, still, towards));
      this.moved.set(entities.filter(entity => !still(entity)), entities.filter(still));
      this.contactItems = this.moved.count ? new Map(this.dynamic.map(item => [item.entity.id, item])) : undefined;
      this.contactDirty = false;
      this.renderer.domElement.dataset.contactShadows = String(this.contact.count);
      this.expose('contactMoving', String(this.moved.count));
    }
    if (this.contactItems) {
      this.moved.follow(id => {
        const object = this.contactItems!.get(id)?.object;
        if (!object?.visible) return undefined;
        const { x, y, z } = object.position;
        const rest = object.userData.agiRest as T.Quaternion | undefined;
        // As it is drawn: a leaf on its hinge, an animated turn, a thing turned with R-01.
        const turn = rest ? this.contactTurn.copy(rest).invert().premultiply(object.quaternion) : object.quaternion;
        return { x, y, z, yaw: Math.atan2(2 * (turn.w * turn.y + turn.x * turn.z), 1 - 2 * (turn.x * turn.x + turn.y * turn.y)) };
      });
    }
    // The robot's shadow: under the chassis, and stretched away from the key light when it is on.
    // Without sun, the closest lit lamp does it: R-01's soft shadow stretches away from the bulb.
    const { scale: size } = world.size;
    const away = this.hiddenIds.has('@robot');
    this.contact.follow(world.player, world.heading, away ? undefined : this.sunOn
      ? this.sun.position.clone().sub(this.sun.target.position).normalize()
      : this.roomLights.towardsNearestLit(world.player), away ? 0 : size, this.placeholder.quaternion.w === 1 ? undefined : this.placeholder.quaternion);
    if (!this.editable) this.followTracks(world, size);
    this.glint?.update(world.seconds, usefulNow(world), id => this.dynamic.find(item => item.entity.id === id)?.object, this.comic && this.profile !== 'eco' && !this.steadyIndicators);
    this.doorLight?.update(id => this.leaves.get(id) ?? 0, this.profile !== 'eco', room => ambience(this.lighting!) * this.roomMask.ambienceOf(room), this.renderer.toneMappingExposure);
    if (this.doorSpill?.update(id => this.leaves.get(id) ?? 0)) {
      this.roomLights.through(this.doorSpill.stills);
      this.changes++;
    }
    this.living?.update(world.seconds, this.camera, this.profile !== 'eco', this.steadyIndicators, { said: world.zia.state.seq, network: world.zia.network(world.player) });
    const lively = this.profile !== 'eco' && !this.steadyIndicators;
    this.breeze?.update(world.seconds, this.camera, this.dynamic, lively, { at: world.player, top: world.player[1] + world.body.height, radius: world.size.radius, heading: world.heading, speed: world.motion.wheel });
    if (this.puddles?.update(world.seconds, this.camera, lively, at => world.obstruction(this.camera.position.toArray(), at as [number, number, number], 0, undefined, 'camera') > 0.97) || this.breeze?.swinging) this.changes++;
    if (this.fanShades?.update(world.seconds, this.camera, lively)) this.changes++;
    if (this.liftLights?.update(world.seconds, lift => world.position(lift), lively)) this.changes++;
    if (this.presses?.update(world.seconds, world.strikes, () => this.dynamic.find(item => item.entity.id === world.strikeTarget), lively)) this.changes++;
    // The rig reads the way driven in the frame of its model: drawn half as big, it runs twice as far.
    this.rig.update(size === 1 ? world.player : [world.player[0] / size, world.player[1] / size, world.player[2] / size], world.heading, world.motion.spin / size);
    // The camera aims at the eyes of the current mode (ADR 0092): unchanged for the tall tank.
    // Lot PF-2: falling into a pit, the camera stays still over the hole while R-01 sinks in the dark.
    const anchor = world.sinking ? new T.Vector3(...world.sinking.at) : this.robot.position.clone();
    const target = this.focus ? new T.Vector3(...this.focus) : anchor.add(new T.Vector3(0, (robotDimensions.eyeHeight + ROBOT_MODES[world.body.mode].neck.rest) * size, 0));
    // In place before the hatch is fully open, so that a shot leaves where the still view looks.
    const aimed = this.focus ? 0 : Math.min(1, (look.laser ?? 0) * 1.5);
    if (aimed) {
      const rise = LASER_VIEW.rise * size * aimed;
      const top: [number, number, number] = [target.x, target.y + rise + 0.1, target.z];
      target.y += Math.min(rise, Math.max(0, (rise + 0.1) * world.obstruction(target.toArray(), top, 0, undefined, 'camera') - 0.1));
    }
    const sight = robotSight(world, look);
    const eye = new T.Vector3(...sight.eye);
    const direction = new T.Vector3(...sight.direction);
    this.rig.crouch(look.charge ?? 0);
    this.rig.cock?.(look.toss?.id);
    this.rig.holdObject(Boolean(world.heldObject ?? world.dragged));
    // The arms just asked out or in: the images after this one follow their way.
    // docs/202: a gesture that uses them brings them out by itself, faster; in the editor, at once.
    const gestured = look.mood?.arms !== undefined && !world.straitjacket;
    this.rig.deploy?.(gestured || (world.arms && !this.editable), this.editable ? 0 : gestured ? GESTURE_ARMS_SECONDS : undefined);
    if (this.rig.moving) this.changes++;
    this.drawHeld(world);
    this.rig.battery?.(world.body.level);
    this.rig.warn?.(Boolean(world.body.overheated) && (!this.blinks || blinkOn(world.seconds)));
    // ROBOT-3b: a trainee level hides the arms under a straitjacket (the gripper is refused); lot
    // SORTIE-1: an action of R-01 takes it off (the jacket flies off) or puts it back.
    const trainee = world.straitjacket;
    this.rig.trainee?.(trainee);
    if (this.renderer.domElement.dataset.robotTrainee !== String(trainee)) this.renderer.domElement.dataset.robotTrainee = String(trainee);
    const vest = String(this.rig.vestWorn === true);
    if (this.renderer.domElement.dataset.robotVest !== vest) {
      this.renderer.domElement.dataset.robotVest = vest;
      // The jacket comes after the robot: its program is made ready now, not in the middle of play, when
      // a camera first shows R-01 from outside (level 1, in front of CLERK: half a second on a slow PC).
      if (vest === 'true') this.rewarm();
    }
    // ACTIONS-1: a control pressed with the head, a tap per key of a code (a new world starts at 0).
    if (world !== this.strikeWorld) {
      this.strikeWorld = world;
      this.strikesSeen = world.strikes;
    }
    if (world.strikes !== this.strikesSeen) {
      this.strikesSeen = world.strikes;
      // A hand did it (MAINS-6): the head stays. The head did it already (TETE-1): no second tap.
      if (performance.now() - this.handAt > 2000) this.tap(world, world.room.entities.find(entity => entity.id === world.strikeTarget), world.strikeTaps);
      this.handAt = -Infinity;
      this.renderer.domElement.dataset.robotStrikes = String(world.strikes);
      this.changes++;
    }
    // A mood adds to the aim, within the neck's travel and the head's limits.
    const express = (mood: MoodPose) => {
      this.rig.express(mood);
      this.rig.closeEyes(mood.eyes);
      // The folded head (compact, ADR 0150) keeps its own limits; a mood does not unfold it.
      const range = aimRange(world.body.mode);
      const bound = (value: number, [min, max]: readonly [number, number]) => Math.max(min, Math.min(max, value));
      this.rig.fold(ROBOT_MODES[world.body.mode].folded);
      this.rig.mode?.(world.body.mode);
      const head = this.drawnHead;
      // Never below the mode's lowest neck: standing, the head would touch the shoulders (RIG-15).
      head.lift = Math.max(ROBOT_MODES[world.body.mode].neck.min, world.body.head + mood.neck);
      head.aim = [bound(look.yaw + mood.yaw, range.yaw), bound(look.pitch + mood.headPitch, range.pitch), bound((look.roll ?? 0) + mood.headRoll, range.roll)];
      this.rig.pointHead(head.lift, ...head.aim);
    };
    // « Pelure d'oignon » of a gesture (editor only): the robot is posed in each key around the one
    // shown and its outline kept, then posed as shown. Only when what it depends on changed.
    if (this.editable && this.ghostMoods.length) {
      const key = `${this.ghostMoods.map(mood => JSON.stringify(mood)).join('|')}|${world.player.join(',')}|${world.heading}|${pose.left.lift},${pose.right.lift},${pose.chassis.lift},${pose.chassis.pitch},${pose.chassis.roll}|${world.body.head}|${look.yaw}|${look.pitch}`;
      if (key !== this.ghostKey) {
        this.ghostKey = key;
        const points: number[] = [];
        for (const mood of this.ghostMoods) {
          this.rig.setPose(pose);
          express(mood);
          this.rig.walkLegs?.();
          this.rig.outline(points);
        }
        this.rig.setPose(pose);
        this.rig.crouch(look.charge ?? 0);
        this.aids.robotGhosts.geometry.dispose();
        this.aids.robotGhosts.geometry = new T.BufferGeometry();
        this.aids.robotGhosts.geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3));
        this.renderer.domElement.dataset.robotGhosts = String(this.ghostMoods.length);
      }
    }
    if (this.editable) this.aids.robotGhosts.visible = this.ghostMoods.length > 0;
    express(look.mood ?? NEUTRAL_MOOD);
    // RIG-18: each leg to its own foot, once everything else has posed the robot.
    this.rig.walkLegs?.();
    // Once R-01 and the part that holds it are both where this image draws them: played before, the
    // straitjacket shook with R-01's own gestures (SORTIE-6).
    const gesture = world.jacketGesture;
    const holder = gesture?.entity && gesture.part ? this.dynamic.find(item => item.entity.id === gesture.entity)?.rig?.partNode(gesture.part) : undefined;
    this.rig.jacketGesture?.(gesture ? { mode: gesture.mode, key: `${gesture.mode}@${gesture.at}`, ...(gesture.hard ? { hard: true } : {}), ...(gesture.rest ? { rest: gesture.rest } : {}), ...(gesture.into ? { into: gesture.into } : {}) } : undefined, holder);
    // The lamp is in the head, on the camera and projector axis: it follows the head as drawn
    // (aim, neck and the moods that turn, raise or nod it), up and down as well as aside (greg).
    const lampLift = this.drawnHead.lift - world.headDip / size;
    const [lampYaw, headPitch, lampRoll] = this.drawnHead.aim;
    const lampAim = [lampYaw, leanPitch(headPitch, world.headTilt), lampRoll];
    this.placeLamp(lampAim, lampLift, ROBOT_MODES[world.body.mode].ahead);
    if (this.lamp.castShadow) {
      // The lamp's shadow follows the robot: redrawn when the lit robot has moved or turned, or a
      // door leaf has moved (a door shut in front of a still robot stops its light).
      let leaves = '';
      for (const progress of this.leaves.values()) leaves += `${progress.toFixed(2)},`;
      const key = lamp ? `${world.player.map(value => value.toFixed(3)).join(',')}|${world.heading.toFixed(3)}|${lampLift.toFixed(3)}|${lampAim.map(value => value.toFixed(3)).join(',')}|${leaves}` : 'off';
      if (key !== this.lampShadowKey) {
        this.lampShadowKey = key;
        this.dirtyLights.add(this.lamp);
      }
    }
    // In play, a lamp the level may use stays among the lights even when off (black, it costs no
    // lighting nor shadow lookup): lighting it changes no program (docs/196).
    this.lampSteady ||= !this.editable && world.capability('lamp') !== 'off';
    this.lamp.visible = lamp || this.lampSteady;
    // Switching views: the camera glides from where it was to its new place (VIEW_TRANSITION ms).
    const now = performance.now();
    const glide = look.slowTransition ? INTRO_TRANSITION : VIEW_TRANSITION;
    if (look.firstPerson !== this.robotView) {
      this.robotView = look.firstPerson;
      this.transition = this.cameraReady && !this.editable
        ? { start: now, position: this.camera.position.clone(), quaternion: this.camera.quaternion.clone(), toRobot: look.firstPerson, ms: glide }
        : undefined;
    }
    // ROBOT-2: the capsule's shot over, the camera glides from it instead of cutting.
    if (this.wasShot && !look.cinematic && look.slowTransition && !this.editable) {
      this.transition = { start: now, position: this.camera.position.clone(), quaternion: this.camera.quaternion.clone(), toRobot: look.firstPerson, ms: glide };
    }
    this.wasShot = Boolean(look.cinematic);
    if (look.arriving && !look.cinematic && !look.firstPerson) {
      if (!this.cameraReady) {
        const from = new T.PerspectiveCamera();
        from.position.set(...placeOrbit(target.toArray(), { ...orbit, pitch: orbit.pitch + 0.3, distance: orbit.distance * 1.6 }, this.interior, world.obstructionAround(target.toArray(), orbit.distance * 1.6, 'camera')).position);
        from.lookAt(target);
        this.transition = { start: now, position: from.position, quaternion: from.quaternion, toRobot: false, ms: INTRO_TRANSITION };
      }
      // Held there until R-01 plays.
      if (this.transition) this.transition.start = now;
    }
    // The laser coming out ends the glide: it is fired where the camera looks.
    const progress = this.transition ? Math.min(1, Math.max((now - this.transition.start) / this.transition.ms, (look.laser ?? 0) * 1.3)) : 1;
    // The robot body hides once the camera is almost in its head (and shows at once on the way out).
    const hideRobot = (look.firstPerson && progress > 0.8) || this.hiddenIds.has('@robot');
    // The spotlight is parented to the robot. In first person its housing is hidden independently.
    this.placeholder.visible = !hideRobot;
    this.expose('viewMode', look.cinematic ? 'cinematic' : look.firstPerson ? 'robot' : 'orbit');
    this.expose('outline', this.comic ? String(this.outlines.hulls) : 'off');
    this.expose('outlineMs', this.outlines.ms.toFixed(1));
    // Mirror, lens, prism and filter meshes live on their own layer (seen by the view and the projector's shadow only).
    for (const entity of world.room.entities) {
      const type = entity.mechanism?.type;
      if (type !== 'lens' && type !== 'optical-filter' && type !== 'prism' && type !== 'splitter' && type !== 'mirror') continue;
      const object = this.scene.getObjectByName(entity.id);
      if (object && !object.userData.opticLayer) {
        object.userData.opticLayer = true;
        // A splitter lets the straight light through: it casts no shadow at all. The others stop
        // the projector's straight light (their image carries it on), whether solid or not.
        object.traverse(node => {
          if (type === 'splitter') node.castShadow = false;
          else {
            node.layers.set(OPTIC_LAYER);
            // An author's explicit « no shadow » is kept (the straight light then shows through).
            node.castShadow = entity.castShadow !== false;
          }
        });
      }
    }
    const { lit, moved } = this.projection.place(world, look.projecting, look.adjust);
    // The projector casts shadows: refresh its maps (only theirs) when it moves or switches.
    if (moved) for (const spot of this.projection.lights) this.dirtyLights.add(spot);
    this.expose('projection', lit ? 'visible' : 'off');
    this.expose('projectionMode', lit ? this.projection.mode : 'off');
    this.expose('projectionWidth', lit ? this.projection.footprint.toFixed(2) : '0');
    this.expose('projectionSnap', lit ? this.projection.snapped ?? '' : '');
    // The projector and its images in mirrors (lot O2), as drawn: « direct », then mirror paths.
    this.expose('projections', lit ? this.projection.drawn.map(path => path || 'direct').join(';') : '');
    const shot = look.cinematic;
    if (shot) {
      // A cinematic camera: placed by the animation, no smoothing (cuts and moves are authored).
      this.camera.up.set(0, 1, 0);
      this.camera.position.set(...shot.position);
      this.camera.lookAt(shot.target[0], shot.target[1], shot.target[2]);
      if (shot.roll) this.camera.rotateZ(shot.roll * Math.PI / 180);
      this.settling = false;
      // Back to the game, the orbit camera starts from its own placement.
      this.cameraReady = false;
      this.transition = undefined;
    } else if (look.firstPerson) {
      // A change of posture (compact, tank, humanoid) carries the eye to its new height smoothly,
      // as the robot unfolds (greg, 2026-12-14); driving and H/B stay direct.
      const offset = eye.clone().sub(this.robot.position);
      if (this.eyeMode !== world.body.mode) {
        if (this.eyeMode !== undefined) this.eyeEaseUntil = now + EYE_EASE_MS;
        this.eyeMode = world.body.mode;
      }
      if (now < this.eyeEaseUntil) {
        const step = 1 - Math.exp(-Math.min(0.1, (now - this.eyeEaseLast) / 1000) * 7);
        this.eyeOffset.lerp(offset, step);
        eye.copy(this.robot.position).add(this.eyeOffset);
        this.changes++;
      } else {
        this.eyeOffset.copy(offset);
      }
      this.eyeEaseLast = now;
      // The robot's eye: leaning the head leans the picture.
      this.camera.position.copy(eye);
      this.camera.up.set(...sight.up);
      this.camera.lookAt(eye.clone().add(direction));
      this.settling = false;
    } else {
      this.camera.up.set(0, 1, 0);
      const now = performance.now();
      const elapsed = this.lastCameraTime === undefined ? Infinity : Math.min(0.25, (now - this.lastCameraTime) / 1000);
      this.lastCameraTime = now;
      // JOUEUR-2: a tight passage brings the camera a little closer, slowly (a doorway hardly shows).
      const tight = this.editable ? 0 : tightness(target.toArray(), world.obstructionAround(target.toArray(), TIGHT.reach, 'camera'));
      this.tight += (tight - this.tight) * (1 - Math.exp(-elapsed * 2.5));
      if (Math.abs(tight - this.tight) < 0.005) this.tight = tight;
      const close = { ...orbit, distance: orbit.distance * (1 - TIGHT.closer * this.tight) };
      // Editor: the camera is free; the walls and ceiling in the way are cut away below.
      const placed = this.editable && this.focus
        ? placeOrbit(target.toArray(), orbit, undefined, () => 1)
        : placeOrbit(target.toArray(), close, this.interior, world.obstructionAround(target.toArray(), close.distance, 'camera'));
      // Smooth camera: eases towards the placement (no snapping when a wall forces a new view),
      // jumps on teleports and large changes. Frames continue only until it has settled.
      const goal = new T.Vector3(...placed.position);
      const step = 1 - Math.exp(-elapsed * 14);
      // In play, a camera forced up by a wall looks ahead of the robot (editor: at the focus).
      const look = new T.Vector3(...(this.focus ? target.toArray() : orbitLook(target.toArray(), placed, orbit)));
      if (!this.cameraReady || this.smoothed.distanceTo(goal) > 1.2) {
        this.smoothed.copy(goal);
        this.smoothedLook.copy(look);
      } else {
        this.smoothed.lerp(goal, step);
        this.smoothedLook.lerp(look, step);
      }
      this.cameraReady = true;
      this.settling = this.smoothed.distanceToSquared(goal) > 1e-6 || this.smoothedLook.distanceToSquared(look) > 1e-6;
      if (!this.settling) {
        this.smoothed.copy(goal);
        this.smoothedLook.copy(look);
      }
      if (this.tight !== tight) this.settling = true;
      this.camera.position.copy(this.smoothed);
      this.camera.lookAt(this.smoothedLook);
      if (this.editable && this.focus && (this.pivotShown || this.pivot?.group.visible)) this.placePivot(world);
      // Upward look once the camera is at its lowest: see the ceiling in third person.
      const tilt = (orbit.tilt ?? 0) + LASER_VIEW.tilt * aimed;
      if (tilt) this.camera.rotateX(tilt);
      // The jolt of a hard landing, or of R-01 unfolding (docs/257): never under « animations réduites ».
      if (this.robotDust && !this.steadyIndicators) this.camera.position.y += this.robotDust.jolt(world.seconds) * size;
      if (this.editable && this.cutawayOn) this.cutAway(target);
      // The gizmo keeps the same size on screen whatever the distance.
      if (this.editable) this.aids.gizmo.fit(this.camera.position);
      this.expose('orbitDistance', placed.distance.toFixed(2));
    }
    if (this.transition) {
      // Eased glide from the pose before the switch to the pose of the new view.
      const eased = progress * progress * (3 - 2 * progress);
      this.camera.position.lerpVectors(this.transition.position, this.camera.position.clone(), eased);
      this.camera.quaternion.slerpQuaternions(this.transition.quaternion, this.camera.quaternion.clone(), eased);
      this.expose('viewTransition', progress < 1 ? (this.transition.toRobot ? 'to-robot' : 'to-orbit') : 'done');
      if (progress >= 1) this.transition = undefined;
      else this.settling = true;
    }
    const toss = look.toss?.power === undefined || this.editable ? undefined : look.toss;
    if (this.throwAim) {
      const held = toss && world.heldObjects.find(thing => thing.id === toss.id);
      if (this.throwAim.update(held && world.throwPath(held.id, toss.power!), held ? held.size[1] / 2 : 0)) this.changes++;
    } else if (look.toss) void this.loadThrowAim();
    const shots = world.lasers?.shots;
    this.lifeBars?.update(this.still ? [] : this.livesOf(world), this.camera);
    if (this.laserShow) this.laserShow.update(shots ?? [], this.laserTicks, this.camera, look.laser, this.rig.headSide, this.robot.visible && this.placeholder.visible);
    else if (look.laser !== undefined || shots?.length || world.slimes?.armed) void this.loadLaser();
    // What moves (a door, a character) takes no mark: it would stay in the air behind it.
    if (this.profile === 'eco') this.laserShow?.burns.mesh.removeFromParent();
    else if (shots) this.laserShow?.burns.update(shots, world.seconds, id => {
      const entity = world.room.entities.find(item => item.id === id);
      return entity && !entity.mechanism && !entity.tilt && !entity.angle && staysPut(entity) && !this.animated.has(id) ? entity : undefined;
    });
    // The boost widens the view a little, and gives it back.
    const rush = world.motion.boost && !this.still && !this.steadyIndicators && !shot ? RUSH.most * Math.min(1, Math.abs(world.motion.wheel) / RUSH.at) : 0;
    const before = this.rush;
    this.rush += (rush - this.rush) * (1 - Math.exp(-Math.min(0.1, Math.max(0, world.seconds - this.rushAt)) * (rush > this.rush ? 5 : 3.5)));
    if (Math.abs(rush - this.rush) < 0.02) this.rush = rush;
    this.rushAt = world.seconds;
    if (this.rush !== before) this.changes++;
    const fov = shot ? shot.fov : zoom + this.rush;
    // Folded, the eye comes within 3 cm of a wall (a duct): what is that near is drawn too, or the
    // view opens through the wall. Measured to the corners of a 21:9 picture.
    const near = (hideRobot && !shot && ROBOT_MODES[world.body.mode].folded ? FOLDED_NEAR : 0.1) * Math.min(1, size);
    if (this.camera.fov !== fov || this.camera.near !== near) {
      this.camera.fov = fov;
      this.camera.near = near;
      this.expose('cameraNear', String(near));
      this.camera.updateProjectionMatrix();
    }
    // By its own eyes, a fierce shock sways the picture: its projection is bent, no pass more.
    const ripple = hideRobot && !shot && !this.still && !this.steadyIndicators ? this.robotDust?.ripple(world.seconds) : undefined;
    if (ripple || this.bent) {
      this.camera.updateProjectionMatrix();
      if (ripple) {
        this.camera.projectionMatrix.elements[4]! += ripple[0] * this.camera.projectionMatrix.elements[0]!;
        this.camera.projectionMatrix.elements[5]! *= ripple[1];
        this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert();
      }
      this.bent = ripple !== undefined;
      this.changes++;
    }
    this.hideUnseen(world);
  }

  /**
   * Writes the animated values of this instant to the visuals. Called by the session before it
   * decides whether a picture is due: `revision` moves only when a value really changed, so a
   * clip that holds, a blink between two edges or a room without animation cost no picture.
   */
  animate(world: World) {
    this.animateObjects(world);
    this.drawParticles(world);
  }

  private animateObjects(world: World) {
    const engine = this.still ? this.previewEngine : world.animation;
    if (!engine && !this.boundEngine) return;
    const code = visuals.loaded('animated');
    if (!this.binder && !code) {
      // The game has it before its first room; the Lab may show a first animation in a view opened without.
      if (!this.binderAsked) void visuals.loadOne('animated').then(() => { this.changes++; }, () => undefined);
      this.binderAsked = true;
      return;
    }
    const binder = this.binder ??= new code!.AnimationBinder(this.roomLights);
    if (this.bindingDirty || engine !== this.boundEngine) {
      binder.bind(engine, this.dynamic, this.still, world.room.entities.filter(entity => entity.slope));
      this.boundEngine = engine;
      this.bindingDirty = false;
      this.changes++;
      this.shadowsDirty = true;
      this.renderer.domElement.dataset.animatedVisuals = String(binder.count);
    }
    if (!engine) return;
    const { changed, shadows } = binder.update(this.still ? 0 : world.seconds);
    if (changed) this.changes++;
    if (shadows) for (const { entity, object } of binder.moved) if (object) this.shadowMoved(entity, object);
    // Diagnostic for tests (lot AR-3): the pose of articulated models the animations hold.
    if (changed && this.dynamic.some(item => item.rig && item.posed)) this.renderer.domElement.dataset.modelParts = this.dynamic.filter(item => item.rig).map(item => `${item.entity.id}: ${item.rig!.describe()}`).join('; ');
  }

  /** Edit mode: the engine whose values the visuals show (Studio preview), or none to show the document. */
  setAnimationPreview(engine: AnimationEngine | undefined) {
    if (!this.editable) throw new Error('La vue n’est pas en mode édition.');
    this.previewEngine = engine;
    this.changes++;
  }

  /** Edit mode: a world runs in the view (« Voir tourner » of « Animer »), drawn as in play. */
  private live = false;
  /** The document is drawn, not a world that runs. */
  private get still() {
    return this.editable && !this.live;
  }

  /** Edit mode: the view shows the world given to `draw` running, or the document again (what moved is made anew). */
  setLive(on: boolean) {
    if (!this.editable) throw new Error('La vue n’est pas en mode édition.');
    if (on === this.live) return;
    this.live = on;
    // The links and the zones would cover what runs.
    this.setEditLines(this.editLines);
    if (on) return;
    this.leaves.clear();
    const moved = this.dynamic.filter(({ entity, object, ...item }) => entity.mechanism || entity.route || entity.courier || entity.jacks || entity.grippable || entity.parent !== undefined || item.rig || item.walker || item.capsule || item.place
      || entity.position.some((value, axis) => Math.abs(value - object.position.getComponent(axis)) > 1e-6));
    for (const { entity } of moved) this.upsertEntity(entity);
  }

  /**
   * Roots of what the view draws for the level, for the Lab's scene census (docs/51): one object
   * per entity (all of them in the edit view; the moving and packed ones in play), the merged
   * static batches and the robot. Never the Lab's helpers (gizmo, selection, wires, guides), nor
   * what the game never draws: trigger volumes, hidden teleports and backstage logic blocks.
   */
  censusRoots() {
    return {
      entities: [...this.dynamic, ...this.packed]
        .filter(item => !neverDrawn(item.entity) && drawnInPlay(item.entity))
        .map(item => ({ id: item.entity.id, object: item.object })),
      global: [
        { id: 'robot', label: 'Robot R-01', object: this.robot as T.Object3D },
        ...this.staticMeshes.map((mesh, index) => ({ id: `decor:${index}`, label: `Décor fusionné ${index + 1}`, object: mesh as T.Object3D, zones: this.zonesOfObject(mesh) })),
        // Floor lines and tubes (docs/54, docs/55): one mesh each for the level, one per moving support.
        ...(this.lines?.meshes ?? []).map(mesh => ({
          id: `routes:${mesh.name}`,
          label: mesh.name === 'tubes' ? 'Câbles et tuyaux' : mesh.name.startsWith('low-walls') ? 'Murets' : mesh.name.startsWith('tubes:signal:') ? `Câble de signal « ${mesh.name.slice('tubes:signal:'.length)} »` : mesh.name === 'floor-lines' ? 'Lignes au sol' : mesh.name.startsWith('floor-wear') ? 'Usure au sol' : `Lignes au sol sur « ${mesh.name.slice('floor-lines:'.length)} »`,
          object: mesh as T.Object3D,
        })),
        ...this.decorHulls.map((hull, index) => ({ id: `decor:contour:${index}`, label: `Contour du décor ${index + 1}`, object: hull as T.Object3D, zones: this.zonesOfObject(hull) })),
      ],
      perEntity: this.editable,
    };
  }

  /**
   * The objects entities would get, built like `addEntity` but never added to the scene nor drawn
   * (no GPU upload): for the Lab's estimate of a catalogue entry before it is added (docs/51 § 13).
   * Shared kit geometries keep their identity, so the census counts them once.
   */
  censusOf(entities: readonly Entity[]) {
    const roots = entities.flatMap(entity => {
      try {
        const own = this.models?.instantiate(entity);
        const packed = own || !packable(entity) ? undefined : this.kitPack?.instantiate(entity);
        const object = own?.object ?? packed ?? this.kit.instantiate(entity).object;
        return [{ id: entity.id, object }];
      } catch {
        return [];
      }
    });
    return { entities: roots, global: [], perEntity: true };
  }

  /** Counters of the animation binder (diagnostics). */
  get animationStats() {
    return { visuals: this.binder?.count ?? 0, written: this.binder?.written ?? 0, skipped: this.binder?.skipped ?? 0 };
  }

  /**
   * Swaps procedural kit visuals for an artist pack after the first frame. Imported room GLB
   * nodes and imported models keep priority; static props in the pack leave the merged batches,
   * which are rebuilt. Returns the number of entities now shown with the pack.
   */
  applyKitPack(pack: KitPack) {
    // Entities recreated later (edit mode) use the same pack.
    this.kitPack = pack;
    const count = this.replaceVisuals(entity => {
      if (!packable(entity) || (entity.importedModel && this.models?.manifest(entity.importedModel))) return undefined;
      const instance = pack.instantiate(entity);
      return instance && { object: instance };
    }, false);
    this.renderer.domElement.dataset.kitPack = String(count);
    return count;
  }

  /**
   * Draws the entities that name an imported model with it (docs/37), after the first frame:
   * until then, and whenever a model is missing, the kit visual stays (the room stays playable).
   * Returns the number of entities now shown with an imported model.
   */
  applyModels(models: ImportedModels) {
    this.models = models;
    const count = this.replaceVisuals(entity => modelVisual(models, entity), true);
    this.renderer.domElement.dataset.importedModels = String(this.dynamic.filter(item => item.own).length + this.packed.filter(item => item.own).length);
    return count;
  }

  /** CIRCUIT-3 (docs/164): a components table with what the player laid on it: the same object rebuilt, nothing more to draw. */
  setBoard(id: string, board: LaidBoard) {
    const item = this.dynamic.find(({ entity, imported, own }) => entity.id === id && entity.model === 'logic-table' && !imported && !own);
    if (!item) return;
    const old = item.object;
    const { object, indicator } = this.kit.instantiate(item.entity, board);
    object.position.copy(old.position);
    object.rotation.copy(old.rotation);
    object.visible = old.visible;
    this.outlines.forget(old, item.board);
    old.removeFromParent();
    this.kit.releaseInstance(old);
    Object.assign(item, { object, board: true, lit: undefined }, item.indicator ? { indicator } : {});
    this.scene.add(object);
    if (outlinedEntity(item.entity)) this.outlines.add(object, this.inkKey(item.entity));
    this.bindingDirty = this.shadowsDirty = this.reflectionsDirty = true;
    this.renderer.domElement.dataset.board = `${id}:${'chips' in board ? board.chips.join(',') : `${board.laid.length} posées`}`;
    this.changes++;
  }

  /** Lot CLERK-3: a counter drawn by a copy of CLERK made in Meshs. The game's CLERK moves its parts, and adds what it holds and its display. A copy of the Z-PET is moved the same way. */
  private puppetCopy(entity: Entity, object: T.Object3D, model: KitModel | undefined): KitRig | undefined {
    const make = model?.parts.some(part => part.id === 'buste-tourne') ? kitRigs['clerk-station'] : model?.parts.some(part => part.id === 'bascule') ? kitRigs['z-pet'] : model?.parts.some(part => part.id === COMPANION_MARK) ? kitRigs.quadruped : model && hasBodyJoints(entity.model) ? kitRigs[entity.model!] : undefined;
    if (!make) return undefined;
    const walker = make({ size: localSize(entity), color: entity.color, home: entity.position[1], takesOff: takesOff(entity), model });
    if (!walker.geometry.getAttribute('position')) return walker;
    const added = this.kit.instantiate(entity).object.children[0] as T.Mesh;
    added.geometry = walker.geometry;
    object.add(added);
    return walker;
  }

  private dressed(entity: Entity, object: T.Object3D) {
    const replacement = this.lease.adopt(object);
    replacement.traverse(node => {
      if (!(node instanceof T.Mesh)) return;
      node.castShadow = castsShadow(entity);
      node.receiveShadow = receivesShadow(entity);
    });
    return replacement;
  }

  /** The fixed props that have a model leave the merged decor: each becomes its own object. Returns how many did. */
  private dressStatics(make: VisualMaker, own: boolean) {
    const before = this.statics.length;
    this.statics = this.statics.filter(entity => {
      const made = make(entity);
      if (!made) return true;
      const replacement = this.dressed(entity, made.object);
      replacement.position.set(...entity.position);
      if (entity.angle) replacement.rotation.y += entity.angle * Math.PI / 180;
      this.packed.push({ entity, object: replacement, own });
      this.scene.add(replacement);
      if (outlinedEntity(entity)) this.outlines.add(replacement, this.inkKey(entity));
      this.reflectionsDirty = true;
      return false;
    });
    return before - this.statics.length;
  }

  private replaceVisuals(make: VisualMaker, own: boolean) {
    let count = 0;
    for (const item of this.dynamic) {
      if (item.imported || (item.own && !own)) continue;
      const made = make(item.entity);
      if (!made) continue;
      const replacement = this.dressed(item.entity, made.object);
      replacement.position.copy(item.object.position);
      replacement.rotation.copy(item.object.rotation);
      replacement.visible = item.object.visible;
      this.outlines.forget(item.object);
      item.object.removeFromParent();
      item.rig?.dispose();
      item.walker?.dispose();
      item.walker = this.puppetCopy(item.entity, replacement, made.model);
      const screen = this.screens.get(item.entity.id)?.screen ?? this.ziaScreens.get(item.entity.id)?.screen;
      if (screen) replacement.add(screen.mesh);
      replacement.userData.agiRest = item.object.userData.agiRest;
      item.object = replacement;
      item.own = own;
      item.rig = made.rig;
      if (item.indicator) {
        const glow = glbIndicator(replacement, item.entity.color, operated(item.entity) ? this.idleGlow : 0);
        this.imported.push(glow);
        if (operated(item.entity)) this.glows.push(glow);
        item.indicator = glow.indicator;
        item.lit = undefined;
      }
      this.scene.add(replacement);
      if (outlinedEntity(item.entity)) this.outlines.add(replacement, this.inkKey(item.entity));
      this.reflectionsDirty = true;
      count++;
    }
    // Props already drawn by a pack may still get their imported model.
    const packed: typeof this.packed = [];
    for (const item of this.packed) {
      const made = own && !item.own ? make(item.entity) : undefined;
      if (!made) {
        packed.push(item);
        continue;
      }
      this.outlines.forget(item.object);
      item.object.removeFromParent();
      const replacement = this.dressed(item.entity, made.object);
      replacement.position.set(...item.entity.position);
      if (item.entity.angle) replacement.rotation.y += item.entity.angle * Math.PI / 180;
      this.scene.add(replacement);
      if (outlinedEntity(item.entity)) this.outlines.add(replacement, this.inkKey(item.entity));
      this.reflectionsDirty = true;
      packed.push({ entity: item.entity, object: replacement, own });
      count++;
    }
    this.packed = packed;
    const left = this.dressStatics(make, own);
    count += left;
    if (left) {
      this.buildStatics();
      this.followWalls();
    }
    this.shadowsDirty = true;
    this.contactDirty = true;
    this.bindingDirty = true;
    this.changes++;
    return count;
  }

  /**
   * The sun only has to cover the active room: a tight orthographic frustum gives the
   * functional shadows several times more texels than a fixed 16 m box.
   */
  private fitShadow(world: World) {
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    for (const { position, size } of world.room.entities) {
      for (let axis = 0; axis < 3; axis++) {
        min[axis] = Math.min(min[axis]!, position[axis]! - size[axis]! / 2);
        max[axis] = Math.max(max[axis]!, position[axis]! + size[axis]! / 2);
      }
    }
    if (!Number.isFinite(min[0]!)) {
      min.fill(-4);
      max.fill(4);
    }
    const center = new T.Vector3((min[0]! + max[0]!) / 2, (min[1]! + max[1]!) / 2, (min[2]! + max[2]!) / 2);
    const radius = Math.hypot(max[0]! - min[0]!, max[1]! - min[1]!, max[2]! - min[2]!) / 2 + 0.25;
    const key = this.lighting?.key;
    const azimuth = (key?.azimuth ?? -38.7) * Math.PI / 180;
    const elevation = (key?.elevation ?? 51.3) * Math.PI / 180;
    const direction = new T.Vector3(Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), Math.cos(azimuth) * Math.cos(elevation));
    this.sun.target.position.copy(center);
    this.sun.position.copy(center).addScaledVector(direction, radius + 1);
    const camera = this.sun.shadow.camera;
    camera.left = camera.bottom = -radius;
    camera.right = camera.top = radius;
    camera.near = 0.1;
    camera.far = 2 * radius + 1.5;
    camera.updateProjectionMatrix();
    this.shadowsDirty = true;
  }

  /**
   * Profile whose look the view draws. The editor's work light is a working view, not the game's
   * picture: it takes the light budget (eco: two dynamic lights, one shadow, no reflections), so
   * the Lab opens without compiling the full look's shader programs. Since GR-2 (Normal = image of
   * Qualité) they doubled the Lab's opening work (1.7 against 3.5 s of long tasks, Complexe). The
   * « lit » and « start » previews and the game keep the profile's full look.
   */
  private get lookProfile(): GraphicsProfile {
    return this.editable && this.editLight === 'work' ? 'eco' : this.profile;
  }

  /** The graphics profile shown (the music plays lighter in « Éco », MUSIQUE-1). */
  get graphics() { return this.profile; }

  /** Shadow map texels follow the graphics budget (GRAPHICS_PROFILES.map). */
  /** Profile budget for room lights (dynamic count, shadow casters, map size). */
  setLightProfile(profile: GraphicsProfile) {
    this.profile = profile;
    this.applyShadowPlan();
    // Reflections follow the profile when the room leaves them to the engine.
    if (this.world && this.lighting) this.setLighting(this.lighting, this.world);
    // Another profile, other programs: those of the lamp are prepared too (LAMPE-1).
    this.rewarm();
    this.changes++;
  }

  /**
   * Shares the shadow slots of the profile (RoomLights.setBudget): room lights that ask for one,
   * then the sun, then the robot lamp. Run on a profile change or when the sun is switched, never
   * per frame: changing which lights cast recompiles the shaders once.
   */
  private applyShadowPlan() {
    // Relief of the surfaces (MS-5) in Normal and Qualité, flat in Éco. The editor's work light
    // keeps it: only the materials that ask for relief pay for it, and the author sees what he set.
    this.surfaces.setRelief(fullLook(this.profile));
    this.puddles?.mirror(this.profile !== 'eco');
    this.renderer.domElement.dataset.surfaceRelief = this.surfaces.relief ? 'on' : 'off';
    // The editor keeps every object apart, uncut: its lamps stay computed per pixel.
    this.shadowPlan = this.roomLights.setBudget(this.lookProfile, this.sunOn, lampShadowRule(this.lighting, this.engine, this.darkPlan), !this.editable);
    if (this.staticMeshes.length && this.staticCut !== this.cutsStatics) {
      this.buildStatics();
      this.contactDirty = true;
    }
    this.sun.castShadow = this.sunOn && this.shadowPlan.sun;
    this.lamp.castShadow = this.shadowPlan.robotLamp;
    // A light that no longer casts gives its shadow map back (eco: no default shadows).
    for (const light of [this.sun, this.lamp]) {
      if (light.castShadow || !light.shadow.map) continue;
      light.shadow.map.dispose();
      light.shadow.map = null;
    }
    this.lampShadowKey = '';
    const canvas = this.renderer.domElement;
    canvas.dataset.lightsCulled = String(this.roomLights.culled);
    canvas.dataset.fixedLights = String(this.roomLights.fixedCount);
    canvas.dataset.shadowLights = `${this.shadowPlan.roomLights},${this.sun.castShadow ? 1 : 0},${this.lamp.castShadow ? 1 : 0}`;
    this.applyShadowFilter();
    this.shadowsDirty = true;
  }

  /**
   * Engine settings of the level (`room.settings.engine`): the head lamp's shadow rule and the
   * shadow filter. Applied on load and when the author edits them, never per frame.
   */
  setEngineSettings(settings: EngineSettings | undefined) {
    if (JSON.stringify(settings ?? {}) === JSON.stringify(this.engine ?? {})) return;
    this.engine = settings;
    this.applyShadowPlan();
    this.changes++;
  }

  /**
   * One read or five per shadowed pixel (shadow-filter.ts): a uniform of each light, so neither
   * a profile change nor a light created later (projection spots) compiles a shader for it.
   */
  private applyShadowFilter() {
    const filter = shadowFilter(this.lookProfile, this.engine);
    this.renderer.domElement.dataset.shadowFilter = filter;
    if (applyShadowFilter(this.scene, filter)) this.changes++;
  }

  /**
   * Room light, applied in place (live in the Studio, no rebuild): ambient intensity and colours,
   * key light (intensity, colour, direction, cached shadow map), contact shadows and the soft
   * environment reflections. The environment is built once, the first time it is asked for.
   */
  setLighting(lighting: World['room']['lighting'], world: World) {
    const lampWas = lampShadowRule(this.lighting, this.engine, this.darkPlan);
    this.lighting = lighting;
    this.world = world;
    // Night glow of the controls: a dark room only (read from its data, like the lamp's shadow).
    const idleGlow = darkRoom(lighting) ? this.nightGlow : 0;
    if (idleGlow !== this.idleGlow) {
      this.idleGlow = idleGlow;
      this.kit.setNightGlow(idleGlow);
      for (const glow of this.glows) glow.setIdle(idleGlow);
    }
    this.renderer.domElement.dataset.nightGlow = String(idleGlow);
    this.hemisphere.color.set(lighting?.ambientColor ?? '#e8f8ff');
    this.hemisphere.groundColor.set(lighting?.ground ?? '#445260');
    const ambient = lighting.ambient;
    // In the editor, the work light keeps a dark room readable (the game keeps its own light).
    const work = this.editable && this.editLight === 'work';
    this.hemisphere.intensity = work ? Math.max(ambient, 1.6) : ambient;
    // A dark room of the plan is dark in the game only: the work light shows it like the others.
    roomMaskUniforms.agiRoomDim.value = work ? 0 : 1;
    const sunWas = this.sunOn;
    this.sunOn = lighting.sun;
    this.sun.visible = this.sunOn;
    // Switching the sun frees or takes a shadow slot (the robot lamp may get it).
    // So does a room made dark or lit again by its author (ADR 0045 § 2), in the editor only.
    if (sunWas !== this.sunOn || this.lampShadowKey === 'init' || lampWas !== lampShadowRule(lighting, this.engine, this.darkPlan)) this.applyShadowPlan();
    this.sun.intensity = lighting?.key?.intensity ?? 2.4;
    this.sun.color.set(lighting?.key?.color ?? '#fff1db');
    if (lighting?.fill) fillHarmonics(lighting.fill, this.fill.sh);
    else this.fill.sh.zero();
    this.renderer.domElement.dataset.fillLight = lighting?.fill ? lighting.fill.intensity.toFixed(2) : 'off';
    this.fitShadow(world);
    this.contact.group.visible = lighting?.contact ?? true;
    // Environment reflections only in the « Qualité » profile (`fluid`), at the room's strength (default
    // DEFAULT_REFLECTIONS): measured in software rendering, they cost every pixel of every frame
    // (5.7 against 13.7 images per second in the same room), and old PCs come first (docs/03).
    // Eco and normal keep the per-asset finishes, lit by the room lights, without the environment.
    // In « Qualité » only the reflective materials read it (reflections.ts): the others never showed it.
    const reflections = fullLook(this.lookProfile) ? lighting?.reflections ?? defaultReflections(lighting, DEFAULT_REFLECTIONS) : 0;
    this.kit.setReflective(reflections > 0);
    // The editor shows its room first and builds the environment after its first frame (OP-5): in
    // software rendering it held the Lab's opening for two seconds (4.9 against 3.0 s, Complexe).
    // Behind a Neural Boot asking for breaths, the game's view builds it in a step of its own too
    // (`buildPendingEnvironment`), between the room's construction and its shaders.
    this.environmentLater = reflections > 0 && !this.environment && (this.editable || bootPacing()) && !hasReflectionEnvironment(this.renderer);
    if (reflections > 0 && !this.environment && !this.environmentLater) {
      // Built once per renderer, so by the first « Qualité » room of a visit only. The time read
      // here is the time to issue the commands: the graphics process filters afterwards, and the
      // page waits for it at the next presentation (docs/engine/11 § 8).
      const first = !hasReflectionEnvironment(this.renderer);
      const started = performance.now();
      this.environment = reflectionEnvironment(this.renderer);
      this.expose('environmentMs', first ? (performance.now() - started).toFixed(0) : 'shared');
    }
    // The work light of the editor and Éco go without the mist.
    this.mist = this.lookProfile === 'eco' ? undefined : visuals.loaded('mist')?.mistOf(this.editedPlan ?? world.room.floorPlan, this.roomLights.glowLamps(), ambient);
    this.scene.fog = this.mist?.fog ?? null;
    this.scene.environment = null;
    this.reflections = reflections;
    this.reflectionsDirty = true;
    this.shadowsDirty = true;
    this.changes++;
  }

  setShadowQuality(size: 512 | 1024) {
    this.projection.setShadowSize(size === 512 ? 512 : 1024);
    const shadow = this.sun.shadow;
    if (shadow.mapSize.x === size) return;
    shadow.mapSize.set(size, size);
    shadow.map?.dispose();
    shadow.map = null;
    this.changes++;
    this.shadowsDirty = true;
  }

  /** The assembly an outlined entity is drawn in (lot RENDU-1). */
  private inkKey(entity: Entity): string {
    return inkAssembly(entity, this.moving);
  }

  /**
   * Creates the visual of one entity and adds it to the scene. Returns false for a static prop
   * that belongs in the merged batches (never in edit mode).
   */
  /** The slimes of the room (docs/147), drawn together; their module comes with the first one. */
  private slimes?: SlimeLot;
  private drawSlimes() {
    if (this.slimes) return;
    const build = () => {
      if (this.disposed || this.slimes) return;
      this.slimes = new (visuals.get('slimes').SlimeLot)(this.scene);
      this.zoneResources.push(this.slimes);
      this.rewarm();
      this.changes++;
    };
    if (visuals.loaded('slimes')) build();
    else void visuals.loadOne('slimes').then(build, () => undefined);
  }

  /** The jacks under the platforms that lean (docs/195), drawn together. */
  private jacks?: JackLot;
  private drawJacks() {
    if (this.jacks) return;
    const build = () => {
      if (this.disposed || this.jacks) return;
      this.jacks = new (visuals.get('jacks').JackLot)(this.scene, this.kit.body('metal'));
      this.zoneResources.push(this.jacks);
      this.rewarm();
      this.changes++;
    };
    if (visuals.loaded('jacks')) build();
    else void visuals.loadOne('jacks').then(build, () => undefined);
  }

  /** The pieces of the production lines (docs/161), drawn together; their module comes with the first ones. */
  private pieces?: PartsLot | undefined;
  private piecesAsked = false;
  private drawPieces({ parts }: World) {
    if (this.pieces && (!parts || !this.pieces.fits(parts))) {
      this.outlines.forget(this.pieces.mesh);
      this.pieces.dispose();
      this.pieces = undefined;
      this.changes++;
    }
    if (!parts) return;
    if (!this.pieces) {
      const module = visuals.loaded('parts');
      if (!module) {
        if (!this.piecesAsked) void visuals.loadOne('parts').then(() => { this.changes++; }, () => undefined);
        this.piecesAsked = true;
        return;
      }
      this.pieces = new module.PartsLot(parts, this.kit.body('gloss'));
      this.scene.add(this.pieces.mesh);
      this.outlines.add(this.pieces.mesh, 'agi-parts');
      this.rewarm();
    }
    if (this.pieces.update(parts)) this.changes++;
  }

  /** What comes out of the objects (docs/175), drawn together; its module comes with the first level or object that has some. */
  private particles?: RoomParticles;
  private particlesAsked = false;
  /** Edit mode: the object whose particles are shown. */
  private chosen: { readonly id: string; readonly jets: readonly ParticleJet[] } | undefined;
  private drawParticles(world: World) {
    if (!this.particles) {
      const module = visuals.loaded('particles');
      if (!module) {
        if (this.editable && this.chosen !== undefined && !this.particlesAsked) {
          this.particlesAsked = true;
          void visuals.loadOne('particles').catch(() => undefined);
        }
        return;
      }
      this.particles = new module.RoomParticles(this.scene, () => this.rewarm());
      this.zoneResources.push(this.particles);
    }
    const changed = this.particles.update(world, {
      items: this.dynamic, camera: this.camera, calm: this.profile === 'eco' || this.steadyIndicators, work: workOf,
      editor: this.editable ? { chosen: this.chosen, animated: this.previewEngine !== undefined } : undefined,
      seen: ({ position, size }) => !this.sight || this.sight.shown(this.sight.zonesOf(position, size)),
    });
    if (!changed) return;
    this.changes++;
    // Read by the tests: how many are in the air.
    this.expose('particles', String(this.particles.drawn));
  }

  /** Edit mode: the object whose particles are shown while it is set, and what they are (undefined: none). */
  setParticles(id: string | undefined, jets: readonly ParticleJet[] = []) {
    this.chosen = id === undefined ? undefined : { id, jets };
  }

  /** The windows of the plan (docs/259); in play, those that never move wait to be drawn together. */
  private windows?: WindowLot;
  private readonly stillWindows: Entity[] = [];
  private addWindow(entity: Entity) {
    if (!this.windows) this.zoneResources.push(this.windows = new (visuals.get('windows').WindowLot)(this.kit.body('paint')));
    if (!this.editable && !this.animated.has(entity.id)) {
      this.stillWindows.push(entity);
      return true;
    }
    const object = this.windows.one(entity);
    object.position.set(...entity.position);
    this.dynamic.push({ entity, object });
    this.scene.add(object);
    this.outlines.add(object, this.inkKey(entity));
    this.bindingDirty = this.reflectionsDirty = true;
    return true;
  }

  private addEntity(entity: Entity) {
    if (entity.window) return this.addWindow(entity);
    if (entity.mechanism?.type === 'conveyor') this.beltsLoose = true;
    // Markings are always drawn by the runtime: an imported model can never hide a clue.
    const marking = entity.mechanism?.type === 'decal';
    const glb = marking ? undefined : this.model?.nodes.get(entity.id);
    // An imported model (docs/37) comes next, then a kit pack: both behave like GLB nodes (no merging).
    const own = glb || marking ? undefined : this.models?.instantiate(entity);
    const instance = glb || own || !packable(entity) ? undefined : this.kitPack?.instantiate(entity);
    const packed = own ? this.lease.adopt(own.object) : instance && this.lease.adopt(instance);
    if (own && packed) this.surfaces.grains.applyModel(packed);
    const source = glb ?? packed;
    if (!source && (isStatic(entity) || this.fixedPosters.has(entity.id)) && !this.editable && !this.animated.has(entity.id) && !this.breeze?.moved.has(entity.id) && !(wetFloor(entity) && visuals.loaded('puddles')) && !this.papers?.loose(entity)) {
      if (entity.mechanism?.type === 'conveyor') {
        const belt = new (visuals.get('machines').BeltVisual)({ ...entity, mechanism: entity.mechanism });
        this.staticBelts.push({ entity, belt });
      }
      return false;
    }
    this.bindingDirty = true;
    if (markedOnFloor(entity) || (!this.editable && markedEnd(entity))) {
      // A hole into the dark (lot P-3) or a checkpoint (lot P-3b): drawn on the floor, in play too.
      const { pitMarker, checkpointMarker } = visuals.get('marks');
      const marker = pitOf(entity) ? pitMarker(entity, this.editable) : checkpointMarker(entity, this.editable);
      this.zoneResources.push(...marker.resources);
      this.dynamic.push({ entity, object: marker.object });
      this.scene.add(marker.object);
      return true;
    }
    if (unseenVolume(entity)) {
      // Trigger volumes and hidden teleports (PL-11) are invisible in play; the editor shows a
      // translucent box with its edges (purple for a teleport, green with a flag for the end of the level).
      const end = isLevelEnd(entity);
      const colour = end ? 0x4be08a : entity.mechanism?.type === 'teleport' ? 0xc58cff : 0x4cd9ff;
      // A volume of several parts (a duct with corners or a shaft): a box for each, not one round them all.
      const parts = (this.editable && entity.colliders?.length ? entity.colliders : [{ min: [0, 0, 0], max: [1, 1, 1] }]).map(({ min, max }) => {
        const geometry = new T.BoxGeometry(...entity.size.map((side, k) => Math.max(1e-3, side * (max[k]! - min[k]!))) as [number, number, number]);
        geometry.translate(...entity.size.map((side, k) => side * ((min[k]! + max[k]!) / 2 - 0.5)) as [number, number, number]);
        return { geometry, edges: new T.EdgesGeometry(geometry) };
      });
      let look = this.zoneLooks.get(colour);
      if (!look) {
        look = { fill: new T.MeshBasicMaterial({ color: colour, transparent: true, opacity: 0.12, depthWrite: false }), line: new T.LineBasicMaterial({ color: colour }) };
        this.zoneLooks.set(colour, look);
        this.zoneResources.push(look.fill, look.line);
      }
      const { fill, line } = look;
      const zone = new T.Group();
      zone.name = entity.id;
      // The inside of a duct (CONDUITS-24) is not drawn: its shell shows where it is, and on a slope its steps hid it.
      const inside = entity.mechanism?.type === 'zone' && entity.mechanism.duct === true;
      for (const { geometry, edges } of inside ? [] : parts) {
        this.zoneResources.push(geometry, edges);
        zone.add(new T.Mesh(geometry, fill), new T.LineSegments(edges, line));
      }
      if (end && this.editable) {
        const foot = -entity.size[1] / 2;
        const flag = new T.BufferGeometry().setFromPoints([[0, foot, 0], [0, foot + 0.9, 0], [0, foot + 0.9, 0], [0.32, foot + 0.77, 0], [0.32, foot + 0.77, 0], [0, foot + 0.64, 0]].map(point => new T.Vector3(...point)));
        this.zoneResources.push(flag);
        zone.add(new T.LineSegments(flag, line));
        if (markedEnd(entity)) {
          const marker = visuals.get('marks').checkpointMarker(entity, false);
          this.zoneResources.push(...marker.resources);
          marker.object.position.set(0, 0, 0);
          zone.add(marker.object);
        }
      }
      zone.position.set(...entity.position);
      this.dynamic.push({ entity, object: zone });
      this.scene.add(zone);
      return true;
    }
    if (entity.slime) {
      // Its picture comes from the lot; in the editor, an undrawn box of its size takes the clicks.
      const object = new T.Group();
      object.position.set(...entity.position);
      if (this.editable) {
        const geometry = new T.BoxGeometry(...entity.size);
        const none = new T.MeshBasicMaterial({ visible: false });
        this.zoneResources.push(geometry, none);
        object.add(new T.Mesh(geometry, none));
      }
      this.drawSlimes();
      this.dynamic.push({ entity, object, slime: new Map() });
      this.scene.add(object);
      return true;
    }
    if (entity.jacks) this.drawJacks();
    if (entity.mechanism?.type === 'capsule' && !source) return this.addCapsule(entity);
    const compact = source ? undefined : compactModel(entity);
    let object: T.Object3D;
    let indicator: Indicator | undefined;
    const clue = entity.mechanism !== undefined && emissiveMechanisms.has(entity.mechanism.type);
    if (source) {
      object = packed ?? clone(source);
      object.traverse(node => {
        if (!(node instanceof T.Mesh)) return;
        node.castShadow = castsShadow(entity);
        node.receiveShadow = receivesShadow(entity);
      });
      if (clue) {
        const glow = glbIndicator(object, entity.color, operated(entity) ? this.idleGlow : 0);
        indicator = glow.indicator;
        this.imported.push(glow);
        if (operated(entity)) this.glows.push(glow);
      }
    } else if (compact) {
      object = new T.Group();
      object.name = entity.id;
      object.rotation.set((entity.tilt?.[0] ?? 0) * Math.PI / 2, (entity.yaw ?? 0) * Math.PI / 2, (entity.tilt?.[1] ?? 0) * Math.PI / 2, 'ZXY');
    } else {
      const moved = this.fixedPosters.has(entity.id) && this.breeze?.moved.has(entity.id);
      ({ object, indicator } = this.kit.instantiate(entity, undefined, moved ? start => this.loosePosters.push({ entity, start }) : undefined));
      if (wetFloor(entity)) this.dressPuddle(entity, object);
      if (this.papers?.loose(entity)) this.papers.take(object);
    }
    object.position.set(...entity.position);
    // A free angle on top of the quarter turns (imported GLB nodes carry their own rotation).
    if (entity.angle && !glb) object.rotation.y += entity.angle * Math.PI / 180;
    leanLamp(entity, object);
    if (entity.mechanism?.type === 'ai-console') {
      const screen = new (visuals.get('screens').ConsoleScreen)(localSize(entity));
      screen.weak = () => this.networkAt(entity);
      object.add(screen.mesh);
      this.screens.set(entity.id, { entity, screen });
    }
    else if (compact) {
      const current = () => !this.disposed && this.dynamic.find(item => item.object === object);
      void import('./kit/arcade-shell').then(module => module.loadShell(compact, localSize(entity), entity.mechanism, () => this.changes++, this.profile !== 'eco')).then(shell => {
        const item = current();
        if (!item) { shell.dispose(); return; }
        object.add(shell.scene);
        this.arcadeFaces.set(entity.id, shell);
        item.indicator = shell.lit;
        shell.lit(item.lit === true);
        if (outlinedEntity(entity)) this.outlines.add(object, this.inkKey(entity));
        if (shell.spill) object.add(shell.spill);
        this.bindingDirty = this.shadowsDirty = this.reflectionsDirty = true;
        this.changes++;
      }).catch(error => {
        if (!current()) return;
        console.warn('Chargement du châssis impossible', error);
        const fallback = this.kit.instantiate(entity).object;
        fallback.rotation.set(0, 0, 0);
        object.add(fallback);
        this.changes++;
      });
    }
    else if (entity.model === 'arcade-cabinet' && !glb && !own) {
      // Its module comes with the first cabinet: a room without one never loads it.
      void import('./kit/arcade-faces').then(({ ArcadeFaces, cabinetGame, cabinetLook }) => {
        if (this.disposed || !this.dynamic.some(item => item.entity.id === entity.id && item.object === object) || this.arcadeFaces.has(entity.id)) return;
        const faces = new ArcadeFaces(localSize(entity), cabinetGame(entity.mechanism), () => this.changes++, object, entity.color, cabinetLook(entity.mechanism), this.profile !== 'eco');
        object.add(faces.mesh, ...faces.spill ? [faces.spill] : []);
        this.arcadeFaces.set(entity.id, faces);
        // The faces carry the indicator's triangles from now on: they follow its state.
        const item = this.dynamic.find(candidate => candidate.object === object);
        if (item?.indicator) {
          const kit = item.indicator;
          item.indicator = on => { kit(on); faces.lit(on); };
          faces.lit(item.lit === true);
        }
        this.changes++;
      });
    }
    else if ((entity.zia || entity.screen) && isProjector(entity.model)) {
      // Lot PROJ-1: its module comes with the first projector that shows something.
      void import('./projector-picture').then(({ ProjectorPicture }) => {
        if (this.disposed || !this.dynamic.some(item => item.entity === entity) || this.projections.has(entity.id)) return;
        const picture = new ProjectorPicture(entity, () => this.lineEntities.values());
        this.projections.set(entity.id, picture);
        this.scene.add(picture.group);
        this.changes++;
      });
    }
    else if ((entity.zia || entity.screen) && isZiaScreenModel(entity.model) && !glb) {
      // Lot EC-1: a flat screen showing its own images draws on the same glass as ZIA's face.
      const size = localSize(entity);
      const rect = ziaScreenRect(entity.model, size);
      // Lot Z-13: a score board draws its rows on a canvas twice as high.
      const screen = new (visuals.get('screens').ConsoleScreen)(size, { rect, canvas: ziaCanvasSize(rect, entity.screen?.show === 'scores' ? 2 : 1), colours: screenColours(entity.zia), who: entity.zia?.who, eyes: entity.zia?.eyes });
      if (entity.zia) screen.weak = () => this.networkAt(entity);
      object.add(screen.mesh);
      this.ziaScreens.set(entity.id, { entity, screen, painted: false });
    }
    let belt: BeltVisual | undefined;
    if (entity.mechanism?.type === 'conveyor') {
      belt = new (visuals.get('machines').BeltVisual)({ ...entity, mechanism: entity.mechanism });
      this.scene.add(belt.mesh);
    }
    let cone: ViewCone | undefined;
    // Every camera has its cone (lot OUTILS-3): always drawn in the Lab, in the game only when the author shows it.
    if (entity.mechanism?.type === 'security-camera') {
      cone = new (visuals.get('machines').ViewCone)(entity.mechanism.range, entity.mechanism.halfAngle, parseInt(coneColour(entity.mechanism).slice(1), 16), visuals.get('machines').coneBox(this.world?.room.floorPlan, entity.position));
      this.scene.add(cone.mesh);
    }
    let mount: CameraMount | undefined;
    if (entity.mechanism?.type === 'security-camera' && !glb && cameraWallArm(entity.model) && !hasBracket(entity, this.lineEntities.values())) {
      mount = new (visuals.get('machines').CameraMount)(entity.size, this.mountMaterial ??= visuals.get('machines').cameraMountMaterial());
      mount.update(object.position, frontYaw(entity), true);
      this.scene.add(mount.mesh);
    }
    // A mobile robot on a route or moved by a clip (lot ROBOTS-1): its body with parts that move.
    const rig = !source && entity.model && !entity.surface && (entity.route || entity.companion || entity.courier || this.animated.has(entity.id) || lineMachine(entity) || entity.mechanism?.type === 'count' || isPuppet(entity)) ? kitRigs[entity.model] : undefined;
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    const view = this;
    const walker = rig?.({ size: localSize(entity), color: entity.color, home: entity.position[1], takesOff: takesOff(entity), ...(entity.mechanism?.type === 'part-source' ? { shape: entity.mechanism.shape } : {}), fittings: entity.fittings, get limits() { return view.limitsNow(entity); } });
    if (walker) (object.children[0] as T.Mesh).geometry = walker.geometry;
    const write = marking ? object.children[0]?.userData.write as ((text: string) => void) | undefined : undefined;
    const mover = walker ?? this.puppetCopy(entity, object, own?.model);
    this.dynamic.push({ entity, object, indicator: clue ? indicator : undefined, imported: glb !== undefined, ...(own ? { own: true } : {}), ...(own?.rig ? { rig: own.rig } : {}), ...(belt ? { belt } : {}), ...(cone ? { cone } : {}), ...(mount ? { mount } : {}), ...(mover ? { walker: mover } : {}), ...(write && entity.mechanism?.type === 'decal' ? { words: { text: entity.mechanism.text!, shown: entity.mechanism.text!, write } } : {}) });
    object.userData.agiRest = object.quaternion.clone();
    this.scene.add(object);
    if (!compact && outlinedEntity(entity)) this.outlines.add(object, this.inkKey(entity));
    this.reflectionsDirty = true;
    return true;
  }

  /** A puddle takes its film (GRAPHISME-11) in place of the blot of the kit; in the Lab, once its module is there. */
  private dressPuddle(entity: Entity, object: T.Object3D) {
    const module = visuals.loaded('puddles');
    if (!module) {
      void visuals.loadOne('puddles').then(() => {
        if (this.disposed || !this.dynamic.some(item => item.object === object)) return;
        this.dressPuddle(entity, object);
        this.changes++;
      }, () => undefined);
      return;
    }
    if (!this.puddles) {
      this.zoneResources.push(this.puddles = new module.Puddles(this.profile !== 'eco', this.playing));
      if (this.puddles.drops) this.scene.add(this.puddles.drops);
    }
    object.clear();
    object.add(this.puddles.build(entity));
  }

  /**
   * A workshop capsule (ADR 0148): drawn by its module, loaded on demand. Until it arrives the
   * capsule is an empty group, filled when the module is there.
   */
  private addCapsule(entity: Entity) {
    const group = new T.Group();
    group.name = entity.id;
    group.position.set(...entity.position);
    const item: View['dynamic'][number] = { entity, object: group };
    const build = () => {
      const module = visuals.get('capsule');
      this.capsuleMaterials ??= new module.CapsuleMaterials();
      item.capsule = new module.CapsuleVisual(entity, capsuleScale(entity), this.capsuleMaterials, castsShadow(entity));
      group.add(item.capsule.object);
      // Its parts move against each other: one hull in their current pose (lot RENDU-1).
      if (outlinedEntity(entity)) this.outlines.posed(item.capsule.object, this.inkKey(entity));
    };
    if (visuals.loaded('capsule')) build();
    else {
      void visuals.loadOne('capsule').then(() => {
        if (this.disposed || !this.dynamic.includes(item) || item.capsule) return;
        build();
        this.shadowsDirty = true;
        this.changes++;
      }, () => undefined);
    }
    this.dynamic.push(item);
    this.scene.add(group);
    this.reflectionsDirty = true;
    return true;
  }

  /** Edit mode: replaces (or adds) the visual of an entity after a document change. */
  upsertEntity(entity: Entity) {
    if (!this.editable) throw new Error('La vue n’est pas en mode édition.');
    this.removeEntity(entity.id);
    markStanding(standingDecor([...this.dynamic.map(item => item.entity), entity]));
    this.kit.shell = shellOf([...this.dynamic.map(item => item.entity), entity]);
    this.kit.ceilings = ceilingsOf([...this.dynamic.map(item => item.entity), entity]);
    this.kit.footless = footless([...this.dynamic.map(item => item.entity), entity]);
    this.addEntity(entity);
    this.contactDirty = true;
    this.invalidateShadows();
    this.lineEntities.set(entity.id, entity);
    for (const picture of this.projections.values()) picture.invalidate();
    this.touchGround(entity);
  }

  /**
   * Editor (lot BUGS-1): lamps (and capsules with their light) moved without any other change:
   * their lights follow in place, no new view. False when one of them is not a light of this view
   * (the caller then builds a new view).
   */
  moveLights(entities: readonly Entity[]) {
    if (!this.editable) throw new Error('La vue n’est pas en mode édition.');
    let moved = true;
    for (const entity of entities) moved = this.roomLights.moveLight(entity) && moved;
    this.invalidateShadows();
    return moved;
  }

  /**
   * Editor (lot LAMPES-1, greg 2026-12-18): lamps added, removed or set otherwise (colour, power,
   * reach, kind, shadow, state at the start). Their lights change in this view, the budget is
   * shared again and the glows follow: no new view, the Lab is not held. False when the change
   * needs a new view (a room of the plan becomes dark or lit, a capsule's light).
   */
  editLights(room: Pick<World['room'], 'entities' | 'floorPlan'>, ready?: () => void) {
    if (!this.editable) throw new Error('La vue n’est pas en mode édition.');
    const dark = room.floorPlan ? darkRooms(room.floorPlan, room.entities) : [];
    if (JSON.stringify(dark) !== this.darkKey) return false;
    const counts = this.lightCounts();
    if (!this.roomLights.sync(room.entities)) return false;
    // Diagnostics: lamp edits made in this view (no new one).
    const canvas = this.renderer.domElement;
    canvas.dataset.lightEdits = String(Number(canvas.dataset.lightEdits ?? 0) + 1);
    this.applyShadowPlan();
    this.baseGlows = this.roomLights.glowLamps();
    this.buildGlows();
    this.invalidateShadows();
    this.changes++;
    // Same lights per kind (a colour, a power, a reach, a lamp past the budget): no program changes.
    if (this.lightCounts() !== counts) this.compileLights(ready);
    return true;
  }

  /** The lights the shaders count (kind, shadow): another count builds every lit program again. */
  private lightCounts() {
    const counts: Record<string, number> = {};
    this.scene.traverseVisible(object => {
      if (!(object as T.Light).isLight) return;
      const key = `${object.type}${object.castShadow ? '+' : ''}`;
      counts[key] = (counts[key] ?? 0) + 1;
    });
    return JSON.stringify(Object.entries(counts).sort());
  }

  /**
   * The programs of the new lights (another count of lamps per kind changes every lit material's
   * shader) are built while the view keeps its last picture: one object at a time, the page
   * answering between two (lot LAMPES-1). `ready` asks for the next frame once they are linked.
   */
  private compileLights(ready?: () => void) {
    const run = ++this.lightsRun;
    this.lightsHeld = true;
    const before = this.renderer.info.programs?.length ?? 0;
    const release = () => {
      if (run !== this.lightsRun) return;
      this.lightsHeld = false;
      // Diagnostics: the programs the last lamp edit built.
      this.renderer.domElement.dataset.lightPrograms = String((this.renderer.info.programs?.length ?? 0) - before);
      this.changes++;
      ready?.();
    };
    void (async () => {
      if (this.disposed || this.renderer.getContext().isContextLost()) return;
      this.camera.updateMatrixWorld();
      this.prepareLights(this.scene, this.camera, this.led());
      if (this.renderer.extensions.has('KHR_parallel_shader_compile')) {
        await this.renderer.compileAsync(this.scene, this.camera).catch(() => undefined);
        return;
      }
      const firsts = new Map<string, T.Object3D>();
      this.scene.traverseVisible(object => {
        const material = (object as T.Mesh).material as T.Material | T.Material[] | undefined;
        if (!material || !(object instanceof T.Mesh || object instanceof T.Points || object instanceof T.Line || object instanceof T.Sprite)) return;
        for (const one of Array.isArray(material) ? material : [material]) {
          const kind = `${one.uuid}:${(object as T.InstancedMesh).isInstancedMesh ? 'i' : ''}${(object as T.SkinnedMesh).isSkinnedMesh ? 's' : ''}${object.type}`;
          if (!firsts.has(kind)) firsts.set(kind, object);
        }
      });
      let since = performance.now();
      for (const object of firsts.values()) {
        if (run !== this.lightsRun || this.disposed || this.renderer.getContext().isContextLost()) return;
        const materials = this.renderer.compile(object, this.camera, this.scene);
        for (const material of materials) (this.renderer.properties.get(material) as { currentProgram?: { getUniforms(): unknown } }).currentProgram?.getUniforms();
        if (performance.now() - since > BOOT_SLICE_MS) {
          await new Promise(resolve => setTimeout(resolve, 0));
          since = performance.now();
        }
      }
    })().finally(release);
  }

  /** Replaces the routes of the level (an edit, or their module just loaded): drawn at the next frame. */
  setRoutes(routes: Readonly<NonNullable<World['room']['routes']>>) {
    if (this.disposed) return;
    // The same routes as those drawn (the pointer moved, the draft did not): nothing to build.
    if (!this.linesDirty && this.linesBuilt !== undefined && visuals.loaded('lines') && JSON.stringify(routes) === this.linesBuilt) {
      this.routes = routes;
      return;
    }
    this.routes = routes;
    this.linesDirty = true;
    this.changes++;
    // The first route of a room that had none (a tool of the Studio): its module loads now, and
    // the routes are drawn at the frame after it arrives.
    if (routes.length && !visuals.loaded('lines')) {
      void visuals.loadOne('lines').then(() => {
        if (this.disposed) return;
        this.linesDirty = true;
        this.changes++;
      }, () => undefined);
    }
  }

  /** Edit mode: an object left, came or changed. A moving support carries its piece of line: built again with its new visual. */
  private touchGround(entity: Entity) {
    if (!this.routes.length) return;
    const module = visuals.loaded('lines');
    if (!module || module.isMover(entity, GROUND_RULES)) this.linesDirty = true;
    else this.groundTouched = true;
  }

  /** Builds the lines again when they or their ground changed; an object moved elsewhere costs nothing. */
  private refreshLines() {
    const entities = [...this.lineEntities.values()];
    const ground = visuals.loaded('lines')?.groundKey(this.routes, entities, GROUND_RULES);
    this.groundTouched = false;
    if (!this.linesDirty && ground === this.linesGround) return;
    this.buildLines(entities);
  }

  /**
   * Builds the floor lines on the ground of these entities, if the level has some and their module
   * is loaded (`visuals.ts`). Read by the tests: `data-floor-lines` (triangles).
   */
  private buildLines(entities: readonly Entity[]) {
    this.linesDirty = false;
    const module = visuals.loaded('lines');
    if (this.lines) {
      module?.disposeFloorLines(this.lines);
      this.lines = undefined;
    }
    const canvas = this.renderer.domElement;
    if (!this.routes.length || !module) {
      delete canvas.dataset.floorLines;
      this.linesBuilt = undefined;
      return;
    }
    // Added to the scene, `data-floor-lines` on the canvas; a moving support (a hatch): its visual.
    // Edit mode: the routes hidden in the editor are left out (« Étage seul »).
    const shown = this.editable && this.hiddenIds.size ? this.routes.filter(route => !this.hiddenIds.has(route.id)) : this.routes;
    this.lines = module.buildFloorLines(shown, entities, GROUND_RULES, this.scene, canvas, id => this.dynamic.find(item => item.entity.id === id), key => this.surfaces.material(key));
    this.linesBuilt = JSON.stringify(this.routes);
    if (this.editable) this.linesGround = module.groundKey(this.routes, entities, GROUND_RULES);
    canvas.dataset.routeBuilds = String(++this.lineBuilds);
    this.changes++;
  }

  /** Edit mode: removes the visual of an entity (its kit resources stay cached for reuse). */
  removeEntity(id: string) {
    const authored = this.lineEntities.get(id);
    if (authored) {
      this.lineEntities.delete(id);
      this.touchGround(authored);
    }
    const index = this.dynamic.findIndex(item => item.entity.id === id);
    if (index < 0) return;
    const [item] = this.dynamic.splice(index, 1);
    this.contactDirty = true;
    this.bindingDirty = true;
    this.outlines.forget(item!.object);
    item!.object.removeFromParent();
    if (item!.entity.window) this.windows?.drop(item!.object);
    item!.rig?.dispose();
    if (item!.belt) this.beltsLoose = true;
    item!.belt?.dispose();
    item!.cone?.dispose();
    item!.mount?.dispose();
    item!.walker?.dispose();
    item!.capsule?.dispose();
    this.arcadeFaces.get(id)?.dispose();
    this.arcadeFaces.delete(id);
    this.kit.releaseInstance(item!.object);
    this.screens.get(id)?.screen.dispose();
    this.screens.delete(id);
    this.ziaScreens.get(id)?.screen.dispose();
    this.ziaScreens.delete(id);
    this.projections.get(id)?.dispose();
    this.projections.delete(id);
    // A surface may be gone or elsewhere: the other pictures are laid again.
    for (const picture of this.projections.values()) picture.invalidate();
    this.previews.delete(id);
    this.invalidateShadows();
  }

  /** Edit mode: shows an entity at a temporary position while it is dragged. */
  setPreview(id: string, position: readonly [number, number, number] | undefined) {
    if (position) this.previews.set(id, position);
    else this.previews.delete(id);
    this.changes++;
  }

  /** Edit mode: draws a moving piece at `share` (0 at rest, 1 at the end) of its action, or at its place (undefined). */
  setTrial(id: string, share: number | undefined) {
    if (share === undefined) this.trials.delete(id);
    else this.trials.set(id, Math.min(1, Math.max(0, share)));
    // Read by the browser tests: the pieces drawn part-way and their share.
    this.expose('editTrial', [...this.trials].map(([key, value]) => `${key}:${value.toFixed(2)}`).join(','));
    this.changes++;
  }

  /** Edit mode: outlines the selected box (world-axis collision box), or hides the outline. */
  setSelection(box: { position: readonly number[]; size: readonly number[] } | undefined) {
    if (!box) {
      this.aids.selection.visible = false;
    } else {
      const [x, y, z] = box.position as [number, number, number];
      const [w, h, d] = box.size as [number, number, number];
      this.aids.selection.box.min.set(x - w / 2, y - h / 2, z - d / 2);
      this.aids.selection.box.max.set(x + w / 2, y + h / 2, z + d / 2);
      this.aids.selection.visible = true;
    }
    this.changes++;
  }

  /** Edit mode: R-01 stands at once as its settings say (mode, neck, straitjacket), no change of shape played. */
  settleRobot(world: World) {
    this.rig.pointHead(world.body.head, 0, 0, 0);
    this.rig.mode?.(world.body.mode);
    this.rig.trainee?.(world.straitjacket);
    this.rig.settle?.();
  }

  /** Edit mode: shows the move arrows, rotation rings or scale handles at `center` (undefined hides them); `hot` is highlighted. */
  setGizmo(mode: 'move' | 'rotate' | 'scale' | undefined, center?: readonly number[], hot?: 'x' | 'y' | 'z', flat?: boolean) {
    this.aids.gizmo.set(mode, center, hot, flat);
    // Read by the browser tests: the tool shown and the handle under the pointer.
    this.expose('editGizmo', this.aids.gizmo.mode ? `${this.aids.gizmo.mode}${hot ? `:${hot}` : ''}` : 'off');
    this.changes++;
  }

  /** CSS size of the view (cached by the resize observer: no layout read). */
  get viewSize() {
    return { width: this.hostWidth, height: this.hostHeight };
  }

  private noCachedShadow(object: T.Object3D) {
    // R-01's lamp keeps its own: it follows the shadow plan, and its programs with it.
    object.traverse(node => { if (!(node as T.Light).isLight) node.castShadow = false; });
  }

  /**
   * Edit mode « dollhouse »: large solids crossing the line from the camera to the focus (walls,
   * ceiling, big partitions) are hidden, so the room is seen from outside or from above without
   * any collision for the editor camera. Small and narrow objects stay visible (`cutsView`).
   */
  private cutAway(target: T.Vector3) {
    const from = this.camera.position;
    const direction = target.clone().sub(from);
    const length = direction.length();
    direction.normalize();
    const ray = new T.Ray(from.clone(), direction);
    const box = new T.Box3();
    const hit = new T.Vector3();
    const cut = new Set<string>();
    for (const { entity } of this.dynamic) {
      const id = entity.id;
      if (!cutsView(entity)) continue;
      const [x, y, z] = entity.position;
      const [w, h, d] = entity.size;
      if (this.uncutFloors.has(id) && from.y > y + h / 2) continue;
      box.min.set(x - w / 2, y - h / 2, z - d / 2);
      box.max.set(x + w / 2, y + h / 2, z + d / 2);
      // The floor under the focus never hides; anything else between camera and focus does.
      if (box.containsPoint(target)) continue;
      if (ray.intersectBox(box, hit) && hit.distanceTo(from) < length) cut.add(id);
    }
    // A duct's wall is cut whole (CONDUITS-13c): its pieces in the same plane, short ones included.
    const ductWalls = this.dynamic.filter(({ entity }) => entity.structure === 'wall' && entity.id.startsWith('plan-duct-'));
    for (const { entity } of ductWalls.filter(item => cut.has(item.entity.id))) {
      const thin = entity.size[0] < entity.size[2] ? 0 : 2;
      const duct = entity.id.replace(/-(roof-)?\d+$/, '');
      for (const { entity: other } of ductWalls) {
        const otherThin = other.size[0] < other.size[2] ? 0 : 2;
        if (otherThin === thin && other.id.replace(/-(roof-)?\d+$/, '') === duct && Math.abs(other.position[thin]! - entity.position[thin]!) < 0.01) cut.add(other.id);
      }
    }
    // What hangs on a cut wall (displays, switches, lamps: non-solid) goes with it.
    if (cut.size) {
      const cutBoxes = this.dynamic.filter(item => cut.has(item.entity.id)).map(({ entity }) => {
        const [x, y, z] = entity.position;
        const [w, h, d] = entity.size;
        return new T.Box3(new T.Vector3(x - w / 2 - 0.12, y - h / 2 - 0.12, z - d / 2 - 0.12), new T.Vector3(x + w / 2 + 0.12, y + h / 2 + 0.12, z + d / 2 + 0.12));
      });
      for (const { entity } of this.dynamic) {
        // A belt lies on the floor, though a sloped or curved one is not solid: a duct's shell round the room does not take it along.
        if (entity.solid || entity.mechanism?.type === 'conveyor' || cut.has(entity.id)) continue;
        const [x, y, z] = entity.position;
        const [w, h, d] = entity.size;
        box.min.set(x - w / 2, y - h / 2, z - d / 2);
        box.max.set(x + w / 2, y + h / 2, z + d / 2);
        if (box.containsPoint(target)) continue;
        if (cutBoxes.some(wall => wall.containsBox(box))) cut.add(entity.id);
      }
    }
    this.applyCut(cut);
  }

  private applyCut(cut: Set<string>) {
    const key = [...cut].sort().join('|');
    if (key === this.cutKey) return;
    this.cutKey = key;
    this.cutIds = cut;
    this.unseen = new Set([...cut, ...this.hiddenIds]);
    for (const { entity, object } of this.dynamic) object.visible = !this.hiddenIds.has(entity.id) && !cut.has(entity.id);
    this.renderer.domElement.dataset.editCutaway = String(cut.size);
    this.changes++;
  }

  /** Edit mode: draws signal links between entity centres (an empty list hides them). */
  setLinks(segments: readonly (readonly [readonly number[], readonly number[]])[]) {
    const positions: number[] = [];
    const colors: number[] = [];
    // Each link is split in four pieces so its colour shows the direction of the signal.
    for (const [from, to] of segments) {
      for (let k = 0; k < 4; k++) {
        for (const t of [k / 4, (k + 1) / 4]) {
          positions.push(...[0, 1, 2].map(axis => from[axis]! + (to[axis]! - from[axis]!) * t));
          colors.push(1 - 0.7 * t, 0.6 + 0.3 * t, 0.2 + 0.8 * t);
        }
      }
    }
    // Replaced attributes keep their GPU buffers until the geometry is disposed (as for the beams).
    this.aids.wires.geometry.dispose();
    this.aids.wires.geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    this.aids.wires.geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    this.aids.wires.visible = this.still && this.editLines && segments.length > 0;
    this.changes++;
  }

  /** Edit mode: the lines of links, of the jump aid and of the animation shown or not (« Traits » of the view bar). */
  private editLines = true;
  setEditLines(on: boolean) {
    this.editLines = on;
    const drawn = (lines: T.LineSegments) => (lines.geometry.getAttribute('position')?.count ?? 0) > 0;
    this.aids.wires.visible = this.still && on && drawn(this.aids.wires);
    this.aids.jumps.visible = this.still && on && drawn(this.aids.jumps);
    this.aids.aims.visible = this.still && on && drawn(this.aids.aims);
    this.aids.guides.visible = this.still && (on || this.toolGuides) && (drawn(this.aids.guides) || this.aids.fills.visible);
    this.renderer.domElement.dataset.editLines = String(on);
    this.changes++;
  }

  /**
   * Edit mode: lines of the jump aid (lot P-1), from an edge of the selection to each surface
   * around it, with a short tick at each end. One draw call; an empty list hides them.
   */
  setJumpGuides(links: readonly { readonly from: readonly number[]; readonly end: readonly number[]; readonly color: readonly [number, number, number] }[]) {
    const positions: number[] = [];
    const colors: number[] = [];
    const TICK = 0.05;
    for (const { from, end, color } of links) {
      const [ax, ay, az] = from as [number, number, number];
      const [bx, by, bz] = end as [number, number, number];
      // Doubled 1 cm higher: lines are one pixel wide in WebGL, two read better from afar.
      positions.push(ax, ay, az, bx, by, bz, ax, ay + 0.01, az, bx, by + 0.01, bz, ax, ay, az, ax, ay + TICK, az, bx, by, bz, bx, by + TICK, bz);
      for (let k = 0; k < 8; k++) colors.push(color[0], color[1], color[2]);
    }
    this.aids.jumps.geometry.dispose();
    this.aids.jumps.geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    this.aids.jumps.geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    this.aids.jumps.visible = this.still && this.editLines && positions.length > 0;
    this.renderer.domElement.dataset.jumpGuides = String(links.length);
    this.changes++;
  }

  /** Edit mode: the lines of the chosen camera (lot CM-1), same form as `setGuides`; an empty list hides them. */
  setAimGuides(segments: readonly { readonly points: readonly number[]; readonly color: readonly [number, number, number] }[]) {
    const positions: number[] = [];
    const colors: number[] = [];
    for (const { points, color } of segments) {
      for (let index = 0; index + 2 < points.length; index += 3) {
        positions.push(points[index]!, points[index + 1]!, points[index + 2]!);
        colors.push(color[0], color[1], color[2]);
      }
    }
    this.aids.aims.geometry.dispose();
    this.aids.aims.geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    this.aids.aims.geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    this.aids.aims.visible = this.still && this.editLines && positions.length > 0;
    this.renderer.domElement.dataset.cameraAims = String(positions.length / 6);
    this.changes++;
  }

  /** The guides are what an open tool draws, not the lines « Traits » shows. */
  private toolGuides = false;
  /**
   * Edit mode: helper lines of the animation mode, as coloured segments in room coordinates
   * (`points`: x, y, z of each end, two ends per segment). One draw call, replaced as a whole
   * when the Studio changes them; an empty list hides them. « Traits » hides them, unless they are
   * what an open tool is drawing (`tool`, CONDUITS-26): without them, only its points were left.
   */
  setGuides(segments: readonly { readonly points: readonly number[]; readonly color: readonly [number, number, number]; readonly fill?: true }[], tool = false) {
    // `fill` (CONDUITS-21): see-through triangles (three corners each) instead of segments.
    const lists = [false, true].map(fill => {
      const positions: number[] = [];
      const colors: number[] = [];
      for (const { points, color } of segments.filter(item => Boolean(item.fill) === fill)) {
        for (let index = 0; index + 2 < points.length; index += 3) {
          positions.push(points[index]!, points[index + 1]!, points[index + 2]!);
          colors.push(color[0], color[1], color[2]);
        }
      }
      return [positions, colors] as const;
    });
    [this.aids.guides, this.aids.fills].forEach(({ geometry }, at) => {
      geometry.dispose();
      geometry.setAttribute('position', new T.Float32BufferAttribute(lists[at]![0], 3));
      geometry.setAttribute('color', new T.Float32BufferAttribute(lists[at]![1], 3));
    });
    const count = lists[0]![0].length;
    this.toolGuides = tool;
    this.aids.fills.visible = lists[1]![0].length > 0;
    // The triangles hang from the lines: both show together.
    this.aids.guides.visible = this.still && (this.editLines || tool) && (count > 0 || this.aids.fills.visible);
    this.renderer.domElement.dataset.guideFills = String(this.aids.guides.visible ? lists[1]![0].length / 9 : 0);
    this.renderer.domElement.dataset.animationGuides = String(count / 6);
    this.changes++;
  }

  /** Edit mode: the cinematic camera being placed, its picture drawn small in a corner (docs/144). */
  private inset: { readonly pose: CameraPose; readonly box: InsetBox } | undefined;
  private readonly insetCamera = new T.PerspectiveCamera(55, 16 / 9, 0.05, 100);

  /** What a camera sees, over a corner of the view (`box`: CSS pixels from the top left); none: nothing. */
  setInset(pose?: CameraPose, box?: InsetBox) {
    if (!this.inset && !pose) return;
    this.inset = pose && box ? { pose: structuredClone(pose), box } : undefined;
    this.renderer.domElement.dataset.cameraInset = this.inset ? pose!.position.map(value => value.toFixed(2)).join(',') : 'off';
    this.changes++;
  }

  /**
   * One more pass over the scene, only for the images already due. The editor's marks are left out
   * and the walls cut away for the editor's own camera come back: it is the picture of the game.
   */
  private drawInset({ pose, box }: NonNullable<View['inset']>) {
    const camera = this.insetCamera;
    camera.layers.mask = this.camera.layers.mask;
    camera.near = box.near ?? this.camera.near;
    camera.far = this.camera.far;
    camera.fov = pose.fov;
    camera.aspect = box.width / box.height;
    camera.updateProjectionMatrix();
    camera.position.set(...pose.position);
    camera.up.set(0, 1, 0);
    camera.lookAt(...pose.target);
    if (pose.roll) camera.rotateZ(pose.roll * Math.PI / 180);
    camera.updateMatrixWorld();
    const marks: T.Object3D[] = [...this.aids.objects, ...(this.pivot ? [this.pivot.group] : []),
      // The volumes only the editor shows: trigger zones, hidden teleports.
      ...this.dynamic.filter(({ entity }) => unseenVolume(entity)).map(({ object }) => object)];
    const shown = marks.filter(mark => mark.visible);
    const walls = this.dynamic.filter(({ entity, object }) => !object.visible && this.cutIds.has(entity.id) && !this.hiddenIds.has(entity.id));
    for (const mark of shown) mark.visible = false;
    for (const { object } of walls) object.visible = true;
    // The drawing buffer may be smaller than the page's box (resolution of the profile).
    const [x, y] = [this.width / Math.max(1, this.hostWidth), this.height / Math.max(1, this.hostHeight)];
    const area = [box.left * x, this.height - (box.top + box.height) * y, box.width * x, box.height * y] as const;
    this.renderer.shadowMap.needsUpdate = false;
    try {
      this.renderer.setViewport(...area);
      this.renderer.setScissor(...area);
      this.renderer.setScissorTest(true);
      setProjectionClip(this.projection.clips, camera);
      this.renderer.render(this.scene, camera);
    } finally {
      this.renderer.setScissorTest(false);
      this.renderer.setViewport(0, 0, this.width, this.height);
      setProjectionClip(this.projection.clips, this.camera);
      for (const mark of shown) mark.visible = true;
      for (const { object } of walls) object.visible = false;
    }
  }

  /**
   * Edit mode: the handles of a point editor (lot CD-6): a ball of `size` m (radius) at each place,
   * in its colour, over everything. At most 64; an empty list hides them.
   */
  setHandles(list: readonly { readonly at: readonly [number, number, number]; readonly color: readonly [number, number, number]; readonly size: number }[]) {
    const shown = list.slice(0, this.aids.handles.instanceMatrix.count);
    const matrix = new T.Matrix4();
    const color = new T.Color();
    shown.forEach(({ at, color: [r, g, b], size }, index) => {
      matrix.makeScale(size, size, size).setPosition(at[0], at[1], at[2]);
      this.aids.handles.setMatrixAt(index, matrix);
      this.aids.handles.setColorAt(index, color.setRGB(r, g, b));
    });
    this.aids.handles.count = shown.length;
    this.aids.handles.instanceMatrix.needsUpdate = true;
    if (this.aids.handles.instanceColor) this.aids.handles.instanceColor.needsUpdate = true;
    this.aids.handles.visible = this.editable && shown.length > 0;
    this.renderer.domElement.dataset.editHandles = String(shown.length);
    this.changes++;
  }

  /**
   * Edit mode: R-01 outlined in other poses of a gesture (the keys before and after the one shown,
   * docs/36 § 12.7). None: no outline. Redrawn only when a pose or the robot changes.
   */
  setRobotGhosts(moods: readonly MoodPose[]) {
    this.ghostMoods = moods;
    this.ghostKey = '';
    if (!moods.length) {
      this.aids.robotGhosts.visible = false;
      this.renderer.domElement.dataset.robotGhosts = '0';
    }
    this.changes++;
  }

  /** Edit mode: the mode « Personnages » shows of a character, in place of the one it starts in (docs/238 § 4). */
  shownMode: { readonly entity: string; readonly mode?: string | undefined } | undefined;
  /** How far its joints go in the mode it is in. */
  private limitsNow(entity: Entity) {
    return entity.modeTraits ? limitsIn(entity, this.modeOf(entity)) : entity.limits;
  }
  /** Its look and its rest there. */
  private lifeNow(entity: Entity): Life | undefined {
    const mode = entity.modeTraits && this.modeOf(entity), traits = mode === undefined ? undefined : entity.modeTraits![mode], own = traits?.life;
    // Out of action it looks at nobody; asleep it breathes.
    if (traits?.out) return traits.out === 'asleep' ? { breath: Math.max(1, own?.breath ?? entity.life?.breath ?? 0) } : undefined;
    return own ? { ...entity.life, ...own } : entity.life;
  }
  private modeOf(entity: Entity) {
    return this.shownMode?.entity === entity.id ? this.shownMode.mode : this.world && modeNow(this.world.room, entity, this.world.signalValue(entity.modes!));
  }

  /** Edit mode: entities hidden in the editor (never saved; they still exist in the room). */
  setHidden(ids: ReadonlySet<string>, floors: ReadonlySet<string> = new Set()) {
    this.uncutFloors = floors;
    // Routes hidden or shown again (« Étage seul »): their lines are built again without them.
    const routes = (set: ReadonlySet<string>) => this.routes.filter(route => set.has(route.id)).map(route => route.id).join('|');
    if (routes(ids) !== routes(this.hiddenIds)) this.linesDirty = true;
    this.hiddenIds = new Set(ids);
    this.unseen = new Set([...this.cutIds, ...ids]);
    // What is hidden casts no shadow (greg 2026-12-11): the maps and the soft patches are redrawn.
    this.shadowsDirty = true;
    this.contactDirty = true;
    this.renderer.domElement.dataset.editHidden = String(this.hiddenIds.size);
    this.changes++;
  }

  /** Edit mode: shows where a dragged catalogue element would land (or hides the preview). */
  setGhost(box: { position: readonly number[]; size: readonly number[] } | undefined, valid = true) {
    if (!box) this.aids.ghost.visible = false;
    else {
      const [x, y, z] = box.position as [number, number, number];
      const [w, h, d] = box.size as [number, number, number];
      this.aids.ghost.box.min.set(x - w / 2, y - h / 2, z - d / 2);
      this.aids.ghost.box.max.set(x + w / 2, y + h / 2, z + d / 2);
      (this.aids.ghost.material as T.LineBasicMaterial).color.set(valid ? 0x4cd964 : 0xff4d4d);
      this.aids.ghost.visible = true;
    }
    this.changes++;
  }

  private lensShift = 0;
  /** Narrow windows: the text is a band at the bottom, the picture's centre moves up instead. */
  private lensRise = 0;
  private appliedRise = 0;
  private appliedShift = 0;
  /**
   * Moves the centre of the picture right by `fraction` of the width (0: centred). The terminal
   * covers the left of the canvas with its text: the object it frames is drawn in the rest, by the
   * same camera and the same renderer (no second view, no second context).
   */
  setLensShift(fraction: number, rise = 0) {
    const value = Math.max(0, Math.min(0.45, fraction));
    const up = Math.max(0, Math.min(0.45, rise));
    if (value === this.lensShift && up === this.lensRise) return;
    this.lensShift = value;
    this.lensRise = up;
    this.changes++;
  }

  /**
   * Shows or hides the pivot of the edit camera (the session shows it while the camera is being
   * moved, if the author keeps it on). Drawn at the next frame; nothing is drawn for it alone.
   */
  setPivot(shown: boolean) {
    if (!this.editable || shown === this.pivotShown) return;
    this.pivotShown = shown;
    this.changes++;
  }

  private placePivot(world: World) {
    if (!this.pivot) {
      this.pivot = new EditorPivot();
      this.scene.add(this.pivot.group);
    }
    const look = this.smoothedLook;
    const ground = groundAt(world.layers.ground, entity => world.position(entity), look.x, look.z, 0.01, look.y);
    this.pivot.place(this.pivotShown ? [look.x, look.y, look.z] : undefined, this.camera.position.distanceTo(look), Math.min(ground, look.y));
    this.renderer.domElement.dataset.editPivot = this.pivot.group.visible ? 'shown' : 'hidden';
  }

  /** Camera target in orbit view; undefined follows the robot. */
  setFocus(point: readonly [number, number, number] | undefined) {
    this.focus = point;
    if (point) this.renderer.domElement.dataset.editFocus = point.map(value => value.toFixed(2)).join(',');
    this.changes++;
  }

  private screenView(world: World, entity: Entity) {
    const state = world.consoles.get(entity.id);
    if (entity.mechanism?.type !== 'ai-console' || !state) return undefined;
    const { consoleScreen, insertedDisk } = visuals.get('screens');
    return consoleScreen(entity.mechanism, state, insertedDisk(world.room.entities, state), world.seconds, world.terminalFace(entity.id));
  }

  /**
   * Reflections of the « Qualité » profile, on the reflective materials only (reflections.ts).
   * Done before the next frame once something that holds materials entered the scene or the
   * lighting changed; the materials shared between views are reset by the next view the same way.
   */
  /**
   * Behind a Neural Boot (greg, 2026-12-13): the environment put off at construction is built now,
   * before the shaders are compiled (its materials then compile once, with it). True when it was:
   * the graphics process filters it at the next presentation, a freeze of its own.
   */
  buildPendingEnvironment(): boolean {
    if (!this.environmentLater || this.editable) return false;
    this.environmentLater = false;
    if (this.disposed || this.environment || this.reflections <= 0 || this.renderer.getContext().isContextLost()) return false;
    const started = performance.now();
    this.environment = reflectionEnvironment(this.renderer);
    this.expose('environmentMs', (performance.now() - started).toFixed(0));
    this.reflectionsDirty = true;
    this.changes++;
    return true;
  }

  /** The editor's environment, once its first frame is on screen (OP-5). */
  private buildEnvironmentLater() {
    this.environmentLater = false;
    // After the frame callback that reports the room ready (session.ts), never inside it.
    requestAnimationFrame(() => setTimeout(() => {
      if (this.disposed || this.environment || this.reflections <= 0 || this.renderer.getContext().isContextLost()) return;
      const started = performance.now();
      this.environment = reflectionEnvironment(this.renderer);
      this.expose('environmentMs', (performance.now() - started).toFixed(0));
      this.reflectionsDirty = true;
      this.changes++;
    }, 0));
  }

  private applyReflections() {
    this.reflectionsDirty = false;
    const reading = applyReflections(this.scene, this.reflections > 0 ? this.environment ?? null : null, this.reflections);
    this.expose('reflectiveMaterials', String(reading));
  }

  /** Indicators of temporary states blink, unless the level or « animations réduites » says steady. */
  private get blinks() {
    return this.blinking && !this.steadyIndicators;
  }

  /**
   * Phase of the common blink clock while a temporary state runs, nothing otherwise: part of the
   * frame signature, so a blink costs two frames a second and a room at rest stays at rest.
   */
  blinkKey(world: World) {
    // The LED behind the head blinks while the lamp overheated (lot ROBOT): two frames a second.
    const overheat = world.body.overheated && this.blinks ? `h${blinkPhase(world.seconds)}` : world.body.overheated ? 'h' : '';
    return (this.blinks && world.countingDown ? blinkPhase(world.seconds) : '') + overheat + (this.living?.inSight ? `l${Math.floor(world.seconds * this.living.pace)}` : '')
      + (this.glint?.shining ? `g${Math.floor(world.seconds * 20)}` : '')
      // Leaves, sheets and ribbons in the air of a grille: eight pictures a second while one is near and in sight.
      + (this.breeze?.inSight ? `v${Math.floor(world.seconds * 8)}` : '')
      // The marks of the laser cool, then fade: four pictures a second until they are gone.
      + (this.laserShow?.burns.mesh.visible ? `b${Math.floor(world.seconds * 4)}` : '');
  }

  /** What a flat screen or a projector shows now: an AI's face, its pictures, its animation, its scores. */
  private screenOf(world: World, entity: Entity) {
    return visuals.get('screens').flatScreenView(this.editable ? entity : world.standing(entity), world.player, world.seconds, world.dialogues.faceOf(castOf(entity.zia), world.seconds) ?? ZIA_MOODS[world.zia.moodOf(castOf(entity.zia))].face, entity.screen?.show === 'scores' ? world.scoreBoardRows(entity) : undefined);
  }

  /** Lot PROJ-1: lit by its command in play; always in the Lab, where its author places the picture. */
  private projecting(world: World, entity: Entity) {
    return this.editable || entity.mechanism?.type !== 'lamp' || world.active(entity.id);
  }

  /** Lot PROJ-2: R-01 and the objects of the room stop the light of the projectors, and receive it. */
  private shadeProjections() {
    let passes = 0;
    for (const picture of this.projections.values()) {
      if (picture.shade(this.renderer, this.castersFor(picture.entity.id), this.staticMeshes)) passes++;
    }
    if (passes) this.renderer.domElement.dataset.projectorShadows = String(this.projectorShadows += passes);
  }

  private projectorShadows = 0;

  private *castersFor(projector: string): Iterable<Caster> {
    // In its own view R-01 is not drawn, and still stands in the light.
    if (this.robot.visible) yield { object: this.robot, radius: 1, live: true, hidden: this.placeholder, whole: true, seen: this.placeholder.visible };
    for (const item of this.dynamic) {
      const { entity, object } = item;
      if (entity.id === projector) continue;
      // In the Lab a piece drawn by a batch, or cut away for the camera, is still there.
      const there = this.editable && !this.hiddenIds.has(entity.id);
      yield { object, radius: Math.hypot(...entity.size) / 2 + 0.1, live: Boolean(item.rig || item.walker || item.capsule), seen: there ? !this.cutIds.has(entity.id) || this.trials.has(entity.id) : object.visible, ...(there ? { hidden: object } : {}) };
    }
    for (const { entity, object } of this.packed) yield { object, radius: Math.hypot(...entity.size) / 2 + 0.1, seen: object.visible };
  }

  /** What each projector shows now; undefined: an AI's face or an animation too far from the robot to move, which keeps its last picture. */
  private projectorViews(world: World): Map<ProjectorPicture, ScreenView | undefined> {
    const moving = visuals.get('screens').animatedZiaScreens(this.projections.values(), world.player);
    return new Map([...this.projections.values()].map(picture => {
      const { screen } = picture.entity;
      const still = picture.painted && (screen ? screen.show === 'clip' && !visuals.get('screens').changesAlone(picture.entity, world.player) : !moving.has(picture));
      return [picture, still ? undefined : this.screenOf(world, picture.entity)];
    }));
  }

  /** The network of the AIs where a screen stands, for the interference on it (GRAPHISME-14); none in the Lab, in Éco nor with « animations réduites ». */
  private networkAt(entity: Entity) {
    return this.editable || this.profile === 'eco' || this.steadyIndicators ? undefined : this.world?.zia.network(entity.position);
  }

  /** What every console screen shows now: part of the frame signature (boot, blink, floppy). */
  consoleKey(world: World) {
    let key = '';
    for (const { entity, screen } of this.screens.values()) {
      const view = this.screenView(world, entity);
      if (view) key += visuals.get('screens').screenKey(view) + screen.motionKey(view, world.seconds) + ';';
    }
    // ZIA's faces (lot Z-2): those that move, and those never drawn yet.
    if (this.ziaScreens.size) {
      const moving = visuals.get('screens').animatedZiaScreens(this.ziaScreens.values(), world.player);
      for (const item of this.ziaScreens.values()) {
        if (item.painted && !moving.has(item) && !visuals.get('screens').changesAlone(item.entity, world.player)) continue;
        const view = this.screenOf(world, item.entity);
        key += item.painted ? visuals.get('screens').screenKey(view) + item.screen.motionKey(view, world.seconds) + ';' : 'new;';
      }
    }
    if (this.projections.size) {
      for (const [picture, view] of this.projectorViews(world)) key += picture.signature(view, this.projecting(world, picture.entity), world.seconds) + ';';
    }
    return key;
  }

  /** Client coordinates of a world point in the last frame's picture, or undefined behind the camera or out of the frame. */
  projectVisible(point: readonly [number, number, number]) {
    const ndc = new T.Vector3(...point).project(this.camera);
    if (ndc.z > 1 || Math.abs(ndc.x) > 1 || Math.abs(ndc.y) > 1) return undefined;
    const rect = this.renderer.domElement.getBoundingClientRect();
    return [rect.left + (ndc.x + 1) / 2 * rect.width, rect.top + (1 - ndc.y) / 2 * rect.height] as const;
  }

  /**
   * Where a world point is on the canvas (CSS pixels from its corner), held inside `margin` when it
   * is off the picture; behind the camera, on the side it is (TACTILE-1: the buttons on the things).
   */
  projectInside(point: readonly [number, number, number], margin: { readonly side: number; readonly top: number; readonly bottom: number }) {
    const { width, height } = this.viewSize;
    const ndc = new T.Vector3(...point).project(this.camera);
    const back = ndc.z > 1 ? -1 : 1;
    const x = (back * ndc.x + 1) / 2 * width;
    // Behind the camera the button waits at the bottom, on the thing's side.
    const y = back < 0 ? height : (1 - ndc.y) / 2 * height;
    const held = [Math.max(margin.side, Math.min(width - margin.side, x)), Math.max(margin.top, Math.min(height - margin.bottom, y))] as const;
    return { x: held[0], y: held[1], inside: back > 0 && held[0] === x && held[1] === y };
  }

  /** Where a hand of R-01 is drawn (world); none: the model on screen has none to pose. */
  robotHand(side: 'L' | 'R') {
    return this.rig.handAt?.(side);
  }

  /** Client coordinates of a world point seen by the last frame's camera. */
  project(point: readonly [number, number, number]) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new T.Vector3(...point).project(this.camera);
    return [rect.left + (ndc.x + 1) / 2 * rect.width, rect.top + (1 - ndc.y) / 2 * rect.height] as const;
  }

  /** The same, none when the point is behind the camera. */
  spot(point: readonly [number, number, number]) {
    return new T.Vector3(...point).applyMatrix4(this.camera.matrixWorldInverse).z < -this.camera.near ? this.project(point) : undefined;
  }

  /** Picking ray through a client point (orbit or robot camera of the last frame). */
  ray(clientX: number, clientY: number) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new T.Vector2((clientX - rect.left) / rect.width * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    const caster = new T.Raycaster();
    caster.setFromCamera(ndc, this.camera);
    return { origin: caster.ray.origin.toArray(), direction: caster.ray.direction.toArray() };
  }

  private throwAim?: ThrowAim;
  private aimLoading = false;
  /** The dots of a throw: with the first one charged. */
  private async loadThrowAim() {
    if (this.aimLoading) return;
    this.aimLoading = true;
    const { ThrowAim } = await import('./throw-aim');
    if (this.disposed) return;
    this.throwAim = new ThrowAim(this.scene);
    this.changes++;
  }

  private laserShow?: LaserShow;
  private lifeBars?: LifeBars;
  private lifeKey = '';
  private readonly lifeAt = new T.Vector3();
  /** Where the life bars go (docs/238 § 7): above what is seen and not out of action. */
  private livesOf(world: World): LifeSpot[] {
    const lives = world.lives, key = lives?.size ? JSON.stringify([...lives]) : '';
    if (key !== this.lifeKey) { this.lifeKey = key; this.expose('lives', key); this.changes++; }
    if (!key) return [];
    const spots: LifeSpot[] = [], top = ({ size }: Entity, [x, y, z]: readonly number[], left: number) => { if (left) spots.push({ at: [x!, y! + size[1] / 2, z!], left }); };
    const rest = new Map(lives);
    for (const { entity, object } of this.dynamic) {
      const left = rest.get(entity.id);
      if (left !== undefined && rest.delete(entity.id) && object.visible) top(entity, object.getWorldPosition(this.lifeAt).toArray(), left);
    }
    // What never moves is drawn with the walls.
    if (rest.size) for (const entity of world.room.entities) top(entity, entity.position, rest.get(entity.id) ?? 0);
    return spots;
  }
  private laserLoading?: Promise<void>;
  private laserTicks = 1;
  /** The hatch and the shots (docs/165): with the first image of a level where R-01 has the laser, else with the first shot. The warm-up waits for them: the shots and their marks are linked ahead. */
  private loadLaser() {
    return this.laserLoading ??= this.addLaser().catch(() => undefined);
  }

  private async addLaser() {
    const [{ LaserShow }, { LASER }, { LifeBars }] = await Promise.all([import('./laser-show'), import('../runtime/laser'), import('./life-bars')]);
    if (this.disposed) return;
    this.laserTicks = LASER.shown;
    this.laserShow = new LaserShow(this.scene);
    if (this.profile === 'eco') this.laserShow.burns.mesh.removeFromParent();
    this.lifeBars = new LifeBars(this.scene);
    this.changes++;
  }

  /**
   * The beam's module: comes with the warm-up when the level has the lamp, else with the first lit
   * lamp. One load, awaited by all: a warm-up started again meanwhile (the robot model arrived)
   * would otherwise end without the beam, left to the frame that lights the lamp.
   */
  private loadBeam() {
    return this.beamLoading ??= this.addBeam();
  }

  /**
   * The prints and the dust of R-01's tracks (docs/257): fetched by the warm-up, which draws them once
   * (linked at the first wheel turn, their programs froze a picture), or when it first drives; none in Éco.
   */
  private robotDust?: RobotDust;
  private living?: LivingMachines;
  /** What the grilles blow on (GRAPHISME-10), in the game only. */
  private breeze?: Breeze;
  private puddles?: Puddles;
  /** The objects of the level, in the game only. */
  private playing?: readonly Entity[] | undefined;
  private papers?: Papers;
  private scrapes?: Scrapes;
  private fanShades?: FanShades;
  private liftLights?: LiftLights;
  /** Light under the shut doors (GRAPHISME-13), in the game only. */
  private doorLight?: DoorLight;
  private mist?: Mist | undefined;
  /** In the editor: the plan as it is now, for its mist. */
  editedPlan?: World['room']['floorPlan'];
  private doorSpill?: DoorSpill;
  private dustLoading?: Promise<void>;
  private landingsSeen = 0;
  /** R-01 weighs on the floor: it changes shape, or comes down hard (harder, more of it). */
  private thumpOf(world: World) {
    const landed = world.landings !== this.landingsSeen;
    this.landingsSeen = world.landings;
    return { count: `${world.body.mode}${world.landings}`, force: landed ? Math.min(1, world.landingSpeed / 5) : 0.45 };
  }

  /** What play loads on demand and the warm-up links ahead; also asked by the preparation of « Tester » (play-warmup.ts). */
  async loadEffects(lamp = true, laser = false) {
    await Promise.all([lamp && this.loadBeam().catch(() => undefined), this.profile !== 'eco' && this.loadDust(), laser && this.loadLaser()]);
  }

  private loadDust() {
    return this.dustLoading ??= import('./robot-dust').then(({ RobotDust, Glint, Presses, Sway }) => {
      if (this.disposed) return;
      this.robotDust = new RobotDust(this.playing?.filter(wetFloor));
      this.glint = new Glint(this.outlines);
      this.presses = new Presses();
      this.sway = new Sway();
      this.scene.add(this.robotDust.group);
      this.changes++;
    }, () => undefined);
  }

  private followTracks(world: World, scale: number) {
    if (this.profile === 'eco') {
      if (this.robotDust?.group.visible) this.robotDust.clear();
      this.scrapes?.clear();
      return;
    }
    const { wheel } = world.motion;
    const ground = world.groundEntity, at = world.player;
    const onFloor = !world.airborne && !world.sinking && this.robot.visible && (ground ? ground.structure !== undefined && !ground.mechanism : Math.abs(at[1]) < 0.01);
    const tracks = { at, heading: world.heading, wheel, onFloor, scale };
    if (this.scrapes?.update(this.dynamic.filter(item => item.entity.mechanism?.type === 'push-block'), onFloor ? at[1] : undefined, world.seconds)) this.changes++;
    if (this.papers?.update(world.seconds, this.steadyIndicators ? undefined : tracks, (from, to) => world.obstruction(from, to, 0, undefined, 'robot'))) this.changes++;
    if (!this.robotDust) {
      if (Math.abs(wheel) > 0.01) void this.loadDust();
      return;
    }
    if (this.robotDust.update({ ...tracks, seconds: world.seconds, knock: { count: world.bumps, metal: /metal|grate/.test(entityFamily(world.bumpedEntity)), strength: world.bumpStrength, backward: world.bumpedBackward, fierce: world.bumpFierce }, air: world.airborne, thump: this.thumpOf(world) }, this.camera)) this.changes++;
  }

  private async addBeam() {
    const { LampBeam } = await import('./lamp-beam');
    if (this.disposed) return;
    this.lampBeam = new LampBeam(ROBOT_LAMP.angle);
    this.scene.add(this.lampBeam.mesh, this.lampBeam.grains);
    this.changes++;
  }

  /**
   * Prepares, in the background, the programs of the light sets the player can switch to (lamp,
   * projector, projector images in mirrors), so that neither F nor P nor a mirror stalls on first
   * use (docs/32 § 6, C2). Hiding a light changes the light count: every lit material then needs
   * another program. Started after the first frame is on screen, a little per frame: compiled,
   * then drawn once on one pixel (warm-draw.ts): without that first draw, the driver finished them
   * all in the frame that lit the lamp (LAMPE-1). Called again for what comes later (robot model,
   * slimes, another profile); what was already drawn is skipped.
   */
  warmShaders(plan: { lamp: boolean; laser?: boolean; spots: number }) {
    this.warmPlan = plan;
    this.rewarm();
  }

  /**
   * The same warm-up done whole before R-01 opens its eyes (docs/196): each program that the driver
   * finishes at its first draw freezes the page, and twenty of them in the four seconds of the
   * capsule made its opening a slide show. No frame of the room is drawn meanwhile. Resolves when
   * it is through, or after WARM_AHEAD_MS (the frames then pay what is left).
   */
  async warmAhead(plan: { lamp: boolean; laser?: boolean; spots: number }, progress: (share: number) => void) {
    // R-01 first: arriving later, it would need a pass of its own, in the middle of the opening.
    await Promise.race([this.robotArrival, new Promise<void>(resolve => { setTimeout(resolve, ROBOT_ARRIVAL_MS); })]);
    if (this.disposed) return;
    await new Promise<void>(resolve => {
      const end = () => {
        clearTimeout(limit);
        this.warmFirst = undefined;
        resolve();
      };
      const limit = setTimeout(end, WARM_AHEAD_MS);
      this.warmFirst = { progress, end };
      this.warmShaders(plan);
    });
  }

  private rewarm() {
    if (!this.warmPlan || this.editable || this.disposed) return;
    const run = ++this.warmRun;
    this.warmOwed = [];
    this.warmMissed = false;
    this.expose('shaderWarmup', 'en cours');
    void this.warmSteps(run, this.warmPlan).catch(() => undefined).finally(() => { if (run === this.warmRun) this.warmFirst?.end(); });
  }

  private async warmSteps(run: number, plan: { lamp: boolean; laser?: boolean; spots: number }) {
    await this.loadEffects(plan.lamp, plan.laser);
    const live = () => run === this.warmRun && !this.disposed && !this.renderer.getContext().isContextLost();
    if (!live()) return;
    // Compiled beside the page where the browser can; elsewhere, and for the set on screen, the
    // first draw does it all.
    const parallel = this.renderer.extensions.has('KHR_parallel_shader_compile');
    if (this.warmFirst) {
      // R-01 came after the room was compiled.
      if (this.reflectionsDirty) this.applyReflections();
      this.prepareLights(this.scene, this.camera, this.led());
      if (parallel) await this.renderer.compileAsync(this.scene, this.camera).catch(() => undefined);
      if (!live()) return;
    }
    const spots = this.projection.lights.slice(0, Math.max(0, plan.spots));
    const lamp = this.lamp.visible;
    const shown = spots.map(spot => spot.visible);
    // Light sets by likelihood: the one on screen (compiled by the first frame, but what was out of
    // view then was never drawn), lamp, projector, both, then the images in mirrors.
    const sets: [boolean, number][] = [[lamp, shown.filter(Boolean).length]];
    for (let count = 0; count <= (this.warmedSpots ? 0 : spots.length); count++) {
      for (const withLamp of this.lampSteady ? [true] : plan.lamp ? [false, true] : [false]) {
        if (withLamp === lamp && count === shown.filter(Boolean).length) continue;
        sets.push([withLamp, count]);
      }
    }
    // One mesh per material (and per kind of mesh: instancing changes the program). Lit
    // materials only: Three.js gives an unlit material a new program for another set of lights
    // only if it is compiled under it, never when the lights change in play. Warming them linked
    // 12 to 16 programs of 83 to 90 that no frame would ever use (docs/engine/11 § 7). Except those
    // worn by several kinds of meshes (the ink: plain and skinned hulls): each change of kind
    // within a frame looks its program up again, under the lights of that frame.
    const meshes = new Map<string, T.Mesh>();
    const unlit = new Map<string, Map<string, T.Mesh>>();
    // One mesh per depth program of the lamp's shadow map.
    const casters = new Map<string, T.Mesh>();
    this.scene.traverse(object => {
      const mesh = object as T.Mesh;
      if (!mesh.isMesh) return;
      const kind = meshKind(mesh);
      for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
        const id = `${material.uuid}|${material.version}`;
        if (!needsLights(material)) {
          const kinds = unlit.get(id) ?? new Map<string, T.Mesh>();
          if (!kinds.has(kind)) unlit.set(id, kinds.set(kind, mesh));
        } else if (!meshes.has(`${id}|${kind}`)) meshes.set(`${id}|${kind}`, mesh);
      }
      if (mesh.castShadow && !casters.has(casterKind(mesh))) casters.set(casterKind(mesh), mesh);
    });
    for (const [id, kinds] of unlit) if (kinds.size > 1) for (const [kind, mesh] of kinds) meshes.set(`${id}|${kind}`, mesh);
    // What came after the first frame and was never drawn yet (the battery cells on the robot's back)
    // has no program: it would link in the middle of play, the first time it is seen.
    const undrawn = new Map<string, T.Mesh>();
    for (const [id, kinds] of unlit) if (kinds.size === 1) for (const [kind, mesh] of kinds) {
      const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      if (materials.some(material => !(this.renderer.properties.get(material) as { currentProgram?: unknown }).currentProgram)) undrawn.set(`${id}|${kind}`, mesh);
    }
    let since = performance.now();
    for (const [withLamp, count] of sets) {
      const lights = [[this.lamp, withLamp] as const, ...spots.map((spot, index) => [spot, index < count] as const)];
      const owe = (key: string, mesh: T.Mesh | T.Points, caster?: T.SpotLight) => {
        const id = `${this.profile}|${key}|${withLamp}`;
        if (this.warmed.has(id)) return;
        this.warmOwed.push({ id, mesh, lights, caster });
        this.changes++;
      };
      if (withLamp && !count) {
        // What only the lit lamp draws: its shadow map and its beam. The map first: some drivers
        // finish a program again once it reads a real map instead of none.
        if (this.lamp.castShadow) for (const [key, mesh] of casters) owe(`ombre|${key}`, mesh, this.lamp);
        if (this.lampBeam) owe('faisceau', this.lampBeam.mesh);
        if (this.lampBeam && this.profile !== 'eco') owe('grains', this.lampBeam.grains);
      }
      // Unlit: the set on screen is enough, the lights change nothing for them.
      for (const [key, mesh] of sets[0]![0] === withLamp && sets[0]![1] === count ? [...meshes, ...undrawn] : meshes) {
        if (!count && this.warmed.has(`${this.profile}|${key}|${withLamp}`)) continue;
        if (!count && (!parallel || withLamp === lamp)) {
          owe(key, mesh);
          continue;
        }
        if (performance.now() - since > WARM_SLICE) {
          await nextPaint();
          since = performance.now();
        }
        if (!live()) return;
        const now = lights.map(([light]) => light.visible);
        let pending: Promise<unknown>;
        try {
          for (const [light, on] of lights) light.visible = on;
          // The mesh alone, lit by the lights of the whole scene.
          pending = this.outlines.without(mesh, () => this.renderer.compileAsync(mesh, this.camera, this.scene));
        } finally {
          lights.forEach(([light], index) => { light.visible = now[index]!; });
        }
        await pending.catch(() => undefined);
        if (!live()) return;
        // The projector's sets are many (one per image in a mirror): compiled only.
        if (!count) owe(key, mesh);
      }
    }
    // Before the game shows, no frame to wait for.
    const { length } = this.warmOwed;
    while (this.warmFirst && this.warmOwed.length) {
      this.payWarmDraws(BOOT_SLICE_MS);
      this.warmFirst.progress(1 - this.warmOwed.length / length);
      await (bootPacing() ? sliceGap() : nextPaint());
      if (!live()) return;
    }
    // The frames draw them, a few each; a game that does not draw (paused) is not waited for.
    for (let left = Infinity; this.warmOwed.length && this.warmOwed.length < left;) {
      left = this.warmOwed.length;
      await new Promise(resolve => setTimeout(resolve, WARM_DRAW_WAIT));
      if (!live()) return;
    }
    if (!live()) return;
    this.warmedSpots = true;
    if (this.warmMissed) {
      this.rewarm();
      return;
    }
    releaseLinkedShaders(this.renderer);
    this.expose('shaderWarmup', 'done');
  }

  /**
   * The first draws owed, just before the frame that covers them: one at least, more while they
   * take little (the pixel read waits for the driver, so a program it finishes only now counts).
   */
  private payWarmDraws(slice = WARM_SLICE) {
    if (!this.warmOwed.length) return;
    this.camera.updateMatrixWorld();
    const gl = this.renderer.getContext();
    const pixel = new Uint8Array(4);
    let since: number | undefined;
    do {
      const owed = this.warmOwed.shift()!;
      if (!inScene(owed.mesh, this.scene)) {
        this.warmMissed = true;
        continue;
      }
      warmDraw(this.renderer, this.scene, this.camera, owed);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
      this.warmed.add(owed.id);
      // The lamp was lit meanwhile: its map is drawn again whole, by the frame that follows.
      if (owed.caster && this.lamp.intensity) this.dirtyLights.add(this.lamp);
      // The first read also waits for the frame before.
      since ??= performance.now();
    } while (this.warmOwed.length && (since === undefined || performance.now() - since < slice));
    if (this.warmOwed.length) this.changes++;
  }

  /** Diagnostic attribute of the canvas, written only when its value changes (asked every frame). */
  /** R-01 is in the scene with what it wears, or its spare if it cannot be had. */
  robotArrival: Promise<void> = Promise.resolve();

  /**
   * The beta R-01 (greg's Blender model): the GLB and the glTF loader come outside the game's
   * weight; a level waits for them, and for the straitjacket of a trainee, before its first image. `agi-r-robot` =
   * `lowpoly` in the browser storage keeps the old robot (comparison, a PC that struggles).
   */
  private loadBetaRobot(trainee: () => boolean) {
    let skin: string | null = null;
    try { skin = localStorage.getItem('agi-r-robot'); } catch { /* storage refused: the default */ }
    // The low-poly R-01 is a spare only: fetched when the real one cannot be had (CHARGEMENT-1).
    const spare = async () => {
      const { LowPolyRobot } = await import('./robot-lowpoly');
      if (this.disposed || this.rig.triangles) return;
      this.rig = new LowPolyRobot();
      this.placeholder.add(this.rig.group);
      this.rewarm();
      this.changes++;
    };
    if (skin === 'lowpoly') {
      this.robotArrival = spare();
      this.expose('robotSkin', 'lowpoly');
      return;
    }
    this.expose('robotSkin', 'loading');
    const late = setTimeout(spare, STAND_IN_MS);
    this.robotArrival = import('./robot-beta')
      .then(({ loadBetaRobot, BETA_ROBOT_FILE }) => loadBetaRobot(`${import.meta.env.BASE_URL}${BETA_ROBOT_FILE}`))
      .then(async robot => {
        if (!robot) throw new Error('R-01 bêta introuvable');
        if (this.disposed) {
          robot.dispose();
          return;
        }
        if (trainee()) {
          robot.trainee(true);
          await robot.vestArrival;
        }
        // Behind a Neural Boot, its programs linked in slices before it is drawn (not in one freeze).
        if (bootPacing() && !this.editable) return this.compileInSlices(robot.group).then(() => robot);
        return robot;
      })
      .then(robot => {
        if (!robot) return;
        if (this.disposed) {
          robot.dispose();
          return;
        }
        // The spare drawn meanwhile on a slow PC leaves nothing behind.
        this.outlines.forget(this.rig.group);
        this.rig.dispose();
        this.placeholder.add(robot.group);
        this.noCachedShadow(robot.group);
        this.outlines.add(robot.group, ROBOT_INK);
        this.rig = robot;
        // Come after the room, it reflects like the rest (its plain parts showed too light without).
        this.reflectionsDirty = true;
        this.rewarm();
        this.changes++;
        this.expose('robotSkin', 'beta');
      })
      .catch(error => {
        if (this.disposed) return;
        console.warn('R-01 non téléchargé : modèle de secours', error);
        this.expose('robotSkin', 'lowpoly');
        return spare();
      })
      .finally(() => clearTimeout(late));
  }

  private expose(key: string, value: string) {
    const data = this.renderer.domElement.dataset;
    if (data[key] !== value) data[key] = value;
  }

  /** Every light of the scene that has a shadow (lit or not, casting or not). */
  private lights() {
    const lights: (T.Object3D & { shadow: T.LightShadow })[] = [];
    this.scene.traverse(object => {
      if ((object as { shadow?: T.LightShadow }).shadow) lights.push(object as T.Object3D & { shadow: T.LightShadow });
    });
    return lights;
  }

  /** Something that casts a shadow moved: only the maps it is in are drawn again (shadow-reach.ts). */
  private shadowMoved(entity: Entity, object: T.Object3D) {
    if (this.shadowsDirty || !castsShadow(entity)) return;
    if (this.editable || !this.castingLights) this.shadowsDirty = true;
    else this.shadowReach.moved(object, entity.size, this.castingLights, light => this.dirtyLights.add(light));
  }

  invalidateShadows() {
    this.changes++;
    this.shadowsDirty = true;
  }


  /**
   * Editor (lot OP-12, docs/61 § 18): the fixed structure merged by material, a handful of calls
   * instead of one per wall. Rebuilt a moment after the merged set changed (an entity added,
   * replaced or removed); meanwhile what changed is drawn on its own.
   */
  private syncEditBatches() {
    let batchable = 0;
    let known = 0;
    const batches = this.editBatches;
    batches?.begin();
    for (const item of this.dynamic) {
      if (!batchableItem(item, this.fixedPosters)) continue;
      batchable++;
      if (!batches?.knows(item)) continue;
      known++;
      const id = item.entity.id;
      // Shown as the frame shows it (hidden, cut away, « Essayer » keeps it), merged where it stands.
      const shown = !this.hiddenIds.has(id) && (!this.cutIds.has(id) || this.trials.has(id)) && item.shown !== false;
      const placed = !this.previews.has(id) && !this.trials.has(id) && !item.place;
      if (shown && placed && batches.has(item)) {
        batches.show(item);
        item.object.visible = false;
      } else item.object.visible = shown;
    }
    if (batches?.end()) {
      this.changes++;
      this.shadowsDirty = true;
    }
    // Read by the tests: entities drawn by the batches / entities they hold, and their draw calls.
    if (this.editBatches) {
      this.expose('editBatched', `${this.editBatches.shown}/${this.editBatches.size}`);
      this.expose('editBatchCalls', String(this.editBatches.calls));
    }
    const stale = this.editBatches ? batchable !== known || known !== this.editBatches.known : batchable > 0;
    if (!stale) {
      this.batchDue = 0;
      return;
    }
    if (!this.batchModule) {
      if (this.batchLoading) return;
      this.batchLoading = true;
      void import('./edit-batches').then(module => {
        this.batchModule = module;
        this.changes++;
      }, () => undefined);
      return;
    }
    const now = performance.now();
    if (!this.batchDue) this.batchDue = now + (this.editBatches ? this.batchModule.REBUILD_DELAY : 0);
    if (now < this.batchDue) {
      this.changes++;
      return;
    }
    this.batchDue = 0;
    this.editBatches?.dispose();
    this.editBatches = new this.batchModule.EditBatches(this.dynamic.filter(item => batchableItem(item, this.fixedPosters)));
    this.scene.add(this.editBatches.group);
    this.changes++;
  }

  /**
   * Lit indicators glow too (lot GR-15, docs/61 § 17): a small dot of light, in the glows' one
   * draw call. Rebuilt only when the objects with an indicator change (loading, an edit).
   */
  private syncIndicatorGlows() {
    // A lamp's own panel is an indicator too: it has its lamp's glow already.
    const items = this.dynamic.filter(item => item.indicator && item.entity.mechanism?.type !== 'light');
    if (items.length === this.glowing.length && items.every((item, index) => item === this.glowing[index])) return;
    this.glowing = items;
    this.buildGlows();
  }

  /** The glows again, from the lamps and the lit indicators; none while they are hidden. */
  private buildGlows() {
    if (this.editable) this.lampGlows?.dispose();
    this.lampGlows = undefined;
    if (this.editable && this.glowsShown) {
      this.lampGlows = new LampGlows([...this.baseGlows, ...this.glowing.map(item => indicatorGlow(item))]);
      this.scene.add(this.lampGlows.mesh);
    } else {
      this.expose('lampGlows', '0');
      this.expose('indicatorGlows', '0');
    }
    this.changes++;
  }

  /** Lab only: the glows of the lamps and indicators shown or hidden (« Halos », hidden by default). */
  setGlows(on: boolean) {
    const shown = on && this.editable;
    this.renderer.domElement.dataset.glowsShown = String(shown);
    if (shown === this.glowsShown) return;
    this.glowsShown = shown;
    this.buildGlows();
  }

  /** The lamp or indicator whose shown glow a picking ray goes through nearest, with its distance. */
  glowAt(origin: readonly number[], direction: readonly number[]) {
    return this.lampGlows?.hit(new T.Vector3().fromArray(origin), new T.Vector3().fromArray(direction).normalize());
  }
  dispose() {
    // Before any material goes: the next visit of this room finds its programs linked.
    keepPrograms(this.renderer);
    this.outlines.dispose();
    this.debug?.overlay.dispose();
    if (this.editable) {
      this.pivot?.dispose();
      this.aids.dispose();
      this.lampGlows?.dispose();
    }
    this.disposed = true;
    for (const faces of this.arcadeFaces.values()) faces.dispose();
    this.arcadeFaces.clear();
    this.rig.dispose();
    this.projection.dispose();
    this.observer.disconnect();
    this.cube.dispose();
    this.kit.dispose();
    for (const resource of this.imported) resource.dispose();
    for (const { belt } of this.staticBelts) belt.dispose();
    for (const lot of this.beltLots) lot.dispose();
    for (const item of this.dynamic) {
      item.rig?.dispose();
      item.belt?.dispose();
      item.cone?.dispose();
      item.mount?.dispose();
      item.walker?.dispose();
      item.capsule?.dispose();
    }
    this.mountMaterial?.dispose();
    this.capsuleMaterials?.dispose();
    this.binder?.dispose();
    this.roomLights.dispose();
    this.editBatches?.dispose();
    this.lampBeam?.dispose();
    this.robotDust?.dispose();
    this.laserShow?.dispose();
    this.lifeBars?.dispose();
    this.throwAim?.dispose();
    this.roomMask.dispose();
    this.lease.dispose();
    // Its shadow map: the warm-up draws it at every visit, lamp lit or not (LAMPE-1).
    this.lamp.shadow.dispose();
    this.beam.geometry.dispose();
    this.beam.material.dispose();
    this.moved.dispose();
    this.contact.dispose();
    if (this.lines) visuals.loaded('lines')?.disposeFloorLines(this.lines);
    this.pieces?.dispose();
    for (const resource of this.zoneResources) resource.dispose();
    for (const { screen } of this.screens.values()) screen.dispose();
    for (const { screen } of this.ziaScreens.values()) screen.dispose();
    for (const picture of this.projections.values()) picture.dispose();
    for (const material of this.materials.values()) material.dispose();
    this.scene.traverse(object => {
      if (object instanceof T.DirectionalLight) object.shadow.dispose();
    });
    // The context stays for the next view (renderer-pool.ts); this view's resources are freed above.
    releaseRenderer(this.renderer);
  }

  private readonly heldAt = new T.Vector3();
  /** RIG-11: starts the arms' gestures of the image, then draws each carried thing in its hand. */
  /** MAINS-6: R-01's hand goes to a control; the game acts when it gets there (`USE_TICKS`). */
  operate(world: World, entity: Entity, gesture: HandGesture) {
    const [x, y, z] = world.position(entity), [w, h, d] = entity.size, [px, feet, pz] = world.player;
    const clamp = (value: number, middle: number, half: number) => Math.max(middle - half, Math.min(middle + half, value));
    // The middle of the control, or of the part of it within the hands' height.
    const top = feet + (world.body.mode === 'humanoid' ? 1 : 0.45) * world.size.scale;
    if (this.rig.operate?.({ gesture, at: [clamp(px, x, w / 2), Math.max(y - h / 2, Math.min(y, top)), clamp(pz, z, d / 2)], ...(entity.hold?.hands === 2 ? { apart: gesture === 'wind' || gesture === 'turn' ? Math.min(0.3, Math.max(w, d) * 0.8) : HANDS_TOGETHER } : {}) })) {
      this.handAt = performance.now();
      this.changes++;
    }
  }

  /** TETE-1: R-01's head goes to a control, turned to it, its neck out as far as it takes. */
  private tap(world: World, entity: Entity | undefined, taps: number) {
    if (!entity) { this.rig.strike?.(taps); return; }
    const [x, y, z] = world.position(entity), [w, h, d] = entity.size, [px, feet, pz] = world.player;
    const clamp = (value: number, middle: number, half: number) => Math.max(middle - half, Math.min(middle + half, value));
    const yaw = Math.atan2(-(x - px), -(z - pz)) - world.heading;
    // The nearest side of the control, at the height the head gets to.
    const top = feet + HEAD_TOP * world.size.scale;
    this.rig.strike?.(taps, Math.atan2(Math.sin(yaw), Math.cos(yaw)), [clamp(px, x, w / 2), Math.max(y - h / 2, Math.min(y, top)), clamp(pz, z, d / 2)]);
    this.changes++;
  }

  /** The head goes to a control before the game acts (`HEAD_TICKS`). */
  tapHead(world: World, entity: Entity) {
    this.tap(world, entity, 1);
    this.handAt = performance.now();
  }

  private drawHeld(world: World) {
    const grip = this.gripView;
    const rig = this.rig;
    if (!rig.grip || !rig.heldPoint || this.editable) return;
    // MAINS-5: the hands go to the block R-01 drags, or leave it; the block is drawn where it stands.
    const haul = world.dragged;
    if (haul?.entity !== grip.drag?.entity) {
      for (const [kind, held] of [['put', grip.drag], ['take', haul]] as const) if (held) {
        const turn = world.blockAngle(held.entity) - world.heading, [w, h, d] = held.entity.size;
        rig.grip({ kind, id: held.entity.id, at: [...world.position(held.entity)], by: held.by, drag: true,
          size: [Math.abs(w * Math.cos(turn)) + Math.abs(d * Math.sin(turn)), h, Math.abs(w * Math.sin(turn)) + Math.abs(d * Math.cos(turn))] });
      }
      grip.drag = haul;
    }
    if (grip.things !== world.heldObjects) {
      grip.things = world.heldObjects;
      grip.by.clear();
      for (const entity of grip.things) grip.by.set(entity.id, world.handOf(entity)!);
      // Put down first: the same hand may take another thing in the same image.
      for (const kind of ['put', 'take'] as const) for (const event of grip.events) if (event.kind === kind) {
        // Thrown (MAINS-8): from the hand, it joins its flight in a few images.
        const hand = event.thrown && rig.heldPoint(event.id);
        if (hand) grip.tossed.set(event.id, { from: new T.Vector3(...hand), start: performance.now() });
        rig.grip(event);
        if (!event.thrown) grip.drawn.add(event.id);
        else grip.drawn.delete(event.id);
      }
      grip.events.length = 0;
    }
    for (const [id, { from, start }] of grip.tossed) {
      const share = (performance.now() - start) / 1000 / TOSS_JOIN;
      const item = this.dynamic.find(entry => entry.entity.id === id);
      if (share >= 1 || !item || grip.by.has(id)) grip.tossed.delete(id);
      if (!item) continue;
      this.heldAt.set(...world.position(item.entity));
      item.object.position.copy(share < 1 ? this.heldAt.lerp(from, 1 - share) : this.heldAt);
      this.changes++;
    }
    for (const id of grip.drawn) {
      const point = rig.heldPoint(id);
      const item = this.dynamic.find(entry => entry.entity.id === id);
      if (!point || !item) {
        if (!grip.by.has(id)) {
          grip.drawn.delete(id);
          this.sway?.drop(id, item?.object);
        }
        continue;
      }
      if (item.object.position.distanceToSquared(this.heldAt.set(...point)) > 1e-10) {
        item.object.position.copy(this.heldAt);
        this.shadowsDirty ||= castsShadow(item.entity);
        this.changes++;
      }
      if (this.sway && grip.by.has(id) && this.profile !== 'eco' && !this.steadyIndicators && this.sway.update(id, item.object, point, item.entity.physics?.mass ?? 2, world.seconds)) {
        this.shadowsDirty ||= castsShadow(item.entity);
        this.changes++;
      }
      // What stands on it stays on it (PORTER-1): the hand is a little off the place the game gives.
      if (world.carriesDecor) for (const rider of this.dynamic) if (world.riderOn(rider.entity.id) === id) {
        const [x, y, z] = world.position(rider.entity), [hx, hy, hz] = world.position(item.entity);
        rider.object.position.set(point[0] + x - hx, point[1] + y - hy, point[2] + z - hz);
      }
    }
  }
}

/** The glow of an object's indicator, at the heart of its indicator parts (the whole object without any), lit with it. */
function indicatorGlow(item: { readonly entity: { readonly id: string; readonly color: string }; readonly object: T.Object3D; readonly lit?: boolean }): GlowLamp {
  const parts: T.Object3D[] = [];
  item.object.traverse(node => { if ((node as T.Mesh).isMesh && node.userData.agirIndicator) parts.push(node); });
  const box = new T.Box3();
  const position = new T.Vector3();
  return {
    id: item.entity.id, color: new T.Color(item.entity.color), power: 1, ...INDICATOR_GLOW, indicator: true, moving: true, position,
    get level() {
      if (!item.lit || !item.object.parent) return 0;
      box.makeEmpty();
      for (const part of parts.length ? parts : [item.object]) box.expandByObject(part);
      box.getCenter(position);
      return 1;
    },
  };
}

/**
 * Editor: an entity merged with the fixed structure (OP-12): a kit object that never moves and
 * has no outline of its own (walls, floors, ceilings, plain blocks), or a fixed poster (merged by
 * atlas page, as in the game); nothing imported or animated.
 */
function batchableItem(item: { readonly entity: Entity; readonly indicator?: unknown; readonly imported?: boolean; readonly own?: boolean; readonly rig?: unknown; readonly belt?: unknown; readonly cone?: unknown; readonly capsule?: unknown; readonly walker?: unknown }, posters: ReadonlySet<string>) {
  const fixed = (isStatic(item.entity) && !item.entity.mechanism) || posters.has(item.entity.id);
  return fixed && !outlinedEntity(item.entity) && !item.indicator && !item.imported && !item.own
    && !item.rig && !item.belt && !item.cone && !item.capsule && !item.walker;
}
