import { Vector3, type MeshStandardMaterial, type Texture } from 'three';
import { patchShader } from '../shader-patch';

const MAP = '#include <map_fragment>';
const ROUGHNESS = '#include <roughnessmap_fragment>';

/** One grain picture every half metre of the surface (64 texels: about 8 mm each). */
export const GRAIN_LITE_SIZE = 0.5;

/**
 * The default grain of the built-in surfaces (greg, 2026-12-18): walls and floors stop looking
 * smooth and glossy under the lamps, for one more texture read per pixel. Unlike the authored grain
 * (material-grain.ts: projected on the 3 axes, tilted normals, derivatives), it reuses the face's
 * texture coordinates and only shakes the tone and the roughness, so the highlight breaks up into
 * small spots instead of a smooth sheen. Same shared 64² image as the grain, no image more.
 */
export function patchGrainLite(material: MeshStandardMaterial, grain: Texture, tile: number, strength = 1) {
  return patchShader(material, 'agiGrainLitePatch', MAP, shader => {
    if (!shader.fragmentShader.includes(ROUGHNESS)) throw new Error('Ancre de rugosité du grain par défaut absente.');
    shader.uniforms.agiGrainLiteMap = { value: grain };
    // x: repeats per texture tile, y: tone, z: roughness swing.
    shader.uniforms.agiGrainLite = { value: new Vector3(tile / GRAIN_LITE_SIZE, 0.22 * strength, 0.35 * strength) };
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D agiGrainLiteMap;\nuniform vec3 agiGrainLite;\nfloat agiGrainLiteTone = 0.0;')
      .replace(MAP, `${MAP}
        #if defined(USE_MAP) && defined(AGI_GRAIN_LITE)
          agiGrainLiteTone = texture2D(agiGrainLiteMap, vMapUv * agiGrainLite.x).r - 0.5;
          diffuseColor.rgb *= 1.0 + agiGrainLiteTone * agiGrainLite.y;
        #endif
      `)
      .replace(ROUGHNESS, `${ROUGHNESS}
        #ifdef AGI_GRAIN_LITE
          roughnessFactor = clamp(roughnessFactor - agiGrainLiteTone * agiGrainLite.z, 0.0, 1.0);
        #endif
      `);
  });
}

/** On in Normal and Qualité, off in Éco (like the relief): the material recompiles once without the read. */
export function showGrainLite(material: MeshStandardMaterial, on: boolean) {
  const defines = material.defines ??= {};
  if (Object.hasOwn(defines, 'AGI_GRAIN_LITE') === on) return;
  if (on) defines.AGI_GRAIN_LITE = '';
  else delete defines.AGI_GRAIN_LITE;
  material.needsUpdate = true;
}
