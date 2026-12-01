import { Plane, ShaderChunk, ShaderLib, Vector3, Vector4, type Camera } from 'three';

/**
 * Per-spot clip plane for the projector's images in mirrors (lot O2, docs/27 § 4.2). A mirror
 * image of the projector stands behind the mirror: its light must reach only what lies in front
 * of the mirror. One patch of Three.js's spot light loop (lit materials) multiplies each spot
 * that has both a shadow and a map — only the photo projections have both, and Three.js puts
 * them first — by a step on a plane given in view space. Unused planes (0, 0, 0, 1) clip nothing.
 */
export const CLIPPED_SPOTS = 4;

/**
 * Layer of the lens meshes (lot O3): drawn by the view camera and seen by the direct projector's
 * shadow camera only. The lens stops the unbent light of the projector; its image (a spot of its
 * own, behind or beyond the lens) goes through it.
 */
export const OPTIC_LAYER = 1;
const planes = Array.from({ length: CLIPPED_SPOTS }, () => new Vector4(0, 0, 0, 1));
let installed = false;

/** Installs the patch once, before any lit material is compiled (View imports it first). */
export function installProjectionClip() {
  if (installed) return;
  installed = true;
  ShaderChunk.lights_pars_begin += `\nuniform vec4 projectionClip[ ${CLIPPED_SPOTS} ];\n`;
  const marker = '#undef SPOT_LIGHT_MAP_INDEX';
  if (!ShaderChunk.lights_fragment_begin.includes(marker)) throw new Error('Three.js : boucle des spots inattendue (projectionClip).');
  ShaderChunk.lights_fragment_begin = ShaderChunk.lights_fragment_begin.replace(marker, `${marker}
		#if ( UNROLLED_LOOP_INDEX < NUM_SPOT_LIGHT_SHADOWS_WITH_MAPS ) && ( UNROLLED_LOOP_INDEX < ${CLIPPED_SPOTS} )
		directLight.color *= step( 0.0, dot( projectionClip[ UNROLLED_LOOP_INDEX ].xyz, geometryPosition ) + projectionClip[ UNROLLED_LOOP_INDEX ].w );
		#endif`);
  // Materials clone these uniforms with a shallow copy of the array: the Vector4s stay shared.
  for (const key of ['lambert', 'phong', 'standard', 'physical', 'toon'] as const) {
    const shader = ShaderLib[key];
    if (shader) shader.uniforms.projectionClip = { value: planes };
  }
}

const plane = new Plane();
const normal = new Vector3();

/**
 * Sets the clip planes for this frame, in the order of the projection spots that are visible:
 * world planes `dot(normal, p) + offset >= 0`, or undefined for no clip. View space follows the
 * camera, so this runs before each render.
 */
export function setProjectionClip(world: readonly ({ normal: readonly [number, number, number]; offset: number } | undefined)[], camera: Camera) {
  for (let i = 0; i < CLIPPED_SPOTS; i++) {
    const entry = world[i];
    if (!entry) {
      planes[i]!.set(0, 0, 0, 1);
      continue;
    }
    plane.set(normal.set(...entry.normal), entry.offset).applyMatrix4(camera.matrixWorldInverse);
    planes[i]!.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
  }
}
