import { ShaderChunk, type MeshStandardMaterial } from 'three';
import { patchShader } from '../shader-patch';

/**
 * « Reflectivity » of walls, floors and ceilings (greg, 2026-12-17): how much of the light a face
 * sends back as a highlight, from a plain painted face (0) to a polished, mirror-like one (1).
 *
 * It replaces the « Métal » effect, which handed the value to Three.js as `metalness`: with no
 * environment to reflect (every profile but Qualité), a metallic face loses its own colour and
 * turns dark. Here the face keeps its colour and its lamps' light; only its highlight grows, and
 * the environment of Qualité is mirrored in proportion. The value is still saved as `metalness`
 * (no conversion of the levels): 0 gives the plain look Three.js draws for a non-metal.
 *
 * Cost: three arithmetic operations in the lighting the material computes anyway. One uniform per
 * material, so every reflectivity shares one shader program; no pass, no texture, no environment.
 */

/** Highest share of the face's own colour given up to its highlight (a mirror never turns black). */
export const REFLECTIVITY_DIFFUSE_LOSS = 0.5;
/** Share of the face's colour in a full-reflectivity highlight (a brass plate shines golden, a steel one white). */
export const REFLECTIVITY_TINT = 0.35;

/** Where the lit material is set up (its colour and highlight colour are known there). */
const ANCHOR = '#include <lights_physical_fragment>';
/** The line of Three.js r187 the patch follows: the highlight colour of a non-metal. */
const SPECULAR = 'material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );';
const UNIFORM = 'uniform float agiReflectivity;';

const CODE = `${ANCHOR}
// Reflectivity of the surface (surfaces/reflectivity.ts).
material.specularColorBlended = mix( material.specularColorBlended, mix( vec3( 1.0 ), diffuseColor.rgb, ${REFLECTIVITY_TINT.toFixed(2)} ), agiReflectivity );
material.diffuseContribution *= 1.0 - ${REFLECTIVITY_DIFFUSE_LOSS.toFixed(2)} * agiReflectivity;`;

/** Reflectivity of a material (0 when it has none of its own). */
export const reflectivityOf = (material: MeshStandardMaterial): number => material.userData.agiReflectivity ?? 0;

/**
 * Gives `value` (0..1) to a surface material as reflectivity. The material stays a non-metal for
 * Three.js (`metalness` 0); 0 leaves it unpatched, exactly as before.
 */
export function applyReflectivity(material: MeshStandardMaterial, value: number) {
  const reflectivity = Math.min(1, Math.max(0, value));
  material.metalness = 0;
  material.userData.agiReflectivity = reflectivity;
  if (reflectivity <= 0) return material;
  if (!ShaderChunk.lights_physical_fragment.includes(SPECULAR)) throw new Error('Three.js : couleur des reflets inattendue (reflectivity).');
  const uniform = { value: reflectivity };
  patchShader(material, 'agiReflectivityPatch', ANCHOR, shader => {
    shader.uniforms.agiReflectivity = uniform;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${UNIFORM}`)
      .replace(ANCHOR, CODE);
  });
  return material;
}
