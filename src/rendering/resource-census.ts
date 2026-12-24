import * as T from 'three';
import type { EntityCensus, GlobalCensus, SceneCensus } from '../content/resources/census';
import { textureBytes } from './texture-memory';

/**
 * Scene census of the Resource Monitor (docs/51 § 7): what the real view holds, entity by entity,
 * read on demand (never per frame) from the objects the view already built. Shared geometries and
 * textures are keyed by uuid, so the analysis counts them once. Lab tools (gizmo, grid, selection,
 * helpers, previews) are never in the roots it is given.
 */
export interface CensusRoots {
  readonly entities: readonly { readonly id: string; readonly object: T.Object3D }[];
  readonly global: readonly { readonly id: string; readonly label: string; readonly object: T.Object3D; readonly zones?: readonly number[] | undefined }[];
  readonly perEntity: boolean;
}

function textureLabel(texture: T.Texture) {
  if (texture.name) return texture.name;
  const image = texture.image as { width?: number; height?: number } | undefined;
  return image?.width && image?.height ? `Texture ${image.width}×${image.height}` : 'Texture';
}

export function sceneCensus(roots: CensusRoots): SceneCensus {
  const geometries = new Map<string, { bytes: number; triangles: number }>();
  const textures = new Map<string, { bytes: number; label: string }>();
  // An entity's object may hold another entity's (a lamp on its ceiling): each is counted alone.
  const own = new Set<T.Object3D>(roots.entities.map(item => item.object));

  function count(root: T.Object3D): EntityCensus {
    let triangles = 0;
    let meshes = 0;
    const geometryKeys = new Set<string>();
    const materialKeys = new Set<string>();
    const textureKeys = new Set<string>();
    const visit = (object: T.Object3D) => {
      const mesh = object as T.Mesh;
      if (mesh.isMesh && mesh.geometry) {
        const geometry = mesh.geometry;
        const position = geometry.getAttribute('position');
        const indexed = geometry.index?.count ?? position?.count ?? 0;
        const drawn = Math.min(indexed, geometry.drawRange.count);
        const instances = (mesh as T.InstancedMesh).isInstancedMesh ? (mesh as T.InstancedMesh).count : 1;
        const perInstance = Math.floor(drawn / 3);
        triangles += perInstance * instances;
        meshes++;
        geometryKeys.add(geometry.uuid);
        if (!geometries.has(geometry.uuid)) {
          const arrays = new Set<ArrayBufferLike | ArrayLike<number>>();
          let bytes = 0;
          for (const attribute of Object.values(geometry.attributes)) {
            const array = (attribute as T.InterleavedBufferAttribute).isInterleavedBufferAttribute
              ? (attribute as T.InterleavedBufferAttribute).data.array : (attribute as T.BufferAttribute).array;
            if (arrays.has(array)) continue;
            arrays.add(array);
            bytes += (array as ArrayBufferView).byteLength ?? 0;
          }
          if (geometry.index) bytes += (geometry.index.array as ArrayBufferView).byteLength;
          geometries.set(geometry.uuid, { bytes, triangles: perInstance });
        }
        for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
          if (!material) continue;
          materialKeys.add(material.uuid);
          const found: T.Texture[] = [];
          for (const value of Object.values(material)) if (value instanceof T.Texture) found.push(value);
          const uniforms = (material as T.ShaderMaterial).uniforms;
          if (uniforms) for (const uniform of Object.values(uniforms)) if (uniform?.value instanceof T.Texture) found.push(uniform.value);
          for (const texture of found) {
            textureKeys.add(texture.uuid);
            if (!textures.has(texture.uuid)) textures.set(texture.uuid, { bytes: textureBytes(texture), label: textureLabel(texture) });
          }
        }
      }
      for (const child of object.children) if (!own.has(child)) visit(child);
    };
    visit(root);
    return { triangles, meshes, geometries: [...geometryKeys], materials: [...materialKeys], textures: [...textureKeys] };
  }

  /** The ground a merged piece of the decor covers; undefined when it is drawn from everywhere. */
  function place(object: T.Object3D) {
    const mesh = object as T.Mesh;
    if (!mesh.isMesh || !mesh.frustumCulled) return undefined;
    if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
    if ((mesh as T.InstancedMesh).isInstancedMesh && !(mesh as T.InstancedMesh).boundingSphere) (mesh as T.InstancedMesh).computeBoundingSphere();
    const sphere = ((mesh as T.InstancedMesh).boundingSphere ?? mesh.geometry.boundingSphere)!.clone().applyMatrix4(mesh.matrixWorld);
    return { x: sphere.center.x, z: sphere.center.z, radius: sphere.radius };
  }

  const entities = new Map<string, EntityCensus>();
  for (const { id, object } of roots.entities) {
    const found = count(object);
    const known = entities.get(id);
    // A kit-packed visual and its own object: merged under the entity.
    entities.set(id, known ? {
      triangles: known.triangles + found.triangles, meshes: known.meshes + found.meshes,
      geometries: [...new Set([...known.geometries, ...found.geometries])], materials: [...new Set([...known.materials, ...found.materials])],
      textures: [...new Set([...known.textures, ...found.textures])],
    } : found);
  }
  const global: GlobalCensus[] = roots.global.map(item => ({ id: item.id, label: item.label, ...(item.zones === undefined ? {} : { zones: item.zones }), at: place(item.object), ...count(item.object) }));
  return { entities, global, geometries, textures, perEntity: roots.perEntity };
}
