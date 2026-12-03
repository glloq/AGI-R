import * as T from 'three';
import { roomRects } from '../content/floor-plan-data';
import type { FloorPlan } from '../content/room';

/**
 * Lamps stay in their room. Three.js lights reach every surface in range, through walls: only a
 * light with a shadow slot is stopped by them, and shadow slots are few on old PCs (ADR 0016).
 * For a room built from a floor plan, a small grid says which room each spot of the ground
 * belongs to; every lit material looks up the room of its fragment (just in front of its face,
 * so a wall is lit by the room it faces) and ignores point and spot lights of other rooms.
 * No extra pass, no shadow: one texture fetch per fragment.
 *
 * Lights or fragments outside every room of the plan (index 0) are not restricted; rooms without
 * a floor plan are not either. The sun, the ambient light and the fill probe light everything.
 */

/** Grid cell (m): fine enough to tell the two faces of a 15 cm wall apart. */
const CELL = 0.05;
/** Largest side of the grid texture (texels). */
const MAX_TEXELS = 1024;
/** How far in front of its face a fragment looks up its room (m). */
export const AHEAD = 0.06;

export interface RoomGrid {
  readonly x: number;
  readonly z: number;
  readonly cell: number;
  readonly columns: number;
  readonly rows: number;
  /** Room index + 1 per cell, row by row along Z (0: outside every room). */
  readonly data: Uint8Array;
}

/** The room grid of a floor plan (pure). */
export function roomGrid(plan: Pick<FloorPlan, 'rooms'>): RoomGrid {
  const rects = plan.rooms.flatMap(roomRects);
  const x = Math.min(...rects.map(item => item.x)) - 0.5;
  const z = Math.min(...rects.map(item => item.z)) - 0.5;
  const width = Math.max(...rects.map(item => item.x + item.width)) + 0.5 - x;
  const depth = Math.max(...rects.map(item => item.z + item.depth)) + 0.5 - z;
  const cell = Math.max(CELL, width / MAX_TEXELS, depth / MAX_TEXELS);
  const columns = Math.ceil(width / cell);
  const rows = Math.ceil(depth / cell);
  const data = new Uint8Array(columns * rows);
  plan.rooms.forEach((room, index) => {
    for (const item of roomRects(room)) {
      // Cells whose centre lies in the rectangle.
      const c0 = Math.max(0, Math.round((item.x - x) / cell));
      const c1 = Math.min(columns, Math.round((item.x + item.width - x) / cell));
      const r0 = Math.max(0, Math.round((item.z - z) / cell));
      const r1 = Math.min(rows, Math.round((item.z + item.depth - z) / cell));
      for (let row = r0; row < r1; row++) data.fill(index + 1, row * columns + c0, row * columns + c1);
    }
  });
  return { x, z, cell, columns, rows, data };
}

/** The room index (+1) of a ground point in the grid, 0 outside every room. */
export function gridRoom(grid: RoomGrid, x: number, z: number) {
  const column = Math.floor((x - grid.x) / grid.cell);
  const row = Math.floor((z - grid.z) / grid.cell);
  if (column < 0 || row < 0 || column >= grid.columns || row >= grid.rows) return 0;
  return grid.data[row * grid.columns + column]!;
}

/**
 * The order in which the WebGL renderer fills its light arrays: lights met while walking the
 * visible scene depth first, then a stable sort that puts shadow-casting lights (and lights with
 * a texture) first (three/src/renderers/webgl/WebGLLights.js, `shadowCastingAndTexturingLightsFirst`).
 */
export function rendererLightOrder(scene: T.Object3D, camera: T.Camera) {
  const lights: T.Light[] = [];
  scene.traverseVisible(object => {
    if ((object as T.Light).isLight && object.layers.test(camera.layers)) lights.push(object as T.Light);
  });
  const weight = (light: T.Light) => (light.castShadow ? 2 : 0) + ((light as T.SpotLight).map ? 1 : 0);
  return lights.sort((a, b) => weight(b) - weight(a));
}

/** Uniforms shared by every patched material (one active view at a time). */
export const roomMaskUniforms = {
  agiRoomOn: { value: 0 },
  agiRoomMap: { value: null as T.Texture | null },
  /** Grid origin (x, z) and size (m). */
  agiRoomBox: { value: new T.Vector4(0, 0, 1, 1) },
  agiPointRooms: { value: new Float32Array(0) },
  agiSpotRooms: { value: new Float32Array(0) },
};

const VERTEX_DECLARATIONS = 'varying vec3 vAgiWorld;\n';
const VERTEX_WORLD = `
vec4 agiWorld = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
  agiWorld = batchingMatrix * agiWorld;
#endif
#ifdef USE_INSTANCING
  agiWorld = instanceMatrix * agiWorld;
#endif
vAgiWorld = ( modelMatrix * agiWorld ).xyz;
`;
const FRAGMENT_DECLARATIONS = `
varying vec3 vAgiWorld;
uniform float agiRoomOn;
uniform sampler2D agiRoomMap;
uniform vec4 agiRoomBox;
#if NUM_POINT_LIGHTS > 0
uniform float agiPointRooms[ NUM_POINT_LIGHTS ];
#endif
#if NUM_SPOT_LIGHTS > 0
uniform float agiSpotRooms[ NUM_SPOT_LIGHTS ];
#endif
float agiRoomAt( vec3 p ) {
  vec2 uv = ( p.xz - agiRoomBox.xy ) / agiRoomBox.zw;
  if ( agiRoomOn < 0.5 || uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0 ) return 0.0;
  return floor( texture2D( agiRoomMap, uv ).r * 255.0 + 0.5 );
}
float agiLit( float lightRoom, float fragmentRoom ) {
  return ( lightRoom < 0.5 || fragmentRoom < 0.5 || abs( lightRoom - fragmentRoom ) < 0.5 ) ? 1.0 : 0.0;
}
`;

/** The lighting chunk with the room test after each point and spot light is evaluated. */
function maskedLights() {
  const chunk = T.ShaderChunk.lights_fragment_begin;
  const point = 'getPointLightInfo( pointLight, geometryPosition, directLight );';
  const spot = 'getSpotLightInfo( spotLight, geometryPosition, directLight );';
  const start = 'vec3 geometryNormal = normal;';
  if (![point, spot, start].every(text => chunk.includes(text))) throw new Error('three: lights_fragment_begin changed, room mask not applied');
  return chunk
    .replace(start, `${start}\nfloat agiFragmentRoom = agiRoomAt( vAgiWorld + inverseTransformDirection( normal, viewMatrix ) * ${AHEAD.toFixed(2)} );`)
    .replace(point, `${point}\n\t\tdirectLight.color *= agiLit( agiPointRooms[ i ], agiFragmentRoom );`)
    .replace(spot, `${spot}\n\t\tdirectLight.color *= agiLit( agiSpotRooms[ i ], agiFragmentRoom );`);
}
let lightsChunk: string | undefined;

type LitMaterial = T.MeshStandardMaterial | T.MeshLambertMaterial | T.MeshPhongMaterial;
const isLit = (material: T.Material): material is LitMaterial =>
  Boolean((material as T.MeshStandardMaterial).isMeshStandardMaterial || (material as T.MeshLambertMaterial).isMeshLambertMaterial || (material as T.MeshPhongMaterial).isMeshPhongMaterial);

/** Adds the room test to a lit material (once; it recompiles once). */
export function patchMaterial(material: T.Material) {
  if (!isLit(material) || material.userData.agiRoomMask) return false;
  material.userData.agiRoomMask = true;
  lightsChunk ??= maskedLights();
  const chunk = lightsChunk;
  const previous = material.onBeforeCompile.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    previous(shader, renderer);
    Object.assign(shader.uniforms, roomMaskUniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERTEX_DECLARATIONS}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n${VERTEX_WORLD}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAGMENT_DECLARATIONS}`)
      .replace('#include <lights_fragment_begin>', chunk);
  };
  const key = material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey = () => `${key()}|agi-room-mask`;
  material.needsUpdate = true;
  return true;
}

/** Keeps the lights of a scene in their rooms (see the module comment). */
export class RoomLightMask {
  private readonly grid?: RoomGrid;
  private readonly texture?: T.DataTexture;
  private readonly position = new T.Vector3();
  /** Materials patched so far (for the diagnostics). */
  patched = 0;

  constructor(plan: Pick<FloorPlan, 'rooms'> | undefined) {
    if (!plan) return;
    this.grid = roomGrid(plan);
    const texture = new T.DataTexture(this.grid.data, this.grid.columns, this.grid.rows, T.RedFormat, T.UnsignedByteType);
    texture.magFilter = T.NearestFilter;
    texture.minFilter = T.NearestFilter;
    texture.generateMipmaps = false;
    texture.needsUpdate = true;
    this.texture = texture;
  }

  get active() {
    return Boolean(this.grid);
  }

  /**
   * Before each render (after the matrices are updated): new lit materials get the room test,
   * and every point and spot light gets the room it stands in, in the renderer's order.
   */
  prepare(scene: T.Scene, camera: T.Camera) {
    // Only rooms built from a plan change their materials; a material shared with an earlier
    // plan room keeps its test, switched off (agiRoomOn = 0).
    if (this.grid) {
      scene.traverse(object => {
        const material = (object as T.Mesh).material;
        if (!material) return;
        for (const item of Array.isArray(material) ? material : [material]) if (patchMaterial(item)) this.patched++;
      });
      roomMaskUniforms.agiRoomMap.value = this.texture!;
      roomMaskUniforms.agiRoomBox.value.set(this.grid.x, this.grid.z, this.grid.columns * this.grid.cell, this.grid.rows * this.grid.cell);
    }
    roomMaskUniforms.agiRoomOn.value = this.grid ? 1 : 0;
    // The light arrays always match the lights of this render (their sizes are in the shaders).
    const points: number[] = [];
    const spots: number[] = [];
    for (const light of rendererLightOrder(scene, camera)) {
      if (!(light as T.PointLight).isPointLight && !(light as T.SpotLight).isSpotLight) continue;
      light.getWorldPosition(this.position);
      const room = this.grid ? gridRoom(this.grid, this.position.x, this.position.z) : 0;
      ((light as T.PointLight).isPointLight ? points : spots).push(room);
    }
    if (roomMaskUniforms.agiPointRooms.value.length !== points.length) roomMaskUniforms.agiPointRooms.value = new Float32Array(points.length);
    if (roomMaskUniforms.agiSpotRooms.value.length !== spots.length) roomMaskUniforms.agiSpotRooms.value = new Float32Array(spots.length);
    roomMaskUniforms.agiPointRooms.value.set(points);
    roomMaskUniforms.agiSpotRooms.value.set(spots);
  }

  dispose() {
    this.texture?.dispose();
    if (roomMaskUniforms.agiRoomMap.value === this.texture) {
      roomMaskUniforms.agiRoomMap.value = null;
      roomMaskUniforms.agiRoomOn.value = 0;
    }
  }
}
