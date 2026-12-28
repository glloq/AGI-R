import { robotPoseSound } from '../audio/robot-mechanics';
import { actionSoundEvent, resolvedActionSound } from '../audio/action-sounds';
import { DoorMotion, doorSeconds } from '../rendering/door-motion';
import { trackSpeeds } from '../audio/track-motors';
import { ServoSweep, axisRate } from '../audio/head-servo';
import { soundBarriers, soundPath } from '../audio/occlusion';
import { PerspectiveCamera, Vector2, Vector3, type WebGLRenderer } from 'three';
import { coverAt, floorCovers } from '../content/floor-cover';
import { levelNeeds } from '../content/level-needs';
import { adaptiveResolutionAllowed } from '../content/engine-settings';
import { floorFor, ResolutionGovernor } from '../core/resolution-governor';
import { PHOTO_LIMITS } from '../runtime/optics/limits';
import { economyLoading, LoadingGovernor } from '../core/loading';
import { BOOT_BREATH_MS, bootPacing, loadingMode, reportBoot } from '../loading/browser';
import { PhotoLesson, photoLessonText } from '../runtime/photo-lesson';
import { firstPhotoSurface, PHOTO_FRAME, photoFrame, robotSight } from '../runtime/photo-sight';
import { fingerDriven } from '../loading/phone';
import { lensFor, PHONE_FRAME_FILL } from '../runtime/phone-lens';
import { jumpPower, throwPower } from '../runtime/terrain';
import { hasRoomSight } from '../content/room-sight-rule';
import { visuals } from '../rendering/visuals';
import { AIM, aimRange, clampAimFor, powerLevel, REST_AIM, ROBOT_MODES } from '../runtime/robot-body';
import type { DiskRecord } from '../rendering/robot-photo';
import { robotPhoto } from '../rendering/no-photo';
import { mountAnnouncementHud } from './announcement-hud';
import { mountCountdownHud } from './countdown-hud';
import type { ZiaUi } from './zia/zia-ui';
import { levelUsesZia } from '../runtime/zia-memory';
import { voiceOf } from '../content/voix/voices';
import { openPlayerHistory, type PlayEnding } from './player-history-store';
import { exitWords } from '../content/exit-words';
import { shownStats } from '../content/play-stats';
import { mountInteractionFocus } from './interaction-focus';
import type { TerminalCamera, TerminalUi } from './terminal-ui';
import { rayBox } from '../runtime/editor-pick';
import type { Entity } from '../content/room';
import { signalText } from './signal-text';
import { capabilityRefusal, type CapabilityId } from '../content/level-settings';
import { EngineClock, type RenderRate } from '../core/clock';
import { GRAPHICS_PROFILES, graphicsProfileOf } from '../core/graphics-profiles';
import { controlKey, keyboardKind, keyCap, learnKeyboard, onKeyboard } from '../core/keyboard';
import { adjustOrbit, defaultOrbit, EDITOR_LIMITS, interiorReach, orbitDirection, placeOrbit, type Orbit } from '../runtime/orbit-camera';
/** The third-person camera's rest height: above it the head looks down, below it up (JOUEUR-1). */
const REST_ORBIT_PITCH = defaultOrbit().pitch;
import { robotDimensions } from '../runtime/robot';
import { robotTarget } from '../runtime/action-spots';
import { World } from '../runtime/world';
import { BOOST_LAMP_POWER, DEFAULT_LAMP_POWER, LAMP_HEAT, lampPower } from '../runtime/lighting';
import type { AnimationEngine, CameraPose } from '../runtime/animation/engine';
import { capsuleIntroCamera, insideCapsule } from '../content/capsule';

/** What the start capsule asks of the player (ADR 0148). */
/** Seconds after leaving the start capsule while the view still glides slowly (ROBOT-2), in ms. */
const CAPSULE_GLIDE_WINDOW = 5000;
const CAPSULE_PROMPT = 'Cliquez pour commencer ou avancez avec les commandes de déplacement.';
import { roomFingerprint, simulateTick, type ReplayEntry } from '../runtime/replay';
import type { WorldAction } from '../runtime/world-snapshot';
import { Metrics } from '../rendering/metrics';
import type { RoomModel } from '../rendering/glb';
import type { KitPack } from '../rendering/kit/pack';
import type { ImportedModels } from '../rendering/imported-model';
import { View, type EditLight } from '../rendering/view';
import type { DebugLayers } from '../rendering/debug-layers';
import { metricsLine, statusParts } from './session-hud';
import { controlPresence, LENS, mountRobotViewHud } from './robot-view-hud';
import type { mountKeyHints } from './key-hints-hud';
import type { ActionSpotsHud } from './action-spots-hud';
import type { TouchControls } from './touch-controls';
import type { LaserControl } from './laser-control';
import { mountCapabilityHud } from './capability-hud';
import { mountRobotModeHud } from './robot-mode-hud';
import { mountLiftPanelHud } from './lift-panel-hud';
import { brightness, mountPlayerCorner, type Quality } from './player-corner';
import { HEAD_TICKS, manyTurns, STAND_TICKS, USE_TICKS } from '../content/hand-traits';
import { robotModeIds, robotModeRefusal, type RobotModeId } from '../content/robot-modes';
import { estimateTextureMemory } from '../rendering/texture-memory';
import { GpuTimer } from '../rendering/gpu-timer';
import { cueForSignal, resolveCue } from '../audio/cues';
import { CLERK_SOUNDS, SLIME_SOUNDS, Z_PET_SOUNDS } from '../content/sound-cues';
import { isZPet } from '../content/z-pet';
import type { SoundPlayer } from '../audio/sound-player';
import { loadedSoundPlayer, loadSoundPlayer, silentSounds, type SessionSounds } from '../audio/sound-loader';
import { loopPriority } from '../audio/priorities';
import { LoopHearing } from '../audio/loop-hearing';
import { loopKindOf, playsLoop } from '../content/sound-loops';
import { audioProfileOf } from '../content/audio-profiles';
import { designProfileOf } from '../content/resources/profile';
import { rollOf } from '../audio/rolling';
import { FALL_GAG_SPEED, KNOCK_FULL_SPEED, KNOCK_QUIET, KNOCK_REACH, LANDING_FULL_SPEED, bumpSettings, gagSettings, knockSettings } from '../audio/impacts';
import { entityFamily, familySound, objectImpact } from '../content/material-sounds';
import { prepareEyesBoot } from './robot-eyes-boot';
import { adaptiveResolution, comicMode, reducedAnimations, soundEnabled } from './layout';
import { bodyOnly, EDGE_DROP, inclineOf, LOW_BATTERY, PERCHED_HEIGHT, reactionForAction, RobotMood, STARTLING, type MoodPose, type Reaction } from '../runtime/robot-mood';
import { DriveFeel, withFeel } from '../runtime/drive-feel';
import type { Dizziness } from '../runtime/robot-dizzy';
import { gestureDuration, gesturePose, gestureSounds } from '../runtime/robot-gesture';
import { idleDelay } from '../content/level-settings';

/** The status line while the lamp cools down after a boost too long (HJ-1). */
const OVERHEAT_NOTICE = ' · Lampe en surchauffe : elle refroidit avant de se rallumer';
/** F or the right button held this long (ms) lights the boost (HJ-3). */
const LAMP_HOLD = 300;
/** V and N turn the head by this angle per press (greg, answer 342: 5°). */
const HEAD_TURN_STEP = 5 * Math.PI / 180;
/** Seconds without input after which the head of the robot view turns back straight (answer 342: 30 s to 1 min). */
const HEAD_RECENTER = 45;

// The game preloads the floor lines through the session: the loader stays in the session's chunk.

const movement = new Set(['z', 'q', 's', 'd', 'arrowup', 'arrowleft', 'arrowdown', 'arrowright']);
/** At rest, the loop only sleeps when the next pass is further than this (ms): a refresh of the screen. */
const REST_SLEEP_MIN = 17;
/** B2: a console speaking closer than this to the robot (m) makes it listen (docs/36 § 6.1). */
const LISTEN_DISTANCE = 3;
/** S3: a marking revealed closer than this to the robot (m) makes it curious (docs/36 § 6.5). */
const CURIOUS_DISTANCE = 3;
/** T10: travel (m) after which the robot's darkness is looked at again (a few rays per light). */
const DARK_STEP = 0.1;
/** How long the pivot of the edit camera stays after the camera stopped moving (ms). */
const PIVOT_LINGER = 1000;

export function startSession(
  host: HTMLElement, input: unknown, model?: RoomModel, onExit?: (id: string) => void, photo = robotPhoto(),
  options: {
    kit?: KitPack; continuous?: boolean; editable?: boolean;
    /** R-01 boots at the start (RB-2): the game and the player pages, not the Lab's tests. */
    robotBoot?: boolean;
    /** A photo recorded on a photo floppy (the campaign saves it with the visit). */
    onPhotoDisk?: (record: DiskRecord) => void;
    /** Benchmark: drives the robot from the tick index instead of the keyboard (B01–B06). */
    autopilot?: (tick: number) => readonly [number, number];
    /** Benchmark: every drawn frame (time, CPU work, draw calls, triangles) and, later, its GPU time. */
    onFrame?: (sample: { frame: number; time: number; cpu: number; calls: number; triangles: number }) => void;
    onGpu?: (frame: number, ms: number) => void;
    /**
     * Adaptive resolution: undefined follows the player's setting, false never lowers it (the
     * benchmark measures a fixed resolution, docs/03), true forces it on (measurement of the governor).
     */
    adaptive?: boolean;
    /**
     * Every drawn frame once the room is playable: milliseconds since the previous drawn frame
     * (undefined after a pass that drew nothing), the target rate, and whether the resolution can
     * go no lower (adaptive resolution at its floor, or not in use). The Player judges with it
     * whether the machine holds the profile of a first launch (docs/engine/21).
     */
    onInterval?: (interval: number | undefined, rate: number, floor: boolean) => void;
    /** Game over (empty battery): restarts the level from zero; the screen's button calls it. */
    onRestart?: () => void;
    /** Pages of the game: what the gear also opens, the page having no bar (`playLayout`). */
    onSettings?: () => void;
    onMenu?: () => void;
    /** Studio test: R-01 starts here instead of the room's start (`World.placeRobot`, heading in radians). */
    start?: { readonly x: number; readonly z: number; readonly heading: number };
    /** The graphics profile shown first (OP-5): the view is built in it, not in « Normal » first. */
    profile?: string;
    /**
     * Neural Boot (lot NB): the room is built and drawn, but neither simulates nor takes input, and
     * its optional work (shader warm-up, panels, browser fiction) waits until `release()`, called
     * when the player enters the game through the cube.
     */
    held?: boolean;
  } = {},
) {
  const loadingStarted = performance.now();
  reportBoot(host, { state: 'loading', text: 'Validation de la salle et préparation WebGL…' });
  const world = input instanceof World ? input : new World(input);
  /** A world made here is released with the session (its terminals unsubscribe from its bus). */
  const ownsWorld = !(input instanceof World);
  // Before anything reads where R-01 is, and before the initial snapshot of the replay log.
  if (options.start) world.placeRobot(options.start.x, options.start.z, options.start.heading);
  // The level's own loading screen, known from its first load (docs/33 § 5): before the first frame.
  const levelScreen = world.room.settings?.loading;
  if (levelScreen) {
    reportBoot(host, {
      state: 'loading', text: 'Validation de la salle et préparation WebGL…',
      level: { title: levelScreen.title, mode: levelScreen.mode, texts: levelScreen.transmissions.map(item => item.text) },
    });
  }
  const projector = world.projector;
  // The robot brings its photos (logical contents) into the room before the initial snapshot:
  // its last photo and the photo of each floppy of this room it already knows.
  projector.adopt({
    last: photo.lastContent,
    disks: new Map(world.photoDisks.flatMap(({ id }) => {
      const stored = photo.disk(world.photoDiskKey(id));
      return stored ? [[id, stored.content] as const] : [];
    })),
    slot: photo.selected,
  }, new Map(world.photoDisks.flatMap(({ id }) => {
    const authored = world.authoredPhoto(id);
    return authored ? [[id, authored] as const] : [];
  })));
  // Floppies recorded by the room author: their picture loads like any image of the room.
  for (const { id } of world.photoDisks) {
    const authored = world.authoredPhoto(id);
    const key = world.photoDiskKey(id);
    const image = authored?.images[0]?.image;
    if (!authored || !image || photo.disk(key)) continue;
    void import('../loading/pictures').then(pictures => pictures.pictureImage(image)).then(picture => {
      if (picture && !photo.disk(key)) photo.setDisk(key, picture, authored, 0);
    }).catch(() => undefined);
  }
  // One clock per session: ticks, lost ticks and render deadlines never leak between scenes.
  const clock = new EngineClock();
  const controller = new AbortController();
  const { signal } = controller;
  // Pictures (bundled images, imported textures) load only when a room actually uses one.
  const view = new View(host, world, photo, model, options.kit, (id, small) => import('../loading/pictures').then(pictures => pictures.pictureImage(id, small)),
    options.editable, options.profile === undefined ? undefined : graphicsProfileOf(options.profile));
  // Floor lines (docs/54): their module on demand. The game loads it before the visit (`player.ts`);
  // elsewhere a room with lines draws them as soon as it arrives, a frame or two later.
  if (world.room.routes?.length && !visuals.loaded('lines')) {
    void visuals.loadOne('lines').then(() => { if (!signal.aborted) view.setRoutes(world.room.routes ?? []); }, () => undefined);
  }
  // Only the rooms in sight are drawn (docs/162): same rule, the whole level until it is there.
  if (!options.editable && hasRoomSight(world.room) && !visuals.loaded('sight')) {
    void visuals.loadOne('sight').then(() => { if (!signal.aborted) view.followSight(world.room); }, () => undefined);
  }
  /** Orbit target in edit mode (selection or room centre); the robot otherwise. */
  let focus: [number, number, number] | undefined;
  const metrics = new Metrics();
  /** A sound the puzzle needs, heard from an object that is not a speaker: said on the screen too (docs/03). */
  const photoLesson = new PhotoLesson();
  let heardClue: { readonly entity: Entity; readonly message: string; readonly until: number } | undefined;
  const pressed = new Set<string>();
  let frame = 0;
  /** At rest: the timer that wakes the loop for its next pass, and an input that cancelled it. */
  let sleeper: ReturnType<typeof setTimeout> | undefined;
  let awake = false;
  let rate: RenderRate = 20;
  let scale = 1;
  let orbit: Orbit = defaultOrbit();
  // Play: as much of R-01 in the picture whatever its size in the level.
  if (!options.editable) orbit = { ...orbit, distance: orbit.distance * world.size.scale };
  let zoom = 28;
  let binoculars = false;
  let drag: { id: number; x: number; y: number; pan?: boolean; swap?: boolean; middle?: boolean; startX: number; startY: number } | undefined;
  let firstPerson = false;
  /**
   * The robot view held (a ventilation duct, PL-10; the folded head of the compact tank or a start
   * capsule open only at the front, ADR 0150): the view to go back to after; undefined otherwise.
   */
  let heldView: boolean | undefined;
  /**
   * Head aim asked for (yaw, pitch, roll): the robot view drags it, the third-person camera sets
   * its yaw. The head turns towards it tick by tick (an `aim` action, replayable); camera, lamp
   * and projector follow the head.
   */
  const aimGoal: [number, number, number] = [...world.body.aim];
  /** When the player last touched a key, the mouse or the wheel (seconds, page clock). */
  let lastInputAt = performance.now() / 1000;
  let aimSmooth: [number, number, number] = [...world.body.aim];
  /** R-01 raises its head by itself out of its start capsule: the goal follows it until it is up. */
  let headRising = world.raisingHead;
  /** Mode the head goal was last bounded for (a mode change re-bounds it, and redraws the selector). */
  let aimMode: RobotModeId | undefined;
  /** Space held to charge a jump: simulation ticks of charge (Space released: the jump). */
  let charging: { ticks: number } | undefined;
  /** MAINS-8: G (or « Lancer », `button`) held on a thing in hand: let go, it is thrown; a tap of G puts it down. */
  let tossing: { readonly entity: string; readonly button: boolean; ticks: number; /** Set by the wheel: it no longer comes and goes. */ power?: number } | undefined;
  let capturePending = false;
  let captureFailed = false;
  /**
   * Level capabilities (docs/30): an unavailable one refuses its control with a short reason in
   * the status line. Within a session they can only be gained (a floppy), never lost.
   */
  let capabilityNotice = '';
  /** The lamp overheated at the last frame (HJ-1). */
  let lampOverheated = false;
  const allowed = (id: CapabilityId) => {
    if (world.can(id)) return true;
    capabilityNotice = ` · ${capabilityRefusal(id, world.capability(id))}`;
    return false;
  };
  // Robot view controls and the two photo slots (last photo, photo memory).
  const pictures = { last: '', memory: '', lastRevision: -1, memoryCanvas: undefined as HTMLCanvasElement | undefined };
  const announcementHud = mountAnnouncementHud(host);
  const countdownHud = mountCountdownHud(host);
  // PC keys of the robot view: loaded at the first robot view, then written when their list changes.
  let keyHintsHud: ReturnType<typeof mountKeyHints> | undefined;
  let keyHintsLoading = false;
  let keyHintsKey = '';
  const robotHud = mountRobotViewHud(host, {
    shoot: () => { if (firstPerson && readyToSimulate() && !paused && allowed('camera')) capturePending = true; },
    zoom: fov => { if (allowed('zoom')) viewZoom = clamp(fov, LENS.min, LENS.max); },
    toggleProjector: () => queue.push({ type: 'projector', toggle: true }),
    lean: direction => leanHead(direction),
    // Each photo is projected at its real size from where it was taken (1:1 throw, set by World).
    select: slot => queue.push({ type: 'projector', slot }),
    keystone: (axis, direction) => queue.push({ type: 'projector', keystoneStep: [axis, direction] }),
    flip: axis => queue.push({ type: 'projector', flipAxis: axis }),
    resetProjection: () => queue.push({ type: 'projector', reset: true }),
    memorize: () => { if (projector.canMemorize) queue.push({ type: 'memorize' }); },
    undo: slot => queue.push({ type: 'photo-undo', slot }),
    nextDisk: () => {
      const carried = projector.carriedDisks;
      const next = carried[(carried.indexOf(projector.activeDisk ?? '') + 1) % Math.max(1, carried.length)];
      // Only the choice of floppy: a blank one has no photo to project yet (the change is all or nothing).
      if (next) queue.push({ type: 'projector', disk: next });
    },
  }, () => wake());
  // Throw gauge (MAINS-8): shown while G charges a throw. A jump charges with nothing on screen (greg, 2026-12-26).
  const throwGauge = Object.assign(document.createElement('span'), { className: 'throw-charge', hidden: true });
  throwGauge.setAttribute('aria-hidden', 'true');
  throwGauge.append(document.createElement('i'));
  host.append(throwGauge);
  /** Lens of the robot view when it opens (vertical field of view, degrees). */
  const DEFAULT_VIEW_ZOOM = 52;
  let viewZoom = DEFAULT_VIEW_ZOOM;
  // A phone (TACTILE-2, docs/142): the layout follows at once, the controls load after the first frame.
  const touch = !options.editable && !options.autopilot && fingerDriven();
  if (touch) void import('../loading/turn-invite').then(module => { if (!signal.aborted) void module.inviteToTurn(); }, () => undefined);
  host.toggleAttribute('data-touch', touch);
  const frameFill = touch ? PHONE_FRAME_FILL : PHOTO_FRAME.fill;
  /** The camera's angle in the robot view: the photo frame holds the same picture on a phone as on a PC. */
  const lensAngle = () => lensFor(viewZoom, view.viewSize.width, view.viewSize.height, frameFill);
  // First-person photo frame: the part of the view the photo keeps.
  const frameOutline = host.querySelector<HTMLElement>('.photo-frame') ?? Object.assign(document.createElement('span'), { className: 'photo-frame' });
  frameOutline.setAttribute('aria-hidden', 'true');
  frameOutline.hidden = true;
  host.append(frameOutline);
  // The robot's lens (JOUEUR-1, answer 842): a light shade drawn over the image at its corners,
  // outside the photo frame (the photo is untouched), no extra render pass: one DOM layer.
  const lens = host.querySelector<HTMLElement>('.robot-lens') ?? Object.assign(document.createElement('span'), { className: 'robot-lens' });
  lens.setAttribute('aria-hidden', 'true');
  lens.hidden = true;
  host.append(lens);
  let frameKey = '';
  const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(max, n));
  /** One lean of the head (radians, about 9°). */
  const LEAN_STEP = 0.16;
  let unavailable = false;
  /**
   * The view's renderer is lent to another scene (atelier Meshs, docs/53 § 11): the room keeps its
   * state but neither simulates nor draws, and no second WebGL context exists.
   */
  let lent = false;
  let paused = false;
  /** Held by the Neural Boot until the hand-over (`release`): drawn, not simulated. */
  let held = options.held === true;
  /** Left for another room behind a Neural Boot (`leaving`): not a sound more from here. */
  let left = false;
  /** The optional work of the first frame, kept while the session is held. */
  let afterRelease: (() => void) | undefined;
  /** The shaders finish behind the loading screen, before R-01's boot: nothing runs nor is drawn. */
  let warming = false;
  /** MJ-3: a mini-game is being played (the world waits, the view keeps drawing). */
  let gameHold = false;
  let awaitingRestore = false;
  let nextUpdate = 0;
  let started = performance.now();
  let baselineLost = 0;
  const loadMs = started - loadingStarted;
  let firstPlayableMs: number | undefined;
  /**
   * The first frame: one frame painted with the loading card (`paint`), its shader programs
   * compiled without drawing (`compile`, `compiling`), then drawn (`draw`, docs/32 § 6, C1 and C3).
   */
  let firstFrame: 'paint' | 'compile' | 'compiling' | 'draw' = 'paint';
  /**
   * Behind a Neural Boot asking for it: no heavy step of the first frame (compiling, the first
   * draw) before this instant, so the mini-world moves between them (src/loading/browser.ts).
   */
  let paceUntil = 0;
  let selectedLoadingMode = loadingMode();
  let governor: LoadingGovernor | undefined;
  let constrainedLoading = false;
  let previousRenderAt: number | undefined;
  /** Continuous rendering for benchmarks; otherwise frames are submitted only when the image changes. */
  const continuous = options.continuous ?? false;
  let drawnSignature: string | undefined;
  /** Share of the profile's resolution drawn now (1 unless the adaptive resolution lowered it). */
  const resolution = new ResolutionGovernor();
  const adaptiveAllowed = adaptiveResolutionAllowed(world.room.settings?.engine);
  const adaptiveOn = () => adaptiveAllowed && !options.editable && (options.adaptive ?? adaptiveResolution());
  let idle = false;
  let skippedFrames = 0;
  let clipTransitions = -1;
  let latest: ReturnType<typeof readMetrics> | undefined;
  const trace: string[] = [];
  /** Player actions wait here until the next fixed tick, so they are replayable and pause-safe. */
  const queue: WorldAction[] = [];
  /** Actions the UI needed to resolve at once (terminal answers), applied before the next tick. */
  const applied: WorldAction[] = [];
  /** Who wants to know each player action the world applied in a tick, and its result (the Studio's « Enregistrer le trajet »). */
  const actionListeners = new Set<(action: WorldAction, result: ReturnType<World['apply']>) => void>();
  const initial = world.snapshot();
  const log: ReplayEntry[] = [];
  const LOG_LIMIT = 20000;
  let tickIndex = 0;
  let logTruncated = false;

  // Sound cues by mechanism type (none in the editor, nor for a benchmark's autopilot).
  // Caps of the level's profile (A1): those the atelier Sons shows the author.
  // OPTIM-2 (docs/119): the player arrives on demand; silent for the few frames before it does.
  const makeSounds = (Player: typeof SoundPlayer) => {
    const made = new Player(() => !held && !left && !options.editable && !options.autopilot && soundEnabled(), world.room.settings?.audio, world.room.settings?.soundLibrary, Math.random,
      { profile: audioProfileOf(designProfileOf(world.room.settings)), files: world.room.settings?.soundFiles });
    // The level's generated sounds (ZzFX, A3) made once at its start, not at their first play.
    if (!options.editable && !options.autopilot) void made.prepare();
    return made;
  };
  const ready = loadedSoundPlayer();
  let soundsDisposed = false;
  let sounds: SessionSounds = ready ? makeSounds(ready) : silentSounds();
  if (!ready) void loadSoundPlayer().then(Player => { if (!soundsDisposed) sounds = makeSounds(Player); }, () => undefined);
  // The voice of the Z-PETs (docs/199) comes with the first level that has one.
  let petVoice: typeof import('../audio/z-pet-voice') | undefined;
  if (!options.editable && !options.autopilot && world.room.entities.some(isZPet)) void import('../audio/z-pet-voice').then(module => { petVoice = module; }, () => undefined);
  const audioBarriers = soundBarriers(world.room.entities);
  // SONS-1 (note 61): a door lets the sound through as far as its leaf is drawn open, eased like
  // the view's (the next room rises with the opening, and falls to its least once it is shut).
  const doorHearing = new Map<string, DoorMotion>();
  const openForAudio = (door: Entity) => {
    const open = world.active(door.id);
    const seconds = doorSeconds(door);
    if (seconds <= 0) return open;
    let motion = doorHearing.get(door.id);
    if (!motion) doorHearing.set(door.id, motion = new DoorMotion(open, world.seconds));
    return motion.update(open, world.seconds, seconds).progress;
  };
  // The continuous sounds of the objects (SO-U6), followed a few times a second.
  // A machine's « run » phase (A5) is one too, heard while the machine runs.
  // SONS-1 (note 64): a conveyor without a sound of its own hums and rubs softly while it runs.
  const loopSources = world.room.entities.filter(playsLoop);
  // One level per source, kept from one update to the next (A1: no allocation per update).
  // Their paths, worked out again only when R-01 moves or a door changes (A7).
  // What goes along with a piece of furniture is heard from where it is now (PORTER-2).
  const soundPlace = (entity: Entity) => (world.riderOn(entity.id) ? world.position(entity) : entity.position);
  const hearingLoops = new LoopHearing(loopSources, audioBarriers, openForAudio, undefined, soundPlace);
  const loopLevels = loopSources.map(entity => ({ id: entity.id, kind: loopKindOf(entity), gain: 0, muffled: false, priority: loopPriority(entity), sound: entity.soundEvents?.run, rate: 1 }));
  // The musics of the speakers (MUSIQUE-1): the loudest one playing where R-01 stands, one at a time.
  const musicSources = world.room.entities.flatMap(entity => entity.mechanism?.type === 'speaker' && entity.mechanism.music ? [{ entity, music: entity.mechanism.music, since: -1 }] : []);
  const hearingMusic = new LoopHearing(musicSources.map(source => source.entity), audioBarriers, openForAudio, undefined, soundPlace);
  let musicAt = 0;
  const followMusic = (hearing: boolean) => {
    if (hearing) hearingMusic.update(world.player);
    let best = -1;
    if (hearing) musicSources.forEach((source, index) => {
      // Each starts from its beginning when it is turned on, and goes on while R-01 is out of reach.
      if (!world.musicOn(source.entity.id)) source.since = -1;
      else {
        if (source.since < 0) source.since = world.seconds;
        if (best < 0 || hearingMusic.gains[index]! > hearingMusic.gains[best]!) best = index;
      }
    });
    // None plays: the first one gets its instruments ready, so that it starts on time.
    const heard = musicSources[Math.max(0, best)]!;
    sounds.music(!hearing ? undefined : best < 0 ? { id: heard.entity.id, music: heard.music, gain: 0, muffled: false, at: 0, light: view.graphics === 'eco' } : { id: heard.entity.id, music: heard.music, gain: hearingMusic.gains[best]!, muffled: hearingMusic.muffled[best] === 1, at: world.seconds - heard.since, light: view.graphics === 'eco' });
    expose('music', sounds.musicPlaying ?? 'none');
  };
  // Conveyors with phases (A5): their start and stop follow their speed, not a signal.
  const belts = world.room.entities.filter(entity => entity.mechanism?.type === 'conveyor' && entity.soundEvents);
  const beltRunning = new Map(belts.map(entity => [entity.id, false]));
  const machinePhase = (entity: Entity, running: boolean) => {
    const sound = running ? entity.soundEvents?.start : entity.soundEvents?.stop;
    if (!sound || options.editable || options.autopilot) return;
    const { gain, muffled } = soundPath(entity, world.player, audioBarriers, openForAudio, soundPlace(entity));
    if (gain > 0 && sounds.play(sound, undefined, gain, undefined, muffled, { source: entity.id, ...(entity.soundClue ? { priority: 0 } : {}) })) expose('soundCues', `${sounds.played}:${sounds.lastCue}`);
  };
  let loopsAt = -Infinity;
  const entityById = new Map(world.room.entities.map(item => [item.id, item]));
  // R-01's moods (docs/36): played only where a player watches the robot in third person; never
  // in the editor nor for a benchmark. Presentation only: the world and the replay ignore them.
  const seconds = () => performance.now() / 1000;
  const moods = !options.editable && !options.autopilot && !(options.continuous ?? false);
  const mood = new RobotMood({ idleDelay: idleDelay(world.room.settings), reduced: reducedAnimations() }, seconds());
  let moodPose: MoodPose | undefined;
  /** Procedural reactions of the hull to the drive (ADR 0132): added to the mood's pose. */
  const feel = new DriveFeel();
  /** Expressions already shown for the current loss of balance and the current skid (one each time). */
  let teetered = false;
  let skidded = false;
  let lostControl = false;
  /** Edit mode: a pose of R-01 shown by the Studio (a gesture being made), over the mood. */
  let editPose: MoodPose | undefined;
  const react = (reaction: Reaction | undefined, towards?: number) => {
    if (moods && reaction && !firstPerson) mood.react(reaction, seconds(), towards);
  };
  /** An author's gesture asked by an animation or a reaction (docs/36 § 12); unknown ids do nothing. */
  const gesture = (id: string) => {
    if (!moods || firstPerson) return;
    const made = world.room.animations?.gestures?.find(item => item.id === id);
    if (made) mood.perform({ id, seconds: gestureDuration(made), pose: at => gesturePose(made, at), sounds: (from, to) => gestureSounds(made, from, to) }, seconds());
  };
  /** The gesture whose key sounds are being heard: its start, and how far they were heard. */
  let gestureHeard: { start: number; at: number } | undefined;
  /** Shocks of the world already shown (T6): only a new one makes the robot react. */
  let bumpsSeen = world.bumps;
  /** A9: shocks already knocked, the robot's place when the climb was last measured, and the climb (−1 down … 1 up). */
  let knocksSeen = world.bumps;
  let landingsSeen = world.landings;
  let gagTurn = 0;
  /** R-01 dizzy after turning round for a while (RIG-16): loaded when it first spins with the boost. */
  let dizzy: Dizziness | undefined;
  let birds: typeof import('../audio/dizzy-birds').dizzySettings | undefined;
  let dizzyAsked = false;
  let birdsHeard = 0;
  let blockKnocksHeard = 0;
  /** Rugs and other zones laid on the floors: the tracks and the crates are heard on them (docs/228). */
  const covers = floorCovers(world.room.entities);
  const rollFrom: [number, number, number] = [world.player[0], world.player[1], world.player[2]];
  let climb = 0;
  /** B3 played (or passed over) once the room is ready to play. */
  let booted = false;
  /** B1: objects within reach the robot has already looked at during this visit. */
  const noticed = new Set<string>();
  /**
   * T10: where the darkness was last looked at, and the answer. Looked at again after DARK_STEP of
   * travel; forgotten when a light or the lamp changes (the room going dark around a still robot
   * is S2; switching the lamp off is the player's choice) and while the moods are off.
   */
  let shade: { x: number; z: number; lamp: boolean; dark: boolean } | undefined;
  // Browser Protocol (docs/33 § 4): only for levels that declare it, never in the editor or a
  // benchmark. Loaded on demand; events seen before the module arrives wait for it.
  type Protocol = ReturnType<typeof import('./browser-protocol').createBrowserProtocol>;
  let browserProtocol: Protocol | undefined;
  const browserEvents: (['enter'] | ['signal', string, boolean | number])[] = [];
  let declaredBrowser = !options.editable && !options.autopilot ? world.room.settings?.browserProtocol : undefined;
  const browserEvent = (...event: ['enter'] | ['signal', string, boolean | number]) => {
    if (browserProtocol) {
      if (event[0] === 'enter') browserProtocol.enter();
      else browserProtocol.signal(event[1], event[2]);
    } else if (declaredBrowser) browserEvents.push(event);
  };
  if (declaredBrowser) {
    const declared = declaredBrowser;
    void import('./browser-protocol').then(({ createBrowserProtocol, gamePath }) => {
      browserProtocol = createBrowserProtocol(declared, { path: gamePath(), secure: location.protocol === 'https:' });
      for (const event of browserEvents.splice(0)) browserEvent(...event);
    }, () => {
      // Fiction only: a failed import never matters to the game.
      declaredBrowser = undefined;
      browserEvents.length = 0;
    });
  }
  /** B2: the AI consoles of the room (when one within reach speaks, the robot listens). */
  const roomConsoles = world.room.entities.filter(entity => entity.mechanism?.type === 'ai-console');
  /** S2: the lights of the room (when the last one goes out, the robot is afraid). */
  const roomLights = world.room.entities.filter(entity => entity.mechanism?.type === 'light');
  /** B2: the head turn towards a console within LISTEN_DISTANCE that speaks now, if any. */
  function listening() {
    for (const entity of roomConsoles) {
      if (!world.terminalFace(entity.id)?.speaking) continue;
      const seen = sight(entity);
      if (seen.distance < LISTEN_DISTANCE) return seen.towards;
    }
    return undefined;
  }
  /** Where an entity is from the robot: distance on the floor, and the head turn towards it (relative to the body). */
  function sight(entity: Entity) {
    const [x, , z] = world.position(entity);
    const dx = x - world.player[0];
    const dz = z - world.player[2];
    const towards = Math.atan2(-dx, -dz) - world.heading;
    return { distance: Math.hypot(dx, dz), towards: Math.atan2(Math.sin(towards), Math.cos(towards)) };
  }
  const unsubscribe = world.events.subscribe(event => {
    if (event.kind !== 'signal') return;
    const { entity, value } = event;
    browserEvent('signal', entity, value);
    const changed = entityById.get(entity);
    const cue = cueForSignal(changed, value);
    // A machine's start or stop (A5) plays instead of its usual cue; a conveyor's follow its speed.
    const on = typeof value === 'number' ? value !== 0 : value;
    const phase = changed?.mechanism?.type !== 'conveyor' ? (on ? changed?.soundEvents?.start : changed?.soundEvents?.stop) : undefined;
    const assigned = phase ?? (cue && resolveCue(cue, changed?.soundCues?.[cue]));
    const mechanism = changed?.mechanism;
    const type = mechanism?.type;
    const speaking = mechanism?.type === 'speaker' && value === true;
    // What the robot hears of it: how loud, and muffled when a wall stands in the way.
    const { gain, muffled } = changed && (assigned || (speaking && mechanism.tones)) && !options.editable && !options.autopilot
      ? soundPath(changed, world.player, audioBarriers, openForAudio, soundPlace(changed)) : { gain: 0, muffled: false };
    if (gain > 0 && sounds.play(assigned, undefined, gain, undefined, muffled, { source: entity, ...(changed?.soundClue ? { priority: 0 } : {}) })) {
      expose('soundCues', `${sounds.played}:${sounds.lastCue}`);
      expose('soundMuffled', String(muffled));
      if (changed?.soundClue && type !== 'speaker') {
        heardClue = { entity: changed, message: muffled ? 'Son entendu à travers une paroi.' : 'Son entendu.', until: performance.now() + 3000 };
        // At rest nothing else would take the words off the screen.
        setTimeout(wake, 3050);
      }
    }
    if (changed && speaking) {
      sounds.tune(mechanism.tones, gain, muffled, mechanism.tune);
    }
    if (type === 'light') shade = undefined;
    if (type === 'exit' && (value === true || (typeof value === 'number' && value !== 0))) { react('victory'); playerHistory?.end('won'); }
    else if (type === 'light' && value === false && roomLights.length && roomLights.every(light => !world.active(light.id))) {
      // S2: the last light of the room goes out, the room is suddenly dark.
      react('fear');
    } else if (changed && type && STARTLING.has(type)) {
      // A door, a light or a lift moving near the robot startles it; its head turns to look.
      const seen = sight(changed);
      if (seen.distance < 2) react('surprise', seen.towards);
    } else if (changed?.mechanism?.type === 'decal' && changed.mechanism.reveal !== 'always' && value === true) {
      // S3: a marking the lamp or a light just revealed near the robot; it looks, head tilted.
      const seen = sight(changed);
      if (seen.distance < CURIOUS_DISTANCE) react('curious', seen.towards);
    }
    trace.unshift(`${entity} · ${signalText(entityById.get(entity), value)}`);
    trace.length = Math.min(trace.length, 12);
  });

  /**
   * The estimate walks every material of the scene: redone only when the world or the view
   * changed or a texture was created or freed, not twice a second while the room is at rest.
   */
  let textureEstimate: { key: string; value: ReturnType<typeof estimateTextureMemory> } | undefined;
  function textureMemory() {
    const key = `${world.revision}|${view.revision}|${view.renderer.info.memory.textures}`;
    if (textureEstimate?.key !== key) textureEstimate = { key, value: estimateTextureMemory(view.scene) };
    return textureEstimate.value;
  }
  function readMetrics() {
    const { render, memory } = view.renderer.info;
    return {
      ...metrics.report(),
      targetFps: rate,
      resolution: [view.renderer.domElement.width, view.renderer.domElement.height],
      calls: render.calls,
      triangles: render.triangles,
      geometries: memory.geometries,
      textures: memory.textures,
      lostTicks: clock.lostTicks - baselineLost,
      idleFramesSkipped: skippedFrames,
      continuousRendering: continuous,
      software: view.software ?? null,
      maxTextureSize: view.textureLimit,
      // Estimated resident texture memory (budget: 128 Mio in the normal profile).
      textureMemory: textureMemory(),
      room: world.room.id,
      elapsedMs: performance.now() - started,
      loadMs,
      firstPlayableMs,
      firstPlayableDocumentMs: firstPlayableMs === undefined ? null : loadingStarted + firstPlayableMs,
      loadingMode: selectedLoadingMode,
      economicalLoading: governor?.economy ?? false,
      loadingAdjustments: governor?.changes ?? 0,
    };
  }

  const status = host.querySelector<HTMLElement>('[data-status]')!;
  let disconnectionsSeen = 0;
  let fallsSeen = 0;
  let fellUntil = 0;
  let disconnectedUntil = 0;
  const hud = host.querySelector<HTMLElement>('[data-hud]')!;
  const canvas = view.renderer.domElement;
  /**
   * Boot of R-01 (CX-2, RB-1, RB-2): every level started in the game (`robotBoot`) opens on closed eyes at once; the
   * boot plays in the robot view once the room is ready, the robot held. After it, the view the
   * level asks for (`settings.loading.robot.view`): absent, the view of before comes back.
   */
  const eyesBoot = options.editable || !options.robotBoot ? undefined : prepareEyesBoot(host, canvas, reducedAnimations, () => ({
    settings: world.room.settings?.loading?.robot,
    battery: world.room.battery ? world.body.level * 100 : undefined,
    capabilities: capabilities.views(),
    modes: world.robotModes,
  }), () => {
    const keep = world.room.settings?.loading?.robot?.view === 'robot';
    if (heldView === undefined) return;
    // In a front-opening capsule the robot view stays held until R-01 is out (ADR 0150).
    if (world.capsuleView) {
      if (keep) heldView = true;
      return;
    }
    const back = keep || heldView;
    heldView = undefined;
    setFirstPerson(back);
  });
  /** Benchmark only: GPU time per frame when the browser exposes a timer query. */
  const gpuTimer = options.onFrame ? new GpuTimer(view.renderer.getContext() as WebGL2RenderingContext) : undefined;
  if (gpuTimer) canvas.dataset.gpuTimer = gpuTimer.available ? 'available' : 'unavailable';
  let drawnFrames = 0;
  canvas.tabIndex = 0;
  let gripNotice = '';

  /**
   * Target chosen with Tab or a click (World.interactables), kept while the same things are in
   * reach; undefined (or anything new coming into reach): the first one, controls first.
   */
  let chosenTarget: string | undefined;
  let chosenAmong = '';
  /** Orbit before the camera framed a focused object (restored when the panel closes). */
  let framedFrom: Orbit | undefined;
  /** The action buttons on the things (TACTILE-1, docs/142), loaded once the room plays. */
  let actionSpotsHud: ActionSpotsHud | undefined;
  let touchControls: TouchControls | undefined;
  /** The trigger of R-01's laser (docs/165): only where the level gives it. */
  let laser: LaserControl | undefined;
  /** The stick of a phone: throttle and steering, added to the keys. */
  let touchDrive: readonly [number, number] = [0, 0];
  let spotsKey = '';
  function targets() {
    const list = world.interactables();
    if (chosenTarget && list.map(entity => entity.id).join() !== chosenAmong) chosenTarget = undefined;
    return { list, target: list.find(entity => entity.id === chosenTarget) ?? list[0] };
  }
  function choose(list: readonly Entity[], entity: Entity) {
    chosenTarget = entity.id;
    chosenAmong = list.map(item => item.id).join();
  }
  /**
   * R-01 takes the exit: the play is won (Z-11), then the table of its statistics the author chose
   * to show (Z-12, loaded on demand; none chosen: no table), then the next room.
   */
  let ending = false;
  function leave(exit: string) {
    if (ending || world.failure !== undefined) return;
    world.won = true;
    playerHistory?.end('won');
    const shown = shownStats(world.room.stats);
    const words = exitWords(entityById.get(exit));
    // Nothing else tells that R-01 went over an invisible point (FIN-1): its table always comes.
    const taken = entityById.get(exit)?.mechanism;
    const told = shown.length > 0 || words !== undefined || (taken?.type === 'exit' && taken.walk === true);
    if (options.editable || options.autopilot || !told) { onExit?.(exit); return; }
    ending = true;
    paused = true;
    void import('./end-table').then(({ showEndTable }) => {
      if (signal.aborted) return;
      showEndTable(host, {
        title: world.room.title, words, shown, values: world.stats.state.values,
        history: playerHistory?.history(), previous: playerHistory?.previousRecords(), rooms: world.room.floorPlan?.rooms.length,
        roomTimes: Object.entries(world.stats.state.roomTimes ?? {}).filter(([, seconds]) => seconds >= 0.5).sort((a, b) => b[1] - a[1])
          .map(([id, seconds]) => [world.room.floorPlan?.rooms.find(room => room.id === id)?.label ?? id, seconds] as const),
      }, () => {
        ending = false;
        paused = false;
        clock.resetSimulation();
        onExit?.(exit);
      });
    });
  }
    /** What E does on a control with a single action (and the « Actionner » button of a panel). */
  function direct(entity: Entity) {
    if (entity.mechanism?.type === 'exit') {
      if (world.canExit(entity)) leave(entity.id);
    } else reachFor(entity, { type: 'interact', entity: entity.id });
  }
  /** The control R-01's hand or head goes to (MAINS-6): its action, the steps left before it is touched, and how many are left when it sets off. */
  let using: { action: WorldAction; ticks: number; at: number; gesture?: () => void } | undefined;
  /** E: the hand goes to the control, which acts once touched, half a second later. World says then whether R-01 is still there. */
  function reachFor(entity: Entity, action: WorldAction) {
    if (using) return;
    const hand = world.handFor(entity);
    if (!hand || options.autopilot || (!hand.stand && !hand.head && world.body.mode === 'compact')) {
      queue.push(action);
      return;
    }
    // The hand, or the head (TETE-1): the control acts when it is touched.
    const ticks = hand.head ? HEAD_TICKS : USE_TICKS;
    const gesture = () => { if (hand.head) view.tapHead(world, entity); else view.operate(world, entity, hand.gesture); };
    if (hand.stand) {
      queue.push({ type: 'mode', mode: hand.stand });
      using = { action, ticks: STAND_TICKS + ticks, at: ticks, gesture };
    } else {
      using = { action, ticks, at: 0 };
      gesture();
    }
  }
  /** The crank of several turns held (MAINS-7): E, T or its button keep it turning until let go. */
  let winds: { entity: string; held: boolean } | undefined;
  function wind(entity?: Entity, back = false) {
    if (entity) {
      if (winds || using) return;
      winds = { entity: entity.id, held: true };
      reachFor(entity, { type: 'operate', entity: entity.id, on: true, ...(back ? { back } : {}) });
    } else if (winds) {
      winds.held = false;
      // Let go before the hand was there: one step all the same.
      if (!using) letWind();
    }
  }
  function letWind() {
    queue.push({ type: 'operate', entity: winds!.entity, on: false });
    winds = undefined;
  }
  const focusPanel = mountInteractionFocus(host, canvas, {
    world,
    emit: action => {
      // The panel's own action is at once; the hand shows it (MAINS-6). Folded, R-01 stands up for it.
      const entity = action.type === 'set-step' || action.type === 'enter-number' ? entityById.get(action.entity) : undefined;
      const hand = entity && world.handFor(entity);
      if (hand?.stand) queue.push({ type: 'mode', mode: hand.stand });
      queue.push(action);
      if (hand && !hand.head) view.operate(world, entity, hand.gesture);
    },
    answer: action => {
      applied.push(action);
      const result = world.apply(action);
      const entity = entityById.get(action.entity);
      const soundEvent = actionSoundEvent(action, result, entity);
      if (soundEvent && sounds.play(resolvedActionSound(world.room, soundEvent))) expose('soundCues', `${sounds.played}:${sounds.lastCue}`);
      react(reactionForAction(action, result, entity?.mechanism?.type));
      return result;
    },
    direct,
    board: (id, board) => view.setBoard(id, board),
    opened: () => {
      pressed.clear();
      world.stopDrive();
    },
    hold: on => {
      gameHold = on;
      // No catching up on the time spent in the game.
      clock.resetSimulation();
      expose('worldHeld', String(on));
    },
    frame: entity => {
      // Play only: the editor owns the orbit focus.
      if (options.editable) return;
      if (entity) {
        framedFrom ??= orbit;
        const point = world.position(entity);
        focus = [point[0], point[1], point[2]];
        view.setFocus(focus);
        // From the robot's side, high enough to look over its head at the control.
        orbit = { ...orbit, yaw: orbit.yaw + world.heading, pitch: Math.max(orbit.pitch, 0.8), distance: 0.8 };
      } else if (framedFrom) {
        focus = undefined;
        view.setFocus(undefined);
        orbit = framedFrom;
        framedFrom = undefined;
      }
      drawnSignature = undefined;
    },
  });
  /**
   * Programmable terminals (docs/47): loaded only in a room that has some. E on one of them walks
   * the robot there and opens the split view; the other targets keep their focus panels.
   */
  /**
   * ZIA in play (lots Z-3 to Z-7, docs/72 § 7): her notification, her network icon in the corner,
   * the phone and her bubbles by the speakers; loaded only in a level that uses her.
   */
  let ziaUi: ZiaUi | undefined;
  /** The player drives R-01 at this tick. */
  let driven = false;
  /** What ZIA had already said when the play opened: anything later is news, even said before her window is loaded (LIENS-34). */
  const ziaSaid = world.zia.state.seq;
  const usesZia = !options.editable && !options.autopilot && levelUsesZia(world.room);
  // Z-11 (greg 2026-12-12): the player's history of this level, on their machine, read by the logic.
  const playerHistory = !options.editable && !options.autopilot ? openPlayerHistory(world.room.id, world) : undefined;
  let historyWritten = 0;
  /** Labels of the jump aid (edit mode, lot P-1): where each one stands in the room. */
  let jumpLabels: { element: HTMLElement; at: readonly [number, number, number] }[] = [];
  let jumpLayer: HTMLElement | undefined;
  /** Labels of the selection in the view (« Infos » of the view bar, greg 2026-12-11). */
  let infoShown = true;
  function showJumpLabels(links: readonly { from: readonly [number, number, number]; end: readonly [number, number, number]; color: readonly [number, number, number]; label: string; to: string }[]) {
    if (!links.length && !jumpLayer) return;
    if (!jumpLayer) {
      jumpLayer = document.createElement('div');
      jumpLayer.className = 'jump-labels';
      jumpLayer.dataset.jumpLabels = '';
      jumpLayer.hidden = !infoShown;
      host.append(jumpLayer);
    }
    jumpLayer.replaceChildren();
    jumpLabels = links.map(link => {
      const element = document.createElement('span');
      element.className = 'jump-label';
      element.dataset.jumpLabel = link.to;
      element.textContent = link.label;
      element.style.borderColor = `rgb(${link.color.map(value => Math.round(value * 255)).join(',')})`;
      jumpLayer!.append(element);
      const at = [0, 1, 2].map(k => (link.from[k]! + link.end[k]!) / 2) as unknown as [number, number, number];
      return { element, at };
    });
    placeJumpLabels();
  }
  /**
   * Handles of a moving platform's points (lot P-2b, greg answer 210): round blue dots on the
   * points, in the same layer; pressing one hands the gesture to the editor (it drags the point).
   */
  function showRouteHandles(points: readonly (readonly [number, number, number])[], middles: readonly (readonly [number, number, number])[], chosen: number | undefined, grab: (index: number, insert: boolean, event: PointerEvent) => void) {
    for (const handle of routeHandles) handle.element.remove();
    routeHandles = [];
    if (!points.length && !jumpLayer) return;
    if (!jumpLayer) {
      jumpLayer = document.createElement('div');
      jumpLayer.className = 'jump-labels';
      jumpLayer.dataset.jumpLabels = '';
      host.append(jumpLayer);
    }
    routeHandles = [...points, ...middles].map((at, order) => {
      const insert = order >= points.length;
      const index = insert ? order - points.length : order;
      const element = document.createElement('span');
      element.className = 'route-handle';
      if (insert) element.dataset.routePlus = String(index);
      else element.dataset.routeHandle = String(index);
      if (!insert && index === chosen) element.dataset.chosen = '';
      element.title = insert ? 'Tirer pour ajouter un point ici' : `Point ${index + 1} : tirer pour le déplacer, Maj pour le monter ou le descendre ; ses flèches X, Y, Z ; Suppr pour le retirer`;
      element.textContent = insert ? '+' : String(index + 1);
      element.onpointerdown = event => {
        event.preventDefault();
        event.stopPropagation();
        grab(index, insert, event);
        // The keys then act on that point.
        view.renderer.domElement.focus({ preventScroll: true });
      };
      jumpLayer!.append(element);
      return { element, at };
    });
    placeJumpLabels();
  }
  let routeHandles: { element: HTMLElement; at: readonly [number, number, number] }[] = [];
  function placeJumpLabels() {
    const rect = host.getBoundingClientRect();
    for (const { element, at } of [...jumpLabels, ...routeHandles]) {
      const seen = view.projectVisible(at);
      element.hidden = !seen;
      if (seen) element.style.transform = `translate(${(seen[0] - rect.left).toFixed(0)}px, ${(seen[1] - rect.top).toFixed(0)}px) translate(-50%, -50%)`;
    }
  }
  let terminalUi: TerminalUi | undefined;
  let terminalFov: number | undefined;
  /** During a session the robot's head looks at the screen (replayable `aim` actions). */
  let terminalAim: readonly [number, number] | undefined;
  const terminalUiReady = world.terminals && !options.editable ? import('./terminal-ui').then(({ mountTerminalUi }) => {
    if (signal.aborted) return undefined;
    terminalUi = mountTerminalUi(host, {
      world,
      act: action => {
        applied.push(action);
        const result = world.apply(action);
        wake();
        return result;
      },
      frame: (camera: TerminalCamera | undefined) => {
        if (camera) {
          framedFrom ??= orbit;
          focus = camera.focus;
          view.setFocus(focus);
          orbit = { ...orbit, yaw: camera.yaw, pitch: camera.pitch, distance: camera.distance, tilt: 0 };
          terminalFov = camera.fov;
          terminalAim = camera.aim;
          view.setLensShift(camera.shift, camera.rise);
        } else {
          view.setLensShift(0);
          terminalFov = undefined;
          terminalAim = undefined;
          if (framedFrom) {
            focus = undefined;
            view.setFocus(undefined);
            orbit = framedFrom;
            framedFrom = undefined;
          }
        }
        drawnSignature = undefined;
      },
      opened: () => {
        pressed.clear();
        world.stopDrive();
        if (focusPanel.open) focusPanel.close();
      },
      closed: () => { if (canvas.isConnected) canvas.focus(); },
    });
    return terminalUi;
  }) : undefined;
  /** E, a click or the touch button on a target: its terminal, its panel, or its single action. */
  function activate(target: Entity) {
    if (terminalUiReady && world.terminals?.of(target.id)) {
      void terminalUiReady.then(ui => ui?.activate(target));
      return;
    }
    if (manyTurns(target)) wind(target);
    else focusPanel.activate(target);
  }
  function loadActionSpots() {
    if (options.autopilot || actionSpotsHud) return;
    void import('./action-spots-hud').then(({ mountActionSpots }) => {
      if (signal.aborted) return;
      const ready = (act: () => void) => () => { if (readyToSimulate() && !paused) { act(); wake(); } };
      actionSpotsHud = mountActionSpots(host, world, (point, margin) => view.projectInside(point, margin), {
        use: entity => ready(() => {
          const list = world.interactables();
          if (!list.includes(entity)) return;
          choose(list, entity);
          // The robot view opens no panel: what is offered there acts at once.
          if (firstPerson) direct(entity);
          else activate(entity);
        })(),
        // « Saisir » brings the arms out first (greg's mock-up): the thing waits for them.
        grip: entity => ready(() => {
          if (!world.heldObject && !world.dragged && !world.arms) queue.push({ type: 'arms' });
          queue.push({ type: 'grip', entity: entity.id });
        })(),
        toss: entity => (entity ? ready(() => { tossing ??= { entity: entity.id, button: true, ticks: 0 }; })() : releaseGrip()),
        turn: direction => ready(() => queue.push({ type: 'rotate-grip', direction }))(),
        wind: (entity, back) => ready(() => wind(entity, back))(),
        fold: ready(() => queue.push({ type: 'fold' })),
      });
      spotsKey = '-';
      wake();
    }, () => undefined);
  }
  function loadLaserControl() {
    if (options.autopilot || laser || !world.lasers || world.capabilities.status('laser') === 'off') return;
    void import('./laser-control').then(({ mountLaserControl }) => {
      if (signal.aborted) return;
      laser = mountLaserControl(host, canvas, { aim: laserAim, fire: at => queue.push({ type: 'laser', at }) });
      wake();
    }, () => undefined);
  }
  /** What is at the centre of the picture. Seen from outside, whatever stands before R-01 is not a target. */
  function laserAim() {
    const box = canvas.getBoundingClientRect();
    const { origin, direction } = view.ray(box.left + box.width / 2, box.top + box.height / 2) as { origin: [number, number, number]; direction: [number, number, number] };
    const past = firstPerson ? 0 : Math.max(0, world.player.reduce((sum, value, axis) => sum + (value + (axis === 1 ? world.size.eyeHeight : 0) - origin[axis]!) * direction[axis]!, world.size.radius));
    return world.lasers!.aim(origin.map((value, axis) => value + direction[axis]! * past) as [number, number, number], direction);
  }
  function laserPress() {
    if (laser && readyToSimulate() && !paused && cinematicLock() === 'none' && !terminalUi?.busy && allowed('laser')) laser.press();
  }
  function loadTouchControls() {
    if (!touch || touchControls) return;
    void import('./touch-controls').then(({ mountTouchControls }) => {
      if (signal.aborted) return;
      touchControls = mountTouchControls(host, canvas, robotControls, {
        drive: (throttle, steering) => {
          touchDrive = [throttle, steering];
          // As the movement keys: driving away leaves an open panel or the walk to a terminal.
          if (throttle || steering) {
            if (focusPanel.open) focusPanel.close();
            terminalUi?.cancel();
          }
          wake();
        },
        jump: held => {
          if (!held) releaseJump();
          else if (readyToSimulate() && !paused && cinematicLock() === 'none' && jumpView() && !charging && allowed('jump')) charging = { ticks: 0 };
          presentActivity();
          wake();
        },
        boost: held => { touchBoost = held; presentActivity(); wake(); },
        lamp: held => {
          if (!held) lampRelease();
          else if (readyToSimulate() && !paused && cinematicLock() === 'none') lampPress();
        },
        laser: held => {
          if (held) laserPress();
          else laser?.release();
          wake();
        },
        view: () => { if (heldView === undefined && !world.capsules.starting) setFirstPerson(!firstPerson); wake(); },
        neck: direction => {
          if (readyToSimulate() && !paused && cinematicLock() === 'none') queue.push({ type: 'head', direction });
          wake();
        },
        pinch: ratio => {
          if (!firstPerson) turnOrbit({ distance: orbit.distance * (1 / ratio - 1) });
          else if (presence('zoom') === 'ready') viewZoom = clamp(viewZoom / ratio, LENS.min, LENS.max);
          wake();
        },
      });
      wake();
    }, () => undefined);
  }
  function suspend() {
    pressed.clear();
    queue.length = 0;
    // A photo whose action was dropped never becomes the last photo.
    photo.dropPending();
    world.stopDrive();
    cancelAnimationFrame(frame);
    clearTimeout(sleeper);
    sleeper = undefined;
    clock.pause();
    governor?.resetWindow();
    previousRenderAt = undefined;
    metrics.reset();
  }
  /**
   * Public state for diagnostics and browser tests; skips DOM writes when nothing changed. The
   * last value is kept here: reading it back from the canvas at every pass cost more than all the
   * rest of a pass at rest (docs/engine/11 § 9). Only this function writes these attributes.
   */
  const exposed = new Map<string, string>();
  function expose(key: string, value: string) {
    if (exposed.get(key) === value) return;
    exposed.set(key, value);
    canvas.dataset[key] = value;
  }
  // Held by the Neural Boot (lot NB): tests and tools see it on the canvas.
  if (held) expose('held', 'true');
  /** `expose` for a text built from numbers: built again only when one of them changed. */
  const exposedInputs = new Map<string, number[]>();
  function exposeNumbers(key: string, text: () => string, ...inputs: number[]) {
    const shown = exposedInputs.get(key);
    if (shown && shown.length === inputs.length && shown.every((value, index) => value === inputs[index])) return;
    exposedInputs.set(key, inputs);
    expose(key, text());
  }

  /**
   * Capability HUD (ADR 0087): the World's capability manager announces every change of state
   * (level start, floppy, reaction, lamp, projector, gripper); the session adds what only it knows
   * is in use (robot view, zoom, projection from the floppy). The bar is
   * written on those events only, never by the frame loop.
   */
  // The robot's own controls at the upper left: its mode (ADR 0092), then its capabilities.
  const robotControls = Object.assign(document.createElement('div'), { className: 'robot-hud' });
  host.append(robotControls);
  // The LED behind the head, as the robot view shows it (lot ROBOT): a red light that blinks at the
  // top of the view while the lamp overheated (CSS animation: no extra frame of the 3D view).
  const overheatLed = Object.assign(document.createElement('div'), { className: 'overheat-led-hud', hidden: true, title: 'Surchauffe de la lampe' });
  overheatLed.dataset.overheatLed = '';
  overheatLed.setAttribute('role', 'status');
  overheatLed.setAttribute('aria-label', 'Voyant de surchauffe de la lampe');
  host.append(overheatLed);
  const modeHud = mountRobotModeHud(robotControls, mode => queue.push({ type: 'mode', mode }), () => queue.push({ type: 'arms' }));
  /** Asked after each tick; writes the mode selector when the mode or the modes open to R-01 changed. */
  function presentMode() {
    if (modeHud.set(world.robotModes, world.body.mode)) expose('robotModes', modeHud.describe());
  }
  presentMode();
  /** RIG-12: the arms' button, where the gripper can be used; asked after each tick, written when it changed. */
  function presentArms() {
    const arms = world.arms ? 'out' : world.can('gripper') ? 'in' : undefined;
    if (modeHud.setArms(arms)) expose('robotArms', arms ?? '');
  }
  presentArms();
  // Floor panel of the lift R-01 rides (lot ESC-3), written after a tick when it changed.
  const liftHud = mountLiftPanelHud(host, (entity, stop) => queue.push({ type: 'call-lift', entity, stop }));
  function presentLift() {
    if (liftHud.set(world.liftPanel)) expose('liftPanel', liftHud.describe());
  }
  /** L or the button after the lamp: the boost on, or back to the normal beam (HJ-1). */
  const nextLampPower = () => {
    if (world.can('lamp')) queue.push({ type: 'lamp-power', power: world.body.boosting ? DEFAULT_LAMP_POWER : BOOST_LAMP_POWER });
  };
  /**
   * F or the right button (HJ-3, greg 2026-12-11): pressed, the lamp lights at 4 m (or a tap
   * switches it off); held past `LAMP_HOLD` ms, the boost lights while it is held, and the lamp
   * goes back to 4 m when it is released.
   */
  let lampHold: { timer: ReturnType<typeof setTimeout>; wasOn: boolean; boosted: boolean } | undefined;
  function lampPress() {
    if (lampHold) return;
    const wasOn = world.body.lamp;
    if (!wasOn) queue.push({ type: 'lamp' });
    const hold = { wasOn, boosted: false, timer: setTimeout(() => {
      if (lampHold !== hold || !world.can('lamp') || world.body.overheated) return;
      hold.boosted = true;
      queue.push({ type: 'lamp-power', power: BOOST_LAMP_POWER });
      wake();
    }, LAMP_HOLD) };
    lampHold = hold;
  }
  function lampRelease() {
    const hold = lampHold;
    if (!hold) return;
    lampHold = undefined;
    clearTimeout(hold.timer);
    if (hold.boosted) {
      if (world.body.boosting) queue.push({ type: 'lamp-power', power: DEFAULT_LAMP_POWER });
    } else if (hold.wasOn) queue.push({ type: 'lamp' });
    wake();
  }
  /** The boost button held by touch (lot ROBOT, answer 853): as Maj. */
  let touchBoost = false;
  const capabilityHud = mountCapabilityHud(robotControls, {
    lamp: () => queue.push({ type: 'lamp' }), lampPower: nextLampPower,
    boost: held => { touchBoost = held; wake(); },
  });
  const capabilities = world.capabilities;
  const stopCapabilities = capabilities.events.subscribe(change => {
    capabilityHud.set(change);
    // The projection from the photo floppy follows the projector.
    if (change.id === 'projector') presentActivity(false);
    expose('capabilities', capabilityHud.describe());
  });
  /** In use on the session's side; `flush` delivers the changes at once (an input, not a tick). */
  /** How a capability's control shows in the robot view (hidden, locked or usable). */
  const presence = (id: CapabilityId) => controlPresence(capabilities.status(id), capabilities.isKnown(id), capabilities.isDefault(id));
  function presentActivity(flush = true) {
    capabilities.setActive('camera', firstPerson);
    capabilities.setActive('zoom', binoculars || (firstPerson && viewZoom < DEFAULT_VIEW_ZOOM));
    capabilities.setActive('laser', Boolean(laser?.open));
    capabilities.setActive('boost', pressed.has('shift') || touchBoost);
    capabilities.setActive('photoMemory', projector.on && photo.selected === 'memory');
    if (flush) capabilities.flush();
  }
  capabilityHud.update(capabilities.views());
  // The player's corner at the upper right (HJ-2): battery, then the gear of the game settings.
  const profileSelect = () => host.ownerDocument.querySelector<HTMLSelectElement>('[data-profile]');
  // « HOST DISCONNECT » (lot PLATEFORMES-1, note 40 of greg): a black screen for a moment when a
  // hole into the dark cuts R-01's link, the style of the game over; then the level goes on from its start.
  const hostLost = (() => {
    const screen = Object.assign(document.createElement('div'), { className: 'player-over player-host-lost', hidden: true });
    screen.dataset.hostDisconnect = '';
    screen.setAttribute('role', 'alert');
    const title = Object.assign(document.createElement('strong'), { className: 'player-over-title', textContent: 'HOST DISCONNECT' });
    title.dataset.text = 'HOST DISCONNECT';
    screen.append(title, Object.assign(document.createElement('span'), { className: 'player-over-line', textContent: '> link lost · R-01 reboots at start_' }));
    // One per stage: the screen of a session left behind goes (a new session per room).
    host.querySelectorAll(':scope > [data-host-disconnect]').forEach(old => old.remove());
    host.append(screen);
    let timer: ReturnType<typeof setTimeout> | undefined;
    return {
      show() {
        screen.hidden = false;
        clearTimeout(timer);
        timer = setTimeout(() => { screen.hidden = true; }, 1600);
      },
    };
  })();
  const corner = mountPlayerCorner(host, () => {
    const mode = ROBOT_MODES[world.body.mode];
    return { presence, modes: world.robotModes, neck: mode.neck.min !== mode.neck.max, turn: mode.aim.yaw > 0, lean: mode.aim.roll > 0, world, zia: usesZia };
  }, {
    quality(choice?: Quality) {
      const select = profileSelect();
      if (select && choice && select.value !== choice) {
        select.value = choice;
        select.dispatchEvent(new Event('change'));
      }
      return (select?.value ?? 'normal') as Quality;
    },
    ...(options.onRestart ? { restart: options.onRestart } : {}),
    ...(options.onSettings ? { settings: options.onSettings } : {}),
    ...(options.onMenu ? { menu: options.onMenu } : {}),
  });
  if (usesZia) {
    void import('./zia/zia-ui').then(({ mountZiaUi }) => {
      if (signal.aborted) return;
      ziaUi = mountZiaUi(host, {
        world,
        said: ziaSaid,
        insert: node => corner.insert(node),
        project: point => view.projectVisible(point),
        answer: (seq, choice) => { queue.push({ type: 'zia-answer', seq, choice }); wake(); },
        type: (text, to) => { queue.push({ type: 'zia-type', text, ...(to && to !== 'zia' ? { to } : {}) }); wake(); },
        sound: (event, from) => {
          // Through a speaker (SO-U7), her beep comes out of it: its reach and the walls count.
          const speaker = from ? entityById.get(from) : undefined;
          const { gain, muffled } = speaker ? soundPath(speaker, world.player, audioBarriers, openForAudio, soundPlace(speaker)) : { gain: 1, muffled: false };
          if (gain > 0 && sounds.play(resolvedActionSound(world.room, event), undefined, gain, undefined, muffled)) expose('soundCues', `${sounds.played}:${sounds.lastCue}`);
        },
        speak: (post, from) => {
          // VOIX-1 (docs/109): her words aloud, in the voice of the AI that writes; the phonemes load on the first one.
          const who = post.who ?? 'zia';
          const voice = voiceOf(world.room.settings?.voices, who);
          const text = post.text;
          if (voice.mute || !text || options.editable || options.autopilot || !soundEnabled()) return;
          const speaker = from ? entityById.get(from) : undefined;
          const { gain, muffled } = speaker ? soundPath(speaker, world.player, audioBarriers, openForAudio, soundPlace(speaker)) : { gain: 1, muffled: false };
          if (gain <= 0) return;
          void import('../audio/speech').then(({ renderSpeech, SPEECH_RATE }) => {
            if (signal.aborted) return;
            // VOIX-2 (docs/112): the level's lexicon, and her mood in her voice.
            const samples = renderSpeech(text, voice, { mood: post.mood ?? world.zia.moodOf(who), lexicon: world.room.settings?.lexicon });
            if (samples && sounds.speech(samples, SPEECH_RATE, gain * (voice.volume ?? 1), muffled, 0.25)) {
              expose('ziaSpoken', `${sounds.spoken}:${who}`);
              // VOIX-4: a slower voice keeps her words on screen until she has said them.
              ziaUi?.holdWhileSpoken(post.seq, 0.25 + samples.length / SPEECH_RATE);
            }
          });
        },
        expose: value => expose('zia', value),
        busy: () => (paused || ending || terminalUi?.busy || focusPanel.open || cinematicCamera() ? 'taken' : driven || charging ? 'driving' : false),
        wake,
      });
      wake();
    });
  }
  view.exposure = brightness();
  // « Luminosité de la vue » in the Lab's settings (HJ-3) changes it live.
  window.addEventListener('agi-brightness', () => { view.exposure = brightness(); wake(); }, { signal });
  expose('capabilities', capabilityHud.describe());
  const fixed = (digits: number, values: readonly number[]) => values.map(value => value.toFixed(digits)).join(',');
  /** Orbit input, bounded by what fits inside the closed room along the new direction. */
  function turnOrbit(change: Parameters<typeof adjustOrbit>[1]) {
    const eye: [number, number, number] = focus ?? [world.player[0], world.player[1] + (robotDimensions.eyeHeight + ROBOT_MODES[world.body.mode].neck.rest) * world.size.scale, world.player[2]];
    // Editor: the camera is free (walls in the way are cut away by the view).
    orbit = editorCamera()
      ? adjustOrbit(orbit, change, () => Infinity, EDITOR_LIMITS)
      : adjustOrbit(orbit, change, next => interiorReach(eye, orbitDirection(seen(next)), view.interior));
    // Play: the camera stays within 90° of either side of the robot (the head can follow it);
    // humanoid: all the way round (greg, 2026-12-15), the head stays at its limit.
    if (!editorCamera()) orbit = { ...orbit, yaw: orbitYaw(orbit.yaw) };
    expose('orbitYaw', orbit.yaw.toFixed(3));
    expose('orbitPitch', orbit.pitch.toFixed(2));
    expose('orbitTilt', (orbit.tilt ?? 0).toFixed(2));
  }
  const editorCamera = () => Boolean(options.editable && focus);
  /** The orbit's yaw in play: free in humanoid (wrapped), within the head's ±90° otherwise. */
  const orbitYaw = (yaw: number) => (world.body.mode === 'humanoid' ? Math.atan2(Math.sin(yaw), Math.cos(yaw)) : clamp(yaw, -AIM.yaw, AIM.yaw));
  /** Editor: the pivot moved, whatever moved it (« Étage seul » follows it). */
  const pivotMoved = () => canvas.dispatchEvent(new Event('edit-pivot', { bubbles: true }));
  /** Editor: moves the focus in the ground plane, relative to the camera (right, forward). */
  function panFocus(right: number, forward: number) {
    if (!focus) return;
    const { yaw } = orbit;
    focus = [
      focus[0] + Math.cos(yaw) * right - Math.sin(yaw) * forward,
      focus[1],
      focus[2] - Math.sin(yaw) * right - Math.cos(yaw) * forward,
    ].map(value => Number(value.toFixed(3))) as [number, number, number];
    view.setFocus(focus);
    pivotMoved();
  }
  /** How the editor camera slides (lot C2): on the ground plane, or in the plane of the screen. */
  let cameraStyle: 'ground' | 'free' = 'ground';
  /** Editor, « Caméra libre »: moves the focus in the plane of the screen (right, up). */
  function slideFocus(right: number, up: number) {
    if (!focus) return;
    const { yaw, pitch } = orbit;
    const lift = Math.cos(pitch);
    focus = [
      focus[0] + Math.cos(yaw) * right - Math.sin(yaw) * Math.sin(pitch) * up,
      Math.min(30, Math.max(-5, focus[1] + lift * up)),
      focus[2] - Math.sin(yaw) * right - Math.cos(yaw) * Math.sin(pitch) * up,
    ].map(value => Number(value.toFixed(3))) as [number, number, number];
    view.setFocus(focus);
    pivotMoved();
  }
  /** The fastest the third-person camera turns with R-01 (rad/s): an ordinary turn, arms out. */
  const CAMERA_TURN = 2.2;
  /** The orbit in world axes: behind the robot in play, absolute around the editor focus. */
  function seen(value: Orbit): Orbit {
    return focus ? value : { ...value, yaw: value.yaw + world.heading + spinLag };
  }
  /**
   * RIG-16: R-01 spinning on the spot with the boost, the camera follows no faster than an ordinary
   * turn (the room stays readable, R-01 is seen turning), then comes back behind it.
   */
  let spinLag = 0;
  function trailSpin(seconds: number) {
    if (firstPerson) spinLag = 0;
    else if (world.spotBoost) {
      const { turn } = world.motion;
      spinLag -= Math.sign(turn) * Math.max(0, Math.abs(turn) - CAMERA_TURN) * seconds;
    } else if (spinLag) {
      // The shortest way back, at most as fast as it followed.
      spinLag = Math.atan2(Math.sin(spinLag), Math.cos(spinLag));
      const step = Math.min(CAMERA_TURN * 1.5 * seconds, Math.abs(spinLag) * (1 - Math.exp(-4 * seconds)));
      spinLag = Math.abs(spinLag) < 0.002 ? 0 : spinLag - Math.sign(spinLag) * step;
    }
  }
  /**
   * Next turn of the loop. While frames are drawn, every refresh of the screen is watched, as
   * the cadence of the image requires. At rest nothing is drawn: the loop sleeps until the next
   * pass is due instead of waking 60 times a second to find it has nothing to do (docs/engine/11
   * § 9). Any input wakes it at once (`wake`), so the first image after a rest is not delayed.
   */
  function run() {
    if (document.hidden || unavailable || lent) {
      sounds.roll(undefined, 0);
      sounds.scrape(undefined);
      sounds.motors(0, 0);
      return;
    }
    clearTimeout(sleeper);
    const wait = idle && !awake && !continuous && firstFrame === 'draw' ? clock.untilRender(performance.now()) : 0;
    if (wait > REST_SLEEP_MIN) {
      sleeper = setTimeout(() => {
        sleeper = undefined;
        // The pass is due now. A frame callback may carry the time of a frame begun before this
        // timer fired: read as « not due yet », it would cost a second turn for the same pass.
        frame = requestAnimationFrame(time => loop(Math.max(time, performance.now())));
      }, wait);
    } else {
      sleeper = undefined;
      frame = requestAnimationFrame(loop);
    }
  }
  /**
   * Pivot of the edit camera: shown while the camera moves (drag, pan, wheel, keys, camera bar,
   * view cube, framing), hidden `PIVOT_LINGER` ms after the last move, unless the author turned
   * it off. One timer wakes the loop for the frame that hides it; nothing else is drawn for it.
   */
  let pivotOn = true;
  let pivotKey = '';
  let pivotUntil = 0;
  let pivotTimer: ReturnType<typeof setTimeout> | undefined;
  function updatePivot() {
    if (!options.editable) return;
    const now = performance.now();
    const editing = editorCamera() && !studioCamera;
    const key = editing ? `${focus!.join(',')}|${orbit.yaw.toFixed(4)}|${orbit.pitch.toFixed(4)}|${orbit.distance.toFixed(3)}` : '';
    if (key !== pivotKey) {
      // The first edit view after play is a move too: the pivot shows where the camera turns.
      pivotKey = key;
      if (editing) {
        pivotUntil = now + PIVOT_LINGER;
        clearTimeout(pivotTimer);
        pivotTimer = setTimeout(() => { pivotTimer = undefined; wake(); }, PIVOT_LINGER + 20);
      }
    }
    view.setPivot(pivotOn && editing && now < pivotUntil);
  }
  function wake() {
    if (lent) return;
    awake = true;
    if (sleeper === undefined) return;
    clearTimeout(sleeper);
    sleeper = undefined;
    frame = requestAnimationFrame(loop);
  }
  // Cinematics (docs/39): the playing clip may frame the picture and lock the controls.
  const cinematicPose: CameraPose = { position: [0, 0, 0], target: [0, 0, 0], fov: 55, roll: 0 };
  /** Edit mode: a virtual camera the Studio looks through, instead of the orbit. */
  let studioCamera: CameraPose | undefined;
  /** Never drawn through: only the arithmetic of a pose (`edit.cameraPose`). */
  const poseCamera = new PerspectiveCamera();
  /**
   * Edit mode: the Studio's animation preview advances on this same loop, by whole simulation
   * steps (no timer of its own). The world of the edit view is not stepped.
   */
  let previewTick: ((seconds: number) => void) | undefined;
  const previewClock = new EngineClock();
  /** Edit mode: the world that runs in the view instead of the still one (« Voir tourner » of « Animer »). */
  let liveWorld: (() => World) | undefined;
  /** The start capsule's shot (ADR 0148), placed once. */
  let introShot: { position: [number, number, number]; target: [number, number, number] } | undefined;
  let introDone = false;
  /** The camera of the playing cinematic, when one frames the picture now. */
  function cinematicCamera() {
    if (options.editable) return studioCamera;
    if (world.animation?.cameraPose(cinematicPose)) return cinematicPose;
    // Lot ASC-2 (greg 2026-12-21): riding a closed cabin, the camera stays just behind R-01's head,
    // looking at the door it will leave by.
    if (world.liftRide) {
      const [x, y, z] = world.player;
      const { scale: size } = world.size;
      const head = y + world.body.head * size;
      const ahead = [-Math.sin(world.heading), -Math.cos(world.heading)] as const;
      cinematicPose.position = [x - ahead[0] * 0.44 * size, head + 0.5 * size, z - ahead[1] * 0.44 * size];
      cinematicPose.target = [x + ahead[0] * 2, head + 0.1 * size, z + ahead[1] * 2];
      cinematicPose.fov = 70;
      cinematicPose.roll = 0;
      return cinematicPose;
    }
    // R-01 in its start capsule (ADR 0148): the picture faces the capsule while it opens and until
    // R-01 has driven out of it; then the usual camera, behind R-01, takes over for good.
    const start = world.capsules.start;
    if (!start || introDone) return undefined;
    // A capsule open only at the front: R-01 leaves it seen through its own eyes (ADR 0150).
    if (start.mechanism?.type === 'capsule' && start.mechanism.opening === 'facade') {
      introDone = true;
      return undefined;
    }
    if (!world.capsules.starting && !insideCapsule(start, world.player)) {
      introDone = true;
      return undefined;
    }
    if (!introShot) {
      // In front of the capsule, brought closer when a wall stands between (the camera stays in the room).
      const shot = capsuleIntroCamera(start);
      const clear = world.obstruction(shot.target, shot.position, 0.1, start.id, 'camera');
      const keep = clear < 1 ? Math.max(0.2, clear - 0.05) : 1;
      introShot = { target: shot.target, position: shot.target.map((value, axis) => value + (shot.position[axis]! - value) * keep) as typeof shot.position };
    }
    cinematicPose.position = introShot.position;
    cinematicPose.target = introShot.target;
    cinematicPose.fov = 50;
    cinematicPose.roll = 0;
    return cinematicPose;
  }
  /** Control lock of the playing cinematic (`none` outside one). */
  const cinematicLock = () => (options.editable ? 'none' : world.animation?.cinematic?.lock ?? 'none');
  /** When R-01 left its start capsule's shot or eyes (lot ROBOT-2): the glide is slow a while after. */
  let introLeftAt: number | undefined;
  /** Leaving the start capsule: the camera glides slowly to the game's view (note 47). */
  function capsuleGlide() {
    if (options.editable || !world.capsules.start) return false;
    if (!introDone || world.capsuleView || world.capsules.starting) {
      introLeftAt = undefined;
      return true;
    }
    introLeftAt ??= performance.now();
    return performance.now() - introLeftAt < CAPSULE_GLIDE_WINDOW;
  }
  function look() {
    const [yaw, pitch, roll] = world.body.aim;
    const cinematic = cinematicCamera();
    const slowTransition = capsuleGlide();
    // Seen from outside, the robot is drawn: the robot view waits for the end of the shot.
    return { firstPerson: firstPerson && !cinematic, height: world.body.head, yaw, pitch, roll: firstPerson && !cinematic && !projector.on && dizzy ? roll + dizzy.eyeRoll() : roll, projecting: projector.on, throwRatio: projector.throwRatio, charge: chargeSeconds(), toss: tossing && { id: tossing.entity, power: tossPower() }, laser: laser && world.can('laser') ? laser.open : undefined, adjust: { keystone: projector.keystone, flip: projector.flip }, mood: editPose ?? moodPose, cinematic, slowTransition };
  }

  /** The head turning back straight slowly (humanoid, camera past its limits): rate per second. */
  const HEAD_BACK_RATE = 2.5;
  /** Back within the limits, the head follows the camera again below this margin (no flicker at ±90°). */
  const HEAD_BACK_MARGIN = 0.15;
  /**
   * Humanoid, third person: the camera went past the head's limits, the head is straight or on its
   * way (RB-BETA-11). `headEase`: the head is moving between both goals, at the slow rate, never
   * in one jump (greg, 2026-12-16).
   */
  let headBack = false;
  let headEase = false;
  const chargeSeconds = () => (charging ? charging.ticks / 30 : 0);
  /** Robot view: turns the head (within its limits) by `yaw` and `pitch` radians. */
  function turnHead(yaw: number, pitch: number) {
    // The mode bounds the head (ADR 0092): folded (compact), 45° down, 85° up, 12° aside (ADR 0150).
    const range = aimRange(world.body.mode);
    aimGoal[0] = clamp(aimGoal[0] + yaw, ...range.yaw);
    aimGoal[1] = clamp(aimGoal[1] + pitch, ...range.pitch);
  }
  /** Leans the head by one step to the left (−1) or the right (1), or straightens it (0). */
  function leanHead(direction: -1 | 0 | 1) {
    const { roll } = ROBOT_MODES[world.body.mode].aim;
    aimGoal[2] = direction ? clamp(Math.round((aimGoal[2] + direction * LEAN_STEP) * 1000) / 1000, -roll, roll) : 0;
  }
  /**
   * Robot view on or off. The head keeps its aim: going in, the robot looks where the camera
   * looked; coming out, the camera turns to where the head looks (within ±90°).
   */
  function setFirstPerson(value: boolean) {
    if (value === firstPerson) return;
    firstPerson = value;
    if (!value) orbit = { ...orbit, yaw: clamp(world.body.aim[0], -AIM.yaw, AIM.yaw) };
  }
  /**
   * Whether R-01 jumps from this view: from outside, and folded up (greg, 2026-12-27), its robot view
   * being the only one it has; not from the robot view it took standing, nor in its start capsule.
   */
  const jumpView = () => !firstPerson || (ROBOT_MODES[world.body.mode].folded && !world.capsuleView);
  /** Space released: the jump, as strong as the charge (a short press: the plain jump). */
  function releaseJump() {
    if (!charging) return;
    const power = jumpPower(chargeSeconds());
    charging = undefined;
    queue.push(power > 0 ? { type: 'jump', power } : { type: 'jump' });
  }

  /** G pressed: takes or lets go at once; with only a thing to put down, it may charge a throw first (MAINS-8). */
  function pressGrip() {
    const held = world.throwable;
    if (held && !world.gripTarget && !world.dragged && cinematicLock() === 'none') tossing ??= { entity: held.id, button: false, ticks: 0 };
    else queue.push({ type: 'grip' });
  }
  const tossPower = () => tossing && (tossing.power ?? throwPower(tossing.ticks / 30) ?? (tossing.button ? 0 : undefined));
  function releaseGrip() {
    if (!tossing) return;
    const { entity } = tossing, power = tossPower();
    tossing = undefined;
    queue.push(power === undefined ? { type: 'grip', entity } : { type: 'throw', entity, power });
    wake();
  }

  function photoTarget() {
    const { eye, direction } = robotSight(world, look());
    return firstPhotoSurface(world, eye, direction)?.entity;
  }

  /** R-01's start sounds (lot ROBOT-2): what was last heard of the capsule and the robot's mode. */
  let capsuleSeen: 'closed' | 'opening' | 'open' | undefined = 'closed';
  let unfoldSeen: RobotModeId | undefined;
  let readyHeard = false;
  let startReady = false;
  const startHeard: string[] = [];
  function startSound(event: 'capsule-open' | 'robot-unfold' | 'robot-ready') {
    startHeard.push(event);
    // Read by the tests: the start's sounds in their order.
    expose('startSounds', startHeard.join(' '));
    if (sounds.play(resolvedActionSound(world.room, event))) expose('soundCues', `${sounds.played}:${sounds.lastCue}`);
  }
  /** The start capsule was asked to open by itself (lot BUGS-1): once per level. */
  let capsuleAutoOpened = false;
  /** Last frame the start capsule opened under the boot (ms). */
  let bootOpenedAt: number | undefined;
  /**
   * Under R-01's boot (greg, 2026-12-20 and 22): the start capsule starts opening early enough to end
   * its move in the game's picture: half-way up as the green line splits for a capsule open only at the
   * front (R-01's eyes see it rise out of their view, greg 2026-12-22), as the boot ends for one that opens whole (seen from
   * outside). A door slower than that is already on its way, in the black. Its lamp then lights up.
   */
  function openCapsuleUnderBoot(now: number) {
    const start = world.capsules.start;
    if (start?.mechanism?.type !== 'capsule') return;
    let ends = eyesBoot?.endsAt;
    const reveals = eyesBoot?.revealsAt;
    if (ends === undefined || reveals === undefined) return;
    // Never past the boot's end: the way is open once R-01 is free.
    if (start.mechanism.opening === 'facade') ends = Math.min(ends, reveals + start.mechanism.openSeconds * 500);
    const late = start.mechanism.openSeconds - (ends - now) / 1000;
    const begin = !capsuleAutoOpened && world.capsules.starting === 'closed' && late >= 0;
    if (begin) {
      capsuleAutoOpened = true;
      // Read by the tests: the start capsule was opened without the player, under the boot.
      expose('capsuleAutoOpen', 'true');
      expose('capsuleUnderBoot', 'true');
      capsuleSeen = 'opening';
      startSound('capsule-open');
    }
    else if (world.capsules.starting === 'closed') return;
    const seconds = begin ? late : bootOpenedAt === undefined ? 0 : Math.max(0, now - bootOpenedAt) / 1000;
    bootOpenedAt = now;
    // The last frames of the boot may come a little early: the rest is done at the first tick.
    world.openStartUnderBoot(seconds, begin);
    // Read by the tests: the door's run (0 to 1) and its lamp's power as the picture arrives.
    expose('capsuleStart', `${world.capsules.state(start.id)!.progress.toFixed(2)}:${world.capsules.lamp(start.id).toFixed(2)}`);
  }
  // SONS-7: the angular speed of the head's two servos (turning, looking up or down) this tick.
  const servoRates: [number, number] = [0, 0];
  const servoSweep = new ServoSweep();
  let servoAxes = servoSweep.step([0, 0], 0);
  let mechanicalCount = 0;
  function playRobotMechanic(sound: Parameters<typeof sounds.robotMechanic>[0], rate?: number) {
    const played = sounds.robotMechanic(sound, rate);
    if (played) expose('robotMechanics', `${++mechanicalCount}:${sound}`);
    return played;
  }
  function tickSimulation(seconds: number) {
    sounds.prepareRobotMechanics();
    const beforeMode = world.body.mode;
    const beforeNeck = world.body.head;
    const beforeAim = [...world.body.aim];
    // The start capsule opens by itself at the first tick the level plays, the robot's boot over
    // (lot BUGS-1, greg 2026-12-16): no click to wait for, its door ends its move in the game's view.
    if (!capsuleAutoOpened && world.capsules.starting === 'closed') {
      capsuleAutoOpened = true;
      queue.push({ type: 'capsule-start' });
      // Read by the tests: the start capsule was opened without the player.
      expose('capsuleAutoOpen', 'true');
    }
    const held = (...keys: string[]) => Number(keys.some(key => pressed.has(key)));
    const x = held('d', 'arrowright') - held('q', 'arrowleft');
    const z = held('s', 'arrowdown') - held('z', 'arrowup');
    const throttle = clamp(touchDrive[0] - z, -1, 1);
    const steering = clamp(touchDrive[1] + x, -1, 1);
    if (charging) charging.ticks++;
    if (tossing && world.heldObjects.some(thing => thing.id === tossing!.entity)) tossing.ticks++;
    else tossing = undefined;
    const actions = queue.splice(0);
    // At a terminal the head looks at its screen; otherwise, in third person, where the camera
    // looks (yaw; up when the camera looks up).
    if (terminalAim) {
      aimGoal[0] = terminalAim[0];
      aimGoal[1] = terminalAim[1];
      aimGoal[2] = 0;
    } else if (!firstPerson && !editorCamera()) {
      // Humanoid, the camera past the head's limits (it turns all the way round): the head comes
      // back straight, slowly (greg, 2026-12-15).
      const away = Math.abs(orbit.yaw);
      const back = world.body.mode === 'humanoid' && (headBack ? away > AIM.yaw - HEAD_BACK_MARGIN : away > AIM.yaw);
      if (back !== headBack) headEase = true;
      headBack = back;
      aimGoal[0] = headBack ? 0 : clamp(orbit.yaw, -AIM.yaw, AIM.yaw);
      // Up and down too (JOUEUR-1, greg 2026-12-16): the camera raised above its rest height looks
      // down, so do the head and its lamp; lowered (then tilted), they look up. The mode bounds it.
      // Not while the camera frames a control (it looks over the head on purpose).
      aimGoal[1] = clamp(REST_AIM[1] - (focus ? 0 : orbit.pitch - REST_ORBIT_PITCH) + (orbit.tilt ?? 0), -AIM.pitch, AIM.pitch);
    } else if (firstPerson && (aimGoal[0] || aimGoal[2]) && performance.now() / 1000 - lastInputAt > HEAD_RECENTER) {
      // The head turns back straight by itself when the player has let it be (greg, answer 342).
      aimGoal[0] = 0;
      aimGoal[2] = 0;
    }
    if (headRising) {
      aimGoal[1] = aimSmooth[1] = world.body.aim[1];
      headRising = world.raisingHead;
    }
    const damping = 1 - Math.exp(-18 * seconds);
    const slow = 1 - Math.exp(-HEAD_BACK_RATE * seconds);
    // Out of third person (robot view, terminal, editor camera): the head obeys its own goal again.
    if (firstPerson || terminalAim || editorCamera() || world.body.mode !== 'humanoid') headBack = headEase = false;
    const easing = headBack || headEase;
    aimSmooth = aimSmooth.map((value, axis) => value + (aimGoal[axis]! - value) * (axis === 0 && easing ? slow : damping)) as [number, number, number];
    if (headEase && Math.abs(aimGoal[0] - aimSmooth[0]) < 0.02) headEase = false;
    const aim = clampAimFor(world.body.mode, aimSmooth);
    if (aim.some((value, axis) => value !== world.body.aim[axis])) actions.push({ type: 'aim', yaw: aim[0], pitch: aim[1], roll: aim[2] });
    if (laser) {
      if (cinematicLock() !== 'none' || terminalUi?.busy || world.body.empty || !world.can('laser')) laser.cancel();
      const out = laser.open > 0;
      laser.tick();
      if (out !== laser.open > 0) presentActivity();
    }
    const immediate = applied.splice(0);
    // A cinematic that locks the controls: the keys drive nothing (the world refuses them too).
    // Maj held (or the boost button held by touch): the motor's boost (lot ROBOT), recorded with the drive.
    const boost = held('shift') || touchBoost;
    const drive = options.autopilot?.(tickIndex) ?? (cinematicLock() === 'none' && !terminalUi?.busy ? (boost ? [throttle, steering, firstPerson ? 2 : 1] as const : [throttle, steering] as const) : [0, 0] as const);
    driven = drive[0] !== 0 || drive[1] !== 0;
    if (using) {
      if (using.ticks === using.at) using.gesture?.();
      if (--using.ticks <= 0) {
        actions.push(using.action);
        using = undefined;
        if (winds && !winds.held) letWind();
      }
    }
    // The hand goes round as long as the crank does.
    const wound = world.wound && entityById.get(world.wound);
    if (wound) view.operate(world, wound, 'wind');
    const hauled = world.dragged, strayed = world.strayed;
    simulateTick(world, { drive, actions }, (action, result) => {
      for (const listener of actionListeners) listener(action, result);
      focusPanel.result(action, result);
      if (action.type === 'mode' && result === false) {
        const why = world.modeRefusal(action.mode);
        if (why) capabilityNotice = ` · ${robotModeRefusal(action.mode, why)}`;
      }
      if (action.type === 'jump' && result === false && (world.heavyObject || world.dragged)) capabilityNotice = world.dragged ? ` · Saut : lâchez d’abord ce que R-01 traîne (${keyCap('G')})` : ' · Saut : l’objet porté est trop lourd';
      else if (action.type === 'jump' && result === false && world.can('jump') && !world.airborne) capabilityNotice = ' · Saut : pas la place, c’est trop bas au-dessus de R-01';
      if (action.type === 'arms' || (action.type === 'rotate-grip' && result === false)) {
        const why = result === false && (action.type === 'arms' || world.heldObject || world.dragged) ? world.armsRefusal() : undefined;
        gripNotice = why === 'held' ? ` · Bras : posez d’abord l’objet (${keyCap('G')})`
          : why === 'space' ? ' · Bras : pas la place de se redresser ici'
            : why === 'battery' ? ' · Bras : batterie trop faible, R-01 reste replié' : '';
      }
      // The photo taken becomes the last one only if World accepted it (battery, order of actions).
      if (action.type === 'photo') photo.settle(action.content, result === true);
      // World recorded or undid a photo (logic): the pixels follow, and the campaign saves them.
      const disk = projector.activeDisk;
      if (action.type === 'memorize' && result === true && disk) {
        const record = photo.memorize(world.photoDiskKey(disk), projector.disks.get(disk)!.content);
        if (record) options.onPhotoDisk?.(record);
      }
      if (action.type === 'photo-undo' && result === true) {
        const record = photo.undo(action.slot, disk ? world.photoDiskKey(disk) : undefined);
        if (record) options.onPhotoDisk?.(record);
      }
      const acted = 'entity' in action && action.entity !== undefined ? entityById.get(action.entity) : undefined;
      const soundEvent = actionSoundEvent(action, result, acted);
      // Leave custom or explicitly muted jumps alone. The older built-in cue is the decoding fallback.
      const mechanicalJump = action.type === 'jump' && result === true && !world.room.settings?.actionSounds?.jump
        && playRobotMechanic('jump', 0.96 + 0.20 * (action.power ?? 0));
      if (!mechanicalJump && soundEvent && sounds.play(resolvedActionSound(world.room, soundEvent))) expose('soundCues', `${sounds.played}:${sounds.lastCue}`);
      react(reactionForAction(action, result, acted?.mechanism?.type));
      // A refusal for want of a capability explains itself; any action that works clears it.
      const needs: CapabilityId | undefined = action.type === 'lamp' ? 'lamp' : action.type === 'laser' ? 'laser' : action.type === 'jump' ? 'jump'
        : action.type === 'grip' || action.type === 'rotate-grip' || (action.type === 'arms' && !world.arms) ? 'gripper' : action.type === 'photo' ? 'camera'
          : action.type === 'memorize' || (action.type === 'photo-undo' && action.slot === 'memory') ? 'photoMemory'
            : action.type === 'projector' ? (!world.can('projector') ? 'projector' : action.slot === 'memory' || action.disk ? 'photoMemory' : undefined)
              : undefined;
      if (needs && (result === false || result === 'blocked') && !world.can(needs)) allowed(needs);
      else if (result === true || result === 'picked' || result === 'placed' || result === 'thrown' || result === 'accepted') capabilityNotice = '';
      if (action.type === 'lamp-power' && result === true) {
        capabilityNotice = action.power === BOOST_LAMP_POWER ? ` · Lampe boost (${lampPower(action.power).range} m, 10 s au plus)` : ` · Lampe normale (${lampPower(action.power).range} m)`;
      }
      if ((action.type === 'lamp' || action.type === 'lamp-power') && result === false && world.body.overheated) capabilityNotice = OVERHEAT_NOTICE;
      if (action.type === 'operate' && action.on && result === false) capabilityNotice = ` · En butée : ${keyCap(action.back ? 'E' : 'T')} dans l’autre sens`;
      if (action.type === 'laser' && result === 'behind') capabilityNotice = ' · Tir laser : la cible est dans le dos de R-01';
      if (action.type === 'grip') {
        gripNotice = result === 'blocked' && !world.can('gripper') ? ''
          : result === 'stowed' ? ' · Bras rangés : R pour les sortir'
          : result === 'blocked' ? ' · Pince : emplacement bloqué'
          : result === 'heavy' ? ` · Pince : trop lourd ${world.body.mode === 'humanoid' ? 'pour R-01' : 'dans cette forme'}`
          : result === 'empty' ? ' · Pince : aucun objet à portée devant le robot'
            : result === 'placed' ? (hauled && !world.dragged ? ' · Objet lâché' : ' · Objet posé') : '';
      } else if (action.type === 'throw') {
        gripNotice = result === 'thrown' ? '' : result === 'heavy' ? ' · Lancer : trop lourd pour R-01' : ' · Lancer : pas la place devant R-01';
      } else if (action.type === 'rotate-grip' && result) gripNotice = '';
    });
    if (world.strayed && world.strayed !== strayed) gripNotice = ` · ${world.strayed.label} : hors d’atteinte, l’objet est revenu où il était`;
    trailSpin(seconds);
    const poseSound = robotPoseSound(beforeMode, world.body.mode, world.body.head - beforeNeck);
    if (poseSound) playRobotMechanic(poseSound);
    // SONS-7: the synthesised servo replaces the recorded turn (a change of mode keeps its own recording).
    for (const axis of [0, 1] as const) {
      servoRates[axis] = beforeMode !== world.body.mode ? 0 : axisRate(world.body.aim[axis] - beforeAim[axis]!, seconds);
    }
    // SONS-7b/7d: slow, sparse soft knocks; fast, a quick louder train; a long sweep quicker still.
    servoAxes = servoSweep.step(servoRates, seconds);
    // Sounds and moods the animations asked for during this tick (presentation only).
    const animation = world.animation;
    if (animation?.cues.length) {
      for (const cue of animation.cues) {
        if (cue.type === 'react') react(cue.mood);
        else if (cue.type === 'gesture') gesture(cue.gesture);
        else if (sounds.play(cue.cue)) expose('soundCues', `${sounds.played}:${sounds.lastCue}`);
      }
    }
    // The folded head (ADR 0150) or a front-opening start capsule hold the robot view; once none
    // does, the view of before comes back. A duct holds it through the folded head only (lot
    // BUGS-1, greg 2026-12-16): R-01 standing that brushes a duct's volume from a room keeps its view.
    const hold = ROBOT_MODES[world.body.mode].folded || world.capsuleView;
    if (hold && heldView === undefined) {
      // Out of a front-opening start capsule (CX-2, réponse 500): R-01 folded stays in its eyes (the
      // folded head holds the view); once it stands up again, the view of before comes back.
      heldView = firstPerson;
      setFirstPerson(true);
    } else if (!hold && heldView !== undefined) {
      const back = heldView;
      heldView = undefined;
      setFirstPerson(back);
    }
    if (world.body.mode !== (aimMode ??= world.body.mode)) {
      // A new mode: the head goal keeps within its limits (compact: straight ahead, no lean).
      aimMode = world.body.mode;
      const range = aimRange(aimMode);
      aimGoal.splice(0, 3, clamp(aimGoal[0], ...range.yaw), clamp(aimGoal[1], ...range.pitch), clamp(aimGoal[2], ...range.roll));
      if (!editorCamera()) orbit = { ...orbit, yaw: orbitYaw(orbit.yaw) };
    }
    // Sounds the reactions asked for (docs/45), heard the same way.
    for (const cue of world.reactionCues) if (sounds.play(cue)) expose('soundCues', `${sounds.played}:${sounds.lastCue}`);
    // Actions already applied between ticks are logged first: replay applies them at tick start.
    const logged = [...immediate, ...actions];
    if (logged.length || drive[0] || drive[1]) {
      if (log.length < LOG_LIMIT) log.push({ tick: tickIndex, ...(drive[0] || drive[1] ? { drive } : {}), ...(logged.length ? { actions: logged } : {}) });
      else logTruncated = true;
    }
    const walked = world.takeWalkedExit();
    if (walked) leave(walked.id);
    presentLift();
    // A reaction may unlock or lock a mode while R-01 keeps its own (ADR 0255).
    presentMode();
    presentArms();
    tickIndex++;
  }

  /**
   * Light sets worth compiling ahead in this room: the lamp unless the level forbids it.
   */
  function warmPlan() {
    // The projector's variants only where a photo puzzle needs it (elsewhere P compiles its own on
    // first use), its images in mirrors only where an optic can form one (docs/32 § 9, N1).
    const needs = levelNeeds({ entities: [...world.room.entities, ...world.bodies], floorPlan: world.room.floorPlan });
    const projector = needs.photo && world.capability('projector') !== 'off';
    // Fixed projectors light the same pool of spots, whatever the robot may do.
    const fixed = world.room.entities.filter(entity => entity.mechanism?.type === 'photo-projector').length;
    const sources = (projector ? 1 : 0) + fixed;
    return {
      lamp: world.capability('lamp') !== 'off',
      spots: sources ? Math.min(PHOTO_LIMITS.reflections + 1, sources + (needs.opticImages ? PHOTO_LIMITS.reflections : 0)) : 0,
    };
  }
  function readyToSimulate() {
    return firstPlayableMs !== undefined && !warming && !held && !unavailable && !awaitingRestore && !document.hidden;
  }

  /**
   * Moods follow the page clock. They play in third person only (in the robot view its body is
   * hidden: no frame is spent on it), and pause with the game. Any input ends the waiting.
   */
  function updateMood() {
    const now = seconds();
    if (mood.settings.reduced !== reducedAnimations()) mood.settings = { ...mood.settings, reduced: reducedAnimations() };
    const bumped = world.bumps === bumpsSeen ? undefined : world.bumpedBackward ? 'rear' as const : 'front' as const;
    bumpsSeen = world.bumps;
    if (!booted && readyToSimulate()) {
      booted = true;
      // Started in a capsule open only at the front, seen through R-01's eyes: they boot (CX-2).
      if (eyesBoot) {
        // The robot view is held from the first instant (the tick would hold it, but the robot is held).
        if (heldView === undefined) { heldView = firstPerson; setFirstPerson(true); }
        eyesBoot.start();
      }
      else if (moods && !firstPerson && !paused) mood.boot(now);
    }
    // RIG-16: dizzy from turning round, in its own eyes too; never in a scene that drives it.
    if (!moods || mood.settings.reduced || !readyToSimulate() || world.body.empty || world.animation?.locked) dizzy?.reset();
    else if (!paused) {
      if (world.spotBoost && !dizzyAsked) {
        dizzyAsked = true;
        Promise.all([import('../runtime/robot-dizzy'), import('../audio/dizzy-birds')]).then(([part, song]) => {
          dizzy = new part.Dizziness();
          birds = song.dizzySettings;
        }, () => undefined);
      }
      dizzy?.update(world.motion, now, world.spotBoost);
    }
    if (!moods || firstPerson || paused || !readyToSimulate()) {
      mood.input(now);
      moodPose = undefined;
      shade = undefined;
      feel.reset();
      return;
    }
    // The edge is only looked for when the waiting moods may play (a few bodies, twice).
    const edge = mood.waiting(now) && !world.airborne && world.dropAhead() > EDGE_DROP;
    mood.update({ now, edge, airborne: world.airborne, height: world.player[1], empty: world.body.empty, bumped, straining: world.straining, riding: world.riding,
      perched: !edge && !world.airborne && world.player[1] > PERCHED_HEIGHT, listening: listening(),
      low: world.room.battery !== undefined && world.body.level < LOW_BATTERY, incline: inclineOf(world.groundPitch()) });
    // T10: driving from a lit place into the dark, lamp off; the neck pulls in, the head sweeps.
    const [x, , z] = world.player;
    if (!shade || shade.lamp !== world.body.lamp || Math.hypot(x - shade.x, z - shade.z) >= DARK_STEP) {
      const dark = world.inDark();
      if (dark && shade?.lamp === world.body.lamp && !shade.dark) react('dark');
      shade = { x, z, lamp: world.body.lamp, dark };
    }
    // B1: standing still, an object within reach seen for the first time; the head turns to it.
    if (!world.moving && mood.current === undefined) {
      const { target } = targets();
      if (target && !noticed.has(target.id)) {
        noticed.add(target.id);
        react('notice', sight(target).towards);
      }
    }
    // Sounds of a gesture's keys as the gesture reaches them (docs/36 § 12.6): a gesture cut short
    // by another mood hears no more.
    const playing = mood.gesture;
    if (playing?.play.sounds) {
      if (gestureHeard?.start !== playing.start) gestureHeard = { start: playing.start, at: -1 };
      const at = Math.min(now - playing.start, playing.play.seconds);
      for (const { cue, volume } of playing.play.sounds(gestureHeard.at, at)) if (sounds.play(cue, performance.now(), volume)) {
        expose('soundCues', `${sounds.played}:${sounds.lastCue}`);
        expose('soundVolume', String(Math.round(sounds.lastVolume * 100)));
      }
      gestureHeard.at = at;
    } else gestureHeard = undefined;
    // Lamp or projector on: the head and the neck follow the aim exactly (the beam starts there).
    // Losing its balance at an edge, or its grip in a skid: the existing expressions say it, once each time.
    const teetering = world.motion.teeter > 0.25;
    if (teetering && !teetered) react('fear');
    teetered = teetering;
    const skidding = world.motion.sliding && !world.airborne && Math.abs(world.motion.lateral) > 0.35;
    if (skidding && !skidded) react('surprise');
    skidded = skidding;
    // Out of control after a boost too hard (lot ROBOT): a spin or a stumble frightens it, once.
    if (world.motion.lost && !lostControl) react('fear');
    lostControl = world.motion.lost;
    // The drive's own reactions on top (lean, sway, teeter, shake), not under « animations réduites ».
    const driven = mood.settings.reduced || world.body.empty ? (feel.reset(), undefined)
      : feel.update(world.motion, { now, airborne: world.airborne, heading: world.heading, lean: ROBOT_MODES[world.body.mode].drive.lean });
    const upright = withFeel(mood.pose(now, world.body.aim[0]), driven);
    const pose = dizzy?.pose(upright) ?? upright;
    moodPose = world.body.lamp || projector.on ? bodyOnly(pose) : pose;
  }

  // What the loop last wrote in the page, kept here rather than read back at every pass.
  let gaugeHidden: boolean | undefined;
  let statusShown: string | undefined;

  function loop(time: number) {
    // The loading card (or the start screen) is painted once before the first frame, whose shader
    // compilation blocks the page: shown and hidden inside one frozen task, it never appeared
    // (docs/32 § 6, C1).
    // Then its shader programs are compiled without drawing (C3), the frames going on meanwhile.
    if (firstPlayableMs === undefined && firstFrame !== 'compiling' && bootPacing() && performance.now() < paceUntil) {
      run();
      return;
    }
    if (firstFrame !== 'draw') {
      if (firstFrame === 'paint') {
        firstFrame = 'compile';
        // The room was just built (a freeze): a breath before its shaders compile.
        paceUntil = performance.now() + BOOT_BREATH_MS;
      } else if (firstFrame === 'compile' && bootPacing() && view.buildPendingEnvironment()) {
        // Its reflections filtered by the graphics process (a freeze): another breath, then the shaders.
        paceUntil = performance.now() + BOOT_BREATH_MS;
      } else if (firstFrame === 'compile') {
        firstFrame = 'compiling';
        reportBoot(host, { state: 'loading', text: 'Préparation des shaders…' });
        const fov = firstPerson ? lensAngle() : binoculars ? zoom : 60;
        void view.precompile(world, seen(orbit), fov, scale, clock.ticks, world.body.lamp, look())
          .catch(() => undefined)
          .then(() => {
            if (signal.aborted) return;
            firstFrame = 'draw';
            // Compiled (often a freeze of its own): a breath before the first draw.
            paceUntil = performance.now() + BOOT_BREATH_MS;
          });
      }
      run();
      return;
    }
    // The shaders finish behind the loading screen: a frame drawn meanwhile would only slow them.
    if (warming) {
      run();
      return;
    }
    if (previewTick) previewClock.advance(time, rate, previewTick);
    if (eyesBoot?.holding && !paused) openCapsuleUnderBoot(time);
    else bootOpenedAt = undefined;
    const running = !paused && !gameHold && !eyesBoot?.holding && readyToSimulate();
    const render = clock.advance(time, rate, tickSimulation, running);
    // The tracks on the floor (MS-4): its preset's noise, as loud as the robot is fast; none
    // paused, in the air, or walking on legs (the humanoid has no tracks).
    const rolling = running && world.body.mode !== 'humanoid' ? world.groundEntity : undefined;
    const rollKind = rolling ? rollOf((coverAt(covers, ...world.player) ?? rolling).surface?.material) : undefined;
    const pace = Math.hypot(world.motion.forward, world.motion.lateral);
    // A9: up a slope the noise goes lower, down it higher (the height gained per metre driven).
    const travelled = Math.hypot(world.player[0] - rollFrom[0], world.player[2] - rollFrom[2]);
    if (travelled > 0.02) {
      climb += (Math.max(-1, Math.min(1, (world.player[1] - rollFrom[1]) / travelled * 2)) - climb) * 0.5;
      rollFrom[0] = world.player[0]; rollFrom[1] = world.player[1]; rollFrom[2] = world.player[2];
    } else if (pace < 0.05) climb = 0;
    sounds.roll(rollKind, pace, climb, rollKind && familySound(world.room, rollKind, 'roll'));
    // A crate pushed, dragged or gliding rubs on the floor under it (docs/228), heard from where it is.
    const rubbing = running ? world.rubbing : undefined;
    const rubbedAt = rubbing && world.position(rubbing.block);
    const rubbed = rubbedAt && entityFamily(coverAt(covers, rubbedAt[0], rubbedAt[1] - rubbing.block.size[1] / 2, rubbedAt[2]) ?? rubbing.floor);
    const rub = rubbed && familySound(world.room, rubbed, 'push');
    if (!rubbing || rub === 'silent') sounds.scrape(undefined);
    else {
      const { gain, muffled } = soundPath(rubbing.block.soundReach === undefined ? { ...rubbing.block, soundReach: KNOCK_REACH } : rubbing.block, world.player, audioBarriers, openForAudio, rubbedAt);
      sounds.scrape(muffled ? undefined : rubbed, rubbing.speed, gain, rub);
    }
    expose('scraping', sounds.scrapingKind ?? 'none');
    expose('scrapingSound', sounds.scrapingSound ?? 'none');
    // SONS-1 (note 59): the electric motors of the two tracks, heard before the rub on the floor.
    const tracked = running && world.body.mode !== 'humanoid';
    const [leftTrack, rightTrack] = tracked ? trackSpeeds(world.motion.wheel, world.motion.turn) : [0, 0];
    sounds.motors(leftTrack, rightTrack, tracked && world.motion.boost);
    sounds.servos(running ? servoAxes : []);
    expose('servos', `${Math.round(sounds.servoTicks[0])},${Math.round(sounds.servoTicks[1])}`);
    if (sounds.robotMechanicsReady) expose('robotMechanicsReady', 'true');
    expose('motors', `${sounds.motorGains[0].toFixed(2)},${sounds.motorGains[1].toFixed(2)}`);
    expose('rolling', sounds.rollingKind ?? 'none');
    expose('rollingSound', sounds.rollingSound ?? 'none');
    expose('rollClimb', climb.toFixed(2));
    // A9: a shock knocks like what it met (its family, or the level's sound for that family).
    // Real falls and fierce shocks only (greg, 2026-12-28): R-01's tin body adds a cartoon effect, a new one each time.
    const shock = (entity: Entity | undefined, strength: number, label: 'knock' | 'landing', fierce: boolean) => {
      const family = entityFamily(entity);
      // The robot's own sound in Sons (2026-12-17) first, then the level's sound for the family met.
      const assigned = world.room.settings?.actionSounds?.[label === 'knock' ? 'bump' : 'landing'];
      if (assigned === 'silent') return;
      // SONS-2: an object's own choc comes before its family's (« silent »: at most the robot's gag).
      const object = objectImpact(entity);
      const own = assigned && assigned !== 'thud' ? assigned : object === 'silent' ? undefined : object ?? familySound(world.room, family, 'impact');
      const now = performance.now();
      const turn = fierce ? gagTurn++ : undefined;
      const gag = () => turn !== undefined && sounds.play('thud', now, 1, gagSettings(turn, strength), false, { source: 'r01-gag' });
      const played = own ? sounds.play(own, now, strength) && (gag(), true)
        : object === 'silent' ? gag()
        : sounds.play('thud', now, 1, bumpSettings(family, turn, strength));
      if (played) expose(label, `${label === 'knock' ? world.bumps : world.landings}:${family}${own ? `:${own}` : ''}`);
    };
    // RIG-16: very dizzy, birds sing round its head, unless the author silenced its shocks.
    if (running && dizzy && birds && dizzy.birds !== birdsHeard) {
      birdsHeard = dizzy.birds;
      if (world.room.settings?.actionSounds?.bump !== 'silent') sounds.play('thud', performance.now(), 1, birds());
      expose('dizzy', String(birdsHeard));
    }
    // ROBOT-2 (note 47): R-01's start heard: the capsule opens, R-01 unfolds, then is ready.
    if (running && world.capsules.start && !startReady) {
      const phase = world.capsules.starting;
      if (phase === 'opening' && capsuleSeen === 'closed') startSound('capsule-open');
      capsuleSeen = phase;
      if (world.body.mode !== unfoldSeen) {
        if (unfoldSeen !== undefined && !phase) startSound('robot-unfold');
        unfoldSeen = world.body.mode;
      }
      if (introLeftAt !== undefined && !readyHeard) {
        readyHeard = true;
        startSound('robot-ready');
      }
      if (introLeftAt !== undefined && performance.now() - introLeftAt > CAPSULE_GLIDE_WINDOW) startReady = true;
    }
    if (world.bumps !== knocksSeen) {
      knocksSeen = world.bumps;
      if (running) shock(world.bumpedEntity, world.bumpStrength, 'knock', world.bumpFierce);
    }
    if (world.landings !== landingsSeen) {
      landingsSeen = world.landings;
      if (running && !options.autopilot) shock(world.landedEntity, Math.min(1, 0.5 + world.landingSpeed / LANDING_FULL_SPEED / 2), 'landing', world.landingSpeed >= FALL_GAG_SPEED);
    }
    // A9: crates that landed or hit a wall knock with their own material, where they are.
    if (world.blockKnocks.length) {
      for (const { block, speed } of world.blockKnocks) {
        if (!running || options.editable || options.autopilot) break;
        const family = entityFamily(block);
        const object = objectImpact(block);
        if (object === 'silent') continue;
        const own = object ?? familySound(world.room, family, 'impact');
        const strength = Math.min(1, speed / KNOCK_FULL_SPEED);
        const source = block.soundReach === undefined ? { ...block, soundReach: KNOCK_REACH } : block;
        const { gain, muffled } = soundPath(source, world.player, audioBarriers, openForAudio, world.position(block));
        const loud = gain * strength;
        if (loud > KNOCK_QUIET && (own ? sounds.play(own, performance.now(), loud, undefined, muffled, { source: block.id }) : sounds.play('thud', performance.now(), 1, knockSettings(family, loud), muffled, { source: block.id }))) {
          blockKnocksHeard++;
          expose('blockKnock', `${blockKnocksHeard}:${block.id}:${family}`);
        }
      }
      world.blockKnocks.length = 0;
    }
    // CLERK-1: a counter receives R-01, stamps its file or turns it down.
    if (world.clerkCues.length) {
      for (const { entity: id, event } of world.clerkCues) {
        const clerk = entityById.get(id);
        if (!running || !clerk || options.editable || options.autopilot) continue;
        const cue = CLERK_SOUNDS[event];
        const { gain, muffled } = soundPath(clerk, world.player, audioBarriers, openForAudio, clerk.position);
        if (gain > 0 && sounds.play(resolveCue(cue, clerk.soundCues?.[cue]), undefined, gain, undefined, muffled, { source: id })) expose('soundCues', `${sounds.played}:${sounds.lastCue}`);
      }
      world.clerkCues.length = 0;
    }
    // Z-PET-1: a gesture and what it says; a sound put in the place of its voice or of its motors plays instead.
    if (world.zPetCues.length) {
      for (const { entity: id, gesture } of world.zPetCues) {
        const pet = entityById.get(id);
        if (!pet || !isZPet(pet) || options.editable || options.autopilot) continue;
        const { gain, muffled } = soundPath(pet, world.player, audioBarriers, openForAudio, world.position(pet));
        if (!gesture || !running || !petVoice || gain <= 0) { sounds.clip(id); continue; }
        const { voice, motors } = Z_PET_SOUNDS, own = (cue: typeof voice | typeof motors) => pet.soundCues?.[cue] === undefined || pet.soundCues[cue] === cue;
        const { pitch, pace, grain } = pet.mechanism;
        if (sounds.clip(id, petVoice.zPetSamples(gesture, { pitch, pace, grain }, { voice: own(voice), motors: own(motors) }), petVoice.Z_PET_RATE, gain, muffled)) expose('zPetSaid', `${id}:${gesture}`);
        for (const cue of [voice, motors]) if (!own(cue) && sounds.play(resolveCue(cue, pet.soundCues?.[cue]), undefined, gain, undefined, muffled, { source: id })) expose('soundCues', `${sounds.played}:${sounds.lastCue}`);
      }
      world.zPetCues.length = 0;
    }
    // SLIME-2: a slime sees R-01, touches it or is back home; its own sounds (« Sons ») replace these.
    if (world.slimeCues.length) {
      for (const { entity: id, event } of world.slimeCues) {
        const slime = entityById.get(id);
        if (!running || !slime || event === 'loses' || event === 'hits' || options.editable || options.autopilot) continue;
        const cue = SLIME_SOUNDS[event];
        const { gain, muffled } = soundPath(slime, world.player, audioBarriers, openForAudio, world.position(slime));
        if (gain > 0 && sounds.play(resolveCue(cue, slime.soundCues?.[cue]), undefined, gain, undefined, muffled, { source: id })) expose('soundCues', `${sounds.played}:${sounds.lastCue}`);
      }
      world.slimeCues.length = 0;
    }
    if (musicSources.length && time - musicAt > 200) {
      musicAt = time;
      followMusic(running && !options.editable && !options.autopilot);
    }
    if ((loopSources.length || belts.length) && time - loopsAt > 200) {
      loopsAt = time;
      const hearing = running && !options.editable && !options.autopilot;
      if (hearing) hearingLoops.update(world.player);
      if (hearing) loopSources.forEach((entity, index) => {
        const gain = hearingLoops.gains[index]!;
        const muffled = hearingLoops.muffled[index] === 1;
        const level = loopLevels[index]!;
        const belt = entity.mechanism?.type === 'conveyor' ? Math.abs(world.beltSpeed(entity.id)) : -1;
        // A machine's run phase sounds while it runs: a conveyor while its belt moves (its pitch
        // following the speed), another mechanism while it is on.
        // A conveyor sounds while its belt moves (SONS-1: its synthesised hum too, never when stopped).
        const running = belt >= 0 ? belt > 0.05 : !level.sound || world.active(entity.id);
        const pace = belt > 0 && entity.mechanism?.type === 'conveyor' ? Math.min(1, belt / Math.max(0.1, Math.abs(entity.mechanism.speed))) : 1;
        level.gain = running ? gain * (entity.soundLoop?.gain ?? 1) * (level.sound ? 1 : 0.6 + 0.4 * pace) : 0;
        level.rate = belt > 0 ? 0.6 + 0.4 * pace : 1;
        level.muffled = muffled;
      });
      if (hearing) for (const entity of belts) {
        const running = Math.abs(world.beltSpeed(entity.id)) > 0.05;
        if (running !== beltRunning.get(entity.id)) { beltRunning.set(entity.id, running); machinePhase(entity, running); }
      }
      sounds.loops(hearing ? loopLevels : []);
      expose('soundLoops', Object.entries(sounds.loopGains).map(([id, gain]) => `${id}:${gain.toFixed(2)}`).join(' '));
    }
    if (render) {
      const begin = performance.now();
      updateMood();
      view.steadyIndicators = reducedAnimations();
      view.comic = comicMode();
      // Animated values of this instant, before deciding whether a picture is due: the view's
      // revision moves only when one really changed.
      const drawn = liveWorld?.() ?? world;
      if (drawn.animation) drawn.animation.calm = reducedAnimations();
      view.animate(drawn);
      updatePivot();
      const cinematic = cinematicCamera();
      // A wider lens in third person: the camera is close to a 38 cm robot in a human-sized room.
      const fov = firstPerson ? lensAngle() : binoculars ? zoom : terminalFov ?? 60;
      // Same world, camera and view state as the last frame: the image would be identical.
      const signature = continuous ? '' : [
        drawn.revision, view.revision, view.consoleKey(drawn), view.blinkKey(drawn), view.settling || view.robotBusy ? performance.now() : 0, view.vestWorn, (orbit.yaw + spinLag).toFixed(4), orbit.pitch.toFixed(4), orbit.distance.toFixed(3), (orbit.tilt ?? 0).toFixed(3), fov, scale, firstPerson, projector.on, photo.revision, photo.projected?.key, projector.keystone.join(','), projector.flip.join(','),
        world.body.aim.join(','), projector.throwRatio, charging?.ticks ?? -1, tossing?.power ?? tossing?.ticks ?? -1, world.flights.length, laser?.open ?? -1, moodPose ? mood.signature(seconds()) : '', feel.active || dizzy?.active ? seconds().toFixed(3) : '',
        cinematic ? `${cinematic.position.join(',')}|${cinematic.target.join(',')}|${cinematic.fov}|${cinematic.roll}` : '',
      ].join('|');
      const draw = continuous || signature !== drawnSignature || capturePending || awaitingRestore || firstPlayableMs === undefined;
      if (draw) {
        gpuTimer?.begin();
        try {
          view.draw(drawn, seen(orbit), fov, scale * resolution.factor, clock.ticks, world.body.lamp, look());
          gpuTimer?.end(drawnFrames);
        } catch (error) {
          unavailable = true;
          suspend();
          reportBoot(host, { state: 'error', text: error instanceof Error ? error.message : String(error) });
          return;
        }
        drawnSignature = signature;
        if (jumpLabels.length || routeHandles.length) placeJumpLabels();
        if (idle) {
          metrics.interrupt();
          resolution.interrupt();
        }
        idle = false;
      } else {
        idle = true;
        skippedFrames++;
      }
      if (firstPlayableMs === undefined && !view.renderer.getContext().isContextLost()) {
        // The robot is on screen and the room playable: from now on the canvas carries its model
        // state (tests and tools wait for `canvas[data-robot-model]` before acting).
        canvas.dataset.robotModel ||= 'loading';
        const hints = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
        firstPlayableMs = performance.now() - loadingStarted;
        selectedLoadingMode = loadingMode();
        constrainedLoading = hints.connection?.saveData === true || (hints.hardwareConcurrency ?? 0) <= 4 ||
          (hints.deviceMemory ?? Infinity) <= 4;
        governor = new LoadingGovernor(selectedLoadingMode, economyLoading(selectedLoadingMode, {
          cores: hints.hardwareConcurrency, memory: hints.deviceMemory,
          saveData: hints.connection?.saveData, firstRenderMs: performance.now() - begin,
        }));
        canvas.dataset.loadingMode = governor.economy ? 'eco' : 'fast';
        // Ready once this first frame is on screen (the next frame callback), then the optional
        // work: background shader warm-up, focused panels (docs/32 § 6, C2).
        const ready = () => {
          if (signal.aborted) return;
          reportBoot(host, { state: 'ready' });
          if (!awaitingRestore) canvas.dataset.robotModel = 'lowpoly';
          const optional = () => {
            browserEvent('enter');
            if (!options.editable && !eyesBoot) view.warmShaders(warmPlan());
            focusPanel.preload();
            loadActionSpots();
            loadTouchControls();
            loadLaserControl();
          };
          if (held) afterRelease = optional;
          else optional();
        };
        // R-01's boot and its capsule last four seconds by the clock: the shaders are finished
        // before them, not under them (docs/196).
        if (eyesBoot) {
          warming = true;
          const text = 'Préparation des lumières…';
          reportBoot(host, { state: 'loading', text });
          void view.warmAhead(warmPlan(), progress => reportBoot(host, { state: 'loading', text, progress }))
            .catch(() => undefined)
            .then(() => {
              if (signal.aborted) return;
              warming = false;
              clock.resetSimulation();
              ready();
            });
        } else requestAnimationFrame(ready);
      }
      if (awaitingRestore && !view.renderer.getContext().isContextLost()) {
        awaitingRestore = false;
        reportBoot(host, { state: 'ready' });
        if (canvas.dataset.robotModel === 'loading') canvas.dataset.robotModel = 'lowpoly';
      }
      if (capturePending && !view.transitioning) {
        capturePending = false;
        // OPTIM-2d: the camera waits for the photo family (there long before the player can shoot).
        if (firstPerson && allowed('camera') && visuals.loaded('photo')) {
          const marker = photoTarget()?.mechanism;
          const shot = visuals.get('photo').capturePhoto(world, view.renderer.getContext(), view.camera, photo, marker?.type === 'photo-clue' ? marker.code : undefined, frameFill);
          captureFailed = !shot;
          if (shot && sounds.play(resolvedActionSound(world.room, 'photo'))) expose('soundCues', `${sounds.played}:${sounds.lastCue}`);
          if (shot) {
            // The logic learns what the photo shows (geometry only); World sets the 1:1 throw.
            queue.push({ type: 'photo', content: shot.content });
            expose('photoImages', shot.content.images.map(image => image.image).join(','));
            expose('photoCode', shot.content.code ?? '');
            expose('photoClues', JSON.stringify(shot.boxes.map(({ id, box }) => ({ id, box: box.map(value => Number(value.toFixed(3))) }))));

          }
        }
      }
      expose('simulationTicks', String(clock.ticks));
      exposeNumbers('robotHeading', () => world.heading.toFixed(3), world.heading);
      exposeNumbers('robotPosition', () => fixed(3, world.player), ...world.player);
      expose('photos', String(photo.revision));
      if (heardClue && performance.now() >= heardClue.until) heardClue = undefined;
      const spoken = world.announcements();
      const lesson = photoLesson.step({ taught: world.capabilities.isTaught('camera'), usable: world.can('camera') && cinematicLock() === 'none' && !terminalUi?.busy, folded: Boolean(ROBOT_MODES[world.body.mode].folded) && world.robotModes.includes('tall'), firstPerson, photos: world.stats.value('photos'), seconds: world.seconds });
      // The buttons the lesson speaks of light up (style.css).
      if ((host.dataset.photoLesson ?? '') !== (lesson ?? '')) { if (lesson) host.dataset.photoLesson = lesson; else delete host.dataset.photoLesson; }
      const announcements = lesson && !spoken.length ? [{ entity: { id: 'photo-lesson', label: 'Appareil photo' }, message: photoLessonText(lesson, touch), tones: '', progress: 0, style: 'lesson' as const }] : spoken.length || !heardClue ? spoken : [{ entity: heardClue.entity, message: heardClue.message, tones: '', progress: 0 }];
      expose('announcement', announcementHud.update(announcements));
      countdownHud.update(world.countdowns());
      ziaUi?.update();
      if (playerHistory) {
        if (world.room.battery !== undefined && world.body.level <= 0) playerHistory.end('battery');
        else if (performance.now() - historyWritten > 1000) { historyWritten = performance.now(); playerHistory.update(); }
      }
      // The pixels shown follow what World projects: the slot and the floppy it reads.
      const activeDisk = projector.activeDisk;
      const diskKey = activeDisk ? world.photoDiskKey(activeDisk) : undefined;
      photo.select(projector.projectedSlot ?? projector.slot, diskKey);
      expose('projectedPhoto', projector.projected && photo.projected ? photo.selected : 'none');
      expose('photoMemory', photo.memory ? 'kept' : activeDisk ? 'ready' : 'none');
      expose('photoDisk', diskKey ?? '');
      // Slot pictures, encoded once per new photo.
      if (photo.revision !== pictures.lastRevision) {
        pictures.lastRevision = photo.revision;
        pictures.last = photo.image ? photo.image.toDataURL('image/jpeg', 0.85) : '';
      }
      if (photo.memory !== pictures.memoryCanvas) {
        pictures.memoryCanvas = photo.memory;
        pictures.memory = photo.memory?.toDataURL('image/jpeg', 0.85) ?? '';
      }
      expose('viewZoom', String(viewZoom));
      expose('robotLamp', world.body.lamp ? 'on' : 'off');
      expose('lampPower', lampPower(world.body.lampPower).id);
      capabilityHud.lampPower({ boost: world.body.boosting, range: lampPower(world.body.boosting ? BOOST_LAMP_POWER : DEFAULT_LAMP_POWER).range,
        heat: world.body.lampHeat / LAMP_HEAT.limit, overheated: world.body.overheated, usable: world.can('lamp') });
      // The lamp overheated (HJ-1): said once in the status line, until it has cooled.
      if (world.body.overheated !== lampOverheated) {
        lampOverheated = world.body.overheated;
        capabilityNotice = lampOverheated ? OVERHEAT_NOTICE : capabilityNotice === OVERHEAT_NOTICE ? ' · Lampe refroidie' : capabilityNotice;
      }
      expose('lampHeat', world.body.overheated ? 'overheated' : (world.body.lampHeat / LAMP_HEAT.limit).toFixed(1));
      const ledShown = Boolean(world.body.overheated) && firstPerson;
      if (overheatLed.hidden === ledShown) overheatLed.hidden = !ledShown;
      exposeNumbers('headHeight', () => world.body.head.toFixed(2), world.body.head);
      corner.battery(world.room.battery ? world.body.level : undefined, Boolean(world.charging),
        world.room.battery ? powerLevel(world.room.battery, world.body.power) : 0, draw ? canvas : undefined, world.failure);
      if (world.room.battery) exposeNumbers('battery', () => world.body.level.toFixed(3), world.body.level);
      else expose('battery', 'none');
      exposeNumbers('headYaw', () => world.body.aim[0].toFixed(2), world.body.aim[0]);
      exposeNumbers('headAim', () => fixed(2, world.body.aim), ...world.body.aim);
      const thrown = tossPower() ?? -1;
      expose('jumpCharge', charging ? jumpPower(chargeSeconds()).toFixed(2) : 'off');
      expose('throwCharge', thrown < 0 ? 'off' : thrown.toFixed(2));
      if (gaugeHidden !== thrown < 0) throwGauge.hidden = gaugeHidden = thrown < 0;
      if (thrown >= 0) (throwGauge.firstChild as HTMLElement).style.width = `${Math.max(4, thrown * 100)}%`;
      const renderMs = performance.now() - begin;
      const interval = previousRenderAt === undefined ? 1000 / rate : time - previousRenderAt;
      if (draw) {
        // Adaptive resolution: judged on the interval between two drawn frames, applied to the next.
        if (!adaptiveOn()) {
          if (resolution.factor !== 1) resolution.reset();
        } else if (previousRenderAt !== undefined && firstPlayableMs !== undefined) {
          const factor = resolution.factor;
          if (resolution.sample(interval, rate) !== factor) drawnSignature = undefined;
        }
        if (canvas.dataset.renderScale !== String(resolution.factor)) canvas.dataset.renderScale = String(resolution.factor);
        if (options.onInterval && firstPlayableMs !== undefined) options.onInterval(previousRenderAt === undefined ? undefined : interval, rate, resolution.floor || !adaptiveOn());
        previousRenderAt = time;
        metrics.record(time, renderMs);
        if (options.onFrame) {
          const { calls, triangles } = view.renderer.info.render;
          options.onFrame({ frame: drawnFrames, time, cpu: renderMs, calls, triangles });
          for (const { frame: measured, ms } of gpuTimer?.poll() ?? []) options.onGpu?.(measured, ms);
        }
        drawnFrames++;
      } else previousRenderAt = undefined;
      expose('renderState', idle ? 'idle' : 'active');
      expose('robotMood', mood.current ?? 'none');
      expose('robotIncline', String(mood.incline));
      exposeNumbers('projectionThrow', () => projector.throwRatio.toFixed(2), projector.throwRatio);
      // The photo frame follows the view size; it is only drawn in the robot view.
      const size = view.viewSize;
      robotHud.update({
        firstPerson, frame: photoFrame(size.width, size.height, frameFill), zoom: viewZoom, projecting: projector.on,
        last: pictures.last || undefined, memory: pictures.memory || undefined, selected: photo.selected,
        canMemorize: projector.canMemorize, keystone: projector.keystone, flip: projector.flip,
        disk: activeDisk ? {
          label: world.room.entities.find(entity => entity.id === activeDisk)?.label ?? activeDisk,
          index: projector.carriedDisks.indexOf(activeDisk), count: projector.carriedDisks.length, protected: !projector.canMemorize,
        } : undefined,
        undo: { last: projector.last?.previous !== undefined, memory: projector.memory?.previous !== undefined && projector.canMemorize },
        camera: presence('camera'), zoomable: presence('zoom'), projector: presence('projector'),
        aim: world.body.aim, limits: ROBOT_MODES[world.body.mode].aim,
      });
      // The PC keys in the lower corners (robot view): rebuilt only when what they list changes.
      const mode = ROBOT_MODES[world.body.mode];
      const hintSource = {
        modes: world.robotModes, neck: mode.neck.min !== mode.neck.max, turn: mode.aim.yaw > 0, lean: mode.aim.roll > 0,
        can: (id: CapabilityId) => presence(id) === 'ready', jump: jumpView() && presence('jump') === 'ready', photo: Boolean(pictures.last || pictures.memory), zia: usesZia,
        arms: world.arms, holding: Boolean(world.heldObject ?? world.dragged),
      };
      const hintKey = firstPerson ? [hintSource.modes.join('/'), hintSource.neck, hintSource.turn, hintSource.lean, hintSource.jump, hintSource.photo, hintSource.arms, hintSource.holding, ...(['camera', 'zoom', 'projector', 'lamp', 'gripper', 'notebook', 'boost', 'laser'] as const).map(hintSource.can)].map(Number).join('') + keyboardKind() : '';
      if (firstPerson && !keyHintsHud && !keyHintsLoading) {
        keyHintsLoading = true;
        void import('./key-hints-hud').then(module => {
          if (signal.aborted) return;
          keyHintsHud = module.mountKeyHints(host);
          keyHintsKey = '-';
          wake();
        }, () => { keyHintsLoading = false; });
      }
      if (keyHintsHud && hintKey !== keyHintsKey) {
        keyHintsKey = hintKey;
        keyHintsHud.update(firstPerson, hintSource);
      }
      exposeNumbers('projectionAdjust', () => `${projector.keystone.join(',')}|${projector.flip.map(Number).join('')}`, ...projector.keystone, ...projector.flip.map(Number));
      const nextFrame = firstPerson ? `${size.width}x${size.height}` : '';
      if (nextFrame !== frameKey) {
        frameKey = nextFrame;
        frameOutline.hidden = !firstPerson;
        lens.hidden = !firstPerson;
        if (firstPerson) {
          const box = photoFrame(size.width, size.height, frameFill);
          Object.assign(frameOutline.style, { left: `${box.x}px`, top: `${box.y}px`, width: `${box.width}px`, height: `${box.height}px` });
          // The clear ellipse passes through the frame's corners (half-sides × √2).
          lens.style.setProperty('--lens-rx', `${Math.round(box.width * Math.SQRT1_2)}px`);
          lens.style.setProperty('--lens-ry', `${Math.round(box.height * Math.SQRT1_2)}px`);
        }
      }
      const { list, target } = targets();
      const playing = options.editable ? undefined : world.animation?.cinematic;
      expose('cinematic', playing ? `${playing.clip}:${playing.lock}` : 'none');
      // Clip states for diagnostics and browser tests, rebuilt only when one of them changed.
      const clips = world.animation;
      if (clips && clips.transitions !== clipTransitions) {
        clipTransitions = clips.transitions;
        expose('animationClips', clips.describe().filter(clip => !clip.ambient).map(clip => `${clip.id}:${clip.status}`).join(' '));
      }
      // A hole into the dark (PL-21): « déconnexion », said for 3 seconds.
      if (world.disconnections !== disconnectionsSeen) {
        disconnectionsSeen = world.disconnections;
        disconnectedUntil = performance.now() + 3000;
        fellUntil = 0;
        expose('disconnections', String(disconnectionsSeen));
        hostLost.show();
      }
      // A fall into a pit (lot P-3): back where R-01 last stood safely, said for 3 seconds.
      if (world.falls !== fallsSeen) {
        fallsSeen = world.falls;
        fellUntil = performance.now() + 3000;
        expose('falls', String(fallsSeen));
      }
      const line = performance.now() < disconnectedUntil ? 'Connexion perdue : R-01 repart de son point de départ.'
        : performance.now() < fellUntil ? 'Chute ! R-01 repart du dernier endroit sûr.'
        : world.capsules.starting === 'closed' ? CAPSULE_PROMPT : world.capsules.starting === 'opening' ? 'Ouverture de la capsule…'
        : playing && (playing.camera || playing.lock !== 'none') ? `Cinématique${playing.skippable ? touch ? ' · Touche l’écran : passer' : ' · Entrée : passer' : ''}` : statusParts(world, { touch, firstPerson, captureFailed, photos: photo.revision, projecting: projector.on, projectionThrow: projector.throwRatio, gripNotice: gripNotice + capabilityNotice, target, targets: list });
      const { act, note } = typeof line === 'string' ? { act: '', note: line } : line;
      if (statusShown !== `${act}|${note}`) {
        statusShown = `${act}|${note}`;
        // What the keys do is on the things themselves: here for screen readers only.
        status.classList.toggle('status-quiet', !note);
        status.replaceChildren(...(act ? [Object.assign(document.createElement('span'), { className: 'visually-hidden', textContent: note ? `${act} · ` : act })] : []), note);
      }
      expose('target', target?.id ?? '');
      expose('targets', String(list.length));
      // Touch and mouse: the same actions as E, G, R and T, on the things themselves (TACTILE-1).
      if (actionSpotsHud) {
        const offered = !paused && !editorCamera() && !focusPanel.open && !terminalUi?.busy && cinematicLock() === 'none' && !world.capsules.starting;
        const key = offered ? `${world.revision}|${world.player.join()}|${world.heading}|${firstPerson}|${target?.id ?? ''}|${keyboardKind()}` : '';
        if (key !== spotsKey) {
          spotsKey = key;
          const fold = target || firstPerson ? undefined : world.foldOffer();
          expose('actionSpots', actionSpotsHud.update(offered ? { targets: list, target: firstPerson && !world.can('camera') ? robotTarget(world, list, target) : target, firstPerson, fold: fold && (fold === 'compact' ? 'Se replier' : 'Se redresser') } : undefined));
        }
        if (draw) actionSpotsHud.move();
      }
      laser?.draw((world.lasers?.wait ?? 0) > 0);
      touchControls?.update({
        firstPerson, jumps: jumpView(), away: focusPanel.open || Boolean(terminalUi?.busy) || cinematicLock() !== 'none',
        jump: presence('jump'), boost: presence('boost'), lamp: presence('lamp'), lampOn: world.body.lamp, laser: laser ? presence('laser') : 'hidden', laserOut: Boolean(laser?.open),
        neck: mode.neck.min === mode.neck.max ? 'fixed' : world.body.head >= mode.neck.max ? 'top' : world.body.head <= mode.neck.min ? 'bottom' : 'free',
      });
      focusPanel.refresh();
      terminalUi?.refresh(time);
      if (time >= nextUpdate) {
        if (draw) governor?.observe(time, renderMs, interval, 1000 / rate, document.hidden, constrainedLoading);
        canvas.dataset.loadingMode = governor?.economy ? 'eco' : 'fast';
        latest = readMetrics();
        // At rest no frame is submitted: report 0 rather than the last active cadence.
        hud.textContent = metricsLine(latest, idle);
        expose('drawCalls', String(latest.calls));
        expose('triangles', String(latest.triangles));
        expose('textureBytes', String(latest.textureMemory.total));
        // Geometries and textures alive in the WebGL context, kept for the whole visit (C5): a leak
        // between scenes would show here.
        expose('gpuMemory', `${view.renderer.info.memory.geometries},${view.renderer.info.memory.textures}`);
        host.dispatchEvent(new CustomEvent('diagnostic'));
        nextUpdate = time + 500;
      }
      // The pass an input asked for is done: back to sleep if it drew nothing.
      awake = false;
    }
    run();
  }

  document.addEventListener('visibilitychange', () => { suspend(); run(); }, { signal });
  // Any key, click, wheel or mouse move counts as the player being there (docs/34 § 5).
  for (const type of ['keydown', 'pointerdown', 'pointermove', 'wheel'] as const) {
    window.addEventListener(type, () => { lastInputAt = performance.now() / 1000; mood.input(seconds()); wake(); }, { signal, passive: true, capture: true });
  }
  onKeyboard(wake, signal);
  window.addEventListener('blur', () => { pressed.clear(); world.stopDrive(); charging = tossing = undefined; lampRelease(); laser?.cancel(); wind(); }, { signal });
  window.addEventListener('keyup', event => {
    const key = controlKey(event);
    pressed.delete(key);
    if (key === ' ') releaseJump();
    if (key === 'e' || key === 't') wind();
    if (key === 'g') releaseGrip();
    if (key === 'f') lampRelease();
    if (key === 'x') laser?.release();
  }, { signal });
  let turnedAt = 0;
  window.addEventListener('keydown', event => {
    if (event.target !== document.body && event.target !== canvas) return;
    learnKeyboard(event);
    const key = controlKey(event);
    // Editor: movement keys slide the view over the room instead of driving.
    // (An arrow already used by the editor moves the selection instead.)
    if (editorCamera() && movement.has(key) && !event.ctrlKey && !event.metaKey && !event.defaultPrevented) {
      event.preventDefault();
      const step = Math.max(0.1, orbit.distance * 0.06);
      panFocus(key === 'd' || key === 'arrowright' ? step : key === 'q' || key === 'arrowleft' ? -step : 0,
        key === 'z' || key === 'arrowup' ? step : key === 's' || key === 'arrowdown' ? -step : 0);
      return;
    }
    // Maj: the boost while held (lot ROBOT); it drives nothing by itself.
    if (key === 'shift' && !editorCamera()) pressed.add(key);
    if (movement.has(key)) {
      event.preventDefault();
      // Driving away from the canvas leaves the focus panel; during the walk to a terminal, takes the robot back.
      if (focusPanel.open) focusPanel.close();
      terminalUi?.cancel();
      pressed.add(key);
    }
    if (!readyToSimulate() || paused) return;
    const lock = cinematicLock();
    if (lock !== 'none' || world.animation?.cinematic) {
      // Entrée passes a cinematic that allows it (the world brings every state to its end).
      if (key === 'enter' && !event.repeat && world.animation?.cinematic?.skippable) {
        event.preventDefault();
        queue.push({ type: 'cinematic-skip' });
        return;
      }
      if (lock === 'all') return;
    }
    // Tab: next target in reach (Maj+Tab: previous). Only with several targets, so the page keeps
    // its usual Tab order otherwise.
    if (key === 'tab' && !firstPerson) {
      const { list, target } = targets();
      if (list.length > 1 && target) {
        event.preventDefault();
        const index = list.indexOf(target);
        choose(list, list[(index + (event.shiftKey ? -1 : 1) + list.length) % list.length]!);
        if (focusPanel.open) focusPanel.close();
      }
    }
    if (key === 'escape') {
      if (terminalUi?.busy) {
        terminalUi.close();
        return;
      }
      // Échap from the view closes an open panel first (e.g. after its focused button went away).
      if (focusPanel.open) {
        focusPanel.close();
        return;
      }
      binoculars = false;
      if (heldView === undefined) setFirstPerson(false);
    }
    if (key === 'a' && !event.repeat && heldView === undefined) setFirstPerson(!firstPerson);
    if (key === '+' || key === '-') {
      const delta = key === '+' ? -3 : 3;
      if (firstPerson) { if (allowed('zoom')) viewZoom = clamp(viewZoom + delta, LENS.min, LENS.max); }
      else if (binoculars) zoom = clamp(zoom + delta, 12, 38);
      else turnOrbit({ distance: delta / 12 });
    }
    // The robot's controls (HJ-3, greg 2026-12-11): 1, 2, 3 above the driving keys choose the
    // mode (compact, tank, humanoid) the level allows; H and B raise and lower the head; V and N,
    // on each side of B, turn it by 5° per press to the left and to the right (answer 342). The
    // head leans with the buttons by the dial only (answer 340); the zoom is its slider and the wheel (341).
    const modeKey = ['1', '2', '3'].indexOf(key);
    if (modeKey >= 0 && !event.repeat) {
      const mode = robotModeIds[modeKey]!;
      if (world.robotModes.includes(mode) && mode !== world.body.mode) queue.push({ type: 'mode', mode });
    }
    if (key === 'h') queue.push({ type: 'head', direction: 1 });
    if (key === 'b') queue.push({ type: 'head', direction: -1 });
    if (key === 'v') turnHead(HEAD_TURN_STEP, 0);
    if (key === 'n') turnHead(-HEAD_TURN_STEP, 0);
    if (key === 'p' && !event.repeat && photo.projected) queue.push({ type: 'projector', toggle: true });
    // Projection angle: wider (larger picture) or narrower, by steps, while a photo is available.
    if ((key === 'pageup' || key === 'pagedown') && photo.projected && !event.defaultPrevented) {
      event.preventDefault();
      queue.push({ type: 'projector', throwStep: key === 'pageup' ? -1 : 1 });
    }
    if (key === 'g' && !event.repeat) pressGrip();
    // R: the arms out or in (RIG-12); while a thing is held, R and T turn it.
    if (key === 'r' && !event.repeat && !world.heldObject && !world.dragged) queue.push({ type: 'arms' });
    else if (key === 't' && !event.repeat && !world.heldObject && targets().list.some(manyTurns)) wind(targets().list.find(manyTurns), true);
    // MAINS-9: held down, the key keeps turning it, 15° at a time.
    else if ((key === 'r' || key === 't') && (!event.repeat || (world.heldObject && event.timeStamp - turnedAt >= 120))) {
      turnedAt = event.timeStamp;
      queue.push({ type: 'rotate-grip', direction: key === 'r' ? -1 : 1 });
    }
    if (key === 'e' && !event.repeat) {
      if (firstPerson) {
        // Where the level gives no camera, E acts on what the robot view offers (a floppy, a button), as its button says.
        const { list, target } = targets(), used = world.can('camera') ? undefined : robotTarget(world, list, target);
        if (used) direct(used);
        else if (allowed('camera')) capturePending = true;
        return;
      }
      // E opens the target's panel (or acts at once on a single-action control); E again closes it.
      if (focusPanel.open) focusPanel.close();
      else if (terminalUi?.busy) terminalUi.close();
      else {
        const { target } = targets();
        if (target) activate(target);
        // ES-4: in front of a duct or a stairwell, E folds R-01 up (and stands it up again after).
        else if (world.foldOffer()) queue.push({ type: 'fold' });
        else {
          const why = world.handRefusal();
          if (why) capabilityNotice = ` · ${why.entity.label} : ${why.busy ? `mains prises, posez d’abord (${keyCap('G')})` : why.press ? why.press === 'folded' ? 'replié, R-01 n’appuie sur aucun bouton, tête levée d’abord (2)' : 'mains bloquées, la tête appuie levée (2)' : !why.high ? 'trop loin' : why.form ? `trop haut pour cette forme (${why.form === 'humanoid' ? '3, humanoïde' : '2, tank debout'})` : 'trop haut pour R-01'}`;
          // E5: nothing within reach.
          react('reach');
        }
      }
    }
    // F: a tap switches the lamp; held, the boost lights while it is held (HJ-3).
    if (key === 'f' && !event.repeat) lampPress();
    // X: held, the laser comes out and aims at the centre of the view; let go, it fires (docs/165).
    if (key === 'x' && !event.repeat) laserPress();
    if (key === ' ') {
      // Space jumps (and never scrolls the page while playing); held, it charges a slightly higher one.
      event.preventDefault();
      if (!event.repeat && jumpView() && !charging && allowed('jump')) charging = { ticks: 0 };
    }
    // C: ZIA's phone, in a level that uses her (lot Z-6).
    if (key === 'c' && !event.repeat && ziaUi) {
      ziaUi.togglePhone();
      wake();
    }
  }, { signal });
  // What the session holds in use follows the inputs that change it, after their handlers.
  for (const type of ['keydown', 'keyup', 'wheel', 'pointerup', 'click', 'blur'] as const) {
    window.addEventListener(type, () => presentActivity(), { signal, passive: true });
  }
  canvas.addEventListener('pointerdown', event => {
    if (lent) return;
    canvas.focus();
    // Editor: right button (or Shift+left on empty space) slides the view; Maj + right, in the other
    // plane (see `swap` below). The middle button held
    // turns the view around its pivot, whatever the tool or camera style (greg, 2026-12-11), and
    // never chooses anything.
    const pan = editorCamera() && (event.button === 2 || (event.button === 0 && event.shiftKey));
    // Play: the right button is the lamp, as F (a click switches it, held: the boost, HJ-3).
    if (event.button === 2 && !editorCamera()) {
      lampPress();
      return;
    }
    const middle = event.button === 1;
    if (event.button !== 0 && !pan && !middle) return;
    event.preventDefault();
    // Maj held when the right button goes down: for the whole drag the slide takes the other mode
    // of the « Caméra au sol / libre » button (greg, 2026-12-12): with the ground camera the view
    // moves in height too, with the free camera the height stays locked. Maj + left: usual slide.
    // Ctrl does the same (greg, q. 760): Firefox forces its own menu when Maj is held at the release.
    const swap = pan && event.button === 2 && (event.shiftKey || event.ctrlKey);
    // One finger turns the view: another one on the canvas pinches it (`touch-controls.ts`).
    if (drag && event.pointerType === 'touch') return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, pan, swap, middle, startX: event.clientX, startY: event.clientY };
    canvas.setPointerCapture(event.pointerId);
  }, { signal });
  // The middle button turns the view: no browser autoscroll (Windows) nor paste (Linux) on top.
  canvas.addEventListener('mousedown', event => { if (event.button === 1) event.preventDefault(); }, { signal });
  canvas.addEventListener('auxclick', event => { if (event.button === 1) event.preventDefault(); }, { signal });
  canvas.addEventListener('pointermove', event => {
    if (drag === undefined || event.pointerId !== drag.id) return;
    if (touchControls?.pinching) {
      drag = { ...drag, x: event.clientX, y: event.clientY };
      return;
    }
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (drag.pan) {
      // Grab the floor: the room follows the pointer. « Caméra libre » (lot C2, as in Meshs):
      // the view slides in the plane of the screen, up and down too.
      const scale = orbit.distance * 0.0022;
      if ((cameraStyle === 'free') !== Boolean(drag.swap)) slideFocus(-dx * scale, dy * scale);
      else panFocus(-dx * scale, dy * scale);
    } else if (firstPerson) turnHead(-dx * 0.007, -dy * 0.007);
    else turnOrbit({ yaw: -dx * 0.007, pitch: dy * 0.006 });
    drag = { ...drag, x: event.clientX, y: event.clientY };
  }, { signal });
  /** The mode R-01 had before a middle click folded it into the compact tank (greg, 2026-12-11). */
  let beforeCompact: RobotModeId | undefined;
  /** When the last slide of the view ended: its right button release opens no menu (below). */
  let slideEnded = -Infinity;
  canvas.addEventListener('pointerup', event => {
    if (drag && event.pointerId !== drag.id) return;
    if (drag?.pan) slideEnded = performance.now();
    // Play: a middle click (no drag) folds R-01 into the compact tank, the next one gives back the
    // mode it had (refused with its reason, as M, when the level or the space forbids it).
    if (drag?.middle && !editorCamera() && readyToSimulate() && !paused && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 6) {
      const mode = world.body.mode;
      if (mode !== 'compact') {
        beforeCompact = mode;
        queue.push({ type: 'mode', mode: 'compact' });
      } else {
        const back = beforeCompact && world.robotModes.includes(beforeCompact) ? beforeCompact : world.robotModes.find(item => item !== 'compact');
        if (back) queue.push({ type: 'mode', mode: back });
      }
      return;
    }
    // A click (no drag) on something in reach chooses it and opens its panel (play only).
    const click = drag && !drag.pan && !drag.middle && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 6;
    if (!click || editorCamera() || !readyToSimulate() || paused) return;
    // A phone has no Entrée: a tap passes a cinematic that allows it.
    if (touch && world.animation?.cinematic?.skippable) {
      queue.push({ type: 'cinematic-skip' });
      return;
    }
    // The first click opens the start capsule (ADR 0148).
    if (world.capsules.starting === 'closed') {
      queue.push({ type: 'capsule-start' });
      return;
    }
    if (firstPerson) {
      // A click in R-01's eyes fires at the centre, as a tap of X; a phone has its button.
      if (event.pointerType !== 'touch' && laser && presence('laser') === 'ready') {
        laserPress();
        laser.release();
      }
      return;
    }
    const { origin, direction } = view.ray(event.clientX, event.clientY);
    let hit: { entity: Entity; distance: number } | undefined;
    const list = world.interactables();
    for (const entity of list) {
      // A little margin: small controls stay easy to hit with a finger.
      const size = entity.size.map(value => Math.max(value, 0.12)) as [number, number, number];
      const distance = rayBox(origin as [number, number, number], direction as [number, number, number], world.position(entity), size);
      if (distance !== undefined && (!hit || distance < hit.distance)) hit = { entity, distance };
    }
    if (!hit) return;
    choose(list, hit.entity);
    // Clicking the object whose panel is open keeps it open (E toggles, a click does not).
    if (focusPanel.entity?.id !== hit.entity.id && terminalUi?.entity?.id !== hit.entity.id) activate(hit.entity);
  }, { signal });
  canvas.addEventListener('lostpointercapture', event => { if (event.pointerId === drag?.id) drag = undefined; }, { signal });
  // Right button in play: the robot lamp, as F, pressed on `pointerdown` (refused with its reason
  // when the level forbids it or a floppy must grant it first); no menu of the browser.
  canvas.addEventListener('contextmenu', event => event.preventDefault(), { signal });
  // Editor: the release of a right drag (with or without Maj) opens no menu of the browser, even
  // when the pointer ends over something else than the view (greg, 2026-12-13). Firefox alone
  // forces its own menu while Maj is held at the release: no page can stop it there.
  window.addEventListener('contextmenu', event => {
    if (editorCamera() && (drag?.pan || performance.now() - slideEnded < 500)) event.preventDefault();
  }, { signal, capture: true });
  window.addEventListener('pointerup', event => { if (event.button === 2) lampRelease(); }, { signal });
  canvas.addEventListener('wheel', event => {
    if (tossing) {
      // A throw in hand: the wheel sets its strength, and keeps it there.
      event.preventDefault();
      tossing.power = clamp(Math.round((tossPower() ?? 0) * 20 - Math.sign(event.deltaY)) / 20, 0, 1);
      return;
    }
    if (firstPerson) {
      // Robot view: the wheel zooms the lens, anywhere on the view (silent when there is no zoom).
      event.preventDefault();
      if (presence('zoom') === 'ready') viewZoom = clamp(viewZoom + Math.sign(event.deltaY) * 3, LENS.min, LENS.max);
      return;
    }
    event.preventDefault();
    if (binoculars) zoom = Math.max(12, Math.min(38, zoom + Math.sign(event.deltaY) * 2));
    // Editor: zoom in proportion to the distance, so far and near views both react.
    else if (editorCamera()) turnOrbit({ distance: Math.sign(event.deltaY) * Math.max(0.15, orbit.distance * 0.12) });
    else turnOrbit({ distance: Math.sign(event.deltaY) * 0.25 });
  }, { signal, passive: false });
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    unavailable = true;
    suspend();
    status.textContent = 'Contexte WebGL perdu. En attente de restauration.';
    // Written outside the loop: the next pass writes the status line again, whatever it says.
    statusShown = undefined;
    reportBoot(host, { state: 'loading', text: status.textContent });
  }, { signal });
  canvas.addEventListener('webglcontextrestored', () => {
    unavailable = false;
    awaitingRestore = true;
    view.invalidateShadows();
    run();
  }, { signal });

  // Where the robot starts, readable before its first frame (which now waits for its shaders).
  expose('robotPosition', world.player.map(value => value.toFixed(3)).join(','));
  expose('robotHeading', world.heading.toFixed(3));
  clock.pause();
  run();

  return {
    world, trace,
    /** Versioned replay: initial state, sparse inputs per tick and final state (SB-08). */
    recording() {
      return {
        version: 1 as const, room: world.room.id, fingerprint: roomFingerprint(world.room), tickSeconds: 1 / 30,
        ticks: tickIndex, truncated: logTruncated, initial, entries: [...log], final: world.snapshot(),
      };
    },
    /** Each player action the world applies in a tick, with its result, until the returned function is called. */
    onAction(listener: (action: WorldAction, result: ReturnType<World['apply']>) => void) {
      actionListeners.add(listener);
      return () => { actionListeners.delete(listener); };
    },
    get diagnostics() { return latest; },
    /** What the benchmark records about the machine: GPU as reported, software rendering, canvas size. */
    get environment() {
      return { gpu: view.gpuName ?? null, software: view.software ?? null, width: canvas.width, height: canvas.height };
    },
    /** Camera orbit, kept when the editor rebuilds the session. */
    get orbit() { return orbit; },
    set orbit(value: Orbit) {
      orbit = value;
      drawnSignature = undefined;
      expose('orbitYaw', orbit.yaw.toFixed(3));
      expose('orbitPitch', orbit.pitch.toFixed(2));
    },
    /** Edit mode hooks (E1): in-place visual changes, selection, camera focus and picking. */
    edit: {
      upsert: (entity: Parameters<View['upsertEntity']>[0]) => view.upsertEntity(entity),
      remove: (id: string) => view.removeEntity(id),
      /** Floor lines of the level (docs/54), redrawn at the next frame. */
      routes: (routes: Parameters<View['setRoutes']>[0]) => view.setRoutes(routes),
      preview: (id: string, position?: readonly [number, number, number]) => view.setPreview(id, position),
      trial: (id: string, share?: number) => view.setTrial(id, share),
      /** The object whose particles are shown (docs/175). */
      particles: (id?: string, jets?: Parameters<View['setParticles']>[1]) => view.setParticles(id, jets),
      select: (box?: Parameters<View['setSelection']>[0]) => view.setSelection(box),
      ghost: (box?: Parameters<View['setGhost']>[0], valid?: boolean) => view.setGhost(box, valid),
      hide: (ids: ReadonlySet<string>, floors?: ReadonlySet<string>) => view.setHidden(ids, floors),
      links: (segments: Parameters<View['setLinks']>[0]) => view.setLinks(segments),
      /** Jump aid of the selection (lot P-1): coloured lines, and their labels placed at each drawn frame. */
      jumps(links: readonly { from: readonly [number, number, number]; end: readonly [number, number, number]; color: readonly [number, number, number]; label: string; to: string }[]) {
        view.setJumpGuides(links);
        showJumpLabels(links);
      },
      /** Lines of the chosen camera (lot CM-1): range, field, sweep left and right, tilt. */
      aims: (segments: Parameters<View['setAimGuides']>[0]) => view.setAimGuides(segments),
      routeHandles: showRouteHandles,
      gizmo: (mode: 'move' | 'rotate' | 'scale' | undefined, center?: readonly number[], hot?: 'x' | 'y' | 'z', flat?: boolean) => view.setGizmo(mode, center, hot, flat),
      /** Live room lighting (ambient, key light, contact shadows, reflections). */
      lighting: (lighting: Parameters<View['setLighting']>[0]) => view.setLighting(lighting, world),
      /** How the edit view is lit: work light, every lamp lit, or the room as it starts. */
      /** Live engine settings of the level (shadow filter, head lamp shadow). */
      engine: (settings: Parameters<View['setEngineSettings']>[0]) => view.setEngineSettings(settings),
      lightingView: (mode: EditLight) => view.setEditLight(mode),
      /** Pivot of the edit camera: shown while the camera moves (true) or never (false). */
      pivot(on: boolean) {
        pivotOn = on;
        wake();
      },
      focus(point?: [number, number, number]) {
        focus = point;
        view.setFocus(point);
        pivotMoved();
      },
      /** Where the edit camera looks (kept across a new view: lot BUGS-1). */
      get focused(): [number, number, number] | undefined {
        return focus ? [...focus] as [number, number, number] : undefined;
      },
      /**
       * The start moved (lot BUGS-1): R-01 goes there in this view, nothing rebuilt. False when the
       * change needs a new view (another start capsule).
       */
      start(spawn: readonly [number, number, number], capsule?: Parameters<World['editStart']>[1], heading?: number) {
        if (!world.editStart([...spawn], capsule, heading)) return false;
        expose('robotPosition', world.player.map(value => value.toFixed(3)).join(','));
        drawnSignature = undefined;
        wake();
        return true;
      },
      /** R-01's own settings changed (battery, modes, straitjacket): it takes its new pose at once, nothing rebuilt nor animated. */
      robot(room: Parameters<World['editRobot']>[0]) {
        world.editRobot(room);
        view.settleRobot(world);
        drawnSignature = undefined;
        wake();
      },
      /** Lamps added, removed or set otherwise (lot LAMPES-1): false when a new view is needed. */
      editLights(room: Parameters<View['editLights']>[0]) {
        const done = view.editLights(room, () => {
          drawnSignature = undefined;
          wake();
        });
        drawnSignature = undefined;
        wake();
        return done;
      },
      /** Lamps (or a capsule's light) moved, nothing else (lot BUGS-1): false when a new view is needed. */
      moveLights(entities: Parameters<View['moveLights']>[0]) {
        const moved = view.moveLights(entities);
        drawnSignature = undefined;
        wake();
        return moved;
      },
      /**
       * Animation preview (Studio, mode « Animer »): the visuals show the values of `engine`
       * instead of the document's; `tick` advances it at the simulation step while it plays.
       * Without argument the view shows the document again.
       */
      animation(engine?: AnimationEngine, tick?: (seconds: number) => void) {
        this.live();
        view.setAnimationPreview(engine);
        previewTick = engine ? tick : undefined;
        previewClock.pause();
        wake();
      },
      /** Shows a level that runs in the edit view, as in play; `tick` advances it. None: the document again. */
      live(running?: () => World, tick?: () => void) {
        if (!running && !liveWorld) return;
        liveWorld = running;
        view.setLive(running !== undefined);
        expose('editLive', String(running !== undefined));
        previewTick = tick;
        previewClock.pause();
        drawnSignature = undefined;
        wake();
      },
      /**
       * Shows R-01 in a pose of its joints (a gesture being made in « Animer »); none: back to
       * rest. One image per change, none while the pose stays.
       */
      robotPose(pose?: MoodPose) {
        if (pose === editPose) return;
        editPose = pose;
        // Visible to tests and diagnostics: head turn and pitch shown (degrees), or rest.
        expose('editRobotPose', pose ? `${Math.round(pose.yaw * 180 / Math.PI)},${Math.round(pose.headPitch * 180 / Math.PI)},${Math.round(pose.headRoll * 180 / Math.PI)}` : 'rest');
        const arms = pose?.arms, legs = pose?.legs;
        expose('editRobotLimbs', arms || legs ? [arms?.leftRaise, arms?.rightRaise].map(turn => Math.round((turn ?? 0) * 180 / Math.PI)).concat(Math.round((legs?.knees ?? 0) * 100)).join(',') : 'rest');
        expose('editRobotEyes', pose ? String(Math.round(pose.eyes * 100)) : 'rest');
        drawnSignature = undefined;
        wake();
      },
      /** The editor's R-01 in another of its forms, to see a gesture there (docs/202); none: the level's. */
      robotForm(mode?: RobotModeId) {
        if (mode) {
          world.body.mode = mode;
          world.body.head = ROBOT_MODES[mode].neck.rest;
        } else world.editRobot(world.room);
        view.settleRobot(world);
        expose('editRobotForm', world.body.mode);
        drawnSignature = undefined;
        wake();
      },
      /** Outlines R-01 in other poses of a gesture (« pelure d'oignon »); none: no outline. */
      robotGhosts(poses: readonly MoodPose[]) {
        view.setRobotGhosts(poses);
        drawnSignature = undefined;
        wake();
      },
      /** Looks through a virtual camera (none: back to the editor's own camera). */
      camera(pose?: CameraPose) {
        studioCamera = pose;
        drawnSignature = undefined;
        wake();
      },
      /** What a cinematic camera sees, small in a corner of the edit view (none: nothing). */
      inset: (pose?: CameraPose, box?: Parameters<View['setInset']>[1]) => {
        view.setInset(pose, box);
        wake();
      },
      /** Where the editor's camera stands and what it looks at (to make a virtual camera of it). */
      get cameraPose(): CameraPose {
        // The orbit camera eases towards the view asked for, one image at a time: a tool reads
        // where it is going. Read from the last image, a camera made right after a change of
        // view stood somewhere on the way (or where the view was, with no image drawn yet).
        if (editorCamera() && focus && !studioCamera) {
          const placed = placeOrbit(focus, seen(orbit), undefined, () => 1);
          const eye = poseCamera;
          eye.position.set(...placed.position);
          eye.up.set(0, 1, 0);
          eye.lookAt(...focus);
          if (orbit.tilt) eye.rotateX(orbit.tilt);
          const reach = eye.position.distanceTo(new Vector3(...focus));
          const aim = eye.position.clone().addScaledVector(eye.getWorldDirection(new Vector3()), reach);
          return { position: eye.position.toArray(), target: aim.toArray(), fov: view.camera.fov, roll: 0 };
        }
        const direction = view.camera.getWorldDirection(new Vector3());
        const reach = focus ? view.camera.position.distanceTo(new Vector3(...focus)) : 3;
        const target = view.camera.position.clone().addScaledVector(direction, reach);
        return { position: view.camera.position.toArray(), target: target.toArray(), fov: view.camera.fov, roll: 0 };
      },
      /** Editor-only helper lines of the animation mode (paths, pivots, ghosts, cameras). */
      guides: (segments: Parameters<View['setGuides']>[0]) => view.setGuides(segments),
      /** Editor-only handles of a point editor (ducts, lot CD-6): balls drawn over everything. */
      handles: (list: Parameters<View['setHandles']>[0]) => view.setHandles(list),
      /** Counters of the animated visuals (diagnostics of the Studio). */
      get animationStats() { return view.animationStats; },
      /** Roots of the scene census of the Resource Monitor (docs/51), read on demand only. */
      censusRoots: () => view.censusRoots(),
      /**
       * Moves when what the view draws may have changed without a new document (surfaces, models
       * and textures that arrive after the build): the census is taken again, not kept stale.
       */
      censusContent: () => `${view.revision}|${view.renderer.info.memory.textures}|${view.renderer.info.memory.geometries}`,
      censusOf: (entities: readonly Entity[]) => view.censusOf(entities),
      /** Lot C2: cut away the walls and ceiling between the camera and its focus (true by default). */
      cutawayOn: (on: boolean) => view.setCutaway(on),
      /** The labels of the selection in the view (jump aid…) shown or hidden. */
      infoOn(on: boolean) {
        infoShown = on;
        if (jumpLayer) jumpLayer.hidden = !on;
        canvas.dataset.editInfo = String(on);
      },
      /** The lines of links, of the jump aid and of the animation shown or hidden. */
      linesOn: (on: boolean) => view.setEditLines(on),
      /** The glows of the lamps and indicators shown in the editor view (« Halos », hidden by default). */
      glowsOn: (on: boolean) => view.setGlows(on),
      /** The lamp or indicator whose shown glow a picking ray goes through, with its distance (a click on a halo chooses its lamp). */
      glowAt: (origin: readonly number[], direction: readonly number[]) => view.glowAt(origin, direction),
      /** Lot C2: the editor camera slides on the ground (default) or in the plane of the screen. */
      get cameraStyle() { return cameraStyle; },
      set cameraStyle(style: 'ground' | 'free') { cameraStyle = style; },
      /** Walls and ceiling cut away by the editor camera (not pickable). */
      get cutaway() { return view.cutaway; },
      /** Current editor focus (the point the camera turns around). */
      get focusPoint() { return focus; },
      ray: (x: number, y: number) => view.ray(x, y),
      /**
       * Lends the view's renderer (and its canvas) to another scene: the loop stops (no simulation,
       * no frame) until `release`, which puts the size back and redraws the room as it was.
       */
      lend(): { renderer: WebGLRenderer; canvas: HTMLCanvasElement; release(): void } {
        if (lent) throw new Error('La vue est déjà prêtée.');
        suspend();
        lent = true;
        // Lent before the room's first frame (an atelier opened by its address on a slow PC): the
        // borrowing scene is the page now, the boot screen must not stay over it. The room's first
        // frame comes after `release`, as usual.
        if (firstPlayableMs === undefined) reportBoot(host, { state: 'ready' });
        const renderer = view.renderer;
        const size = renderer.getSize(new Vector2());
        const ratio = renderer.getPixelRatio();
        expose('lent', 'true');
        return {
          renderer, canvas,
          release() {
            if (!lent) return;
            lent = false;
            renderer.setPixelRatio(ratio);
            renderer.setSize(size.x, size.y, false);
            renderer.setRenderTarget(null);
            drawnSignature = undefined;
            expose('lent', 'false');
            run();
          },
        };
      },
      get lent() { return lent; },
      project: (point: readonly [number, number, number]) => view.project(point),
      robotHand: (side: 'L' | 'R') => view.robotHand(side),
      canvas,
    },
    /** Debug layers drawn over the room (collision boxes, lights, zones). */
    setDebug(layers: DebugLayers) {
      view.setDebug(layers);
    },
    setPaused(value: boolean) {
      if (paused === value) return;
      paused = value;
      if (value) focusPanel.close();
      clock.resetSimulation();
      pressed.clear();
      charging = tossing = undefined;
      presentActivity();
    },
    step() {
      if (paused && readyToSimulate()) clock.step(tickSimulation);
    },
    /** Test tools: simulated seconds per real second (0.1 to 4, as far as the machine follows); the steps keep their length, so a replay is unchanged. */
    setSpeed(factor: number) {
      clock.scale = Math.max(0.1, Math.min(4, factor));
      expose('timeScale', String(clock.scale));
    },
    get paused() { return paused; },
    /** Ends the Neural Boot's hold (lot NB): the room starts to simulate, from now, with no input kept. */
    release() {
      if (!held || signal.aborted) return;
      held = false;
      expose('held', 'false');
      clock.resetSimulation();
      pressed.clear();
      const optional = afterRelease;
      afterRelease = undefined;
      optional?.();
      presentActivity();
    },
    get held() { return held; },
    /**
     * The next room opens behind a Neural Boot: this one stops and falls silent at once, the voice
     * and the sounds still ringing included (`setPaused` alone lets them end). `false`: it plays on.
     */
    leaving(value: boolean) {
      left = value;
      if (value) sounds.stop();
      this.setPaused(value);
    },
    /** Applies an artist kit pack to the running view (owned by the caller). */
    applyKitPack(pack: KitPack) {
      return view.applyKitPack(pack);
    },
    /** Draws the room's imported models (docs/37), owned by the caller like a kit pack. */
    applyModels(models: ImportedModels) {
      return view.applyModels(models);
    },
    setProfile(profile: string) {
      const chosen = graphicsProfileOf(profile);
      ({ rate, scale } = GRAPHICS_PROFILES[chosen]);
      resolution.min = floorFor(scale);
      view.setShadowQuality(GRAPHICS_PROFILES[chosen].map);
      view.setLightProfile(chosen);
      drawnSignature = undefined;
      resolution.reset();
      metrics.reset();
      started = performance.now();
      baselineLost = clock.lostTicks;
      latest = undefined;
    },
    /** Z-11: the play ends by a restart (before the next play reads the history). */
    endPlay: (ending: PlayEnding) => playerHistory?.end(ending),
    dispose() {
      eyesBoot?.end();
      playerHistory?.update();
      clearTimeout(pivotTimer);
      photo.dropPending();
      robotHud.dispose();
      keyHintsHud?.dispose();
      stopCapabilities();
      capabilityHud.dispose();
      modeHud.dispose();
      liftHud.dispose();
      robotControls.remove();
      corner.dispose();
      announcementHud.dispose();
      countdownHud.dispose();
      ziaUi?.dispose();
      jumpLayer?.remove();
      throwGauge.remove();
      actionSpotsHud?.dispose();
      touchControls?.dispose();
      laser?.dispose();
      focusPanel.dispose();
      terminalUi?.dispose();
      unsubscribe();
      controller.abort();
      suspend();
      gpuTimer?.dispose();
      soundsDisposed = true;
      sounds.dispose();
      view.dispose();
      if (ownsWorld) world.dispose(); else world.leave();
    },
  };
}
