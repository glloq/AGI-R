import * as T from 'three';
import type { Entity } from '../content/room';
import { localSize } from '../content/room-edit';
import { ceilingsOf } from './ink-feet';
import { patchShader } from './shader-patch';

/**
 * Puddles of water or oil (GRAPHISME-11, docs/257): a wet film with an uneven edge, where the
 * ceiling and its lamps seem to be reflected. Nothing is mirrored: what is seen in it is worked
 * out from the way the eye bounces on it, lit as much as the floor under it (dark in the dark). A
 * thin film: no texture, no second picture, and only its own pixels pay. On demand (`visuals.ts`),
 * flat without the reflection in Éco.
 * Drops fall from the ceiling into those of water and make rings (GRAPHISME-23), unless the author says no.
 */
const ON = 'AGI_MIRROR';

const VERTEX_HEAD = /* glsl */ `
attribute vec4 agiPool;
varying vec4 vAgiPool;
varying vec3 vAgiSpot;
attribute vec3 agiDrop;
varying vec3 vAgiDrop;
void main() {
  vAgiDrop = agiDrop;
  vAgiPool = agiPool;
  vAgiSpot = ( modelMatrix * vec4( position, 1.0 ) ).xyz;`;
const HEAD = /* glsl */ `
varying vec4 vAgiPool;
varying vec3 vAgiSpot;
varying vec3 vAgiDrop;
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
  // The rings of a drop (x, z, its age in seconds): two waves that spread and die.
  vec2 agiOut = vAgiSpot.xz - vAgiDrop.xy;
  float agiFar = length( agiOut ), agiFront = vAgiDrop.z * 0.3, agiRing = 0.0;
  if ( vAgiDrop.z > 0.0 ) {
    agiRing = sin( ( agiFar - agiFront ) * 75.0 ) * smoothstep( 0.13, 0.0, abs( agiFar - agiFront + 0.05 ) ) * max( 1.0 - vAgiDrop.z / 1.4, 0.0 );
    agiWave += agiOut / max( agiFar, 0.01 ) * agiRing * 0.3;
  }
  vec3 agiRay = reflect( agiEye, normalize( vec3( agiWave.x, 1.0, agiWave.y ) ) );
  float agiUp = max( agiRay.y, 0.04 ), agiGraze = 1.0 - abs( agiEye.y );
  // A ceiling 2.7 m up, a lamp every 2.4 m: they slide as the eye moves. Lower down, the walls.
  vec2 agiTile = abs( fract( ( vAgiSpot.xz + agiRay.xz / agiUp * 2.7 ) / 2.4 + agiSeed * 0.1 ) - 0.5 );
  float agiLamp = ( 1.0 - smoothstep( 0.1, 0.17, agiTile.x ) ) * ( 1.0 - smoothstep( 0.16, 0.23, agiTile.y ) ) * smoothstep( 0.1, 0.3, agiUp );
  vec3 agiSeen = mix( vec3( 0.3, 0.34, 0.37 ), vec3( 0.62, 0.66, 0.68 ), smoothstep( 0.05, 0.45, agiUp ) ) + agiLamp * 1.5;
  agiSeen += agiRing * 0.55;
  // Oil: nearly black, with a thin veil of colour that follows its thickness and the slant of the eye, stronger near the edge.
  float agiBand = dot( vAgiPool.xy, vAgiPool.xy ) * 5.0 + agiGraze * 5.0 + 1.3 * sin( vAgiPool.x * 3.0 + agiSeed ) + 1.1 * sin( vAgiPool.y * 4.0 );
  vec3 agiVeil = mix( vec3( 1.0 ), 0.75 + 0.75 * cos( agiBand + vec3( 0.0, 2.1, 4.2 ) ), 0.2 + 0.35 * smoothstep( 0.45, 0.1, agiDepth ) );
  agiSeen *= mix( vec3( 1.0 ), agiVeil * 0.5, vAgiPool.w );
  float agiBounce = ( 0.16 + 0.62 * agiGraze * agiGraze * agiGraze ) * agiFilm;
  agiBounce = clamp( agiBounce + abs( agiRing ) * 0.3 * agiFilm, 0.0, 1.0 );
  outgoingLight = mix( outgoingLight, max( agiSeen, 0.0 ) * agiLight, agiBounce );
  diffuseColor.a = max( diffuseColor.a, agiBounce );
}
#endif
#include <opaque_fragment>`;

/** How often a puddle takes a drop (s), how long its rings last, and from how far it is still seen (m). */
const DRIP = { every: 3.5, more: 3.5, rings: 1.4, near: 8 } as const;
const chance = (seed: number) => { const x = Math.sin(seed * 12.9898) * 43758.5453; return x - Math.floor(x); };
interface Drip { readonly at: T.Vector3; readonly half: readonly [number, number]; readonly fall: number; readonly high: number; readonly every: number; readonly phase: number; readonly rings: T.BufferAttribute; turn: number; hidden: boolean }

export class Puddles {
  /** The falling drops, one small shape for the level. */
  readonly drops?: T.Mesh<T.BufferGeometry, T.MeshLambertMaterial>;
  private readonly drips: Drip[] = [];
  private busy = false;
  readonly material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  private readonly geometries = new Set<T.BufferGeometry>();

  /** `entities`: in the game, the level (its ceilings); without them, nothing drips. */
  constructor(mirror: boolean, private readonly entities?: readonly Entity[]) {
    this.material.name = 'puddle';
    patchShader(this.material, 'agiPuddle', '#include <opaque_fragment>', shader => {
      shader.vertexShader = shader.vertexShader.replace('void main() {', VERTEX_HEAD);
      shader.fragmentShader = HEAD + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n${FILM}`).replace('#include <opaque_fragment>', MIRROR);
    });
    this.mirror(mirror);
    if (!entities) return;
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute([0, 0.03, 0, 0, 0, 0.0035, -0.003, 0, -0.0018, 0.003, 0, -0.0018, 0, -0.005, 0], 3));
    geometry.setIndex([0, 2, 1, 0, 1, 3, 0, 3, 2, 4, 1, 2, 4, 3, 1, 4, 2, 3]);
    geometry.computeVertexNormals();
    this.drops = new T.Mesh(geometry, new T.MeshLambertMaterial({ color: 0xb9ccd6 }));
    this.drops.name = this.drops.material.name = 'drops';
    this.drops.visible = false;
    this.drops.raycast = () => undefined;
  }

  /** One of the drops falls, or its rings spread: true when the picture changes. */
  update(seconds: number, camera: T.Camera, on: boolean, sees: (at: readonly [number, number, number]) => boolean = () => true) {
    const ahead = camera.getWorldDirection(new T.Vector3()), seen = new T.Vector3();
    let busy = false, falling = false;
    for (const drip of this.drips) {
      const time = seconds + drip.phase, turn = Math.floor(time / drip.every), age = time - turn * drip.every;
      // Behind a wall, nothing of it is drawn: asked once for each drop.
      if (drip.turn !== turn) {
        drip.hidden = !sees([drip.at.x, drip.at.y + 0.1, drip.at.z]);
        drip.turn = turn;
      }
      const near = on && !drip.hidden && seen.subVectors(drip.at, camera.position).length() < DRIP.near && seen.dot(ahead) > -0.5;
      const rings = near && age > drip.fall && age < drip.fall + DRIP.rings;
      if (near && age < drip.fall + DRIP.rings) busy = true;
      if (!rings && drip.rings.getZ(0) <= 0 && !(near && age < drip.fall)) continue;
      // Each drop a little beside the last.
      const x = drip.at.x + (chance(turn * 3 + drip.phase) - 0.5) * drip.half[0] * 0.7, z = drip.at.z + (chance(turn * 5 + drip.phase) - 0.5) * drip.half[1] * 0.7;
      for (let corner = 0; corner < 4; corner++) drip.rings.setXYZ(corner, x, z, rings ? age - drip.fall : 0);
      drip.rings.needsUpdate = true;
      if (near && age < drip.fall && !falling) {
        falling = true;
        this.drops!.position.set(x, drip.at.y + drip.high - 4.905 * age * age, z);
      }
    }
    if (this.drops) this.drops.visible = falling;
    const changed = busy || this.busy;
    this.busy = busy;
    return changed;
  }

  /** Where the drops of a puddle come from: the ceiling over it. */
  private drip(entity: Entity, rings: T.BufferAttribute) {
    const [x, y, z] = entity.position;
    const over = ceilingsOf(this.entities!).filter(({ position, size }) => Math.abs(position[0] - x) < size[0] / 2 && Math.abs(position[2] - z) < size[2] / 2).map(({ position, size }) => position[1] - size[1] / 2 - y).filter(high => high > 0.8);
    if (!over.length) return;
    const high = Math.min(...over), seed = Math.abs(x * 3.7 + z * 5.3);
    this.drips.push({ at: new T.Vector3(x, y, z), half: [entity.size[0] / 2, entity.size[2] / 2], high, fall: Math.sqrt(high / 4.905), every: DRIP.every + DRIP.more * chance(seed), phase: seed % 5, rings, turn: -1, hidden: false });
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
    const rings = new T.BufferAttribute(new Float32Array(12), 3).setUsage(T.DynamicDrawUsage);
    geometry.setAttribute('agiDrop', rings);
    if (this.entities && !oil && entity.drips !== 'off') this.drip(entity, rings);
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
    this.drops?.removeFromParent();
    this.drops?.geometry.dispose();
    this.drops?.material.dispose();
  }
}
