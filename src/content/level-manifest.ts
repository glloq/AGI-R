import { GRAPHICS_PROFILE_IDS } from '../core/graphics-profiles';
import { adaptiveResolutionAllowed, darkRoom, darkRooms, lampShadowRule, shadowFilter, type LampShadowRule, type ShadowFilter } from './engine-settings';
import { fingerprint } from './fingerprint';
import { roomAtPoint } from './floor-plan';
import { PUSHED_PER_ROOM } from './push-presets';
import { levelNeeds, type LevelNeeds } from './level-needs';
import { capabilitySource } from './level-settings';
import { FIXED_LIGHTS, planLights, plannedLights, type LightProfile } from './light-budget';
import { ports, type Room } from './room';
import { fixedPosters, staticEntity } from './static-entity';
import { animatedEntities } from './animation/validate';

/**
 * Level compiler (docs/engine/12-contrat-compilateur-niveau.md): everything the engine can know
 * about a level before it is displayed, computed once from its validated data. Pure: no DOM, no
 * rendering, no clock. The same room always gives the same manifest; `source` names the data it
 * was computed from, so a stored or cached manifest can be told stale.
 *
 * The manifest steers preparation and diagnosis only. It never replaces the logic of a mechanism
 * and it holds no figure it cannot derive from the data: triangles, draw calls and texture
 * memory are measured by the renderer (`data-*` of the canvas, docs/engine/11).
 */
export const LEVEL_MANIFEST_VERSION = 2;

/** Mechanisms whose body moves in the room (collisions, shadows and occlusion follow them). */
const MOVING = new Set(['door', 'slider', 'elevator', 'push-block', 'articulated']);
/** Mechanisms whose look carries what the player must read: never reduced by a profile. */
const READ = new Set(['decal', 'photo-clue', 'photo-reader', 'photo-matrix']);
/** Projections of the robot's projector: reserved slots, the same in every profile (docs/27). */
export const PROJECTION_SLOTS = 3;

/** Budgets of docs/03 the data can be checked against (lights are in `LIGHT_BUDGET`). */
export const BODY_BUDGET: Readonly<Record<LightProfile, number>> = { eco: 5, normal: 15, fluid: 30 };
/** Worst case of docs/03 with the projector's reserved spots (ADR 0045 § 1). */
export const WORST_CASE: Readonly<Record<LightProfile, { lights: number; shadowMaps: number }>> = {
  eco: { lights: 5, shadowMaps: 5 },
  // Normal draws the image of Qualité at 20 frames a second (ADR 0149, docs/61 § GR-2).
  normal: { lights: 9, shadowMaps: 6 },
  fluid: { lights: 9, shadowMaps: 6 },
};

export const profileLabels: Readonly<Record<LightProfile, string>> = { eco: 'Éco', normal: 'Normal', fluid: 'Qualité' };

export interface ProfilePlan {
  /** Room lights lit by the budget, and those left as a glowing fixture only. */
  readonly roomLights: number;
  readonly culled: number;
  /** Room lamps lit at the vertices, outside the per-pixel budget (docs/engine/22). */
  readonly fixedLights: number;
  /** Lights computed per pixel without the projector: room lights and the head lamp. */
  readonly dynamicLights: number;
  /** Shadow maps without the projector: room lights, sun, head lamp. */
  readonly shadowMaps: number;
  /** Views drawn into those maps when everything moves: a point light has six. */
  readonly shadowViews: number;
  readonly sunShadow: boolean;
  readonly lampShadow: boolean;
  readonly filter: ShadowFilter;
  /** With the three reserved projections lit (0 when the level forbids the projector). */
  readonly worstLights: number;
  readonly worstShadowMaps: number;
}

export interface LevelAlert {
  readonly severity: 'warning' | 'info';
  readonly text: string;
  /** Section of the « Moteur & performances » tab the alert belongs to. */
  readonly section: 'lighting' | 'shadows' | 'optics' | 'geometry' | 'adaptive' | 'loading';
  readonly entity?: string;
}

export interface LevelManifest {
  readonly version: typeof LEVEL_MANIFEST_VERSION;
  /** Fingerprint of the level data the manifest depends on. */
  readonly source: string;
  readonly needs: LevelNeeds;
  /** Optional parts of the engine this level makes the session prepare (names of `needs`). */
  readonly modules: readonly string[];
  readonly counts: {
    readonly entities: number;
    /** Merged at load into batches by material and shadow role. */
    readonly statics: number;
    /** Drawn on their own: mechanisms, grippable or freely turned props. */
    readonly separate: number;
    readonly moving: number;
    readonly grippable: number;
    readonly interactive: number;
    readonly links: number;
    readonly lights: number;
    readonly pointShadowLights: number;
    readonly markings: number;
    readonly hiddenMarkings: number;
    readonly lightSensors: number;
    readonly optics: number;
    readonly lasers: number;
    readonly importedModels: number;
  };
  readonly lighting: {
    readonly dark: boolean;
    readonly sun: boolean;
    readonly lampRule: LampShadowRule;
    /** The spot whose shadow is the clue of the room: lit and casting in every profile. */
    readonly clue?: string;
    readonly projector: boolean;
    readonly adaptiveResolution: boolean;
    readonly profiles: Readonly<Record<LightProfile, ProfilePlan>>;
  };
  /** Entities whose presentation must keep its full quality in every profile. */
  readonly critical: readonly string[];
  /** Signal dependencies between mechanisms (links of the room). */
  readonly dependencies: {
    /** Mechanisms nothing drives: where the player (or the room) acts. */
    readonly sources: readonly string[];
    /** Exits, and every entity their state depends on, nearest first. */
    readonly exits: readonly { readonly id: string; readonly inputs: readonly string[] }[];
    /** Longest chain of links between a source and an entity nothing reads. */
    readonly depth: number;
  };
  readonly alerts: readonly LevelAlert[];
}

type LevelData = Pick<Room, 'entities' | 'links' | 'lighting' | 'settings' | 'floorPlan'>;

/** The data a manifest is computed from: any change here makes it stale, nothing else does. */
export function manifestSource(room: LevelData) {
  return fingerprint([LEVEL_MANIFEST_VERSION, room.entities, room.links, room.lighting ?? null,
    room.settings?.engine ?? null, room.settings?.capabilities ?? null, room.floorPlan ?? null]);
}

/** Whether `manifest` still describes `room`. */
export function manifestCurrent(manifest: Pick<LevelManifest, 'version' | 'source'>, room: LevelData) {
  return manifest.version === LEVEL_MANIFEST_VERSION && manifest.source === manifestSource(room);
}

const cache = new WeakMap<object, LevelManifest>();

/** The manifest of a validated room; computed once per room document (rooms are immutable). */
export function compileLevel(room: LevelData): LevelManifest {
  const known = cache.get(room);
  if (known) return known;
  const manifest = compile(room);
  cache.set(room, manifest);
  return manifest;
}

function compile(room: LevelData): LevelManifest {
  const needs = levelNeeds(room);
  const engine = room.settings?.engine;
  const lights = plannedLights(room.entities);
  const sun = room.lighting.sun;
  const dark = darkRoom(room.lighting);
  const lampRule = lampShadowRule(room.lighting, engine, !!room.floorPlan && darkRooms(room.floorPlan, room.entities).includes(true));
  const projector = capabilitySource('projector', room.settings?.capabilities) !== 'off';
  const mechanisms = (type: string) => room.entities.filter(entity => entity.mechanism?.type === type);
  const pointShadows = lights.filter(item => !item.clue && item.wantsShadow);

  const profiles = Object.fromEntries(GRAPHICS_PROFILE_IDS.map(profile => {
    const plan = planLights(lights, profile, sun, lampRule);
    const roomLights = plan.enabled.filter(Boolean).length;
    const casting = plan.casting.filter(Boolean).length;
    const pointCasting = lights.filter((item, index) => plan.casting[index] && !item.clue).length;
    const shadowMaps = casting + Number(plan.sun) + Number(plan.robotLamp);
    const reserved = projector ? PROJECTION_SLOTS : 0;
    const entry: ProfilePlan = {
      roomLights, culled: plan.culled, fixedLights: plan.fixed.filter(Boolean).length, dynamicLights: roomLights + 1, shadowMaps,
      shadowViews: shadowMaps + pointCasting * 5,
      sunShadow: plan.sun, lampShadow: plan.robotLamp, filter: shadowFilter(profile, engine),
      worstLights: roomLights + 1 + reserved, worstShadowMaps: shadowMaps + reserved,
    };
    return [profile, entry];
  })) as Record<LightProfile, ProfilePlan>;

  const moving = room.entities.filter(entity => entity.mechanism && MOVING.has(entity.mechanism.type)).length;
  const grippable = room.entities.filter(entity => entity.grippable || entity.mechanism?.type === 'item').length;
  const markings = mechanisms('decal');
  // An animated prop is its own object (the view keeps it out of the merged batches).
  const animated = animatedEntities(room);
  const posters = fixedPosters(room);
  const statics = room.entities.filter(entity => (staticEntity(entity) || posters.has(entity.id)) && !animated.has(entity.id)).length;
  const counts = {
    entities: room.entities.length,
    statics,
    separate: room.entities.length - statics,
    moving,
    grippable,
    interactive: room.entities.filter(entity => entity.inspect || (entity.mechanism && ports[entity.mechanism.type].interactive)).length,
    links: room.links.length,
    lights: lights.length,
    pointShadowLights: pointShadows.length,
    markings: markings.length,
    hiddenMarkings: markings.filter(entity => entity.mechanism?.type === 'decal' && entity.mechanism.reveal !== 'always').length,
    lightSensors: mechanisms('light-sensor').length,
    optics: room.entities.filter(entity => entity.mechanism && ['mirror', 'lens', 'splitter', 'prism', 'optical-filter', 'aperture'].includes(entity.mechanism.type)).length,
    lasers: mechanisms('projector').length,
    importedModels: new Set(room.entities.flatMap(entity => entity.importedModel ? [entity.importedModel] : [])).size,
  };
  const clue = lights.find(item => item.clue)?.entity.id;
  const critical = room.entities
    .filter(entity => entity.id === clue || entity.inspect || (entity.mechanism && READ.has(entity.mechanism.type)))
    .map(entity => entity.id);

  return {
    version: LEVEL_MANIFEST_VERSION,
    source: manifestSource(room),
    needs,
    modules: Object.entries(needs).flatMap(([name, needed]) => needed ? [name] : []),
    counts,
    lighting: { dark, sun, lampRule, ...(clue ? { clue } : {}), projector, adaptiveResolution: adaptiveResolutionAllowed(engine), profiles },
    critical,
    dependencies: dependencies(room),
    alerts: alerts(room, counts, profiles, { dark, lampRule, projector }),
  };
}

function dependencies(room: LevelData): LevelManifest['dependencies'] {
  const incoming = new Map<string, string[]>();
  const outgoing = new Map<string, string[]>();
  for (const link of room.links) {
    incoming.set(link.to, [...incoming.get(link.to) ?? [], link.from]);
    outgoing.set(link.from, [...outgoing.get(link.from) ?? [], link.to]);
  }
  const sources = [...outgoing.keys()].filter(id => !incoming.has(id));
  // Breadth first from each exit: what must change for it to open, nearest first.
  const exits = room.entities.filter(entity => entity.mechanism?.type === 'exit').map(entity => {
    const inputs: string[] = [];
    const seen = new Set([entity.id]);
    for (let queue = [entity.id]; queue.length;) {
      const next: string[] = [];
      for (const id of queue) {
        for (const from of incoming.get(id) ?? []) {
          if (seen.has(from)) continue;
          seen.add(from);
          inputs.push(from);
          next.push(from);
        }
      }
      queue = next;
    }
    return { id: entity.id, inputs };
  });
  // Longest chain; a loop through a delayed mechanism is walked once.
  const depths = new Map<string, number>();
  const walking = new Set<string>();
  const depth = (id: string): number => {
    const known = depths.get(id);
    if (known !== undefined) return known;
    if (walking.has(id)) return 0;
    walking.add(id);
    const value = Math.max(0, ...(outgoing.get(id) ?? []).map(to => 1 + depth(to)));
    walking.delete(id);
    depths.set(id, value);
    return value;
  };
  return { sources, exits, depth: Math.max(0, ...sources.map(depth)) };
}

function alerts(room: LevelData, counts: LevelManifest['counts'], profiles: Record<LightProfile, ProfilePlan>,
  light: { dark: boolean; lampRule: LampShadowRule; projector: boolean }): LevelAlert[] {
  const found: LevelAlert[] = [];
  const engine = room.settings?.engine;
  for (const profile of GRAPHICS_PROFILE_IDS) {
    const plan = profiles[profile];
    const name = profileLabels[profile];
    if (plan.culled) {
      found.push({ severity: 'info', section: 'lighting',
        text: `${name} : ${plan.culled} lampe${plan.culled > 1 ? 's' : ''} de la salle sur ${counts.lights} garde${plan.culled > 1 ? 'nt' : ''} son luminaire allumé sans éclairer (${FIXED_LIGHTS} lampes éclairent à la fois hors du budget par pixel ; elles suivent le robot). La logique n’en dépend pas.` });
    }
    if (plan.worstShadowMaps > WORST_CASE[profile].shadowMaps) {
      found.push({ severity: 'warning', section: 'shadows',
        text: `${name} : ${plan.worstShadowMaps} cartes d’ombre au pire cas (projections comprises) pour ${WORST_CASE[profile].shadowMaps} annoncées par le contrat de performance.` });
    }
    if (counts.moving + counts.grippable > BODY_BUDGET[profile]) {
      found.push({ severity: 'info', section: 'geometry',
        text: `${name} : ${counts.moving + counts.grippable} corps mobiles ou saisissables pour un budget indicatif de ${BODY_BUDGET[profile]}.` });
    }
  }
  // POUSSE-1: each pushed block is drawn apart from the merged batches; past 15 in one room of
  // the plan, a modest PC feels it (study of 2026-12-21).
  if (room.floorPlan) {
    const plan = room.floorPlan;
    const pushed = new Map<string, { label: string; count: number }>();
    for (const entity of room.entities) {
      if (entity.mechanism?.type !== 'push-block') continue;
      const place = roomAtPoint(plan, entity.position[0], entity.position[1], entity.position[2]);
      if (!place) continue;
      const entry = pushed.get(place.id) ?? { label: place.label ?? place.id, count: 0 };
      entry.count++;
      pushed.set(place.id, entry);
    }
    for (const { label, count } of pushed.values()) {
      if (count > PUSHED_PER_ROOM) found.push({ severity: 'warning', section: 'geometry',
        text: `${label} : ${count} objets poussables pour ${PUSHED_PER_ROOM} au plus sur un PC modeste (chacun est dessiné à part des lots fusionnés).` });
    }
  }
  if (counts.pointShadowLights) {
    found.push({ severity: 'info', section: 'shadows',
      text: `${counts.pointShadowLights} lampe${counts.pointShadowLights > 1 ? 's' : ''} ponctuelle${counts.pointShadowLights > 1 ? 's' : ''} à ombre : six vues par carte, redessinées quand un objet bouge à portée.` });
  }
  if (engine?.softShadows === 'required') {
    found.push({ severity: 'warning', section: 'shadows',
      text: 'Ombres douces obligatoires : cinq lectures par pixel et par lumière à ombre, y compris en Éco. À réserver à une salle dont le bord d’ombre doit rester doux.' });
  }
  if (light.dark && light.lampRule === 'never') {
    found.push({ severity: 'warning', section: 'shadows',
      text: 'Salle sombre sans ombre de la lampe du robot : le relief se lit mal à la seule lampe frontale.' });
  }
  if (light.dark && light.lampRule === 'always' && engine?.lampShadow !== 'required') {
    found.push({ severity: 'info', section: 'shadows',
      text: 'Salle sombre : la lampe du robot projette une ombre dans tous les profils (une carte 512², redessinée quand le robot éclairé bouge).' });
  }
  if (!light.dark && engine?.lampShadow === 'required') {
    found.push({ severity: 'info', section: 'shadows',
      text: 'Ombre de la lampe du robot obligatoire : une carte d’ombre de plus dans tous les profils, Éco compris.' });
  }
  if (!light.projector && (counts.optics || room.entities.some(entity => entity.mechanism?.type === 'photo-reader'))) {
    found.push({ severity: 'info', section: 'optics', text: 'Projecteur interdit dans ce niveau : aucun créneau de projection n’est préparé.' });
  }
  if (engine?.adaptiveResolution === 'off') {
    found.push({ severity: 'info', section: 'adaptive',
      text: 'Résolution adaptative désactivée : sur une machine lente, ce niveau garde sa résolution et perd des images plutôt que de la netteté.' });
  }
  return found;
}
