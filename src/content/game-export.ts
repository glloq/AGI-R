import { withoutAuthorSource } from './model-source';
import type * as z from 'zod/mini';
import { ungrouped } from './object-groups';
import { type Room } from './room';
import { roomSchema } from './room-migrations';
import { gameTerminals } from './terminals';
import { campaignManifestSchema } from './campaign-manifest';
import { packGame } from './game-package';
import { levelFile } from './level-container';
import type { OpenedLevel } from './level-loader';
import { soundsForPlay } from './sound-export';
import { levelReach, withinReach, type ReachOptions } from './level-reach';
import { DEFAULT_DESIGN_PROFILE } from './resources/profile';

/**
 * « Exporter pour le jeu » (ADR 0097, ADR 0098): the smallest file that plays the same level.
 *
 * 1. Edit-only data: terminal test scenarios and the place and note of dialogue nodes (docs/47 § 19),
 *    the author's note of the objectives, the library folder of animation clips, the groups of
 *    reactions, dialogues and tracks, locked tracks and their names, the LOD lock of a mesh, the
 *    notes the authors left in the level (docs/234), the anchors of a route and whether the Studio steers it round furniture (docs/54), the points of a
 *    tube attached to an object (docs/55 § 8.1).
 * 2. What nothing uses or never runs: a memory, a saved motion, a camera or a clip (not started with
 *    the level) whose id no other part of the level names; a reaction turned off and a track that is
 *    never played (muted, or beside solo tracks), when nothing names them. Ids are read only by name.
 * 3. Names the player never sees (ADR 0098): labels of reactions, memories (but a time shown), motions, clips
 *    and cameras, and of the objects that are neither a control nor something to read and that no
 *    other part names (walls, floors, decor). They become « - »: the schema wants one.
 * 4. The floor plan keeps what the game reads (the rooms' rectangles, for the light of each room, and
 *    their names, for the times of the end table and the score boards); the walls, floors, doors,
 *    pillars and lamps it generated are already objects of the level.
 * 5. Sounds (`sound-export.ts`, lot SO-U12): the variants nothing audible is assigned to, the type
 *    of a point of the Plan sonore, the settings that change nothing in play, the variants' names.
 *
 * Before all that (`level-reach.ts`, docs/157): the rooms, objects, reactions, terminals and traces
 * nobody can ever reach, see or hear, unless the author keeps them (`settings.exportKeep`).
 *
 * Then two passes checked, never assumed: the result, read back by the schema, must give the same
 * room; otherwise the pass is not applied.
 *
 * 6. Values equal to the schema's default: the schema puts them back when the file is read.
 * 7. Float noise of computed values (`0.9000000000000004` → `0.9`): 12 significant digits, a
 *    change below 1e-9 of the value, checked as such.
 *
 * Imported textures and models are already limited to those the room uses (`levelFile`).
 */
export function gameLevel(input: Room, options: ReachOptions = {}) {
  const before = JSON.stringify(input).length;
  const whole = roomSchema.parse(gameTerminals(input));
  const reach = levelReach(whole, options);
  const edited = withoutEditData(withinReach(whole, reach));
  const { room: kept, removed } = withoutUnused(edited);
  const sounds = soundsForPlay(kept);
  const used = roomSchema.parse(withPlanForPlay(withoutHiddenNames(sounds.room)));
  const reference = roomSchema.parse(used);
  // Checked, never assumed: a pass that changes the level read back is not applied.
  const compact = withoutDefaults(roomDocumentOf(roomSchema), used) as Room;
  const defaults = sameJson(roomSchema.parse(compact), reference) ? compact : used;
  const rounded = withoutNoise(defaults) as Room;
  const room = close(roomSchema.parse(rounded), reference) ? rounded : defaults;
  return { room, reach, removed: { ...removed, notes: whole.authorNotes?.length ?? 0, unreached: reach.entities.size, soundMerged: sounds.removed.merged, soundVariants: sounds.removed.variants, soundSettings: sounds.removed.settings, soundFiles: sounds.removed.files }, bytes: { before, after: JSON.stringify(room).length } };
}

/** « 12,1 ko au lieu de 15,9 ko, 1 mémoire et 2 clips inutilisés retirés » (the room text, before its resources). */
export function describeGameLevel(level: ReturnType<typeof gameLevel>) {
  const kb = (bytes: number) => `${(bytes / 1024).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} ko`;
  const names = { unreached: 'objet(s) hors d’atteinte', memories: 'mémoire(s)', motions: 'mouvement(s)', clips: 'clip(s)', cameras: 'caméra(s)', reactions: 'réaction(s) désactivée(s)', tracks: 'piste(s) jamais jouée(s)',
    soundMerged: 'son(s) en double', soundVariants: 'variante(s) sonore(s)', soundSettings: 'réglage(s) de son sans effet', soundFiles: 'fichier(s) sonore(s)', notes: 'note(s) d’auteur' } as const;
  const parts = (Object.keys(names) as (keyof typeof names)[]).filter(key => level.removed[key] > 0).map(key => `${level.removed[key]} ${names[key]}`);
  return `${kb(level.bytes.after)} au lieu de ${kb(level.bytes.before)}${parts.length ? ` ; inutilisés, retirés : ${parts.join(', ')}` : ''}`;
}

function withoutEditData(room: Room): Room {
  const copy = structuredClone(room);
  delete copy.logicSheets;
  delete copy.origin;
  delete copy.identity;
  // The points of conveyor lines: the game reads only the pieces they made (docs/132).
  delete copy.conveyorLines;
  if (copy.settings?.exportKeep) {
    delete copy.settings.exportKeep;
    if (!Object.keys(copy.settings).length) delete copy.settings;
  }
  if (copy.objectives) delete copy.objectives.note;
  // The design resource profile (v47, docs/51) steers the Lab's Resource Monitor, and the caps of
  // the sound player (audio v2, A1): kept when it is not the default one, so the game plays the
  // sounds the atelier showed.
  if (copy.settings?.resources && (copy.settings.resources.target ?? DEFAULT_DESIGN_PROFILE) === DEFAULT_DESIGN_PROFILE) {
    delete copy.settings.resources;
    if (!Object.keys(copy.settings).length) delete copy.settings;
  }
  for (const clip of copy.animations?.clips ?? []) {
    delete clip.folder;
    for (const track of clip.tracks) {
      delete track.group;
      delete track.locked;
      delete track.label;
    }
  }
  // GROUPES-1 (docs/215): the actions already list the objects of their group.
  if (copy.reactions) copy.reactions = copy.objectGroups ? [...ungrouped(copy.reactions)] : copy.reactions;
  delete copy.objectGroups;
  delete copy.authorNotes;
  for (const reaction of copy.reactions ?? []) delete reaction.group;
  // The author's anchors and the avoidance flag of a route (v55, docs/54), and the points of a tube
  // laid on an object (v58, docs/55 § 8.1; the Studio moves them with it): the game reads the points only.
  for (const route of copy.routes ?? []) {
    delete route.anchors;
    delete route.avoid;
    if ('attach' in route) delete route.attach;
  }
  if (copy.routes && !copy.routes.length) delete copy.routes;
  for (const program of copy.terminals ?? []) for (const dialogue of program.dialogues) delete dialogue.group;
  // ZN-1 (docs/166): where the ZIA tab draws the nodes.
  for (const dialogue of copy.dialogues ?? []) for (const node of dialogue.nodes) delete node.at;
  for (const entity of copy.entities) {
    if (!entity.mesh?.lock) continue;
    delete entity.mesh.lock;
    if (!Object.keys(entity.mesh).length) delete entity.mesh;
  }
  return copy;
}

/** The label the schema asks for, where nobody reads it. */
const UNSEEN = '-';

/**
 * Labels only the Lab shows. An object keeps its name when the player can meet it: a control or a
 * mechanism (prompt « E · … », panels, announcements, a terminal's status), something to
 * read, or an object another part of the level names (a terminal may print it).
 */
function withoutHiddenNames(room: Room): Room {
  const named = strings({ ...room, entities: room.entities.map(entity => ({ ...entity, id: undefined, label: undefined })) }, new Set());
  const copy = structuredClone(room);
  for (const entity of copy.entities) {
    if (entity.mechanism === undefined && entity.inspect === undefined && !named.has(entity.id)) entity.label = UNSEEN;
  }
  // The name of a time left on the screen is read over its figures.
  for (const memory of copy.memories ?? []) if (!('hud' in memory) || memory.hud === undefined) memory.label = UNSEEN;
  for (const list of [copy.reactions, copy.motions, copy.animations?.clips, copy.animations?.cameras]) {
    for (const item of list ?? []) item.label = UNSEEN;
  }
  for (const param of (copy.reactions ?? []).flatMap(item => item.params ?? [])) param.label = UNSEEN;
  return copy;
}

/**
 * The floor plan in play: its rooms' rectangles light each room alone (`room-mask.ts`, `levelNeeds`).
 * The game never rebuilds the plan: pillars, lamps, interior walls, ambience and the themes and
 * generated lights of the rooms are already objects and lighting of the level. Where its openings
 * and ducts are stays: the rooms seen through them (`room-sight.ts`) and the light that goes
 * through them (`spills`) are read from there. Without them, the next room had no walls until
 * R-01 stood in the doorway (greg, 2026-12-27).
 */
function withPlanForPlay(room: Room): Room {
  const plan = room.floorPlan;
  if (!plan) return room;
  return {
    ...room,
    floorPlan: {
      version: plan.version, height: plan.height, wall: plan.wall, ...(plan.storeys ? { storeys: plan.storeys } : {}),
      // `storey`, `elevation`, `height` and `raise` give each storey's altitude in play (`storeyElevation`).
      // `light`, `lightLevel` and a glowing ceiling give the room's ambience in play (`roomTint`, LUMIERE-PIECE), `ziaNetwork` and `ziaZones` where ZIA is heard (`runtime/zia.ts`).
      rooms: plan.rooms.map(({ id, label, storey, elevation, height, raise, x, z, width, depth, parts, floor, ceiling, walls, light, lightLevel, mist, fixtures, ziaNetwork, ziaZones }) => ({
        id, label, ...(storey ? { storey } : {}), ...(elevation ? { elevation } : {}), ...(height !== undefined ? { height } : {}), ...(raise ? { raise } : {}),
        x, z, width, depth, parts, floor, ceiling, walls,
        ...(light ? { light } : {}), ...(mist ? { mist } : {}), ...(ziaNetwork !== undefined ? { ziaNetwork } : {}), ...(ziaZones ? { ziaZones } : {}), ...(lightLevel !== undefined ? { lightLevel } : {}), ...(fixtures?.kind === 'glow' ? { fixtures: { kind: 'glow' as const } } : {}),
      })),
      doors: plan.doors.map(({ id, storey, x, z, kind, width, height, auto, sill, pane, view, tint }) => ({ id, ...(storey ? { storey } : {}), x, z, kind, width, height, auto,
        // A window: where its light comes in, and of what colour (docs/259).
        ...(kind === 'window' ? { ...(sill !== undefined ? { sill } : {}), ...(pane ? { pane } : {}), ...(view ? { view } : {}), ...(tint ? { tint } : {}) } : {}) })),
      ducts: plan.ducts.map(({ id, storey, points, elevation, levels, capped, openings }) => ({
        id, ...(storey ? { storey } : {}), points, ...(elevation !== undefined ? { elevation } : {}), ...(levels ? { levels } : {}), ...(capped ? { capped } : {}),
        ...(openings ? { openings: openings.map(({ side, at, face }) => ({ side, at, face })) } : {}),
      })),
      pillars: [], lamps: [], partitions: [], portals: [], stairs: [],
    },
  } as Room;
}

/** Every string of a value (ids are read by name: a name nowhere else is used nowhere). */
function strings(value: unknown, into: Set<string>) {
  if (typeof value === 'string') into.add(value);
  else if (Array.isArray(value)) for (const item of value) strings(item, into);
  else if (value && typeof value === 'object') for (const item of Object.values(value)) strings(item, into);
  return into;
}

const channelOf = (item: object) => ('channel' in item && typeof item.channel === 'string' ? item.channel : undefined);

function withoutUnused(room: Room) {
  type Named = { id: string };
  // Clips and tracks first: a track that never plays names nothing (its clip, camera or motion).
  const unplayed = new Set<Named>();
  for (const clip of room.animations?.clips ?? []) {
    const solo = clip.tracks.some(track => track.solo && track.enabled);
    for (const track of clip.tracks) if (!track.enabled || (solo && !track.solo)) unplayed.add(track);
  }
  const lists = {
    memories: room.memories ?? [],
    motions: room.motions ?? [],
    clips: room.animations?.clips ?? [],
    cameras: room.animations?.cameras ?? [],
    reactions: (room.reactions ?? []).filter(reaction => reaction.enabled === false),
    tracks: [...unplayed],
  };
  const off = new Set<Named>([...lists.reactions, ...lists.tracks]);
  const without = <T extends Named>(items: readonly T[] | undefined) => items?.filter(item => !off.has(item));
  // Roots: the level without these lists and what never runs, plus the clips that start with the level.
  const roots = { ...room, memories: undefined, motions: undefined, animations: undefined, reactions: without(room.reactions) };
  const kept = new Set<Named>(lists.clips.filter(clip => clip.autoplay));
  const candidates: Named[] = [...lists.memories, ...lists.motions, ...lists.clips, ...lists.cameras, ...lists.reactions, ...lists.tracks];
  const played = (clip: Named) => ({ ...clip, id: undefined, tracks: without((clip as { tracks?: Named[] }).tracks) });
  for (;;) {
    const named = strings([...kept].map(item => (lists.clips as Named[]).includes(item) ? played(item) : off.has(item) ? undefined : { ...item, id: undefined }), strings(roots, new Set()));
    // A signal track is read by its channel name (`animation-value`, `animation-state`), not its id.
    const next = candidates.filter(item => !kept.has(item) && (named.has(item.id) || channelOf(item) !== undefined && named.has(channelOf(item)!)));
    if (!next.length) break;
    for (const item of next) kept.add(item);
  }
  const keep = <T extends Named>(items: readonly T[]) => items.filter(item => kept.has(item));
  const drop = <T extends Named>(items: readonly T[]) => items.filter(item => !off.has(item) || kept.has(item));
  const count = (items: readonly Named[]) => items.length - keep(items).length;
  const removed = {
    memories: count(lists.memories), motions: count(lists.motions), clips: count(lists.clips),
    cameras: count(lists.cameras), reactions: count(lists.reactions), tracks: count(lists.tracks),
  };
  const copy: Room = { ...room };
  if (room.memories) copy.memories = keep(room.memories);
  if (room.motions) copy.motions = keep(room.motions);
  if (room.reactions) copy.reactions = drop(room.reactions);
  if (room.animations) {
    copy.animations = {
      ...room.animations,
      clips: keep(room.animations.clips).map(clip => ({ ...clip, tracks: drop(clip.tracks) })),
      cameras: keep(room.animations.cameras),
    };
  }
  return { room: copy, removed };
}

// ---- Defaults -------------------------------------------------------------------------------------

type Def = { type: string; [key: string]: unknown };
const defOf = (schema: unknown) => (schema as { _zod: { def: Def } })._zod.def;
const OMIT = Symbol('omit');

/** The document schema behind the migration step of `roomSchema`. */
function roomDocumentOf(schema: z.ZodMiniType): z.ZodMiniType {
  const def = defOf(schema);
  return (def.type === 'pipe' && defOf(def.in).type === 'transform' ? def.out : schema) as z.ZodMiniType;
}

const sameJson = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Numbers to 12 significant digits: the float noise of computed positions goes. */
function withoutNoise(value: unknown): unknown {
  if (typeof value === 'number') return Number.isInteger(value) ? value : Number(value.toPrecision(12));
  if (Array.isArray(value)) return value.map(withoutNoise);
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, withoutNoise(item)]));
  return value;
}

/** Same shape and same values, numbers within 1e-9 of each other (relative above 1). */
function close(a: unknown, b: unknown): boolean {
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b));
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((item, index) => close(item, b[index]));
  if (a && b && typeof a === 'object' && typeof b === 'object' && !Array.isArray(a) && !Array.isArray(b)) {
    const keys = Object.keys(a).filter(key => (a as Record<string, unknown>)[key] !== undefined);
    const other = Object.keys(b).filter(key => (b as Record<string, unknown>)[key] !== undefined);
    return keys.length === other.length && keys.every(key => close((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key]));
  }
  return a === b;
}

/**
 * The value without the fields whose value is the schema's default (and so filled again when read).
 * Unions follow the option the parser takes: the first that accepts the value.
 */
function withoutDefaults(schema: unknown, value: unknown): unknown {
  const def = defOf(schema);
  switch (def.type) {
    case 'default':
    case 'prefault':
      return sameJson(value, def.defaultValue) ? OMIT : withoutDefaults(def.innerType, value);
    case 'optional':
    case 'nullable':
    case 'readonly':
    case 'nonoptional':
    case 'catch':
      return value === undefined ? value : withoutDefaults(def.innerType, value);
    case 'pipe':
      return withoutDefaults(defOf(def.in).type === 'transform' ? def.out : def.in, value);
    case 'lazy':
      return withoutDefaults((def.getter as () => unknown)(), value);
    case 'object': {
      if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
      const shape = def.shape as Record<string, unknown>;
      const out: Record<string, unknown> = {};
      for (const [key, item] of Object.entries(value)) {
        if (item === undefined) continue;
        const field = shape[key];
        const kept = field ? withoutDefaults(field, item) : item;
        if (kept !== OMIT) out[key] = kept;
      }
      return out;
    }
    case 'array':
      return Array.isArray(value) ? value.map(item => keepItem(withoutDefaults(def.element, item), item)) : value;
    case 'tuple':
      return Array.isArray(value) ? value.map((item, index) => keepItem(withoutDefaults((def.items as unknown[])[index], item), item)) : value;
    case 'record':
      if (!value || typeof value !== 'object') return value;
      return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, keepItem(withoutDefaults(def.valueType, item), item)]));
    case 'union': {
      const option = (def.options as unknown[]).find(candidate => accepts(candidate, value));
      return option ? withoutDefaults(option, value) : value;
    }
    default:
      return value;
  }
}

/** An item of a list or a tuple keeps its place even when it equals a default. */
const keepItem = (stripped: unknown, item: unknown) => (stripped === OMIT ? item : stripped);

/** Whether a schema accepts a value, as the union's parser asks each option in turn. */
function accepts(schema: unknown, value: unknown) {
  const result = (schema as z.ZodMiniType)['~standard'].validate(value);
  return !(result instanceof Promise) && !result.issues;
}

/** The imported textures and models a level's file carries. */
type LevelResources = Pick<OpenedLevel, 'images' | 'models'>;

/**
 * « Exporter le jeu » (lot G3, ADR 0103): every room of a campaign compiled for the game
 * (`gameLevel`), then written as a package (manifest and one file per level). The rooms are read
 * with migrations first: the Studio may hold older documents, the package holds the current version.
 */
export function gamePackageOf(rooms: readonly unknown[], campaign: unknown, resources: (id: string) => LevelResources | undefined = () => undefined, shipped?: (id: string) => boolean) {
  const manifest = campaignManifestSchema.parse(campaign);
  return packGame(manifest, rooms.map(input => {
    const room = roomSchema.parse(input);
    const { room: compiled } = gameLevel(room, { arrivals: arrivalsOf(manifest, room.id) });
    const carried = resources(room.id);
    const content = carried && levelFile(compiled, carried.images, carried.models.map(model => ({ ...model, bytes: withoutAuthorSource(model.bytes) })), shipped).content;
    return { room: compiled, ...(content instanceof Uint8Array ? { file: { name: `${room.id}.agir`, bytes: content } } : {}) };
  }));
}

/** Where the exits of the other levels bring R-01 in this one. */
export const arrivalsOf = (campaign: { readonly routes: readonly { readonly to: string; readonly spawn: readonly [number, number, number] }[] }, id: string) =>
  campaign.routes.filter(route => route.to === id).map(route => route.spawn);
