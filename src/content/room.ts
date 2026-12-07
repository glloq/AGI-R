import * as z from 'zod/mini';
import { kitAssetFits, kitAssetIds, logicMechanisms, retiredKitAssets } from './asset-kit';
import { artworkIds, faces, frameStyles, IMAGE_ID, isPictureId, isSurfaceMaterial, markingSymbols } from './surface-materials';
import { bundledImage } from './image-library';
import { faceIds } from './console-faces';
import { capabilityIds, capabilitySourcesSchema, capabilityStartSchema, IDLE_DELAY } from './level-settings';
import { engineSettingsSchema } from './engine-settings';
import { lightLanguageSchema } from './light-language';
import { toNumberSignals } from './signal-migration';
import { normalizeAnswer } from './answers';
import { MODEL_ID } from './model-manifest';
import { animationsSchema } from './animation/schema';
import { validateAnimations } from './animation/validate';
import { memoriesSchema, motionsSchema, reactionsSchema, validateReactions, type Memory } from './reactions';
import { validateReactionClips } from './reaction-clips';
import { meshIssues, meshSchema } from './mesh-config';
import { terminalScenariosSchema, terminalsSchema, validateTerminals } from './terminals';

// zod/mini keeps the startup bundle small; these helpers keep the schema readable.
const num = (min: number, max: number) => z.number().check(z.gte(min), z.lte(max));
const pos = (max: number) => z.number().check(z.gt(0), z.lte(max));
const int = (min: number, max: number) => z.int().check(z.gte(min), z.lte(max));
const text = (min: number, max: number) => z.string().check(z.minLength(min), z.maxLength(max));
const flag = (value: boolean) => z._default(z.boolean(), value);
const list = <T extends z.core.SomeType>(item: T, min: number, max: number) => z.array(item).check(z.minLength(min), z.maxLength(max));

const id = z.string().check(z.regex(/^[a-z][a-z0-9-]{0,63}$/));
/** What a « Calculer » block does with its two numbers (v31). */
export const calculations = ['add', 'subtract', 'multiply', 'min', 'max'] as const;
/** How a timer answers its input (v31). */
export const timerModes = ['hold', 'pulse', 'repeat'] as const;
const color = z.string().check(z.regex(/^#[0-9a-f]{6}$/i));
/** Bundled images must exist in the library; imported textures are checked when loaded. */
const knownPicture = (id: string) => !IMAGE_ID.test(id) || bundledImage(id) !== undefined;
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
  z.strictObject({ type: z.literal('exit'), locked: flag(false) }),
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
  /** Invisible trigger volume (shown in the editor only): active while the robot is inside. */
  z.strictObject({ type: z.literal('zone') }),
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
  }),
  /**
   * Printer (v29, docs/engine/29): when its input turns on, it prints `sheet`, a marking of the room
   * that stays hidden until then, in `seconds`; the sheet is drawn sliding out of the printer to its
   * own place. It prints once. Output: printed.
   */
  z.strictObject({ type: z.literal('printer'), sheet: id, seconds: z._default(num(0.5, 30), 3) }),
  /**
   * Speaker or intercom (v30, docs/engine/30): when its input turns on, or when R-01 presses E on it,
   * it speaks `message` (a subtitle, kept in the notebook) and plays `tones`, a tune of digits 0–9
   * (one note each, also written in the subtitle), for `seconds` at least. Output: speaking.
   */
  z.strictObject({
    type: z.literal('speaker'), message: text(1, 240), tones: z._default(z.string().check(z.regex(/^[0-9]{0,12}$/)), ''),
    seconds: z._default(num(1, 30), 4),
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
  z.strictObject({ type: z.literal('count'), min: z._default(int(-999, 999), 0), max: z._default(int(-999, 999), 9), wrap: flag(false) }),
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
  z.strictObject({ type: z.literal('selector'), axis: z.enum(['x', 'y', 'z']), labels: list(text(1, 16), 2, 12) }),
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
  z.strictObject({ type: z.literal('receiver'), spectrum: z.optional(spectrum), threshold: z.optional(num(0, 16)) }),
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
    travel: pos(10), speed: z._default(pos(5), 0.5), dwell: z._default(num(0, 30), 1.5),
  }),
  /** Light source. Its colour is the entity colour; without input link it follows `on`. */
  z.strictObject({
    type: z.literal('light'), kind: z.enum(['point', 'spot']),
    style: z._default(z.enum(['bulb', 'ceiling', 'wall', 'floor', 'spot', 'strip']), 'bulb'),
    intensity: z._default(num(0, 20), 3), range: z._default(pos(20), 5),
    angle: z._default(num(0.05, 1.5), 0.6), yaw: z._default(num(-7, 7), 0), pitch: z._default(num(-Math.PI / 2, Math.PI / 2), -Math.PI / 2),
    on: z._default(z.boolean(), true), shadows: z._default(z.boolean(), false),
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
    /** v15: up to 4 lines of 40 characters (one line of 24 before). */
    text: z.optional(z.string().check(z.minLength(1), z.maxLength(164),
      z.refine(text => text.split('\n').length <= 4 && text.split('\n').every(line => line.length <= 40), 'Texte : 4 lignes de 40 caractères au plus.'))),
    /**
     * Look of a `text` display (v15): family, weight, alignment, line height as a share of the
     * largest that fits (1), and an optional plate behind the text. The text colour is the
     * entity colour. Absent: bold sans-serif, centred, as large as fits, no plate (as before v15).
     */
    textStyle: z.optional(z.strictObject({
      font: z._default(z.enum(['sans', 'serif', 'mono']), 'sans'),
      bold: z._default(z.boolean(), true),
      align: z._default(z.enum(['left', 'center', 'right']), 'center'),
      size: z.optional(num(0.2, 1)),
      background: z.optional(color),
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
    document: z.optional(z.strictObject({ title: text(1, 40), lines: list(z.string().check(z.maxLength(60)), 0, 12), style: z.optional(z.enum(['note', 'panel'])) })),
    frame: z._default(z.enum(frameStyles), 'none'),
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
   * something is on the belt. Fixed-step and deterministic; no general physics.
   */
  z.strictObject({ type: z.literal('conveyor'), axis: z.enum(['x', 'z']), speed: num(-3, 3), acceleration: z._default(num(0.1, 20), 2), on: flag(true) }),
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
  door: { inputs: { in: 'boolean' } },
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
export const ROOM_LIMITS = { entities: 150, links: 150 } as const;
export const ROOM_SCHEMA_VERSION = 50;
/** Colours an author may fix as the level's palette (v52, docs/53 § 7.5 bis). */
export const MAX_LEVEL_PALETTE = 16;
/** Fixed photo projectors a room may hold: with the robot's, one direct picture each within the cap of 3. */
export const MAX_PHOTO_PROJECTORS = 2;
/** Environment reflections of rooms that leave `lighting.reflections` unset (« Qualité » profile, `fluid`, only). */
export const DEFAULT_REFLECTIONS = 0.3;
/** Steepest stairs (rise per metre of run); risers are 6 cm at most. */
export const STAIRS_MAX_SLOPE = 0.6;

/** v4 → v5: photo readers lose their code-generated trames (`cipher`, `moire`); images replace them. */
function dropCodedTrames(document: Record<string, unknown>) {
  const entities = Array.isArray(document.entities) ? document.entities.map((entity: unknown) => {
    const mechanism = (entity as { mechanism?: Record<string, unknown> } | undefined)?.mechanism;
    if (!mechanism || mechanism.type !== 'photo-reader' || !('cipher' in mechanism || 'moire' in mechanism)) return entity;
    const { cipher: _cipher, moire: _moire, ...rest } = mechanism;
    void _cipher;
    void _moire;
    return { ...(entity as object), mechanism: rest };
  }) : document.entities;
  return { ...document, schemaVersion: 6, entities };
}

/** v5 → v6 only adds the optional `inspect` reading view of entities. */
function toV6(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 6 };
}

/** v6 → v7 only adds the optional free `angle` of props (degrees on top of the quarter turns). */
function toV7(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 7 };
}

/** v7 → v8 only adds the optional texture placement `uv` of surfaces and faces. */
function toV8(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 8 };
}

/**
 * v8 → v9: floor plans gain pillars, lights per room, an ambience, and doors that open as the
 * robot comes (all optional or defaulted: the structure of an existing plan is unchanged until
 * it is applied again).
 */
function toV9(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 9 };
}

/** v9 → v10 only adds the `photo` kind of floppy (the red photo memory of the robot). */
function toV10(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 10 };
}

/**
 * v10 → v11 only adds optional optical fields (lots O1–O7 of docs/27): photo floppies recorded
 * by the author or write-protected, lenses, curved mirrors, masks, sensors and mounts.
 */
function toV11(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 11 };
}

/** v11 → v12 only adds the optional level `settings` (robot capabilities) and `disk.grants`. */
function toV12(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 12 };
}

/** v12 → v13 only adds the optional Ghost Protocol (`settings.ghostProtocol`, `terminal.ghost`). */
function toV13(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 13 };
}

/**
 * v13 → v14 only adds the optional loading screen of the level (`settings.loading`) and the
 * Browser Protocol (`settings.browserProtocol`, docs/33-modal-reglages-niveau.md).
 */
function toV14(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 14 };
}

/**
 * v14 → v15 only widens the text of a display (4 lines of 40 characters) and adds its optional
 * `textStyle` (docs/34, INS-4): every v14 text stays valid and is drawn the same.
 */
function toV15(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 15 };
}

/**
 * v15 → v16: signals between objects are numbers (steps) instead of angles; moved parts declare
 * their positions; angle windows and thresholds become comparators (exact, content/signal-migration.ts).
 */
function toV16(document: Record<string, unknown>) {
  return toNumberSignals(document);
}

/** v16 → v17 only adds the optional waiting reactions of the robot (`settings.idleReactions`, docs/36). */
function toV17(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 17 };
}

/** v17 → v18 only adds the rotary selector, the step button and the keypad (docs/35, SN-3). */
function toV18(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 18 };
}

/** v18 → v19 only adds imported models (`importedModel`) and the `articulated` mechanism (P3, docs/37). */
function toV19(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 19 };
}

/**
 * v19 → v20 only adds the optional engine settings of the level (`settings.engine`: shadow
 * filtering, head lamp shadow, adaptive resolution; docs/engine/15-reglages-moteur-lab.md).
 */
function toV20(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 20 };
}

/**
 * v20 → v21 only adds the optional objectives of the level (`objectives`: the signals a solved
 * room must have shown, docs/engine/19-objectifs-de-niveau.md).
 */
function toV21(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 21 };
}

/** v21 → v22 only adds the `photo-projector` mechanism: nothing to rewrite. */
function toV22(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 22 };
}

/**
 * v22 → v23 only adds the optional light language of the level (`settings.lightLanguage`: night
 * glow of the controls, blink of temporary states; docs/engine/24).
 */
function toV23(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 23 };
}

/**
 * v23 → v24: assets removed from the kit after the model review of 2026-12-03 (`shadow-glyph`)
 * are replaced by the asset that stands for them (`retiredKitAssets`). Nothing else changes.
 * Version 20 of the main line did the same at the time versions 20 to 23 were in use on another
 * line: applied again here, it leaves a document already rewritten as it is.
 */
function toV24(document: Record<string, unknown>) {
  if (!Array.isArray(document.entities)) return { ...document, schemaVersion: 24 };
  const entities = document.entities.map((entity: unknown) => {
    const model = (entity as { model?: unknown } | null | undefined)?.model;
    return typeof model === 'string' && Object.hasOwn(retiredKitAssets, model) ? { ...(entity as object), model: retiredKitAssets[model] } : entity;
  });
  return { ...document, schemaVersion: 24, entities };
}

/**
 * v24 → v25: the animation workshop (docs/39). Only optional data is added (the `animations`
 * block, the animation and conveyor mechanisms): an older room is unchanged but for its version.
 */
function toV25(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 25 };
}

/**
 * v25 → v26: logic blocks may be put backstage (`entity.backstage`). Only an optional field is
 * added: an older room is unchanged but for its version, and its logic blocks stay visible.
 */
function toV26(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 26 };
}

/**
 * v26 → v27: doors gain an optional hinged leaf (`swing`) and the duration of their motion as
 * drawn (`seconds`, docs/engine/28). Only optional fields: an older room is unchanged but for its
 * version, its doors slide as before (now drawn moving instead of jumping).
 */
function toV27(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 27 };
}

/**
 * v27 → v28: a hinged leaf may turn about a horizontal hinge line (`swing.hinge` or `toward` on
 * ±y: hatch, barrier, drawbridge, docs/engine/28). Only new values: an older room is unchanged
 * but for its version.
 */
function toV28(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 28 };
}

/**
 * v28 → v29 adds the surveillance camera and the printer (docs/engine/29). Only new mechanism
 * types: an older room is unchanged but for its version.
 */
function toV29(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 29 };
}

/**
 * v29 → v30 adds the speaker (announcement with subtitle and tune, docs/engine/30). Only a new
 * mechanism type: an older room is unchanged but for its version.
 */
function toV30(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 30 };
}

/**
 * The two steps below were written as v27 and v28 on a branch, while the main line gave those
 * numbers to doors. Rooms saved by that branch at « v27 » or « v28 » still load: no step between
 * v26 and v32 changes anything but the version, and every field they add is optional.
 */
/**
 * v30 → v31 (docs/43): timers get a mode, memories a `toggle` input, sums an operation, yes/no to
 * number its two values; counters and the state of the level are new blocks. Every addition has
 * the old behaviour as its default: an older room is unchanged but for its version.
 */
function toV31(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 31 };
}

/**
 * v31 → v32 (docs/43, lot AT-12): gates take up to four inputs and « at least N », a comparator
 * may compare two numbers. Only inputs and an optional field are added: an older room is unchanged
 * but for its version.
 */
function toV32(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 32 };
}

/**
 * v32 → v33 (docs/45, ADR 0078): rooms may hold memories and reactions, two optional lists. An
 * older room has neither: it is unchanged but for its version, and plays as before.
 */
function toV33(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 33 };
}

/**
 * v33 → v34 (ADR 0079): entities may carry a mesh configuration (`entity.mesh`: collision LOD and
 * its lock, robot, camera, light, received shadows, visibility). Only an optional field: an older
 * room is unchanged but for its version, and every entity keeps the behaviour of its `solid`.
 */
function toV34(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 34 };
}

/**
 * v34 → v35 (docs/46, ADR 0082): an action of a reaction may start with the one before it and
 * after a delay; reactions may move objects (keys), show something with the camera, make R-01 act
 * and lock the controls; saved mouvements. Only optional fields are added: an older room is
 * unchanged but for its version, and plays as before. These fields were first written as « v34 » on
 * a branch, while the main line gave v34 to the mesh configuration; a room saved there at « v34 »
 * still loads: both sets of fields are optional, and this step changes nothing but the version.
 */
function toV35(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 35 };
}

/**
 * v35 → v36 (ADR 0083): floor plans gain interior walls (`partitions`) and the shape of their
 * pillars. Only optional fields: an older room is unchanged but for its version.
 */
function toV36(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 36 };
}

/**
 * v36 → v37 (ADR 0084): the doors of a floor plan gain a look (`look`, a kit model). Optional: an
 * older room is unchanged but for its version.
 */
function toV37(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 37 };
}

/**
 * v37 → v38 (ADR 0085): floor plans gain ceiling lamps placed one by one (`lamps`), in the look of
 * a kit lamp. A default (none): an older room is unchanged but for its version.
 */
function toV38(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 38 };
}

/**
 * v38 → v39 (ADR 0086): a pushed block may say how far one press of E moves it (`step`, 2 to
 * 10 cm). The field is optional: an older room is unchanged but for its version. Its blocks move
 * 5 cm per press instead of 25 cm, and the robot now also pushes them by driving into them: a
 * decision of the designer (finer placement), not a change of the data.
 */
function toV39(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 39 };
}

/**
 * v39 → v40 (ADR 0087): capabilities may start unknown or faulty (`settings.capabilityStates`)
 * and reactions may change them (`do: 'capability'`). Only optional fields: an older room is
 * unchanged but for its version, every capability known and working.
 */
function toV40(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 40 };
}

/**
 * v40 → v41 (docs/47, ADR 0088): rooms may hold programmable terminals (`terminals`) and their
 * test scenarios (`terminalScenarios`, Lab data); reactions gain a terminal trigger and order. An
 * older room has none: unchanged but for its version. Its `terminal` and `ai-console` entities
 * keep working as before (a program is an addition, never a replacement). These fields were first
 * written as « v34 », then « v36 », on a branch; a room saved there still loads: every field is
 * optional, and the steps in between change nothing but the version.
 */
function toV41(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 41 };
}

/**
 * v41 → v42 (docs/47 § 12, ADR 0089): a node of a terminal dialogue may carry the author's note
 * (`note`, Lab data shown in the graph, removed from a level exported for the game). Optional: an
 * older room is unchanged but for its version. First written as « v37 » on a branch.
 */
function toV42(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 42 };
}

/**
 * v42 → v43 (docs/47 § 13, ADR 0090): the terminal's camera is worked out from its screen and the
 * robot (`approach.camera.view`: over the shoulder, facing the screen, or `manual`), and the text
 * of a session has a colour theme (`theme`). A program whose camera an author had set by hand
 * (distance or height other than the former defaults 0.35 and 0.1) keeps that framing: it becomes
 * `manual`. Every other program takes the computed shot. First written as « v38 » on a branch: a
 * room saved there reaches this step too (the steps before it only change the version).
 */
function toV43(document: Record<string, unknown>) {
  const terminals = Array.isArray(document.terminals) ? document.terminals.map(item => {
    const program = item as Record<string, unknown>;
    const approach = program.approach as Record<string, unknown> | undefined;
    const camera = approach?.camera as Record<string, unknown> | undefined;
    if (!approach || !camera || camera.view !== undefined) return item;
    const byHand = (camera.distance !== undefined && camera.distance !== 0.35) || (camera.height !== undefined && camera.height !== 0.1);
    return byHand ? { ...program, approach: { ...approach, camera: { ...camera, view: 'manual' } } } : item;
  }) : undefined;
  return { ...document, ...(terminals ? { terminals } : {}), schemaVersion: 43 };
}

/**
 * v47 → v48 (docs/36 § 12, ADR 0112): gestures of R-01 made by the author (`animations.gestures`)
 * and the robot action `gesture`. Only optional data is added: the document is unchanged.
 */
function toV44(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 44 };
}

/**
 * v48 → v49 (docs/36 § 12.6): a gesture key may name a sound heard when the gesture reaches it.
 * Only optional data is added: the document is unchanged.
 */
function toV45(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 45 };
}

/**
 * v49 → v50 (docs/36 § 12.8): « Réagir » offers ten more moods of R-01. Only new values are
 * allowed: the document is unchanged.
 */
function toV46(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 46 };
}

/**
 * v50 → v51 (docs/36 § 12.9): a gesture key may shut R-01's eyes (`eyes`, 0 to 100 %). A new
 * optional channel: the document is unchanged.
 */
function toV47(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 47 };
}

/**
 * v51 → v52 (docs/53 § 7.5 bis): a room may fix its palette (`palette`, the colours its objects
 * should share). New and optional: the document is unchanged.
 */
function toV48(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 48 };
}

/**
 * v52 → v53 (docs/36 § 12.6): a gesture key's sound may be quieter (`volume`, 10 to 100 %). New
 * and optional: the document is unchanged.
 */
function toV49(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 49 };
}

/**
 * v53 → v54 (docs/39 § 10.3): an animation may say where R-01 is supposed to be when it starts
 * (`robotFrom`, read by the Studio only). New and optional: the document is unchanged.
 */
function toV50(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 50 };
}

/** `UPGRADES[n - 5]` takes a document of version n to version n + 1 (from v5 on). */
const UPGRADES = [toV6, toV7, toV8, toV9, toV10, toV11, toV12, toV13, toV14, toV15, toV16, toV17, toV18, toV19, toV20, toV21, toV22, toV23, toV24, toV25, toV26, toV27, toV28, toV29, toV30, toV31, toV32, toV33, toV34, toV35, toV36, toV37, toV38, toV39, toV40, toV41, toV42, toV43, toV44, toV45, toV46, toV47, toV48, toV49, toV50] as const;

/** Applies every step from the document's version (5 or more) to the current one, in order. */
function upgrade(document: Record<string, unknown>) {
  let current = document;
  for (let version = Number(current.schemaVersion); version >= 5 && version < ROOM_SCHEMA_VERSION; version = Number(current.schemaVersion)) {
    const next = UPGRADES[version - 5]!(current) as Record<string, unknown>;
    if (Number(next.schemaVersion) <= version) throw new Error(`Migration de salle v${version} sans effet.`);
    current = next;
  }
  return current;
}

/**
 * Explicit, pure migrations to the current document version. v1 → v2 adds the optional `model`
 * (low-poly kit asset) and `castShadow` fields. v1 had no way to say that a ceiling must not
 * shadow the room, so thin horizontal slabs whose underside is at least 1.8 m high stop casting.
 * v2 → v3 → v4 only add optional fields (v4: quarter-turn yaw, surfaces, painted markings).
 * v4 → v5 removes the code-generated trames of photo readers (visual secrets are now images).
 * v5 → v6 adds the optional `inspect` field (reading view of an entity).
 * v6 → v7 adds the optional free `angle` of props.
 * v7 → v8 adds the optional texture placement `uv` of surfaces.
 * v8 → v9 adds pillars, lights per room, ambience and self-opening doors to floor plans.
 * v9 → v10 adds the `photo` floppy (photo memory).
 * v10 → v11 adds the optional optical fields (docs/27).
 * v11 → v12 adds the level `settings` (capabilities from the start, by floppy or forbidden).
 * v12 → v13 adds the Ghost Protocol (decoy codes of terminals, enabled per level).
 * v13 → v14 adds the loading screen of the level and the Browser Protocol.
 * v14 → v15 adds multi-line display texts and their style.
 * v15 → v16 turns angle signals into numbers (docs/35).
 * v16 → v17 adds the robot's waiting reactions (delay before its moods, docs/36).
 * v17 → v18 adds multi-step controls (selector, step button, keypad, docs/35 SN-3).
 * v18 → v19 adds imported models and the articulated mechanism (docs/37).
 * v19 → v20 adds the engine settings of the level (docs/engine/15).
 * v20 → v21 adds the objectives of the level (docs/engine/19).
 * v21 → v22 adds the fixed photo projector.
 * v22 → v23 adds the light language of the level (docs/engine/24).
 * v23 → v24 replaces the assets removed from the kit (`shadow-glyph` becomes `gear`).
 * v24 → v25 adds animations: clips, virtual cameras, animation blocks and the conveyor (docs/39).
 * v25 → v26 adds backstage logic blocks (`entity.backstage`).
 * v26 → v27 adds hinged doors and the drawn duration of a door's motion (docs/engine/28).
 * v27 → v28 lets a hinged leaf turn about a horizontal hinge line (hatches, barriers, drawbridges).
 * v28 → v29 adds the surveillance camera and the printer.
 * v29 → v30 adds the speaker (announcement with subtitle and tune).
 * v30 → v31 adds timer modes, the toggle of memories, calculations, counters and the level state (docs/43).
 * v31 → v32 adds gates of up to four inputs, « at least N » and the comparison of two numbers (docs/43, AT-12).
 * v32 → v33 adds memories and reactions (docs/45).
 * v34 → v35 adds the timing of actions, mouvements, shots, actions of R-01 and saved mouvements (docs/46).
 * v35 → v36 adds interior walls and pillar shapes to floor plans (ADR 0083).
 * v36 → v37 adds the look of the doors of floor plans (ADR 0084).
 * v37 → v38 adds ceiling lamps placed one by one to floor plans (ADR 0085).
 * v38 → v39 adds the step of a pushed block for one press of E (ADR 0086).
 * v39 → v40 adds the start states of capabilities and the reaction action on them (ADR 0087).
 * v40 → v41 adds programmable terminals and their test scenarios (docs/47).
 * v41 → v42 adds the author's notes on the nodes of terminal dialogues (docs/47 § 12).
 * v42 → v43 adds the computed terminal camera and the theme of a session (docs/47 § 13).
 * v47 → v48 adds the gestures of R-01 (docs/36 § 12).
 * v48 → v49 adds the sounds of gesture keys (docs/36 § 12.6).
 * v49 → v50 adds ten moods to « Réagir » (docs/36 § 12.8).
 * v50 → v51 adds the eyes channel of gesture keys (docs/36 § 12.9).
 * v51 → v52 adds the palette an author may fix for the level (docs/53 § 7.5 bis).
 * v52 → v53 adds the volume of a gesture key's sound (docs/36 § 12.6).
 * v53 → v54 adds the start of R-01 an animation supposes, for the Studio (docs/39 § 10.3).
 * Each step is one function; `upgrade` chains them from the document's version.
 */
export function migrateRoom(input: unknown): unknown {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return input;
  const document = input as Record<string, unknown>;
  const version = document.schemaVersion;
  if (typeof version === 'number' && Number.isInteger(version) && version >= 5 && version < ROOM_SCHEMA_VERSION) return upgrade(document);
  if (version === 2 || version === 3 || version === 4) return upgrade(dropCodedTrames(document));
  if (version !== 1) return input;
  const entities = Array.isArray(document.entities) ? document.entities.map((entity: unknown) => {
    if (!entity || typeof entity !== 'object') return entity;
    const { position, size, solid } = entity as { position?: unknown; size?: unknown; solid?: unknown };
    if (!solid || !Array.isArray(position) || !Array.isArray(size)) return entity;
    const [width, height, depth] = size as number[];
    const ceiling = typeof height === 'number' && height <= 0.25 && Math.min(Number(width), Number(depth)) >= 1.5 &&
      Number(position[1]) - height / 2 >= 1.8;
    return ceiling ? { ...entity, castShadow: false } : entity;
  }) : document.entities;
  return upgrade(dropCodedTrames({ ...document, entities }));
}

/** Texture placement on a face (content/uv.ts): mode, offset, stretch, angle, mirror. */
const uvPlacement = z.strictObject({
  mode: z.optional(z.enum(['tile', 'fit'])),
  offset: z.optional(z.tuple([num(-100, 100), num(-100, 100)])),
  scale: z.optional(z.tuple([num(0.01, 100), num(0.01, 100)])),
  angle: z.optional(num(-360, 360)),
  flip: z.optional(z.tuple([z.boolean(), z.boolean()])),
});

/** A finish of the floor plan: material and tint of one side of a room (floor, ceiling, walls). */
const planFinish = z.strictObject({ material: surfaceId, tint: z.optional(color) });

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
export const LAMP_LOOKS = ['ceiling', 'bulb', 'strip', 'cone', 'globe', 'panel', 'tubes', 'cage'] as const;
/** Looks of a floor plan's door leaf or flap (ADR 0084); without one, a plain panel (or the robot flap). */
export const DOOR_LOOKS = ['wood', 'office', 'glass', 'fire', 'industrial', 'bulkhead', 'airlock', 'rollup', 'bars', 'cold', 'barn', 'elevator', 'bricked', 'flap', 'vent', 'hatch'] as const;

export const floorPlanSchema = z.strictObject({
  version: z.literal(1),
  height: z._default(num(2, 8), 2.6),
  wall: z._default(num(0.05, 0.5), 0.15),
  rooms: z.array(z.strictObject({
    id, label: text(1, 40),
    x: coordinate, z: coordinate, width: num(1, 100), depth: num(1, 100),
    floor: planFinish, ceiling: planFinish, walls: planFinish,
    /** Style preset the finishes came from (`ROOM_THEMES`); the finishes stay editable. */
    theme: z.optional(z.enum(['office', 'corridor', 'meeting', 'break', 'technical', 'lab', 'storage', 'lounge'])),
    /**
     * Further rectangles of the same room, for L, T, U or any orthogonal shape (PL-3): no wall
     * stands between two parts of one room. The main rectangle above is the largest one.
     */
    parts: z.optional(z.array(z.strictObject({ x: coordinate, z: coordinate, width: num(0.05, 100), depth: num(0.05, 100) })).check(z.maxLength(16))),
    /** Ceiling lights generated for the room, in the style of its theme, as many as its size calls for. */
    lights: z.optional(z.boolean()),
  })).check(z.minLength(1), z.maxLength(32)),
  /**
   * Pillars from floor to ceiling (centre, side or diameter in metres). `shape` (v36): `square`
   * (a box in the walls' finish, the default), `round` (low-poly round column), `base` (round
   * shaft on a square plinth, with a capital), `octagon` (chamfered), `steel` (H-section steel
   * column), `industrial` (round on square plates, hazard band).
   */
  pillars: z._default(z.array(z.strictObject({
    id, x: coordinate, z: coordinate, size: z._default(num(0.1, 2), 0.3),
    shape: z.optional(z.enum(PILLAR_SHAPES)),
  })).check(z.maxLength(32)), []),
  /**
   * Ceiling lamps placed one by one (v38), besides the generated ones of a room (`lights`): their
   * centre, their look (a kit lamp; absent, the lamp of the room's theme) and a quarter turn for
   * the long ones (a strip along Z).
   */
  lamps: z._default(z.array(z.strictObject({
    id, x: coordinate, z: coordinate,
    look: z.optional(z.enum(LAMP_LOOKS)),
    turn: z.optional(z.boolean()),
  })).check(z.maxLength(48)), []),
  /**
   * Interior walls (v36): walls drawn inside one room, corner by corner, from the floor to the
   * ceiling, that do not split it in two rooms (a screen, a recess, a maze). Each is a path of 2
   * to 16 corners whose sides run along X or Z.
   */
  partitions: z._default(z.array(z.strictObject({
    id,
    points: z.array(z.tuple([coordinate, coordinate])).check(z.minLength(2), z.maxLength(16)),
  })).check(z.maxLength(32)), []),
  /** Light of the whole level: ambient level, and whether the generated lights cast shadows. */
  ambience: z.optional(z.strictObject({ level: z._default(num(0, 2), 0.9), shadows: z._default(z.boolean(), false) })),
  /**
   * Openings between rooms: `passage` (opening and lintel), `door` (a door leaf that rises when
   * its signal is on), `sliding` (a leaf that slides into the wall), `arch` (up to the ceiling, no
   * lintel), `crawl` (low passage for the robot).
   */
  doors: z.array(z.strictObject({
    id, x: coordinate, z: coordinate,
    kind: z._default(z.enum(['passage', 'door', 'sliding', 'arch', 'crawl']), 'passage'),
    width: z._default(num(0.4, 8), 0.9), height: z._default(num(0.4, 7.5), 2.1),
    /** A door or sliding door opens by itself while the robot is near (true) or on a signal. */
    auto: z._default(z.boolean(), true),
    /** Look of the leaf (door, sliding door) or of the flap that shuts a low passage leading nowhere. */
    look: z.optional(z.enum(DOOR_LOOKS)),
  })).check(z.maxLength(64)),
});
export type FloorPlan = z.output<typeof floorPlanSchema>;
/** A plan as written (defaults not applied yet: an opening without `kind` is a passage). */
export type FloorPlanInput = z.input<typeof floorPlanSchema>;

/** Browser Protocol (v14): when a console message or a cookie is written. */
const browserTrigger = z.union([
  z.strictObject({ type: z.literal('enter') }),
  z.strictObject({ type: z.literal('signal'), entity: id, value: z._default(z.boolean(), true) }),
]);
/** Console styles of the Browser Protocol: a closed list (free CSS could load a URL). */
export const browserStyles = ['plain', 'terminal', 'warning', 'glitch'] as const;
/** Cookie value characters (RFC 6265 cookie-octet): no space, quote, comma, semicolon, backslash. */
const COOKIE_VALUE = /^[\x21\x23-\x2B\x2D-\x3A\x3C-\x5B\x5D-\x7E]+$/;

/** Current document schema, without migration: used for exports and JSON Schema. */
export const roomDocumentSchema = z.strictObject({
  schemaVersion: z.literal(ROOM_SCHEMA_VERSION),
  id,
  title: text(1, 80),
  spawn: position,
  /** Closed-room lighting. Default: bright ambient plus the overhead sun used since v1. */
  lighting: z.optional(z.strictObject({
    ambient: z._default(num(0, 4), 2), ambientColor: z._default(color, '#e8f8ff'), sun: z._default(z.boolean(), true),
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
  })),
  /**
   * Level settings (v12). `capabilities`: for each robot capability, `start` (available at once),
   * `disk` (after its floppy is installed) or `off` (forbidden here). Absent: engine behaviour
   * before v12 (docs/30-parametres-niveau.md).
   */
  settings: z.optional(z.strictObject({
    capabilities: z.optional(capabilitySourcesSchema),
    /**
     * How capabilities start besides their source (v40, ADR 0087): unknown to the player (hidden
     * from the capability HUD) or faulty. Absent: known and working, as before v40.
     */
    capabilityStates: z.optional(capabilityStartSchema),
    /**
     * Ghost Protocol (v13): the only switch of the decoy codes of this level's terminals; `message`
     * is their default reaction (a terminal's own message comes first). Absent: off.
     */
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
    lampPerSecond: z._default(num(0, 1000), 0.5), perAction: z._default(num(0, 1000), 2),
    idlePerSecond: z._default(num(0, 1000), 0),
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
     */
    shape: z.optional(z.enum(['box', 'ramp', 'stairs'])),
    slope: z.optional(z.enum(['+x', '-x', '+z', '-z'])),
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
     * Free turn around Y in degrees, on top of `yaw` (whose quarter turns keep `size` as the box
     * before this angle). Only for props without a mechanism, standing upright, not ramps or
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
      uv: z.optional(uvPlacement),
      faces: z.optional(z.partialRecord(z.enum(faces), z.strictObject({
        material: surfaceId, tint: z.optional(color), scale: z.optional(num(0.05, 20)),
        rotation: z.optional(z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)])),
        roughness: z.optional(num(0, 1)), emission: z.optional(num(0, 2)), metalness: z.optional(num(0, 1)),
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
    finish: z.optional(z.literal('industrial-wall')),
    model: z.optional(z.enum(kitAssetIds)),
    /**
     * Imported model drawn instead of the kit (v19, docs/37): the id of a model stored with the
     * importer. Visual only; when it is missing, the kit visual (`model`) is drawn.
     */
    importedModel: z.optional(z.string().check(z.regex(MODEL_ID))),
    castShadow: z.optional(z.boolean()),
    /** Mesh configuration (v34, ADR 0079, content/mesh-config.ts): collisions, light, shadows, visibility. */
    mesh: z.optional(meshSchema),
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
  /** Mouvements saved under a name (v35, docs/46 § 6.7), played by reactions on any object. */
  motions: z.optional(motionsSchema),
  /** Programmable terminals (v36, docs/47): dialogues, commands, hints and reactions as data. */
  terminals: z.optional(terminalsSchema),
  /** Their test scenarios (v36): Lab data, removed from a level exported for the game. */
  terminalScenarios: z.optional(terminalScenariosSchema),
  /**
   * Palette of the level fixed by its author (v52, docs/53 § 7.5 bis): the colours its objects
   * should share, offered first in the Meshs atelier's « Peinture ». Absent: the palette is
   * computed from the colours the room uses. Presentation only, never read by the simulation.
   */
  palette: z.optional(list(color, 1, MAX_LEVEL_PALETTE).check(z.refine(colors => new Set(colors.map(item => item.toLowerCase())).size === colors.length, 'Couleur en double dans la palette.'))),
}).check(z.superRefine((room, context) => {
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
    if (!kind) context.addIssue({ code: 'custom', path: ['objectives', 'steps', index, 'signal'], message: 'Une étape d’objectif désigne un objet de la salle qui donne un signal, ou une mémoire.' });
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
          context.addIssue({ code: 'custom', path: ['settings', 'browserProtocol', kind, index, 'on'], message: `Browser Protocol : « ${item.on.entity} » n’a pas de sortie booléenne dans la salle.` });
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
      context.addIssue({ code: 'custom', path: ['entities', index, 'mechanism', 'step'], message: 'État du jeu : choisissez une étape des objectifs du niveau (Réglages niveau › Objectifs).' });
    }
    if (mechanism.read !== 'objective' && mechanism.step !== undefined) {
      context.addIssue({ code: 'custom', path: ['entities', index, 'mechanism', 'step'], message: 'État du jeu : une étape ne se choisit que pour « objectif atteint ».' });
    }
  });
  // Backstage: pure logic only, and nothing the robot could bump into.
  room.entities.forEach((entity, index) => {
    if (!entity.backstage) return;
    if (!entity.mechanism || !logicMechanisms.includes(entity.mechanism.type)) {
      context.addIssue({ code: 'custom', path: ['entities', index, 'backstage'], message: 'Seul un bloc logique (porte, mémoire, bloc d’animation) peut être en coulisses.' });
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
    context.addIssue({ code: 'custom', path: ['entities'], message: 'Un seul spot à ombre par salle : son ombre est un indice garanti dans tous les profils.' });
  }
  // The room renders 3 photo projections at most, in every profile (docs/27 § 3): the robot's
  // and those of two fixed projectors, so that no source ever loses its direct picture.
  if (room.entities.filter(({ mechanism }) => mechanism?.type === 'photo-projector').length > MAX_PHOTO_PROJECTORS) {
    context.addIssue({ code: 'custom', path: ['entities'], message: `Au plus ${MAX_PHOTO_PROJECTORS} projecteurs à disquette par salle : avec celui du robot, la salle rend 3 projections dans tous les profils.` });
  }
  const assigned = new Set<string>();
  const carryKeys = new Set<string>();
  const printed = new Set<string>();
  room.entities.forEach(({ mechanism, solid, grippable, size, model, shape, slope, colliders, mount }, index) => {
    if (colliders && (!solid || mechanism || grippable || shape === 'ramp' || shape === 'stairs')) {
      context.addIssue({ code: 'custom', path: ['entities', index, 'colliders'], message: 'Seul un décor solide et fixe peut avoir des boîtes de collision.' });
    }
    colliders?.forEach(({ min, max }, box) => {
      if (min.some((value, axis) => value >= max[axis]!)) {
        context.addIssue({ code: 'custom', path: ['entities', index, 'colliders', box], message: 'Boîte de collision vide : chaque minimum doit être inférieur au maximum.' });
      }
    });
    if ((shape === 'ramp' || shape === 'stairs') !== (slope !== undefined)) {
      context.addIssue({ code: 'custom', path: ['entities', index, 'slope'], message: 'Une rampe ou un escalier exige une pente (sens de montée), et eux seuls en ont une.' });
    }
    for (const message of meshIssues(room.entities[index]!)) context.addIssue({ code: 'custom', path: ['entities', index, 'mesh'], message });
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
    if (room.entities[index]!.angle && (mechanism || room.entities[index]!.tilt || shape === 'ramp' || shape === 'stairs')) {
      context.addIssue({ code: 'custom', path: ['entities', index, 'angle'], message: 'Seul un objet sans mécanisme, debout, qui n’est ni rampe ni escalier, tourne d’un angle libre : les mécanismes tournent par quarts de tour.' });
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
          context.addIssue({ code: 'custom', path: ['entities', index, 'mechanism', 'accepts'], message: `« ${accepted} » n’est pas une disquette de la salle.` });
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
        context.addIssue({ code: 'custom', path: ['entities', index, 'mechanism'], message: 'Un marquage révélé par une lampe doit désigner une lampe de la salle.' });
      }
      if (solid) context.addIssue({ code: 'custom', path: ['entities', index], message: 'Un marquage est peint : il ne peut pas être solide.' });
      if (mechanism.match && mechanism.match.image === mechanism.texture) {
        context.addIssue({ code: 'custom', path: ['entities', index, 'mechanism', 'match'], message: 'L’écran de superposition attend la photo d’une autre image que la sienne.' });
      }
    }
    if (shape === 'ramp' && slope) {
      const run = size[slope[1] === 'x' ? 0 : 2];
      // The robot footprint reaches 0.2 m up the slope: steeper than 0.3 it would face a wall.
      if (size[1] / run > 0.3 + 1e-9) {
        context.addIssue({ code: 'custom', path: ['entities', index, 'size'], message: 'Rampe trop raide : 30 cm de montée par mètre au maximum.' });
      }
    }
    if (shape === 'stairs' && slope) {
      const run = size[slope[1] === 'x' ? 0 : 2];
      // Each tick the robot moves less than a tread (10 cm here): it climbs one riser at a time.
      if (size[1] / run > STAIRS_MAX_SLOPE + 1e-9) {
        context.addIssue({ code: 'custom', path: ['entities', index, 'size'], message: 'Escalier trop raide : 60 cm de montée par mètre au maximum.' });
      }
    }
    if ((shape === 'ramp' || shape === 'stairs') && (solid || mechanism)) {
      context.addIssue({ code: 'custom', path: ['entities', index], message: 'Une rampe ou un escalier est une surface de marche : ni solide ni mécanisme.' });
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
    if (grippable && (solid || Math.max(...size) > 0.24 || !holdable)) {
      context.addIssue({ code: 'custom', path: ['entities', index, 'grippable'],
        message: 'La pince accepte les accessoires non solides de 24 cm maximum : objets, miroirs, lentilles, séparateurs, prismes et diaphragmes d’axe Y, filtres.' });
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
        context.addIssue({ code: 'custom', path: ['entities', index, 'mechanism', 'carry'], message: `Deux objets de la salle portent la même clé de transport « ${mechanism.carry.key} ».` });
      }
      carryKeys.add(mechanism.carry.key);
    }
    if (mechanism?.type === 'printer') {
      const sheet = entities.get(mechanism.sheet)?.mechanism;
      if (sheet?.type !== 'decal' || sheet.reveal !== 'always' || printed.has(mechanism.sheet)) {
        context.addIssue({ code: 'custom', path: ['entities', index, 'mechanism', 'sheet'], message: 'Imprimante : la feuille doit être un marquage toujours visible de la salle, imprimé par une seule imprimante.' });
      }
      printed.add(mechanism.sheet);
    }
    if (mechanism?.type !== 'socket') return;
    if (entities.get(mechanism.item)?.mechanism?.type !== 'item' || assigned.has(mechanism.item)) {
      context.addIssue({ code: 'custom', path: ['entities', index], message: 'Objet de socket absent ou déjà assigné.' });
    }
    assigned.add(mechanism.item);
  });
}));

/** Accepts every supported version and returns the current one. */
export const roomSchema = z.pipe(z.transform(migrateRoom), roomDocumentSchema);

export type Room = z.infer<typeof roomDocumentSchema>;
export type Entity = Room['entities'][number];
