import { mobileRobot } from './mobile-robots';
import { JACK_ANGLE, JACK_MODES, JACK_MOTIONS, JACK_PERIOD } from './jacks';
import { grainLevelSchema, grainZoneSchema } from './material-grain';
import { audioCost, MAX_AUDIO_SETTINGS_KIB } from './resources/audio-cost';
import { ACTION_SOUNDS, CUES, MAX_SOUND_LAYERS, MAX_SOUND_REACH, MAX_SOUND_VARY, MIN_SOUND_REACH, type VariantId } from './sound-cues';
import { textWidth } from './live-text';
import * as z from 'zod/mini';
import { kitAssetFits, kitAssetIds, logicMechanisms } from './asset-kit';
import { FITTING_SIDES, FITTINGS } from './fitting-kinds';
import { EXIT_ANSWER, EXIT_NOTE } from './exit-words';
import { CLERK_CODE, CLERK_EXITS, CLERK_REFUSAL, CLERK_TEXT } from './clerk';
import { armPlaces, MAX_PARTS, PART_MARKS, PART_MERGE_MODES, PART_PASSAGES, PART_SHAPES, ZONE_VEHICLES } from './parts';
import { artworkIds, faces, frameStyles, IMAGE_ID, isPictureId, POSTER_ID, isSurfaceMaterial, markingSymbols } from './surface-materials';
import { bundledImage } from './image-library';
import { faceIds } from './console-faces';
import { isZiaScreenModel, ziaTints } from './zia-screens';
import { isProjector, pictureFormats } from './projectors';
import { clipIds } from './screen-clips';
import { aiCastIds } from './ai-cast';
import { VOICE_LIMITS, voiceBases } from './voix/voices';
import { scoreSettingsSchema } from './score-board';
import { SILL, WINDOW_LOOKS, WINDOW_VIEWS } from './windows';
import { SPEAKER_REACH_LIMITS, ZIA_ZONES, ziaRepliesSchema } from './zia';
import { GENERATIONS } from './mini-game-generations';
import { ALL_MINI_GAME_IDS, validCatalogue, MINI_GAME_SIZES, WINDOW_FRAMES, WINDOW_SIZES } from './mini-games';
import { CYCLE_MACHINES, TABLE_KINDS } from './tables/kinds';
import { ziaKeywordsSchema } from './zia-keywords';
import { dialoguesSchema } from './dialogues';
import { statsSettingsSchema } from './play-stats';
import { musicSchema } from './music';
import { tuneSchema } from './tune';
import { SOUND_LOOPS } from './sound-loops';
import { MAX_PART_REPEAT, MAX_SOUND_PARTS, soundBankIssues } from './sound-bank';
import { MAX_SOUND_FILE_CHARS, MAX_SOUND_FILES, SOUND_FILE_ID, SOUND_FILE_MIMES, SOUND_LICENSES, type SoundFileId } from './sound-files';
import { capabilityIds, capabilitySourcesSchema, capabilityStartSchema, IDLE_DELAY } from './level-settings';
import { handGesture } from './hand-traits';
import { carriable, HOLD_MAX, robotModesSchema } from './robot-modes';
import { robotDriveSchema } from './robot-drive';
import { moodSidesSchema, robotMoodsSchema, standingMoodsSchema, standingSidesSchema } from './robot-moods';
import { engineSettingsSchema } from './engine-settings';
import { neuralBootSettingsSchema } from './neural-boot-settings';
import { robotBootSettingsSchema } from './robot-boot-settings';
import { resourceSettingsSchema } from './resources/profile';
import { lightLanguageSchema } from './light-language';
import { normalizeAnswer } from './answers';
import { MODEL_ID } from './model-manifest';
import { ANIMATION_LIMITS, animationsSchema } from './animation/schema';
import { validateAnimations } from './animation/validate';
import { memoriesSchema, motionsSchema, objectGroupsSchema, reactionsSchema, validateReactions, type Memory } from './reactions';
import { validateReactionClips } from './reaction-clips';
import { canCompanion, canMind, KNOCK_LIMITS } from './companion';
import { carryRefusal, COURIER_GAPS, COURIER_SPEEDS } from './couriers';
import { routeClip, routeLength } from './route-clips';
import { meshIssues, meshSchema } from './mesh-config';
import { SOUND_FAMILIES } from './material-sounds';
import { physicsIssues, physicsSchema, resolveSurface, STOPPED_BELT } from './physics-materials';
import { particlesSchema } from './particles';
import { terminalScenariosSchema, terminalsSchema, validateTerminals } from './terminals';
import { MIGRATION_ORDER, SCHEMA_BASE_VERSION } from './schema-version';

/** Font families of a text display: system fonts only, nothing downloaded (v94 adds `condensed` and `hand`). */
/**
 * Highest storey of a floor plan above the ground floor (greg 2026-12-18, PIECES-16: « je me
 * demande si on a vraiment besoin de mettre une limite comme ça sur le nombre d'étages ? »): 7,
 * so 8 storeys in all; a check relaxed, no conversion (it was 2).
 */
export const MAX_STOREY = 7;
/** Ducts of one level (8 until CONDUITS-24: a map that shows every kind of them needs more). */
export const MAX_DUCTS = 24;
export const TEXT_FONTS = ['sans', 'serif', 'mono', 'condensed', 'hand'] as const;
/**
 * Layouts of a paper (document display): `note` and `panel` (dark control board) since v15; v94
 * (lot AF-3, docs/77) adds a centred title, a bulleted list and four poster looks.
 */
/** Holders of a display (v95, lot AF-4): a thick plate, a desk tent, a plate leaning on a base. */
export const DISPLAY_SUPPORTS = ['plate', 'tent', 'tilted', 'stand', 'rollup', 'hanging'] as const;
/** Holders that stand or hang upright with their picture facing sideways (lots AF-4, AF-5). */
export const UPRIGHT_SUPPORTS: readonly string[] = ['tent', 'tilted', 'stand', 'rollup', 'hanging'];
/** Holders read from both sides: the back shows the front again, or its own `verso` (answer 244). */
export const TWO_SIDED_SUPPORTS: readonly string[] = ['tent', 'hanging'];
export const DOCUMENT_STYLES = ['note', 'panel', 'title', 'list', 'banner', 'boxed', 'alert', 'info'] as const;
/** Backgrounds of a board (lot AF-6, answer 242): whiteboard, slate, cork, canvas. */
export const BOARD_BACKGROUNDS = ['white', 'slate', 'cork', 'canvas'] as const;
/** How a picture fills its surface (lot AF-6): stretched, all of it shown, or cropped to fill. */
export const PICTURE_FITS = ['stretch', 'fit', 'fill'] as const;

// zod/mini keeps the startup bundle small; these helpers keep the schema readable.
/** As many as the view draws in one lot (rendering/slime/lot.ts). */
export const MAX_SLIMES = 32;
const num = (min: number, max: number) => z.number().check(z.gte(min), z.lte(max));
/** Bends of a slanted piece's bottom or top, in order along it. */
const shearBends = z.array(z.tuple([num(0, 1), num(0, 1)])).check(z.maxLength(6), z.refine(list => list.every(([at], index) => !index || at > list[index - 1]![0]), 'Ses plis se suivent d’un bout à l’autre.'));
const pos = (max: number) => z.number().check(z.gt(0), z.lte(max));
const int = (min: number, max: number) => z.int().check(z.gte(min), z.lte(max));
const text = (min: number, max: number) => z.string().check(z.minLength(min), z.maxLength(max));
const flag = (value: boolean) => z._default(z.boolean(), value);
const list = <T extends z.core.SomeType>(item: T, min: number, max: number) => z.array(item).check(z.minLength(min), z.maxLength(max));

const id = z.string().check(z.regex(/^[a-z][a-z0-9-]{0,63}$/));
/** What a character looks at and does by itself (PERS-B, docs/238 § 4). */
const lifeSchema = z.strictObject({
  /** The object it looks at instead of R-01; how fast its look turns (1: as made), how far aside (°). */
  watch: z.optional(id), turn: z.optional(num(0.2, 4)), reach: z.optional(num(0, 90)),
  /** How much it breathes (1: a little), and whether it blinks. */
  breath: z.optional(num(0, 3)), blink: z.optional(z.literal(true)),
  /** About how long between two of its little movements (s), and which ones: gestures of its own, or animations. */
  every: z.optional(num(2, 120)), plays: z.optional(list(id, 1, 8)),
});
/** Where a laser shot counts on a character, and how many of them make a blow (docs/238 § 7); every side, one shot, when absent. */
export const bodySides = ['front', 'back', 'left', 'right', 'top'] as const;
const armorSchema = z.strictObject({ sides: z.optional(list(z.enum(bodySides), 1, 5)), hits: z.optional(z.int().check(z.gte(2), z.lte(20))) });
/** What a « Calculer » block does with its two numbers (v31). */
export const calculations = ['add', 'subtract', 'multiply', 'min', 'max'] as const;
/** How a timer answers its input (v31). */
export const timerModes = ['hold', 'pulse', 'repeat'] as const;
const color = z.string().check(z.regex(/^#[0-9a-f]{6}$/i));
/** Designs of a moving belt (lot TAPIS-2, content/conveyor-look.ts); absent: chevrons. */
const beltLook = z.enum(['ribs', 'slats', 'rollers', 'links', 'arrows']);
/** Look and way of a duct's hatch (lot AC-5): every field optional, `{}` the plain rising panel. */
const hatchLook = {
  look: z.optional(z.enum(['grate', 'flap'])),
  slide: z.optional(z.enum(['down', 'left', 'right'])),
  tint: z.optional(color),
};
const hatchStyle = z.strictObject(hatchLook);
/** Bundled images must exist in the library; imported textures are checked when loaded. */
const knownPicture = (id: string) => !IMAGE_ID.test(id) || bundledImage(id) !== undefined || POSTER_ID.test(id);
const surfaceId = z.string().check(z.refine(id => isSurfaceMaterial(id) && knownPicture(id), 'Matériau de surface inconnu.'));
const pictureId = z.string().check(z.refine(id => isPictureId(id) && knownPicture(id), 'Image inconnue : texture importée (tex-…) ou image de la bibliothèque (img-…).'));
const coordinate = num(-100, 100);
const position = z.tuple([coordinate, coordinate, coordinate]);
const dimension = pos(100);

export const sequencePorts = ['a', 'b', 'c'] as const;

export const spectrum = z.enum(['red', 'green', 'blue', 'cyan', 'magenta', 'yellow', 'white']);

/**
 * Positions of a part moved by a number (v16, docs/35): degrees for a turning part, percent for a
 * slider's travel or a diaphragm's opening. Regular (`start`, then `step` per step) or a table
 * (value of step 1, 2, 3…). See content/positions.ts.
 */
const positionsSchema = z.union([
  z.strictObject({ start: num(-100000, 100000), step: num(-100000, 100000) }),
  z.strictObject({ table: list(num(-100000, 100000), 1, 32) }),
]);

const mechanisms = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('switch'), initial: z.boolean() }),
  /**
   * The way out of a level. `walk` (SORTIE-1, docs/183): taken by driving onto it, without E, a floor
   * hatch at the end of a duct for instance. `note` and `answer`: what the end-of-level table says
   * before its counters, a line then a word in large (the solution the next level asks for).
   * `mark` (CHOIX-30, greg 2026-12-30): a point « Fin du niveau » shows a green target on its floor in play.
   */
  z.strictObject({ type: z.literal('exit'), locked: flag(false), walk: z.optional(z.literal(true)), note: z.optional(text(1, EXIT_NOTE)), answer: z.optional(text(1, EXIT_ANSWER)), mark: z.optional(z.literal(true)) }),
  z.strictObject({
    type: z.literal('door'), travel: position,
    /**
     * v27 (docs/engine/28): a hinged leaf instead of a sliding one. `hinge` is the end of the leaf
     * that holds the hinges (along its long side), `toward` the side it opens to; open, the leaf
     * stands at 90° and collides there. `travel` is then ignored. v28: ±y too, a hinge line that
     * lies horizontal (hatch, barrier, drawbridge, top-hung flap).
     */
    swing: z.optional(z.strictObject({ hinge: z.enum(['+x', '-x', '+y', '-y', '+z', '-z']), toward: z.enum(['+x', '-x', '+y', '-y', '+z', '-z']) })),
    /** v27: duration of the opening and closing motion as drawn (s; 0.8 when absent, 0 jumps). Visual only. */
    seconds: z.optional(num(0, 10)),
  }),
  /** v16: the number received picks a position (percent of `travel`); before, an angle over `radians`. */
  z.strictObject({ type: z.literal('slider'), travel: position, positions: z.optional(positionsSchema), blocksLight: flag(false) }),
  z.strictObject({
    type: z.literal('terminal'), prompt: text(1, 240),
    answers: list(z.string().check(z.trim(), z.minLength(1), z.maxLength(80)), 1, 12),
    hint: z.optional(text(1, 240)),
    /**
     * Ghost Protocol (v13, docs/31-ghost-protocol.md): codes of a former, fictional installation.
     * When the level enables it, such a code gets `message` (or the level's) instead of « incorrect »,
     * and changes nothing in the room.
     */
    ghost: z.optional(z.strictObject({
      answers: list(z.string().check(z.trim(), z.minLength(1), z.maxLength(80)), 1, 4),
      message: z.optional(text(1, 240)),
    })),
    /**
     * Mini-game seen from above (lot E-7a, docs/73, greg answers 420–422): pressing E opens a
     * grid instead of the question; solving it gives the terminal's answer. `pipes`: tiles to turn
     * until the entry reaches the exit. `seed` draws the grid (always solvable); `reset`: the
     * grid starts again each time it is opened (otherwise it keeps its state).
     */
    grid: z.optional(z.strictObject({
      /**
       * MJ-2 (docs/86): the arcade games join the grid games (`size` is then their level). JEUX-3
       * (docs/115): 2 to 7, six levels from « Découverte » to « Maître » (3 to 6 before: still valid).
       */
      game: z.enum(ALL_MINI_GAME_IDS),
      generation: z.optional(z.enum(GENERATIONS)),
      size: int(MINI_GAME_SIZES[0], MINI_GAME_SIZES[MINI_GAME_SIZES.length - 1]!),
      seed: int(0, 999999),
      reset: z.optional(z.literal(true)),
      /** MJ-3 (docs/86, greg answer 563): the world keeps running during the game (paused otherwise). */
      live: z.optional(z.literal(true)),
      /** MJ-3 (answer 566): lives (misses, errors, balls…) and the score to reach, instead of the level's. */
      lives: z.optional(int(1, 9)),
      goal: z.optional(int(1, 99)),
      /** Docs/198: « Séquence » starts with this many lights instead of one (at most its length). */
      from: z.optional(int(1, 20)),
      /** MJ-3 (docs/86): a multi-game borne: the player chooses among these games (any one won solves it). */
      choice: z.optional(list(z.enum(ALL_MINI_GAME_IDS), 2, ALL_MINI_GAME_IDS.length)),
      /** MJ-6: never offer « Plus facile » after two losses (an arcade game offers it otherwise). */
      strict: z.optional(z.literal(true)),
      /** MJ-1 (docs/86): the 2D window the game opens in (type, size, colours); defaults when absent. */
      window: z.optional(z.strictObject({
        frame: z.optional(z.enum(WINDOW_FRAMES)),
        size: z.optional(z.enum(WINDOW_SIZES)),
        background: z.optional(color),
        frameColor: z.optional(color),
        accent: z.optional(color),
      })),
    }).check(z.refine(validCatalogue, 'Catalogue incompatible. Choisissez un jeu disponible pour cette génération et des choix distincts incluant ce jeu. Restaurez le profil de fenêtre de la génération.'))),
    /**
     * LOGIQUE-1 (docs/164): the components table. E opens a board where the player lays gates and
     * wires until the output gives the result asked; done, it gives the terminal's answer.
     * `level` 0 (Découverte) to 5 (Maître); `seed` draws the result (always solvable).
     */
    circuit: z.optional(z.strictObject({
      level: int(0, 5),
      seed: int(0, 999999),
      /** CIRCUIT-2: written by the author instead of drawn: the output of each row (A first, 00 01 10 11), and the drawer. */
      own: z.optional(z.strictObject({
        result: z.string().check(z.regex(/^(?:[01]{4}|[01]{8}|[01]{16})$/)),
        drawer: list(z.enum(['and', 'or', 'xor', 'not']), 1, 7),
      })),
      reset: z.optional(z.literal(true)),
      live: z.optional(z.literal(true)),
    })),
    /**
     * TABLES-1 (docs/194): a puzzle table of the same family. E opens its board: pieces
     * of a drawer to lay until the board gives the result asked; done, it gives the terminal's answer.
     * `kind`: which table; `level` 0 (Découverte) to 5 (Maître); `seed` draws it (always solvable).
     */
    table: z.optional(z.strictObject({
      kind: z.enum(TABLE_KINDS),
      level: int(0, 5),
      seed: int(0, 999999),
      /** TABLES-2: the machine whose own cycle a Grafcet table asks, in place of a drawn one. */
      cycle: z.optional(z.enum(CYCLE_MACHINES)),
      reset: z.optional(z.literal(true)),
      live: z.optional(z.literal(true)),
    })),
  }),
  z.strictObject({ type: z.literal('boolean-select') }),
  /** v16: number `a`, or `b` while `select` is on (« Sélecteur de nombre »; `angle-select` before). */
  z.strictObject({ type: z.literal('number-select') }),
  /** v16: on → 1, off → 0 (to add switches up, or compare them). */
  /**
   * v31 (docs/43): the number given when the input is off and when it is on (0 and 1 before).
   * Without a link it gives `low`: a constant.
   */
  z.strictObject({ type: z.literal('to-number'), low: z._default(num(-9999, 9999), 0), high: z._default(num(-9999, 9999), 1) }),
  z.strictObject({ type: z.literal('lamp') }),
  /**
   * Articulated imported model (v19, P3b/P3c, docs/37): the parts and clips of its model follow a
   * yes/no input `in` and a number input `value`, as its manifest says. Visual only: the entity
   * box stays its collision and the logic never reads the pose.
   */
  z.strictObject({ type: z.literal('articulated') }),
  z.strictObject({ type: z.literal('photo-clue'), code: id }),
  /** Active while a photo of the matching `photo-clue` is projected on it (code check, no pixels). */
  z.strictObject({ type: z.literal('photo-reader'), code: id }),
  /**
   * Portable item. With `disk` it is a floppy: carried like any item, inserted into an AGI-R
   * console. Its content is game data (never code); `face` is the console reaction on reading.
   */
  z.strictObject({ type: z.literal('item'),
    /**
     * Object that travels with the robot from room to room (« item différé »): rooms of a
     * campaign that declare the same `key` share one object. `home: false` means it starts in
     * another room and only appears here once the robot brings it in.
     */
    carry: z.optional(z.strictObject({ key: id, home: z._default(z.boolean(), true) })),
    disk: z.optional(z.strictObject({
    /** `photo`: the red photo memory: carried, it keeps one photo of the robot besides the last one. */
    kind: z.enum(['memory', 'capability', 'system', 'access', 'blank', 'corrupt', 'photo']),
    label: text(1, 24),
    text: z.optional(text(1, 240)),
    face: z.optional(z.enum(faceIds)),
    /** Picture shown on the screen once read (plan, photo…), in phosphor green unless `colour`. */
    image: z.optional(z.enum(artworkIds)),
    colour: z.optional(z.boolean()),
    /**
     * Photo floppy only: a photo recorded by the room author (an image of the library or an
     * imported texture, and the clue code it stands for, if any). The robot projects it while it
     * carries the floppy, like one of its own photos.
     */
    photo: z.optional(z.strictObject({ image: pictureId, code: z.optional(id) })),
    /** Photo floppy only: write-protected, the robot cannot record over its photo. */
    writeProtected: z.optional(z.boolean()),
    /**
     * `capability` floppy only: the robot capability it installs once inserted into a powered AGI-R
     * console that accepts it (docs/30-parametres-niveau.md § 3 bis). Without it the floppy stays
     * decorative, as before v12.
     */
    grants: z.optional(z.enum(capabilityIds)),
  }).check(z.refine(disk => disk.grants === undefined || disk.kind === 'capability', {
    message: 'Seule une disquette de capacité accorde une capacité.', path: ['grants'],
  }))) }),
  /**
   * AGI-R console (the AI's face). E powers it on, inserts a carried floppy, ejects it, or powers
   * it off. Output: powered with an accepted floppy inside. Only the `faces` listed are ever drawn.
   */
  z.strictObject({
    type: z.literal('ai-console'),
    power: flag(false),
    faces: list(z.enum(faceIds), 1, 16),
    idle: z._default(z.enum(faceIds), 'neutral'),
    accepts: z._default(list(id, 0, 8), []),
    greeting: z.optional(text(1, 120)),
  }),
  z.strictObject({ type: z.literal('socket'), item: id }),
  z.strictObject({ type: z.literal('not') }),
  /**
   * Gates. v32 (docs/43, lot AT-12): up to four inputs, `a` to `d`. `a` and `b` always count
   * (not linked: off, as before); `c` and `d` count once something is linked to them.
   * `and`: all of them. `or`: at least `atLeast` of them (1 when absent). `xor`: exactly one.
   */
  z.strictObject({ type: z.literal('and') }),
  z.strictObject({ type: z.literal('or'), atLeast: z.optional(int(1, 4)) }),
  z.strictObject({ type: z.literal('xor') }),
  /** v16: `a` + `b` (numbers; `angle-sum` before). v31: or their difference, product, smaller or larger one. */
  z.strictObject({ type: z.literal('sum'), operation: z._default(z.enum(calculations), 'add') }),
  /**
   * v16: compares the number received (« Comparateur »), replacing the angle window and threshold:
   * equal to, at least, at most, between `value` and `max`, or one of `values`.
   * v32 (lot AT-12): a number linked to its input `with` takes the place of `value` for « equal »,
   * « at least » and « at most » — two numbers compared with each other.
   */
  z.strictObject({
    type: z.literal('compare'), mode: z.enum(['equal', 'at-least', 'at-most', 'between', 'one-of']),
    value: z.optional(num(-100000, 100000)), max: z.optional(num(-100000, 100000)), values: z.optional(list(num(-100000, 100000), 1, 32)),
    /** « Égal à » within this margin (v21); absent: exactly equal, as before. */
    tolerance: z.optional(num(0, 100000)),
  }).check(z.refine(item => item.mode === 'one-of' ? item.values !== undefined : item.value !== undefined && (item.mode !== 'between' || (item.max !== undefined && item.max >= item.value)),
    'Comparateur : une valeur (et un maximum pour « entre », une liste pour « l’un de »).'),
  z.refine(item => item.tolerance === undefined || item.mode === 'equal', 'Comparateur : la tolérance ne vaut que pour « égal à ».')),
  z.strictObject({ type: z.literal('plate') }),
  /**
   * Invisible trigger volume (shown in the editor only): active while the robot is inside. A
   * duct's volume (`duct`, v63) also holds the robot view.
   */
  /**
   * `pit` (v97, lot P-3): a hole into the dark, drawn black on the ground. R-01 that lands in it
   * has fallen: back to where it last stood safely, or « déconnexion » (`settings.fall`).
   */
  z.strictObject({
    type: z.literal('zone'), duct: z.optional(z.literal(true)), fold: z.optional(z.literal(true)), pit: z.optional(z.literal(true)),
    /**
     * Lot P-3b (greg answer 214): a point the author places where R-01 goes on after a fall
     * once it went through it (the last one it went through); none yet, the last safe place.
     */
    checkpoint: z.optional(z.literal(true)),
    /** Lot PF-2b (greg answer 728): this pit's own fall time, in place of the level's `fallHold`. */
    hold: z.optional(num(0, 3)),
    /**
     * Lot PLATEFORMES-1 (note 40 of greg): this pit's own rule, in place of the level's \`fall\`;
     * \`disconnect\`: a track touching it cuts R-01's link. Optional, no migration.
     */
    fall: z.optional(z.enum(['checkpoint', 'disconnect'])),
    /** Lot USINE-1: watches for the vehicles of the level (robots on a route) instead of R-01; `loaded` or `empty`, only those. */
    vehicle: z.optional(z.enum(ZONE_VEHICLES)),
    /** Lot USINE-3 (docs/172): watches for the pieces of a production line instead of R-01; one shape, or any. */
    part: z.optional(z.enum(['any', ...PART_SHAPES])),
    /** Only the pieces of about this colour. */
    partColor: z.optional(z.string().check(z.regex(/^#[0-9a-f]{6}$/))),
    /** Only the pieces a machine left this on. */
    partMark: z.optional(z.enum(PART_MARKS)),
  }),
  /**
   * Workshop capsule of R-01 (v74, ADR 0148, docs/66, content/capsule.ts): the crate R-01 starts
   * in (`start`, one per level: closed until the player clicks or drives, then it opens and its
   * soft light comes on) and a recharge station. Docked on its two contacts and standing still,
   * R-01 takes energy from `reserve` (battery units) and is full in `rechargeSeconds`. Its
   * output is on while it is open.
   */
  z.strictObject({
    type: z.literal('capsule'), start: flag(false), opening: z._default(z.enum(['facade', 'full']), 'full'),
    openSeconds: z._default(num(0.5, 5), 1.6), reserve: z._default(num(0, 1000000), 100000),
    rechargeSeconds: z._default(num(1, 9.9), 8), light: flag(true),
    /**
     * CX-2 (greg, réponse 500): out of a start capsule that opens only at the front, R-01 stands up
     * again into the level's start mode when it unfolds (the tall tank). `false`: it stays folded
     * (compact), seen through its eyes. Absent = true.
     */
    standUp: z.optional(z.boolean()),
    /**
     * Out of a start capsule that opens only at the front, R-01 looks down; `true`: it raises its
     * head by itself while the door opens (greg, 2026-12-27). Absent: the player raises it.
     */
    raiseHead: z.optional(z.literal(true)),
  }),
  /**
   * Hidden teleport (v64, docs/57 § 2.3): R-01 crossing the box's middle plane across `axis`, going
   * the way of `direction`, is moved to `target` at the same offset, turned by `turn` quarter turns
   * (its heading too). Generated by the floor plan between two ducts.
   */
  z.strictObject({
    type: z.literal('teleport'), axis: z.enum(['x', 'z']), direction: z.union([z.literal(1), z.literal(-1)]),
    target: position, turn: int(0, 3),
    /** A hole into the dark (v90, PL-21): R-01 is « déconnecté », back at its start; `target` is unused. */
    lost: z.optional(z.literal(true)),
  }),
  /**
   * Block pushed by the robot: by driving into it (it slides ahead), or by one step per press of E
   * (`step`, v39, ADR 0086: 2 to 10 cm; absent: 5 cm). `weight` is its logical mass on plates.
   */
  z.strictObject({ type: z.literal('push-block'), weight: pos(100), step: z.optional(num(0.02, 0.1)) }),
  z.strictObject({ type: z.literal('weight-plate'), threshold: pos(1000) }),
  z.strictObject({
    type: z.literal('facing-sensor'), range: pos(20),
    halfAngle: pos(Math.PI / 2),
  }),
  /**
   * Surveillance camera (v29, docs/engine/29): sees R-01 inside its view cone (`range`, half-angle
   * `halfAngle`) when nothing solid stands between them. Its head looks along the entity's front
   * turned by `yaw` (radians, towards +x for yaw > 0 when the front is +z), pitched down by `pitch`, and sweeps ±`sweep` radians about it, there and back in `period`
   * seconds; with `track` it follows R-01 while it sees it, within the same sweep. `cone` draws the
   * field of view on the scene. Input `in` (optional): powered. Output: R-01 seen.
   */
  z.strictObject({
    type: z.literal('security-camera'), range: z._default(num(0.5, 20), 4), halfAngle: z._default(num(0.05, 1.2), 0.35),
    yaw: z._default(num(-1.6, 1.6), 0), pitch: z._default(num(0, 1.4), 0.5), sweep: z._default(num(0, 3), 0.8), period: z._default(num(1, 120), 8),
    track: flag(true), cone: flag(true),
    // Lot CM-1 (greg 2026-12-12), optional, no schema bump: how far up and down from `pitch` the head
    // may turn while it follows R-01 (absent: anywhere from level to 80°), and the colour of its cone.
    tilt: z.optional(num(0, 1.4)), coneColor: z.optional(z.enum(['red', 'amber', 'green', 'blue', 'white'])),
  }),
  /**
   * Printer (v29, docs/engine/29): when its input turns on, it prints `sheet`, a marking of the room
   * that stays hidden until then, in `seconds`; the sheet is drawn sliding out of the printer to its
   * own place. It prints once. Output: printed.
   */
  z.strictObject({ type: z.literal('printer'), sheet: id, seconds: z._default(num(0.5, 30), 3) }),
  /**
   * CLERK at its counter (docs/197, no schema bump): R-01 within `range` in front of it has its file
   * checked. Input (absent: always good): the file is good. Output: validated, its exits open. Its
   * exits are its wires, A to D in their order; one listed in `exits` also waits for `when`. `code`
   * is what it shows once validated; `shut` closes the exits behind R-01. CLERK-2: `call` waits for E
   * before it looks at the file, `refusal` is what it says when it turns it down.
   */
  z.strictObject({
    type: z.literal('clerk'), range: z._default(num(0.5, 4), 1.6), code: z.optional(z.string().check(z.minLength(1), z.maxLength(CLERK_CODE), z.regex(CLERK_TEXT))),
    shut: z.optional(z.literal(true)), call: z.optional(z.literal(true)), refusal: z.optional(z.string().check(z.minLength(1), z.maxLength(CLERK_REFUSAL))),
    exits: z.optional(z.array(z.strictObject({ door: id, when: id })).check(z.minLength(1), z.maxLength(CLERK_EXITS))),
  }),
  /**
   * Z-PET (docs/199, no schema bump): the small toy that talks to R-01 within `range`. Input (absent:
   * always): it may be awake; off, it sleeps without a sound. Output: awake. `calm`: it says nothing by
   * itself but hello and goodbye. Its voice: `pitch` in semitones, `pace` (its moves too), `grain` of its old chip.
   */
  z.strictObject({
    type: z.literal('z-pet'), range: z._default(num(1, 6), 2.5), calm: z.optional(z.literal(true)),
    pitch: z.optional(num(-5, 5)), pace: z.optional(num(0.7, 1.4)), grain: z.optional(num(0, 2)),
  }),
  /**
   * Speaker or intercom (v30, docs/engine/30): when its input turns on, or when R-01 presses E on it,
   * it speaks `message` (a subtitle) and plays `tones`, a tune of digits 0–9 (32 at most since SO-M5)
   * (one note each, also written in the subtitle), for `seconds` at least. Output: speaking.
   */
  z.strictObject({
    type: z.literal('speaker'), message: text(1, 240), tones: z._default(z.string().check(z.regex(/^[0-9]{0,32}$/)), ''),
    seconds: z._default(num(1, 30), 4),
    /** How the tune sounds (SO-M1): instrument, scale, key, tempo, note lengths, accompaniment, echo. */
    tune: z.optional(tuneSchema),
    /**
     * A music of up to four tracks (MUSIQUE-1, docs/136), instead of the tune. In a loop, it is a
     * background: it plays while the input is on (always without a link) and announces nothing.
     */
    music: z.optional(musicSchema),
    /**
     * How the AIs speak through it (lot RESEAU-1, docs/213, optional field: no new version). `reach`:
     * how far it carries their words in its room (m; absent: `SPEAKER_REACH`). `who`: the AIs that
     * may use it (absent: all; empty: none, it only makes its own announcements).
     */
    ai: z.optional(z.strictObject({
      reach: z.optional(num(...SPEAKER_REACH_LIMITS)),
      who: z.optional(z.array(z.enum(aiCastIds)).check(z.maxLength(aiCastIds.length))),
    })),
  }),
  /**
   * `hold`: on once the input has stayed on for `seconds`. v31 (docs/43) — `pulse`: on for
   * `seconds` from each time the input turns on; `repeat`: on then off, `seconds` per cycle,
   * while the input is on (always, without a link).
   */
  z.strictObject({ type: z.literal('signal-timer'), seconds: num(0.1, 120), mode: z._default(z.enum(timerModes), 'hold') }),
  /** `set` and `reset` are levels; `toggle` (v31) flips the memory each time it turns on. */
  z.strictObject({ type: z.literal('latch'), initial: flag(false) }),
  /**
   * v31 (docs/43): a number that remembers. +1 each time `up` turns on, −1 for `down`, back to
   * `min` while `reset` is on. Kept between `min` and `max`: it stops there, or goes round (`wrap`).
   */
  /** `memory` (docs/206): it shows this counter of the level, the time left of a race, instead of counting. */
  z.strictObject({ type: z.literal('count'), min: z._default(int(-999, 999), 0), max: z._default(int(-999, 999), 9), wrap: flag(false), memory: z.optional(id) }),
  /**
   * v31 (docs/43): what the level itself says. `started`: on from the first step of the level;
   * `complete`: every objective is proven; `objective`: the step `step` of the objectives is.
   */
  z.strictObject({ type: z.literal('game-state'), read: z.enum(['started', 'complete', 'objective']), step: z.optional(id) }),
  z.strictObject({ type: z.literal('tick-delay'), initial: flag(false) }),
  z.strictObject({ type: z.literal('sequence'), steps: list(z.enum(sequencePorts), 2, 16) }),
  z.strictObject({ type: z.literal('counter'), presses: int(2, 32) }),
  z.strictObject({ type: z.literal('timed-button'), seconds: num(0.1, 120) }),
  /**
   * v18 (docs/35, SN-3): multi-step controls that send a number. A rotary selector has named
   * positions (its panel shows the names); a step button goes to its next step at each press and
   * back to 1 after the last; a keypad sends the number typed and confirmed (0 before).
   */
  /** `face` (docs/195): the names written around the knob, and a title under it; R-01 then turns it both ways without a panel. */
  z.strictObject({ type: z.literal('selector'), axis: z.enum(['x', 'y', 'z']), labels: list(text(1, 16), 2, 12), face: z.optional(z.strictObject({ title: z.optional(text(1, 24)) })) }),
  z.strictObject({ type: z.literal('step-button'), count: int(2, 12), labels: z.optional(list(text(1, 16), 2, 12)) })
    .check(z.refine(item => item.labels === undefined || item.labels.length === item.count, 'Bouton à crans : un nom par cran.')),
  z.strictObject({ type: z.literal('keypad'), digits: int(1, 6) }),
  z.strictObject({ type: z.literal('projector'), radians: num(-7, 7), elevation: z.optional(num(-Math.PI / 2, Math.PI / 2)), range: dimension, controlled: flag(false) }),
  /**
   * Photo projector with a floppy slot (v22, docs/engine/20): it projects the photo of the photo
   * floppy the robot inserts, from its own pose, like the robot projector (same projections, same
   * sensors, the cap of 3 projections per room shared with the robot). `throwRatio`: distance over
   * picture width. `controlled`: lit only while its input is active. Output: it projects.
   */
  z.strictObject({ type: z.literal('photo-projector'), radians: num(-7, 7), elevation: z.optional(num(-Math.PI / 2, Math.PI / 2)), throwRatio: num(0.6, 2.5), controlled: flag(false) }),
  /**
   * Beam detector. `threshold` (v11): least concentration of the beam, relative to its width at
   * the source (1); a lens or a concave mirror concentrates it up to 16 (lot O3).
   */
  /** `keep`: once lit by a laser shot, it stays lit (LIENS-36); absent, half a second. */
  z.strictObject({ type: z.literal('receiver'), spectrum: z.optional(spectrum), threshold: z.optional(num(0, 16)), keep: z.optional(z.boolean()) }),
  /**
   * Colour filter. v11 (lot O4): `rgb`, the transmission of each channel (0–1), overrides
   * `spectrum` (neutral density: equal values below 1; any custom colour). It also filters the
   * part of a projected photo that goes through it.
   */
  z.strictObject({
    type: z.literal('optical-filter'), spectrum,
    controlled: flag(false),
    rgb: z.optional(z.tuple([num(0, 1), num(0, 1), num(0, 1)])),
  }),
  /**
   * Beam splitter (v11, lot O5): a semi-reflecting plane like a mirror turned around `axis` by its
   * angle input; `reflect` of the light goes back like a mirror, the rest goes through.
   */
  z.strictObject({ type: z.literal('splitter'), axis: z.enum(['x', 'y', 'z']), reflect: z._default(num(0.05, 0.95), 0.5), positions: z.optional(positionsSchema) }),
  /**
   * Prism (v11, lot O5) in the plane of its box, turned around `axis` by its angle input: it turns
   * the light by `deviation` (radians) around its up axis; `dispersion` spreads a laser's colours
   * (red turned less, blue more). A projected photo is only turned (no dispersion of a photo).
   */
  z.strictObject({ type: z.literal('prism'), axis: z.enum(['x', 'y', 'z']), deviation: num(-1.5, 1.5), dispersion: z._default(num(0, 0.5), 0), positions: z.optional(positionsSchema) }),
  /**
   * Diaphragm or mask (v11, lot O4): an opaque plate in the plane of its box (turned around
   * `axis` like a mirror at rest) with one opening at its centre, `diameter` across (circle or
   * square). v16: with a linked number, the opening follows `positions` (percent, a tenth at least).
   */
  z.strictObject({
    type: z.literal('aperture'), axis: z.enum(['x', 'y', 'z']), diameter: pos(2),
    shape: z._default(z.enum(['circle', 'square']), 'circle'), positions: z.optional(positionsSchema),
  }),
  /**
   * Photosensitive matrix (v11, lot O4): `columns` × `rows` cells on the face `facing` of its
   * box; `pattern` gives each cell, row by row from the top left: 1 lit, 0 dark, ? either. Output:
   * the robot projector draws the pattern (geometry and authored picture content, never pixels).
   */
  z.strictObject({
    type: z.literal('photo-matrix'), facing: z.enum(['+x', '-x', '+y', '-y', '+z', '-z']),
    columns: int(2, 5), rows: int(2, 5),
    pattern: z.string().check(z.regex(/^[01?]{4,25}$/)),
  }),
  z.strictObject({
    type: z.literal('crank'), axis: z.enum(['x', 'y', 'z']),
    stops: int(2, 32),
    /** Steps to a turn (MAINS-7): more steps than that, several turns, and E held keeps turning it. Absent: one turn, `stops` steps. */
    perTurn: z.optional(int(4, 32)),
    /** It stops at both ends instead of going round (MAINS-7). */
    ends: z.optional(z.literal(true)),
  }),
  z.strictObject({
    type: z.literal('lever'), axis: z.enum(['x', 'y', 'z']),
    detents: list(num(-Math.PI, Math.PI), 2, 12)
      .check(z.refine(values => values.every((value, i) => i === 0 || value > values[i - 1]!), 'Crans strictement croissants requis.')),
  }),
  z.strictObject({
    type: z.literal('gear'), axis: z.enum(['x', 'y', 'z']),
    /** v16 (« Transmission ») : the number received × `ratio` + `offset`. */
    ratio: num(-16, 16).check(z.refine(value => value !== 0)),
    offset: z._default(num(-1000, 1000), 0),
    /** Its visible orientation for the number received (degrees): a turning shape casting a shadow, a gear. */
    positions: z.optional(positionsSchema),
  }),
  /**
   * Mirror turning around `axis` with its angle signal. v11 (lot O3): `curvature`, radius of a
   * spherical mirror in metres, positive concave (focus at curvature / 2), negative convex, 0 or
   * absent plane; `reflectance`, share of the light sent back. Optics are analytic: the mesh never
   * changes the result.
   */
  z.strictObject({ type: z.literal('mirror'), axis: z.enum(['x', 'y', 'z']), curvature: z.optional(num(-20, 20)), reflectance: z.optional(num(0.05, 1)),
    /** Gimbal (lot O6): input `tilt` pitches the mirror around its horizontal axis, by `tiltPositions` (v16). */
    gimbal: z.optional(z.boolean()),
    /** v16: orientation by number received (degrees); `tiltPositions` for input `tilt`. */
    positions: z.optional(positionsSchema), tiltPositions: z.optional(positionsSchema) }),
  /**
   * Thin lens (v11, lot O3) in the plane of its box (width × height), turning around `axis` with
   * its angle signal like a mirror. `focal` in metres, positive converging, negative diverging;
   * `form` spherical, or cylindrical with power only across (`horizontal`) or up (`vertical`).
   */
  z.strictObject({
    type: z.literal('lens'), axis: z.enum(['x', 'y', 'z']),
    focal: num(-20, 20).check(z.refine(value => Math.abs(value) >= 0.05, 'Focale de 5 cm au moins (en valeur absolue).')),
    form: z._default(z.enum(['spherical', 'cylindrical']), 'spherical'),
    power: z._default(z.enum(['horizontal', 'vertical']), 'horizontal'),
    transmission: z._default(num(0.05, 1), 0.95),
    positions: z.optional(positionsSchema),
  }),
  /**
   * Vertical platform. `signal`: rises while its input is active; `cycle`: travels up and down
   * forever; `auto`: rises when the robot stands on it, comes back down after it leaves.
   */
  z.strictObject({
    type: z.literal('elevator'), mode: z.enum(['signal', 'cycle', 'auto']),
    travel: pos(100), speed: z._default(pos(5), 0.5), dwell: z._default(num(0, 30), 1.5),
    /**
     * Stops between the bottom and the top (lot ESC-3, optional; heights over the bottom, m). `cycle`
     * waits at each one on the way; `auto` rises to the stop called (the floor panel), else to the top.
     */
    stops: z.optional(z.array(num(0.05, 100)).check(z.maxLength(16))),
    /** Floors shown on its panel that it never serves (lot ESC-3: a bigger building, out of reach). */
    fake: z.optional(z.array(text(1, 16)).check(z.maxLength(8))),
    /** Names of the floors it serves, bottom to top (lot ESC-3: its panel). */
    labels: z.optional(z.array(text(1, 40)).check(z.maxLength(18))),
    /** Call button of each floor, bottom to top (lot ESC-4, `auto`): its signal rising calls the lift there. */
    calls: z.optional(z.array(z.union([id, z.literal('')])).check(z.maxLength(18))),
    /**
     * What each floor shows of the cabin (lot ASC-1, docs/130), bottom to top: the landing doors and
     * the « présent » lamps that are on while the cabin waits there, off as soon as it is called away.
     * The lift leaves once they are shut. Optional, no migration.
     */
    landings: z.optional(z.array(z.array(id).check(z.maxLength(8))).check(z.maxLength(18))),
    /**
     * Lot ASC-3 (greg 2026-12-22: « ajouter un temps pour fermer les portes après un moment »): seconds
     * its landing doors stay open at a floor before they close by themselves (a call there opens them
     * again; never on R-01, a door does not close on it). Absent: open as long as it waits. Optional.
     */
    doorTime: z.optional(num(1, 60)),
  }),
  /**
   * Light source. Its colour is the entity colour; without input link it follows `on`. By default
   * a lamp is a « trace » (v62, ADR 0137): a faint light around its fitting, the ambience of the
   * room being carried by the fill suns. A lamp that must light a room, or cast a shadow for a
   * puzzle, says so with its own `intensity`, `range` and `shadows`.
   */
  z.strictObject({
    type: z.literal('light'), kind: z.enum(['point', 'spot']),
    style: z._default(z.enum(['bulb', 'ceiling', 'wall', 'floor', 'spot', 'strip']), 'bulb'),
    intensity: z._default(num(0, 20), 1.2), range: z._default(pos(20), 3),
    angle: z._default(num(0.05, 1.5), 0.6), yaw: z._default(num(-7, 7), 0), pitch: z._default(num(-Math.PI / 2, Math.PI / 2), -Math.PI / 2),
    on: z._default(z.boolean(), true), shadows: z._default(z.boolean(), false),
    /** A strip along a slope (CONDUITS-25, no schema bump): how far its end towards +x or +z is raised (radians). */
    lean: z.optional(num(-1.4, 1.4)),
  }),
  /** Active while lit by a room light or the robot lamp (geometry, never pixels). */
  /**
   * Active while lit by a room light or the robot lamp (geometry, never pixels). With `projector`
   * (v11), the robot projector's light counts too, directly or through mirrors (lot O2).
   */
  z.strictObject({ type: z.literal('light-sensor'), robotLamp: z._default(z.boolean(), true), projector: z.optional(z.boolean()), spectrum: z.optional(spectrum) }),
  /**
   * Painted marking on a face: text, symbol or imported texture. Output: visible. `clue` markings
   * are never reduced, merged or dropped; `reveal` shows them only under the robot lamp or a light.
   */
  z.strictObject({
    type: z.literal('decal'), facing: z.enum(['+x', '-x', '+y', '-y', '+z', '-z']),
    content: z.enum(['text', 'symbol', 'texture', 'artwork', 'document']),
    /** v15: up to 4 lines of 40 characters (one line of 24 before); `{memory-id}` shows a memory (VALEURS-1). */
    text: z.optional(z.string().check(z.minLength(1), z.maxLength(400),
      z.refine(text => text.split('\n').length <= 4 && text.split('\n').every(line => textWidth(line) <= 40), 'Texte : 4 lignes de 40 caractères au plus.'))),
    /**
     * Look of a `text` display (v15): family, weight, alignment, line height as a share of the
     * largest that fits (1), and an optional plate behind the text. The text colour is the
     * entity colour. Absent: bold sans-serif, centred, as large as fits, no plate (as before v15).
     */
    textStyle: z.optional(z.strictObject({
      /** v94 (lot AF-3): `condensed` and `hand`, system fonts too (answer 241). */
      font: z._default(z.enum(TEXT_FONTS), 'sans'),
      bold: z._default(z.boolean(), true),
      align: z._default(z.enum(['left', 'center', 'right']), 'center'),
      size: z.optional(num(0.2, 1)),
      background: z.optional(color),
      /** Each line smaller than the one above (an eye chart; docs/206). */
      taper: z.optional(z.literal(true)),
    })),
    symbol: z.optional(z.enum(markingSymbols)),
    /** Picture of a `texture` marking: imported texture (tex-…) or bundled image (img-…). */
    texture: z.optional(pictureId),
    /**
     * Superimposition screen (visual secrets): a photo showing image `image` projected on this
     * marking is the second transparency. With `snap`, a projection close enough (distance,
     * aim, picture size) is held exactly over the marking, like a projector's auto-alignment.
     */
    match: z.optional(z.strictObject({
      image: pictureId, snap: z._default(z.boolean(), true),
      /**
       * v11: the alignment also holds a projection that went through mirrors (lot O2). Off by
       * default, so the auto-alignment never solves a puzzle built on mirrors (docs/27 § 3).
       */
      through: z.optional(z.boolean()),
    })),
    /** Displays: posters, paintings, photos, plans (procedural) and paper documents. */
    artwork: z.optional(z.enum(artworkIds)),
    /** `panel`: dark signage where [Z], [Page↑]… are drawn as keyboard keys (control boards). */
    document: z.optional(z.strictObject({ title: text(1, 40), lines: list(z.string().check(z.maxLength(60)), 0, 12), style: z.optional(z.enum(DOCUMENT_STYLES)) })),
    frame: z._default(z.enum(frameStyles), 'none'),
    /**
     * Lot AF-6 (docs/77, optional fields): a board behind the text or symbol, or around a picture
     * that does not fill it (`board`, framed by `frame`); how an image fills the surface (`fit`,
     * stretched when absent) and, cropped, which part shows (`focus`, 0 to 1 across and down).
     */
    board: z.optional(z.enum(BOARD_BACKGROUNDS)),
    fit: z.optional(z.enum(PICTURE_FITS)),
    focus: z.optional(z.tuple([num(0, 1), num(0, 1)])),
    /**
     * v95 (lot AF-4, docs/77): what holds the picture. `plate` gives it a thickness (wall or door
     * plate: the entity's depth); `tent` is a desk plate folded in two, the picture on both slopes;
     * `tilted` leans it back on a low base. A `tent` or `tilted` stands on a top, facing sideways.
     */
    support: z.optional(z.enum(DISPLAY_SUPPORTS)),
    /**
     * Lot AF-5 (optional fields, no new version): `stand` is a lectern on a thin leg (answer 245), the picture leaning on its
     * top; `rollup` a roll-up banner on its cassette; `hanging` a poster hung from the ceiling by
     * two cables `cable` metres long (default 0.4), read from both sides. The back of a `tent` or a
     * `hanging` shows the front again, or `verso`: other words, paper or picture (answer 244).
     */
    cable: z.optional(num(0, 3)),
    verso: z.optional(z.strictObject({
      text: z.optional(z.string().check(z.minLength(1), z.maxLength(164),
        z.refine(text => text.split('\n').length <= 4 && text.split('\n').every(line => line.length <= 40), 'Texte : 4 lignes de 40 caractères au plus.'))),
      document: z.optional(z.strictObject({ title: text(1, 40), lines: list(z.string().check(z.maxLength(60)), 0, 12) })),
      artwork: z.optional(z.enum(artworkIds)),
      texture: z.optional(pictureId),
    })),
    clue: z._default(z.boolean(), false),
    reveal: z._default(z.enum(['always', 'robot-lamp', 'light']), 'always'),
    light: z.optional(id),
  }),
  /**
   * Animation controller (v25, docs/39): drives one clip of the room from the signal graph.
   * Inputs `start`, `stop`, `reset` act on their rising edge; `pause`, `enable`, `reverse` while
   * true; `speed` multiplies the clip speed; `progress` (0..1), when linked, places the clip
   * instead of letting time run. Output: the clip is playing. Sampled at the tick like a memory.
   */
  z.strictObject({
    type: z.literal('animation'), clip: id,
    /** `follow`: plays towards its end while `start` is true and back to its beginning otherwise (door, barrier, dimmer). */
    mode: z._default(z.enum(['trigger', 'follow']), 'trigger'),
  }),
  /** Yes/no read from a clip: its state, the tick of a loop, or one of its boolean signal tracks. */
  z.strictObject({ type: z.literal('animation-state'), clip: id, read: z.enum(['running', 'done', 'paused', 'waiting', 'error', 'loop', 'channel']), channel: z.optional(id) }),
  /** Number read from a clip: share played, time, markers passed, loops done, or a number signal track. */
  z.strictObject({ type: z.literal('animation-value'), clip: id, read: z.enum(['progress', 'time', 'step', 'loops', 'channel']), channel: z.optional(id) }),
  /**
   * Functional conveyor (v25): what stands on its top face (robot, pushed blocks, objects put
   * down) is carried along `axis` at `speed` m/s, reached with `acceleration`. Inputs: `in` runs
   * it (without link: `on`), `reverse` inverts it, `speed` replaces the speed (m/s). Output:
   * something is on the belt. Fixed-step and deterministic; no general physics. `approach` (v98,
   * greg's point 308): it runs only while R-01 is that close to it (m, round its top), and slows
   * to a stop once R-01 has gone.
   */
  z.strictObject({
    type: z.literal('conveyor'), axis: z.enum(['x', 'z']), speed: num(-3, 3), acceleration: z._default(num(0.1, 20), 2), on: flag(true), approach: z.optional(num(0.3, 5)),
    /** It takes the way R-01 comes by (docs/252): always away from the end R-01 stands at; the sign of `speed` is its way at rest. */
    twoWay: z.optional(z.literal(true)),
    /** The first belt of its line (lot TAPIS-4, optional): it takes its run, way and speed from the commands of that one. A wire of its own comes first. */
    lead: z.optional(id),
    /** Look only (lot CONVOYEURS-1): guide bars, mesh guards or solid sides along its edges; absent, bare. */
    sides: z.optional(z.enum(['guide', 'grid', 'wall'])),
    /** Look only (lot TAPIS-2): the design of its surface (absent: rubber with chevrons) and the colour of its marks. */
    look: z.optional(beltLook),
    tint: z.optional(color),
    /** Look only (lot CONVOYEURS-1): its legs go this far under its box, down to the floor (a belt in the air). */
    legs: z.optional(num(0, 20)),
    /**
     * Look only (lot CONVOYEURS-1): where its sides stay open at a corner of its line, in metres
     * from each end: [−side at its −end, −side at its +end, +side at its −end, +side at its +end].
     */
    sidesOpen: z.optional(z.tuple([num(0, 3), num(0, 3), num(0, 3), num(0, 3)])),
    /**
     * A curved belt (docs/223, content/belt-curve.ts), with `shape: 'curve'`: a quarter of a ring in
     * its square box, about the corner `centre` of it, `inner` metres from it. A positive speed
     * carries from x towards z round that corner; `axis` is then unused. `bank`: how high its outer
     * edge rises in the middle of the turn (m, within the box).
     */
    curve: z.optional(z.strictObject({ centre: z.tuple([z.literal([-1, 1]), z.literal([-1, 1])]), inner: num(0, 10), bank: z.optional(num(0, 2)) })),
  }),
  /**
   * Production lines (lot USINE-1, docs/161, ADR 0233): pieces that come, ride the conveyors, are
   * worked on, stacked and sent away. The number of pieces is fixed when the level opens (`count` of
   * each source); one that leaves goes back to its source. Moved by `runtime/part-flow.ts`, a family
   * loaded only by a level that has one of these.
   *
   * `part-source`: lets one of its `count` pieces fall from under it every `every` seconds, when the
   * place under it is free, in one of `colors` drawn at random. Input: `in` runs it (without link: always). Output: a piece just left.
   */
  z.strictObject({ type: z.literal('part-source'), shape: z.enum(PART_SHAPES), colors: list(color, 1, 12), count: z._default(int(1, 40), 12), every: z._default(num(0.5, 120), 8), size: z._default(num(0.1, 0.5), 0.24) }),
  /**
   * `part-station`: a machine over a belt that holds each piece `seconds`, then lets it go on, with
   * another `shape` (a grinder, a press) or `color` (a paint booth, an oven, little by little) when
   * given. `passage` (USINE-2): `top`, the pieces fall into it and come out under it; `through`, they
   * cross it without a stop, in `seconds` at least; `wrap`, it works on all that a vehicle stopped in it carries,
   * and says when that is done. Input: `in` runs it (without
   * link: always). Output: it is working.
   */
  z.strictObject({ type: z.literal('part-station'), seconds: z._default(num(0.2, 60), 2), shape: z.optional(z.enum(PART_SHAPES)), color: z.optional(color), passage: z.optional(z.enum(PART_PASSAGES)),
    /** Lot USINE-3: what it leaves on each piece, to be seen (a hole, a label…). Absent: nothing. */
    mark: z.optional(z.enum(PART_MARKS)),
    /** Lot USINE-3: how many pieces it takes to make one (a carton of four). Only where they stop. Absent: one. */
    gather: z.optional(int(2, 12)),
    /** Lot USINE-3: how many pieces it makes of each one (a carton of four, opened), of those that wait at its arrival. Only where they stop. Absent: one. */
    spread: z.optional(int(2, 12)),
    /** Lot USINE-3: a stopper keeps its piece until this machine, further on, is ready for one. Absent: `seconds`, no more. */
    feeds: z.optional(id),
    /** Lot USINE-3: a machine that checks: one piece out of this many gets the cross of a reject. Only where they stop one by one. Absent: none. */
    reject: z.optional(int(2, 20)),
    /** Lot USINE-3: the pieces a machine that pushes takes off the belt; the others go on. Absent: all. */
    part: z.optional(z.enum(PART_SHAPES)), partColor: z.optional(z.string().check(z.regex(/^#[0-9a-f]{6}$/))), partMark: z.optional(z.enum(PART_MARKS)) }),
  /**
   * `part-merge`: a volume over the junction of several belts that lets one piece in at a time:
   * from each belt in turn, the first come, or the belt that goes straight on first. Output: a piece is in it.
   */
  z.strictObject({ type: z.literal('part-merge'), mode: z._default(z.enum(PART_MERGE_MODES), 'alternate') }),
  /**
   * `part-arm`: takes the pieces that wait at the end of a belt within `reach` and stacks them on
   * the first of `onto` (pallets, vehicles, else a belt with room, one after the other) that stands in reach with room left: `columns` × `rows` ×
   * `layers`, one every `seconds`. Input: `in` runs it (without link: always). Output: nothing left to
   * fill in reach, so that a full vehicle leaves and an empty one comes. `stock`: it first puts a
   * pallet of that pile on the vehicle, and takes off the new pile one brings.
   *
   * With `from`, an arm with forks that moves whole pallets: from the vehicles `from` to the truck
   * `onto`, which has `columns` × `rows` places. It takes the empty pallets off the truck to its pile
   * `stock` first, and those of the vehicles `empties`, which bring nothing else; it gives one to
   * each vehicle it unloaded. Output: every vehicle in reach has its pallet.
   */
  z.strictObject({ type: z.literal('part-arm'), onto: list(id, 0, 4), from: z.optional(list(id, 1, 4)), empties: z.optional(list(id, 1, 4)), stock: z.optional(id), seconds: z._default(num(0.8, 30), 3), reach: z._default(num(0.4, 4), 1.4), columns: z._default(int(1, 5), 3), rows: z._default(int(1, 5), 3), layers: z._default(int(1, 4), 2) }),
  /**
   * `part-stock`: a pile of `count` empty pallets, as large as the object, full when the level opens.
   * Output: `low` pallets left or fewer, a new pile is wanted.
   */
  z.strictObject({ type: z.literal('part-stock'), count: z._default(int(1, 12), 4), low: z._default(int(0, 11), 0) }),
  /**
   * `part-exit`: a volume that takes away the pieces that come into it, one after the other, then
   * the pallet they came on. Input: while `in` is yes, an empty vehicle stopped there gets a new pile
   * for `stock`. Output: a piece was just taken.
   */
  z.strictObject({ type: z.literal('part-exit'), stock: z.optional(id) }),
]);

/** The schema of a mechanism (read by tests/mechanism-fields.test.ts to check the inspector covers it). */
export const mechanismSchema = mechanisms;
export type Mechanism = z.infer<typeof mechanisms>;
type MechanismType = Mechanism['type'];
/** v16: yes/no and numbers (steps, counts, codes); angles only live inside moved parts. */
export type SignalType = 'boolean' | 'number';
type Ports = { inputs?: Readonly<Record<string, SignalType>>; output?: SignalType; interactive?: boolean; delayed?: boolean };
const booleanPair = { a: 'boolean', b: 'boolean' } as const;
/** The inputs of a gate (v32): `c` and `d` count once linked. */
const gateInputs = { ...booleanPair, c: 'boolean', d: 'boolean' } as const;
/**
 * Inputs a block works without (v32): a gate counts its `c` and `d` once they are linked, a
 * comparator reads `with` in place of its value. An author is never asked to wire them.
 */
export const optionalInputs: Readonly<Partial<Record<Mechanism['type'], readonly string[]>>> = { and: ['c', 'd'], or: ['c', 'd'], xor: ['c', 'd'], compare: ['with'] };
export const isOptionalInput = (type: Mechanism['type'], input: string) => optionalInputs[type]?.includes(input) === true;
/** The inputs of a gate that count (v32): `a` and `b` always, `c` and `d` once linked. */
export const gatePorts = (wired: (port: string) => boolean) => (['a', 'b', 'c', 'd'] as const).filter(port => port === 'a' || port === 'b' || wired(port));
export const ports: Record<MechanismType, Ports> = {
  switch: { output: 'boolean', interactive: true },
  exit: { inputs: { in: 'boolean' }, interactive: true },
  slider: { inputs: { in: 'number' } },
  terminal: { output: 'boolean', interactive: true },
  'boolean-select': { inputs: { ...booleanPair, select: 'boolean' }, output: 'boolean' },
  'number-select': { inputs: { a: 'number', b: 'number', select: 'boolean' }, output: 'number' },
  'to-number': { inputs: { in: 'boolean' }, output: 'number' },
  count: { inputs: { up: 'boolean', down: 'boolean', reset: 'boolean' }, output: 'number', delayed: true },
  'game-state': { output: 'boolean', delayed: true },
  // AC-1 (docs/93): a door gives its own state on, open or shut (the second leaf of a double door follows it).
  door: { inputs: { in: 'boolean' }, output: 'boolean' },
  'photo-clue': {},
  'photo-reader': { inputs: { angle: 'number' }, output: 'boolean' },
  lamp: { inputs: { in: 'boolean' } },
  articulated: { inputs: { in: 'boolean', value: 'number' } },
  lever: { output: 'number', interactive: true },
  gear: { inputs: { in: 'number' }, output: 'number' },
  crank: { output: 'number', interactive: true },
  /** `tilt` (v11): second axis of a gimbal mirror (pitch around its horizontal axis). */
  mirror: { inputs: { in: 'number', tilt: 'number' } },
  lens: { inputs: { in: 'number' } },
  elevator: { inputs: { in: 'boolean' }, output: 'boolean' },
  light: { inputs: { in: 'boolean' } },
  'light-sensor': { output: 'boolean' },
  aperture: { inputs: { in: 'number' } },
  splitter: { inputs: { in: 'number' } },
  prism: { inputs: { in: 'number' } },
  'photo-matrix': { output: 'boolean' },
  decal: { output: 'boolean' },
  item: { interactive: true },
  socket: { output: 'boolean', interactive: true },
  'ai-console': { output: 'boolean', interactive: true },
  zone: { output: 'boolean' },
  teleport: {},
  capsule: { output: 'boolean' },
  projector: { inputs: { in: 'boolean' } },
  'photo-projector': { inputs: { in: 'boolean' }, output: 'boolean', interactive: true },
  'optical-filter': { inputs: { in: 'boolean' } },
  receiver: { output: 'boolean' },
  not: { inputs: { in: 'boolean' }, output: 'boolean' },
  and: { inputs: gateInputs, output: 'boolean' },
  or: { inputs: gateInputs, output: 'boolean' },
  xor: { inputs: gateInputs, output: 'boolean' },
  sum: { inputs: { a: 'number', b: 'number' }, output: 'number' },
  compare: { inputs: { in: 'number', with: 'number' }, output: 'boolean' },
  'signal-timer': { inputs: { in: 'boolean' }, output: 'boolean', delayed: true },
  latch: { inputs: { set: 'boolean', reset: 'boolean', toggle: 'boolean' }, output: 'boolean', delayed: true },
  'tick-delay': { inputs: { in: 'boolean' }, output: 'boolean', delayed: true },
  sequence: { inputs: { ...booleanPair, c: 'boolean', reset: 'boolean' }, output: 'boolean' },
  plate: { output: 'boolean' },
  'push-block': { interactive: true },
  'weight-plate': { output: 'boolean' },
  'facing-sensor': { output: 'boolean' },
  'security-camera': { inputs: { in: 'boolean' }, output: 'boolean', delayed: true },
  printer: { inputs: { in: 'boolean' }, output: 'boolean', delayed: true },
  clerk: { inputs: { in: 'boolean' }, output: 'boolean', delayed: true, interactive: true },
  'z-pet': { inputs: { in: 'boolean' }, output: 'boolean', delayed: true, interactive: true },
  speaker: { inputs: { in: 'boolean' }, output: 'boolean', delayed: true, interactive: true },
  counter: { output: 'boolean', interactive: true },
  'timed-button': { output: 'boolean', interactive: true },
  selector: { output: 'number', interactive: true },
  'step-button': { output: 'number', interactive: true },
  keypad: { output: 'number', interactive: true },
  animation: {
    inputs: { start: 'boolean', stop: 'boolean', reset: 'boolean', pause: 'boolean', enable: 'boolean', reverse: 'boolean', speed: 'number', progress: 'number' },
    output: 'boolean', delayed: true,
  },
  'animation-state': { output: 'boolean' },
  'animation-value': { output: 'number' },
  conveyor: { inputs: { in: 'boolean', reverse: 'boolean', speed: 'number' }, output: 'boolean', delayed: true },
  'part-source': { inputs: { in: 'boolean' }, output: 'boolean', delayed: true },
  'part-station': { inputs: { in: 'boolean' }, output: 'boolean', delayed: true },
  'part-merge': { output: 'boolean', delayed: true },
  'part-arm': { inputs: { in: 'boolean' }, output: 'boolean', delayed: true },
  'part-stock': { output: 'boolean', delayed: true },
  'part-exit': { inputs: { in: 'boolean' }, output: 'boolean', delayed: true },
};

/** A control the player operates (E, the gripper, a push): the same rule as the interaction prompt. */
export const operated = (entity: { readonly mechanism?: Mechanism }) =>
  entity.mechanism !== undefined && ports[entity.mechanism.type].interactive === true;

/** Type of the value an entity has in the signal graph: its output, or what its `in` receives. */
export function signalKind(mechanism: Pick<Mechanism, 'type'>): SignalType | undefined {
  const port = ports[mechanism.type];
  return port.output ?? port.inputs?.in;
}

export function signalOrder(
  entities: readonly { id: string; mechanism?: Mechanism }[],
  links: readonly { from: string; to: string }[],
) {
  const delayed = new Set(entities.filter(({ mechanism }) => mechanism && ports[mechanism.type].delayed).map(({ id }) => id));
  const incoming = new Map<string, string[]>();
  for (const { from, to } of links) {
    if (delayed.has(to)) continue;
    const predecessors = incoming.get(to);
    if (predecessors) predecessors.push(from);
    else incoming.set(to, [from]);
  }
  const ordered: string[] = [];
  const active = new Set<string>();
  const visited = new Set<string>();
  function visit(id: string): boolean {
    if (active.has(id)) return false;
    if (visited.has(id)) return true;
    active.add(id);
    if (incoming.get(id)?.some(predecessor => !visit(predecessor))) return false;
    active.delete(id);
    visited.add(id);
    ordered.push(id);
    return true;
  }
  for (const { id } of entities) if (!visit(id)) return null;
  return ordered;
}

/** What one room may hold: backstage logic blocks count as entities, and every wire as a link. */
/** 280 → 500 (greg, 2026-12-12): to see where his old PC gives up; the meshes are to be optimised anyway. */
/** 800 → 1200, 200 → 400 wires (docs/200, lot 5): level 1 alone holds 784 objects, and what weighs is told per view. */
export const ROOM_LIMITS = { entities: 1200, links: 400 } as const;
/** v98, then one per real conversion of `schema-version.ts`, numbered when its branch merges (docs/80 MD-4). */
export const ROOM_SCHEMA_VERSION = SCHEMA_BASE_VERSION + MIGRATION_ORDER.length;
/** Points of a moving platform's route after its own place (v93, lot P-2). */
export const ROUTE_POINTS = 12;
/** Colours an author may fix as the level's palette (v52, docs/53 § 7.5 bis). */
export const MAX_LEVEL_PALETTE = 16;
/** Fixed photo projectors a room may hold: with the robot's, one direct picture each within the cap of 3. */
export const MAX_PHOTO_PROJECTORS = 2;
/** Environment reflections of rooms that leave `lighting.reflections` unset (« Qualité » profile, `fluid`, only). */
export const DEFAULT_REFLECTIONS = 0.3;
/** Steepest stairs (rise per metre of run); risers are 6 cm at most. */
export const STAIRS_MAX_SLOPE = 0.6;
/** Steepest slope of a duct that R-01 only goes down (lot CONDUITS-17): slippery, open underneath. */
const SLIDE_MAX_SLOPE = 3;

// Migrations from older versions live in `room-migrations.ts` (ADR 0101, DP3): the game reads
// the current version only; the Studio opens older files through `roomSchema` there.

/** Texture placement on a face (content/uv.ts): mode, offset, stretch, angle, mirror. */
const uvPlacement = z.strictObject({
  mode: z.optional(z.enum(['tile', 'fit'])),
  offset: z.optional(z.tuple([num(-100, 100), num(-100, 100)])),
  scale: z.optional(z.tuple([num(0.01, 100), num(0.01, 100)])),
  angle: z.optional(num(-360, 360)),
  flip: z.optional(z.tuple([z.boolean(), z.boolean()])),
});

/** A finish of the floor plan: material and tint of one side of a room (floor, ceiling, walls). */
/**
 * An opening through a low wall or an interior wall (question 3192, docs/206): `at`, its middle along
 * the wall from its first point (m), corners included; `from` and `to`, its height off the floor: from
 * the floor, a way through; higher, a slot. `gate`: the object that shuts it, a door the Studio keeps in
 * place (`wall-openings.ts`).
 */
export const wallOpening = z.strictObject({ at: num(0, 400), width: num(0.1, 6), from: z._default(num(0, 10), 0), to: num(0.05, 10), gate: z.optional(id) });
export type WallOpening = z.infer<typeof wallOpening>;
export const MAX_OPENINGS = 12;

/** A finish of a wall, floor or ceiling of the plan; also that of a low wall (`route-schema.ts`). */
export const planFinish = z.strictObject({
  material: surfaceId, tint: z.optional(color),
  /**
   * The settings of the preset (lots MS-1 and MS-2, docs/78), kept by the plan and given to the
   * slabs it draws: size of the pattern (m per repeat), its quarter turn, roughness, reflection
   * (stored as `metalness`, the field of the objects' surfaces) and light emission.
   */
  scale: z.optional(num(0.05, 20)),
  rotation: z.optional(z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)])),
  roughness: z.optional(num(0, 1)), metalness: z.optional(num(0, 1)), emission: z.optional(num(0, 2)),
  /** Relief drawn from the painted pattern itself (MS-5, 0 flat … 1 deep; Normal and Qualité only). */
  relief: z.optional(num(0, 1)),
  grain: z.optional(grainLevelSchema),
});

/**
 * Floor plan (ADR 0019): the rooms of a level as rectangles on the ground (x, z of the north-west
 * corner, width along X, depth along Z, in metres), each with optional further parts for other
 * shapes, and the doors between them. The walls, floors,
 * ceilings and lintels of the room document are generated from it (`floor-plan.ts`) and keep
 * `structure`: the 3D editor does not move them, the plan does. Optional, no migration.
 */
/** Shapes of the pillars of a floor plan (`square` when absent). */
export const PILLAR_SHAPES = ['square', 'round', 'base', 'octagon', 'steel', 'industrial'] as const;
/** Looks of a ceiling lamp of a floor plan (ADR 0085): a kit lamp each. */
export const LAMP_LOOKS = ['ceiling', 'bulb', 'strip', 'cone', 'globe', 'panel', 'tubes', 'cage', 'tube', 'downlight', 'dish', 'batten'] as const;
/** Kinds of ceiling lighting of a room (lot MS-3, docs/78). */
export const FIXTURE_KINDS = ['none', 'ceiling', 'pendant', 'glow'] as const;
/** Layouts of a room's ceiling lamps (MS-3): a grid, one line along the room, two rows along its long walls. */
export const FIXTURE_LAYOUTS = ['grid', 'line', 'edges'] as const;
/** Looks of a floor plan's door leaf or flap (ADR 0084); without one, a plain panel (or the robot flap). */
export const DOOR_LOOKS = ['wood', 'office', 'glass', 'fire', 'industrial', 'bulkhead', 'airlock', 'rollup', 'bars', 'cold', 'barn', 'elevator', 'bricked', 'flap', 'vent', 'hatch'] as const;
/**
 * How a door of the plan opens (lot AC-1, docs/93): rises, sinks into the floor, slides along the
 * wall (one leaf or two), swings on its hinges (one leaf or two). Each look allows some of them
 * (`DOOR_LOOK_SPECS`): a barn door slides, a wooden door swings.
 */
export const DOOR_MOTIONS = ['up', 'down', 'slide', 'slide2', 'swing', 'swing2'] as const;

export const floorPlanSchema = z.strictObject({
  version: z.literal(1),
  height: z._default(num(2, 8), 2.6),
  /**
   * Storeys of the building (v83, PL-5, docs/57 § 2.6): their names, from the ground up, at most
   * 3 in one file; absent, one storey. Rooms, walls, pillars, lamps, openings and ducts name theirs
   * (`storey`); each storey stands on the one under it.
   */
  storeys: z.optional(z.array(z.strictObject({
    label: text(1, 40),
    /**
     * Height of the storey (m, PIECES-19): where the storey above stands, whatever its rooms. Absent:
     * its tallest room. A room taller than it goes up through the storey above (nothing over it there).
     */
    height: z.optional(num(2, 8)),
  })).check(z.minLength(1), z.maxLength(MAX_STOREY + 1))),
  wall: z._default(num(0.05, 0.5), 0.15),
  rooms: z.array(z.strictObject({
    id, label: text(1, 40),
    /** Storey (v83, PL-5): 1 or 2 above the ground storey; absent, the ground storey. */
    storey: z.optional(z.int().check(z.minimum(1), z.maximum(MAX_STOREY))), 
    x: coordinate, z: coordinate, width: num(1, 100), depth: num(1, 100),
    floor: planFinish, ceiling: planFinish, walls: planFinish,
    /**
     * Walls with a covering of their own (lot PIECES-32, optional field: no new version), on this room's
     * side only. `side`: the wall seen from inside the room; `rank` (absent: 0): which one of that side,
     * from the west or the north, in a room of several rectangles. The other walls take `walls`.
     */
    wallFinishes: z.optional(z.array(z.strictObject({
      side: z.enum(['north', 'south', 'west', 'east']), rank: z.optional(z.int().check(z.gte(0), z.lte(16))), finish: planFinish,
    })).check(z.minLength(1), z.maxLength(32))),
    /** Style preset the finishes came from (`ROOM_THEMES`); the finishes stay editable. */
    theme: z.optional(z.enum(['office', 'corridor', 'meeting', 'break', 'technical', 'lab', 'storage', 'lounge'])),
    /**
     * Further rectangles of the same room, for L, T, U or any orthogonal shape (PL-3): no wall
     * stands between two parts of one room. The main rectangle above is the largest one.
     */
    parts: z.optional(z.array(z.strictObject({ x: coordinate, z: coordinate, width: num(0.05, 100), depth: num(0.05, 100) })).check(z.maxLength(16))),
    /** Ceiling lights generated for the room, in the style of its theme, as many as its size calls for. */
    lights: z.optional(z.boolean()),
    /**
     * Raised floor (v67, PL-10b-3): the room's floor is that high (m); its openings get a sill, and
     * a ramp (up to 30 cm) or stairs in each lower room. Absent: on the ground.
     */
    raise: z.optional(num(0.05, 1)),
    /**
     * Height of the room's ceiling above its place (v69, PL-15), from 2 to 24 m (8 before PIECES-23); absent, the
     * plan's. A wall between two rooms rises to the higher ceiling.
     */
    height: z.optional(num(0.3, 24)),
    /**
     * Room set up in the air (lot PIECES-23, docs/205, optional field: no new version): the whole room,
     * floor and ceiling, that many metres above the floor of its storey, with no storey nor room to
     * lay under it. Its `height` (and `raise`) count from there. Its openings give high up in the
     * wall of the room beside it.
     */
    elevation: z.optional(num(0.05, 20)),
    /**
     * Light mode of the room (EX-1): the colour and strength of its lamps and of the ambience
     * inside it (`ROOM_LIGHT_MODES`): cold neon, warm, red emergency, green (v98), dim, or pitch
     * dark (no lamp, only the robot's lamp and the glow of the controls). Absent: its theme's light.
     */
    light: z.optional(z.enum(['cold', 'warm', 'emergency', 'green', 'dim', 'dark'])),
    /**
     * Strength of the room's light (lot LUMIERE-PIECE, optional field: no new version): its
     * ambience and its generated lamps times this, from 0.2 (very dim) to 2 (twice as bright).
     * Absent: 1, the level's light (or its light mode's) as it is.
     */
    lightLevel: z.optional(num(0.2, 2)),
    /** Mist in the room (GRAPHISME-17, docs/257, optional field: no new version), from 0.05 to 1. Absent: none. */
    mist: z.optional(num(0.05, 1)),
    /**
     * Skirting boards along the foot of the room's walls (v77, PL-17), in one of
     * `SKIRTING_STYLES`: painted (white, 8 cm), wood (12 cm) or, since MS-1, the floor's
     * own mat rising up the wall under a thin profile (`cove`). Absent: none.
     */
    skirting: z.optional(z.enum(['painted', 'wood', 'cove'])),
    /** Height (m) and finish of the skirting boards (lot PLINTHES-1, optional fields: no new version). Absent: their style's. */
    skirtingHeight: z.optional(num(0.03, 0.3)),
    skirtingFinish: z.optional(planFinish),
    /**
     * Coverings of the foot of the walls (question 3191, optional field: no new version): panelling, paint, padding
     * from the floor up to `height`, on the walls named by `sides` (absent: all of them), or only from
     * `span[0]` to `span[1]` along them (m, from their west or north end). The later one covers the
     * earlier. `trim`: colour of a line along its top. Cut at the openings by the plan.
     */
    wallBases: z.optional(z.array(z.strictObject({
      sides: z.optional(z.array(z.enum(['north', 'south', 'west', 'east'])).check(z.minLength(1), z.maxLength(4))),
      span: z.optional(z.tuple([num(0, 100), num(0, 100)])),
      height: num(0.2, 4), finish: planFinish, trim: z.optional(color),
    })).check(z.minLength(1), z.maxLength(8))),
    /**
     * Zones of the floor (question 3193, optional field: no new version): a rug, a track, a lawn. `x`, `z`: from
     * the room's north-west corner, so that a zone follows its room; `border`: a band inside its edge.
     */
    floorZones: z.optional(z.array(z.strictObject({
      x: coordinate, z: coordinate, width: num(0.1, 100), depth: num(0.1, 100), finish: planFinish,
      border: z.optional(z.strictObject({ width: num(0.01, 1), color })),
    })).check(z.minLength(1), z.maxLength(16))),
    /**
     * Quality of ZIA's network in the room (lot Z-4, docs/72 § 7, optional field: no new version):
     * 3 good, 2 medium, 1 weak, 0 none. Absent: good. The logic may set it everywhere for a while.
     */
    ziaNetwork: z.optional(z.int().check(z.gte(0), z.lte(3))),
    /**
     * Parts of the room with a network of their own (lot RESEAU-1, docs/213, optional field: no new
     * version): a dead corner, a relay in a cut room. Coordinates of the level, as `parts`; the last
     * of the list wins where two overlap, and nothing counts outside the room.
     */
    ziaZones: z.optional(z.array(z.strictObject({
      x: coordinate, z: coordinate, width: num(0.25, 100), depth: num(0.25, 100), network: z.int().check(z.gte(0), z.lte(3)),
    })).check(z.maxLength(ZIA_ZONES))),
    /**
     * Open onto the storey below (lot PIECES-14, optional field: no new version): no floor, the
     * ceiling under it cut too; rooms stacked open make one volume over several storeys.
     */
    open: z.optional(z.literal(true)),
    /** The stair core it belongs to (lot ESC-1): one of its rooms, a storey each. */
    core: z.optional(id),
    /**
     * Ceiling lighting of the room by preset (lot MS-3, optional field: no new version, docs/78), in place of `lights`:
     * `none`, ceiling fittings (`ceiling`), hanging lamps (`pendant`) or the whole ceiling as a
     * LED panel (`glow`: no lamp, the ceiling glows and the room's ambience rises a notch).
     * `look` (absent: the room's light mode's or theme's), `density` (m² per lamp), `layout`,
     * `margin` (m from the walls; absent: centred in equal cells), `drop` (m a pendant hangs),
     * `across` (long lamps across the room instead of along it). Absent: `lights` as before.
     */
    fixtures: z.optional(z.strictObject({
      kind: z.enum(FIXTURE_KINDS),
      look: z.optional(z.enum(LAMP_LOOKS)),
      density: z.optional(num(4, 25)),
      layout: z.optional(z.enum(FIXTURE_LAYOUTS)),
      margin: z.optional(num(0.3, 2)),
      drop: z.optional(num(0.2, 1.2)),
      across: z.optional(z.boolean()),
    })),
  })).check(z.maxLength(32)), // a storey just added is empty (greg 2026-12-10) ; `checkFloorPlan` asks for a room
  /**
   * Pillars from floor to ceiling (centre, side or diameter in metres). `shape` (v36): `square`
   * (a box in the walls' finish, the default), `round` (low-poly round column), `base` (round
   * shaft on a square plinth, with a capital), `octagon` (chamfered), `steel` (H-section steel
   * column), `industrial` (round on square plates, hazard band).
   */
  pillars: z._default(z.array(z.strictObject({
    id, storey: z.optional(z.int().check(z.minimum(1), z.maximum(MAX_STOREY))), x: coordinate, z: coordinate, size: z._default(num(0.1, 2), 0.3),
    shape: z.optional(z.enum(PILLAR_SHAPES)),
  })).check(z.maxLength(32)), []),
  /**
   * Ceiling lamps placed one by one (v38), besides the generated ones of a room (`lights`): their
   * centre, their look (a kit lamp; absent, the lamp of the room's theme) and a quarter turn for
   * the long ones (a strip along Z). What the author set on it in the 3D view (PIECES-22), absent as
   * its room gives it: `drop` (m a pendant hangs), `lower` (m under its usual place), `color`,
   * `intensity`, `range`, `on`, `shadows`.
   */
  lamps: z._default(z.array(z.strictObject({
    id, storey: z.optional(z.int().check(z.minimum(1), z.maximum(MAX_STOREY))), x: coordinate, z: coordinate,
    look: z.optional(z.enum(LAMP_LOOKS)),
    turn: z.optional(z.boolean()),
    drop: z.optional(num(0.2, 1.2)), lower: z.optional(num(0, 10)), color: z.optional(color),
    intensity: z.optional(num(0, 20)), range: z.optional(pos(20)), on: z.optional(z.boolean()), shadows: z.optional(z.boolean()),
  })).check(z.maxLength(192)), []),
  /**
   * Interior walls (v36): walls drawn inside one room, corner by corner, from the floor to the
   * ceiling, that do not split it in two rooms (a screen, a recess, a maze). Each is a path of 2
   * to 16 corners whose sides run along X or Z.
   */
  partitions: z._default(z.array(z.strictObject({
    id, storey: z.optional(z.int().check(z.minimum(1), z.maximum(MAX_STOREY))),
    points: z.array(z.tuple([coordinate, coordinate])).check(z.minLength(2), z.maxLength(16)),
    openings: z.optional(z.array(wallOpening).check(z.minLength(1), z.maxLength(MAX_OPENINGS))),
  })).check(z.maxLength(32)), []),
  /**
   * Ventilation ducts (v63, docs/57 § 2.2): low tunnels on the floor, corner by corner, from room
   * to room through low passages, too low for R-01 standing (the player folds it up). Inside, the
   * view is R-01's own.
   * Each end opens on its room, or is shut by a hatch that opens on a signal (`hatch`).
   */
  ducts: z._default(z.array(z.strictObject({
    id, storey: z.optional(z.int().check(z.minimum(1), z.maximum(MAX_STOREY))),
    points: z.array(z.tuple([coordinate, coordinate])).check(z.minLength(2), z.maxLength(16)),
    hatch: z.optional(z.tuple([z.boolean(), z.boolean()])),
    /**
     * Hatches that open on their own (lot CD-3, docs/81, réponse 385 de greg): the hatch of that end
     * rises when R-01 comes within a metre of it and comes down once it has left, as a self-opening
     * door of the plan. Only where `hatch` is set.
     */
    hatchAuto: z.optional(z.tuple([z.boolean(), z.boolean()])),
    /**
     * Hatches opened by an object (lot CD-4, docs/81, réponse 384 de greg): the id of a key or a
     * floppy of the room for each end ('' for none). A reader beside the hatch, on the room side,
     * takes it and opens the hatch. Only where `hatch` is set; it wins over `hatchAuto`.
     */
    hatchKey: z.optional(z.tuple([text(0, 64), text(0, 64)])),
    /**
     * How each end's hatch looks and opens (lot AC-5, docs/93): a `grate` or a robot `flap` (absent:
     * a plain panel), sliding `up` (absent), `down`, `left` or `right` as seen from the room, in its
     * `tint`. Only where `hatch` is set; a floor hatch keeps its look. Optional, no migration.
     */
    hatchStyle: z.optional(z.tuple([hatchStyle, hatchStyle])),
    /**
     * Hatches across its inside (lot CONDUITS-23, greg 2026-12-29 « trappes avec des niveaux d'accès
     * dans les conduits »), on side `side`, `at` metres from the side's start; `n` names its parts, whatever
     * the others become. Shut until a signal opens it (absent), as R-01 comes (`auto`), or through
     * the reaction that reads its access level as it comes (`level`). Optional, no migration.
     */
    hatches: z.optional(z.array(z.strictObject({
      n: z.int().check(z.minimum(1), z.maximum(99)), side: z.int().check(z.minimum(0), z.maximum(14)), at: num(0, 100),
      opens: z.optional(z.enum(['auto', 'level'])),
      ...hatchLook,
    })).check(z.maxLength(8))),
    /**
     * Inside height (v65, PL-10b; free from 0.23 to 1.5 m since v68, PL-10c); absent, 0.34 (R-01
     * folded up). Under 0.30, R-01 does not get in.
     */
    height: z.optional(num(0.23, 1.5)),
    /** Look of its shell (v68, PL-10c; stone and brick v75, PL-16): one of `DUCT_LOOKS`; absent, brushed aluminium. */
    look: z.optional(z.enum(['alu', 'galva', 'painted', 'inox', 'rust', 'stone', 'brick'])),
    /** Strip lights under its roof, one per side (v68, PL-10c). */
    light: z.optional(z.boolean()),
    /**
     * What runs inside it (lot CONDUITS-2, note 36 de greg): cables, pipes or both along its walls
     * (decor, R-01 drives over them); absent, an empty air duct.
     */
    fill: z.optional(z.enum(['cables', 'pipes', 'both'])),
    /** Small LED points under its roof, a soft glow without a light (lot CONDUITS-2). */
    leds: z.optional(z.literal(true)),
    /**
     * A conveyor belt along its floor (lot TAPIS-37, note 37 de greg, docs/122), optional, no
     * migration: its speed in m/s, positive from the first point to the last, negative the other
     * way. It goes up and down its climbs and round its corners, which are banked (« virage relevé »).
     */
    belt: z.optional(num(-3, 3)),
    /** The design of its belt (lot TAPIS-2; absent: chevrons). */
    beltLook: z.optional(beltLook),
    /** Its belt goes round its corners in a curve (docs/223; absent: square corners with a low bank), leaning by `bank` degrees where the duct is high enough. */
    beltCurve: z.optional(z.strictObject({ bank: z.optional(num(1, 26)) })),
    /** Its inside width (lot CONDUITS-11, greg 2026-12-20 « plusieurs tailles »), 0,5 to 1,2 m; absent 0,6. */
    width: z.optional(num(0.5, 1.2)),
    /**
     * Its belt's speed side by side (lot CONDUITS-9, greg 2026-12-20 « succession d'accélérations »),
     * in m/s without a sign (the way is `belt`'s): one value a side from the first, a side past the
     * list keeps `belt`'s speed; 0 leaves that side without belt.
     */
    beltSides: z.optional(z.array(num(0, 3)).check(z.maxLength(15))),
    /**
     * Height of its inside floor above the room's (v66, PL-10b-2; up to 20 m like its points, CONDUITS-15), on a slab, with a ramp (up to
     * 30 cm) or stairs at each mouth; absent, on the floor.
     */
    elevation: z.optional(num(0.05, 20)),
    /**
     * Height of its inside floor at each of its points (v70, PL-14a), from 0 to 20 m (CONDUITS-15: up to a room
     * upstairs or set in the air): between two
     * points of different heights it climbs, by a ramp (up to 30 cm) or stairs in the middle of
     * the side. Absent, `elevation` everywhere.
     */
    levels: z.optional(z.array(num(0, 20)).check(z.maxLength(16))),
    /**
     * Its climbs as continuous slopes (lot CONDUITS-5, docs/117, greg 2026-12-19 « angle adapté aux
     * demandes de l'auteur »): between two points of different heights the whole side slopes, floor,
     * walls and roof together (a ramp up to 30 cm a metre, steps up to 60), flat only for a duct's
     * width around each point. Absent: the climb of PL-14a, a short ramp or stairs in the middle.
     */
    incline: z.optional(z.literal(true)),
    /**
     * Ends left without their way up (lot CONDUITS-5, greg 2026-12-19 « une rampe que je ne veux pas
     * par défaut »): a raised mouth gets no ramp nor stairs in the room; R-01 reaches it otherwise
     * (a platform, a crate) or only leaves by it.
     */
    rampless: z.optional(z.tuple([z.boolean(), z.boolean()])),
    /**
     * Fans that block it (PL-14b), by side (0 for the first): one in the middle of each, across
     * its inside; a signal stops it and swings it against the duct's wall, out of the way.
     */
    fans: z.optional(z.array(z.int().check(z.minimum(0), z.maximum(14))).check(z.maxLength(15))),
    /**
     * Slippery climbs (lot CONDUITS-10, greg 2026-12-20 « cul de sac monté trop abrupte qui fait
     * glisser le robot »), by side: its climb is a smooth ramp, never steps, even past 30 cm a
     * metre (60 at most); its tracks slip on it, R-01 starts up then slides back down.
     */
    slick: z.optional(z.array(z.int().check(z.minimum(0), z.maximum(14))).check(z.maxLength(15))),
    /**
     * Ends closed by a wall (PL-14d, a dead end): no mouth there, and it may stand outside the
     * rooms; a teleport (`portals[].fromEnd`) may send R-01 back elsewhere from it.
     */
    capped: z.optional(z.tuple([z.boolean(), z.boolean()])),
    /**
     * Openings in its roof or floor (v90, PL-21, réponses 190 à 192 de greg) on side `side`, centred
     * `at` metres from the side's start, `length` long (absent: 60 cm), as wide as its inside.
     * `top`: a hole in the roof, or a `grate` that shows through and stops R-01. `bottom`: R-01
     * falls through, into the room when 50 cm or more are free under it (laid high, or upstairs
     * over a room), else into the dark: to the duct `to` (at `toAt` on its middle line, absent:
     * halfway along it), or, without `to`, a « déconnexion » that sends R-01 back to its start.
     * `bottom` with `grate` (lot CONDUITS-8): a trap grate over the hole, swinging down as R-01
     * rolls onto it.
     */
    openings: z.optional(z.array(z.strictObject({
      side: z.int().check(z.minimum(0), z.maximum(14)), at: num(0, 100), face: z.enum(['top', 'bottom']),
      length: z.optional(num(0.3, 2)), grate: z.optional(z.boolean()),
      to: z.optional(id), toAt: z.optional(z.tuple([coordinate, coordinate])),
      /**
       * Lot CONDUITS-14 (greg 2026-12-21 « piège que dans un sens ») : a trap grate that only gives
       * way to R-01 going toward the duct's arrival (1) or its start (−1); the other way it holds.
       * Optional, no migration.
       */
      oneWay: z.optional(z.union([z.literal(1), z.literal(-1)])),
      /**
       * Lot CONDUITS-18 (greg 2026-12-28 « faire des conduits vers le haut ou vers le bas ») : a
       * straight shaft on the opening, up from the roof or down from the floor, that long (m); with
       * `to`, it reaches that duct, whatever its height. Optional, no migration.
       */
      shaft: z.optional(num(0.05, 20)),
    })).check(z.maxLength(8))),
  })).check(z.maxLength(MAX_DUCTS)), []),
  /**
   * Hidden teleports between two ducts (v64, docs/57 § 2.3): R-01 going along `from` is moved, at
   * a place the plan chooses (a side of the same length between two corners turning the same ways
   * in both ducts), to the same place of `to`, turned with it. `both`: the way back too.
   */
  portals: z._default(z.array(z.strictObject({
    id, from: id, to: id, both: z._default(z.boolean(), false),
    /**
     * A teleport at a dead end of `from` (PL-14d): R-01 going into that closed end (0 its start,
     * 1 its end) comes out at `at`, a point of `to`'s middle line (absent: halfway along `to`),
     * going along it. Not hidden: the author picks where it leads.
     */
    fromEnd: z.optional(z.union([z.literal(0), z.literal(1)])),
    at: z.optional(z.tuple([coordinate, coordinate])),
  })).check(z.maxLength(8)), []),
  /**
   * Stairs between two storeys (v83, PL-6a, docs/57 § 2.6): from the floor of `storey` (absent:
   * the ground storey) up to the floor of the one above, their first step centred on (x, z), rising
   * towards `direction`; the slab above is opened over them (a stairwell) and railed on its sides.
   */
  /**
   * Floor hatches down to the storey below (lot PIECES-2, note 21 of greg), optional, no migration:
   * a square of the floor of \`storey\` (1 or 2) centred on (x, z), over a room of the storey below;
   * the slabs under it are cut and its leaf falls away (a trap of the platforms, P-3): after R-01
   * stood on it \`after\` seconds, or while the object \`on\` sends yes, then comes back. R-01 drops
   * into the room below.
   */
  hatches: z.optional(z.array(z.strictObject({
    id, storey: z.int().check(z.minimum(1), z.maximum(MAX_STOREY)), x: coordinate, z: coordinate,
    width: z._default(num(0.6, 2), 0.9), depth: z._default(num(0.6, 2), 0.9),
    after: z.optional(num(0.2, 10)), back: z.optional(num(1, 60)), on: z.optional(id),
  })).check(z.maxLength(8))),
  /**
   * Lifts between two storeys (lot PIECES-8, greg 2026-12-18), optional, no migration: a platform
   * on the floor of the storey under `storey` (1 or 2), centred on (x, z), that travels up through
   * the cut slabs to the floor of `storey`: by itself (`cycle`, waiting `dwell` seconds at each
   * floor) or while R-01 stands on it (`auto`).
   */
  /**
   * Open holes in the floor of a storey (lot PIECES-15, greg 2026-12-18 « avec des trous entre les
   * étages »), optional, no migration: a rectangle of `storey` (1 or 2) centred on (x, z) with no
   * floor and no ceiling under it, a guard rail round it when `rail`. R-01 that walks in falls.
   */
  wells: z.optional(z.array(z.strictObject({
    id, storey: z.int().check(z.minimum(1), z.maximum(MAX_STOREY)), x: coordinate, z: coordinate,
    width: z._default(num(0.6, 12), 2), depth: z._default(num(0.6, 12), 2), rail: z.optional(z.literal(true)),
  })).check(z.maxLength(12))),
  lifts: z.optional(z.array(z.strictObject({
    id, storey: z.int().check(z.minimum(1), z.maximum(MAX_STOREY)), x: coordinate, z: coordinate,
    width: z._default(num(0.8, 2), 1.2), depth: z._default(num(0.8, 2), 1.2),
    mode: z.optional(z.enum(['cycle', 'auto'])), dwell: z.optional(num(0.5, 20)),
    /** The storey it starts from (lot ESC-1, optional): absent, the one under `storey`; lower, it rises through several. */
    from: z.optional(z.int().check(z.minimum(0), z.maximum(MAX_STOREY - 1))),
    /** The stair core it belongs to (lot ESC-1). */
    core: z.optional(id),
    /** The storeys between `from` and `storey` where it stops (lot ESC-3); absent, every one. */
    stops: z.optional(z.array(z.int().check(z.minimum(1), z.maximum(MAX_STOREY - 1))).check(z.maxLength(MAX_STOREY))),
    /** Floors of its panel out of reach (lot ESC-3): « -2 », « Toit »… */
    fake: z.optional(z.array(text(1, 16)).check(z.maxLength(8))),
    /**
     * Its cabin (lot ASC-3, a lift of a core with doors), optional: seconds its doors stay open (6
     * when absent) and the lower metre of its walls (wood when absent).
     */
    doorTime: z.optional(num(2, 60)),
    trim: z.optional(z.enum(['wood', 'metal', 'plastic'])),
  })).check(z.maxLength(12))),
  stairs: z._default(z.array(z.strictObject({
    id, storey: z.optional(z.int().check(z.minimum(1), z.maximum(MAX_STOREY - 1))), x: coordinate, z: coordinate,
    direction: z.enum(['+x', '-x', '+z', '-z']),
    width: z._default(num(0.8, 4), 1),
    /**
     * Steps (v87, lot ES-2, greg 2026-12-10): `human` (17 cm, only the humanoid climbs them; a
     * human slope, shorter) or `robot` (6 cm, every mode). Absent: robot, as before.
     */
    steps: z.optional(z.enum(['robot', 'human', 'spiral', 'switchback'])),
    /**
     * A stairwell of the tank (v88, lot ES-3, docs/74): `spiral` or `switchback` in `steps`, entered
     * at (x, z) towards `direction`; `turns` per storey (spiral turns, or U-turns: 2 when absent),
     * turning to the left or `right` (`hand`).
     */
    turns: z.optional(z.int().check(z.minimum(1), z.maximum(4))),
    hand: z.optional(z.enum(['left', 'right'])),
    /** ES-5 (v89): the flights of a stairwell are moving belts that carry R-01 up. */
    belt: z.optional(z.literal(true)),
    /** With `belt`: its belts take the way R-01 comes by, up from below and down from above (docs/252). */
    twoWay: z.optional(z.literal(true)),
    /**
     * A stairwell that fills its own shaft (docs/252), set outside a room as a lift is: its one way in,
     * at (x, z) on the wall of the room, is its way out too, the same on every storey.
     */
    shaft: z.optional(z.literal(true)),
    /** Open underneath (v87, lot ES-1): R-01 passes under the flight where it is high enough. */
    open: z.optional(z.boolean()),
    /**
     * Storey stairs finished (greg 2026-12-11, answers 283-286): each long side (left, right of
     * the way up) `auto` (nothing along a wall of the room, a railing over the void), `none`, `rail`
     * or `wall`; a closet underneath with a low door (`closet`); the camera through it (`camera: false`).
     */
    sides: z.optional(z.tuple([z.enum(['auto', 'none', 'rail', 'wall']), z.enum(['auto', 'none', 'rail', 'wall'])])),
    closet: z.optional(z.literal(true)),
    /**
     * Where the closet's low door stands (docs/255; absent: in the middle of its high end): in a long
     * side (left or right of the way up), `at` metres from the foot of the flight; or across its high
     * `end`, from the low edge of the flight.
     */
    closetDoor: z.optional(z.strictObject({ side: z.enum(['left', 'right', 'end']), at: num(0, 40) })),
    camera: z.optional(z.literal(false)),
    /**
     * A stairwell for people (lot ESC-1, greg 2026-12-18, optional): `spiral` or `switchback` with
     * human steps (17 cm) and a 1 m lane, in place of the tank's steps and its 60 cm lane.
     */
    climber: z.optional(z.literal('human')),
    /** The stair core it belongs to (lot ESC-1): the tool « Escaliers et ascenseurs » sets and removes them together. */
    core: z.optional(id),
  })).check(z.maxLength(24)), []),
  /** Light of the whole level: ambient level, and whether the generated lights cast shadows. */
  ambience: z.optional(z.strictObject({ level: z._default(num(0, 2), 0.9), shadows: z._default(z.boolean(), false) })),
  /**
   * Openings between rooms: `passage` (opening and lintel), `door` (a door leaf that rises when
   * its signal is on), `sliding` (a leaf that slides into the wall), `arch` (up to the ceiling, no
   * lintel), `crawl` (low passage for the robot), `window` (windows.ts: seen through, never walked through).
   */
  doors: z.array(z.strictObject({
    id, storey: z.optional(z.int().check(z.minimum(1), z.maximum(MAX_STOREY))), x: coordinate, z: coordinate,
    kind: z._default(z.enum(['passage', 'door', 'sliding', 'arch', 'crawl', 'window']), 'passage'),
    width: z._default(num(0.4, 8), 0.9), height: z._default(num(0.3, 7.5), 2.1),
    /** A door or sliding door opens by itself while the robot is near (true) or on a signal. */
    auto: z._default(z.boolean(), true),
    /** Look of the leaf (door, sliding door) or of the flap that shuts a low passage leading nowhere. */
    look: z.optional(z.enum(DOOR_LOOKS)),
    /**
     * Frame round the opening (v79, GR-8 and PL-24 of docs/57): its jambs and head in one of
     * `FRAME_STYLES` (opening-frame.ts), sized for a door or, round a low passage, smaller.
     * Absent or `none`: no frame. The plan's tool gives a new opening the default of its kind.
     */
    frame: z.optional(z.enum(['none', 'wood', 'painted', 'dark', 'metal'])),
    /**
     * How the leaf opens (lot AC-1, docs/93), when its look allows it; absent, a door rises and a
     * sliding door slides, unless the look forbids it (then the look's own motion). Optional, no migration.
     */
    motion: z.optional(z.enum(DOOR_MOTIONS)),
    /** The other way (AC-1): a swinging leaf opens into the other room, a sliding one slides the other way. */
    flip: z.optional(z.literal(true)),
    /** Colour of the leaf (lot AC-5, docs/93), the robot flaps above all; absent, its model's own. Optional, no migration. */
    tint: z.optional(color),
    /**
     * The way up to an opening whose sill is over a lower floor (lot PIECES-23, docs/205, optional): `true`
     * a ramp or stairs, `false` none (R-01 falls, or comes by a lift). Absent: one up to 1 m, none higher.
     */
    climb: z.optional(z.boolean()),
    /** A guard rail across an opening that gives onto a drop (PIECES-23), on the side of the void. */
    rail: z.optional(z.literal(true)),
    /**
     * A window (lot FENETRES-1, docs/259, optional): the height of its foot over the floor, what it is made of, and
     * what is seen through it while no room is behind. Its `frame` colours its bars, its `tint` its glass.
     */
    sill: z.optional(num(SILL.min, SILL.max)),
    pane: z.optional(z.enum(WINDOW_LOOKS)),
    view: z.optional(z.enum(WINDOW_VIEWS)),
  })).check(z.maxLength(64)),
});
export type FloorPlan = z.output<typeof floorPlanSchema>;
/** A plan as written (defaults not applied yet: an opening without `kind` is a passage). */
export type FloorPlanInput = z.input<typeof floorPlanSchema>;

/**
 * Routes of the level (v55, docs/54 and docs/55): floor lines, cables and pipes. The room checks
 * only their id and profile; the schema of each profile is in `route-schema.ts`, read by the
 * module that draws them and by the Studio, so that it stays out of the game's first download
 * (ADR 0131). Routes are not entities: they use none of the objects of a room (`ROOM_LIMITS.entities`).
 * `bodies` (v61, docs/55 § 8.3): the collision boxes of a solid pipe, computed by the Studio from
 * its points; the game reads them here, the only part of a route it checks.
 */
const routeShell = z.looseObject({ id, profile: z.string(), bodies: z.optional(z.array(z.strictObject({ position, size: z.tuple([dimension, dimension, dimension]) })).check(z.maxLength(64))) });
export type RouteData = z.output<typeof routeShell>;

/** Browser Protocol (v14): when a console message or a cookie is written. */
const browserTrigger = z.union([
  z.strictObject({ type: z.literal('enter') }),
  z.strictObject({ type: z.literal('signal'), entity: id, value: z._default(z.boolean(), true) }),
]);
/** Console styles of the Browser Protocol: a closed list (free CSS could load a URL). */
export const browserStyles = ['plain', 'terminal', 'warning', 'glitch'] as const;
/** Cookie value characters (RFC 6265 cookie-octet): no space, quote, comma, semicolon, backslash. */
const COOKIE_VALUE = /^[\x21\x23-\x2B\x2D-\x3A\x3C-\x5B\x5D-\x7E]+$/;

/**
 * Light of a room that says nothing about it (v62, ADR 0137): no sun, a soft ambience and the
 * three fill suns 120° apart, which give every face its tone for the cost of an ambient term.
 */
export const STANDARD_LIGHTING = {
  ambient: 1.2, ambientColor: '#eef2f8', ground: '#5a5450', sun: false,
  fill: { intensity: 1.8, color: '#e4ecff', azimuth: 15, elevation: 35 }, contact: true,
};

/** Light of a room: ambience, optional shadow-casting sun, fill suns, contact shadows, reflections. */
const lightingSchema = z.strictObject({
  ambient: z._default(num(0, 4), STANDARD_LIGHTING.ambient), ambientColor: z._default(color, '#e8f8ff'),
  /** The shadow-casting sun: off unless the room asks for it (v62, ADR 0137). */
  sun: z._default(z.boolean(), false),
  /** Colour bounced from the floor in the ambient light (hemisphere ground). */
  ground: z.optional(color),
  /**
   * Key light (« sun » in open rooms, main overhead light in closed ones): the only light whose
   * shadow map covers the whole room, rendered once and cached until something moves.
   */
  key: z.optional(z.strictObject({
    intensity: z._default(num(0, 8), 2.4), color: z._default(color, '#fff1db'),
    /** Direction the light comes from, in degrees: azimuth around Y, elevation above the floor. */
    azimuth: z._default(num(-360, 360), -38.7), elevation: z._default(num(10, 90), 51.3),
  })),
  /**
   * Fill light (« soleils d’ambiance ») : three suns 120° apart, very faint and never casting a
   * shadow, so every face reads by its orientation. Drawn as one light probe (ADR 0018).
   */
  fill: z.optional(z.strictObject({
    intensity: z._default(num(0, 2), 0.25), color: z._default(color, '#dfe8ff'),
    /** Azimuth of the first sun (the others follow at +120° and +240°) and their elevation, in degrees. */
    azimuth: z._default(num(-360, 360), 0), elevation: z._default(num(5, 85), 35),
  })),
  /** Soft patches under objects and the robot (one draw call); on by default. */
  contact: z.optional(z.boolean()),
  /** Strength of the soft environment reflections on glossy and metal faces (0 = none). */
  reflections: z.optional(num(0, 1)),
});

export const MAX_SOUND_VARIANTS = 64;
// The regex narrows every accepted string to VariantId and is exported in the JSON Schema.
const variantId = z.string().check(z.regex(/^son-[a-z0-9][a-z0-9-]{0,47}$/)) as z.ZodMiniType<VariantId, string>;
const soundFileId = z.string().check(z.regex(SOUND_FILE_ID)) as z.ZodMiniType<SoundFileId, string>;
const soundAssignment = z.union([z.enum([...CUES, 'silent']), variantId]);
// SO-V5 (optional fields, wider bounds: older levels stay valid, no new version): a decay shape
// and an attack on every layer, a band-pass with its resonance for noise, 6 layers, a random swing.
const soundLayer = {
  seconds: num(0.02, 2), gain: num(0, 1), delay: z.optional(num(0, 1)),
  attack: z.optional(num(0.001, 0.2)), decay: z.optional(z.enum(['exp', 'linear', 'hold'])),
};
const soundHz = num(20, 8000);
const soundRecipe = z.strictObject({
  pitch: num(0.5, 2), gain: num(0, 1), speed: z.optional(num(0.5, 2)),
  vary: z.optional(z.strictObject({ pitch: z.optional(num(0, MAX_SOUND_VARY.pitch)), gain: z.optional(num(0, MAX_SOUND_VARY.gain)) })),
  layers: z.optional(list(z.union([
    z.strictObject({ ...soundLayer, wave: z.enum(['sine', 'triangle', 'square', 'sawtooth']), from: soundHz, to: soundHz }),
    z.strictObject({ ...soundLayer, cutoff: soundHz, filter: z.optional(z.enum(['lowpass', 'highpass', 'bandpass'])), q: z.optional(num(0.1, 30)) }),
  ]), 1, MAX_SOUND_LAYERS)),
});

// Editor-only references. Missing targets stay visible for repair, never recreate a rule.
const sheetRef = z.union([
  z.strictObject({ at: z.literal('reaction'), id }),
  z.strictObject({ at: z.literal('rule'), to: id, input: id }),
]);
const logicSheet = z.strictObject({
  id, label: text(1, 64).check(z.regex(/\S/)),
  refs: list(sheetRef, 0, 256).check(z.refine(items =>
    new Set(items.map(item => item.at === 'reaction' ? item.id : item.to + '/' + item.input)).size === items.length,
  'Référence en double.')),
});

/** Current document schema, without migration: used for exports and JSON Schema. */
export const roomDocumentSchema = z.strictObject({
  /** Notice to AIs (G.H.O.S.T. PROTOCOL, `ai-notice.ts`) at the head of a level exported alone; read, never used. */
  AI_README: z.optional(z.string().check(z.maxLength(400))),
  /** The scene of the Lab this level was opened from, and the version of AGI-R it was (docs/200, lot 5): what a file sent back is compared with. Never read by the game. */
  origin: z.optional(z.strictObject({ scene: id, commit: z.string().check(z.regex(/^[0-9a-f]{7,40}$/)) })),
  /** The level's sheet (docs/235): who made it, and its versions, newest first, written by « Exporter le niveau ». Names are typed by the author. Never in the game. */
  identity: z.optional(z.strictObject({
    authors: z.optional(list(text(1, 40), 0, 12)),
    versions: list(z.strictObject({ version: int(1, 99999), date: text(1, 30), by: z.optional(text(1, 40)), changes: z.optional(text(1, 200)) }), 0, 20),
    /** Fingerprint of the level at its last version: exported again unchanged, it keeps its number. */
    print: z.optional(text(1, 16)),
  })),
  schemaVersion: z.literal(ROOM_SCHEMA_VERSION),
  id,
  title: text(1, 80),
  spawn: position,
  /** Where R-01 faces at the start (degrees, 0 towards −Z, 90 towards −X); absent: 0. A start capsule turns it itself. */
  spawnHeading: z.optional(num(-180, 180)),
  /** R-01's size in the level, proportions kept (1: 38 cm tall); its speed and reach follow. Absent: 1. */
  robotScale: z.optional(num(0.5, 2)),
  /** Global light. Absent: the standard light, without a sun (`STANDARD_LIGHTING`). */
  lighting: z._default(lightingSchema, STANDARD_LIGHTING),
  /**
   * Level settings (v12). `capabilities`: for each robot capability, `start` (available at once),
   * `disk` (after its floppy is installed) or `off` (forbidden here). Absent: engine behaviour
   * before v12 (docs/30-parametres-niveau.md).
   */
  settings: z.optional(z.strictObject({
    actionSounds: z.optional(z.partialRecord(z.enum(Object.keys(ACTION_SOUNDS) as (keyof typeof ACTION_SOUNDS)[]), soundAssignment)),
    audio: z.optional(z.partialRecord(z.enum(CUES), soundRecipe)),
    /** VOIX-1 (docs/109): the voice of each AI of the cast (absent: her base voice, `content/voix/voices.ts`). */
    voices: z.optional(z.partialRecord(z.enum(aiCastIds), z.strictObject({
      base: z.optional(z.enum(voiceBases)),
      rate: z.optional(num(...VOICE_LIMITS.rate)), pitch: z.optional(num(...VOICE_LIMITS.pitch)),
      tone: z.optional(num(...VOICE_LIMITS.tone)), artic: z.optional(num(...VOICE_LIMITS.artic)),
      grain: z.optional(num(...VOICE_LIMITS.grain)), pauses: z.optional(num(...VOICE_LIMITS.pauses)),
      melody: z.optional(num(...VOICE_LIMITS.melody)), mute: z.optional(z.boolean()),
      /** VOIX-2 (docs/112): how much her mood changes her voice (absent: 1). */
      mood: z.optional(num(...VOICE_LIMITS.mood)),
      /** COMPLEXE-5 (docs/178): her plain words come out of the speaker near R-01, even with her network. */
      speaker: z.optional(z.boolean()),
      /** TEL-2 (docs/187): her questions stay a notification; absent, they open the phone. */
      quiet: z.optional(z.literal(true)),
      /** VOIX-3: her loudness (absent: 1). */
      volume: z.optional(num(...VOICE_LIMITS.volume)),
    }))),
    /** VOIX-2 (docs/112): how the AIs say some words of this level (before the game's lexicon, `content/voix/transcribe.ts`). */
    lexicon: z.optional(list(z.strictObject({ word: text(1, 40), say: text(1, 120) }), 1, 200)),
    soundLibrary: z.optional(z.partialRecord(variantId, z.strictObject({
      label: text(1, 60), base: z.enum(CUES), recipe: soundRecipe,
      /**
       * The kind of component (audio v2, A2, `sound-bank.ts`); none of these: `synth` (the recipe's
       * layers). `zzfx`: ZzFX's 21 parameters in its order (null: its default) and `seed`, made
       * into samples once (A3). `parts`: other variants played together (a composite).
       */
      zzfx: z.optional(z.array(z.nullable(num(-20000, 20000))).check(z.maxLength(21))),
      /** An imported file of `soundFiles` (A4). */
      sample: z.optional(soundFileId),
      seed: z.optional(z.int().check(z.minimum(0), z.maximum(0xffffffff))),
      parts: z.optional(list(z.strictObject({
        ref: z.union([variantId, z.enum(CUES)]), delay: z.optional(num(0, 4)), gain: z.optional(num(0, 1)), pitch: z.optional(num(0.25, 4)),
        repeat: z.optional(z.int().check(z.minimum(1), z.maximum(MAX_PART_REPEAT))), every: z.optional(num(0.02, 2)),
        lane: z.optional(z.int().check(z.minimum(0), z.maximum(MAX_SOUND_PARTS - 1))),
        trim: z.optional(num(-0.49, 0.49)), fadeIn: z.optional(num(0, 0.5)), fadeOut: z.optional(num(0, 0.5)),
      }), 1, MAX_SOUND_PARTS)),
      /** Priority of the sound (A2, 0 a clue … 5 a decoration); absent, its base cue's. */
      priority: z.optional(z.int().check(z.minimum(0), z.maximum(5))),
    }))),
    /**
     * Sounds of the material families (audio v2, A9, `material-sounds.ts`): the rolling noise and
     * the knock the level gives a family in place of the engine's. Absent: the engine's.
     */
    materialSounds: z.optional(z.partialRecord(z.enum(SOUND_FAMILIES), z.strictObject({
      roll: z.optional(variantId), impact: z.optional(variantId),
      /** An object pushed or dragged over it (docs/228). */
      push: z.optional(z.union([z.literal('silent'), variantId])),
    }))),
    /**
     * Sound files imported in the Lab (audio v2, A4, `sound-files.ts`): encoded bytes in base64,
     * played by the bank's `sample` variants. `rate`: the rate the game decodes them at (less
     * memory than the context's); `loop`: the part repeated when the sound loops. `credit`: where
     * the file comes from and its licence (a `cc-by` credit stays in the game).
     */
    soundFiles: z.optional(z.partialRecord(soundFileId, z.strictObject({
      label: text(1, 60), mime: z.enum(SOUND_FILE_MIMES),
      data: z.string().check(z.maxLength(MAX_SOUND_FILE_CHARS), z.regex(/^[A-Za-z0-9+/]*={0,2}$/)),
      seconds: num(0.01, 600),
      rate: z.optional(z.int().check(z.minimum(8000), z.maximum(48000))),
      loop: z.optional(z.strictObject({ start: num(0, 600), end: num(0, 600) })),
      credit: z.optional(z.strictObject({
        license: z.enum(SOUND_LICENSES), author: z.optional(text(1, 80)), url: z.optional(text(1, 300)), proof: z.optional(text(1, 300)),
      })),
      /** Lab only (stripped by the export): tags of the library, the hash of the original file. */
      tags: z.optional(list(text(1, 30), 1, 8)),
      original: z.optional(z.string().check(z.regex(/^[0-9a-f]{64}$/))),
    }))),
    capabilities: z.optional(capabilitySourcesSchema),
    /**
     * How capabilities start besides their source (v40, ADR 0087): unknown to the player (hidden
     * from the capability HUD) or faulty. Absent: known and working, as before v40.
     */
    capabilityStates: z.optional(capabilityStartSchema),
    /**
     * A trainee R-01 (lot ROBOT-3, note 43): its arms under a straitjacket (ROBOT-3b), the gripper refused
     * (as `capabilities.gripper: 'off'`); the rest works. Absent: the arms are free.
     */
    trainee: z.optional(z.literal(true)),
    /** Freed of the straitjacket, R-01 brings its arms out by itself (SORTIE-6). Absent: they stay stowed, the player's to bring out (R). */
    freedArms: z.optional(z.literal(true)),
    /**
     * Robot modes (v44, ADR 0092): the shapes the player may take here and the one at the start.
     * Absent: the tall tank only, as before v44.
     */
    robotModes: z.optional(robotModesSchema),
    /** How R-01 drives here (docs/238 § 4). Absent: as always. */
    robotDrive: z.optional(robotDriveSchema),
    /** The gestures of the level R-01 plays in place of its own reactions (docs/238 § 4). Absent: its own. */
    robotMoods: z.optional(robotMoodsSchema),
    /** The same for the humanoid alone (docs/245). Absent: those of all its shapes, else its own. */
    robotMoodsStanding: z.optional(standingMoodsSchema),
    /** Which side they are played on (docs/245). Absent: at random for R-01's own, as written for a gesture of the level. */
    robotMoodSides: z.optional(moodSidesSchema),
    /** The same for the humanoid alone. Absent: that of all its shapes. */
    robotMoodSidesStanding: z.optional(standingSidesSchema),
    /** MAINS-7: `busy`, a hand that holds something works no control (the head still presses the buttons). Absent: as before, the hands do both. */
    hands: z.optional(z.strictObject({ busy: z.optional(z.literal(true)) })),
    /**
     * Ghost Protocol (v13): the only switch of the decoy codes of this level's terminals; `message`
     * is their default reaction (a terminal's own message comes first). Absent: off.
     */
    /**
     * After a fall into a pit (v97, lot P-3, greg answer 131): R-01 goes on from where it last
     * stood safely (`checkpoint`, absent), or is « déconnecté » and starts the level again.
     */
    fall: z.optional(z.enum(['checkpoint', 'disconnect'])),
    /**
     * Seconds R-01 is seen falling into a pit, the camera still over it, before it comes back
     * (lot PF-2, docs/92; 0.8 when absent).
     */
    fallHold: z.optional(num(0, 3)),
    /**
     * Lot VERINS-1 (docs/195): `false`, R-01 holds on any leaning deck: no stumble, no throw, its body
     * does not make up for the lean. Absent: it reacts.
     */
    deckBalance: z.optional(z.literal(false)),
    /**
     * Lot PORTEE-1 (docs/157): rooms of the plan and objects « Exporter pour le jeu » keeps even when
     * R-01 can never reach them. The Lab's own data: left out of the game.
     */
    exportKeep: z.optional(list(id, 1, 64)),
    ghostProtocol: z.optional(z.strictObject({ enabled: z.boolean(), message: z.optional(text(1, 240)) })),
    /**
     * Loading screen of this level (v14): shown as soon as the level is known, from its first
     * load. `title` replaces the transmission label; `mix` shows the level's texts first, then
     * the game's; `level` only the level's. Never required to solve anything (no added wait).
     */
    loading: z.optional(z.strictObject({
      title: z.optional(text(1, 60)),
      mode: z._default(z.enum(['mix', 'level']), 'mix'),
      transmissions: z._default(list(z.strictObject({ id, text: text(1, 160) }), 0, 12), []),
      /** The game's Neural Boot when this level starts the campaign (lot NB): colours, ball's effect, cube's rays. */
      boot: z.optional(neuralBootSettingsSchema),
      /** R-01's boot at the start of the level (lot RB-2): its lines and the view after it. */
      robot: z.optional(robotBootSettingsSchema),
    })),
    /**
     * Browser Protocol (v14): fictional logs written to the browser console and game cookies set
     * when the room becomes playable (`enter`) or when an entity's boolean output takes `value`.
     * Write only: the game never reads them back. Plain text, closed list of styles.
     */
    /**
     * Waiting reactions of R-01 (v17, docs/36-animations-robot.md): after `delay` seconds without
     * any key or mouse input the robot glances around, sighs, dozes off (and feels dizzy at an
     * edge). Presentation only. Absent: on, 30 s.
     */
    /**
     * Engine and performance settings (v20, docs/engine/15): presentation policies of this level
     * (shadow filtering, head lamp shadow, adaptive resolution). Absent: all automatic.
     */
    engine: z.optional(engineSettingsSchema),
    /**
     * Design resource profile of this level (v47, docs/51): the budgets the Lab's Resource Monitor
     * checks the level against. Design data only: the runtime never reads it, it changes no
     * content, mechanism or graphics profile. Absent: Low Spec.
     */
    resources: z.optional(resourceSettingsSchema),
    /**
     * Light language of this level (v23, docs/engine/24): night glow of the controls the player
     * operates, blink of temporary states. Absent: the engine's defaults.
     */
    lightLanguage: z.optional(lightLanguageSchema),
    idleReactions: z.optional(z.strictObject({
      enabled: z._default(z.boolean(), true),
      delay: z._default(z.int().check(z.gte(IDLE_DELAY.min), z.lte(IDLE_DELAY.max)), IDLE_DELAY.default),
    })),
    browserProtocol: z.optional(z.strictObject({
      console: z._default(list(z.strictObject({
        id, on: browserTrigger,
        level: z._default(z.enum(['log', 'info', 'warn']), 'info'),
        style: z._default(z.enum(browserStyles), 'terminal'),
        text: text(1, 400),
      }), 0, 12), []),
      cookies: z._default(list(z.strictObject({
        id, on: browserTrigger,
        name: z.string().check(z.regex(/^agi-r-[a-z0-9-]{1,32}$/)),
        value: z.string().check(z.minLength(1), z.maxLength(200), z.regex(COOKIE_VALUE)),
        /** Lifetime in days; absent: until the browser closes. */
        maxAgeDays: z.optional(z.int().check(z.gte(1), z.lte(7))),
      }), 0, 4), []),
    })),
  })),
  /** Optional robot battery: attempts end when it is empty (limited exploration). */
  battery: z.optional(z.strictObject({
    capacity: num(1, 100000),
    perMetre: z._default(num(0, 1000), 1), perRadian: z._default(num(0, 1000), 0.2),
    lampPerSecond: z._default(num(0, 1000), 0.02), perAction: z._default(num(0, 1000), 2),
    idlePerSecond: z._default(num(0, 1000), 0),
    /**
     * Share of every cost while R-01 is folded (« Tank compact », greg 2026-12-12): absent, half
     * (`COMPACT_BATTERY_FACTOR`). Optional field: older levels stay valid and get the half too.
     */
    compactFactor: z.optional(num(0, 1)),
    /**
     * What the other postures cost (greg, 2026-12-22): the humanoid's share of every cost, then what
     * the arms out and a thing held add to it. Optional: absent, the defaults of `robot-modes.ts`.
     */
    humanoidFactor: z.optional(num(1, 10)),
    armsShare: z.optional(num(0, 5)),
    carryShare: z.optional(num(0, 5)),
    /** Charge at the start, in percent of `capacity`; absent: full. A level can start weak. */
    startPercent: z.optional(num(1, 100)),
  })),
  entities: z.array(z.strictObject({
    id,
    label: text(1, 80),
    position,
    size: z.tuple([dimension, dimension, dimension]),
    color,
    solid: z.boolean(),
    /**
     * `ramp`: walkable slope rising towards `slope` across the entity box; never blocks movement.
     * `stairs`: the same rise as steps of 6 cm at most, climbed like ledges (twice as steep).
     * `curve`: a belt that turns (`mechanism.curve`), level or banked.
     */
    shape: z.optional(z.enum(['box', 'ramp', 'stairs', 'curve'])),
    slope: z.optional(z.enum(['+x', '-x', '+z', '-z'])),
    /**
     * Stairs (v87, lot ES-2, greg 2026-12-10): the height of each step, 6 cm when absent (the tank
     * climbs them); over a step (7 cm), human steps that only the humanoid climbs (17 cm).
     */
    riser: z.optional(num(0.03, 0.2)),
    /**
     * Ramp or stairs open underneath (v87, lot ES-1): a flight on a sloped underside; R-01 passes
     * under it where its head clears that underside. Absent: a full block down to the floor.
     */
    open: z.optional(z.boolean()),
    /**
     * Quarter turns around Y (visual only). `size` always stays the world-axis box used for
     * collisions: rotating an entity swaps its width and depth instead of tilting its collider.
     */
    yaw: z.optional(z.int().check(z.gte(0), z.lte(3))),
    /**
     * Quarter turns around X then Z, applied after `yaw` (visual orientation = Rz·Rx·Ry). Only for
     * props without a mechanism: their world box (`size`) and colliders follow, like with `yaw`.
     */
    tilt: z.optional(z.tuple([z.int().check(z.gte(0), z.lte(3)), z.int().check(z.gte(0), z.lte(3))])),
    /**
     * A painted box slanted along X or Z (lot CONDUITS-5, a sloping duct's walls and roof): drawn as
     * the box `rise` metres lower than `size`, its far end along `axis` raised by `rise` (negative:
     * lowered). `size` stays the world box that holds it, used for collisions. Only for an entity
     * with a `surface`, without a mechanism. `top` (CONDUITS-13): the rise of its top when it is
     * not the bottom's (a wall on a flat floor under a roof that already climbs). `bends`
     * (CONDUITS-20): where its bottom and its top bend, `[place along it, share of its rise already
     * climbed]`, both from 0 to 1: one piece from flat to slope, where three stood side by side.
     */
    shear: z.optional(z.strictObject({
      axis: z.enum(['x', 'z']), rise: num(-4, 4), top: z.optional(num(-4, 4)),
      bends: z.optional(z.strictObject({ bottom: z.optional(shearBends), top: z.optional(shearBends) })),
    })),
    /**
     * Free turn around Y in degrees, on top of `yaw` (whose quarter turns keep `size` as the box
     * before this angle). Only for props without a mechanism (or that R-01 pushes, PORTER-1), standing upright, not ramps or
     * stairs: their collisions are cut into a few axis-aligned slices that follow the turned
     * footprint (`content/collision-bodies.ts`).
     */
    angle: z.optional(num(-45, 45)),
    /**
     * Editor link (like a CAD assembly tree): the entity is attached to `parent` (a paper on a
     * table, a table on the floor, a lamp on the ceiling). Moving or turning the parent in the
     * Studio carries its children. Positions stay in world space: the runtime ignores the link.
     */
    parent: z.optional(id),
    /**
     * Lot OU-3 (réponse 309), optional field without a version: the assembly of the catalogue this entity was placed with, as
     * `<prefab>-<n>` (`door-office-1`). The Studio chooses its members together; a double-click
     * chooses one. Editor only: the runtime ignores it.
     */
    assembly: z.optional(id),
    /**
     * Optical bench (v11, lot O6): the entity rides the slider `mount` (a carriage on its rail)
     * and moves with its travel. Not solid, never a slider itself, one level only.
     */
    mount: z.optional(id),
    /**
     * Materials of the box faces, sized in metres (`scale` = metres per texture repeat). `uv`
     * places the texture (content/uv.ts): repeated in metres, or one picture filling the face,
     * with offset, stretch, angle and mirror.
     */
    surface: z.optional(z.strictObject({
      material: surfaceId, tint: z.optional(color), scale: z.optional(num(0.05, 20)),
      /** Pattern rotation (degrees), surface roughness (0 glossy..1 matte), light emission (0..2). */
      rotation: z.optional(z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)])),
      roughness: z.optional(num(0, 1)), emission: z.optional(num(0, 2)), metalness: z.optional(num(0, 1)),
      /** Relief drawn from the pattern (MS-5, 0..1): an optional field, no new version (docs/80). */
      relief: z.optional(num(0, 1)),
      grain: z.optional(grainLevelSchema),
      uv: z.optional(uvPlacement),
      faces: z.optional(z.partialRecord(z.enum(faces), z.strictObject({
        material: surfaceId, tint: z.optional(color), scale: z.optional(num(0.05, 20)),
        rotation: z.optional(z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)])),
        roughness: z.optional(num(0, 1)), emission: z.optional(num(0, 2)), metalness: z.optional(num(0, 1)),
        relief: z.optional(num(0, 1)),
        grain: z.optional(grainLevelSchema),
        uv: z.optional(uvPlacement),
      }))),
    })),
    /**
     * Collision boxes of a static prop, as min/max corners in fractions of its box (0..1 on each
     * axis), so they follow resizing and quarter turns. A table is a top and four legs: R-01 drives
     * under it. Without colliders, a solid entity collides as its whole box.
     */
    colliders: z.optional(list(z.strictObject({
      min: z.tuple([num(0, 1), num(0, 1), num(0, 1)]), max: z.tuple([num(0, 1), num(0, 1), num(0, 1)]),
    }), 1, 12)),
    grippable: z.optional(z.literal(true)),
    /** How R-01 takes a grippable thing (MAINS-3, 4): one hand, both, or both just off the floor; a pushed block is dragged (MAINS-5); absent, its size and mass say it. */
    hold: z.optional(z.strictObject({ how: z.optional(z.enum(['one', 'both', 'heavy', 'drag'])), /** A control both hands work (MAINS-7). */ hands: z.optional(z.literal(2)), /** Whether R-01 may throw it (MAINS-8); absent, all but the optical parts. */ throw: z.optional(z.boolean()) })),
    finish: z.optional(z.literal('industrial-wall')),
    model: z.optional(z.enum(kitAssetIds)),
    /**
     * v86 (lot Z-2, docs/72): ZIA may show her face on this screen of the kit (`zia-screens.ts`),
     * in one of three tints; by default her eyes follow the robot and she reacts when it comes near.
     */
    zia: z.optional(z.strictObject({
      tint: z._default(z.enum(ziaTints), 'green'), gaze: flag(true), react: flag(true),
      /** Lot IA-1 (docs/96, optional, no schema bump): which AI of the cast the screen shows; absent: ZIA. */
      who: z.optional(z.enum(aiCastIds)),
      /** Lot IA-4 (optional): ZIA's digital eyes (glyphs of the bench V18) instead of her round ones. */
      eyes: z.optional(z.literal('digital')),
    })),
    /**
     * Lot EC-1 (greg 2026-12-12), optional, no schema bump: what a flat screen of the kit shows by
     * itself — a still image, a few images in turn every `seconds` (a short video), or nothing
     * (off). Absent: ZIA's face when `zia` is set, else the kit's own glass. `colour: false` shows
     * the images in the screen's phosphor tint.
     */
    screen: z.optional(z.strictObject({
      /** Lot Z-13 (optional value, no schema bump): `scores`, the score board of the play. */
      show: z.enum(['image', 'slides', 'off', 'scores', 'clip']),
      /** Lot PROJ-1 (optional): the animation of `show: 'clip'` (`screen-clips.ts`). */
      clip: z.optional(z.enum(clipIds)),
      images: z.optional(z.array(z.enum(artworkIds)).check(z.minLength(1), z.maxLength(8))),
      seconds: z.optional(num(0.5, 30)),
      colour: z.optional(z.boolean()),
      /** Lot Z-13: the lines of the score board, what lights it (`score-board.ts`). */
      scores: z.optional(scoreSettingsSchema),
    })),
    /**
     * Lot PROJ-1 (docs/135, optional, no schema bump): how a projector of the kit throws `screen`
     * (or `zia`) on the surface in front of it: the width of the picture (m), the tilt of its lens
     * (degrees, positive downwards), its format, its beam shown in the air or not.
     */
    projection: z.optional(z.strictObject({
      width: num(0.3, 8), pitch: num(-90, 90),
      format: z.optional(z.enum(pictureFormats)),
      beam: z.optional(z.boolean()),
    })),
    /**
     * Imported model drawn instead of the kit (v19, docs/37): the id of a model stored with the
     * importer. Visual only; when it is missing, the kit visual (`model`) is drawn.
     */
    importedModel: z.optional(z.string().check(z.regex(MODEL_ID))),
    modelGrain: z.optional(grainLevelSchema),
    modelGrainZones: z.optional(z.record(grainZoneSchema, grainLevelSchema)),
    /**
     * Parametric form (v76, lot FP-1, docs/61): a shape of the Studio's library (`geometry/primitives`)
     * and its parameters, built when the room is shown and fitted to the box. Visual only, like
     * `importedModel` (which wins); an unknown shape keeps the kit visual.
     */
    form: z.optional(z.strictObject({ shape: id, axis: z.optional(z.enum(['x', 'y', 'z'])), params: z.record(id, num(0, 100)) })),
    /**
     * Moving platform (v93, lot P-2, docs/73): a solid prop without mechanism travels through
     * `points` (offsets from its place, in metres, its place being the first point) at `speed`
     * metres per second. `cycle`: back and forth by itself (`closed`: round the circuit, back to
     * its place), waiting `dwell` seconds at the ends; `signal`: to the last point while the
     * object `on` sends yes, back otherwise; `auto`: to the last point while R-01 stands on it,
     * back after `dwell` seconds once it left. Played by the animation engine as a clip made from
     * the room (`route-clips.ts`): it carries R-01 and stops when something is in the way.
     */
    route: z.optional(z.strictObject({
      points: list(z.tuple([num(-20, 20), num(-10, 10), num(-20, 20)]), 1, ROUTE_POINTS),
      mode: z._default(z.enum(['cycle', 'signal', 'auto']), 'cycle'),
      speed: z._default(num(0.1, 3), 0.6),
      dwell: z._default(num(0, 30), 1.5),
      closed: z.optional(z.literal(true)),
      on: z.optional(id),
      /** ROBOTS-2 (docs/217): a mobile robot goes round what bars its way, over this many metres at most; absent: it waits. */
      around: z.optional(num(1, 10)),
      /**
       * v96 (lot P-2b, greg answer 210): for each point of `points`, in order, the speed to reach it
       * (`speed` when absent) and the wait there (none at a point on the way, `dwell` at the last).
       */
      legs: z.optional(list(z.strictObject({ speed: z.optional(num(0.1, 3)), wait: z.optional(num(0, 30)),
        /** Lot USINE-1: once the wait is over, it goes on only when this object says yes (`cycle` only). */
        on: z.optional(id),
        /** PERS-A (docs/238): the animation of the level a mobile robot plays once there (`cycle` only). */
        play: z.optional(id) }), 1, ROUTE_POINTS)),
      /** PERS-A: the same at its own place, and the one it plays while it rolls. */
      play: z.optional(id),
      move: z.optional(id),
    })),
    /** A window (docs/259): drawn by its own lot from its box, its front to a room; `view`: what it shows with nothing behind. */
    window: z.optional(z.strictObject({ look: z.enum(WINDOW_LOOKS), glass: z.optional(color), view: z.optional(z.enum(WINDOW_VIEWS)) })),
    /**
     * Slime (SLIME-1, docs/147, optional, no schema bump): a solid prop that goes after R-01 when it
     * sees it. `curious` stops to watch it, `hunter` comes up to it. Its moves are the world's.
     * SLIME-2: `asleep` until a reaction wakes it; `patrol`: offsets [x, z] from its place it walks
     * through and back (`closed`: round) while it does not see R-01.
     */
    slime: z.optional(z.strictObject({ temper: z.enum(['curious', 'hunter']), sight: z.optional(num(1, 15)), speed: z.optional(num(0.2, 2.5)), asleep: z.optional(z.literal(true)),
      // SLIME-3: the jumps it makes, on a whim and over what bars its way; absent: none.
      jump: z.optional(z.enum(['low', 'high', 'random'])),
      // SLIME-4: laser cannons on its sides, and what a hit does to R-01; absent: none.
      laser: z.optional(z.enum(['stun', 'deadly'])),
      /** What a hit takes from R-01's battery, in percent of a full one; absent: `LASER_DAMAGE`. */
      damage: z.optional(num(0, 100)),
      /** What a hunter takes from it each time it touches R-01, in the same percent; absent: `touchDamage`. */
      grab: z.optional(num(0, 50)),
      /** How long it aims before it fires (s): the warning; and how long it rests after. Absent: 1.2 s, 2.5 to 4 s. */
      aim: z.optional(num(0.4, 4)), rest: z.optional(num(0.5, 10)),
      patrol: z.optional(z.strictObject({ points: list(z.tuple([num(-20, 20), num(-20, 20)]), 1, ROUTE_POINTS), closed: z.optional(z.literal(true)) })) })),
    /** How far its joints may go, in their own unit (docs/238, the robot dog of the kit); absent: as far as they are made for. */
    limits: z.optional(z.record(id, z.tuple([num(-360, 360), num(-360, 360)]))),
    /** Its modes (docs/238 § 4): the memory of steps that says which one it is in (`character-modes.ts`). */
    modes: z.optional(id),
    /** Its own version of the movements it has by itself: the animation played in place of each (`own-moves.ts`). */
    moves: z.optional(z.record(id, id)),
    /** Other versions of a movement: each time it does it, one of them or its first version, at random. */
    variants: z.optional(z.record(id, list(id, 1, 4))),
    /** Its look and its rest (docs/238 § 4, `character-life.ts`). */
    life: z.optional(lifeSchema),
    armor: z.optional(armorSchema),
    /** Its life bar above it, once R-01 has the laser; absent: as `showsLife` says (`life-bar.ts`). */
    lifeBar: z.optional(z.boolean()),
    /** How near it hears R-01 at full speed, falling or bumping, whatever stands between them (m; docs/238 § 8); absent: it hears nothing. */
    hears: z.optional(num(1, 15)),
    /** What is its own in one of its modes, by the name of the mode (`mode-traits.ts`). */
    modeTraits: z.optional(z.record(text(1, 30), z.strictObject({
      /** How far its joints go; those left out as in `limits`. */
      limits: z.optional(z.record(id, z.tuple([num(-360, 360), num(-360, 360)]))),
      moves: z.optional(z.record(id, id)),
      life: z.optional(lifeSchema),
      armor: z.optional(armorSchema),
      /** Out of action: it minds nobody and does nothing by itself until it leaves this mode (docs/238 § 7). */
      out: z.optional(z.enum(['beaten', 'broken', 'asleep'])),
      /** Its speed, times that of its sheet, on its route or after R-01; 0: it stays where it is. */
      speed: z.optional(num(0, 3)),
      /** A slime: another temper than that of its sheet; its cannons shut. */
      temper: z.optional(z.enum(['curious', 'hunter'])),
      laser: z.optional(z.literal(false)),
      aim: z.optional(num(0.4, 4)),
      /** A way of its own, from its place as `route` (a robot that goes by itself) or `patrol` (a slime); no point: a robot waits at its place. */
      way: z.optional(z.strictObject({ points: list(z.tuple([num(-20, 20), num(-10, 10), num(-20, 20)]), 0, ROUTE_POINTS), closed: z.optional(z.literal(true)) })),
    }))),
    /** A quadruped that minds R-01 (lot CHIEN-1, docs/201, optional, no schema bump): see `companion.ts`. */
    companion: z.optional(z.strictObject({ range: num(0.5, 6), watch: z.optional(z.literal(true)), wait: z.optional(z.literal(true)), knock: z.optional(z.strictObject({ falls: num(...KNOCK_LIMITS.falls), down: num(...KNOCK_LIMITS.down) })) })),
    /** A mobile robot that follows R-01 or carries a crate (lot ROBOTS-3, docs/229, optional, no schema bump): see `couriers.ts`. */
    courier: z.optional(z.strictObject({ start: z.optional(z.enum(['follow', 'carry'])), gap: z.optional(num(...COURIER_GAPS)), speed: z.optional(num(...COURIER_SPEEDS)), load: z.optional(id), to: z.optional(id) })),
    /**
     * Trap platform (v97, lot P-3, docs/73, greg answers 131, 133): a solid prop without mechanism
     * that falls away. `collapse`: after R-01 stood `after` seconds on it, it shakes, falls and
     * comes back by itself `back` seconds later; `signal`: it falls away while the object `on`
     * sends yes and comes back when it sends no. Played by the animation engine (`route-clips.ts`).
     */
    /**
     * Springboard (lot P-4, docs/73, greg answer 134): R-01 that lands or drives onto its top is
     * thrown up `height` metres (0,5, 1 or 1,5 m in the sheet), whatever its own jump.
     */
    spring: z.optional(z.strictObject({ height: num(0.2, 2) })),
    /**
     * Turntable (NIVEAU-1B, docs/183, optional, no schema bump): a round platform turns on itself at
     * this many degrees a second (positive: to the left seen from above) and takes R-01 round with it.
     */
    spin: z.optional(num(-90, 90)),
    /** On three or six jacks (lot VERINS-1, docs/195, optional): the deck leans every way under R-01 (`content/jacks.ts`). */
    jacks: z.optional(z.strictObject({
      count: z.union([z.literal(3), z.literal(6)]),
      motion: z.enum(JACK_MOTIONS),
      angle: num(...JACK_ANGLE),
      period: num(...JACK_PERIOD),
      toward: z.optional(num(0, 360)),
      mode: z.enum(JACK_MODES),
      on: z.optional(id),
      dials: z.optional(z.strictObject({ motion: z.optional(id), angle: z.optional(id), pace: z.optional(id) })),
    })),
    trap: z.optional(z.strictObject({
      /** Lot P-3b (greg answer 216): `appear`, only there while the object `on` sends yes. */
      kind: z.enum(['collapse', 'signal', 'appear']),
      after: z._default(num(0.2, 10), 1),
      back: z._default(num(1, 60), 4),
      on: z.optional(id),
    })),
    /**
     * Options of a production machine (lot USINE-3, docs/172), drawn in its own mesh: a closed
     * electrical cabinet, and points to plug cables and pipes in. Absent: none.
     */
    fittings: z.optional(list(z.strictObject({ kind: z.enum(FITTINGS), side: z.optional(z.enum(FITTING_SIDES)), inside: z.optional(z.literal(true)) }), 1, FITTINGS.length)),
    /** What comes out of it: steam, sparks, drops… (docs/175, content/particles.ts). `[]`: a machine that lets nothing out. */
    particles: z.optional(particlesSchema),
    /** The air of a grille or a fan (GRAPHISME-10, content/breeze.ts): none, or with ribbons tied to it. Absent: it blows, without ribbons. */
    breeze: z.optional(z.enum(['off', 'ribbons'])),
    /** What a puddle is made of (GRAPHISME-11). Absent: water. */
    liquid: z.optional(z.enum(['oil'])),
    /** No drop falls from the ceiling into this puddle of water (GRAPHISME-23). Absent: they do. */
    drips: z.optional(z.enum(['off'])),
    castShadow: z.optional(z.boolean()),
    /** Mesh configuration (v34, ADR 0079, content/mesh-config.ts): collisions, light, shadows, visibility. */
    mesh: z.optional(meshSchema),
    /**
     * Physical material (v60, ADR 0132, content/physics-materials.ts): adherence, friction and
     * resistance of the surface, apart from its look; mass and dynamics of a pushed block.
     */
    physics: z.optional(physicsSchema),
    /**
     * Reading view (« Inspecter », v6): a short text and/or a procedural picture shown sharp in a
     * panel, whatever the graphics profile. Only reachable when the robot sees the entity.
     */
    inspect: z.optional(z.strictObject({
      title: z.optional(text(1, 40)),
      text: z.optional(text(1, 600)),
      artwork: z.optional(z.enum(artworkIds)),
    }).check(z.refine(value => value.text !== undefined || value.artwork !== undefined, 'Texte ou image requis.'))),
    /** Generated from the floor plan: wall, floor, ceiling or lintel (moved by the plan only). */
    structure: z.optional(z.enum(['wall', 'floor', 'ceiling', 'lintel', 'door', 'pillar', 'light', 'trigger'])),
    /**
     * Backstage (v26): a logic block that computes like any other but has no presence in play. It
     * is not drawn, casts nothing and cannot be aimed at; the editor still shows it. Only for the
     * pure logic mechanisms (gates, memories, animation blocks) on a non-solid entity. Left out,
     * the block is a visible module of the room, with its indicator: a clue the player can read.
     */
    backstage: z.optional(z.boolean()),
    soundGain: z.optional(num(0, 1)),
    soundReach: z.optional(num(MIN_SOUND_REACH, MAX_SOUND_REACH)),
    /**
     * What a wall or a closed door, an open door, and (optional, lot SO-U10) the floor between two
     * storeys let through of this source; left out, the usual values of `audio/occlusion.ts`.
     */
    soundTransmission: z.optional(z.strictObject({ wall: num(0, 1), openDoor: num(0, 1), floor: z.optional(num(0, 1)) })),
    soundPurpose: z.optional(z.literal('ambience')),
    soundDecor: z.optional(z.literal(true)),
    /**
     * A continuous sound of the object (SO-U6): a hum, a hiss, water, heard within its reach as
     * long as the level runs, through walls muffled. `gain` 0 to 1 (absent: 1).
     */
    soundLoop: z.optional(z.strictObject({ kind: z.enum(SOUND_LOOPS), gain: z.optional(num(0, 1)) })),
    /**
     * The sounds of this object are a clue the puzzle needs (audio v2, A2): priority 0, never
     * merged, stolen, simplified or silenced by the caps, and said on the screen when heard
     * (their visual fallback, docs/03).
     */
    soundClue: z.optional(z.literal(true)),
    /**
     * The sounds of a machine in three phases (audio v2, A5): `start` when it turns on, `run` looped
     * while it is on (its pitch following a conveyor's speed), `stop` when it turns off. Variants
     * of the bank, made in the atelier Sons from parametric industrial components.
     */
    soundEvents: z.optional(z.strictObject({ start: z.optional(variantId), run: z.optional(variantId), stop: z.optional(variantId) })),
    soundCues: z.optional(z.partialRecord(z.enum(CUES), soundAssignment)),
    mechanism: z.optional(mechanisms),
  })).check(z.maxLength(ROOM_LIMITS.entities)),
  floorPlan: z.optional(floorPlanSchema),
  links: z.array(z.strictObject({
    from: id, to: id, input: z._default(id, 'in'),
  })).check(z.maxLength(ROOM_LIMITS.links)),
  /**
   * Objectives of the level (v21, docs/engine/19): what a solved room must have shown, as outputs
   * of the signal graph. A step names the output of an existing entity and the value expected of
   * it; it computes nothing (a compound condition is a node of the graph). `sequence`: in this
   * order; `any`: in any order. Followed by the world from signal changes, never read by the
   * simulation: an objective opens no door.
   */
  objectives: z.optional(z.strictObject({
    order: z._default(z.enum(['sequence', 'any']), 'sequence'),
    steps: list(z.strictObject({
      id,
      label: z.optional(text(1, 120)),
      signal: id,
      expected: z.union([z.boolean(), num(-1e6, 1e6)]),
      /** Numbers only: accepted distance to `expected` (0.001 when absent). */
      tolerance: z.optional(num(0, 1e6)),
    }), 1, 24),
    /** What the author must still check by eye (never evaluated). */
    note: z.optional(text(1, 400)),
  })),
  /**
   * Animations of the level (v25, docs/39): clips (tracks of keys, behaviours, signals, events,
   * camera, robot, sub-sequences) and virtual cameras. Absent: nothing is animated and the
   * animation engine is not even created.
   */
  animations: z.optional(animationsSchema),
  /**
   * Named values of the room (v33, docs/45): flags, counters, steps of a puzzle. Reactions read and
   * write them; they are signals too, that objectives may watch.
   */
  memories: z.optional(memoriesSchema),
  /** Reactions of the room (v33, docs/45): « Quand… seulement si… faire… », stored as written. */
  reactions: z.optional(reactionsSchema),
  /** Named groups of objects (GROUPES-1, docs/215) that actions of reactions command together. */
  objectGroups: z.optional(objectGroupsSchema),
  /** Mouvements saved under a name (v35, docs/46 § 6.7), played by reactions on any object. */
  motions: z.optional(motionsSchema),
  /** Programmable terminals (v36, docs/47): dialogues, commands, hints and reactions as data. */
  terminals: z.optional(terminalsSchema),
  /** Their test scenarios (v36): Lab data, removed from a level exported for the game. */
  terminalScenarios: z.optional(terminalScenariosSchema),
  /** Notes the authors leave in the level (docs/234): Lab data, removed from a level exported for the game. */
  authorNotes: z.optional(list(z.strictObject({
    id, text: text(1, 600), at: z.tuple([num(-100, 100), num(-100, 100), num(-100, 100)]),
    /** The object it goes along with. */
    on: z.optional(id),
    author: z.optional(text(1, 40)), date: z.optional(z.string().check(z.regex(/^\d{4}-\d\d-\d\d$/))), done: z.optional(z.literal(true)),
  }), 1, 200)),
  /** Author views, stripped by gameLevel before collecting resources. */
  logicSheets: z.optional(list(logicSheet, 1, 32).check(z.refine(items =>
    new Set(items.map(item => item.id)).size === items.length, 'Identifiant de feuille en double.'))),
  /** ZIA's typical replies written by the author (Z-10, docs/72 § 7): optional, no schema bump. */
  ziaReplies: z.optional(ziaRepliesSchema),
  /** What ZIA answers to words the player types on the phone (ZA-3): optional, no schema bump. */
  ziaKeywords: z.optional(ziaKeywordsSchema),
  /** Dialogues of the level's AIs in nodes (lot DG-1, docs/98): optional, no schema bump. */
  dialogues: z.optional(dialoguesSchema),
  /** Statistics recorded and shown at the end of the level (Z-12): optional, no schema bump. */
  stats: z.optional(statsSettingsSchema),
  /**
   * Palette of the level fixed by its author (v52, docs/53 § 7.5 bis): the colours its objects
   * should share, offered first in the Meshs atelier's « Peinture ». Absent: the palette is
   * computed from the colours the room uses. Presentation only, never read by the simulation.
   */
  palette: z.optional(list(color, 1, MAX_LEVEL_PALETTE).check(z.refine(colors => new Set(colors.map(item => item.toLowerCase())).size === colors.length, 'Couleur en double dans la palette.'))),
  /** Routes (v55, docs/54; cables and pipes v56, docs/55): checked by `route-schema.ts`. */
  routes: z.optional(z.array(routeShell).check(z.maxLength(128))),
  /**
   * Conveyor lines laid by 3D points (lot CONVOYEURS-1, docs/132), optional, no migration: edit
   * data of the Lab. Each line's pieces are ordinary conveyors of `entities` (ids `<id>-1`, `<id>-2`…),
   * generated again from these points by content/conveyor-line.ts; the game reads only the pieces.
   */
  conveyorLines: z.optional(z.array(z.strictObject({
    id,
    /** Points of the belt's top (m, world), sides along X or Z; a side whose height changes is a slope. */
    points: z.array(z.tuple([num(-100, 100), num(0, 20), num(-100, 100)])).check(z.minLength(2), z.maxLength(24)),
    /** Height of the floor the supports stand on (absent: 0). */
    floor: z.optional(num(0, 20)),
    width: z.optional(num(0.3, 1.5)),
    /** m/s, positive from the first point to the last. */
    speed: z.optional(num(-3, 3)),
    /** Dressing of its edges: guide bars, mesh guards or solid sides (absent: bare). */
    sides: z.optional(z.enum(['guide', 'grid', 'wall'])),
    /** Design of its belt and colour of its marks (lot TAPIS-2). */
    look: z.optional(beltLook),
    tint: z.optional(color),
    color: z.optional(color),
    /** Each piece is commanded on its own (lot TAPIS-4; absent: the first piece commands the whole line). */
    apart: z.optional(z.literal(true)),
    /** Its corners as curves (docs/223; absent: square corners): the radius of their middle line, smaller where a side is too short, and how much they lean (degrees). */
    curve: z.optional(z.strictObject({ radius: num(0.15, 6), bank: z.optional(num(1, 26)) })),
  })).check(z.maxLength(16))),
}).check(z.superRefine((room, context) => {
  const soundLibrary = room.settings?.soundLibrary;
  if (Object.keys(soundLibrary ?? {}).length > MAX_SOUND_VARIANTS) {
    context.addIssue({ code: 'custom', path: ['settings', 'soundLibrary'], message: `Au plus ${MAX_SOUND_VARIANTS} variantes sonores.` });
  }
  for (const issue of soundBankIssues(soundLibrary)) context.addIssue({ code: 'custom', path: ['settings', 'soundLibrary', issue.id], message: issue.message });
  const soundFiles = room.settings?.soundFiles ?? {};
  for (const [id, variant] of Object.entries(soundLibrary ?? {})) {
    if (variant?.sample && !soundFiles[variant.sample as SoundFileId]) context.addIssue({ code: 'custom', path: ['settings', 'soundLibrary', id, 'sample'], message: `Fichier sonore introuvable : ${variant.sample}.` });
  }
  const files = Object.values(soundFiles);
  if (files.length > MAX_SOUND_FILES) context.addIssue({ code: 'custom', path: ['settings', 'soundFiles'], message: `Au plus ${MAX_SOUND_FILES} fichiers sonores.` });
  if (files.reduce((sum, file) => sum + (file?.data.length ?? 0), 0) > MAX_SOUND_FILE_CHARS) {
    context.addIssue({ code: 'custom', path: ['settings', 'soundFiles'], message: `Les fichiers sonores d’un niveau sont limités à ${Math.round(MAX_SOUND_FILE_CHARS * 3 / 4 / 1024)} Kio.` });
  }
  const checkSound = (value: string, path: (string | number)[]) => {
    if (value.startsWith('son-') && !Object.hasOwn(soundLibrary ?? {}, value)) {
      context.addIssue({ code: 'custom', path, message: `Variante sonore introuvable : ${value}.` });
    }
  };
  Object.entries(room.settings?.actionSounds ?? {}).forEach(([event, value]) => checkSound(value, ['settings', 'actionSounds', event]));
  Object.entries(room.settings?.materialSounds ?? {}).forEach(([family, sounds]) => {
    for (const use of ['roll', 'impact', 'push'] as const) if (sounds?.[use]) checkSound(sounds[use], ['settings', 'materialSounds', family, use]);
  });
  room.entities.forEach((entity, index) => {
    Object.entries(entity.soundCues ?? {}).forEach(([event, value]) => checkSound(value, ['entities', index, 'soundCues', event]));
    Object.entries(entity.soundEvents ?? {}).forEach(([event, value]) => { if (value) checkSound(value, ['entities', index, 'soundEvents', event]); });
  });
  if (audioCost(room).kib > MAX_AUDIO_SETTINGS_KIB) {
    context.addIssue({ code: 'custom', path: ['settings', 'audio'], message: `Les réglages audio du niveau sont limités à ${MAX_AUDIO_SETTINGS_KIB} Kio.` });
  }
  validateTerminals(room, (path, message) => context.addIssue({ code: 'custom', path, message }));
  validateAnimations(room, entity => entity.mechanism && signalKind(entity.mechanism), (path, message) => context.addIssue({ code: 'custom', path, message }));
  validateReactions(room, {
    signal: type => ports[type as MechanismType] && signalKind({ type: type as MechanismType }),
    inputs: type => ports[type as MechanismType]?.inputs,
    interactive: type => ports[type as MechanismType]?.interactive === true,
    logic: type => (logicMechanisms as readonly string[]).includes(type),
  }, (path, message) => context.addIssue({ code: 'custom', path, message }));
  validateReactionClips(room, entity => entity.mechanism && signalKind(entity.mechanism), (path, message) => context.addIssue({ code: 'custom', path, message }));
  const memoryKinds = new Map((room.memories ?? []).map((memory: Memory) => [memory.id, memory.kind === 'flag' ? 'boolean' : 'number']));
  const entities = new Map(room.entities.map(entity => [entity.id, entity]));
  const stepIds = new Set<string>();
  room.objectives?.steps.forEach((step, index) => {
    if (stepIds.has(step.id)) context.addIssue({ code: 'custom', path: ['objectives', 'steps', index, 'id'], message: 'Deux étapes d’objectif portent le même identifiant.' });
    stepIds.add(step.id);
    const mechanism = entities.get(step.signal)?.mechanism;
    // The expected value has the type of the signal this entity gives the graph.
    // A memory (v33) is a signal too: a flag a yes/no, a counter or a step a number.
    const kind = (mechanism && signalKind(mechanism)) ?? memoryKinds.get(step.signal);
    if (!kind) context.addIssue({ code: 'custom', path: ['objectives', 'steps', index, 'signal'], message: 'Une étape d’objectif désigne un objet du niveau qui donne un signal, ou une mémoire.' });
    else if (kind !== typeof step.expected) context.addIssue({ code: 'custom', path: ['objectives', 'steps', index, 'expected'], message: kind === 'number' ? 'Ce signal est un nombre : la valeur attendue aussi.' : 'Ce signal est un oui/non : la valeur attendue aussi.' });
    if (step.tolerance !== undefined && typeof step.expected !== 'number') context.addIssue({ code: 'custom', path: ['objectives', 'steps', index, 'tolerance'], message: 'La tolérance ne vaut que pour un nombre.' });
  });
  if (entities.size !== room.entities.length) {
    context.addIssue({ code: 'custom', path: ['entities'], message: 'Identifiants dupliqués.' });
  }
  // Browser Protocol: unique ids and cookie names, signals of real boolean outputs, and no cookie
  // that gives away a real answer of a terminal (it is fiction, like the Ghost archives).
  const browser = room.settings?.browserProtocol;
  if (browser) {
    const ids = [...browser.console, ...browser.cookies].map(item => item.id);
    const names = browser.cookies.map(cookie => cookie.name);
    if (new Set(ids).size !== ids.length || new Set(names).size !== names.length) {
      context.addIssue({ code: 'custom', path: ['settings', 'browserProtocol'], message: 'Browser Protocol : identifiants et noms de cookies uniques.' });
    }
    const answers = new Set(room.entities.flatMap(entity => entity.mechanism?.type === 'terminal' ? entity.mechanism.answers.map(normalizeAnswer) : []));
    (['console', 'cookies'] as const).forEach(kind => browser[kind].forEach((item, index) => {
      if (item.on.type === 'signal') {
        const type = entities.get(item.on.entity)?.mechanism?.type;
        if (!type || ports[type].output !== 'boolean') {
          context.addIssue({ code: 'custom', path: ['settings', 'browserProtocol', kind, index, 'on'], message: `Browser Protocol : « ${item.on.entity} » n’a pas de sortie booléenne dans le niveau.` });
        }
      }
      if (kind === 'cookies' && answers.has(normalizeAnswer((item as { value: string }).value))) {
        context.addIssue({ code: 'custom', path: ['settings', 'browserProtocol', kind, index, 'value'], message: 'Browser Protocol : un cookie ne donne jamais la vraie réponse d’un terminal.' });
      }
    }));
  }
  // Blocks of v31: a counter needs room to count, the state of an objective names one that exists.
  room.entities.forEach((entity, index) => {
    const mechanism = entity.mechanism;
    if (mechanism?.type === 'count' && mechanism.max <= mechanism.min) {
      context.addIssue({ code: 'custom', path: ['entities', index, 'mechanism', 'max'], message: 'Compteur : le maximum doit dépasser le minimum.' });
    }
    if (mechanism?.type !== 'game-state') return;
    if (mechanism.read === 'objective' && !room.objectives?.steps.some(step => step.id === mechanism.step)) {
      context.addIssue({ code: 'custom', path: ['entities', index, 'mechanism', 'step'], message: 'État du jeu : choisissez une étape des objectifs du niveau (Réglages du niveau › Objectifs).' });
    }
    if (mechanism.read !== 'objective' && mechanism.step !== undefined) {
      context.addIssue({ code: 'custom', path: ['entities', index, 'mechanism', 'step'], message: 'État du jeu : une étape ne se choisit que pour « objectif atteint ».' });
    }
  });
  // R-01 starts in one capsule at most (v74).
  if (room.entities.filter(entity => entity.mechanism?.type === 'capsule' && entity.mechanism.start).length > 1) {
    context.addIssue({ code: 'custom', path: ['entities'], message: 'Une seule capsule de départ par niveau : R-01 ne démarre que dans l’une d’elles.' });
  }
  // ZIA shows only on a screen of the kit (v86).
  room.entities.forEach((entity, index) => {
    if (entity.zia && !isZiaScreenModel(entity.model) && !isProjector(entity.model)) context.addIssue({ code: 'custom', path: ['entities', index, 'zia'], message: 'ZIA ne s’affiche que sur un écran du kit (moniteur, télé, écran mural…).' });
    if (entity.screen && !isZiaScreenModel(entity.model) && !isProjector(entity.model)) context.addIssue({ code: 'custom', path: ['entities', index, 'screen'], message: 'Seul un écran plat du kit montre une image (moniteur, télé, grand écran…).' });
    if (entity.screen && entity.screen.show !== 'off' && entity.screen.show !== 'scores' && entity.screen.show !== 'clip' && !entity.screen.images?.length) context.addIssue({ code: 'custom', path: ['entities', index, 'screen', 'images'], message: 'Choisissez au moins une image pour cet écran.' });
    if (entity.screen?.show === 'clip' && !entity.screen.clip) context.addIssue({ code: 'custom', path: ['entities', index, 'screen', 'clip'], message: 'Choisissez une animation pour cet écran.' });
    if (entity.projection && !isProjector(entity.model)) context.addIssue({ code: 'custom', path: ['entities', index, 'projection'], message: 'Seul un projecteur du kit projette une image.' });
  });
  // Backstage: pure logic, or a sound point (a speaker with a background noise, SO-U6), and nothing
  // the robot could bump into.
  room.entities.forEach((entity, index) => {
    if (!entity.backstage) return;
    const soundPoint = entity.mechanism?.type === 'speaker' && !!entity.soundLoop;
    if (!entity.mechanism || (!logicMechanisms.includes(entity.mechanism.type) && !soundPoint)) {
      context.addIssue({ code: 'custom', path: ['entities', index, 'backstage'], message: 'Seul un bloc logique (porte, mémoire, bloc d’animation) ou un point sonore peut être en coulisses.' });
    } else if (entity.solid) {
      context.addIssue({ code: 'custom', path: ['entities', index, 'backstage'], message: 'Un bloc en coulisses n’est pas solide.' });
    }
  });
  // Ghost Protocol: decoys never match a real answer, nor each other, once normalised.
  room.entities.forEach((entity, index) => {
    const terminal = entity.mechanism?.type === 'terminal' ? entity.mechanism : undefined;
    if (!terminal?.ghost) return;
    const real = new Set(terminal.answers.map(normalizeAnswer));
    const decoys = terminal.ghost.answers.map(normalizeAnswer);
    if (new Set(decoys).size !== decoys.length || decoys.some(decoy => !decoy || real.has(decoy))) {
      context.addIssue({ code: 'custom', path: ['entities', index, 'mechanism', 'ghost', 'answers'], message: 'Codes leurres distincts entre eux et des vraies réponses.' });
    }
  });
  const inputs = new Set<string>();
  room.links.forEach(({ from, to, input: name }, index) => {
    const source = entities.get(from)?.mechanism?.type;
    const target = entities.get(to)?.mechanism?.type;
    const output = source && ports[source].output;
    const targetPorts = target && ports[target].inputs;
    const input = targetPorts && Object.hasOwn(targetPorts, name) ? targetPorts[name] : undefined;
    const key = `${to}.${name}`;
    if (!output || output !== input || inputs.has(key)) {
      context.addIssue({ code: 'custom', path: ['links', index], message: 'Ports incompatibles ou entrée déjà connectée.' });
    }
    inputs.add(key);
  });
  const opticalControls = room.entities.filter(({ id: controlId, mechanism, solid }) =>
    mechanism?.type === 'mirror' || mechanism?.type === 'lens' || mechanism?.type === 'aperture' || mechanism?.type === 'splitter' || mechanism?.type === 'prism' ||
    ((mechanism?.type === 'projector' || mechanism?.type === 'optical-filter') && mechanism.controlled) ||
    (mechanism?.type === 'slider' && solid && mechanism.blocksLight) ||
    // A carriage moves the optics mounted on it.
    room.entities.some(other => other.mount === controlId),
  );
  const opticalDependencies = room.entities.flatMap(({ id, mechanism }) =>
    mechanism?.type === 'receiver' ? opticalControls.map(control => ({ from: control.id, to: id })) : [],
  );
  if (!signalOrder(room.entities, [...room.links, ...opticalDependencies])) {
    context.addIssue({ code: 'custom', path: ['links'], message: 'Cycle combinatoire interdit.' });
  }
  // A spot with a shadow is the room's shadow clue, guaranteed in every profile: one at most.
  // Point lights may ask for a shadow too, granted by the profile budget (ADR 0016).
  if (room.entities.filter(({ mechanism }) => mechanism?.type === 'light' && mechanism.kind === 'spot' && mechanism.shadows).length > 1) {
    context.addIssue({ code: 'custom', path: ['entities'], message: 'Un seul spot à ombre par niveau : son ombre est un indice garanti dans tous les profils.' });
  }
  // The room renders 3 photo projections at most, in every profile (docs/27 § 3): the robot's
  // and those of two fixed projectors, so that no source ever loses its direct picture.
  if (room.entities.filter(({ mechanism }) => mechanism?.type === 'photo-projector').length > MAX_PHOTO_PROJECTORS) {
    context.addIssue({ code: 'custom', path: ['entities'], message: `Au plus ${MAX_PHOTO_PROJECTORS} projecteurs à disquette par niveau : avec celui du robot, le niveau rend 3 projections dans tous les profils.` });
  }
  const pieces = room.entities.reduce((sum, { mechanism }) => sum + (mechanism?.type === 'part-source' ? mechanism.count : 0), 0);
  if (pieces > MAX_PARTS) context.addIssue({ code: 'custom', path: ['entities'], message: `Au plus ${MAX_PARTS} pièces de production par niveau, toutes arrivées confondues (${pieces} demandées).` });
  if (room.entities.filter(entity => entity.slime).length > MAX_SLIMES) {
    context.addIssue({ code: 'custom', path: ['entities'], message: `Au plus ${MAX_SLIMES} slimes par niveau.` });
  }
  const assigned = new Set<string>();
  const carryKeys = new Set<string>();
  const printed = new Set<string>();
  room.entities.forEach(({ mechanism, solid, grippable, size, model, shape, slope, colliders, mount, structure }, index) => {
    // A zone may be several boxes (v92, PL-29: the volume of a whole duct), as may the panels a wall wears and the border of a floor's zone; then its colliders are its parts.
    const volume = !solid && (mechanism?.type === 'zone' || ((structure === 'wall' || structure === 'floor') && !mechanism));
    if (colliders && !volume && (!solid || (mechanism?.type !== 'push-block' && (mechanism || grippable)) || shape === 'ramp' || shape === 'stairs')) {
      context.addIssue({ code: 'custom', path: ['entities', index, 'colliders'], message: 'Seul un décor solide, un objet que R-01 pousse ou une zone peut avoir des boîtes de collision.' });
    }
    colliders?.forEach(({ min, max }, box) => {
      if (min.some((value, axis) => value >= max[axis]!)) {
        context.addIssue({ code: 'custom', path: ['entities', index, 'colliders', box], message: 'Boîte de collision vide : chaque minimum doit être inférieur au maximum.' });
      }
    });
    const route = room.entities[index]!.route;
    if (route) {
      const where = ['entities', index, 'route'];
      if (!solid || mechanism || grippable || shape === 'ramp' || shape === 'stairs' || mount) {
        context.addIssue({ code: 'custom', path: where, message: 'Seul un objet solide sans mécanisme, ni rampe, ni escalier, ni porté par un chariot, peut se déplacer sur un trajet.' });
      }
      if (route.mode === 'signal' && (route.on === undefined || !room.entities.some(other => other.id === route.on))) {
        context.addIssue({ code: 'custom', path: [...where, 'on'], message: 'Une plateforme « sur signal » doit nommer l’objet qui la commande.' });
      }
      if (route.legs && route.legs.length > route.points.length) {
        context.addIssue({ code: 'custom', path: [...where, 'legs'], message: 'Un réglage de vitesse et d’attente par point, pas plus.' });
      }
      if (route.legs?.some(leg => leg.on !== undefined && (route.mode !== 'cycle' || !entities.has(leg.on)))) {
        context.addIssue({ code: 'custom', path: [...where, 'legs'], message: 'Un point qui attend un feu vert nomme un objet du niveau, sur un trajet « va-et-vient seul ».' });
      }
      if (route.around !== undefined && !mobileRobot(room.entities[index]!)) {
        context.addIssue({ code: 'custom', path: [...where, 'around'], message: 'Seul un robot mobile du kit contourne un obstacle.' });
      }
      if (route.closed && route.mode !== 'cycle') {
        context.addIssue({ code: 'custom', path: [...where, 'closed'], message: 'Seul un trajet « va-et-vient seul » peut faire une boucle.' });
      }
      if (routeLength(route) < 0.05) context.addIssue({ code: 'custom', path: [...where, 'points'], message: 'Trajet trop court : 5 cm au moins.' });
      if (routeClip(room.entities[index]!.id, route, room.entities[index]).duration > ANIMATION_LIMITS.duration) {
        context.addIssue({ code: 'custom', path: where, message: 'Trajet trop long pour sa vitesse.' });
      }
      const animated = room.animations?.clips.some(clip => clip.tracks.some(track => (track.type === 'keys' || track.type === 'behaviour') && track.property === 'motion.offset' && track.targets.includes(room.entities[index]!.id)));
      if (animated) context.addIssue({ code: 'custom', path: where, message: 'Cet objet est déjà déplacé par une animation : garder le trajet ou l’animation.' });
    }
    if (room.entities[index]!.slime) {
      const { trap, spring, tilt } = room.entities[index]!;
      if (!solid || mechanism || grippable || shape === 'ramp' || shape === 'stairs' || mount || route || trap || spring || tilt) {
        context.addIssue({ code: 'custom', path: ['entities', index, 'slime'], message: 'Un slime est un objet solide, droit et sans autre rôle : ni mécanisme, ni trajet, ni piège, ni tremplin.' });
      }
    }
    if (room.entities[index]!.companion && !(room.entities[index]!.companion.knock ? canCompanion : canMind)(room.entities[index]!)) {
      context.addIssue({ code: 'custom', path: ['entities', index, 'companion'], message: 'Seul un robot chien ou un robot mobile réagit ainsi à R-01 ; seul un robot chien tombe.' });
    }
    const courier = room.entities[index]!.courier;
    if (courier) {
      const where = ['entities', index, 'courier'], own = room.entities[index]!;
      if (!mobileRobot(own) || !solid || mechanism || grippable || mount || own.trap || own.spin) {
        context.addIssue({ code: 'custom', path: where, message: 'Seul un robot mobile du kit, solide et sans autre rôle, suit R-01 ou porte une caisse.' });
      }
      if (courier.load !== undefined) {
        const load = room.entities.find(other => other.id === courier.load);
        const refusal = load ? carryRefusal(own, load) : 'La caisse que ce robot doit porter est absente du niveau.';
        if (refusal) context.addIssue({ code: 'custom', path: [...where, 'load'], message: refusal });
      }
      if (courier.to !== undefined && !entities.has(courier.to)) context.addIssue({ code: 'custom', path: [...where, 'to'], message: 'L’endroit où ce robot dépose sa caisse est absent du niveau.' });
      if (courier.start === 'carry' && courier.load === undefined) context.addIssue({ code: 'custom', path: [...where, 'load'], message: 'Choisissez la caisse que ce robot porte dès le début.' });
      if (!route && room.animations?.clips.some(clip => clip.tracks.some(track => (track.type === 'keys' || track.type === 'behaviour') && track.property === 'motion.offset' && track.targets.includes(own.id)))) {
        context.addIssue({ code: 'custom', path: where, message: 'Ce robot est déjà déplacé par une animation : garder l’un ou l’autre.' });
      }
    }
    if (room.entities[index]!.spring) {
      const where = ['entities', index, 'spring'];
      if (!solid || mechanism || grippable || shape === 'ramp' || shape === 'stairs' || mount) {
        context.addIssue({ code: 'custom', path: where, message: 'Seul un objet solide sans mécanisme, ni rampe, ni escalier, ni porté par un chariot, peut être un tremplin.' });
      }
      if (route || room.entities[index]!.trap) context.addIssue({ code: 'custom', path: where, message: 'Un tremplin ne bouge pas : ni plateforme mobile, ni piège.' });
    }
    if (room.entities[index]!.spin) {
      const { form, trap, spring, tilt } = room.entities[index]!;
      if (!solid || mechanism || grippable || mount || route || trap || spring || tilt || form?.shape !== 'platform' || Math.round(form.params.kind ?? 0) !== 1) {
        context.addIssue({ code: 'custom', path: ['entities', index, 'spin'], message: 'Seule une plateforme ronde et fixe, sans piège ni tremplin, tourne sur elle-même.' });
      }
    }
    const jacks = room.entities[index]!.jacks;
    if (jacks) {
      const { form, trap, spring, spin, tilt, angle, slime } = room.entities[index]!;
      const where = ['entities', index, 'jacks'];
      if (!solid || mechanism || grippable || mount || route || trap || spring || spin || tilt || angle || slime || form?.shape !== 'platform' || Math.round(form.params.kind ?? 0) !== 0 || Math.round(form.params.mount ?? 0) !== 1 || Math.round(form.params.edge ?? 0) === 1) {
        context.addIssue({ code: 'custom', path: where, message: 'Seule une plateforme carrée et volante, droite, sans rambarde, ni trajet, ni piège, ni tremplin, se pose sur des vérins.' });
      }
      if (jacks.mode === 'signal' && (jacks.on === undefined || !entities.has(jacks.on))) {
        context.addIssue({ code: 'custom', path: [...where, 'on'], message: 'Une plateforme à vérins « sur signal » doit nommer l’objet qui la commande.' });
      }
      for (const [dial, source] of Object.entries(jacks.dials ?? {})) if (source !== undefined && !entities.has(source)) {
        context.addIssue({ code: 'custom', path: [...where, 'dials', dial], message: 'Ce réglage de la plateforme à vérins doit nommer un objet du niveau.' });
      }
    }
    room.entities[index]!.particles?.forEach((jet, rank) => {
      if (jet.when === 'signal' && (jet.on === undefined || !entities.has(jet.on))) {
        context.addIssue({ code: 'custom', path: ['entities', index, 'particles', rank, 'on'], message: 'Des particules « tant qu’un objet est actif » doivent nommer un objet du niveau.' });
      }
    });
    const trap = room.entities[index]!.trap;
    if (trap) {
      const where = ['entities', index, 'trap'];
      if (!solid || mechanism || grippable || shape === 'ramp' || shape === 'stairs' || mount) {
        context.addIssue({ code: 'custom', path: where, message: 'Seul un objet solide sans mécanisme, ni rampe, ni escalier, ni porté par un chariot, peut être un piège.' });
      }
      if (route) context.addIssue({ code: 'custom', path: where, message: 'Une plateforme mobile ne peut pas être un piège : garder l’un ou l’autre.' });
      if (trap.kind !== 'collapse' && (trap.on === undefined || !room.entities.some(other => other.id === trap.on))) {
        context.addIssue({ code: 'custom', path: [...where, 'on'], message: 'Un piège « sur signal » doit nommer l’objet qui le commande.' });
      }
      const animated = room.animations?.clips.some(clip => clip.tracks.some(track => (track.type === 'keys' || track.type === 'behaviour') && track.property === 'motion.offset' && track.targets.includes(room.entities[index]!.id)));
      if (animated) context.addIssue({ code: 'custom', path: where, message: 'Cet objet est déjà déplacé par une animation : garder le piège ou l’animation.' });
    }
    const curve = mechanism?.type === 'conveyor' ? mechanism.curve : undefined;
    if ((shape === 'curve') !== (curve !== undefined) || (curve && (solid || slope || Math.abs(size[0] - size[2]) > 0.002 || curve.inner > size[0] - 0.1 || (curve.bank ?? 0) > size[1]))) {
      context.addIssue({ code: 'custom', path: ['entities', index, 'shape'], message: 'Un tapis courbe tient dans un carré, non solide, son bord intérieur plus près du centre que son bord extérieur.' });
    }
    if ((shape === 'ramp' || shape === 'stairs') !== (slope !== undefined)) {
      context.addIssue({ code: 'custom', path: ['entities', index, 'slope'], message: 'Une rampe ou un escalier exige une pente (sens de montée), et eux seuls en ont une.' });
    }
    for (const message of meshIssues(room.entities[index]!)) context.addIssue({ code: 'custom', path: ['entities', index, 'mesh'], message });
    for (const message of physicsIssues(room.entities[index]!)) context.addIssue({ code: 'custom', path: ['entities', index, 'physics'], message });
    if (mechanism?.type === 'zone' && solid) {
      context.addIssue({ code: 'custom', path: ['entities', index], message: 'Une zone de déclenchement ne peut pas être solide.' });
    }
    const parent = room.entities[index]!.parent;
    if (parent !== undefined) {
      // The parent exists, and following parents never comes back to this entity.
      let current: string | undefined = parent;
      const seen = new Set([room.entities[index]!.id]);
      while (current !== undefined && !seen.has(current)) {
        seen.add(current);
        current = entities.get(current)?.parent;
        if (seen.size > 16) break;
      }
      if (!entities.has(parent) || current !== undefined) {
        context.addIssue({ code: 'custom', path: ['entities', index, 'parent'], message: !entities.has(parent) ? 'Le parent lié n’existe pas.' : 'Liaison circulaire : un objet ne peut pas porter son propre parent.' });
      }
    }
    if (room.entities[index]!.angle && ((mechanism && mechanism.type !== 'push-block' && !(mechanism.type === 'lamp' && isProjector(room.entities[index]!.model))) || room.entities[index]!.tilt || shape === 'ramp' || shape === 'stairs')) {
      context.addIssue({ code: 'custom', path: ['entities', index, 'angle'], message: 'Seul un objet sans mécanisme, debout, qui n’est ni rampe ni escalier, tourne d’un angle libre : les mécanismes tournent par quarts de tour.' });
    }
    const shear = room.entities[index]!.shear;
    if (shear && (mechanism || !room.entities[index]!.surface || (Math.abs(shear.rise) + Math.abs(shear.top ?? shear.rise)) / 2 > size[1] + 1e-9)) {
      context.addIssue({ code: 'custom', path: ['entities', index, 'shear'], message: 'Seule une boîte peinte, sans mécanisme, s’incline, et de moins que sa hauteur.' });
    }
    if (room.entities[index]!.tilt && (mechanism || shape === 'ramp' || shape === 'stairs')) {
      context.addIssue({ code: 'custom', path: ['entities', index, 'tilt'], message: 'Seul un objet sans mécanisme (décor, bloc) se couche sur le côté : les mécanismes tournent autour de la verticale.' });
    }
    if (mechanism?.type === 'ai-console') {
      if (!mechanism.faces.includes(mechanism.idle)) {
        context.addIssue({ code: 'custom', path: ['entities', index, 'mechanism', 'idle'], message: 'Le visage de repos doit faire partie des visages chargés.' });
      }
      for (const accepted of mechanism.accepts) {
        const disk = entities.get(accepted)?.mechanism;
        if (disk?.type !== 'item' || !disk.disk) {
          context.addIssue({ code: 'custom', path: ['entities', index, 'mechanism', 'accepts'], message: `« ${accepted} » n’est pas une disquette du niveau.` });
        }
      }
    }
    if (mechanism?.type === 'door' && mechanism.swing) {
      const axisOf = (side: string) => 'xyz'.indexOf(side[1]!);
      const hinge = axisOf(mechanism.swing.hinge);
      const toward = axisOf(mechanism.swing.toward);
      if (hinge === toward || size[hinge]! < size[toward]!) {
        context.addIssue({ code: 'custom', path: ['entities', index, 'mechanism', 'swing'], message: 'Porte battante : les gonds sont au bout du grand côté du vantail, et il s’ouvre vers l’un de ses deux côtés.' });
      }
    }
    if (mechanism?.type === 'decal') {
      const needed = { text: mechanism.text, symbol: mechanism.symbol, texture: mechanism.texture, artwork: mechanism.artwork, document: mechanism.document }[mechanism.content];
      if (needed === undefined) {
        context.addIssue({ code: 'custom', path: ['entities', index, 'mechanism'], message: 'Le marquage doit fournir le contenu choisi (texte, symbole, texture, œuvre ou document).' });
      }
      if ((mechanism.reveal === 'light') !== (mechanism.light !== undefined) ||
          (mechanism.light !== undefined && entities.get(mechanism.light)?.mechanism?.type !== 'light')) {
        context.addIssue({ code: 'custom', path: ['entities', index, 'mechanism'], message: 'Un marquage révélé par une lampe doit désigner une lampe du niveau.' });
      }
      // A lectern or a roll-up stands on the floor like furniture (lot AF-5): it may block the robot.
      if (solid && mechanism.support !== 'stand' && mechanism.support !== 'rollup') {
        context.addIssue({ code: 'custom', path: ['entities', index], message: 'Un marquage est peint : il ne peut pas être solide (sauf un pupitre ou un kakemono).' });
      }
      if (mechanism.match && mechanism.match.image === mechanism.texture) {
        context.addIssue({ code: 'custom', path: ['entities', index, 'mechanism', 'match'], message: 'L’écran de superposition attend la photo d’une autre image que la sienne.' });
      }
    }
    if (shape === 'ramp' && slope) {
      const run = size[slope[1] === 'x' ? 0 : 2];
      // The robot footprint reaches 0.2 m up the slope: steeper than 0.3 it would face a wall.
      // A ramp under a belt (greg 2026-12-11, stairwell of the tank) goes up to the stairs' slope.
      // A slippery ramp (lot CONDUITS-10) too: R-01 is not meant to climb it, it slides back. And a
      // ramp open underneath (a duct's slope, greg 2026-12-20 « pas besoin d'escaliers dans un
      // conduit ») : measured, R-01 folded or standing climbs 52 cm a metre of it.
      const oily = resolveSurface(room.entities[index]!.physics).grip <= STOPPED_BELT.grip + 1e-9;
      const slippery = mechanism?.type === 'conveyor' || room.entities[index]!.open === true || oily;
      // Both at once: a duct's slope to go down only (lot CONDUITS-17, greg 2026-12-28).
      const slide = mechanism === undefined && room.entities[index]!.open === true && oily;
      const steepest = slide ? SLIDE_MAX_SLOPE : slippery ? STAIRS_MAX_SLOPE : 0.3;
      if (size[1] / run > steepest + 1e-9) {
        context.addIssue({ code: 'custom', path: ['entities', index, 'size'], message: slide ? 'Pente à descendre trop raide : 3 m par mètre au maximum.' : slippery ? 'Rampe à tapis ou glissante trop raide : 60 cm de montée par mètre au maximum.' : 'Rampe trop raide : 30 cm de montée par mètre au maximum.' });
      }
    }
    if (shape === 'stairs' && slope) {
      const run = size[slope[1] === 'x' ? 0 : 2];
      // Each tick the robot moves less than a tread (10 cm here): it climbs one riser at a time.
      if (size[1] / run > STAIRS_MAX_SLOPE + 1e-9) {
        context.addIssue({ code: 'custom', path: ['entities', index, 'size'], message: 'Escalier trop raide : 60 cm de montée par mètre au maximum.' });
      }
    }
    // A moving belt up a slope (ES-5, v89) is the one mechanism they may carry.
    if ((shape === 'ramp' || shape === 'stairs') && (solid || (mechanism && mechanism.type !== 'conveyor'))) {
      context.addIssue({ code: 'custom', path: ['entities', index], message: 'Une rampe ou un escalier est une surface de marche : ni solide ni mécanisme (sauf un tapis roulant).' });
    }
    if (mechanism?.type === 'elevator' && !solid) {
      context.addIssue({ code: 'custom', path: ['entities', index], message: 'Un ascenseur doit être une plateforme solide.' });
    }
    if (mechanism?.type === 'articulated' && room.entities[index]!.importedModel === undefined) {
      context.addIssue({ code: 'custom', path: ['entities', index, 'importedModel'], message: 'Un modèle articulé désigne un modèle importé.' });
    }
    if (model && !kitAssetFits(model, mechanism?.type)) {
      context.addIssue({ code: 'custom', path: ['entities', index, 'model'], message: 'Modèle du kit incompatible avec ce mécanisme.' });
    }
    // Optical parts the gripper may hold (lot O6): turning around Y, or with no axis (a filter).
    const holdable = !mechanism || mechanism.type === 'optical-filter' ||
      (['mirror', 'lens', 'splitter', 'prism', 'aperture'].includes(mechanism.type) && 'axis' in mechanism && mechanism.axis === 'y');
    const hold = room.entities[index]!.hold;
    if (hold && (hold.hands ? hold.how !== undefined || hold.throw !== undefined || !handGesture(room.entities[index]!) || mechanism?.type === 'item' : hold.how === 'drag' ? mechanism?.type !== 'push-block' || grippable || hold.throw !== undefined : !grippable)) {
      context.addIssue({ code: 'custom', path: ['entities', index, 'hold'], message: 'Une façon de prendre s’applique à un objet que R-01 peut prendre ; « à traîner », à un objet qu’il pousse ; « à deux mains », à une commande.' });
    }
    // A block R-01 pushes may be lifted too (MAINS-9).
    if (grippable && (mechanism?.type === 'push-block' ? !carriable(size) : solid || Math.max(...size) > (hold?.how === 'one' ? HOLD_MAX.one : HOLD_MAX.both) || !holdable)) {
      context.addIssue({ code: 'custom', path: ['entities', index, 'grippable'],
        message: 'R-01 prend les accessoires non solides de 24 cm au plus à une main, 45 cm à deux mains : objets, miroirs, lentilles, séparateurs, prismes et diaphragmes d’axe Y, filtres ; et ce qu’il pousse, de 60 cm de large et 90 cm de haut au plus.' });
    }
    if (mount !== undefined) {
      const carrier = entities.get(mount);
      if (carrier?.mechanism?.type !== 'slider' || !mechanism || solid || mechanism.type === 'slider' || carrier.mount !== undefined || grippable) {
        context.addIssue({ code: 'custom', path: ['entities', index, 'mount'], message: 'Un mécanisme monté sur un chariot suit une coulisse ; il n’est ni solide, ni saisissable, ni lui-même une coulisse.' });
      }
    }
    if ((mechanism?.type === 'plate' || mechanism?.type === 'weight-plate') && solid) {
      context.addIssue({ code: 'custom', path: ['entities', index], message: 'Une plaque doit laisser le robot entrer.' });
    }
    if ((mechanism?.type === 'photo-clue' || mechanism?.type === 'photo-reader') && !solid) {
      context.addIssue({ code: 'custom', path: ['entities', index], message: 'Une surface photo doit être solide.' });
    }
    if (mechanism?.type === 'photo-matrix' && (mechanism.pattern.length !== mechanism.columns * mechanism.rows || !mechanism.pattern.includes('1'))) {
      context.addIssue({ code: 'custom', path: ['entities', index, 'mechanism', 'pattern'], message: 'Le motif doit donner une case par cellule (colonnes × lignes), dont au moins une allumée.' });
    }
    if (mechanism?.type === 'decal' && mechanism.support && UPRIGHT_SUPPORTS.includes(mechanism.support) && mechanism.facing[1] === 'y') {
      context.addIssue({ code: 'custom', path: ['entities', index, 'mechanism', 'support'], message: 'Un chevalet, une plaque inclinée, un pupitre, un kakemono ou une affiche suspendue se tiennent debout : leur affichage regarde de côté.' });
    }
    if (mechanism?.type === 'lens' && solid) {
      context.addIssue({ code: 'custom', path: ['entities', index], message: 'Une lentille laisse passer la lumière : elle ne peut pas être solide.' });
    }
    if ((mechanism?.type === 'lever' || mechanism?.type === 'gear') && solid) {
      context.addIssue({ code: 'custom', path: ['entities', index], message: 'Utiliser un support fixe séparé pour la collision de ces pièces rotatives.' });
    }
    if (mechanism?.type === 'push-block' && !solid) {
      context.addIssue({ code: 'custom', path: ['entities', index], message: 'Un bloc poussable doit posséder une collision.' });
    }
    if (mechanism?.type === 'item' && solid) {
      context.addIssue({ code: 'custom', path: ['entities', index], message: 'Un objet transportable ne peut pas être solide.' });
    }
    if (mechanism?.type === 'item' && mechanism.disk && mechanism.disk.kind !== 'photo' &&
        (mechanism.disk.photo || mechanism.disk.writeProtected !== undefined)) {
      context.addIssue({ code: 'custom', path: ['entities', index, 'mechanism', 'disk'], message: 'Seule une disquette photo porte une photo ou une protection en écriture.' });
    }
    if (mechanism?.type === 'item' && mechanism.carry) {
      if (carryKeys.has(mechanism.carry.key)) {
        context.addIssue({ code: 'custom', path: ['entities', index, 'mechanism', 'carry'], message: `Deux objets du niveau portent la même clé de transport « ${mechanism.carry.key} ».` });
      }
      carryKeys.add(mechanism.carry.key);
    }
    if (mechanism?.type === 'part-arm' && armPlaces(mechanism).some(target => { const found = entities.get(target); return !found || (found.mechanism && !(found.mechanism.type === 'conveyor' && !mechanism.from && mechanism.onto.includes(target))); })) {
      context.addIssue({ code: 'custom', path: ['entities', index, 'mechanism', 'onto'], message: 'Bras de palettisation : il charge un objet sans mécanisme du niveau (palette, véhicule), ou un tapis.' });
    }
    if (mechanism?.type === 'part-arm' && (mechanism.from || mechanism.empties) && mechanism.stock === undefined) {
      context.addIssue({ code: 'custom', path: ['entities', index, 'mechanism', 'stock'], message: 'Un bras à fourches a besoin d’une pile de palettes vides.' });
    }
    if ((mechanism?.type === 'part-arm' || mechanism?.type === 'part-exit') && mechanism.stock !== undefined && entities.get(mechanism.stock)?.mechanism?.type !== 'part-stock') {
      context.addIssue({ code: 'custom', path: ['entities', index, 'mechanism', 'stock'], message: 'Choisissez une pile de palettes du niveau.' });
    }
    if (mechanism?.type === 'part-station' && mechanism.feeds !== undefined) {
      const served = entities.get(mechanism.feeds)?.mechanism;
      if (entities.get(mechanism.feeds) === room.entities[index] || served?.type !== 'part-station' || served.passage === 'wrap' || (mechanism.passage ?? 'stop') !== 'stop') {
        context.addIssue({ code: 'custom', path: ['entities', index, 'mechanism', 'feeds'], message: 'Un vérin stoppeur sert une autre machine de la ligne.' });
      }
    }
    if (mechanism?.type === 'printer') {
      const sheet = entities.get(mechanism.sheet)?.mechanism;
      if (sheet?.type !== 'decal' || sheet.reveal !== 'always' || printed.has(mechanism.sheet)) {
        context.addIssue({ code: 'custom', path: ['entities', index, 'mechanism', 'sheet'], message: 'Imprimante : la feuille doit être un marquage toujours visible du niveau, imprimé par une seule imprimante.' });
      }
      printed.add(mechanism.sheet);
    }
    if (mechanism?.type === 'clerk') {
      const where = ['entities', index, 'mechanism', 'exits'];
      if (room.links.filter(link => link.from === room.entities[index]!.id && link.input === 'in').length > CLERK_EXITS) context.addIssue({ code: 'custom', path: where, message: `Un guichet ouvre ${CLERK_EXITS} sorties au plus (A à D).` });
      if (mechanism.exits?.some(({ when }) => { const found = entities.get(when)?.mechanism; return !found || signalKind(found) !== 'boolean'; })) {
        context.addIssue({ code: 'custom', path: where, message: 'La condition d’une sortie est un objet du niveau qui répond oui ou non.' });
      }
    }
    if (mechanism?.type !== 'socket') return;
    if (entities.get(mechanism.item)?.mechanism?.type !== 'item' || assigned.has(mechanism.item)) {
      context.addIssue({ code: 'custom', path: ['entities', index], message: 'Objet de socket absent ou déjà assigné.' });
    }
    assigned.add(mechanism.item);
  });
}));

/**
 * The room as the game reads it: the current version only, every cross-check of the document.
 * Older files go through `roomSchema` (`room-migrations.ts`), which upgrades them first.
 */
export const currentRoomSchema = roomDocumentSchema;

export type Room = z.infer<typeof roomDocumentSchema>;

/** Room reader of the game (level loader, ADR 0102): the current version only, no migration. */
export const readCurrentRoom = (input: unknown): Room => currentRoomSchema.parse(input);
export type Entity = Room['entities'][number];
