import * as T from 'three';
import { FIXED_LIGHTS } from '../content/light-budget';
import { LAMP_CORE, SPOT_DECAY } from '../content/light-shape';
import { AHEAD, CELL_ATTRIBUTE, CELL_DECLARATION, DUCT_CELL, roomMaskUniforms } from './room-mask';
import { patchShader } from './shader-patch';
import type { FaceTest } from './subdivide';

/**
 * The fixed path of the room lamps (ADR 0045 § 4, docs/engine/22). A lamp without a shadow moves
 * nothing on screen: instead of a Three.js light, paid per pixel with its highlight, its diffuse
 * light is computed where the triangles end, at the vertices, and interpolated. Every lit
 * material carries the same arrays of `FIXED_LIGHTS` lamps: switching a lamp, or giving its place
 * to another one, only writes uniforms. Moving objects are lit like the decor, where they stand.
 *
 * The falloff, the cone of a spot and the room test are those of the dynamic lights
 * (three/src/renderers/shaders/ShaderChunk/lights_pars_begin.glsl.js, `room-mask.ts`).
 */

/** Exponent of the distance decay, the one `RoomLights` gives its Three.js lights. */
export const FIXED_DECAY = SPOT_DECAY;

/**
 * Largest edge (m) of a face of the static decor in a room that uses the fixed path: the light
 * is exact at the vertices and interpolated between them (`subdivide.ts`).
 */
export const FIXED_GRID = 0.5;

/** Vertex attribute of the cut decor: where a vertex looks up its room (`room-mask.ts`). */
export const FIXED_CELL = CELL_ATTRIBUTE;

export interface FixedLight {
  readonly position: T.Vector3;
  /** Linear colour times candela; black when the lamp is off. */
  readonly color: T.Color;
  readonly range: number;
  /** A spot: unit vector from the lamp to its target, cosines of its cone and of its full-light cone. */
  readonly spot?: { readonly axis: T.Vector3; readonly coneCos: number; readonly penumbraCos: number };
  /** A point lamp: share of its light above itself (`LAMP_UP` for a lamp of the ceiling, else 1). */
  readonly up?: number;
  /** Room of the floor plan (index + 1, 0 outside or without a plan). */
  readonly room: number;
}

const vectors = () => Array.from({ length: FIXED_LIGHTS }, () => new T.Vector3());
/** Uniforms shared by every patched material (one active view at a time). */
const shared = {
  /** Lamps written in the arrays: the shaders stop there. */
  agiFixedCount: { value: 0 },
  agiFixedPosition: { value: vectors() },
  agiFixedColor: { value: vectors() },
  /** Range, cosine of the cone (−2: a point lamp), cosine of the full-light cone (a point lamp: its share upwards), room. */
  agiFixedShape: { value: Array.from({ length: FIXED_LIGHTS }, () => new T.Vector4(0, -2, -2, 0)) },
  agiFixedAxis: { value: vectors() },
  agiFixedRoomOn: roomMaskUniforms.agiRoomOn,
  agiFixedRoomMap: roomMaskUniforms.agiRoomMap,
  agiFixedRoomBox: roomMaskUniforms.agiRoomBox,
  agiFixedStoreys: roomMaskUniforms.agiStoreys,
};

/**
 * Writes the lamps of the fixed path (at most `FIXED_LIGHTS`). Lamps that are off are left out:
 * the shaders only loop over the lit ones.
 */
export function writeFixedLights(lights: readonly FixedLight[]) {
  let count = 0;
  for (const light of lights) {
    if (count === FIXED_LIGHTS) break;
    if (light.color.r + light.color.g + light.color.b <= 0) continue;
    shared.agiFixedPosition.value[count]!.copy(light.position);
    shared.agiFixedColor.value[count]!.set(light.color.r, light.color.g, light.color.b);
    shared.agiFixedShape.value[count]!.set(light.range, light.spot?.coneCos ?? -2, light.spot?.penumbraCos ?? light.up ?? 1, light.room);
    if (light.spot) shared.agiFixedAxis.value[count]!.copy(light.spot.axis);
    count++;
  }
  shared.agiFixedCount.value = count;
}

/**
 * The faces of the decor worth cutting for these lamps: those a lamp faces and reaches. A face
 * turned away from every lamp, or out of their range, gets no light from the fixed path: its
 * corners are enough. (A spot is taken as a point lamp: its cone is not looked at.)
 */
export function reachedByLamps(lamps: readonly Pick<FixedLight, 'position' | 'range'>[]): FaceTest {
  return (corners, normal) => {
    const centre = [0, 1, 2].map(axis => corners.reduce((sum, corner) => sum + corner[axis]!, 0) / corners.length);
    const radius = Math.max(...corners.map(corner => Math.hypot(corner[0]! - centre[0]!, corner[1]! - centre[1]!, corner[2]! - centre[2]!)));
    return lamps.some(({ position, range }) => {
      const first = corners[0]!;
      const ahead = (position.x - first[0]!) * normal[0]! + (position.y - first[1]!) * normal[1]! + (position.z - first[2]!) * normal[2]!;
      return ahead > 0 && Math.hypot(position.x - centre[0]!, position.y - centre[1]!, position.z - centre[2]!) - radius < range;
    });
  };
}

/** The light of the fixed lamps on a surface point (world space), without its albedo. */
const LIGHT = `
uniform int agiFixedCount;
uniform vec3 agiFixedPosition[ ${FIXED_LIGHTS} ];
uniform vec3 agiFixedColor[ ${FIXED_LIGHTS} ];
uniform vec4 agiFixedShape[ ${FIXED_LIGHTS} ];
uniform vec3 agiFixedAxis[ ${FIXED_LIGHTS} ];
uniform float agiFixedRoomOn;
uniform sampler2D agiFixedRoomMap;
uniform vec4 agiFixedRoomBox;
uniform vec4 agiFixedStoreys;
float agiFixedRoomAt( vec3 p ) {
  // Each storey in its own rows of the grid (lot GR-12, room-mask.ts \`foldZ\`).
  p.z += agiFixedStoreys.w * ( step( agiFixedStoreys.x, p.y ) + step( agiFixedStoreys.y, p.y ) );
  vec2 uv = ( p.xz - agiFixedRoomBox.xy ) / agiFixedRoomBox.zw;
  if ( agiFixedRoomOn < 0.5 || uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0 ) return 0.0;
  return floor( texture2D( agiFixedRoomMap, uv ).r * 255.0 + 0.5 );
}
vec3 agiFixedLight( vec3 point, vec3 normal, vec3 cell ) {
  vec3 sum = vec3( 0.0 );
  if ( agiFixedCount == 0 ) return sum;
  float agiCell = agiFixedRoomAt( cell + normal * ${AHEAD.toFixed(2)} );
  float room = mod( agiCell, ${DUCT_CELL.toFixed(1)} );
  for ( int i = 0; i < agiFixedCount; i ++ ) {
    vec3 color = agiFixedColor[ i ];
    vec4 shape = agiFixedShape[ i ];
    if ( room > 0.5 && shape.w > 0.5 && abs( room - shape.w ) > 0.5 ) continue;
    // A strip light of a duct lights only over its duct (RENDU-3, room-mask.ts \`DUCT_LIGHT_MARK\`).
    if ( fract( shape.w ) > 0.3 && agiCell < ${(DUCT_CELL - 0.5).toFixed(1)} ) continue;
    vec3 toLight = agiFixedPosition[ i ] - point;
    // A room's lamp: soft core and soft end (light-shape.ts lampFalloff), no root and no power.
    if ( shape.y < -1.5 ) {
      float squared = dot( toLight, toLight );
      float reach = shape.x * shape.x;
      if ( squared >= reach ) continue;
      float soft = 1.0 - squared / reach;
      sum += color * ( mix( shape.z, 1.0, clamp( toLight.y + 0.5, 0.0, 1.0 ) ) * max( dot( normal, toLight ), 0.0 ) * soft * soft / ( squared + reach * ${(LAMP_CORE ** 2).toFixed(6)} ) );
      continue;
    }
    float away = length( toLight );
    if ( shape.x > 0.0 && away >= shape.x ) continue;
    toLight /= max( away, 0.0001 );
    float lit = max( dot( normal, toLight ), 0.0 ) / max( pow( away, ${FIXED_DECAY.toFixed(1)} ), 0.01 );
    if ( shape.x > 0.0 ) {
      float edge = away / shape.x;
      edge *= edge;
      edge = clamp( 1.0 - edge * edge, 0.0, 1.0 );
      lit *= edge * edge;
    }
    lit *= smoothstep( shape.y, shape.z, dot( - toLight, agiFixedAxis[ i ] ) );
    sum += color * lit;
  }
  return sum;
}
`;
const WORLD = `
vec4 agiFixedWorld = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
  agiFixedWorld = batchingMatrix * agiFixedWorld;
#endif
#ifdef USE_INSTANCING
  agiFixedWorld = instanceMatrix * agiFixedWorld;
#endif
agiFixedWorld = modelMatrix * agiFixedWorld;
`;
const ANCHOR = '#include <lights_fragment_maps>';

type LitMaterial = T.MeshStandardMaterial | T.MeshLambertMaterial | T.MeshPhongMaterial;
const isLit = (material: T.Material): material is LitMaterial =>
  Boolean((material as T.MeshStandardMaterial).isMeshStandardMaterial || (material as T.MeshLambertMaterial).isMeshLambertMaterial || (material as T.MeshPhongMaterial).isMeshPhongMaterial);

/** Adds the fixed lamps to a lit material (once; it recompiles once). */
export function patchFixedLights(material: T.Material) {
  return isLit(material) && patchShader(material, 'agiFixedLights', ANCHOR, shader => {
    Object.assign(shader.uniforms, shared);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${CELL_DECLARATION}varying vec3 vAgiFixed;\n${LIGHT}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n${WORLD}vAgiFixed = agiFixedLight( agiFixedWorld.xyz, inverseTransformDirection( transformedNormal, viewMatrix ), agiFixedWorld.xyz + mat3( modelMatrix ) * ${FIXED_CELL} );\n`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vAgiFixed;')
      .replace(ANCHOR, `#ifdef AGI_DUCTS\nreflectedLight.directDiffuse += vAgiFixed * agiOpenAir * BRDF_Lambert( material.diffuseColor );\n#else\nreflectedLight.directDiffuse += vAgiFixed * BRDF_Lambert( material.diffuseColor );\n#endif\n${ANCHOR}`);
  });
}

/** Gives the fixed lamps to every lit material of a scene not patched yet; returns how many. */
export function patchScene(scene: T.Object3D) {
  let patched = 0;
  scene.traverse(object => {
    const material = (object as T.Mesh).material;
    if (!material) return;
    for (const item of Array.isArray(material) ? material : [material]) if (patchFixedLights(item)) patched++;
  });
  return patched;
}
