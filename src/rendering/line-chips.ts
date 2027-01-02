import * as T from 'three';
import type { Entity } from '../content/room';
import { isWear, type FloorLine } from '../content/route-schema';
import { patchShader } from './shader-patch';

/**
 * Paint worn off where it is walked and driven on (GRAPHISME-32, docs/257): the lines and arrows of
 * the floor are chipped in front of the doors and where a wear of the author crosses them, and
 * left whole elsewhere. The chips are holes: the floor itself shows, no picture is read. Only the
 * pixels of the lines pay for it.
 */
/** Places taken into account at most, how far from a door the paint suffers (m), and from a line that is counted (m). */
export const CHIPS = 12;
const DOOR = 1.1, REACH = 1.5;
type P2 = readonly [number, number];
export interface Passage { readonly from: P2; readonly to: P2; readonly radius: number }

const toLeg = ([x, z]: P2, [ax, az]: P2, [bx, bz]: P2) => {
  const [dx, dz] = [bx - ax, bz - az], t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
};

/** Where the painted lines of a level are passed over, the doors first. */
export function passagesOf(lines: readonly FloorLine[], entities: readonly Entity[]): Passage[] {
  const painted = lines.filter(line => !isWear(line) && !line.fresh);
  // The paint by small steps: what crosses it in the middle of a long leg is seen too.
  const spots = painted.flatMap(({ points }) => points.slice(1).flatMap((to, k) => {
    const from = points[k]!, steps = Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / 0.2);
    return Array.from({ length: steps + 1 }, (_, n): P2 => [from[0] + (to[0] - from[0]) * n / (steps || 1), from[1] + (to[1] - from[1]) * n / (steps || 1)]);
  }));
  const near = ({ from, to, radius }: Passage) => spots.some(spot => toLeg(spot, from, to) < radius);
  const doors = entities.filter(({ mechanism }) => mechanism?.type === 'door' || mechanism?.type === 'exit').map(({ position: [x, , z] }): Passage => ({ from: [x, z], to: [x, z], radius: DOOR }));
  const worn = lines.filter(isWear).flatMap(({ points, width }) => points.slice(1).map((to, k): Passage => ({ from: points[k]!, to, radius: Math.min(REACH, width * 0.75 + 0.1) })));
  // The two leaves of a door are one place.
  const all = [...doors, ...worn].filter((item, k, list) => list.findIndex(other => Math.hypot(other.from[0] - item.from[0], other.from[1] - item.from[1]) + Math.hypot(other.to[0] - item.to[0], other.to[1] - item.to[1]) < 0.3) === k);
  return all.filter(near).slice(0, CHIPS);
}

const CODE = /* glsl */ `
{
  float agiPassed = 0.0;
  for ( int k = 0; k < ${CHIPS}; k ++ ) {
    vec2 agiWay = agiLegs[ k ].zw - agiLegs[ k ].xy, agiTo = vAgiChip.xy - agiLegs[ k ].xy;
    float agiFar = length( agiTo - agiWay * clamp( dot( agiTo, agiWay ) / max( dot( agiWay, agiWay ), 0.0001 ), 0.0, 1.0 ) );
    agiPassed = max( agiPassed, 1.0 - agiFar / agiReach[ k ] );
  }
  if ( agiPassed * vAgiChip.z > 0.0 ) {
    float agiFlake = agiGrain( vAgiChip.xy * 34.0 ) * 0.55 + agiGrain( vAgiChip.xy * vec2( 11.0, 13.0 ) + 7.3 ) * 0.45;
    if ( agiFlake < 0.14 + 0.18 * min( 1.0, agiPassed * 1.6 ) ) discard;
  }
}
`;
const GRAIN = /* glsl */ `
float agiSpeck( vec2 at ) { return fract( sin( dot( at, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); }
float agiGrain( vec2 at ) {
  vec2 cell = floor( at ), part = fract( at );
  part = part * part * ( 3.0 - 2.0 * part );
  return mix( mix( agiSpeck( cell ), agiSpeck( cell + vec2( 1.0, 0.0 ) ), part.x ), mix( agiSpeck( cell + vec2( 0.0, 1.0 ) ), agiSpeck( cell + 1.0 ), part.x ), part.y );
}
`;

/** Chips the paint of the lines; without a passage near them, the material is left as it was. */
export function patchChips(material: T.Material, passages: readonly Passage[]) {
  if (!passages.length) return;
  const legs = Array.from({ length: CHIPS }, (_, k) => { const item = passages[k]; return item ? new T.Vector4(...item.from, ...item.to) : new T.Vector4(1e6, 1e6, 1e6, 1e6); });
  const reach = Array.from({ length: CHIPS }, (_, k) => passages[k]?.radius ?? 0.001);
  patchShader(material, 'agiChips', '#include <color_fragment>', shader => {
    Object.assign(shader.uniforms, { agiLegs: { value: legs }, agiReach: { value: reach } });
    shader.vertexShader = shader.vertexShader.replace('void main() {', 'attribute float agiWorn;\nvarying vec3 vAgiChip;\nvoid main() {\n  vAgiChip = vec3( position.xz, agiWorn );');
    shader.fragmentShader = `uniform vec4 agiLegs[ ${CHIPS} ];\nuniform float agiReach[ ${CHIPS} ];\nvarying vec3 vAgiChip;\n${GRAIN}${shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n${CODE}`)}`;
  });
}
