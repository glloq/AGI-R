import * as T from 'three';
import { ROOM_LIGHT_MODES } from '../content/room-light-modes';
import { roomRects } from '../content/room-rects';
import type { FloorPlan } from '../content/room';
import { patchShader } from './shader-patch';
import type { FaceTest } from './subdivide';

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
 *
 * The same chunk gives the robot's head lamp its halo (ADR 0137): a faint light all around the
 * lamp, out of its cone, so that a dark room shows where the robot stands. It is the spot light
 * itself, read once more with a short range and no cone: no second light, no shadow lookup.
 */

/**
 * Share of the head lamp's light given all around it, and how far (m). The halo fades with the
 * squared distance, (1 − d²/range²)², and never exceeds its share: the robot's own body, right
 * under the lamp, does not burn white.
 */
export const HALO = { share: 0.1, range: 3 };
/** Added to the room of a spot light in `agiSpotRooms` to say it has a halo (rooms are whole numbers). */
const HALO_MARK = 0.25;

/**
 * A room of the plan without a lit lamp (`darkRooms`) is a dark room (ADR 0137): its ambience, fill
 * suns included, is cut to this share. The test is made at the vertices, against the rectangles
 * of the dark rooms, and a fragment only multiplies its ambience by the result: tested per
 * fragment, even without a texture, it cost 5 to 15 % of the frame rate in software rendering.
 * A vertex of the decor is tested at the centre of its cell (`CELL_ATTRIBUTE`), just in front of
 * its face: corners lie exactly on the limits of the rooms. Only the materials of a plan that has
 * a dark room carry the test (`AGI_DARK`, the number of rectangles).
 */
export const DARK_PART = 0.3;
/**
 * How far out of a dark room a vertex still counts as inside (m). The centre of a cell can lie
 * exactly on a limit (the top of a wall, the jamb of a door): the rounding of each vertex would
 * then decide for it, and one face would get three answers.
 */
export const DARK_SLACK = 0.01;
/** Most rectangles of dark rooms tested per vertex; a plan with more keeps the first ones. */
export const MAX_DARK_RECTS = 16;

/** The rooms whose ambience is changed: the dark ones, and those given a light mode (EX-1). */
const tinted = (plan: Pick<FloorPlan, 'rooms'>, dark: readonly boolean[]) =>
  plan.rooms.flatMap((room, index) => dark[index] || room.light ? roomRects(room).map(item => ({ item, room })) : []).slice(0, MAX_DARK_RECTS);

/** The rectangles of the dark rooms of a plan, as centre and half size on the ground (x, z, hx, hz), flat. */
export function darkRects(plan: Pick<FloorPlan, 'rooms'>, dark: readonly boolean[] = []) {
  return tinted(plan, dark).flatMap(({ item }) => [item.x + item.width / 2, item.z + item.depth / 2, item.width / 2, item.depth / 2]);
}

/**
 * The ambience of each rectangle of `darkRects`, as a colour it is multiplied by (r, g, b, flat):
 * the tint of the room's light mode (EX-1), else `DARK_PART` (a dark room without a mode).
 */
export function darkTints(plan: Pick<FloorPlan, 'rooms'>, dark: readonly boolean[] = []) {
  return tinted(plan, dark).flatMap(({ room }) => room.light ? [...ROOM_LIGHT_MODES[room.light].tint] : [DARK_PART, DARK_PART, DARK_PART]);
}

/**
 * Vertex attribute of the cut decor: the vector from a vertex to the centre of its cell
 * (`subdivide.ts`). The room of a vertex is looked up there. A vertex on the axis of a shared
 * wall belongs to no room, or to the one next door: looked up at the vertex, the lamp of that
 * room would light the first cell of the wall beyond it. Meshes without the attribute (moving
 * objects) read zero: their vertices look up their own room.
 */
export const CELL_ATTRIBUTE = 'agiFixedCell';
/** Its declaration in a vertex shader, once whichever patches ask for it. */
export const CELL_DECLARATION = `#ifndef AGI_CELL\n#define AGI_CELL\nattribute vec3 ${CELL_ATTRIBUTE};\n#endif\n`;

/**
 * The faces of the decor that lie across the limit of a dark room (`darkRects`): they are cut
 * into cells, each wholly dark or wholly lit, whatever lamp reaches them. A face inside one
 * rectangle, or outside them all, is tested once at its centre and stays whole.
 */
export function acrossDark(rects: ArrayLike<number>, slack = 0.01): FaceTest {
  return (corners, normal) => {
    for (let i = 0; i + 3 < rects.length; i += 4) {
      let over = true;
      let within = true;
      for (const axis of [0, 2]) {
        // Where its vertices look: just in front of the face (a face lying on a limit faces one room).
        const at = corners.map(corner => corner[axis]! + normal[axis]! * AHEAD - rects[i + axis / 2]!);
        const half = rects[i + 2 + axis / 2]!;
        const low = Math.min(...at);
        const high = Math.max(...at);
        over &&= low < half - slack && high > slack - half;
        within &&= low >= -half - slack && high <= half + slack;
      }
      if (over && !within) return true;
    }
    return false;
  };
}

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
  /** 1 with a plan: read by the lamps lit at the vertices (fixed-lights.ts); the fragment test is a define. */
  agiRoomOn: { value: 0 },
  /** How much the dark and tinted rooms change their ambience: 1 in the game, 0 under the work light of the editor. */
  agiRoomDim: { value: 1 },
  /** Rectangles of the dark rooms (`darkRects`). */
  agiDarkRooms: { value: new Float32Array(0) },
  /** Their ambience (`darkTints`), r, g, b each. */
  agiDarkTints: { value: new Float32Array(0) },
  agiRoomMap: { value: null as T.Texture | null },
  /** Grid origin (x, z) and size (m). */
  agiRoomBox: { value: new T.Vector4(0, 0, 1, 1) },
  agiPointRooms: { value: new Float32Array(0) },
  agiSpotRooms: { value: new Float32Array(0) },
};

/** Define of a material drawn in a room with a plan: without it the room test is not compiled at all. */
const ROOMS = 'AGI_ROOMS';
/** Define of a material drawn in a plan that has dark rooms: the number of their rectangles. */
const DARK = 'AGI_DARK';
/** Define of a view whose decor is not cut (the editor): the dark rooms are tested per fragment. */
const EXACT = 'AGI_DARK_EXACT';
/**
 * The ambience at a ground point, as a colour: the tint of the first rectangle of a dark or tinted
 * room it lies in (or within `slack` of), white elsewhere; `agiRoomDim` scales the change.
 */
const AMBIENT_AT = `uniform float agiRoomDim;
uniform vec4 agiDarkRooms[ ${DARK} ];
uniform vec3 agiDarkTints[ ${DARK} ];
vec3 agiAmbientAt( vec2 p, float slack ) {
  vec3 tint = vec3( 1.0 );
  float found = 0.0;
  for ( int i = 0; i < ${DARK}; i ++ ) {
    vec2 away = abs( p - agiDarkRooms[ i ].xy ) - agiDarkRooms[ i ].zw;
    float inside = step( max( away.x, away.y ), slack ) * ( 1.0 - found );
    tint = mix( tint, agiDarkTints[ i ], inside );
    found = max( found, inside );
  }
  return mix( vec3( 1.0 ), tint, agiRoomDim );
}
`;
const VERTEX_DECLARATIONS = `#ifdef ${ROOMS}
varying vec3 vAgiWorld;
#if defined( ${DARK} ) && ! defined( ${EXACT} )
${CELL_DECLARATION}${AMBIENT_AT}varying vec3 vAgiAmbient;
#endif
#endif
`;
const VERTEX_WORLD = `
#ifdef ${ROOMS}
vec4 agiWorld = vec4( transformed, 1.0 );
#ifdef USE_BATCHING
  agiWorld = batchingMatrix * agiWorld;
#endif
#ifdef USE_INSTANCING
  agiWorld = instanceMatrix * agiWorld;
#endif
vAgiWorld = ( modelMatrix * agiWorld ).xyz;
#if defined( ${DARK} ) && ! defined( ${EXACT} )
vAgiAmbient = agiAmbientAt( ( vAgiWorld + mat3( modelMatrix ) * ${CELL_ATTRIBUTE} + inverseTransformDirection( transformedNormal, viewMatrix ) * ${AHEAD.toFixed(2)} ).xz, ${DARK_SLACK} );
#endif
#endif
`;
const FRAGMENT_DECLARATIONS = `
#if NUM_SPOT_LIGHTS > 0
uniform float agiSpotRooms[ NUM_SPOT_LIGHTS ];
#endif
#ifdef ${ROOMS}
varying vec3 vAgiWorld;
#ifdef ${DARK}
#ifdef ${EXACT}
${AMBIENT_AT}#else
varying vec3 vAgiAmbient;
#endif
#endif
uniform sampler2D agiRoomMap;
uniform vec4 agiRoomBox;
#if NUM_POINT_LIGHTS > 0
uniform float agiPointRooms[ NUM_POINT_LIGHTS ];
#endif
float agiRoomAt( vec3 p ) {
  vec2 uv = ( p.xz - agiRoomBox.xy ) / agiRoomBox.zw;
  if ( uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0 ) return 0.0;
  return floor( texture2D( agiRoomMap, uv ).r * 255.0 + 0.5 );
}
float agiLit( float lightRoom, float fragmentRoom ) {
  return ( lightRoom < 0.5 || fragmentRoom < 0.5 || abs( lightRoom - fragmentRoom ) < 0.5 ) ? 1.0 : 0.0;
}
#endif
`;

/**
 * The lighting chunk with the halo of the head lamp and, in a room with a plan (`AGI_ROOMS`), the
 * room test after each point and spot light; in a plan with dark rooms (`AGI_DARK`), the ambience
 * times the share its vertices computed. The halo is a window on the squared distance: no square
 * root, no power.
 */
function maskedLights() {
  const chunk = T.ShaderChunk.lights_fragment_begin;
  const point = 'getPointLightInfo( pointLight, geometryPosition, directLight );';
  const spot = 'getSpotLightInfo( spotLight, geometryPosition, directLight );';
  const start = 'vec3 geometryNormal = normal;';
  if (![point, spot, start].every(text => chunk.includes(text))) throw new Error('three: lights_fragment_begin changed, room mask not applied');
  const rooms = (code: string) => `\n#ifdef ${ROOMS}\n${code}\n#endif`;
  return chunk
    .replace(start, start + rooms(`float agiFragmentRoom = agiRoomAt( vAgiWorld + inverseTransformDirection( normal, viewMatrix ) * ${AHEAD.toFixed(2)} );`))
    .replace(point, point + rooms('\t\tdirectLight.color *= agiLit( agiPointRooms[ i ], agiFragmentRoom );'))
    .replace(spot, `${spot}
		if ( fract( agiSpotRooms[ i ] ) > 0.1 ) {
			vec3 agiTo = spotLight.position - geometryPosition;
			float agiNear = max( 0.0, 1.0 - dot( agiTo, agiTo ) * ${(1 / HALO.range ** 2).toFixed(4)} );
			directLight.color = max( directLight.color, spotLight.color * ( ${HALO.share} * agiNear * agiNear ) );
		}${rooms('\t\tdirectLight.color *= agiLit( agiSpotRooms[ i ], agiFragmentRoom );')}`)
    + `
#if defined( ${DARK} ) && defined( RE_IndirectDiffuse )
	#ifdef ${EXACT}
		irradiance *= agiAmbientAt( vAgiWorld.xz, 0.0 );
	#else
		irradiance *= vAgiAmbient;
	#endif
#endif
`;
}
let lightsChunk: string | undefined;

type LitMaterial = T.MeshStandardMaterial | T.MeshLambertMaterial | T.MeshPhongMaterial;
const isLit = (material: T.Material): material is LitMaterial =>
  Boolean((material as T.MeshStandardMaterial).isMeshStandardMaterial || (material as T.MeshLambertMaterial).isMeshLambertMaterial || (material as T.MeshPhongMaterial).isMeshPhongMaterial);

const LIGHTS = '#include <lights_fragment_begin>';

/**
 * Adds the halo and the room test to a lit material (once; it recompiles once). `rooms`: the
 * material is drawn in a room with a plan; elsewhere the room test is left out of its program
 * (one varying, one texture fetch and a few tests less per fragment).
 * `dark`: the number of rectangles of dark rooms in the plan; with none, no vertex tests them.
 * `exact`: they are tested per fragment (a view whose decor is not cut into cells).
 */
export function patchMaterial(material: T.Material, rooms = true, dark = 0, exact = false) {
  if (!isLit(material)) return false;
  const defines: Record<string, unknown> = (material.defines ??= {});
  const darkened = rooms && dark > 0;
  for (const [name, value] of [[ROOMS, rooms ? '' : undefined], [DARK, darkened ? dark : undefined], [EXACT, darkened && exact ? '' : undefined]] as const) {
    if (defines[name] === value) continue;
    if (value === undefined) delete defines[name];
    else defines[name] = value;
    material.needsUpdate = true;
  }
  lightsChunk ??= maskedLights();
  const chunk = lightsChunk;
  return patchShader(material, 'agiRoomMask', LIGHTS, shader => {
    Object.assign(shader.uniforms, roomMaskUniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERTEX_DECLARATIONS}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n${VERTEX_WORLD}`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAGMENT_DECLARATIONS}`)
      .replace(LIGHTS, chunk);
  });
}

/** Keeps the lights of a scene in their rooms (see the module comment). */
export class RoomLightMask {
  private readonly grid?: RoomGrid;
  /** Rectangles of the dark rooms of the plan (`darkRects`). */
  readonly dark = new Float32Array(0);
  /** Their ambience (`darkTints`). */
  readonly tints = new Float32Array(0);
  private readonly texture?: T.DataTexture;
  private readonly position = new T.Vector3();
  /** Materials patched so far (for the diagnostics). */
  patched = 0;

  /** `exact`: the decor of the view is not cut into cells (the editor); dark rooms are tested per fragment. */
  constructor(plan: Pick<FloorPlan, 'rooms'> | undefined, dark?: readonly boolean[], private readonly exact = false) {
    if (!plan) return;
    this.dark = new Float32Array(darkRects(plan, dark));
    this.tints = new Float32Array(darkTints(plan, dark));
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
   * and every point and spot light gets the room it stands in, in the renderer's order. `halo`
   * is the spot light that also lights faintly all around itself (the robot's head lamp).
   */
  prepare(scene: T.Scene, camera: T.Camera, halo?: T.Light) {
    // Every room patches its materials (the halo lives in the same chunk); the room test is
    // compiled only where there is a plan.
    const rooms = Boolean(this.grid);
    scene.traverse(object => {
      const material = (object as T.Mesh).material;
      if (!material) return;
      for (const item of Array.isArray(material) ? material : [material]) if (patchMaterial(item, rooms, this.dark.length / 4, this.exact)) this.patched++;
    });
    if (this.grid) {
      roomMaskUniforms.agiRoomMap.value = this.texture!;
      roomMaskUniforms.agiRoomBox.value.set(this.grid.x, this.grid.z, this.grid.columns * this.grid.cell, this.grid.rows * this.grid.cell);
    }
    roomMaskUniforms.agiRoomOn.value = this.grid ? 1 : 0;
    roomMaskUniforms.agiDarkRooms.value = this.dark;
    roomMaskUniforms.agiDarkTints.value = this.tints;
    // The light arrays always match the lights of this render (their sizes are in the shaders).
    const points: number[] = [];
    const spots: number[] = [];
    for (const light of rendererLightOrder(scene, camera)) {
      if (!(light as T.PointLight).isPointLight && !(light as T.SpotLight).isSpotLight) continue;
      light.getWorldPosition(this.position);
      const room = this.grid ? gridRoom(this.grid, this.position.x, this.position.z) : 0;
      ((light as T.PointLight).isPointLight ? points : spots).push(room + (light === halo ? HALO_MARK : 0));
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
