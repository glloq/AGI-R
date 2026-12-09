import { Float32BufferAttribute, type BufferGeometry, type MeshStandardMaterial } from 'three';
import { BD_UNIFORM, bdTones } from './bd-tones';
import { patchShader } from './shader-patch';

/**
 * Ink line at the foot of what stands on the floor (lot GR-4, docs/61): walls, doors and objects.
 *
 * The ink outline (rendering/outline.ts) is a hull pushed outwards on screen: at the foot of an
 * object it falls on the floor, which is nearer to the eye there, and the floor hides it. The
 * line under a piece of furniture went missing, and walls have no outline at all.
 *
 * The line is drawn on the object itself instead: the lowest few pixels of its sides are inked
 * by the material that draws them anyway. Each vertex knows its height above the base of its
 * object (one float, `agiFoot`, computed once when the geometry is built); the fragment compares
 * it with the width of the line measured in pixels (`fwidth`). No pass, no draw call, no texture:
 * a few operations per pixel of the inked materials, and a varying.
 *
 * The line has the width of the outline at the same distance (see `INK_GLSL`), so it joins the
 * outline of the sides into one contour. It follows « mode BD » with the flat tones.
 */

/** Per-vertex height above the base of the object, plus one (0: the face takes no ink). */
export const FOOT = 'agiFoot';

/**
 * Line width as a share of the full width, by distance to the eye (metres): full up to
 * {@link INK_FULL}, then thinner with the distance, down to {@link INK_FAR} of it. Far objects
 * keep their details visible (lot GR-4). Shared by the outline and the foot line.
 */
export const INK_FULL = 2.5;
export const INK_FAR = 0.2;
export const INK_GLSL = `float agiInkScale( float depth ) { return clamp( ${INK_FULL.toFixed(1)} / max( depth, 0.01 ), ${INK_FAR.toFixed(2)}, 1.0 ); }`;

/** Width of the full line in drawn pixels (the outline sets it with the size of the picture). */
export const inkWidth = { value: 5.5 };

/**
 * Sets `agiFoot` on a geometry centred on its object (base at −`height`/2): the sides get their
 * height above the base, faces turned up or down get none (a low plate would be black on top).
 */
export function setFoot(geometry: BufferGeometry, height: number) {
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const data = new Float32Array(position.count);
  for (let i = 0; i < position.count; i++) {
    if (Math.abs(normal.getY(i)) < 0.5) data[i] = position.getY(i) + height / 2 + 1;
  }
  geometry.setAttribute(FOOT, new Float32BufferAttribute(data, 1));
  return geometry;
}

/** Foot values of a list of positions and normals (painted faces, batches). */
export function footOf(y: number, ny: number, height: number) {
  return Math.abs(ny) < 0.5 ? y + height / 2 + 1 : 0;
}

const VERTEX_ANCHOR = '#include <begin_vertex>';
const FRAGMENT_ANCHOR = '#include <tonemapping_fragment>';
/** Linear colour of the ink (0x06060a, the colour of the outline). */
const INK = 'vec3( 0.0018, 0.0018, 0.0033 )';

/** Inks the foot of what a material draws, where its geometry carries `agiFoot` (once). */
export function patchFeet(material: MeshStandardMaterial) {
  return patchShader(material, 'agiInkFeet', FRAGMENT_ANCHOR, shader => {
    if (!shader.vertexShader.includes(VERTEX_ANCHOR)) throw new Error(`Three.js : « ${VERTEX_ANCHOR} » introuvable, correctif agiInkFeet non appliqué.`);
    shader.uniforms.agiBdTones = bdTones;
    shader.uniforms.agiInkWidth = inkWidth;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nattribute float ${FOOT};\nvarying float vAgiFoot;`)
      .replace(VERTEX_ANCHOR, `${VERTEX_ANCHOR}\n\tvAgiFoot = ${FOOT};`);
    // The flat tones may have declared their uniform already.
    const tones = shader.fragmentShader.includes(BD_UNIFORM) ? '' : `\n${BD_UNIFORM}`;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying float vAgiFoot;\nuniform float agiInkWidth;${tones}\n${INK_GLSL}`)
      .replace(FRAGMENT_ANCHOR, `if ( vAgiFoot > 0.5 && agiBdTones > 0.5 ) {
        float agiFootPixel = max( fwidth( vAgiFoot ), 1e-5 );
        float agiFootLine = max( agiInkWidth * agiInkScale( vViewPosition.z ), 1.0 ) * agiFootPixel;
        gl_FragColor.rgb = mix( ${INK}, gl_FragColor.rgb, smoothstep( agiFootLine - agiFootPixel, agiFootLine, vAgiFoot - 1.0 ) );
      }
      ${FRAGMENT_ANCHOR}`);
  });
}
