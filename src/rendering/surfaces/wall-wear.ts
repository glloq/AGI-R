import type { MeshStandardMaterial } from 'three';
import { SHADE } from '../ink-feet';
import { patchShader } from '../shader-patch';

/**
 * Walls less uniform (GRAPHISME-4, docs/257): a little darker at the bottom than at the top, grime
 * along the floor and a few thin runs under the ceiling. Worked out from the distances to the floor
 * and to the ceiling the walls already carry for their soft shade (`agiFoot`, ink-feet.ts): no
 * texture read, no data more. Only the faces with that shade have it; off in Éco.
 *
 * `patchFeet` must have run first: it declares `vAgiFoot`.
 */
const ON = 'AGI_WALL_WEAR';
/** Above this, a value of `agiFoot` is a distance that takes the soft shade. */
const SHADED = (SHADE - 64).toFixed(1);

const WEAR = /* glsl */ `
#ifdef ${ON}
if ( vAgiFoot.x > ${SHADED} || vAgiFoot.y > ${SHADED} ) {
  vec2 agiFar = vAgiFoot.xy - ${SHADE.toFixed(1)} + 1e3 * ( 1.0 - step( ${SHADED}, vAgiFoot.xy ) );
  // The grime climbs unevenly; each run has its place, its width and its length.
  float agiGrime = clamp( 1.0 - agiFar.x / ( 0.52 + 0.2 * sin( vAgiAlong * 1.7 ) + 0.1 * sin( vAgiAlong * 5.3 ) ), 0.0, 1.0 );
  float agiCell = vAgiAlong * 3.1;
  vec2 agiRun = fract( sin( floor( agiCell ) * vec2( 12.9898, 78.233 ) ) * 437.585 );
  float agiSide = 1.0 - abs( 2.0 * fract( agiCell ) - 1.0 );
  float agiDrip = agiSide * agiSide * step( 0.62, agiRun.x ) * clamp( 1.0 - agiFar.y / ( 0.3 + 1.5 * agiRun.y ), 0.0, 1.0 );
  float agiRise = mix( 0.82, 1.06, clamp( agiFar.x * 0.4, 0.0, 1.0 ) );
  diffuseColor.rgb *= agiRise * ( 1.0 - ( 0.45 * agiGrime * agiGrime + 0.42 * agiDrip ) * vec3( 0.75, 0.95, 1.2 ) );
}
#endif
`;

export function patchWallWear(material: MeshStandardMaterial) {
  return patchShader(material, 'agiWallWear', '#include <map_fragment>', shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n#ifdef ${ON}\nvarying float vAgiAlong;\n#endif`)
      // Along the wall, in metres of the room: x on a wall that faces z, z on one that faces x.
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n#ifdef ${ON}\n\tvAgiAlong = dot( ( modelMatrix * vec4( position, 1.0 ) ).xz, abs( normal.zx ) );\n#endif`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n#ifdef ${ON}\nvarying float vAgiAlong;\n#endif`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n${WEAR}`);
  });
}

export function showWallWear(material: MeshStandardMaterial, on: boolean) {
  const defines = material.defines ??= {};
  if (Object.hasOwn(defines, ON) === on) return;
  if (on) defines[ON] = '';
  else delete defines[ON];
  material.needsUpdate = true;
}
