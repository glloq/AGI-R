/**
 * What the scene of a level holds, recensed once from the real view (rendering/resource-census.ts)
 * and handed to the pure analysis as plain data: keys and figures, no Three.js object. Shared
 * geometries and textures appear once in `geometries` / `textures`; each entity names the keys it
 * uses, so a level total counts a shared resource once while each instance still draws.
 */
export interface EntityCensus {
  /** Triangles drawn by this entity's meshes (an instanced mesh counts every instance). */
  readonly triangles: number;
  /** Meshes drawn: one draw call each in the edit view (an upper bound for the game). */
  readonly meshes: number;
  readonly geometries: readonly string[];
  readonly materials: readonly string[];
  readonly textures: readonly string[];
}

export interface GlobalCensus extends EntityCensus {
  /** Drawn only with this room of the plan (its place in it), or, past the last one, the outside of the building (docs/162). */
  readonly zones?: readonly number[] | undefined;
  /** Where it stands on the ground (m), to know which pictures show it; none: every one. */
  readonly at?: { readonly x: number; readonly z: number; readonly radius: number } | undefined;
  readonly id: string;
  readonly label: string;
}

export interface SceneCensus {
  /** By entity id. */
  readonly entities: ReadonlyMap<string, EntityCensus>;
  /** Drawn whatever the room: the robot and its parts. */
  readonly global: readonly GlobalCensus[];
  readonly geometries: ReadonlyMap<string, { readonly bytes: number; readonly triangles: number }>;
  readonly textures: ReadonlyMap<string, { readonly bytes: number; readonly label: string }>;
  /**
   * The view drew one object per entity (edit view). False in play: the static decor is merged
   * by material and only its batches are known (listed in `global`).
   */
  readonly perEntity: boolean;
}

export const EMPTY_ENTITY_CENSUS: EntityCensus = { triangles: 0, meshes: 0, geometries: [], materials: [], textures: [] };
