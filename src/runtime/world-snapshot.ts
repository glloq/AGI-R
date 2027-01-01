import { aiCastIds, type AiCastId } from '../content/ai-cast';
import { clerkGestures } from '../content/clerk-gestures';
import { companionGestures } from '../content/companion';
import { zPetGestures } from '../content/z-pet';
import { faceIds } from '../content/console-faces';
import * as z from 'zod/mini';
import { capabilityIds } from '../content/level-settings';
import { robotModeIds, type RobotModeId } from '../content/robot-modes';
import { capabilityStatesSchema } from './capabilities';
import { projectorSchema, type PhotoContent, type ProjectorChange } from './projector-state';
import { reactionStateSchema } from './reaction-state';
import { terminalsStateSchema } from './terminals-state';
import { artworkIds } from '../content/surface-materials';
import { ZIA_LIMITS, ziaMoods } from '../content/zia';
import { statIds } from '../content/play-stats';

const coordinate = z.number().check(z.gte(-100), z.lte(100));
const position = z.tuple([coordinate, coordinate, coordinate]);
/** zod rejects NaN and ±Infinity for numbers by default. */
const finite = z.number();
const positive = z.number().check(z.gte(0));
const id = z.string().check(z.regex(/^[a-z][a-z0-9-]{0,63}$/));
const slimePoints = z.array(z.tuple([finite, finite])).check(z.minLength(1), z.maxLength(256));
/** What a slime is after (slime-steering.ts). */
const slimeSteering = z.strictObject({
  mode: z.enum(['sleep', 'follow', 'observe', 'search']), enabled: z.boolean(), detected: z.boolean(), blocked: z.boolean(),
  dueTick: z.int(), phase: z.int(), lastSeenTick: z.int(), targetX: finite, targetZ: finite, heading: finite, speed: positive,
  detourHeading: finite, detourUntil: z.int(), side: z.union([z.literal(-1), z.literal(1)]),
});

/**
 * Complete logical state of one room, JSON-safe and versioned. Derived values (signals, optical
 * paths, visuals) are recomputed on restore, never stored.
 */
/** One message of ZIA as the world keeps it. */
/** Lot IA-3: the AIs of the cast other than ZIA. */
const otherCast = aiCastIds.filter(id => id !== 'zia') as [Exclude<AiCastId, 'zia'>, ...Exclude<AiCastId, 'zia'>[]];
const heardSchema = z.record(z.string().check(z.regex(/^#?[a-z][a-z0-9-]{0,39}$/)), z.int().check(z.gte(0), z.lte(999)));
const ziaMessage = {
  seq: z.int().check(z.gte(1)),
  text: z.optional(z.string().check(z.maxLength(200))),
  symbol: z.optional(z.string().check(z.maxLength(4))),
  mood: z.optional(z.enum(ziaMoods)),
  choices: z.optional(z.array(z.strictObject({ label: z.string().check(z.maxLength(40)), send: id })).check(z.maxLength(ZIA_LIMITS.choices))),
  image: z.optional(z.enum(artworkIds)),
  /** What the player wrote to her, that this message answers (ZA-3). */
  asked: z.optional(z.string().check(z.maxLength(120))),
  /** Lot IA-3: who of the cast wrote it (absent: ZIA). */
  who: z.optional(z.enum(otherCast)),
};

export const worldSnapshotSchema = z.strictObject({
  /**
   * 2 (v16 rooms, docs/35): a lever or crank output is its step (1 to N). Version 1 held its
   * angle; World converts it on restore (nearest detent or step).
   */
  version: z.union([z.literal(1), z.literal(2)]),
  room: id,
  time: positive,
  player: position,
  heading: finite,
  /** `slip` (ADR 0132): the real velocity (x, z) while it lags behind the tracks; absent: it follows them. */
  /** `lost` (lot ROBOT): seconds left of a spin or a stumble; absent: in control. `calm`: seconds before another can start. */
  drive: z.strictObject({ speed: finite, angularSpeed: finite, slip: z.optional(z.tuple([finite, finite])), lost: z.optional(positive), calm: z.optional(positive), spun: z.optional(finite) }),
  outputs: z.record(id, z.union([z.boolean(), finite])),
  counts: z.record(id, z.int().check(z.gte(0))),
  levers: z.record(id, z.int().check(z.gte(0))),
  timers: z.record(id, finite),
  elapsed: z.record(id, positive),
  /** Inputs on at the last step of the blocks that act when one turns on (bits); absent when there is none. */
  edges: z.optional(z.record(id, z.int().check(z.gte(0), z.lte(255)))),
  sequences: z.record(id, z.strictObject({ previous: z.array(z.enum(['a', 'b', 'c'])), progress: z.int().check(z.gte(0)) })),
  inventory: z.array(id).check(z.maxLength(16)),
  /** Proven steps of the room's objectives (indexes, in the order proven); absent without objectives. */
  objectives: z.optional(z.array(z.int().check(z.gte(0))).check(z.maxLength(24))),
  /** Travelling objects (`carry`) currently in another room; absent in older snapshots. */
  away: z.optional(z.array(id).check(z.maxLength(64))),
  gripper: z.strictObject({
    held: z.nullable(id),
    pickupHeading: finite,
    placements: z.record(id, position),
    angles: z.record(id, finite),
    /** The hand, or hands, that hold `held` (lot MAINS-1); absent with nothing held, and in older snapshots. */
    by: z.optional(z.enum(['L', 'R', 'both'])),
    /** The thing taken before `held`, in the other hand (lot MAINS-2); absent with one thing or none. */
    first: z.optional(z.strictObject({ held: id, pickupHeading: finite, by: z.enum(['L', 'R', 'both']) })),
    /** The block dragged along (lot MAINS-5); absent: none. */
    drag: z.optional(z.strictObject({ held: id, by: z.enum(['L', 'R', 'both']) })),
    /** The things thrown, still in the air (lot MAINS-8); absent: none. */
    flights: z.optional(z.array(z.strictObject({ held: id, at: position, velocity: position, bounced: z.boolean(), ticks: z.int().check(z.gte(0), z.lte(150)) })).check(z.maxLength(64))),
  }),
  blocks: z.record(id, position),
  /** Velocities of the awake blocks (ADR 0132: gliding, falling, sliding); absent: all at rest. */
  blockMotion: z.optional(z.record(id, z.tuple([finite, finite, finite]))),
  /** The block pushed ahead at the last tick (ADR 0132): it keeps part of that speed when let go. */
  push: z.optional(z.strictObject({ block: id, axis: z.union([z.literal(0), z.literal(2)]), velocity: finite, across: z.optional(finite) })),
  /** Turns of the pushed blocks that pivoted (ADR 0151), radians; absent: none did. */
  blockYaw: z.optional(z.record(id, finite)),
  /** Balance at an edge (ADR 0132): how far gone, and the way the robot tips off; absent: steady. */
  /** What the shocks of the statistics are told by (MAINS-6): the share of its way the last tick covered, the share it lost, the way since the last shock. */
  travel: z.optional(z.tuple([finite, finite, finite])),
  /** The crank R-01 keeps turning (MAINS-7). */
  winding: z.optional(z.strictObject({ entity: id, back: z.boolean(), ticks: z.int().check(z.gte(0), z.lte(5)) })),
  balance: z.optional(z.strictObject({ teeter: z.number().check(z.gte(0), z.lte(1)), tip: z.optional(z.tuple([finite, finite])), tipTime: z.optional(positive) })),
  /** Added with the robot body; older snapshots restore the rest pose without battery. */
  fall: z._default(finite, 0),
  elevators: z._default(z.record(id, z.strictObject({
    offset: positive, direction: z.union([z.literal(-1), z.literal(0), z.literal(1)]), wait: positive,
    /** Lot ESC-3 (optional): the stop called, the way it was going between its ends. */
    goal: z.optional(positive), heading: z.optional(z.union([z.literal(-1), z.literal(1)])),
    /** Lots ASC-1 and ASC-3 (optional): seconds its doors have been shut before it leaves, open at a floor. */
    closing: z.optional(positive), opened: z.optional(positive),
  })), {}),
  body: z._default(z.strictObject({
    head: finite, lamp: z.boolean(), charge: z.nullable(positive), aim: z.optional(z.tuple([finite, finite, finite])),
    /** Robot mode (v44, ADR 0092); absent: the tall tank. */
    mode: z.optional(z.enum(robotModeIds)),
    /** Power of the head lamp (HJ-1: 0 normal, 1 boost; 2, the old « forte » of GR-10, restores as normal); absent: normal. */
    lampPower: z.optional(z.union([z.literal(0), z.literal(1), z.literal(2)])),
    /** Heat of the boost, seconds (HJ-1); absent: cold. */
    lampHeat: z.optional(positive),
    /** The lamp overheated and cools down; absent: no. */
    overheated: z.optional(z.boolean()),
  }), { head: 0, lamp: false, charge: null }),
  /** Fixed photo projectors: the floppy in each slot (null: empty); absent without projectors. */
  photoProjectors: z.optional(z.record(id, z.nullable(id))),
  /** AGI-R consoles (power, floppy slot); times are world seconds, -1 for never. */
  consoles: z._default(z.record(id, z.strictObject({
    power: z.boolean(), disk: z.nullable(id), poweredAt: finite, diskAt: finite,
  })), {}),
  /** Capabilities installed by floppy (shared by the visit); absent when none, or in older snapshots. */
  capabilities: z.optional(z.array(z.enum(capabilityIds)).check(z.maxLength(capabilityIds.length))),
  /** Capabilities known, faulty or switched off by reactions (ADR 0087); absent: the level's start states. */
  capabilityStates: z.optional(capabilityStatesSchema),
  /** Modes locked now, when a reaction changed them (ADR 0255); absent: as the level starts. */
  lockedModes: z.optional(z.array(z.enum(robotModeIds)).check(z.maxLength(robotModeIds.length))),
  /** Push-blocks waiting for a free place (ADR 0255): the marker, empty for their own place. */
  placing: z.optional(z.record(id, z.string().check(z.maxLength(80)))),
  /** RIG-12: R-01's arms are out (R); absent: stowed (or out when it holds something, older snapshots). */
  arms: z.optional(z.literal(true)),
  /** The trainee's straitjacket, when an action of R-01 changed it (lot SORTIE-1); absent: as the level starts. */
  straitjacket: z.optional(z.boolean()),
  /** Robot projector and its photo slots (logical contents); absent in older snapshots: off, empty. */
  projector: z.optional(projectorSchema),
  /**
   * Animation players kept in the state (docs/39): status, play position, delay left, gate held
   * and seconds waited there, gates handled up to, start order, flags; the last inputs of the
   * controllers (edge detection); solids held off their clip. Absent without such clips, or in
   * older snapshots: starting state.
   */
  /** Seconds a moving platform « R-01 dessus » still waits at its end (v93, lot P-2). */
  routeWaits: z.optional(z.record(id, z.number().check(z.gte(0), z.lte(30)))),
  /** Trap platforms (v97, lot P-3): fallen or not, and seconds R-01 stood on one or since it fell. */
  traps: z.optional(z.record(id, z.strictObject({ down: z.boolean(), seconds: z.number().check(z.gte(0), z.lte(120)) }))),
  /** The platforms on jacks (docs/195), and R-01's footing on them: seconds out of balance, speed of the deck under it. */
  jacks: z.optional(z.strictObject({
    decks: z.record(id, z.strictObject({
      pose: z.array(z.number()).check(z.length(6)), before: z.array(z.number()).check(z.length(6)),
      phase: z.number().check(z.gte(0)), clock: z.number().check(z.gte(0)), up: z.boolean(),
    })),
    unsteady: z.number(), lift: z.number(),
  })),
  /** The slimes (docs/147): their clock, whose turn it is to decide, and where each one is and what it is after. */
  slimes: z.optional(z.strictObject({
    tick: z.int().check(z.gte(0)), cursor: z.int().check(z.gte(0)),
    actors: z.record(id, z.strictObject({
      at: position, yaw: finite, fall: finite, contact: z.boolean(), recoil: z.int().check(z.gte(0), z.lte(300)),
      steering: slimeSteering,
      // SLIME-2: its order, the walk to a point of its patrol or home; absent in an older save.
      order: z.optional(z.enum(['free', 'asleep', 'home'])), way: z.optional(slimeSteering),
      stop: z.optional(z.int().check(z.gte(0))), back: z.optional(z.boolean()), near: z.optional(positive), stuck: z.optional(z.int().check(z.gte(0))),
      // SLIME-3: its way round, where it looks for R-01, and its jump.
      retry: z.optional(z.int()), hopAt: z.optional(z.int()), lead: z.optional(finite),
      route: z.optional(z.strictObject({ points: slimePoints, index: z.int().check(z.gte(0)), x: finite, z: finite, still: z.int().check(z.gte(0)) })
        .check(z.refine(route => route.index < route.points.length))),
      hunt: z.optional(z.strictObject({ points: slimePoints, until: z.int(), ahead: z.boolean() })),
      hop: z.optional(z.strictObject({ kind: z.enum(['small', 'big']), phase: z.enum(['charge', 'air', 'land']), ticks: z.int().check(z.gte(0)), heading: finite, still: z.boolean() })),
      // SLIME-4: its cannons.
      gun: z.optional(z.strictObject({ open: z.int().check(z.gte(0), z.lte(60)), charge: z.int().check(z.gte(0), z.lte(600)), wait: z.int().check(z.gte(0), z.lte(600)), aim: z.tuple([finite, finite, finite]) })),
    })),
  })),
  /** The production lines (docs/161): every piece, pallet and machine, as rows of numbers (part-flow.ts). */
  parts: z.optional(z.strictObject({
    parts: z.array(z.array(z.union([finite, z.string().check(z.maxLength(10))])).check(z.minLength(14), z.maxLength(16))).check(z.maxLength(120)),
    sources: z.array(finite), stations: z.array(z.union([z.tuple([finite, finite]), z.tuple([finite, finite, finite])])), merges: z.array(z.tuple([finite, finite, finite])),
    arms: z.array(z.array(finite).check(z.minLength(13), z.maxLength(30))), pallets: z.array(z.array(finite).check(z.length(8))), exits: z.array(finite),
  })),
  /** The laser (docs/165): ticks before R-01 fires again, and those the receivers it lit stay on (-1: for good). */
  laser: z.optional(z.strictObject({ wait: z.int().check(z.gte(0), z.lte(60)), lit: z.record(id, z.int().check(z.gte(-1), z.lte(60))), taken: z.optional(z.record(id, z.int().check(z.gte(1), z.lte(20)))) })),
  /** The last checkpoint R-01 went through (lot P-3b). */
  checkpoint: z.optional(z.strictObject({ position, heading: z.number() })),
  /** Where a fall into a pit sends R-01 back (lot P-3), then the safe place after it. */
  safe: z.optional(z.tuple([z.strictObject({ position, heading: z.number() }), z.strictObject({ position, heading: z.number() })])),
  animations: z.optional(z.strictObject({
    order: z.int().check(z.gte(0)),
    // Clips made from the reactions (v35) are named `~r<reaction>-<n>`, those of moving platforms (v93) `~p<entity>`.
    clips: z.record(z.union([id, z.string().check(z.regex(/^~r[0-9]{1,3}-[0-9]{1,4}$/)), z.string().check(z.regex(/^~[pt][a-z][a-z0-9-]{0,63}$/))]), z.strictObject({
      s: z.enum(['idle', 'playing', 'paused', 'done']), h: finite, d: positive, g: z.int().check(z.gte(-1)), w: positive, m: finite,
      o: z.int().check(z.gte(0)), f: z.int().check(z.gte(0), z.lte(31)),
    })),
    controllers: z.record(id, z.int().check(z.gte(0), z.lte(7))),
    /**
     * Animated solids held away from where their clips put them (an obstacle refused the move a
     * stop, a seek or an interruption asked for): their offset. Absent when every solid is where its
     * clip puts it, and in older snapshots.
     */
    held: z.optional(z.record(id, z.tuple([finite, finite, finite]))),
    /** The same for the turn of an obstacle (docs/224): degrees, and the point it turns about from its middle. */
    turned: z.optional(z.record(id, z.strictObject({ angles: z.tuple([finite, finite, finite]), pivot: z.tuple([finite, finite, finite]) }))),
  })),
  /** ROBOTS-2 (docs/217): robots stopped by something, or going round it: seconds stopped, points left (offsets), where they take their route again, where they face. */
  detours: z.optional(z.record(id, z.strictObject({ still: finite, points: z.optional(z.array(z.tuple([finite, finite])).check(z.maxLength(64))), head: finite, turn: finite, back: z.boolean() }))),
  /** ROBOTS-3 (docs/229): what the robots that follow R-01 or carry a crate are doing (couriers.ts); absent without any. */
  couriers: z.optional(z.record(id, z.strictObject({
    base: z.enum(['route', 'follow', 'stay']), off: z.boolean(), head: finite, turn: finite, pace: finite, wait: finite, points: z.array(z.tuple([finite, finite])).check(z.maxLength(128)), goal: z.optional(z.tuple([finite, finite])),
    job: z.optional(z.strictObject({ load: id, to: z.optional(id) })), drop: z.optional(z.literal(true)), load: z.optional(id), seat: z.optional(z.tuple([finite, finite, finite])), yaw: finite,
    lift: z.optional(z.strictObject({ block: id, mark: z.optional(id), from: z.tuple([finite, finite, finite]), to: z.tuple([finite, finite, finite]), yaw: z.tuple([finite, finite]), t: finite, down: z.boolean() })),
    joined: z.boolean(), lost: finite, trail: z.array(z.array(finite).check(z.minLength(2), z.maxLength(3))).check(z.maxLength(64)),
    ride: z.optional(z.strictObject({ lift: z.string(), from: finite, to: finite, spot: z.tuple([finite, finite]), out: z.tuple([finite, finite]), stage: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]), wait: finite, told: z.optional(z.union([z.literal(1), z.literal(2)])), slope: z.optional(z.literal(true)), over: z.optional(z.literal(true)) })),
    rest: z.optional(finite),
    level: z.optional(finite),
  }))),
  /** Functional conveyors: belt speed and distance run; absent without conveyors. */
  conveyors: z.optional(z.record(id, z.strictObject({ speed: finite, travel: finite, way: z.optional(z.literal([-1, 1])) }))),
  /** Surveillance cameras: head yaw offset and pitch, sweep direction; absent without cameras. */
  cameras: z.optional(z.record(id, z.strictObject({ aim: finite, pitch: finite, turn: z.union([z.literal(-1), z.literal(1)]) }))),
  /** Quadrupeds that mind R-01 (docs/201); absent without any. */
  companions: z.optional(z.record(id, z.strictObject({ near: z.boolean(), held: z.boolean(), asked: z.optional(z.strictObject({ gesture: z.enum(companionGestures), seconds: positive, lasts: positive, side: z.optional(z.union([z.literal(1), z.literal(-1)])) })) }))),
  /** Counters of CLERK (docs/197): their phase, their validation; absent without counters. */
  clerks: z.optional(z.record(id, z.strictObject({ phase: z.enum(['work', 'greet', 'check', 'stamp', 'denied', 'open', 'next']), seconds: positive, granted: z.boolean(), crossing: z.boolean(),
    called: z.optional(z.literal(true)), pestered: z.optional(z.int().check(z.gte(0))),
    asked: z.optional(z.strictObject({ gesture: z.optional(z.enum(clerkGestures)), text: z.optional(z.string()), seconds: positive, lasts: positive, own: z.optional(z.literal(true)) })) }))),
  /** Z-PETs (docs/199): awake or not, how long R-01 has been away, what they do; absent without one. */
  zPets: z.optional(z.record(id, z.strictObject({ awake: z.boolean(), held: z.optional(z.literal(true)), near: z.boolean(), alone: positive, idle: positive, met: positive,
    turn: z.int().check(z.gte(0)), pressed: z.int().check(z.gte(0)), since: positive,
    doing: z.optional(z.strictObject({ gesture: z.enum(zPetGestures), seconds: positive, lasts: positive })) }))),
  /** Printers: last input, seconds printed (−1 before the first page), printed; absent without printers. */
  printers: z.optional(z.record(id, z.strictObject({ last: z.boolean(), elapsed: finite, printed: z.boolean() }))),
  /** Speakers: last input, seconds spoken (−1 when silent), announcements made; absent without speakers. */
  speakers: z.optional(z.record(id, z.strictObject({ last: z.boolean(), elapsed: finite, plays: z.int().check(z.gte(0)) }))),
  /** Workshop capsules (v74, ADR 0148): phase, opening run and energy reserve; absent without capsules. */
  capsules: z.optional(z.record(id, z.strictObject({
    phase: z.enum(['closed', 'opening', 'open']), progress: z.number().check(z.gte(0), z.lte(1)), reserve: positive,
    /** Its lamp still lighting up (share of the run); absent: done. */
    lighting: z.optional(z.number().check(z.gte(0), z.lte(1))),
  }))),
  /** The mode R-01 takes again once out of its start capsule (folded to fit inside). */
  capsuleMode: z.optional(z.enum(robotModeIds)),
  /** Reactions and memories of the room (v33, docs/45). */
  reactions: z.optional(reactionStateSchema),
  /** Programmable terminals (v36, docs/47): sessions, histories, queues, variables. */
  terminals: z.optional(terminalsStateSchema),
  /** ZIA (lots Z-3 to Z-7, docs/72 § 7): her messages, her mood, the logic's network; absent while untouched. */
  zia: z.optional(z.strictObject({
    seq: z.int().check(z.gte(0)),
    mood: z.enum(ziaMoods),
    /** Lot IA-3: the moods of the other AIs of the cast. */
    moods: z.optional(z.partialRecord(z.enum(otherCast), z.enum(ziaMoods))),
    affection: z.optional(z.int().check(z.gte(0), z.lte(100))),
    lastKeyword: z.optional(z.string().check(z.regex(/^[a-z][a-z0-9-]{0,39}$/))),
    heard: z.optional(heardSchema),
    /** Lot ALL-IA: the affection and the conversation counters of the other AIs of the cast. */
    affections: z.optional(z.partialRecord(z.enum(otherCast), z.int().check(z.gte(0), z.lte(100)))),
    heardBy: z.optional(z.partialRecord(z.enum(otherCast), heardSchema)),
    override: z.optional(z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)])),
    posts: z.array(z.strictObject({ ...ziaMessage, at: positive, via: z.enum(['network', 'speaker']), speaker: z.optional(id), answered: z.optional(z.int().check(z.gte(0), z.lt(ZIA_LIMITS.choices))), replied: z.optional(z.string().check(z.maxLength(ZIA_LIMITS.replied))) })).check(z.maxLength(ZIA_LIMITS.history * aiCastIds.length * 2)),
    pending: z.array(z.strictObject(ziaMessage)).check(z.maxLength(ZIA_LIMITS.pending)),
  })),
  /** Lot DG-1 (docs/98): the dialogues running, and the faces their nodes show; absent while none runs. */
  dialogues: z.optional(z.strictObject({
    runs: z.array(z.strictObject({ dialogue: id, node: id, until: z.optional(finite), seq: z.optional(z.int().check(z.gte(-1))),
      loops: z.optional(z.record(id, z.int().check(z.gte(0)))), rest: z.optional(finite), nudged: z.optional(z.int().check(z.gte(0))) })).check(z.maxLength(32)),
    faces: z.optional(z.partialRecord(z.enum(aiCastIds), z.strictObject({ face: z.enum(faceIds), until: finite }))),
    picks: z.optional(z.record(z.string().check(z.maxLength(140)), z.int().check(z.gte(1)))),
  })),
  /** LIENS-15: a reaction ended the play, for this reason (empty: none given). */
  failure: z.optional(z.string().check(z.maxLength(1000))),
  /** Statistics of the play (Z-12); absent while nothing was counted. */
  stats: z.optional(z.strictObject({
    values: z.partialRecord(z.enum(statIds), z.number().check(z.gte(0))),
    rooms: z.array(id).check(z.maxLength(64)),
    track: z.optional(z.tuple([z.number(), z.number(), z.number(), z.number(), z.number(), z.number()])),
    peak: z.optional(z.number()),
    roomTimes: z.optional(z.record(id, z.number().check(z.gte(0)))),
    boards: z.optional(z.record(id, z.number().check(z.gte(0)))),
    at: z.optional(z.number().check(z.gte(0))),
  })),
  /** Messages of the reactions being shown. */
  sayings: z.optional(z.array(z.strictObject({ text: z.string().check(z.maxLength(2000)), start: positive, seconds: positive, style: z.optional(z.enum(['title', 'note', 'party', 'big'])) }))),
});

export type WorldSnapshot = z.infer<typeof worldSnapshotSchema>;

/** Player-issued actions, validated by World and consumed at the start of a simulation tick. */
export type WorldAction =
  | { readonly type: 'interact'; readonly entity: string }
  /** Focus panel: go to step `index` of a crank or lever detent (validated by World). */
  | { readonly type: 'set-step'; readonly entity: string; readonly index: number }
  /** MAINS-7: E held on a crank of several turns keeps it turning, a step every 5 ticks (`back`: the other way), until let go (`on` false). */
  | { readonly type: 'operate'; readonly entity: string; readonly on: boolean; readonly back?: boolean }
  /** Floor panel of the lift the robot rides (lot ESC-3): go to stop `stop`, counted from the bottom. */
  | { readonly type: 'call-lift'; readonly entity: string; readonly stop: number }
  /** Keypad panel (v18): the number typed and confirmed (an integer of at most `digits` digits). */
  | { readonly type: 'enter-number'; readonly entity: string; readonly value: number }
  /** Focus panel: one explicit operation of an AGI-R console (`item`: the floppy to insert). */
  | { readonly type: 'console'; readonly entity: string; readonly op: 'power-on' | 'power-off' | 'eject' | 'insert'; readonly item?: string }
  /** Arms out or stowed (R, RIG-12); without `out`, the other way round. The gripper needs them out. */
  | { readonly type: 'arms'; readonly out?: boolean }
  /** G: takes the thing in front with a free hand, else puts the last one down; `entity`: that thing, taken or put down (MAINS-2). */
  | { readonly type: 'grip'; readonly entity?: string }
  | { readonly type: 'rotate-grip'; readonly direction: -1 | 1 }
  /** G held then let go (MAINS-8): throws that thing held where the head looks, `power` from 0 to 1. */
  | { readonly type: 'throw'; readonly entity: string; readonly power: number }
  /**
   * Older replays only: a projected photo reaching a reader. World now finds the reader itself
   * from the projector state (lot O0); the action is still accepted.
   */
  | { readonly type: 'read-photo'; readonly entity: string; readonly code: string }
  /** A photo just taken: what the geometry found in its frame (never pixels). */
  | { readonly type: 'photo'; readonly content: PhotoContent }
  /** Records the last photo on the active photo floppy (carried, not write-protected). */
  | { readonly type: 'memorize' }
  /** Brings back the photo before the last one taken (`last`) or recorded on the floppy (`memory`). */
  | { readonly type: 'photo-undo'; readonly slot: 'last' | 'memory' }
  /** Projector switch, throw ratio, corrections or projected slot. */
  | ({ readonly type: 'projector' } & ProjectorChange)
  /** Terminal answers resolve immediately for the dialog and are logged before the next tick. */
  | { readonly type: 'answer'; readonly entity: string; readonly text: string }
  /** Neck up or down by one step (refused if the head would hit something). */
  | { readonly type: 'head'; readonly direction: -1 | 1 }
  /** Takes another robot mode allowed by the level (ADR 0092); refused if rising would hit something. */
  | { readonly type: 'mode'; readonly mode: RobotModeId }
  /** E with nothing in reach (ES-4): folds R-01 in front of a duct or a stairwell, stands it up after. */
  | { readonly type: 'fold' }
  | { readonly type: 'lamp' }
  /** A laser shot (docs/165) towards `at`, what was at the centre of the player's view (m, world). */
  | { readonly type: 'laser'; readonly at: readonly [number, number, number] }
  /** Power of the head lamp (HJ-1, `LAMP_POWERS`): normal (0) or boost (1); the boost lights the lamp. */
  | { readonly type: 'lamp-power'; readonly power: 0 | 1 }
  /** Head aim (radians: yaw, pitch, roll), clamped to its limits: camera, lamp and projector follow it. */
  | { readonly type: 'aim'; readonly yaw: number; readonly pitch: number; readonly roll: number }
  /**
   * A jump (Space), only from the ground: a short press hops, holding Space charges it (`power`
   * 0..1, up to 45 cm). It rises as high as the room above the head allows.
   */
  | { readonly type: 'jump'; readonly power?: number }
  /**
   * A programmable terminal (docs/47): walk to it, connect, type a line, pick a choice, ask a hint,
   * leave. Resolved at once (the UI answers in the same frame) and logged before the next tick.
   */
  | { readonly type: 'terminal'; readonly entity: string; readonly op: 'approach' | 'cancel' | 'connect' | 'disconnect' | 'submit' | 'choose' | 'hint'; readonly text?: string; readonly choice?: string }
  /** Jumps a skippable cinematic to its end (docs/39): the only action a control lock lets through. */
  | { readonly type: 'cinematic-skip' }
  /** Opens the start capsule (v74, ADR 0148): a click on the picture; the first move does it too. */
  | { readonly type: 'capsule-start' }
  /** Answers message `seq` of ZIA with its choice `choice` (lot Z-6): refused without her network. */
  | { readonly type: 'zia-answer'; readonly seq: number; readonly choice: number }
  /** ZA-3: the player writes to ZIA on the phone (her keywords answer). */
  | { readonly type: 'zia-type'; readonly text: string; readonly to?: AiCastId | undefined };
