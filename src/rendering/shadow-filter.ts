import { ShaderChunk, type Object3D } from 'three';
import type { ShadowFilter } from '../content/engine-settings';

/**
 * Shadow filtering chosen per light, without recompiling a shader (ADR 0046, docs/38 A1, docs/32
 * M1). Three.js r187 reads the shadow map five times per pixel and per shadowed light (a Vogel
 * disk turned by a noise: a square root, a sine and a cosine for each read): the first cost
 * measured in a lit room. One patch of `getShadow` and `getPointShadow` adds a branch on the
 * light's own `shadowRadius` uniform:
 *
 * - radius 0 (`fast`): one hardware read, which a `sampler2DShadow` already filters over 2 × 2
 *   texels. It is exactly what the five reads return at radius 0 (they fall on the same point);
 * - radius above 0 (`soft`): the five reads of Three.js, unchanged.
 *
 * The branch depends on a uniform only (the same for every pixel of a light): switching a light
 * from one to the other is a uniform write, never a new program. Logic never reads a shadow
 * (docs/27): the filter is presentation, and a shadow clue keeps its shape in both.
 */
const SPOT_BEGIN = 'vec2 texelSize = vec2( 1.0 ) / shadowMapSize;';
const SPOT_END = ') * 0.2;';
const POINT_BEGIN = 'float texelSize = shadowRadius / shadowMapSize.x;';
const POINT_END = 'shadow *= 0.2;';

/** The chunk with the one-read branch added; throws when Three.js changed the code it patches. */
export function patchShadowChunk(chunk: string) {
  const wrap = (source: string, begin: string, end: string, fast: string) => {
    const from = source.indexOf(begin);
    const to = from < 0 ? -1 : source.indexOf(end, from);
    if (from < 0 || to < 0) throw new Error('Three.js : filtrage des ombres inattendu (shadow-filter).');
    const stop = to + end.length;
    return `${source.slice(0, from)}if ( shadowRadius <= 0.0 ) {\n${fast}\n} else {\n${source.slice(from, stop)}\n}${source.slice(stop)}`;
  };
  const spot = wrap(chunk, SPOT_BEGIN, SPOT_END, 'shadow = texture( shadowMap, shadowCoord.xyz );');
  return wrap(spot, POINT_BEGIN, POINT_END,
    'vec3 absBd3D = abs( bd3D );\nshadow = texture( shadowMap, vec4( bd3D, depthA + depthB / max( max( absBd3D.x, absBd3D.y ), absBd3D.z ) ) );');
}

let installed = false;

/** Installs the patch once, before any lit material is compiled (View imports it first). */
export function installShadowFilter() {
  if (installed) return;
  installed = true;
  ShaderChunk.shadowmap_pars_fragment = patchShadowChunk(ShaderChunk.shadowmap_pars_fragment);
}

/** Radius given to Three.js for a filter: 0 takes the one-read branch. */
export const SHADOW_RADIUS: Readonly<Record<ShadowFilter, number>> = { fast: 0, soft: 1 };

/** Sets the filter of every shadow of `root` (lit or not, casting or not); true when one changed. */
export function applyShadowFilter(root: Object3D, filter: ShadowFilter) {
  const radius = SHADOW_RADIUS[filter];
  let changed = false;
  root.traverse(object => {
    const shadow = (object as { shadow?: { radius: number } }).shadow;
    if (shadow && shadow.radius !== radius) {
      shadow.radius = radius;
      changed = true;
    }
  });
  return changed;
}
