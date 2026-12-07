import type { MeshStandardMaterial } from 'three';

/**
 * Flat tones of the comic look (« mode BD »): the light an object receives is gathered in a few
 * bands, like the flat tints of a printed page, instead of a continuous gradient.
 *
 * It is ten arithmetic operations at the end of the lighting the material computes anyway: no
 * texture read, no extra pass, no extra program (the patched material replaces the plain one). Only the diffuse light of the lamps is banded; the colour of the object, its
 * textures, the ambient light, highlights, glows and shadow tests are left as they are.
 */

/**
 * Tones per doubling of the light. Measured in the rooms of the game, the light of the lamps on
 * a face goes from 0 to more than 4 times its colour: steps of equal size would be invisible on
 * the bright faces and coarse on the dark ones. One tone per doubling is what the eye reads as
 * « lit, half-lit, in shadow ».
 */
export const TONES_PER_DOUBLING = 1;
/** Share of a tone over which it turns into the next (0: a hard edge, which shimmers). */
const TONE_EDGE = 0.12;
/** Share of the flat tone in the result; the rest keeps the plain gradient. */
const TONE_STRENGTH = 0.7;

/**
 * 1 while the flat tones are drawn, 0 for the plain lighting. One uniform for every patched
 * material: switching the mode rebuilds no shader.
 */
export const bdTones = { value: 1 };

const ANCHOR = 'vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;';
const LUMA = 'vec3( 0.2126, 0.7152, 0.0722 )';

/**
 * The light is read on a logarithmic scale, where a tone is one step: each step is replaced by
 * its middle, reached over a short edge. The result is the light times 2^(middle − light), a
 * factor between 0.71 and 1.41: an object is never darkened to black nor lit where it was not.
 *
 * The light is the lit colour divided by the colour of the surface, texture included. The floor
 * of that division is far under the darkest texel of a wall or floor texture: a higher one made
 * the edge of a tone follow the grain of the texture (measured on a dark floor, ADR 0130).
 */
const TONES = `
{
  float agiToneLight = dot( reflectedLight.directDiffuse, ${LUMA} ) / max( dot( material.diffuseContribution, ${LUMA} ), 0.0005 );
  float agiToneStep = log2( max( agiToneLight, 0.00001 ) ) * ${TONES_PER_DOUBLING.toFixed(1)};
  float agiToneFlat = floor( agiToneStep ) - 0.5 + smoothstep( 0.0, ${TONE_EDGE.toFixed(2)}, fract( agiToneStep ) );
  reflectedLight.directDiffuse *= mix( 1.0, exp2( ( agiToneFlat - agiToneStep ) * ${(1 / TONES_PER_DOUBLING).toFixed(2)} ), agiBdTones * ${TONE_STRENGTH.toFixed(2)} );
}
`;

/** Gives the flat tones to a material (once). It composes with the other shader patches of the engine. */
export function patchTones(material: MeshStandardMaterial) {
  if (material.userData.agiBdTones) return false;
  material.userData.agiBdTones = true;
  const previous = material.onBeforeCompile.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    previous(shader, renderer);
    if (!shader.fragmentShader.includes(ANCHOR)) throw new Error('Mode BD : point d’insertion du shader introuvable (version de Three.js ?).');
    shader.uniforms.agiBdTones = bdTones;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float agiBdTones;')
      .replace(ANCHOR, `${TONES}${ANCHOR}`);
  };
  const key = material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey = () => `${key()}|agi-bd-tones`;
  material.needsUpdate = true;
  return true;
}
