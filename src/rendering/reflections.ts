import { MeshStandardMaterial, ShaderChunk, type Mesh, type Object3D, type Texture } from 'three';

/**
 * Environment reflections on what can show them only (docs/engine/25, ADR 0061). A material reads
 * the environment when it is smooth or metallic enough; every other lit material (walls, floors,
 * painted and matte props) is drawn without it, with the shader of the other profiles. Given to
 * the whole scene, the environment was read at every pixel of every frame for a reflection no
 * rough face shows.
 */
export const REFLECTIVE = { roughness: 0.45, metalness: 0.4 } as const;

/** The line of Three.js r187 that adds the environment's diffuse light to a lit material. */
const IRRADIANCE = 'iblIrradiance += getIBLIrradiance( geometryNormal );';

/**
 * The chunk without the diffuse light of the environment: a reflective material shows the
 * reflection and nothing else. With it, the environment lit the robot and the metal of a dark
 * room like a lamp no room has, in the « Qualité » profile only. Throws when Three.js changed
 * the code it patches.
 */
export function patchReflectionChunk(chunk: string) {
  if (!chunk.includes(IRRADIANCE)) throw new Error('Three.js : éclairage par l’environnement inattendu (reflections).');
  return chunk.replace(IRRADIANCE, '// Reflections only: the environment lights nothing (reflections.ts).');
}

let installed = false;

/** Installs the patch once, before any lit material is compiled (View imports it first). */
export function installSpecularReflections() {
  if (installed) return;
  installed = true;
  ShaderChunk.lights_fragment_maps = patchReflectionChunk(ShaderChunk.lights_fragment_maps);
}

export const reflective = (material: { readonly roughness: number; readonly metalness: number }) =>
  material.roughness <= REFLECTIVE.roughness || material.metalness >= REFLECTIVE.metalness;

/**
 * Gives `environment` to the reflective materials under `root` and takes it from the others
 * (`null`: from all). A material whose environment changes is compiled again, so this runs when
 * the room, its lighting or the profile changes, never per frame. Returns how many materials
 * read the environment.
 */
export function applyReflections(root: Object3D, environment: Texture | null, intensity: number) {
  const seen = new Set<MeshStandardMaterial>();
  let reading = 0;
  root.traverse(node => {
    const mesh = node as Mesh;
    if (!mesh.isMesh) return;
    for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      if (!(material instanceof MeshStandardMaterial) || seen.has(material)) continue;
      seen.add(material);
      // Surfaces carry their « Reflectivity » apart from Three.js' metalness (surfaces/reflectivity.ts).
      const metalness = (material.userData.agiReflectivity as number | undefined) ?? material.metalness;
      const wanted = environment && reflective({ roughness: material.roughness, metalness }) ? environment : null;
      if (material.envMap !== wanted) {
        material.envMap = wanted;
        material.needsUpdate = true;
      }
      material.envMapIntensity = intensity;
      if (wanted) reading++;
    }
  });
  return reading;
}
