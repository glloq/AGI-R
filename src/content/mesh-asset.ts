import { particlesSchema } from './particles';
import * as z from 'zod/mini';
import { grainSchema } from './material-grain';
import { MODEL_ID, MODEL_LIMITS, modelRoles, positionsSchema } from './model-manifest';
import { POSTER_ID, TEXTURE_ID } from './surface-materials';
import { bounds as meshBounds, type EditableMesh, type Vec3 } from '../geometry/mesh';
import { applyMatrix, joinMeshes } from '../geometry/operations';
import { triangleCount } from '../geometry/triangulate';
import { compose, multiply } from '../geometry/matrix';

/**
 * Asset document of the Meshs atelier (docs/53 § 6, ADR 0107): the editable source of an asset,
 * kept apart from rooms. Pure data, versioned, validated at every frontier (storage, file, GLB
 * extras); never code.
 *
 * - `nodes`: the asset's tree (groups and meshes) with their local transforms. A mesh node holds
 *   an editable mesh, or shares the mesh of another node of the asset (`link`, a linked
 *   duplicate), or references another asset of the library (`asset`, optionally at one revision).
 * - `materials`: the asset's own materials; faces name them by index.
 * - `config`: how the compiled asset is used in a room (the imported model's manifest fields).
 * - `published`: the catalogue models compiled from this source, one per published revision
 *   (a published model never changes: a new revision gives a new `mdl-` id).
 */
export const MESH_ASSET_FORMAT = 'agi-r-mesh-asset';
/**
 * 2: `config.parts`, the moving parts (lot M10). 3: `collider` on mesh nodes, the asset's own
 * collision boxes (lot M10). 4: `positions` of a part moved by a number (its notches). 5:
 * `config.clips`, animation clips moving several parts by keys. 6: `ease` of a clip key, how the
 * clip arrives at it (absent: steadily, as version 5 played it). 7: `picture` of a material, an image
 * or a text drawn on its faces at the game's size (lot MR-6). Earlier versions are read and
 * migrated (no part, no collision box, no notches, no clip, steady keys, no picture).
 */
export const MESH_ASSET_VERSION = 7;
export const MESH_ASSET_ID = /^ast-[0-9a-f]{16}$/;

export const MESH_ASSET_LIMITS = {
  nodes: 64,
  materials: 16,
  /** Vertices of one editable mesh (16-bit indices after compilation). */
  vertices: 20000,
  faces: 20000,
  tags: 12,
  published: 32,
  /** Assets kept in the browser. */
  stored: 128,
} as const;

/** Families and their indicative triangle budgets (docs/53 § 13; to be adjusted by measurement). */
export const assetFamilies = {
  decor: { label: 'Petit décor', triangles: [12, 80] },
  button: { label: 'Bouton ou interrupteur', triangles: [20, 100] },
  item: { label: 'Objet ramassable', triangles: [30, 150] },
  furniture: { label: 'Mobilier', triangles: [50, 300] },
  door: { label: 'Porte ou armoire', triangles: [100, 500] },
  terminal: { label: 'Terminal', triangles: [150, 600] },
  machine: { label: 'Machine', triangles: [300, 1200] },
  articulated: { label: 'Machine articulée', triangles: [500, 2000] },
  robot: { label: 'Robot complexe', triangles: [1500, 4000] },
} as const satisfies Record<string, { label: string; triangles: readonly [number, number] }>;
export type AssetFamily = keyof typeof assetFamilies;
const familyIds = Object.keys(assetFamilies) as [AssetFamily, ...AssetFamily[]];

const num = (min: number, max: number) => z.number().check(z.gte(min), z.lte(max));
const int = (min: number, max: number) => z.int().check(z.gte(min), z.lte(max));
const text = (min: number, max: number) => z.string().check(z.minLength(min), z.maxLength(max));
const rgb = int(0, 0xffffff);
const nodeId = z.string().check(z.regex(/^n[0-9a-z-]{1,31}$/));
const vec3 = (min: number, max: number) => z.tuple([num(min, max), num(min, max), num(min, max)]);

export const meshFaceSchema = z.strictObject({
  id: int(0, 10_000_000),
  verts: z.array(int(0, MESH_ASSET_LIMITS.vertices - 1)).check(z.minLength(3), z.maxLength(256)),
  material: int(0, MESH_ASSET_LIMITS.materials - 1),
  color: z.optional(rgb),
  corners: z.optional(z.array(rgb).check(z.maxLength(256))),
  uvs: z.optional(z.array(num(-1000, 1000)).check(z.maxLength(512))),
  smooth: z.optional(z.literal(true)),
});

const meshPositionsSchema = z.array(num(-100, 100)).check(z.maxLength(MESH_ASSET_LIMITS.vertices * 3));
interface MeshShape { readonly positions: readonly number[]; readonly faces: readonly { readonly id: number; readonly verts: readonly number[]; readonly corners?: readonly number[] | undefined; readonly uvs?: readonly number[] | undefined }[]; readonly nextFace: number }
interface Issues { addIssue(issue: { code: 'custom'; path: (string | number)[]; message: string }): void }
const refineMesh = (mesh: MeshShape, context: Issues) => {
  if (mesh.positions.length % 3) context.addIssue({ code: 'custom', path: ['positions'], message: 'Positions incomplètes (x, y, z par sommet).' });
  const count = mesh.positions.length / 3;
  const seen = new Set<number>();
  mesh.faces.forEach((face, index) => {
    if (face.verts.some(v => v >= count)) context.addIssue({ code: 'custom', path: ['faces', index, 'verts'], message: 'Une face nomme un sommet qui n’existe pas.' });
    if (seen.has(face.id) || face.id >= mesh.nextFace) context.addIssue({ code: 'custom', path: ['faces', index, 'id'], message: 'Identifiant de face en double ou hors de la série.' });
    seen.add(face.id);
    if (face.corners && face.corners.length !== face.verts.length) context.addIssue({ code: 'custom', path: ['faces', index, 'corners'], message: 'Une couleur par coin.' });
    if (face.uvs && face.uvs.length !== face.verts.length * 2) context.addIssue({ code: 'custom', path: ['faces', index, 'uvs'], message: 'Un UV par coin.' });
  });
};

export const editableMeshSchema = z.strictObject({
  positions: meshPositionsSchema,
  faces: z.array(meshFaceSchema).check(z.maxLength(MESH_ASSET_LIMITS.faces)),
  nextFace: int(0, 10_000_001),
}).check(z.superRefine(refineMesh));

export const assetMaterialSchema = z.strictObject({
  label: text(1, 40),
  color: rgb,
  roughness: z._default(num(0, 1), 0.7),
  metalness: z._default(num(0, 1), 0.1),
  /** Emissive colour (screens, indicators); the intensity is the engine's (indicator states). */
  emissive: z.optional(rgb),
  doubleSided: z.optional(z.literal(true)),
  grain: z.optional(grainSchema),
  /**
   * Panneau (version 7, docs/59 § 10): an image of the Lab's texture store or a poster of the
   * game (`img-poster-…`), or a short text, drawn
   * on the zone's faces through their UVs at the size the game shows it (`density`, pixels per
   * metre: see `mesh-asset-pictures`). A text is written in `ink` on the material's colour.
   */
  picture: z.optional(z.union([
    z.strictObject({ kind: z.literal('image'), texture: z.string().check(z.refine(id => TEXTURE_ID.test(id) || POSTER_ID.test(id), 'Image du Lab (tex-…) ou affiche du jeu (img-poster-…).')), density: z.optional(z.enum(['light', 'normal', 'fine'])),
      /** Beyond its edges the image starts again, or goes back as in a mirror (absent: its edge goes on). */
      repeat: z.optional(z.enum(['tile', 'mirror'])),
      /** The empty parts of the image are holes in the zone (grille, leaf). */
      cutout: z.optional(z.literal(true)) }),
    z.strictObject({ kind: z.literal('text'), text: text(1, 120), ink: rgb, density: z.optional(z.enum(['light', 'normal', 'fine'])) }),
  ])),
  /**
   * Relief (docs/225): an image of the texture store whose colours say how the surface leans
   * (normal map, green up as in Blender), laid by the same UVs. `strength`: 1 as drawn, 0 flat.
   */
  relief: z.optional(z.strictObject({
    texture: z.string().check(z.regex(TEXTURE_ID)), strength: z._default(num(0, 4), 1),
    density: z.optional(z.enum(['light', 'normal', 'fine'])), repeat: z.optional(z.enum(['tile', 'mirror'])),
  })),
});
export type AssetMaterial = z.infer<typeof assetMaterialSchema>;

export const assetNodeSchema = z.strictObject({
  id: nodeId,
  label: text(1, 40),
  parent: z.optional(nodeId),
  kind: z.enum(['group', 'mesh']),
  position: z._default(vec3(-100, 100), [0, 0, 0]),
  /** Euler angles in degrees, order XYZ (three.js default). */
  rotation: z._default(vec3(-3600, 3600), [0, 0, 0]),
  scale: z._default(vec3(-100, 100), [1, 1, 1]),
  mesh: z.optional(editableMeshSchema),
  /** Linked duplicate: draws the mesh of this other node (shared, copy-on-write). */
  link: z.optional(nodeId),
  /** Another asset of the library, drawn here (optionally locked to one revision). */
  asset: z.optional(z.strictObject({ id: z.string().check(z.regex(MESH_ASSET_ID)), revision: z.optional(int(1, 1_000_000)) })),
  hidden: z.optional(z.literal(true)),
  locked: z.optional(z.literal(true)),
  /**
   * A collision box of the asset, not a visible piece (lot M10, docs/53 § 7.7): never drawn in
   * the game nor counted in its triangles; its box becomes one of the published model's collision
   * boxes (`COL_` in Blender). A mesh node with its own or a linked mesh only.
   */
  collider: z.optional(z.literal(true)),
  /** Faces an optimisation must never remove, merge or simplify (docs/53 § 14). */
  protectedFaces: z.optional(z.array(int(0, 10_000_000)).check(z.maxLength(MESH_ASSET_LIMITS.faces))),
});
/** A node as edited: its mesh is the geometry module's (read-only, shared between versions). */
export type AssetNode = Omit<z.infer<typeof assetNodeSchema>, 'mesh'> & { mesh?: EditableMesh };

/**
 * A moving part of the asset (lot M10, docs/53 § 7.6): node `node` (a group or a mesh) turns
 * around (`turn`, degrees) or slides along (`slide`, metres) its **own** local `axis`, about its
 * own origin (the pivot), by `travel`. Published as a part of the imported model's manifest
 * (`content/model-manifest.ts`, same fields), so that rooms and the « Animer » atelier move it.
 */
export const ASSET_PART_LIMIT = MODEL_LIMITS.parts;
export const assetPartSchema = z.strictObject({
  id: z.string().check(z.regex(/^[a-z][a-z0-9-]{0,31}$/)),
  node: nodeId,
  kind: z.enum(['turn', 'slide']),
  axis: z.enum(['x', 'y', 'z']),
  travel: z.number().check(z.gte(-3600), z.lte(3600)),
  /**
   * Liaisons (lot AR-1, docs/105): the angle (°) or offset (m) of the low end of the motion, the
   * high end being `travel`. Absent: 0, the modelled pose (as before). The published model rests
   * at `min` (`bakeLimits`): share 0 is the low end, share 1 the high end.
   */
  min: z.optional(z.number().check(z.gte(-3600), z.lte(3600))),
  /**
   * With input `value` (lot CLERK-3): where it stands when nothing moves it. `model`: its modelled
   * pose, as near as its two ends let it. Absent: its low end, as before.
   */
  rest: z.optional(z.literal('model')),
  input: z._default(z.enum(['in', 'value']), 'in'),
  seconds: z._default(z.number().check(z.gte(0), z.lte(10)), 0.4),
  /**
   * With input `value`: the share of the travel (percent) for each step of the number received
   * (version 4), as for an imported model's part. Absent: step 1 at rest, step 2 at full travel.
   */
  positions: z.optional(positionsSchema),
});
export type AssetPart = z.infer<typeof assetPartSchema>;

/**
 * An animation clip of the asset (version 5, docs/53 § 7.6 bis): several moving parts follow
 * keys in time. Key `at` (seconds, the first at 0) gives the share of its travel (0..1) of each
 * part of `parts`, in the same order; between keys the share goes linearly. Published as a GLB
 * animation named by the clip's id and a clip of the manifest (input `in`, `value` or `loop`,
 * as for an imported model's clip). A part moved by a clip leaves the manifest's parts (one
 * driver per node), and belongs to one clip at most.
 */
export const ASSET_CLIP_LIMIT = MODEL_LIMITS.clips;
export const ASSET_CLIP_KEYS = 16;
export const assetClipSchema = z.strictObject({
  id: z.string().check(z.regex(/^[a-z][a-z0-9-]{0,31}$/)),
  input: z._default(z.enum(['in', 'value', 'loop']), 'in'),
  positions: z.optional(positionsSchema),
  parts: z.array(z.string().check(z.regex(/^[a-z][a-z0-9-]{0,31}$/))).check(z.minLength(1), z.maxLength(ASSET_PART_LIMIT)),
  keys: z.array(z.strictObject({
    at: num(0, MODEL_LIMITS.clipSeconds),
    shares: z.array(num(0, 1)).check(z.minLength(1), z.maxLength(ASSET_PART_LIMIT)),
    /**
     * Arrival at this key from the one before (version 6), as for R-01's gestures: `smooth` (slow
     * start and end), `snap` (the previous pose held, then the jump) or steady (absent, `linear`).
     * Meaningless on the first key.
     */
    ease: z.optional(z.enum(['smooth', 'linear', 'snap'])),
  })).check(z.minLength(2), z.maxLength(ASSET_CLIP_KEYS)),
});
export type AssetClip = z.infer<typeof assetClipSchema>;

/**
 * Skeleton of an asset opened from a rigged GLB (docs/225, ADR 0321). The shape is edited freely, so
 * nothing here names its points: `rig` is a small GLB (base64) holding the bones, their animations
 * and the original surface with its weights; publishing gives each point of the edited shape the
 * weights of the original surface under it. `node`: the group whose space the rig lives in.
 */
export const SKIN_RIG_CHARS = 6_000_000;
export const assetSkinSchema = z.strictObject({
  node: nodeId,
  bones: int(1, MODEL_LIMITS.bones),
  rig: text(1, SKIN_RIG_CHARS),
  /** The rig's animations and what plays each, as for an imported model's clips. */
  clips: z.array(z.strictObject({
    id: z.string().check(z.regex(/^[a-z][a-z0-9-]{0,31}$/)),
    name: text(1, 80),
    seconds: num(0, MODEL_LIMITS.clipSeconds),
    input: z._default(z.enum(['in', 'value', 'loop']), 'in'),
    positions: z.optional(positionsSchema),
  })).check(z.maxLength(ASSET_CLIP_LIMIT)),
});
export type AssetSkin = z.infer<typeof assetSkinSchema>;
export type AssetSkinClip = AssetSkin['clips'][number];

const meshAssetShape = z.strictObject({
  format: z.literal(MESH_ASSET_FORMAT),
  version: z.literal(MESH_ASSET_VERSION),
  id: z.string().check(z.regex(MESH_ASSET_ID)),
  label: text(1, 40),
  family: z._default(z.enum(familyIds), 'decor'),
  tags: z._default(z.array(text(1, 24)).check(z.maxLength(MESH_ASSET_LIMITS.tags)), []),
  status: z._default(z.enum(['draft', 'validated']), 'draft'),
  /** Saved revisions: +1 at each explicit save. */
  revision: z._default(int(1, 1_000_000), 1),
  createdAt: text(10, 40),
  updatedAt: text(10, 40),
  origin: z._default(z.strictObject({
    kind: z.enum(['new', 'primitive', 'kit', 'model', 'glb', 'copy', 'variant']),
    ref: z.optional(text(1, 80)),
  }), { kind: 'new' }),
  materials: z.array(assetMaterialSchema).check(z.minLength(1), z.maxLength(MESH_ASSET_LIMITS.materials)),
  nodes: z.array(assetNodeSchema).check(z.maxLength(MESH_ASSET_LIMITS.nodes)),
  config: z._default(z.strictObject({
    role: z._default(z.enum(modelRoles), 'decor'),
    solid: z._default(z.boolean(), true),
    axis: z._default(z.enum(['x', 'y', 'z']), 'x'),
    parts: z._default(z.array(assetPartSchema).check(z.maxLength(ASSET_PART_LIMIT)), []),
    clips: z._default(z.array(assetClipSchema).check(z.maxLength(ASSET_CLIP_LIMIT)), []),
    /** What comes out of it (docs/175); an object placed from it starts with them. */
    particles: z.optional(particlesSchema),
  }), { role: 'decor', solid: true, axis: 'x', parts: [], clips: [] }),
  skin: z.optional(assetSkinSchema),
  published: z._default(z.array(z.strictObject({
    model: z.string().check(z.regex(MODEL_ID)),
    revision: int(1, 1_000_000),
    at: text(10, 40),
  })).check(z.maxLength(MESH_ASSET_LIMITS.published)), []),
});
type MeshAssetShape = z.infer<typeof meshAssetShape>;
const refineAsset = (asset: MeshAssetShape, context: Issues) => {
  const ids = new Map(asset.nodes.map((node, index) => [node.id, index]));
  if (ids.size !== asset.nodes.length) context.addIssue({ code: 'custom', path: ['nodes'], message: 'Identifiants de nœuds en double.' });
  asset.nodes.forEach((node, index) => {
    const path = ['nodes', index];
    const sources = [node.mesh, node.link, node.asset].filter(value => value !== undefined).length;
    if (node.kind === 'group' && sources) context.addIssue({ code: 'custom', path, message: 'Un groupe ne porte pas de géométrie.' });
    if (node.kind === 'mesh' && sources !== 1) context.addIssue({ code: 'custom', path, message: 'Un mesh a une géométrie, un lien ou un asset, et un seul.' });
    if (node.parent !== undefined) {
      const parent = ids.get(node.parent);
      if (parent === undefined) context.addIssue({ code: 'custom', path: [...path, 'parent'], message: 'Parent inconnu.' });
      else if (asset.nodes[parent]!.kind !== 'group') context.addIssue({ code: 'custom', path: [...path, 'parent'], message: 'Seul un groupe peut avoir des enfants.' });
    }
    if (node.link !== undefined) {
      const target = asset.nodes[ids.get(node.link) ?? -1];
      if (!target?.mesh) context.addIssue({ code: 'custom', path: [...path, 'link'], message: 'Un lien vise un mesh qui a sa propre géométrie.' });
    }
    if (node.collider && (node.kind !== 'mesh' || node.asset)) context.addIssue({ code: 'custom', path: [...path, 'collider'], message: 'Une boîte de collision est un mesh de l’asset (ni un groupe, ni un autre asset).' });
    if (node.asset?.id === asset.id) context.addIssue({ code: 'custom', path: [...path, 'asset'], message: 'Un asset ne peut pas se contenir lui-même.' });
    for (const face of node.mesh?.faces ?? []) {
      if (face.material >= asset.materials.length) { context.addIssue({ code: 'custom', path: [...path, 'mesh'], message: 'Une face nomme un matériau absent.' }); break; }
    }
  });
  const colliders = asset.nodes.filter(node => node.collider).length;
  if (colliders > MODEL_LIMITS.colliders) context.addIssue({ code: 'custom', path: ['nodes'], message: `${colliders} boîtes de collision : ${MODEL_LIMITS.colliders} au plus (la limite des modèles importés).` });
  // Moving parts: unique ids, an existing node, one part per node, a slide of 10 m at most.
  const partIds = new Set<string>();
  const partNodes = new Set<string>();
  asset.config.parts.forEach((part, index) => {
    const path = ['config', 'parts', index];
    if (partIds.has(part.id)) context.addIssue({ code: 'custom', path, message: `Deux pièces mobiles s’appellent « ${part.id} ».` });
    if (!ids.has(part.node)) context.addIssue({ code: 'custom', path, message: `La pièce « ${part.id} » vise un nœud absent.` });
    if (asset.nodes[ids.get(part.node) ?? -1]?.collider) context.addIssue({ code: 'custom', path, message: `La pièce « ${part.id} » est une boîte de collision : une pièce mobile se dessine.` });
    if (partNodes.has(part.node)) context.addIssue({ code: 'custom', path, message: `Un nœud ne porte qu’une pièce mobile (« ${part.id} »).` });
    if (part.kind === 'slide' && Math.abs(part.travel) > 10) context.addIssue({ code: 'custom', path, message: 'Une coulisse va de 10 m au plus.' });
    if (part.kind === 'slide' && part.min !== undefined && Math.abs(part.min) > 10) context.addIssue({ code: 'custom', path, message: 'Une coulisse va de 10 m au plus.' });
    if (part.min !== undefined && part.min === part.travel) context.addIssue({ code: 'custom', path, message: `La pièce « ${part.id} » a le même minimum et maximum : elle ne bougerait pas.` });
    partIds.add(part.id);
    partNodes.add(part.node);
  });
  // Clips: an id of their own, existing parts, one clip per part, keys in order from 0.
  const clipIds = new Set<string>();
  const clipped = new Set<string>();
  asset.config.clips.forEach((clip, index) => {
    const path = ['config', 'clips', index];
    if (clipIds.has(clip.id) || partIds.has(clip.id)) context.addIssue({ code: 'custom', path, message: `Le clip « ${clip.id} » porte le nom d’une pièce ou d’un autre clip.` });
    clipIds.add(clip.id);
    for (const part of clip.parts) {
      if (!partIds.has(part)) context.addIssue({ code: 'custom', path, message: `Le clip « ${clip.id} » anime une pièce absente (« ${part} »).` });
      else if (clipped.has(part)) context.addIssue({ code: 'custom', path, message: `La pièce « ${part} » est animée par deux clips (ou deux fois).` });
      clipped.add(part);
    }
    if (clip.keys[0]!.at !== 0) context.addIssue({ code: 'custom', path: [...path, 'keys'], message: `Le clip « ${clip.id} » commence par une clé à 0 s.` });
    clip.keys.forEach((key, k) => {
      if (k && key.at <= clip.keys[k - 1]!.at) context.addIssue({ code: 'custom', path: [...path, 'keys', k], message: `Les clés du clip « ${clip.id} » se suivent dans le temps.` });
      if (key.shares.length !== clip.parts.length) context.addIssue({ code: 'custom', path: [...path, 'keys', k], message: `Une clé du clip « ${clip.id} » donne une part par pièce.` });
    });
  });
  if (asset.skin) {
    if (asset.nodes[ids.get(asset.skin.node) ?? -1]?.kind !== 'group') context.addIssue({ code: 'custom', path: ['skin', 'node'], message: 'Le squelette vit dans un groupe de l’asset.' });
    if (asset.skin.clips.length + asset.config.clips.length > ASSET_CLIP_LIMIT) context.addIssue({ code: 'custom', path: ['skin', 'clips'], message: `Au plus ${ASSET_CLIP_LIMIT} clips par asset, animations du squelette comprises.` });
    for (const clip of asset.skin.clips) {
      if (clipIds.has(clip.id) || partIds.has(clip.id)) context.addIssue({ code: 'custom', path: ['skin', 'clips'], message: `L’animation « ${clip.id} » porte le nom d’une pièce ou d’un autre clip.` });
      clipIds.add(clip.id);
    }
  }
  // Parent chains end (no cycle).
  for (const node of asset.nodes) {
    const seen = new Set<string>([node.id]);
    for (let parent = node.parent; parent !== undefined; parent = asset.nodes[ids.get(parent) ?? -1]?.parent) {
      if (seen.has(parent)) { context.addIssue({ code: 'custom', path: ['nodes'], message: `Hiérarchie circulaire autour de « ${node.label} ».` }); return; }
      seen.add(parent);
    }
  }
};
export const meshAssetSchema = meshAssetShape.check(z.superRefine(refineAsset));

/*
 * The editor's check (docs/53 § 13): the same rules as `meshAssetSchema`, but a mesh, a face or a
 * positions array already found valid is not checked again. Meshes are never changed in place
 * (read-only types, new objects at each edit, unchanged faces shared): identity is enough, as for
 * `signless`. A brush touch on a mesh of 8 000 triangles checks the faces it painted, not all of them.
 */
const validMeshes = new WeakSet<object>();
const validFaces = new WeakSet<object>();
const validPositions = new WeakSet<object>();
const meshSkeleton = z.strictObject({
  positions: z.custom<readonly number[]>(value => Array.isArray(value)),
  faces: z.custom<MeshShape['faces']>(value => Array.isArray(value) && value.length <= MESH_ASSET_LIMITS.faces),
  nextFace: int(0, 10_000_001),
}).check(z.superRefine(refineMesh));
const assetSkeleton = z.extend(meshAssetShape, {
  nodes: z.array(z.extend(assetNodeSchema, { mesh: z.optional(z.custom<EditableMesh>(value => typeof value === 'object' && value !== null)) })).check(z.maxLength(MESH_ASSET_LIMITS.nodes)),
}).check(z.superRefine((asset, context) => refineAsset(asset as MeshAssetShape, context)));

function meshValid(mesh: EditableMesh): boolean {
  if (validMeshes.has(mesh)) return true;
  if (!validPositions.has(mesh.positions)) {
    if (!meshPositionsSchema.safeParse(mesh.positions).success) return false;
    validPositions.add(mesh.positions);
  }
  for (const face of mesh.faces) {
    if (validFaces.has(face)) continue;
    if (!meshFaceSchema.safeParse(face).success) return false;
    validFaces.add(face);
  }
  if (!meshSkeleton.safeParse(mesh).success) return false;
  validMeshes.add(mesh);
  return true;
}

/**
 * Throws as `meshAssetSchema.parse` would (same message, same path) when the document breaks a
 * rule; otherwise returns nothing — the document is kept as it is (no copy, defaults not filled).
 */
export function checkMeshAsset(asset: MeshAsset): void {
  const valid = assetSkeleton.safeParse(asset).success && asset.nodes.every(node => !node.mesh || meshValid(node.mesh));
  // On a refusal the full schema runs: it reports the problem where it is.
  if (!valid) meshAssetSchema.parse(asset);
}
export type MeshAsset = Omit<z.infer<typeof meshAssetSchema>, 'nodes'> & { nodes: AssetNode[] };
export type MeshAssetInput = z.input<typeof meshAssetSchema>;

/** The industrial palette of the atelier (docs/53 § 8.2), sRGB. */
export const industrialPalette: readonly { readonly label: string; readonly color: number; readonly roughness: number; readonly metalness: number }[] = [
  { label: 'Acier', color: 0x6c7a83, roughness: 0.5, metalness: 0.6 },
  { label: 'Aluminium', color: 0xb8c2c8, roughness: 0.4, metalness: 0.7 },
  { label: 'Fonte', color: 0x3a3f43, roughness: 0.8, metalness: 0.4 },
  { label: 'Cuivre', color: 0xb87333, roughness: 0.45, metalness: 0.7 },
  { label: 'Laiton', color: 0xc9a43c, roughness: 0.45, metalness: 0.7 },
  { label: 'Jaune sécurité', color: 0xe2b13c, roughness: 0.6, metalness: 0.1 },
  { label: 'Rouge sécurité', color: 0xc0392b, roughness: 0.6, metalness: 0.1 },
  { label: 'Vert machine', color: 0x4f7d5c, roughness: 0.6, metalness: 0.2 },
  { label: 'Bleu industriel', color: 0x2f5f8a, roughness: 0.6, metalness: 0.2 },
  { label: 'Plastique blanc', color: 0xe8eef0, roughness: 0.5, metalness: 0 },
  { label: 'Caoutchouc', color: 0x1b1f23, roughness: 0.95, metalness: 0 },
  { label: 'Béton', color: 0x8d8a84, roughness: 0.95, metalness: 0 },
  { label: 'Verre', color: 0xb4e3ee, roughness: 0.1, metalness: 0 },
  { label: 'Vert CRT', color: 0x5ee07a, roughness: 0.3, metalness: 0 },
  { label: 'Rouille', color: 0x8a4b2a, roughness: 0.9, metalness: 0.3 },
];

export const DEFAULT_MATERIAL: AssetMaterial = { label: 'Peinture', color: 0x8fa3ad, roughness: 0.7, metalness: 0.1 };

/** A new, empty asset. `id` comes from the caller (random in the browser, fixed in tests). */
export function newMeshAsset(id: string, label: string, now: string): MeshAsset {
  return meshAssetSchema.parse({
    format: MESH_ASSET_FORMAT, version: MESH_ASSET_VERSION, id, label, createdAt: now, updatedAt: now,
    materials: [DEFAULT_MATERIAL], nodes: [],
  });
}

/**
 * Reads an asset of any known version (explicit migrations, docs/06): version 1 becomes 2 (no
 * moving part). An unknown format or version is refused with a message.
 */
/** Meshes already known to hold no −0 (a mesh is never changed in place: identity is enough). */
const signless = new WeakSet<EditableMesh>();
const hasNegativeZero = (values: readonly number[]) => values.some(value => Object.is(value, -0));
const signed = (values: readonly number[]) => values.map(value => (Object.is(value, -0) ? 0 : value));

/**
 * The document without −0 anywhere (transforms, positions, UVs). JSON writes −0 as 0: without this,
 * the saved file or the source embedded in a published GLB would read back different from the
 * document edited (a mirror of a zero angle, a projection through the origin make −0). Returns the
 * same object when there is none; meshes already checked are skipped.
 */
export function withoutNegativeZero(asset: MeshAsset): MeshAsset {
  let changed = false;
  const nodes = asset.nodes.map(node => {
    let next = node;
    for (const key of ['position', 'rotation', 'scale'] as const) {
      if (hasNegativeZero(node[key])) next = { ...next, [key]: signed(node[key]) };
    }
    const mesh = node.mesh;
    if (mesh && !signless.has(mesh)) {
      const dirty = hasNegativeZero(mesh.positions) || mesh.faces.some(face => face.uvs && hasNegativeZero(face.uvs));
      if (dirty) {
        const clean: EditableMesh = {
          ...mesh,
          positions: signed(mesh.positions),
          faces: mesh.faces.map(face => (face.uvs && hasNegativeZero(face.uvs) ? { ...face, uvs: signed(face.uvs) } : face)),
        };
        signless.add(clean);
        next = { ...next, mesh: clean };
      } else signless.add(mesh);
    }
    if (next !== node) changed = true;
    return next;
  });
  return changed ? { ...asset, nodes } : asset;
}

export function migrateMeshAsset(raw: unknown): MeshAsset {
  const value = raw as { format?: unknown; version?: unknown } | undefined;
  if (value?.format !== MESH_ASSET_FORMAT) throw new Error('Ce fichier n’est pas un asset de l’atelier Meshs.');
  if (typeof value.version !== 'number' || value.version > MESH_ASSET_VERSION) throw new Error(`Version d’asset ${String(value.version)} inconnue : mettez AGI-R à jour.`);
  // 1 → 2: moving parts appear (`config.parts`, none in a version 1 asset). 2 → 3: collision boxes
  // appear (`collider` on nodes, none before). 3 → 4: notches of parts (`positions`, none before).
  // 4 → 5: clips (`config.clips`, none before). 5 → 6: arrival of clip keys (`ease`, absent: the
  // steady arrival version 5 played). 6 → 7: pictures of materials (`picture`, none
  // before). Each only adds optional data: the number changes.
  const migrated = value.version < MESH_ASSET_VERSION ? { ...value, version: MESH_ASSET_VERSION } : value;
  return meshAssetSchema.parse(migrated);
}

export function nextNodeId(asset: Pick<MeshAsset, 'nodes'>) {
  let serial = asset.nodes.length + 1;
  while (asset.nodes.some(node => node.id === `n${serial}`)) serial++;
  return `n${serial}`;
}

/** Children of a node (undefined: the roots), in document order. */
export function childrenOf(asset: Pick<MeshAsset, 'nodes'>, parent: string | undefined) {
  return asset.nodes.filter(node => node.parent === parent);
}

/** A node and everything under it. */
export function subtree(asset: Pick<MeshAsset, 'nodes'>, id: string): string[] {
  const out = [id];
  for (let i = 0; i < out.length; i++) for (const child of childrenOf(asset, out[i])) out.push(child.id);
  return out;
}

/** Column-major 4×4 matrix of a node's local transform (T · Rx · Ry · Rz · S, as three.js XYZ). */
export function localMatrix(node: Pick<AssetNode, 'position' | 'rotation' | 'scale'>): number[] {
  return compose(node.position, node.rotation, node.scale);
}

/** World matrix of a node (its parents' transforms applied). */
export function worldMatrix(asset: Pick<MeshAsset, 'nodes'>, id: string): number[] {
  const byId = new Map(asset.nodes.map(node => [node.id, node]));
  let node = byId.get(id);
  let matrix = node ? localMatrix(node) : localMatrix({ position: [0, 0, 0], rotation: [0, 0, 0], scale: [1, 1, 1] });
  for (let guard = 0; node?.parent !== undefined && guard < MESH_ASSET_LIMITS.nodes; guard++) {
    node = byId.get(node.parent);
    if (node) matrix = multiply(localMatrix(node), matrix);
  }
  return matrix;
}

/** Whether a node or one of its parents is hidden. */
export function hiddenInTree(asset: Pick<MeshAsset, 'nodes'>, id: string) {
  const byId = new Map(asset.nodes.map(node => [node.id, node]));
  for (let node = byId.get(id), guard = 0; node && guard <= MESH_ASSET_LIMITS.nodes; node = node.parent ? byId.get(node.parent) : undefined, guard++) {
    if (node.hidden) return true;
  }
  return false;
}

/** The editable mesh a node draws (its own, or the linked node's). */
export function meshOf(asset: Pick<MeshAsset, 'nodes'>, node: AssetNode): EditableMesh | undefined {
  if (node.mesh) return node.mesh;
  if (node.link) return asset.nodes.find(other => other.id === node.link)?.mesh;
  return undefined;
}

/** Resolves another asset of the library (references); undefined when it is missing. */
export type AssetResolver = (id: string, revision?: number) => MeshAsset | undefined;

/**
 * Every visible mesh of the asset in the asset's space, references to other assets expanded
 * (depth-first, at most 8 levels). Missing references are listed, never silently dropped.
 */
export function flattenAsset(asset: MeshAsset, resolve?: AssetResolver, depth = 0, only?: { nodes: ReadonlySet<string>; base: readonly number[] }): { meshes: { node: string; mesh: EditableMesh; materials: readonly AssetMaterial[] }[]; missing: string[] } {
  const meshes: { node: string; mesh: EditableMesh; materials: readonly AssetMaterial[] }[] = [];
  const missing: string[] = [];
  for (const node of asset.nodes) {
    // Collision boxes are not drawn (`colliderBoxes` reads them).
    if (node.kind !== 'mesh' || node.collider || hiddenInTree(asset, node.id)) continue;
    // `only`: some nodes, in the space of `base` (a moving part's node: its pieces in its frame).
    if (only && !only.nodes.has(node.id)) continue;
    const matrix = only ? multiply(only.base, worldMatrix(asset, node.id)) : worldMatrix(asset, node.id);
    const own = meshOf(asset, node);
    if (own) meshes.push({ node: node.id, mesh: applyMatrix(own, matrix), materials: asset.materials });
    else if (node.asset) {
      const other = depth < 8 ? resolve?.(node.asset.id, node.asset.revision) : undefined;
      if (!other) { missing.push(node.asset.id); continue; }
      const inner = flattenAsset(other, resolve, depth + 1);
      missing.push(...inner.missing);
      for (const item of inner.meshes) meshes.push({ node: node.id, mesh: applyMatrix(item.mesh, matrix), materials: item.materials });
    }
  }
  return { meshes, missing };
}

/** The asset ids a document references directly. */
export function directDependencies(asset: Pick<MeshAsset, 'nodes'>) {
  return [...new Set(asset.nodes.flatMap(node => (node.asset ? [node.asset.id] : [])))].sort();
}

/**
 * A reference cycle through the library if `asset` were saved as it is (the chain of ids), or
 * undefined. Saving such a document is refused (docs/53 § 15).
 */
export function dependencyCycle(asset: Pick<MeshAsset, 'id' | 'nodes'>, library: (id: string) => Pick<MeshAsset, 'id' | 'nodes'> | undefined): string[] | undefined {
  const visit = (id: string, path: string[]): string[] | undefined => {
    if (id === asset.id) return [...path, id];
    if (path.includes(id) || path.length > 32) return undefined;
    const other = library(id);
    for (const next of other ? directDependencies(other) : []) {
      const found = visit(next, [...path, id]);
      if (found) return found;
    }
    return undefined;
  };
  for (const id of directDependencies(asset)) {
    const found = visit(id, [asset.id]);
    if (found) return found;
  }
  return undefined;
}

/** Assets of the library that reference `id` (directly), to warn before a deletion. */
export function dependents(id: string, library: readonly Pick<MeshAsset, 'id' | 'nodes'>[]) {
  return library.filter(other => other.id !== id && directDependencies(other).includes(id)).map(other => other.id);
}

export interface AssetSummary {
  readonly triangles: number;
  readonly meshes: number;
  readonly materials: number;
  /** Draw calls of the published model: one per material of the fixed body and of each moving part. */
  readonly drawCalls: number;
  readonly size: Vec3;
  readonly center: Vec3;
  readonly missing: readonly string[];
}

/** Size, triangles and materials of the visible asset (calculated, docs/53 § 10). */
export function summarize(asset: MeshAsset, resolve?: AssetResolver): AssetSummary {
  const { meshes, missing } = flattenAsset(asset, resolve);
  const whole = joinMeshes(meshes.map(item => item.mesh));
  const box = meshBounds(whole);
  const size: Vec3 = box ? [box.max[0] - box.min[0], box.max[1] - box.min[1], box.max[2] - box.min[2]] : [0, 0, 0];
  const center: Vec3 = box ? [(box.max[0] + box.min[0]) / 2, (box.max[1] + box.min[1]) / 2, (box.max[2] + box.min[2]) / 2] : [0, 0, 0];
  const key = (item: typeof meshes[number], material: number) => `${item.materials === asset.materials ? '' : item.node}:${material}`;
  const used = new Set(meshes.flatMap(item => item.mesh.faces.map(face => key(item, face.material))));
  // A moving part is a mesh of its own in the published model: its materials are drawn apart.
  const partNodes = new Set(asset.config.parts.map(part => part.node));
  const byId = new Map(asset.nodes.map(node => [node.id, node]));
  const ownerOf = (id: string) => {
    for (let node = byId.get(id), guard = 0; node && guard < 64; node = node.parent === undefined ? undefined : byId.get(node.parent), guard++) if (partNodes.has(node.id)) return node.id;
    return '';
  };
  const calls = new Set(meshes.flatMap(item => item.mesh.faces.map(face => `${ownerOf(item.node)}|${key(item, face.material)}`)));
  return { triangles: triangleCount(whole), meshes: meshes.length, materials: used.size, drawCalls: Math.max(1, calls.size), size, center, missing };
}

/**
 * Budget advice for the asset's family (never a block: docs/53 § 13). `over` when the triangles
 * exceed the family's indicative range; `refused` only past the engine's hard limit for models.
 */
export function budgetAdvice(asset: Pick<MeshAsset, 'family'>, triangles: number) {
  const [low, high] = assetFamilies[asset.family].triangles;
  if (triangles > MODEL_LIMITS.triangles) return { level: 'refused' as const, text: `${triangles} triangles : le moteur accepte ${MODEL_LIMITS.triangles} triangles au plus par modèle.` };
  if (triangles > high) return { level: 'over' as const, text: `${triangles} triangles : au-dessus de la cible « ${assetFamilies[asset.family].label} » (${low}–${high}). Possible, mais à justifier.` };
  return { level: 'ok' as const, text: `${triangles} triangles : dans la cible « ${assetFamilies[asset.family].label} » (${low}–${high}).` };
}

/**
 * The asset source as the GLB carries it (root node extras `agirMeshAsset`): the full document,
 * so a room bundle or a Blender round trip keeps everything needed to edit it again.
 */
export function readEmbeddedAsset(extras: Record<string, unknown> | undefined): MeshAsset | undefined {
  const value = extras?.agirMeshAsset;
  if (typeof value !== 'string') return undefined;
  try {
    // A source embedded by an earlier version is migrated, like a stored one.
    return migrateMeshAsset(JSON.parse(value));
  } catch {
    return undefined;
  }
}

/**
 * The clips once the parts not in `parts` are gone (a part removed, or its node deleted): their
 * column leaves every key, and a clip left with no part goes. The same array when nothing changes.
 */
export function keepClipParts(clips: readonly AssetClip[], parts: readonly Pick<AssetPart, 'id'>[]): AssetClip[] {
  const ids = new Set(parts.map(part => part.id));
  if (clips.every(clip => clip.parts.every(part => ids.has(part)))) return clips as AssetClip[];
  return clips.flatMap(clip => {
    const kept = clip.parts.flatMap((part, index) => ids.has(part) ? [index] : []);
    if (kept.length === clip.parts.length) return [clip];
    if (!kept.length) return [];
    return [{ ...clip, parts: kept.map(index => clip.parts[index]!), keys: clip.keys.map(key => ({ ...key, shares: kept.map(index => key.shares[index]!) })) }];
  });
}
