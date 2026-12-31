import { RoomSight } from '../room-sight';
import { hasRoomSight } from '../room-sight-rule';
import { audioCost } from './audio-cost';
import { fullLook, GRAPHICS_PROFILES, pointShadowSide, shadowMapBytes, type GraphicsProfile } from '../../core/graphics-profiles';
import { compileLevel } from '../level-manifest';
import { LIGHT_BUDGET } from '../light-budget';
import { planRoomGroups } from '../room-groups';
import { planSegments, roomAtPoint, roomRects } from '../floor-plan';
import { animatedEntities } from '../animation/validate';
import { darkRoom } from '../engine-settings';
import { inkAssembly, outlined } from '../mesh-config';
import { fixedPosters, staticEntity } from '../static-entity';
import { unseenVolume } from '../unseen-volumes';
import type { Entity, Room } from '../room';
import {
  designBudget, designProfileOf, metricDefinition, METRICS, RESOURCE_BUDGETS_VERSION, RUNTIME_PROFILE,
  type DesignProfile, type MetricId,
} from './budgets';
import { metricUsage, summarize, usageState, type Contributor, type ElementFamily, type Metric, type Provenance, type UsageSummary } from './metrics';
import { DRAWN_IN_PLAY, meanView, type Seen } from './one-view';
import { EMPTY_ENTITY_CENSUS, type EntityCensus, type SceneCensus } from './census';

/**
 * Static analysis of a level (docs/51 § 6): what it costs by room, by scenario and by element,
 * from its validated data (the level manifest), the scene census of the real view and the export
 * estimate. Pure: no DOM, no rendering, no clock. The same inputs always give the same report.
 */

type LevelData = Pick<Room, 'id' | 'entities' | 'links' | 'lighting' | 'settings' | 'floorPlan' | 'animations'>;

export interface ExportDependency {
  readonly id: string;
  readonly label: string;
  readonly kind: 'texture' | 'model';
  /** Bytes as stored (already compressed images, GLB); null: not readable here. */
  readonly bytes: number | null;
}

/** What the export of the level weighs, measured when it is built or estimated before. */
export interface ExportInfo {
  /** Bytes of the room « pour le jeu » (UTF-8 JSON). */
  readonly jsonBytes: number;
  /** The same compressed with gzip, when the browser could measure it. */
  readonly gzipBytes?: number;
  readonly dependencies: readonly ExportDependency[];
  readonly provenance: Provenance;
}

export interface AnalysisInput {
  readonly room: LevelData;
  /** Defaults to the level's own (`settings.resources.target`, Low Spec when absent). */
  readonly profile?: DesignProfile;
  readonly census?: SceneCensus;
  readonly exportInfo?: ExportInfo;
  /** By room, how many times more triangles the game draws than the edit view (`playRatios`). */
  readonly drawnInPlay?: ReadonlyMap<string, number>;
}

/** Triangles of a picture of each room without R-01 (the same in both), for a census of the edit view or of the game. */
export function viewTriangles({ room, census }: Required<Pick<AnalysisInput, 'room' | 'census'>>): Map<string, number> {
  const same: ReadonlyMap<string, number> = new Map((room.floorPlan?.rooms ?? [{ id: 'room' }]).map(item => [item.id, 1]));
  const robot = census.global.find(item => item.id === 'robot')?.triangles ?? 0;
  return new Map(analyzeLevel({ room, census, drawnInPlay: same }).rooms.map(item => [item.id, (item.metrics.find(entry => entry.id === 'gpu.triangles')?.value ?? robot) - robot]));
}

/** What the game draws of each room against the edit view of the same level. */
export function playRatios(edit: ReadonlyMap<string, number>, play: ReadonlyMap<string, number>): Map<string, number> {
  return new Map([...edit].flatMap(([id, drawn]) => (drawn > 0 && play.get(id) ? [[id, play.get(id)! / drawn] as const] : [])));
}

export interface ScopeReport {
  /** Room id of the floor plan, `level` or `global`. */
  readonly id: string;
  readonly label: string;
  readonly kind: 'level' | 'room' | 'global';
  /** Rooms active together in this scope (the room and those seen through its openings). */
  readonly rooms: readonly string[];
  readonly metrics: readonly Metric[];
  readonly summary: UsageSummary;
}

export type AdviceKind = 'info' | 'safe' | 'review' | 'forbidden';
export const adviceLabels: Readonly<Record<AdviceKind, string>> = {
  info: 'Information', safe: 'Applicable sans risque identifié', review: 'À valider (visuel ou fonctionnel)', forbidden: 'Interdit : élément d’énigme',
};

/** A non-destructive optimisation applied through the editor (one undo step). */
export type OptimizationAction = { readonly type: 'light-shadow-off'; readonly entity: string };

export interface Recommendation {
  readonly element: string;
  readonly label: string;
  readonly family: ElementFamily;
  readonly metric: MetricId;
  readonly text: string;
  readonly kind: AdviceKind;
  readonly action?: OptimizationAction;
  /** Estimated change of the metric if the action is applied (in its unit). */
  readonly gain?: number;
}

export interface ElementRow {
  readonly id: string;
  readonly label: string;
  readonly family: ElementFamily;
  /** Rooms of the floor plan (empty: global resource). */
  readonly rooms: readonly string[];
  readonly values: Readonly<Partial<Record<MetricId, number>>>;
  /** It uses a geometry or texture other elements use too. */
  readonly shared: boolean;
  /** It carries what a puzzle needs (manifest `critical`, clue spot, optics, lasers, photo, terminals). */
  readonly critical: boolean;
  /** Its part of a metric is a model (`estimated`), not a count. */
  readonly estimated: boolean;
}

export interface ResourceAlert {
  readonly severity: 'warning' | 'info';
  readonly text: string;
  readonly metric?: MetricId;
  readonly entity?: string;
}

export interface ResourceReport {
  readonly profile: DesignProfile;
  readonly budgetsVersion: number;
  /** Fingerprint of the level data (manifest source): a stored report is stale when it changes. */
  readonly source: string;
  /** Worst scenario for active metrics, whole level for resident and exported ones. */
  readonly level: ScopeReport;
  /** One per room of the floor plan (its scenario), or one « Salle » without a plan. */
  readonly rooms: readonly ScopeReport[];
  /** Rooms seen through the openings of each room. */
  readonly neighbours: Readonly<Record<string, readonly string[]>>;
  /** Room whose scenario costs the most. */
  readonly worst?: string;
  readonly hasPlan: boolean;
  readonly elements: readonly ElementRow[];
  readonly alerts: readonly ResourceAlert[];
  readonly recommendations: readonly Recommendation[];
}

/** Mechanisms whose body moves (manifest MOVING) and grippable things. */
const MOVING = new Set(['door', 'slider', 'elevator', 'push-block', 'articulated']);
/** Mechanisms checked at every tick of the simulation (sensors, timers, moving parts, beams). */
const CONTINUOUS = new Set(['light-sensor', 'facing-sensor', 'security-camera', 'zone', 'plate', 'weight-plate', 'receiver', 'projector',
  'conveyor', 'signal-timer', 'tick-delay', 'timed-button', 'elevator', 'photo-reader', 'photo-matrix', 'photo-projector', 'sequence', 'push-block', 'part-source', 'part-station', 'part-merge', 'part-arm', 'part-stock', 'part-exit']);
const OPTICS = new Set(['mirror', 'lens', 'splitter', 'prism', 'optical-filter', 'aperture']);
/** Never reduced by a recommendation: what the player reads or a beam follows. */
const CRITICAL_TYPES = new Set([...OPTICS, 'projector', 'receiver', 'photo-clue', 'photo-reader', 'photo-matrix', 'photo-projector',
  'decal', 'light-sensor', 'terminal', 'ai-console', 'exit', 'facing-sensor']);
/** Raycasts per simulation tick, estimated (docs/51 § 6.4). */
const RAYS: Readonly<Record<string, number>> = { projector: 8, 'facing-sensor': 1, 'security-camera': 2, 'photo-reader': 1 };
const ROBOT_RAYS = 4;
const MIB = 1024 * 1024;

/** Additive parts of an entity in the active metrics of a scope. */
interface Share {
  lights: number; fixed: number; decorative: number; gameplay: number; animations: number; skeletal: number;
  bodies: number; raycasts: number; continuous: number; lightSensors: number;
}
const ZERO: Share = { lights: 0, fixed: 0, decorative: 0, gameplay: 0, animations: 0, skeletal: 0, bodies: 0, raycasts: 0, continuous: 0, lightSensors: 0 };
const SHARE_METRIC: Readonly<Record<Exclude<keyof Share, 'lightSensors'>, MetricId>> = {
  lights: 'gpu.lights', fixed: 'gpu.fixed-lights', decorative: 'gpu.decorative-shadows', gameplay: 'gpu.gameplay-shadows',
  animations: 'cpu.animations', skeletal: 'cpu.skeletal', bodies: 'cpu.bodies', raycasts: 'cpu.raycasts', continuous: 'cpu.continuous',
};

export function familyOf(entity: Entity): ElementFamily {
  const type = entity.mechanism?.type;
  if (type === 'light') return 'light';
  if (type === 'projector' || type === 'receiver') return 'laser';
  if (type && OPTICS.has(type)) return 'optics';
  if (type === 'security-camera') return 'camera';
  if (type === 'photo-projector') return 'projector';
  if (type === 'terminal' || type === 'ai-console') return 'terminal';
  if (type === 'conveyor' || type?.startsWith('part-')) return 'conveyor';
  if (type === 'speaker') return 'audio';
  if (entity.importedModel) return 'model';
  if (type && MOVING.has(type)) return 'body';
  if (entity.structure) return 'structure';
  if (type && type !== 'item' && type !== 'decal') return 'logic';
  return 'mesh';
}

function shareOf(entity: Entity, runtime: GraphicsProfile, animated: ReadonlySet<string>): Share {
  const share = { ...ZERO };
  const mechanism = entity.mechanism;
  const type = mechanism?.type;
  if (mechanism?.type === 'light') {
    // The planner of light-budget.ts: a point lamp without a shadow is lit at the vertices in every
    // profile (LUMIERE-3, docs/170), a spot without one in Éco only; a spot with a shadow is the
    // clue (gameplay).
    if (mechanism.shadows || (fullLook(runtime) && mechanism.kind !== 'point')) share.lights = 1;
    else share.fixed = 1;
    if (mechanism.shadows && mechanism.kind === 'spot') share.gameplay = 1;
    if (mechanism.shadows && mechanism.kind === 'point') share.decorative = 1;
  }
  if (mechanism?.type === 'capsule' && mechanism.light) share.fixed = 1;
  if (animated.has(entity.id) || type === 'conveyor' || type === 'part-station' || type === 'part-arm') share.animations = 1;
  if (type === 'articulated' && entity.importedModel) share.skeletal = 1;
  if ((type && MOVING.has(type)) || entity.grippable || type === 'item') share.bodies = 1;
  if (type && CONTINUOUS.has(type)) share.continuous = 1;
  if (type) share.raycasts = RAYS[type] ?? 0;
  if (type === 'light-sensor') share.lightSensors = 1;
  return share;
}

/** The ground an entity covers, whatever way it is turned. */
const footprint = ({ position, size }: Entity) => ({ x: position[0], z: position[2], radius: Math.hypot(size[0], size[2]) / 2 });

/** Rooms a wall faces, as room-groups.ts finds them (the rooms just outside its side faces). */
function facedRooms(plan: NonNullable<Room['floorPlan']>, entity: Entity) {
  const [x, y, z] = entity.position;
  const [w, , d] = entity.size;
  const points = [[x, z - d / 2 - 0.02], [x, z + d / 2 + 0.02], [x - w / 2 - 0.02, z], [x + w / 2 + 0.02, z]] as const;
  return [...new Set(points.flatMap(([px, pz]) => roomAtPoint(plan, px, y, pz)?.id ?? []))];
}

/** Rooms of each entity (planRoomGroups, shared walls to every room they face); none: global. */
function membership(room: LevelData) {
  const rooms = new Map<string, string[]>();
  const grouped = planRoomGroups(room);
  const plan = room.floorPlan;
  if (!grouped || !plan) return { rooms, groups: undefined };
  for (const group of grouped.groups) for (const id of group.members) rooms.set(id, [group.id]);
  const byId = new Map(room.entities.map(entity => [entity.id, entity]));
  for (const id of grouped.shared) {
    const entity = byId.get(id);
    if (entity) rooms.set(id, facedRooms(plan, entity));
  }
  return { rooms, groups: grouped.groups };
}

/** Rooms seen from each room through an opening (doors, passages, arches, low passages). */
export function roomNeighbours(plan: NonNullable<Room['floorPlan']>): Record<string, string[]> {
  const found: Record<string, Set<string>> = Object.fromEntries(plan.rooms.map(item => [item.id, new Set<string>()]));
  for (const segment of planSegments(plan)) {
    if (segment.kind !== 'door' || !segment.before || !segment.after || segment.before === segment.after) continue;
    found[segment.before.id]?.add(segment.after.id);
    found[segment.after.id]?.add(segment.before.id);
  }
  return Object.fromEntries(Object.entries(found).map(([id, set]) => [id, [...set].sort()]));
}

function sumShares(items: readonly Share[]): Share {
  const total = { ...ZERO };
  for (const item of items) for (const key of Object.keys(total) as (keyof Share)[]) total[key] += item[key];
  return total;
}

/** Side of the shadow map of the robot's head lamp, the same in every profile (rendering/view.ts). */
const LAMP_SHADOW_SIDE = 512;

/**
 * Memory of the shadow maps at the worst moment of a lighting plan: the maps of spots, sun and
 * projections at the profile size, the head lamp at its own, and for each point light a cube of
 * six faces of half that side. Depth and colour attachment both counted (shadowMapBytes).
 */
export function worstShadowBytes(plan: { readonly shadowMaps: number; readonly shadowViews: number; readonly lampShadow: boolean; readonly worstShadowMaps: number }, map: number) {
  const points = (plan.shadowViews - plan.shadowMaps) / 5;
  const lamp = plan.lampShadow ? 1 : 0;
  const flat = Math.max(0, plan.worstShadowMaps - points - lamp);
  return flat * shadowMapBytes(map) + points * shadowMapBytes(pointShadowSide(map), true) + lamp * shadowMapBytes(LAMP_SHADOW_SIDE);
}

/** The analysis of a level; see `AnalysisInput`. */
export function analyzeLevel(input: AnalysisInput): ResourceReport {
  const { room, census } = input;
  const profile = input.profile ?? designProfileOf(room.settings);
  const runtime = RUNTIME_PROFILE[profile];
  const manifest = compileLevel(room);
  const plan = manifest.lighting.profiles[runtime];
  const animated = animatedEntities(room);
  const { rooms: owners, groups } = membership(room);
  const neighbours = room.floorPlan && groups ? roomNeighbours(room.floorPlan) : {};
  const sight = room.floorPlan && groups && hasRoomSight(room) ? new RoomSight({ floorPlan: room.floorPlan, entities: room.entities }) : undefined;
  const linked = new Set(room.links.flatMap(link => [link.from, link.to]));
  const critical = new Set([...manifest.critical, ...room.entities
    .filter(entity => entity.mechanism && CRITICAL_TYPES.has(entity.mechanism.type))
    .map(entity => entity.id)]);
  if (manifest.lighting.clue) critical.add(manifest.lighting.clue);

  const shares = new Map(room.entities.map(entity => [entity.id, shareOf(entity, runtime, animated)]));
  /** What the game draws: neither the volumes nor the blocks only the editor shows. */
  const shown = new Set(room.entities.filter(entity => !unseenVolume(entity) && !entity.backstage && !entity.mesh?.hidden).map(entity => entity.id));
  /** Props the game merges into static batches (the manifest's rule). */
  const posters = fixedPosters(room);
  const mergedStatics = new Set(room.entities.filter(entity => (staticEntity(entity) || posters.has(entity.id)) && !animated.has(entity.id)).map(entity => entity.id));
  const forcedLampShadow = room.settings?.engine?.lampShadow === 'required' && !darkRoom(room.lighting);
  const globalShare: Share = { ...ZERO, lights: 1, decorative: forcedLampShadow ? 1 : 0, raycasts: ROBOT_RAYS };
  const globalIds = room.entities.filter(entity => !owners.get(entity.id)?.length).map(entity => entity.id);
  const entityCensus = (id: string): EntityCensus | undefined => census?.entities.get(id);
  // Geometries and textures used by more than one entity (or the robot): shared.
  const users = new Map<string, number>();
  for (const item of [...(census?.entities.values() ?? []), ...(census?.global ?? [])]) {
    for (const key of new Set([...item.geometries, ...item.textures])) users.set(key, (users.get(key) ?? 0) + 1);
  }
  const byId = new Map(room.entities.map(entity => [entity.id, entity]));
  const contributor = (id: string, value: number, extra?: Partial<Contributor>): Contributor => {
    const entity = byId.get(id);
    const rooms = owners.get(id);
    return { id, label: entity?.label ?? id, family: entity ? familyOf(entity) : 'engine', value, ...(rooms?.length ? { rooms } : {}), ...extra };
  };

  /** Active metrics of a set of entities (the scenario of a room, or the whole level). */
  function activeMetrics(members: readonly string[], together?: readonly string[], middle?: readonly [number, number], ratio = 1): Metric[] {
    const drawn = members.filter(id => shown.has(id));
    const memberShares = members.map(id => shares.get(id)!);
    const total = sumShares([...memberShares, globalShare]);
    // Like the planner (light-budget.ts): the lamps beyond the dynamic budget of the profile are
    // lit by the fixed path, never more per pixel than the profile computes (ADR 0149).
    const dynamic = GRAPHICS_PROFILES[runtime].dynamic;
    if (total.lights > dynamic) {
      total.fixed += total.lights - dynamic;
      total.lights = dynamic;
    }
    const lightsInScope = total.lights + total.fixed;
    total.raycasts += total.lightSensors * (lightsInScope + 1);
    const metrics: Metric[] = (Object.keys(SHARE_METRIC) as (keyof typeof SHARE_METRIC)[]).map(key => {
      const id = SHARE_METRIC[key];
      const contributors: Contributor[] = members.flatMap(member => {
        const share = shares.get(member)!;
        const value = key === 'raycasts' ? share.raycasts + share.lightSensors * (lightsInScope + 1) : share[key];
        return value ? [contributor(member, value, key === 'raycasts' ? { estimated: true } : {})] : [];
      });
      if (globalShare[key]) contributors.push({ id: 'robot', label: key === 'decorative' ? 'Ombre imposée de la lampe du robot' : key === 'lights' ? 'Lampe du robot' : 'Robot (sol, caméra, visée)', family: 'robot', value: globalShare[key], ...(key === 'raycasts' ? { estimated: true } : {}) });
      return metric(id, total[key], key === 'raycasts' ? 'estimated' : 'calculated', contributors);
    });
    metrics.push(metric('gpu.objects', drawn.length, 'calculated', drawn.map(id => contributor(id, 1))));
    // Scene census: triangles and draw calls add up per instance; materials and textures once.
    if (!census) {
      for (const id of ['gpu.triangles', 'gpu.draw-calls', 'gpu.materials', 'gpu.textures'] as const) metrics.push(metric(id, null, 'unknown', [], 'Recensement de la scène indisponible (aucune vue ouverte).'));
      return metrics;
    }
    const items: { id: string; label: string; family: ElementFamily; census: EntityCensus; rooms?: readonly string[]; at?: Seen['at'] }[] = [
      ...drawn.flatMap(id => {
        const found = entityCensus(id);
        return found ? [{ id, label: byId.get(id)?.label ?? id, family: familyOf(byId.get(id)!), census: found, rooms: owners.get(id) ?? [], at: footprint(byId.get(id)!) }] : [];
      }),
      // The merged decor of the rooms out of sight is not drawn (docs/162).
      ...census.global.filter(({ zones }) => zones === undefined || !together?.length || zones.some(zone => together.includes(room.floorPlan?.rooms[zone]?.id ?? ''))).map(item => ({ id: item.id, label: item.label, family: (item.id === 'robot' ? 'robot' : item.id.startsWith('routes:') ? 'route' : 'engine') as ElementFamily, census: item, at: item.at })),
    ];
    const missing = census.perEntity ? [] : members.filter(id => !entityCensus(id));
    const note = missing.length ? `Vue de jeu : ${missing.length} objet(s) fusionné(s) dans le décor, comptés dans « Décor fusionné ».` : undefined;
    const list = (pick: (item: EntityCensus) => number, estimated = false) => items.flatMap(item => {
      const value = pick(item.census);
      return value ? [{ id: item.id, label: item.label, family: item.family, value, ...(item.rooms?.length ? { rooms: item.rooms } : {}), ...(estimated ? { estimated } : {}),
        ...(item.census.geometries.some(key => (users.get(key) ?? 0) > 1) ? { shared: true } : {}) }] : [];
    });
    const unique = (pick: (item: EntityCensus) => readonly string[]) => new Set(items.flatMap(item => pick(item.census)));
    const owned = (pick: (item: EntityCensus) => readonly string[], all: ReadonlySet<string>) => items.flatMap(item => {
      const keys = pick(item.census).filter(key => all.has(key));
      return keys.length ? [{ id: item.id, label: item.label, family: item.family, value: keys.length, ...(item.rooms?.length ? { rooms: item.rooms } : {}) }] : [];
    });
    const materials = unique(item => item.materials);
    const textures = unique(item => item.textures);
    // Draw calls: the edit view draws each static prop alone, the game merges them into batches
    // by material (view.ts): counted here as one call per distinct material of the static props,
    // so that editing and playing give the same estimate. Props at a free angle are merged per
    // assembly, which keeps its own outline (lot DESSINS-1): their materials count once for each.
    const merged = census.perEntity ? items.filter(item => mergedStatics.has(item.id)) : [];
    const batches = new Set(merged.flatMap(item => {
      const entity = byId.get(item.id)!;
      const group = entity.angle && outlined(entity) ? `${inkAssembly(entity, byId)}|` : '';
      return item.census.materials.map(material => group + material);
    })).size;
    const calls = list(item => item.meshes, true).filter(item => !mergedStatics.has(item.id) || !census.perEntity);
    if (batches) calls.push({ id: 'engine:static-batches', label: `Décor statique fusionné (${merged.length} objets, ${batches} lots)`, family: 'engine', value: batches, estimated: true });
    const robot = items.find(item => item.id === 'robot')?.census.triangles ?? 0;
    const decor = items.filter(item => item.id !== 'robot');
    const inView = middle ? meanView(middle, decor.map(item => ({ at: item.at, cost: item.census.triangles }))) : decor.reduce((acc, item) => acc + item.census.triangles, 0);
    metrics.push(
      metric('gpu.triangles', Math.round(inView * ratio) + robot, 'estimated', list(item => item.triangles), note),
      metric('gpu.draw-calls', calls.reduce((acc, item) => acc + item.value, 0), 'estimated', calls, note),
      metric('gpu.materials', materials.size, 'calculated', owned(item => item.materials, materials), note),
      metric('gpu.textures', textures.size, 'calculated', owned(item => item.textures, textures), note),
    );
    return metrics;
  }

  function metric(id: MetricId, value: number | null, provenance: Provenance, contributors: readonly Contributor[], note?: string): Metric {
    const budget = designBudget(id, profile);
    const { contract: contracts, empty } = metricDefinition(id);
    const contract = contracts?.[runtime];
    return {
      id, value, provenance, contributors: [...contributors].sort((a, b) => b.value - a.value),
      ...(budget !== undefined ? { budget, ...(empty ? { empty } : {}) } : {}), ...(contract !== undefined ? { contract } : {}), ...(note ? { note } : {}),
    };
  }

  // Level metrics: what is resident or exported, whatever the room.
  const levelMetrics: Metric[] = [];
  if (census) {
    const geometryKeys = new Set([...census.entities.values(), ...census.global].flatMap(item => item.geometries));
    const textureKeys = new Set([...census.entities.values(), ...census.global].flatMap(item => item.textures));
    let residentTriangles = 0;
    let geometryBytes = 0;
    for (const key of geometryKeys) {
      const found = census.geometries.get(key);
      residentTriangles += found?.triangles ?? 0;
      geometryBytes += found?.bytes ?? 0;
    }
    let textureBytes = 0;
    for (const key of textureKeys) textureBytes += census.textures.get(key)?.bytes ?? 0;
    // Exclusive parts by entity (a shared resource is listed once, as shared).
    const exclusive = (pick: (item: EntityCensus) => readonly string[], size: (key: string) => number, unit: number) => [...census.entities.entries()].flatMap(([id, item]) => {
      const keys = pick(item);
      const own = keys.filter(key => (users.get(key) ?? 0) <= 1).reduce((acc, key) => acc + size(key), 0);
      const shared = keys.some(key => (users.get(key) ?? 0) > 1);
      return own || shared ? [contributor(id, own / unit, shared ? { shared } : {})] : [];
    });
    const sharedResources = (pick: (item: EntityCensus) => readonly string[], size: (key: string) => number, unit: number, family: ElementFamily, label: (key: string) => string) =>
      [...new Set([...census.entities.values()].flatMap(pick))].filter(key => (users.get(key) ?? 0) > 1)
        .map(key => ({ id: key, label: `${label(key)} (partagée par ${users.get(key)})`, family, value: size(key) / unit, shared: true }) satisfies Contributor);
    const geometrySize = (key: string) => census.geometries.get(key)?.bytes ?? 0;
    const textureSize = (key: string) => census.textures.get(key)?.bytes ?? 0;
    const shadowBytes = worstShadowBytes(plan, LIGHT_BUDGET[runtime].map);
    levelMetrics.push(
      metric('gpu.triangles-resident', residentTriangles, 'calculated', [
        ...exclusive(item => item.geometries, key => census.geometries.get(key)?.triangles ?? 0, 1),
        ...sharedResources(item => item.geometries, key => census.geometries.get(key)?.triangles ?? 0, 1, 'mesh', () => 'Géométrie'),
      ]),
      metric('memory.textures', textureBytes / MIB, 'estimated', [
        ...exclusive(item => item.textures, textureSize, MIB),
        ...sharedResources(item => item.textures, textureSize, MIB, 'texture', key => census.textures.get(key)?.label || 'Texture'),
      ]),
      metric('memory.geometry', geometryBytes / MIB, 'calculated', [
        ...exclusive(item => item.geometries, geometrySize, MIB),
        ...sharedResources(item => item.geometries, geometrySize, MIB, 'mesh', () => 'Géométrie'),
      ]),
      metric('memory.shadow-maps', shadowBytes / MIB, 'estimated', [{ id: 'engine:shadows', label: `${plan.worstShadowMaps} carte(s) ${LIGHT_BUDGET[runtime].map}²`, family: 'engine', value: shadowBytes / MIB, estimated: true }]),
      metric('memory.gpu', (textureBytes + geometryBytes + shadowBytes) / MIB, 'estimated', [
        { id: 'engine:textures', label: 'Textures uniques', family: 'texture', value: textureBytes / MIB },
        { id: 'engine:geometry', label: 'Géométries uniques', family: 'mesh', value: geometryBytes / MIB },
        { id: 'engine:shadows', label: 'Cartes d’ombre au pire cas', family: 'engine', value: shadowBytes / MIB, estimated: true },
      ]),
    );
  } else {
    for (const id of ['gpu.triangles-resident', 'memory.textures', 'memory.geometry', 'memory.gpu'] as const) {
      levelMetrics.push(metric(id, null, 'unknown', [], 'Recensement de la scène indisponible.'));
    }
    const shadowBytes = worstShadowBytes(plan, LIGHT_BUDGET[runtime].map);
    levelMetrics.push(metric('memory.shadow-maps', shadowBytes / MIB, 'estimated', []));
  }
  const audio = audioCost(room);
  const count = (type: string) => room.entities.filter(entity => entity.mechanism?.type === type);
  const targets = [
    ...(manifest.lighting.projector ? [{ id: 'engine:projection', label: 'Créneaux de projection du robot', family: 'projector' as const, value: 3 }] : []),
    ...[...count('photo-projector'), ...count('ai-console'), ...count('security-camera')].map(entity => contributor(entity.id, 1)),
  ];
  levelMetrics.push(
    metric('gpu.shadow-maps', plan.worstShadowMaps, 'calculated', [{ id: 'engine:shadows', label: `Plan d’éclairage (${runtime})`, family: 'engine', value: plan.worstShadowMaps }]),
    metric('gpu.render-targets', targets.reduce((acc, item) => acc + item.value, 0), 'estimated', targets),
    metric('level.objects', room.entities.length, 'calculated', []),
    metric('cpu.links', room.links.length, 'calculated', []),
    metric('cpu.chain', manifest.dependencies.depth, 'calculated', []),
    metric('export.audio-recipes', audio.recipes, 'calculated', []),
    metric('export.audio-size', audio.kib, 'calculated', []),
    metric('export.audio', count('speaker').length, 'calculated', count('speaker').map(entity => contributor(entity.id, 1))),
  );
  // Export: measured when the export dialog computed it, else the room's JSON (an upper bound).
  const info = input.exportInfo;
  const json = info?.jsonBytes ?? new TextEncoder().encode(JSON.stringify(room)).length;
  const deps = info?.dependencies ?? [];
  const unknownDeps = deps.filter(item => item.bytes === null).length;
  const roomBytes = info?.gzipBytes ?? json;
  const exportContributors: Contributor[] = [
    { id: 'export:room', label: info?.gzipBytes !== undefined ? 'Niveau pour le jeu (gzip)' : 'Niveau JSON (non compressée, majorant)', family: 'export', value: roomBytes / 1e6, ...(info?.gzipBytes === undefined ? { estimated: true } : {}) },
    ...deps.flatMap(item => item.bytes === null ? [] : [{ id: `${item.kind}:${item.id}`, label: item.label, family: (item.kind === 'model' ? 'model' : 'texture') as ElementFamily, value: item.bytes / 1e6 }]),
  ];
  levelMetrics.push(
    metric('export.size', exportContributors.reduce((acc, item) => acc + item.value, 0), info?.provenance ?? 'estimated', exportContributors,
      [!info ? 'Estimation sans les dépendances : ouvrir l’analyse pour les mesurer.' : '', unknownDeps ? `${unknownDeps} dépendance(s) de taille inconnue.` : '', info?.gzipBytes === undefined ? 'Compression non mesurée : taille brute.' : ''].filter(Boolean).join(' ') || undefined),
    metric('export.dependencies', info ? deps.length : null, info ? 'calculated' : 'unknown', deps.map(item => ({ id: `${item.kind}:${item.id}`, label: item.label, family: (item.kind === 'model' ? 'model' : 'texture') as ElementFamily, value: 1 })),
      info ? undefined : 'Dépendances lues à l’ouverture de l’analyse.'),
  );

  /** The middle of a room (of its largest rectangle: an L-shaped room has none of its own). */
  const middleOf = (id: string): readonly [number, number] | undefined => {
    const found = room.floorPlan?.rooms.find(item => item.id === id);
    if (!found) return undefined;
    const largest = roomRects(found).reduce((best, item) => (item.width * item.depth > best.width * best.depth ? item : best));
    return [largest.x + largest.width / 2, largest.z + largest.depth / 2];
  };

  // Scopes: each room's scenario (its own entities, its neighbours', the global ones), or one room.
  const scope = (id: string, label: string, kind: ScopeReport['kind'], rooms: readonly string[], members: readonly string[]): ScopeReport => {
    const metrics = [...activeMetrics(members, rooms, middleOf(id), census?.perEntity ? input.drawnInPlay?.get(id) ?? DRAWN_IN_PLAY : 1), ...levelMetrics];
    return { id, label, kind, rooms, metrics, summary: summarize(metrics) };
  };
  const roomReports: ScopeReport[] = groups
    ? groups.map(group => {
      const report = (together: readonly string[]) => {
        const members = room.entities.filter(entity => owners.get(entity.id)?.some(owner => together.includes(owner))).map(entity => entity.id);
        return scope(group.id, group.label, 'room', together, [...new Set([...members, ...globalIds])]);
      };
      const index = room.floorPlan?.rooms.findIndex(item => item.id === group.id) ?? -1;
      if (!sight || index < 0) return report([group.id, ...(neighbours[group.id] ?? [])]);
      // Rooms behind shut doors are not drawn (docs/162).
      return report(sight.view(index).map(item => room.floorPlan!.rooms[item]!.id));
    })
    : [scope('room', 'Niveau', 'room', [], room.entities.map(entity => entity.id))];
  // Level: the worst scenario for each active metric, its own figure for the others.
  const worstRoom = roomReports.reduce<ScopeReport | undefined>((worst, item) => (!worst || (item.summary.percent ?? -1) > (worst.summary.percent ?? -1) ? item : worst), undefined);
  const levelActive = METRICS.filter(item => item.reach === 'scenario').map(item => {
    const candidates = roomReports.map(report => report.metrics.find(entry => entry.id === item.id)!);
    return candidates.reduce((best, entry) => ((entry.value ?? -1) > (best.value ?? -1) ? entry : best));
  });
  const levelAll = [...levelActive, ...levelMetrics];
  const level: ScopeReport = { id: 'level', label: 'Niveau complet', kind: 'level', rooms: groups?.map(group => group.id) ?? [], metrics: levelAll, summary: summarize(levelAll) };

  const elements = elementRows(room, levelAll, owners, critical, census, users);
  const alerts = alertsOf(level, manifest.alerts, profile);
  const recommendations = recommend(level, room, critical, linked);
  return {
    profile, budgetsVersion: RESOURCE_BUDGETS_VERSION, source: manifest.source, level, rooms: roomReports, neighbours,
    ...(groups && worstRoom ? { worst: worstRoom.id } : {}), hasPlan: Boolean(groups), elements, alerts, recommendations,
  };
}

/** Every element with its part of each metric (whole level), for the ranking of the modal. */
function elementRows(room: LevelData, metrics: readonly Metric[], owners: ReadonlyMap<string, readonly string[]>, critical: ReadonlySet<string>,
  census: SceneCensus | undefined, users: ReadonlyMap<string, number>): ElementRow[] {
  const rows = new Map<string, { id: string; label: string; family: ElementFamily; rooms: readonly string[]; values: Partial<Record<MetricId, number>>; shared: boolean; estimated: boolean }>();
  const byId = new Map(room.entities.map(entity => [entity.id, entity]));
  const ensure = (item: Contributor) => {
    let row = rows.get(item.id);
    if (!row) {
      const entity = byId.get(item.id);
      row = { id: item.id, label: item.label, family: item.family, rooms: owners.get(item.id) ?? item.rooms ?? [], values: {}, shared: false, estimated: false };
      if (entity) {
        const found = census?.entities.get(entity.id) ?? EMPTY_ENTITY_CENSUS;
        row.shared = [...found.geometries, ...found.textures].some(key => (users.get(key) ?? 0) > 1);
      }
      rows.set(item.id, row);
    }
    return row;
  };
  for (const metric of metrics) {
    for (const item of metric.contributors) {
      const row = ensure(item);
      row.values[metric.id] = (row.values[metric.id] ?? 0) + item.value;
      if (item.shared) row.shared = true;
      if (item.estimated) row.estimated = true;
    }
  }
  return [...rows.values()].map(row => ({ ...row, critical: critical.has(row.id) }));
}

function alertsOf(level: ScopeReport, manifestAlerts: ReturnType<typeof compileLevel>['alerts'], profile: DesignProfile): ResourceAlert[] {
  const alerts: ResourceAlert[] = [];
  for (const metric of level.metrics) {
    const definition = metricDefinition(metric.id);
    if (metric.contract !== undefined && metric.value !== null && metric.value > metric.contract) {
      alerts.push({ severity: 'warning', metric: metric.id, text: `${definition.label} : ${round(metric.value)} pour ${metric.contract} annoncés par le contrat de performance (docs/03).` });
    }
    if (profile === 'free') continue;
    const used = metricUsage(metric);
    if (used !== null && usageState(used) === 'over') {
      alerts.push({ severity: 'warning', metric: metric.id, text: metric.budget === 0
        ? `${definition.label} : ${round(metric.value!)} alors que le profil n’en permet aucune.`
        : `${definition.label} : ${round(metric.value!)} pour un budget de ${metric.budget} (${Math.round(used)} %).` });
    }
  }
  // The engine alerts of the level manifest (shadows, lights, bodies), in every profile.
  for (const alert of manifestAlerts) alerts.push({ severity: alert.severity, text: alert.text, ...(alert.entity ? { entity: alert.entity } : {}) });
  if (level.summary.partial) alerts.push({ severity: 'info', text: 'Analyse partielle : certaines valeurs sont inconnues (affichées « inconnu », jamais 0).' });
  return alerts;
}

const round = (value: number) => (Number.isInteger(value) ? value : Math.round(value * 100) / 100);

const FAMILY_ADVICE: Readonly<Record<ElementFamily, string>> = {
  mesh: 'Simplifier le maillage, supprimer les faces cachées, prévoir un LOD.',
  structure: 'Murs et sols : fusionnés par matériau en jeu ; limiter les découpes et les matériaux distincts.',
  model: 'Modèle importé : simplifier, fusionner les pièces statiques compatibles, mutualiser les matériaux.',
  light: 'Réduire la portée, retirer l’ombre décorative ou passer en éclairage fixe.',
  animation: 'Suspendre hors champ, mutualiser les clips, réduire la fréquence.',
  body: 'Limiter les corps mobiles simultanés ; simplifier les collisions (collision LOD).',
  logic: 'Préférer un fonctionnement événementiel à une vérification continue.',
  laser: 'Réduire les recalculs, raycasts et réflexions (sans changer le trajet du faisceau).',
  optics: 'Élément optique : aucune réduction de précision (docs/27).',
  camera: 'Réduire la fréquence et la résolution de la caméra.',
  projector: 'Actualisation conditionnelle, réduire les cibles de rendu.',
  terminal: 'Écran actualisé seulement lors d’un changement.',
  conveyor: 'Suspendre le convoyeur quand rien n’est dessus.',
  audio: 'Limiter les sources actives à la fois.',
  robot: 'Ressource du moteur : budget réservé.',
  engine: 'Ressource du moteur.',
  texture: 'Réduire la résolution, compresser, regrouper en atlas (jamais une texture d’indice).',
  export: 'Dédupliquer, retirer les dépendances inutilisées (jamais une ressource d’énigme).',
  route: 'Tracés : un maillage pour les lignes au sol, un pour les tubes. Moins de points, moins de mou, sans colliers, ou un câble plaqué contre une surface.',
};

/** Advice for the top contributors of the metrics near or over their budget (docs/51 § 9). */
function recommend(level: ScopeReport, room: LevelData, critical: ReadonlySet<string>, linked: ReadonlySet<string>): Recommendation[] {
  const found: Recommendation[] = [];
  const byId = new Map(room.entities.map(entity => [entity.id, entity]));
  const seen = new Set<string>();
  const ranked = level.metrics
    .map(metric => ({ metric, used: metricUsage(metric) }))
    .filter(item => item.used !== null && item.used >= 70)
    .sort((a, b) => b.used! - a.used!);
  for (const { metric } of ranked) {
    for (const item of metric.contributors.slice(0, 3)) {
      const key = `${metric.id}|${item.id}`;
      if (seen.has(key) || item.family === 'robot' || item.family === 'engine') continue;
      seen.add(key);
      const entity = byId.get(item.id);
      const mechanism = entity?.mechanism;
      let kind: AdviceKind = critical.has(item.id) ? 'forbidden' : linked.has(item.id) ? 'review' : 'info';
      let text = FAMILY_ADVICE[item.family];
      let action: OptimizationAction | undefined;
      let gain: number | undefined;
      if (mechanism?.type === 'light' && mechanism.shadows && mechanism.kind === 'spot') {
        kind = 'forbidden';
        text = 'Spot d’indice : son ombre est gardée dans tous les profils (docs/03). Ne pas la retirer.';
      } else if (mechanism?.type === 'light' && mechanism.shadows && metric.id === 'gpu.decorative-shadows' && !critical.has(item.id)) {
        kind = 'review';
        text = 'Ombre décorative d’une lampe ponctuelle (six vues par carte) : la retirer libère une carte d’ombre. À vérifier visuellement.';
        action = { type: 'light-shadow-off', entity: item.id };
        gain = -1;
      } else if (kind === 'forbidden') {
        text = `Élément d’énigme : ${FAMILY_ADVICE[item.family]} Aucune réduction sans test de lisibilité.`;
      }
      found.push({ element: item.id, label: item.label, family: item.family, metric: metric.id, text, kind, ...(action ? { action, gain } : {}) });
    }
  }
  return found;
}

/**
 * Applies an optimisation to a level document, returning a new document (never in place). The
 * editor commits it as one undo step. Refuses (undefined) what would touch a puzzle element.
 */
export function applyOptimization<R extends Pick<Room, 'entities'>>(room: R, action: OptimizationAction): R | undefined {
  if (action.type === 'light-shadow-off') {
    const entity = room.entities.find(item => item.id === action.entity);
    const mechanism = entity?.mechanism;
    // A spot with a shadow is the clue of the room: never.
    if (!entity || mechanism?.type !== 'light' || !mechanism.shadows || mechanism.kind === 'spot') return undefined;
    return { ...room, entities: room.entities.map(item => (item === entity ? { ...entity, mechanism: { ...mechanism, shadows: false } } : item)) };
  }
  return undefined;
}

/**
 * What adding entities would cost (catalogue, docs/51 § 13): the level and the room they land in,
 * before and after, and the change of each metric. Their geometry comes from `added` (a census of
 * the objects built for them, never drawn) or from a twin already in the level (same model);
 * otherwise `geometryKnown` is false and their triangles are not counted.
 */
export function assetImpact(input: AnalysisInput, entities: Entity | readonly Entity[], added?: SceneCensus) {
  const list: readonly Entity[] = Array.isArray(entities) ? entities : [entities as Entity];
  const before = analyzeLevel(input);
  const room = { ...input.room, entities: [...input.room.entities, ...list] };
  let census = input.census;
  if (census) {
    const extra = new Map(census.entities);
    const geometries = new Map(census.geometries);
    const textures = new Map(census.textures);
    for (const entity of list) {
      const own = added?.entities.get(entity.id);
      const twin = own ? undefined : input.room.entities.find(item => (entity.importedModel ? item.importedModel === entity.importedModel : entity.model && item.model === entity.model && !item.importedModel));
      const found = own ?? (twin ? census.entities.get(twin.id) : undefined);
      if (found) extra.set(entity.id, found);
    }
    if (added) {
      for (const [key, value] of added.geometries) if (!geometries.has(key)) geometries.set(key, value);
      for (const [key, value] of added.textures) if (!textures.has(key)) textures.set(key, value);
    }
    census = { ...census, entities: extra, geometries, textures };
  }
  const after = analyzeLevel({ ...input, room, ...(census ? { census } : {}) });
  const delta = Object.fromEntries(after.level.metrics.map(metric => {
    const previous = before.level.metrics.find(item => item.id === metric.id)?.value ?? null;
    return [metric.id, metric.value === null || previous === null ? null : metric.value - previous];
  })) as Record<MetricId, number | null>;
  // What the added objects hold, not their share of a mean picture (docs/180).
  const added3d = list.map(entity => census?.entities.get(entity.id)?.triangles);
  if (census && delta['gpu.triangles'] !== null) delta['gpu.triangles'] = added3d.reduce<number>((sum, value) => sum + (value ?? 0), 0);
  // The room of the first entity: the one the author looks at.
  const landing = after.elements.find(row => row.id === list[0]?.id)?.rooms[0];
  const roomBefore = landing ? before.rooms.find(item => item.id === landing) : undefined;
  const roomAfter = landing ? after.rooms.find(item => item.id === landing) : undefined;
  return {
    before: before.level.summary, after: after.level.summary, delta,
    geometryKnown: list.every(entity => Boolean(census?.entities.has(entity.id))),
    ...(roomBefore && roomAfter ? { room: { id: roomAfter.id, label: roomAfter.label, before: roomBefore.summary, after: roomAfter.summary } } : {}),
    profile: after.profile,
  };
}

export type AssetImpact = ReturnType<typeof assetImpact>;
