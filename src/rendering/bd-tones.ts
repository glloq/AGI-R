import type { MeshStandardMaterial } from 'three';
import { patchShader } from './shader-patch';

/**
 * Flat tones of the comic look (« mode BD »): the light an object receives is gathered in a few
 * bands, like the flat tints of a printed page, instead of a continuous gradient.
 *
 * It is a handful of arithmetic operations at the end of the lighting the material computes anyway: no
 * texture read, no extra pass, no extra program (the patched material replaces the plain one). Only the diffuse light of the lamps is banded; the colour of the object, its
 * textures, the ambient light, highlights, glows and shadow tests are left as they are.
 */

/*
 * One tone per doubling of the light. Measured in the rooms of the game, the light of the lamps
 * on a face goes from 0 to more than 4 times its colour: steps of equal size would be invisible
 * on the bright faces and coarse on the dark ones. One tone per doubling is what the eye reads as
 * « lit, half-lit, in shadow », and it is what the shader reads for free in a float (see TONES).
 */

/** Share of a tone, on a logarithmic scale, over which it turns into the next (0: a hard edge, which shimmers; 0.12 → 0.18, lot GR-5e: the rings of a pool of light blend a little). */
const TONE_EDGE = 0.18;
/** Share of the flat tone in the result; the rest keeps the plain gradient. */
const TONE_STRENGTH = 0.7;

/**
 * 1 while the flat tones are drawn, 0 for the plain lighting. One uniform for every patched
 * material: switching the mode rebuilds no shader.
 */
export const bdTones = { value: 1 };
/** Its declaration in a shader: the foot ink (rendering/ink-feet.ts) reads it too, declared once. */
export const BD_UNIFORM = 'uniform float agiBdTones;';

const ANCHOR = 'vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;';
const LUMA = 'vec3( 0.2126, 0.7152, 0.0722 )';

/** √2 and its inverse: the flat value of a tone is the middle of its doubling, on a logarithmic scale. */
const TONE_HIGH = Math.SQRT2;
const TONE_LOW = Math.SQRT1_2;
/** The edge of a tone as a share of the mantissa (1 to 2) of the light: 2^TONE_EDGE − 1. */
const TONE_EDGE_MANTISSA = 2 ** TONE_EDGE - 1;

/**
 * A tone is one doubling of the light: every light between 2^n and 2^(n+1) is drawn as √2 · 2^n,
 * the previous tone turning into this one over a short edge. The result is the light times a
 * factor between 0.71 and 1.41: an object is never darkened to black nor lit where it was not.
 *
 * No logarithm nor power is computed (they were most of the cost of the tones once walls and
 * floors got them, ADR 0136): a float already holds its doubling and its place inside it, as
 * exponent and mantissa. The mantissa alone, read as a number from 1 to 2, gives the factor.
 *
 * The light is the lit colour divided by the colour of the surface, texture included. The floor
 * of that division is far under the darkest texel of a wall or floor texture: a higher one made
 * the edge of a tone follow the grain of the texture (measured on a dark floor, ADR 0135).
 */
const TONES = `
{
  float agiToneLight = dot( reflectedLight.directDiffuse, ${LUMA} ) / max( dot( material.diffuseContribution, ${LUMA} ), 0.0005 );
  float agiToneMantissa = intBitsToFloat( ( floatBitsToInt( max( agiToneLight, 0.00001 ) ) & 0x007FFFFF ) | 0x3F800000 );
  float agiToneFlat = mix( ${TONE_LOW.toFixed(7)}, ${TONE_HIGH.toFixed(7)}, smoothstep( 1.0, ${(1 + TONE_EDGE_MANTISSA).toFixed(4)}, agiToneMantissa ) ) / agiToneMantissa;
  reflectedLight.directDiffuse *= mix( 1.0, agiToneFlat, agiBdTones * ${TONE_STRENGTH.toFixed(2)} );
}
`;

/** Gives the flat tones to a material (once). It composes with the other shader patches of the engine. */
export function patchTones(material: MeshStandardMaterial) {
  return patchShader(material, 'agiBdTones', ANCHOR, shader => {
    shader.uniforms.agiBdTones = bdTones;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', shader.fragmentShader.includes(BD_UNIFORM) ? '#include <common>' : `#include <common>\n${BD_UNIFORM}`)
      .replace(ANCHOR, `${TONES}${ANCHOR}`);
  });
}
