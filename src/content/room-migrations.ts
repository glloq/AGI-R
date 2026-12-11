import * as z from 'zod/mini';
import { roomDocumentSchema, ROOM_SCHEMA_VERSION, type Room } from './room';
import { retiredKitAssets } from './asset-kit';
import { toNumberSignals } from './signal-migration';
import { currentExpression } from './retired-expressions';
import { presetMaterial } from './surface-presets';

/**
 * Migrations of room documents from every former version (v1 to the current one). Kept out of
 * `room.ts` so that the game, which reads only levels exported at the current version
 * (ADR 0101, DP3), never loads them; the Studio and the content of the Lab use `roomSchema`.
 */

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
 * v43 → v44 (ADR 0092): a level may let the robot change shape (`settings.robotModes`: compact
 * tank, tall tank, humanoid). Optional: an older room is unchanged but for its version, its robot
 * the tall tank only, as before.
 */
function toV44(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 44 };
}

/**
 * v44 → v45 (docs/49, ADR 0093): a terminal program may hold threads of discussion (`topics`) and
 * named conditions (`blocks`); conditions may read a zone, a step of the objectives, a block or a
 * thread told. All optional: an older room is unchanged but for its version.
 */
function toV45(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 45 };
}

/**
 * v45 → v46 (docs/50, ADR 0094): two more themes for a terminal session, a cartoon messenger
 * (`chat-green`, `chat-brown`). Additive: an older room keeps its theme, only its version changes.
 */
function toV46(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 46 };
}

/**
 * v46 → v47 (docs/51, ADR 0095): the level may name its design resource profile
 * (`settings.resources.target`: Ultra Low, Low Spec, Balanced, Standard, Libre). Design data only,
 * never read by the runtime. Absent: Low Spec. An older room is unchanged but for its version.
 */
function toV47(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 47 };
}

/**
 * v47 → v48 (docs/36 § 12, ADR 0112): gestures of R-01 made by the author (`animations.gestures`)
 * and the robot action `gesture`. Only optional data is added: the document is unchanged.
 */
function toV48(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 48 };
}

/**
 * v48 → v49 (docs/36 § 12.6): a gesture key may name a sound heard when the gesture reaches it.
 * Only optional data is added: the document is unchanged.
 */
function toV49(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 49 };
}

/**
 * v49 → v50 (docs/36 § 12.8): « Réagir » offers ten more moods of R-01. Only new values are
 * allowed: the document is unchanged.
 */
function toV50(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 50 };
}

/**
 * v50 → v51 (docs/36 § 12.9): a gesture key may shut R-01's eyes (`eyes`, 0 to 100 %). A new
 * optional channel: the document is unchanged.
 */
function toV51(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 51 };
}

/**
 * v51 → v52 (docs/53 § 7.5 bis): a room may fix its palette (`palette`, the colours its objects
 * should share). New and optional: the document is unchanged.
 */
function toV52(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 52 };
}

/**
 * v52 → v53 (docs/36 § 12.6): a gesture key's sound may be quieter (`volume`, 10 to 100 %). New
 * and optional: the document is unchanged.
 */
function toV53(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 53 };
}

/**
 * v53 → v54 (docs/39 § 10.3): an animation may say where R-01 is supposed to be when it starts
 * (`robotFrom`, read by the Studio only). New and optional: the document is unchanged.
 */
function toV54(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 54 };
}

/**
 * v54 → v55 (docs/54, ADR 0129): the level may hold routes (`routes`), floor lines for now.
 * Additive: an older room has none and is unchanged but for its version.
 */
function toV55(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 55 };
}

/**
 * v55 → v56 (docs/55, ADR 0131): routes may be cables and pipes; the room checks only the id and
 * profile of a route, `route-schema.ts` the rest. The document is unchanged.
 */
function toV56(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 56 };
}

/**
 * v56 → v57 (docs/55 § 3.2, lot T2): a cable may be drawn bare, in a conduit or as a busbar trunk
 * (`look`, default bare). The document is unchanged.
 */
function toV57(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 57 };
}

/**
 * v57 → v58 (docs/55 § 8.1, lot T3): points of a tube may be attached to an object (`attach`) and
 * follow it. The document is unchanged.
 */
function toV58(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 58 };
}

/**
 * v58 → v59 (docs/55 § 8.2, lot T3b): a cable may show the state of an object (`signal`). The
 * document is unchanged.
 */
function toV59(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 59 };
}

/**
 * v59 → v60 (docs/56, ADR 0132): an entity may carry a physical material (`physics`: preset,
 * adherence, friction, resistance; mass and dynamics of a pushed block). New and optional: the
 * document is unchanged, and an entity without it behaves as before.
 */
function toV60(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 60 };
}

/**
 * v60 → v61 (docs/55 § 8.3, lot T3c): a pipe may be solid (`solid`), its collision boxes stored
 * with it (`bodies`, read by the game). The document is unchanged.
 */
function toV61(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 61 };
}

/** Share of a sun's light on the floor that one unit of fill suns at 35° gives it (3 · sin 35°). */
const FILL_ON_FLOOR = 1.72;

/**
 * v61 → v62 (ADR 0137): the shadow-casting sun is no longer the light of a room by default; the
 * three fill suns carry the ambience. Every room loses its sun. A room that described its light
 * keeps what it had on the floor: the sun's share goes to the fill suns, in the sun's colour (its
 * own, if any, grow by as much), and an ambience left to the old default (2) is written down. A room that said nothing
 * takes the standard light. The sun's settings (`key`) stay, for an author who switches it back on.
 * The lamps of a room stay as they were (see the first lines).
 */
function toV62(input: Record<string, unknown>) {
  // A lamp left to the old defaults keeps them (3 and 5 m): the new ones are those of a « trace ».
  const entities = Array.isArray(input.entities) ? input.entities.map((entity: unknown) => {
    const mechanism = (entity as { mechanism?: Record<string, unknown> } | null)?.mechanism;
    if (mechanism?.type !== 'light') return entity;
    return { ...entity as object, mechanism: { ...mechanism, intensity: mechanism.intensity ?? 3, range: mechanism.range ?? 5 } };
  }) : input.entities;
  const document: Record<string, unknown> = { ...input, entities };
  const next = { ...document, schemaVersion: 62 };
  const lighting = document.lighting;
  if (!lighting || typeof lighting !== 'object' || Array.isArray(lighting)) return next;
  const light = lighting as Record<string, unknown>;
  const ambient = typeof light.ambient === 'number' ? light.ambient : 2;
  if (light.sun === false) return { ...next, lighting: { ...light, ambient } };
  const key = (light.key && typeof light.key === 'object' ? light.key : {}) as Record<string, unknown>;
  const fill = (light.fill && typeof light.fill === 'object' ? light.fill : undefined) as Record<string, unknown> | undefined;
  const intensity = typeof key.intensity === 'number' ? key.intensity : 2.4;
  const elevation = typeof key.elevation === 'number' ? key.elevation : 51.3;
  const share = intensity * Math.sin(elevation * Math.PI / 180) / FILL_ON_FLOOR;
  const before = fill ? (typeof fill.intensity === 'number' ? fill.intensity : 0.25) : 0;
  const total = Math.min(2, Math.round((before + share) * 100) / 100);
  return { ...next, lighting: { ...light, ambient, sun: false, fill: fill ? { ...fill, intensity: total } : { intensity: total, color: typeof key.color === 'string' ? key.color : '#fff1db', azimuth: 15, elevation: 35 } } };
}

/**
 * v62 → v63 (docs/57 § 2.2, lot PL-10): a floor plan may hold ventilation ducts (`ducts`), and a
 * zone may be a duct's volume (`duct`); an opening may be 30 cm high (a duct's low passage, 34 cm).
 * New and optional, or less strict: the document is unchanged.
 */
function toV63(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 63 };
}

/**
 * v63 → v64 (docs/57 § 2.3, lot PL-11): a floor plan may hold hidden teleports between ducts
 * (`portals`), built as `teleport` mechanisms. New and optional: the document is unchanged.
 */
function toV64(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 64 };
}

/**
 * v64 → v65 (docs/57 § 2.3b, lot PL-10b-1): a duct may be 45 cm high inside (`height`). New and
 * optional: the document is unchanged.
 */
function toV65(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 65 };
}

/**
 * v65 → v66 (docs/57 § 2.3b, lot PL-10b-2): a duct may be laid above the floor (`elevation`, on a
 * slab, with a ramp or stairs at each mouth). New and optional: the document is unchanged.
 */
function toV66(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 66 };
}

/**
 * v66 → v67 (docs/57 § 2.3b, lot PL-10b-3): a room of the plan may have a raised floor (`raise`).
 * New and optional: the document is unchanged.
 */
function toV67(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 67 };
}

/**
 * v67 → v68 (docs/57 § 2.3b, lot PL-10c): a duct's inside height is free (0.23 to 1.5 m), and it
 * may have a look and lights. A 0.45 height stays valid: the document is unchanged.
 */
function toV68(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 68 };
}

/**
 * v69 (PL-15): a room of the floor plan may have its own ceiling height (`rooms[].height`);
 * absent, the plan's. The document is unchanged.
 */
function toV69(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 69 };
}

/**
 * v70 (PL-14a): a duct may climb and go down, with a height at each of its points
 * (`ducts[].levels`). The document is unchanged.
 */
function toV70(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 70 };
}

/**
 * v71 (TR-2 to TR-4, docs/60): two new route profiles, `barrier` (plinth, railing, cord,
 * handrail) and `glow` (night lights, LED strip, lit by a signal). The document is unchanged.
 */
function toV71(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 71 };
}

/**
 * v72 (EX-1, ADR 0145): a room of the floor plan may have a light mode (`rooms[].light`); absent,
 * its theme's light. The document is unchanged.
 */
function toV72(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 72 };
}

/**
 * v73 (PL-14b and PL-14d, docs/57 § 2.3d): fans in ducts (`ducts[].fans`), dead ends
 * (`ducts[].capped`) and teleports from a dead end (`portals[].fromEnd`, `at`). The document is
 * unchanged.
 */
function toV73(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 73 };
}

/**
 * v74 (ADR 0148, docs/66): the workshop capsule of R-01 (`capsule` mechanism), start point
 * and recharge station. New and optional: the document is unchanged.
 */
function toV74(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 74 };
}

/**
 * v75 (PL-16, docs/57 § 2.3d): two new duct looks, `stone` and `brick` (`ducts[].look`). The
 * document is unchanged.
 */
function toV75(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 75 };
}

/**
 * v76 (FP-1, docs/61, ADR 0144): an entity may be a parametric form (`entities[].form`: shape and
 * parameters, built when shown). The document is unchanged.
 */
function toV76(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 76 };
}

/**
 * v77 (PL-17, docs/57): a floor plan's room may have skirting boards (`rooms[].skirting`). The
 * document is unchanged.
 */
function toV77(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 77 };
}

/**
 * v78 (TR-7, docs/67): a floor marking's arrows may be open chevrons (`routes[].head`). New and
 * optional: the document is unchanged.
 */
function toV78(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 78 };
}

/**
 * v79 (PL-24, docs/57): an opening of the floor plan may have a frame (`doors[].frame`). New and
 * optional: the document is unchanged.
 */
function toV79(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 79 };
}

/** v80 (TR-8) : `barrier.style` optionnel et sorte `bumper` (rail anti-choc) ; rien à changer. */
function toV80(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 80 };
}

/** v81 (GR-6, docs/61) : `mesh.outline` optionnel (contour retiré d'un objet) ; rien à changer. */
function toV81(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 81 };
}

/**
 * v82 (TF-2, docs/71): ten more console expressions (mischief, laugh, yawn…), gestures of the face
 * wherever an expression is chosen (`gesture-…`), the face reactions and spontaneous gestures of a
 * terminal program (`terminals[].faceReactions`, `terminals[].spontaneous`). New and optional: the
 * document is unchanged.
 */
function toV82(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 82 };
}

/**
 * v83 (PL-5, docs/57 § 2.6): a floor plan may have storeys (`floorPlan.storeys`, `storey` on its
 * rooms, walls, pillars, lamps, openings and ducts). New and optional: the document is unchanged.
 */
function toV83(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 83 };
}

/** v84 (TR-9, TR-10, TR-7b): sprinklers (`pipe.from`, `pipe.heads`), cables `tray` and `protector`, painted bands (`barrier.kind: 'paint'`); nothing to change. */
function toV84(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 84 };
}

/** Keys whose string value names an expression of the console face. */
const FACE_KEYS = new Set(['face', 'idle', 'idleFace']);

/** Renames the retired expressions found anywhere a face is chosen (consoles, terminals, reactions, tests). */
function renameFaces(value: unknown, parentKey = ''): unknown {
  if (Array.isArray(value)) {
    const items = value.map(item => renameFaces(item, parentKey));
    return parentKey === 'faces' || parentKey === 'gestures' ? [...new Set(items)] : items;
  }
  if (typeof value === 'string') {
    const facing = FACE_KEYS.has(parentKey) || parentKey === 'faces' || parentKey === 'gestures' || parentKey === 'faceReactions';
    return facing ? currentExpression(value) : value;
  }
  if (!value || typeof value !== 'object') return value;
  const record = value as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(record)) {
    if (parentKey === 'faceReactions' && typeof item === 'string') out[key] = currentExpression(item);
    else if (key === 'text' && record.op === 'face' && typeof item === 'string') out[key] = currentExpression(item);
    else out[key] = renameFaces(item, key);
  }
  return out;
}

/**
 * v85 (TF-4, docs/71 § 7): the sorting of the console expressions retires 11 faces and 8 gestures; each
 * one met where a face is chosen becomes the expression it was merged into (`retired-expressions.ts`).
 */
function toV85(document: Record<string, unknown>) {
  return { ...(renameFaces(document) as Record<string, unknown>), schemaVersion: 85 };
}

/** v86 (lot Z-2, docs/72): the face of ZIA on a screen of the kit (`entities[].zia`); nothing to convert. */
function toV86(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 86 };
}

/** v87 (lots ES-1, ES-2, docs/74): human steps and open undersides (`riser`, `open`, `stairs[].steps`); nothing to convert. */
function toV87(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 87 };
}

/** v88 (lot ES-3, docs/74): stairwells of the tank (`stairs[].steps` spiral or switchback, `turns`, `hand`); nothing to convert. */
function toV88(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 88 };
}

/** v89 (lot ES-4, docs/74): auto fold at ducts and stairwells (`robotModes.autoFold`, zone `fold`); nothing to convert. */
function toV89(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 89 };
}

/** v90 (lot PL-21): openings in the roof or floor of ducts (`ducts[].openings`), holes into the dark (`lost`); nothing to convert. */
function toV90(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 90 };
}

/**
 * v91 (atelier Sons, ADR 0156, docs/76): optional sound settings of the level (`settings.audio`,
 * `settings.soundLibrary`, `settings.actionSounds`) and of its objects (`soundCues`, `soundGain`,
 * `soundReach`, `soundTransmission`, `soundPurpose`, `soundDecor`); nothing to convert.
 */
function toV91(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 91 };
}

/** v92 (lot PL-29): a duct's volume (a zone) may be several boxes (`colliders`); nothing to convert. */
function toV92(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 92 };
}

/** v93 (lot P-2): a solid prop may travel along a `route` (moving platform); nothing to convert. */
function toV93(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 93 };
}

/** v94 (lot AF-3): two more text fonts and six paper layouts; nothing to convert. */
function toV94(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 94 };
}

/** v95 (lot AF-4): a display may stand on a holder (`support`); nothing to convert. */
function toV95(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 95 };
}

/** v96 (lot P-2b): a route may set the speed to each point and the wait there (`legs`); nothing to convert. */
function toV96(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 96 };
}

/** v97 (lot P-3): traps (`entities[].trap`), pits (`zone.pit`) and the level's fall rule (`settings.fall`); nothing to convert. */
function toV97(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 97 };
}

/** v98 (point 308 of greg): a belt that runs as R-01 comes near (`approach`), a green light mode; nothing to convert. */
function toV98(document: Record<string, unknown>) {
  return { ...document, schemaVersion: 98 };
}

/** The floors of the rooms take their preset (12 floors), keeping tint and settings; pictures never change. */
function presetFloors(document: Record<string, unknown>) {
  const floor = (finish: unknown) => finish && typeof finish === 'object' && typeof (finish as { material?: unknown }).material === 'string'
    ? { ...finish, material: presetMaterial('floor', (finish as { material: string }).material) } : finish;
  const plan = document.floorPlan as { rooms?: unknown[] } | undefined;
  const floorPlan = plan && Array.isArray(plan.rooms)
    ? { ...plan, rooms: plan.rooms.map(room => room && typeof room === 'object' ? { ...room, floor: floor((room as { floor?: unknown }).floor) } : room) }
    : document.floorPlan;
  const entities = Array.isArray(document.entities) ? document.entities.map((entity: unknown) => {
    // Only the slabs of the rooms (their floor, sills, ramps), never a duct's shell (its own look).
    const item = entity as { id?: unknown; structure?: unknown; surface?: unknown } | null;
    if (!item || item.structure !== 'floor' || !item.surface || typeof item.id !== 'string' || !/^plan-(floor|sill|step)-/.test(item.id)) return entity;
    return { ...item, surface: floor(item.surface) };
  }) : document.entities;
  return { ...document, ...(floorPlan === undefined ? {} : { floorPlan }), ...(entities === undefined ? {} : { entities }), };
}

/** The walls and ceilings of the rooms take their presets (13 walls, 8 ceilings), each face; ducts, frames, skirting, stairs untouched. */
function presetWallsAndCeilings(document: Record<string, unknown>) {
  const preset = (use: 'walls' | 'ceiling', finish: unknown): unknown => {
    if (!finish || typeof finish !== 'object') return finish;
    const record = finish as { material?: unknown; faces?: Record<string, unknown> };
    const faces = record.faces && typeof record.faces === 'object'
      ? Object.fromEntries(Object.entries(record.faces).map(([face, value]) => [face, preset(use, value)])) : undefined;
    return {
      ...record,
      ...(typeof record.material === 'string' ? { material: presetMaterial(use, record.material) } : {}),
      ...(faces ? { faces } : {}),
    };
  };
  const plan = document.floorPlan as { rooms?: unknown[] } | undefined;
  const floorPlan = plan && Array.isArray(plan.rooms)
    ? { ...plan, rooms: plan.rooms.map(room => {
      if (!room || typeof room !== 'object') return room;
      const item = room as { walls?: unknown; ceiling?: unknown };
      return { ...room, walls: preset('walls', item.walls), ceiling: preset('ceiling', item.ceiling) };
    }) }
    : document.floorPlan;
  const entities = Array.isArray(document.entities) ? document.entities.map((entity: unknown) => {
    const item = entity as { id?: unknown; surface?: unknown } | null;
    if (!item || !item.surface || typeof item.id !== 'string') return entity;
    const use = /^plan-(wall|lintel|partition|pillar)-/.test(item.id) ? 'walls' as const : /^plan-ceiling-/.test(item.id) ? 'ceiling' as const : undefined;
    return use ? { ...item, surface: preset(use, item.surface) } : entity;
  }) : document.entities;
  return { ...document, ...(floorPlan === undefined ? {} : { floorPlan }), ...(entities === undefined ? {} : { entities }), };
}

/**
 * v99 (lots MS-1 and MS-2, docs/78): the floors, walls and ceilings of the rooms take their
 * presets: the finishes of each room of the plan and the slabs, walls, lintels, interior walls,
 * pillars and ceilings it drew change a material left out of their list for the closest one.
 */
function toV99(document: Record<string, unknown>) {
  return { ...presetWallsAndCeilings(presetFloors(document)), schemaVersion: 99 };
}

/** `UPGRADES[n - 5]` takes a document of version n to version n + 1 (from v5 on). */
const UPGRADES = [toV6, toV7, toV8, toV9, toV10, toV11, toV12, toV13, toV14, toV15, toV16, toV17, toV18, toV19, toV20, toV21, toV22, toV23, toV24, toV25, toV26, toV27, toV28, toV29, toV30, toV31, toV32, toV33, toV34, toV35, toV36, toV37, toV38, toV39, toV40, toV41, toV42, toV43, toV44, toV45, toV46, toV47, toV48, toV49, toV50, toV51, toV52, toV53, toV54, toV55, toV56, toV57, toV58, toV59, toV60, toV61, toV62, toV63, toV64, toV65, toV66, toV67, toV68, toV69, toV70, toV71, toV72, toV73, toV74, toV75, toV76, toV77, toV78, toV79, toV80, toV81, toV82, toV83, toV84, toV85, toV86, toV87, toV88, toV89, toV90, toV91, toV92, toV93, toV94, toV95, toV96, toV97, toV98, toV99] as const;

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
 * v43 → v44 adds the robot's modes of a level (ADR 0092).
 * v44 → v45 adds threads of discussion and named blocks to terminal programs (docs/49).
 * v45 → v46 adds the cartoon messenger themes of a terminal session (docs/50).
 * v46 → v47 adds the design resource profile of the level (docs/51).
 * v47 → v48 adds the gestures of R-01 (docs/36 § 12).
 * v48 → v49 adds the sounds of gesture keys (docs/36 § 12.6).
 * v49 → v50 adds ten moods to « Réagir » (docs/36 § 12.8).
 * v50 → v51 adds the eyes channel of gesture keys (docs/36 § 12.9).
 * v51 → v52 adds the palette an author may fix for the level (docs/53 § 7.5 bis).
 * v52 → v53 adds the volume of a gesture key's sound (docs/36 § 12.6).
 * v53 → v54 adds the start of R-01 an animation supposes, for the Studio (docs/39 § 10.3).
 * v54 → v55 adds routes, floor lines for now (docs/54).
 * v55 → v56 adds cables and pipes to routes (docs/55).
 * v59 → v60 adds the physical material of an entity and the dynamics of pushed blocks (docs/56).
 * v60 → v61 adds solid pipes and their collision boxes (docs/55 § 8.3).
 * v61 → v62 takes the shadow-casting sun out of every room: the fill suns carry the ambience (ADR 0137).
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

/** Accepts every supported version and returns the current one (Studio, Lab content, tests). */
export const roomSchema = z.pipe(z.transform(migrateRoom), roomDocumentSchema);

/** Room reader of the Studio (level loader, ADR 0102): any supported version, upgraded. */
export const readRoom = (input: unknown): Room => roomSchema.parse(input);
