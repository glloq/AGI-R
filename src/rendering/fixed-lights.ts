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
/**
 * Larger cells (m) of a face far from its lamps, where the light changes slowly. Few sizes: two
 * stretches of one wall are then mostly cut alike, and no crack opens between them.
 */
const FAR_GRIDS = [2, 1];
/**
 * Side of a cell, as a share of the distance over which a lamp's light changes on the face: the
 * mix between two vertices then stays within 5 % of what the lamp gives at its brightest.
 */
const SMOOTH = 0.22;
/** The same around the height of a lamp of the ceiling, whose light upwards fades within a metre. */
const SMOOTH_FADE = 0.13;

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

/**
 * The arrays of the lamps, flat (x, y, z of each lamp in turn): Three.js sends a `Float32Array` as
 * it is. An array of `Vector3` was copied into one, lamp by lamp, for every program of every
 * image, about forty times an image in Complexe (lot OPTIM-IMAGE, docs/status).
 */
const flat = (width: number) => new Float32Array(FIXED_LIGHTS * width);
const shapes = flat(4);
// Until a lamp is written there: a point lamp (cone −2) that sheds nothing.
for (let index = 0; index < FIXED_LIGHTS; index++) shapes.set([0, -2, -2, 0], index * 4);
/** Uniforms shared by every patched material (one active view at a time). */
const shared = {
  /** Lamps written in the arrays: the shaders stop there. */
  agiFixedCount: { value: 0 },
  agiFixedPosition: { value: flat(3) },
  agiFixedColor: { value: flat(3) },
  /** Range, cosine of the cone (−2: a point lamp), cosine of the full-light cone (a point lamp: its share upwards), room. */
  agiFixedShape: { value: shapes },
  agiFixedAxis: { value: flat(3) },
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
  const positions = shared.agiFixedPosition.value;
  const colors = shared.agiFixedColor.value;
  const axes = shared.agiFixedAxis.value;
  let count = 0;
  for (const light of lights) {
    if (count === FIXED_LIGHTS) break;
    if (light.color.r + light.color.g + light.color.b <= 0) continue;
    const at = count * 3;
    positions[at] = light.position.x;
    positions[at + 1] = light.position.y;
    positions[at + 2] = light.position.z;
    colors[at] = light.color.r;
    colors[at + 1] = light.color.g;
    colors[at + 2] = light.color.b;
    const shape = count * 4;
    shapes[shape] = light.range;
    shapes[shape + 1] = light.spot?.coneCos ?? -2;
    shapes[shape + 2] = light.spot?.penumbraCos ?? light.up ?? 1;
    shapes[shape + 3] = light.room;
    if (light.spot) {
      axes[at] = light.spot.axis.x;
      axes[at + 1] = light.spot.axis.y;
      axes[at + 2] = light.spot.axis.z;
    }
    count++;
  }
  shared.agiFixedCount.value = count;
}

/**
 * The faces of the decor worth cutting for these lamps, and how finely: those a lamp faces and
 * reaches. A face turned away from every lamp, or out of their range, gets no light from the fixed
 * path: its corners are enough. The floor of a high hall takes larger cells than a wall beside its
 * lamp. (A spot is taken as a point lamp without a soft core: its cone is not looked at.)
 */
export function reachedByLamps(lamps: readonly Pick<FixedLight, 'position' | 'range' | 'spot' | 'up'>[]): FaceTest {
  return (corners, normal) => {
    const centre = [0, 1, 2].map(axis => corners.reduce((sum, corner) => sum + corner[axis]!, 0) / corners.length);
    const radius = Math.max(...corners.map(corner => Math.hypot(corner[0]! - centre[0]!, corner[1]! - centre[1]!, corner[2]! - centre[2]!)));
    const [low, high] = [0, 1, 2].map(axis => corners.map(corner => corner[axis]!)).reduce<[number[], number[]]>(
      ([least, most], values) => [[...least, Math.min(...values)], [...most, Math.max(...values)]], [[], []]);
    let cell = Infinity;
    for (const { position, range, spot, up } of lamps) {
      const at = [position.x, position.y, position.z];
      const first = corners[0]!;
      const ahead = at.reduce((sum, value, axis) => sum + (value - first[axis]!) * normal[axis]!, 0);
      if (ahead <= 0 || Math.hypot(...at.map((value, axis) => value - centre[axis]!)) - radius >= range) continue;
      if (spot) return FIXED_GRID;
      const away = Math.hypot(...at.map((value, axis) => Math.max(low[axis]! - value, 0, value - high[axis]!)), LAMP_CORE * range);
      const fades = (up ?? 1) < 1 && Math.abs(normal[1]!) < 0.9 && low[1]! < at[1]! + 0.5 && high[1]! > at[1]! - 0.5;
      cell = Math.min(cell, (fades ? SMOOTH_FADE : SMOOTH) * away);
      if (cell < FAR_GRIDS.at(-1)!) return FIXED_GRID;
    }
    return cell < Infinity && (FAR_GRIDS.find(size => cell >= size) ?? FIXED_GRID);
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
  p.z += agiFixedStoreys.w * ( step( agiFixedStoreys.x, p.y ) + step( agiFixedStoreys.y, p.y ) + step( agiFixedStoreys.z, p.y ) );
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
