import * as T from 'three';
import type { Entity } from '../content/room';
import { localSize } from '../content/room-edit';
import { patchShader } from './shader-patch';

/**
 * Puddles of water or oil (GRAPHISME-11, docs/257): a wet film with an uneven edge, where the
 * ceiling and its lamps seem to be reflected. Nothing is mirrored: what is seen in it is worked
 * out from the way the eye bounces on it, lit as much as the floor under it (dark in the dark). A
 * thin film: no texture, no second picture, and only its own pixels pay. On demand (`visuals.ts`),
 * flat without the reflection in Éco.
 */
const ON = 'AGI_MIRROR';

const VERTEX_HEAD = /* glsl */ `
attribute vec4 agiPool;
varying vec4 vAgiPool;
varying vec3 vAgiSpot;
void main() {
  vAgiPool = agiPool;
  vAgiSpot = ( modelMatrix * vec4( position, 1.0 ) ).xyz;`;
const HEAD = /* glsl */ `
varying vec4 vAgiPool;
varying vec3 vAgiSpot;
`;
/** The blot: its edge, thinner all round; `vAgiPool` is its place (-1 to 1), its seed, and 1 for oil. */
const FILM = /* glsl */ `
float agiTurn = atan( vAgiPool.y, vAgiPool.x ), agiSeed = vAgiPool.z;
float agiDepth = 0.8 + 0.09 * sin( agiTurn * 3.0 + agiSeed ) + 0.065 * sin( agiTurn * 5.0 - agiSeed * 2.0 ) + 0.03 * sin( agiTurn * 9.0 + agiSeed * 3.0 ) - length( vAgiPool.xy );
if ( agiDepth < 0.0 ) discard;
float agiFilm = smoothstep( 0.0, 0.16, agiDepth );
diffuseColor.rgb *= mix( 0.3, 0.045, vAgiPool.w );
diffuseColor.a = mix( mix( 0.3, 0.5, agiFilm ), mix( 0.6, 0.93, agiFilm ), vAgiPool.w );
`;
const MIRROR = /* glsl */ `
#ifdef ${ON}
{
  // What a white thing lying there would show: the light of the place.
  vec3 agiLight = ( reflectedLight.directDiffuse + reflectedLight.indirectDiffuse ) / max( diffuseColor.rgb, vec3( 0.004 ) );
  vec3 agiEye = normalize( vAgiSpot - cameraPosition );
  vec2 agiWave = 0.02 * vec2( sin( vAgiSpot.x * 9.0 + vAgiSpot.z * 4.0 ), sin( vAgiSpot.z * 8.0 - vAgiSpot.x * 5.0 ) );
  vec3 agiRay = reflect( agiEye, normalize( vec3( agiWave.x, 1.0, agiWave.y ) ) );
  float agiUp = max( agiRay.y, 0.04 ), agiGraze = 1.0 - abs( agiEye.y );
  // A ceiling 2.7 m up, a lamp every 2.4 m: they slide as the eye moves. Lower down, the walls.
  vec2 agiTile = abs( fract( ( vAgiSpot.xz + agiRay.xz / agiUp * 2.7 ) / 2.4 + agiSeed * 0.1 ) - 0.5 );
  float agiLamp = ( 1.0 - smoothstep( 0.1, 0.17, agiTile.x ) ) * ( 1.0 - smoothstep( 0.16, 0.23, agiTile.y ) ) * smoothstep( 0.1, 0.3, agiUp );
  vec3 agiSeen = mix( vec3( 0.3, 0.34, 0.37 ), vec3( 0.62, 0.66, 0.68 ), smoothstep( 0.05, 0.45, agiUp ) ) + agiLamp * 1.5;
  // Oil: nearly black, with a thin veil of colour that follows its thickness and the slant of the eye, stronger near the edge.
  float agiBand = dot( vAgiPool.xy, vAgiPool.xy ) * 5.0 + agiGraze * 5.0 + 1.3 * sin( vAgiPool.x * 3.0 + agiSeed ) + 1.1 * sin( vAgiPool.y * 4.0 );
  vec3 agiVeil = mix( vec3( 1.0 ), 0.75 + 0.75 * cos( agiBand + vec3( 0.0, 2.1, 4.2 ) ), 0.2 + 0.35 * smoothstep( 0.45, 0.1, agiDepth ) );
  agiSeen *= mix( vec3( 1.0 ), agiVeil * 0.5, vAgiPool.w );
  float agiBounce = ( 0.16 + 0.62 * agiGraze * agiGraze * agiGraze ) * agiFilm;
  outgoingLight = mix( outgoingLight, agiSeen * agiLight, agiBounce );
  diffuseColor.a = max( diffuseColor.a, agiBounce );
}
#endif
#include <opaque_fragment>`;

export class Puddles {
  readonly material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  private readonly geometries = new Set<T.BufferGeometry>();

  constructor(mirror: boolean) {
    this.material.name = 'puddle';
    patchShader(this.material, 'agiPuddle', '#include <opaque_fragment>', shader => {
      shader.vertexShader = shader.vertexShader.replace('void main() {', VERTEX_HEAD);
      shader.fragmentShader = HEAD + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n${FILM}`).replace('#include <opaque_fragment>', MIRROR);
    });
    this.mirror(mirror);
  }

  /** With the false reflection, or the film alone (Éco). */
  mirror(on: boolean) {
    const defines = this.material.defines ??= {};
    if ((ON in defines) === on) return;
    if (on) defines[ON] = '';
    else delete defines[ON];
    this.material.needsUpdate = true;
  }

  /** The film of one puddle, in its own frame, on top of its box. */
  build(entity: Entity) {
    const [width, height, depth] = localSize(entity), [x, , z] = entity.position;
    const seed = Math.abs(x * 3.7 + z * 5.3) % 6.283, oil = entity.liquid === 'oil' ? 1 : 0;
    const tint = new T.Color(entity.color);
    const geometry = new T.BufferGeometry();
    const corners = [[-1, -1], [-1, 1], [1, 1], [1, -1]] as const;
    geometry.setAttribute('position', new T.Float32BufferAttribute(corners.flatMap(([u, v]) => [u * width / 2, height / 2, v * depth / 2]), 3));
    geometry.setAttribute('normal', new T.Float32BufferAttribute(corners.flatMap(() => [0, 1, 0]), 3));
    geometry.setAttribute('color', new T.Float32BufferAttribute(corners.flatMap(() => tint.toArray()), 3));
    geometry.setAttribute('agiPool', new T.Float32BufferAttribute(corners.flatMap(([u, v]) => [u, v, seed, oil]), 4));
    geometry.setIndex([0, 1, 2, 0, 2, 3]);
    this.geometries.add(geometry);
    const mesh = new T.Mesh(geometry, this.material);
    mesh.receiveShadow = true;
    mesh.name = 'puddle';
    return mesh;
  }

  dispose() {
    for (const geometry of this.geometries) geometry.dispose();
    this.material.dispose();
  }
}
