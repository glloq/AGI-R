import * as T from 'three';
import { LAMP_CORE, SPOT_DECAY } from '../content/light-shape';
import { AHEAD, CELL_ATTRIBUTE, CELL_DECLARATION, DUCT_CELL, roomMaskUniforms } from './room-mask';
import { patchShader } from './shader-patch';
import type { FaceTest } from './subdivide';

/**
 * The fixed path of the room lamps (ADR 0045 § 4, docs/engine/22). A lamp without a shadow moves
 * nothing on screen: instead of a Three.js light, paid per pixel with its highlight, its diffuse
 * light is computed where the triangles end, at the vertices, and interpolated. Every lit
 * material reads the same table, a small texture of the lit lamps in the order of their rooms: a
 * vertex reads only the lamps of its own room, so a level holds as many lamps as its author wants
 * (docs/209, ADR 0281), none ever waits for its turn, and switching one only writes the table.
 * Moving objects are lit like the decor, where they stand.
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
 * The table of the lamps, four texels a row. Row n holds, in its first three texels, the n-th lit
 * lamp: its position and range; its axis (a spot) and the cosine of its cone (`POINT`: a point lamp,
 * `DUCT_POINT`: a strip light of a duct); its colour and the cosine of its full-light cone (a point
 * lamp: its share upwards). The fourth texel of row n is for room n: its first lamp and its count.
 * The lamps outside every room come first: they light every room.
 */
const COLUMNS = 4;
const POINT = -2;
const DUCT_POINT = -3;
/** Rows at first: one per room of the grid (`DUCT_CELL`, the numbers it can hold), then doubled as the lamps ask. */
const makeTable = (rows: number) => {
  const texture = new T.DataTexture(new Float32Array(COLUMNS * 4 * rows), COLUMNS, rows, T.RGBAFormat, T.FloatType);
  texture.name = 'fixed-lights';
  texture.needsUpdate = true;
  return texture;
};
/** Uniforms shared by every patched material (one active view at a time). */
const shared = {
  /** Lamps written in the table, and those of them outside every room (its first ones). */
  agiFixedCount: { value: 0 },
  agiFixedCommon: { value: 0 },
  agiFixedLamps: { value: makeTable(DUCT_CELL) },
  agiFixedRoomOn: roomMaskUniforms.agiRoomOn,
  agiFixedRoomMap: roomMaskUniforms.agiRoomMap,
  agiFixedRoomBox: roomMaskUniforms.agiRoomBox,
  agiFixedStoreys: roomMaskUniforms.agiStoreys,
};

/** The lamps the table holds: the same list again (each image, `RoomLights.prepare`) writes and sends nothing. */
let written: readonly FixedLight[] | undefined;

/** Writes the lamps of the fixed path, a new list at each change. Lamps that are off are left out: no vertex reads them. */
export function writeFixedLights(lights: readonly FixedLight[]) {
  if (lights === written) return;
  written = lights;
  const lit = lights.filter(({ color }) => color.r + color.g + color.b > 0).sort((a, b) => Math.floor(a.room) - Math.floor(b.room));
  let texture = shared.agiFixedLamps.value;
  let rows = texture.image.height;
  if (lit.length > rows) {
    while (rows < lit.length) rows *= 2;
    texture.dispose();
    texture = shared.agiFixedLamps.value = makeTable(rows);
  }
  const data = texture.image.data as Float32Array;
  data.fill(0);
  lit.forEach(({ position, range, spot, color, up, room }, index) => {
    const at = index * COLUMNS * 4;
    const own = Math.floor(room);
    data.set([position.x, position.y, position.z, range,
      spot?.axis.x ?? 0, spot?.axis.y ?? 0, spot?.axis.z ?? 0, spot?.coneCos ?? (room > own ? DUCT_POINT : POINT),
      color.r, color.g, color.b, spot?.penumbraCos ?? up ?? 1], at);
    const entry = own * COLUMNS * 4 + 12;
    if (!data[entry + 1]) data[entry] = index;
    data[entry + 1]!++;
  });
  shared.agiFixedCount.value = lit.length;
  shared.agiFixedCommon.value = data[13]!;
  texture.needsUpdate = true;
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
uniform int agiFixedCommon;
uniform sampler2D agiFixedLamps;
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
  int room = int( mod( agiCell, ${DUCT_CELL.toFixed(1)} ) + 0.5 );
  // A room reads the lamps outside every room, then its own; a point outside every room, all of them.
  int everywhere = agiFixedCount;
  ivec2 own = ivec2( 0 );
  if ( room > 0 ) {
    everywhere = agiFixedCommon;
    own = ivec2( texelFetch( agiFixedLamps, ivec2( 3, room ), 0 ).xy );
  }
  for ( int i = 0; i < everywhere + own.y; i ++ ) {
    int row = i < everywhere ? i : own.x + i - everywhere;
    vec4 place = texelFetch( agiFixedLamps, ivec2( 0, row ), 0 );
    vec3 toLight = place.xyz - point;
    float squared = dot( toLight, toLight );
    float reach = place.w * place.w;
    if ( reach > 0.0 && squared >= reach ) continue;
    vec4 cone = texelFetch( agiFixedLamps, ivec2( 1, row ), 0 );
    // A strip light of a duct lights only over its duct (RENDU-3, room-mask.ts \`DUCT_LIGHT_MARK\`).
    if ( cone.w < -2.5 && agiCell < ${(DUCT_CELL - 0.5).toFixed(1)} ) continue;
    vec4 color = texelFetch( agiFixedLamps, ivec2( 2, row ), 0 );
    // A room's lamp: soft core and soft end (light-shape.ts lampFalloff), no root and no power.
    if ( cone.w < -1.5 ) {
      float soft = 1.0 - squared / reach;
      sum += color.rgb * ( mix( color.w, 1.0, clamp( toLight.y + 0.5, 0.0, 1.0 ) ) * max( dot( normal, toLight ), 0.0 ) * soft * soft / ( squared + reach * ${(LAMP_CORE ** 2).toFixed(6)} ) );
      continue;
    }
    float away = sqrt( squared );
    toLight /= max( away, 0.0001 );
    float lit = max( dot( normal, toLight ), 0.0 ) / max( pow( away, ${FIXED_DECAY.toFixed(1)} ), 0.01 );
    if ( reach > 0.0 ) {
      float edge = away / place.w;
      edge *= edge;
      edge = clamp( 1.0 - edge * edge, 0.0, 1.0 );
      lit *= edge * edge;
    }
    lit *= smoothstep( cone.w, color.w, dot( - toLight, cone.xyz ) );
    sum += color.rgb * lit;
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
