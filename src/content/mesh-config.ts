import { playedReactions } from './reaction-blocks';
import { carriable } from './robot-modes';
import * as z from 'zod/mini';
import { kitAssetFits, kitAssetFor } from './asset-kit';
import { fitPhysics } from './physics-materials';
import { DRAG_PRESET, pushPreset } from './push-presets';
import type { Entity, Room } from './room';
import { walkSteps } from './reactions';

/**
 * Mesh configuration of an entity (schema v34, ADR 0079): what its mesh is to each subsystem of the
 * engine — the robot's collisions, the camera, light (lasers, projector, photo, lamps), shadows and
 * the picture. Pure: no Three.js, no DOM. The runtime reads the resolved values through the
 * registries built once per room (`runtime/mesh-registry.ts`); the editor writes them.
 *
 * Every field is optional and its absence keeps the behaviour of a room older than v34: `solid`
 * still says whether the entity collides, `colliders` how, `castShadow` whether it shadows.
 */

/** Kind of mesh shown in the scene tree (its coloured icon) and chosen first in « Config Mesh ». */
export type MeshKind = 'visual' | 'simple' | 'geometric' | 'trigger';

/**
 * Collision LOD. `none`: no collider (not solid). `primitive`: the entity box. `compound`: a few
 * boxes of the model (table top and legs, imported COL_ boxes). `hull`, `simplified`, `precise`:
 * boxes baked in the editor from the geometry (`content/collision-bake.ts`), coarse to fine; the
 * engine only ever collides axis-aligned boxes. `auto`: the editor picks (compound when the model
 * has boxes of its own, else primitive; a geometric mesh is baked simplified). `drawn`: boxes the
 * author drew by hand (docs/208), kept when the model or the shape changes.
 */
export type CollisionLod = 'none' | 'primitive' | 'compound' | 'hull' | 'simplified' | 'precise' | 'drawn' | 'auto';
export type PhysicsMode = 'static' | 'kinematic' | 'dynamic';

/** Stored values of `entity.mesh`: only what differs from the default is written. */
export const meshSchema = z.strictObject({
  /** Collisions follow the geometry (hull, simplified or precise boxes) rather than primitives. */
  geometric: z.optional(z.literal(true)),
  /** Collision LOD chosen by the author (absent: automatic). */
  lod: z.optional(z.enum(['primitive', 'compound', 'hull', 'simplified', 'precise', 'drawn'])),
  /** The LOD of a puzzle-critical object: never changed by a group, a multiple selection or a re-bake. */
  lock: z.optional(z.literal(true)),
  /** The robot drives through it (and never stands on it). */
  robot: z.optional(z.literal(false)),
  /** The editor and game camera pass through it. */
  camera: z.optional(z.literal(false)),
  /** Light goes through it: laser beams, photo projections, the camera's sight, lamps. */
  optics: z.optional(z.literal(false)),
  /** Shadows of the room are not drawn on it. */
  receiveShadow: z.optional(z.literal(false)),
  /** Not drawn in play (it still collides when solid): an invisible wall, a hidden stop. */
  hidden: z.optional(z.literal(true)),
  /**
   * No ink outline nor foot line (lot GR-6, docs/61): an object meant to blend into the decor (a
   * puzzle piece hidden in plain sight). Absent: the outline of its kind.
   */
  outline: z.optional(z.literal(false)),
});
export type MeshConfig = z.infer<typeof meshSchema>;

type MeshEntity = Pick<Entity, 'angle' | 'tilt' | 'solid' | 'mechanism' | 'colliders' | 'mesh' | 'shape' | 'grippable' | 'mount' | 'backstage' | 'structure' | 'model' | 'importedModel' | 'size' | 'id' | 'route' | 'trap' | 'spin' | 'jacks' | 'spring' | 'slime' | 'courier'>;

export const meshKindLabels: Record<MeshKind, string> = {
  visual: 'Visuel uniquement', simple: 'Collision simplifiée', geometric: 'Collision géométrique', trigger: 'Volume déclencheur',
};
export const lodLabels: Record<CollisionLod, string> = {
  none: 'Aucune', primitive: 'Primitive', compound: 'Primitives combinées', hull: 'Enveloppe convexe',
  simplified: 'Mesh simplifié', precise: 'Mesh précis', drawn: 'Dessinée à la main', auto: 'Automatique',
};
export const physicsLabels: Record<PhysicsMode, string> = { static: 'Statique', kinematic: 'Cinématique', dynamic: 'Dynamique' };

/** The kind of an entity's mesh, from its data (never stored apart from it). */
export function meshKind(entity: Pick<Entity, 'solid' | 'mechanism' | 'mesh'>): MeshKind {
  if (entity.mechanism?.type === 'zone') return 'trigger';
  if (!entity.solid) return 'visual';
  return entity.mesh?.geometric ? 'geometric' : 'simple';
}

/** LOD as chosen (`auto` when the author left it to the editor). */
export function chosenLod(entity: MeshEntity): CollisionLod {
  if (!entity.solid) return 'none';
  return entity.mesh?.lod ?? 'auto';
}

/** LOD in effect: what the robot actually collides with. */
export function effectiveLod(entity: MeshEntity): Exclude<CollisionLod, 'auto'> {
  if (!entity.solid) return 'none';
  if (entity.mesh?.lod) return entity.mesh.lod;
  if (!entity.colliders) return 'primitive';
  return entity.mesh?.geometric ? 'simplified' : 'compound';
}

/** Mechanisms whose body moves in play (opened, lifted, turned, carried). */
const MOVING = new Set<string>(['door', 'slider', 'elevator', 'articulated', 'mirror', 'lens', 'splitter', 'prism', 'aperture', 'gear', 'item', 'optical-filter', 'selector']);

/** Rooms as « Config Mesh » reads them: the animations and the reactions that may move an entity. */
const NONE: NonNullable<Room['reactions']> = [];
type MovingRoom = Pick<Room, 'animations'> & { readonly reactions?: Room['reactions'] };

/**
 * Whether an animation of the room moves, turns or lights the entity — an animation of « Animer »,
 * or a mouvement of a reaction (v35, docs/46: « Animer », a continuous mouvement, a saved one).
 */
function animated(entity: Pick<Entity, 'id'>, room?: MovingRoom) {
  if (room?.animations?.clips.some(clip => clip.tracks.some(track => 'targets' in track && (track.targets as readonly string[]).includes(entity.id)))) return true;
  return playedReactions(room?.reactions ?? NONE).reactions.some(reaction => [...walkSteps(reaction.do)].some(({ step }) => (step.do === 'animate' || step.do === 'behave' || step.do === 'motion') && step.entity === entity.id));
}

/** Physical behaviour, read from the data: what moves it decides, never a second field. */
export function physicsMode(entity: MeshEntity, room?: MovingRoom): PhysicsMode {
  const type = entity.mechanism?.type;
  if (type === 'push-block') return 'dynamic';
  if ((type && MOVING.has(type)) || entity.grippable || entity.mount !== undefined) return 'kinematic';
  if (animated(entity, room) || entity.route || entity.trap || entity.spin || entity.jacks || entity.slime || entity.courier) return 'kinematic';
  return 'static';
}

/** Mechanisms that must be solid (validation of room.ts). */
const SOLID_ONLY = new Set<string>(['elevator', 'photo-clue', 'photo-reader', 'push-block']);
/** Mechanisms that are never solid. */
const NEVER_SOLID = new Set<string>(['plate', 'weight-plate', 'lens', 'lever', 'gear', 'item', 'decal', 'zone']);

/** Whether the entity is plain decor (no mechanism, no walking surface, not carried). */
function decor(entity: MeshEntity) {
  return !entity.mechanism && !entity.grippable && entity.shape !== 'ramp' && entity.shape !== 'stairs' && entity.mount === undefined && !entity.backstage;
}

/**
 * The kinds this entity may take, as room validation allows them: a lens is never solid, a lift
 * always is, only decor may follow its geometry or become a trigger volume. The plan's structure
 * keeps its kind (the floor plan rebuilds it).
 */
export function allowedKinds(entity: MeshEntity, room?: MovingRoom): MeshKind[] {
  const current = meshKind(entity);
  if (entity.structure) return [current];
  if (current === 'trigger') return entity.mechanism?.type === 'zone' ? ['trigger', 'visual', 'simple'] : ['trigger'];
  // A prop turned freely (or tilted) cannot become a mechanism: mechanisms turn by quarter turns.
  // An animated prop (by « Animer » or by a reaction) keeps a visual for its tracks.
  // A moving platform (lot P-2) stays solid: it carries R-01; so do a trap and a springboard (P-4).
  if (entity.slime || entity.courier) return ['simple'];
  if (decor(entity) && (entity.route || entity.trap || entity.spring || entity.jacks)) return ['simple', 'geometric'];
  if (decor(entity)) return entity.angle || entity.tilt || animated(entity, room) ? ['visual', 'simple', 'geometric'] : ['visual', 'simple', 'geometric', 'trigger'];
  const type = entity.mechanism?.type;
  // A lectern or a roll-up (lot AF-5) is a display standing like furniture: it may block the robot.
  const standing = entity.mechanism?.type === 'decal' && (entity.mechanism.support === 'stand' || entity.mechanism.support === 'rollup');
  if (entity.shape === 'ramp' || entity.shape === 'stairs' || entity.shape === 'curve' || (entity.grippable && type !== 'push-block') || entity.mount !== undefined || entity.backstage || (type && NEVER_SOLID.has(type) && !standing)) return ['visual'];
  if (type && SOLID_ONLY.has(type)) return ['simple'];
  return ['visual', 'simple'];
}

/**
 * LODs offered for a kind: primitives for a simple mesh (combined ones only when the model has
 * boxes to combine), baked geometry for a geometric mesh (only when the geometry is known).
 */
export function allowedLods(entity: MeshEntity, kind: MeshKind, options: { compound: boolean; geometry: boolean }): CollisionLod[] {
  if (kind === 'visual' || kind === 'trigger') return ['none'];
  if (kind === 'geometric') return options.geometry ? ['auto', 'hull', 'simplified', 'precise'] : [];
  // Drawn boxes are made in the view, never chosen from the list.
  const drawn: CollisionLod[] = entity.mesh?.lod === 'drawn' ? ['drawn'] : [];
  return decor(entity) && options.compound ? ['auto', 'primitive', 'compound', ...drawn] : ['auto', 'primitive', ...drawn];
}

/** Which settings of « Config Mesh » apply to a kind (the panel shows these only). */
export function meshSettings(entity: MeshEntity, room?: MovingRoom) {
  const kind = meshKind(entity);
  const collides = kind === 'simple' || kind === 'geometric';
  const isDecor = decor(entity);
  return {
    kind,
    lod: collides,
    lock: collides,
    /** Static decor may become a pushed block (dynamic) and back. */
    physics: collides,
    physicsChoice: collides && !entity.structure && !entity.angle && !entity.tilt && (isDecor || entity.mechanism?.type === 'push-block') && physicsMode(entity, room) !== 'kinematic' && !entity.spring,
    robot: collides,
    camera: collides || entity.shape === 'ramp' || entity.shape === 'stairs' || entity.shape === 'curve',
    /** Lasers, projector, sight, lamps: only a solid stops light. */
    optics: collides,
    shadows: kind !== 'trigger' && entity.mechanism?.type !== 'light' && entity.mechanism?.type !== 'decal',
    visibility: kind !== 'trigger' && !entity.backstage,
  };
}

/** Writes `mesh` back without empty values (only what differs from the defaults is stored). */
export function withMesh<T extends { mesh?: MeshConfig | undefined }>(entity: T, patch: Partial<Record<keyof MeshConfig, unknown>>): T {
  const next = { ...entity.mesh, ...patch } as Record<string, unknown>;
  for (const [key, value] of Object.entries(next)) if (value === undefined) delete next[key];
  const copy = { ...entity };
  if (Object.keys(next).length) copy.mesh = next as MeshConfig;
  else delete copy.mesh;
  return copy;
}

/** Room validation of `mesh` (called from room.ts): settings that would mean nothing are refused. */
export function meshIssues(entity: MeshEntity): string[] {
  const mesh = entity.mesh;
  if (!mesh) return [];
  const issues: string[] = [];
  const collision = mesh.geometric || mesh.lod || mesh.lock || mesh.robot === false || mesh.camera === false || mesh.optics === false;
  // A ramp or stairs keeps the camera out too (its volume underneath): « La caméra traverse » may be set on it.
  const slope = entity.shape === 'ramp' || entity.shape === 'stairs' || entity.shape === 'curve';
  const others = mesh.geometric || mesh.lod || mesh.lock || mesh.robot === false || mesh.optics === false;
  if ((slope ? others : collision) && !entity.solid) issues.push('Physique et collisions : les réglages de collision ne valent que pour un objet solide.');
  if (mesh.geometric && !decor(entity)) issues.push('Physique et collisions : seule une pièce de décor suit sa géométrie.');
  if ((mesh.lod === 'compound' || mesh.lod === 'drawn') && mesh.geometric) issues.push('Physique et collisions : une collision géométrique n’est pas faite de primitives.');
  if ((mesh.lod === 'hull' || mesh.lod === 'simplified' || mesh.lod === 'precise') && !mesh.geometric) issues.push('Physique et collisions : ce LOD suit la géométrie (type « Collision géométrique »).');
  if (mesh.lod && mesh.lod !== 'primitive' && !entity.colliders) issues.push('Physique et collisions : ce LOD demande ses boîtes de collision.');
  if (mesh.lod === 'primitive' && entity.colliders) issues.push('Physique et collisions : une primitive n’a pas de boîtes de collision.');
  if (mesh.hidden && entity.mechanism?.type === 'zone') issues.push('Physique et collisions : une zone est déjà invisible en jeu.');
  if (mesh.hidden && entity.mechanism?.type === 'decal' && entity.mechanism.clue) issues.push('Physique et collisions : un indice nécessaire n’est jamais masqué.');
  return issues;
}

type Collider = NonNullable<Entity['colliders']>[number];
type Convertible = Entity;

/** The entity without its collision boxes. */
function boxless(entity: Convertible): Convertible {
  const next = { ...entity };
  delete next.colliders;
  return next;
}

/**
 * A kit model that does not suit the new mechanism (or plain decor) gives way to the default
 * visual; physical properties that mean nothing any more are dropped (ADR 0132).
 */
function fitted(converted: Convertible): Convertible {
  const entity = fitPhysics(converted);
  if (!entity.model || kitAssetFits(entity.model, entity.mechanism?.type)) return entity;
  const next = { ...entity };
  delete next.model;
  return next;
}

/** Collision fields of `mesh`, dropped when the entity stops colliding. */
const COLLISION_KEYS = { geometric: undefined, lod: undefined, lock: undefined, robot: undefined, camera: undefined, optics: undefined } as const;

/**
 * The entity as another kind of mesh (pure). `boxes`: the collision boxes the editor computed for
 * it — the model's own boxes for a simple mesh (absent: its box), baked ones for a geometric mesh
 * (required). A trigger volume is a zone mechanism; leaving it drops the zone.
 */
export function toKind(entity: Convertible, kind: MeshKind, boxes?: readonly Collider[]): Convertible {
  return fitted(kindOf(entity, kind, boxes));
}

function kindOf(entity: Convertible, kind: MeshKind, boxes?: readonly Collider[]): Convertible {
  let next = boxless(entity);
  if (meshKind(entity) === 'trigger' && kind !== 'trigger') delete next.mechanism;
  switch (kind) {
    case 'visual':
      return withMesh({ ...next, solid: false }, COLLISION_KEYS);
    case 'trigger':
      next = { ...next, solid: false, mechanism: { type: 'zone' } };
      delete next.mesh;
      delete next.castShadow;
      // A zone shows nothing: no face of ZIA on it (Complexe, 2026-12-10, the crash test map).
      delete (next as { zia?: unknown }).zia;
      delete (next as { screen?: unknown }).screen;
      delete (next as { projection?: unknown }).projection;
      return next;
    case 'simple':
      next = withMesh({ ...next, solid: true }, { geometric: undefined, lod: undefined });
      return boxes?.length ? { ...next, colliders: [...boxes] } : next;
    case 'geometric':
      if (!boxes?.length) throw new Error('Collision géométrique : aucune boîte calculée pour cet objet.');
      return withMesh({ ...next, solid: true, colliders: [...boxes] }, { geometric: true, lod: undefined });
  }
}

/** The entity with another collision LOD (`boxes`: the boxes of that LOD, absent for a primitive). */
export function toLod(entity: Convertible, lod: Exclude<CollisionLod, 'none'>, boxes?: readonly Collider[]): Convertible {
  const next = withMesh(boxless(entity), { lod: lod === 'auto' ? undefined : lod });
  if (lod === 'primitive') return next;
  if (!boxes?.length) {
    if (lod === 'auto') return next;
    throw new Error(`LOD « ${lodLabels[lod]} » : aucune boîte calculée pour cet objet.`);
  }
  return { ...next, colliders: [...boxes] };
}

/** Static decor becomes a block the robot pushes (dynamic), and back (pure). */
export function toPhysics(entity: Convertible, mode: 'static' | 'dynamic', weight = 10): Convertible {
  // The boxes its author drew go with it either way (docs/208).
  const drawn = entity.mesh?.lod === 'drawn' && entity.colliders !== undefined;
  const rest = drawn ? { ...entity } : boxless(entity);
  // A pushed block carries no face of ZIA (the schema keeps her to the kit's still screens).
  if (mode === 'dynamic') delete (rest as { zia?: unknown }).zia;
  if (mode === 'dynamic') delete (rest as { screen?: unknown }).screen;
  if (mode === 'dynamic') delete (rest as { projection?: unknown }).projection;
  if (mode === 'dynamic') {
    // A prop of POUSSE-1 weighs what the real thing weighs, the first time (the author's values stay).
    const preset = entity.physics && !(Object.keys(entity.physics).length === 1 && entity.physics.material) ? undefined : pushPreset(entity.model);
    const mass = preset?.mass;
    const pushed = { ...rest, solid: true, mechanism: { type: 'push-block' as const, weight: mass ? Math.min(100, Math.max(1, Math.round(mass))) : weight } };
    // A light one is carried too (MAINS-9: a cone, a chair), or dragged when it is too large for the hands (MAINS-5).
    const handy = mass === undefined || mass > DRAG_PRESET ? {} : carriable(entity.size) ? { grippable: true as const } : { hold: { how: 'drag' as const } };
    return fitted(withMesh(preset ? { ...pushed, physics: { ...preset, ...entity.physics }, ...handy } : pushed, { geometric: undefined, lod: drawn ? 'drawn' : undefined }));
  }
  if (entity.mechanism?.type !== 'push-block') return entity;
  const next = { ...rest };
  delete next.mechanism;
  delete (next as { hold?: unknown }).hold;
  delete (next as { grippable?: unknown }).grippable;
  return fitted(next);
}

/**
 * The shell of the room is not an object: walls, floors, ceilings, lintels and the pillars of
 * the plan get no outline. A pillar of the plan stands in a wall, its faces in the planes of the
 * wall: its line came out there in dashes, where the two surfaces fight for the depth test.
 */
const SHELL: ReadonlySet<Entity['structure']> = new Set(['wall', 'floor', 'ceiling', 'lintel', 'pillar'] as const);
/**
 * Whether the visual of an entity is outlined: every object, that is neither the shell, nor a
 * marking, nor a trigger volume, nor bare masonry. A plain block without model (of the kit or
 * imported) nor mechanism is masonry: rooms older than the plan build their walls, floors and partitions with such blocks,
 * laid flush against each other.
 */
export const outlinable = (entity: Pick<Entity, 'structure' | 'mechanism' | 'model' | 'importedModel' | 'shape' | 'size'> & { readonly form?: unknown }) =>
  !SHELL.has(entity.structure) && entity.mechanism?.type !== 'decal' && entity.mechanism?.type !== 'zone' &&
  // A parametric form (platform, shape of the Outils, lot RENDU-1) is an object, though drawn on the block.
  (entity.mechanism !== undefined || entity.importedModel !== undefined || entity.form !== undefined || kitAssetFor(entity) !== 'block');

/** `outlinable`, unless the author took the outline away (`mesh.outline: false`, lot GR-6). */
export const outlined = (entity: Parameters<typeof outlinable>[0] & Pick<Entity, 'mesh'>) => entity.mesh?.outline !== false && outlinable(entity);

/**
 * The assembly an outlined entity is drawn in (lot RENDU-1): one line around it, none inside.
 * The catalogue's assembly it was placed with, else the outlined object it is attached to (a
 * paper on a table, carried up the links), else itself. The shell (a floor, a wall) never joins.
 */
export function inkAssembly(entity: Entity, byId: ReadonlyMap<string, Entity>): string {
  let top = entity;
  const seen = new Set([entity.id]);
  for (let parent = top.parent ? byId.get(top.parent) : undefined; !top.assembly && parent && outlined(parent) && !seen.has(parent.id); parent = top.parent ? byId.get(top.parent) : undefined) {
    seen.add(parent.id);
    top = parent;
  }
  return top.assembly ? `assembly:${top.assembly}` : top.id;
}
