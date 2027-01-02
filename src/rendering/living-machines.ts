import * as T from 'three';
import { kitAssetFor, type KitAssetId } from '../content/asset-kit';
import type { Entity } from '../content/room';
import { localSize, orientationMatrix } from '../content/room-edit';
import { buildKitAsset } from './kit/build';
import type { Mesher } from './kit/mesher';

/**
 * Machines of the decor that live (GRAPHISME-7, docs/257): their small lamps blink each at its own
 * pace, and the screens that were a plain dark face show a few lines, a curve or a level that
 * moves. On demand, only the rooms with such a machine (`visuals.ts`).
 *
 * The drawing of the machine is not touched: the faces of its lamps and screens are found again in
 * its own builder and covered by one mesh for the whole room, one draw call, unlit, no texture.
 * It moves twice a second at most ({@link TICK}), and only while one of them is in the picture: a
 * room without any stays at rest. What says something of the game (an indicator, a clue, a screen of
 * ZIA) has a mechanism: never touched.
 * They panic a moment when an AI speaks, and turn red when her network falls (GRAPHISME-28).
 */

/** Machines whose small lamps blink; `screen`: their dark glass lights up too. */
const MACHINES: Partial<Record<KitAssetId, { readonly screen?: true }>> = {
  'server-rack': {}, 'card-rack': {}, 'tape-drive': {}, 'ups-unit': {}, 'control-console': {}, 'line-console': {}, 'mimic-board': {},
  monitor: { screen: true }, 'robot-controller': { screen: true },
};

/** Seconds between two states. */
export const TICK = 0.5;
/** Farther than this (m), a lamp is a dot: it waits for the next picture drawn. */
const NEAR = 12;
/** Changes a second while they panic, and for how long (s): a message, a network lost. */
export const PANIC = { pace: 8, said: 3.5, lost: 6 } as const;
/** In front of the face it covers (m). */
const OVER = 0.004;
/** A lamp is smaller than this (m²), a screen larger. */
const LAMP = 0.004;

const VERTEX = /* glsl */ `
attribute vec4 agiLive;
attribute vec3 color;
varying vec4 vAgiLive;
varying vec3 vAgiTint;
void main() {
  vAgiLive = agiLive;
  vAgiTint = color;
  gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
}`;

const FRAGMENT = /* glsl */ `
uniform float agiTick;
// 0 calm, 1 an AI speaks, 2 her network just fell.
uniform float agiStir;
uniform float agiFast;
varying vec4 vAgiLive;
varying vec3 vAgiTint;
float agiHash( float n ) { return fract( sin( n * 12.9898 ) * 43758.5453 ); }
void main() {
  vec2 at = vAgiLive.xy;
  float seed = vAgiLive.z;
  vec3 tint;
  if ( vAgiLive.w < 0.5 ) {
    // A lamp: one in three is steady, the others change at their own pace.
    float pace = floor( agiTick / ( 1.0 + floor( agiHash( seed ) * 4.0 ) ) );
    float lit = agiHash( seed + 7.0 ) < 0.34 ? 1.0 : step( 0.4, agiHash( seed + pace * 0.37 ) );
    if ( agiStir > 0.5 ) lit = step( 0.45, agiHash( seed + mod( agiFast, 61.0 ) * 0.61 ) );
    tint = vAgiTint * mix( 0.1, 1.0, lit );
    if ( agiStir > 1.5 ) tint = vec3( 1.0, 0.1, 0.03 ) * mix( 0.06, 1.0, step( 0.5, fract( agiFast * 0.25 + step( 0.5, agiHash( seed + 11.0 ) ) * 0.5 ) ) );
  } else {
    // A screen: lines that scroll, a curve, or bars. From afar, their mean.
    float kind = agiHash( seed ) * 3.0, ink;
    float far = clamp( fwidth( at.y ) * 20.0 - 0.3, 0.0, 1.0 );
    vec2 inside = step( vec2( 0.06, 0.08 ), at ) * step( at, vec2( 0.94, 0.92 ) );
    if ( kind < 1.5 ) {
      float row = at.y * 11.0 - 0.5, line = floor( row ) - agiTick;
      float wide = 0.15 + 0.7 * agiHash( line + seed * 31.0 );
      ink = mix( step( abs( fract( row ) - 0.5 ), 0.2 ) * step( at.x - 0.08, wide ), 0.2, far );
    } else if ( kind < 2.3 ) {
      float curve = 0.5 + 0.16 * sin( at.x * 9.0 + agiTick * 0.9 ) + 0.1 * sin( at.x * 23.0 - agiTick * 1.7 + seed * 9.0 );
      ink = max( 1.0 - abs( at.y - curve ) / ( 0.025 + fwidth( at.y ) ), 0.14 * step( 0.9, max( fract( at.x * 6.0 ), fract( at.y * 4.0 ) ) ) );
    } else {
      float bar = floor( at.x * 9.0 );
      ink = step( 0.25, fract( at.x * 9.0 ) ) * step( at.y - 0.1, 0.12 + 0.6 * agiHash( bar + seed * 17.0 + floor( agiTick * 0.5 ) * 0.11 ) ) * 0.8;
    }
    vec3 glass = vec3( 0.006, 0.022, 0.034 );
    tint = glass + ( agiHash( seed + 3.0 ) < 0.6 ? vec3( 0.12, 0.62, 0.42 ) : vec3( 0.16, 0.5, 0.75 ) ) * clamp( ink, 0.0, 1.0 ) * inside.x * inside.y;
  }
  gl_FragColor = vec4( tint, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

interface Face { readonly corners: readonly number[]; readonly normal: readonly number[]; readonly tint: readonly number[]; readonly screen: boolean }

/** The lamps and screens of a machine: its flat faces alone of a bright colour, or of dark blue glass. */
export function livingFaces(meshers: readonly Mesher[], screens: boolean): Face[] {
  const faces: Face[] = [];
  for (const { prims, positions, normals, colors } of meshers) for (const { start, end, solid } of prims) {
    if (solid || end - start !== 2) continue;
    const at = start * 9, [r, g, b] = colors.slice(at, at + 3) as [number, number, number];
    // Corners of a quad as `Mesher.quad` writes it: a, b, c then a, c, d (or the other way round).
    const points = [0, 1, 2, 3, 4, 5].map(k => positions.slice(at + k * 3, at + k * 3 + 3));
    const near = (p: readonly number[], q: readonly number[]) => p.every((value, k) => Math.abs(value - q[k]!) < 1e-6);
    const unique = points.filter((point, k) => points.findIndex(other => near(other, point)) === k);
    if (unique.length !== 4) continue;
    const span = [0, 1, 2].map(k => Math.max(...unique.map(p => p[k]!)) - Math.min(...unique.map(p => p[k]!)));
    const area = [...span].sort((p, q) => q - p).slice(0, 2).reduce((p, q) => p * q, 1);
    const most = Math.max(r, g, b), vivid = most - Math.min(r, g, b) > most * 0.6;
    const screen = screens && area > LAMP * 3 && b === most && b > r * 2 && b < 0.2;
    if (!screen && !(vivid && most > 0.3 && area < LAMP)) continue;
    faces.push({ corners: points.flat(), normal: normals.slice(at, at + 3), tint: [r, g, b], screen });
  }
  return faces;
}

export class LivingMachines {
  readonly mesh: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  private readonly spots: T.Sphere[] = [];
  private readonly sight = new T.Frustum();
  private readonly toClip = new T.Matrix4();
  /** One of them is in the picture: the view draws again at the next tick. */
  inSight = false;
  private signs: { readonly said: number; readonly network: number } | undefined;
  private spoke = -Infinity;
  private lost = -Infinity;

  constructor(decor: readonly Entity[]) {
    const positions: number[] = [], colors: number[] = [], live: number[] = [];
    const built = new Map<string, readonly Face[]>();
    const point = new T.Vector3(), normal = new T.Vector3(), frame = new T.Matrix4(), turn = new T.Matrix4();
    for (const entity of decor) {
      const asset = kitAssetFor(entity), machine = MACHINES[asset];
      if (!machine || entity.mechanism || entity.surface) continue;
      const size = localSize(entity), key = `${asset}|${size.join()}|${entity.color}`;
      let faces = built.get(key);
      if (!faces) {
        const { body, light } = buildKitAsset(asset, { size, color: entity.color }, true);
        built.set(key, faces = livingFaces([body, light], machine.screen === true));
      }
      if (!faces.length) continue;
      const [m, at] = [orientationMatrix(entity), entity.position];
      frame.set(m[0]!, m[1]!, m[2]!, at[0], m[3]!, m[4]!, m[5]!, at[1], m[6]!, m[7]!, m[8]!, at[2], 0, 0, 0, 1);
      if (entity.angle) frame.multiplyMatrices(turn.makeRotationY(entity.angle * Math.PI / 180), frame.setPosition(0, 0, 0)).setPosition(...at);
      this.spots.push(new T.Sphere(new T.Vector3(...at), Math.hypot(...size) / 2));
      faces.forEach((face, rank) => {
        const seed = (Math.abs(Math.sin(at[0] * 3.1 + at[1] * 7.7 + at[2] * 5.3 + rank * 1.37)) * 977) % 1;
        normal.set(face.normal[0]!, face.normal[1]!, face.normal[2]!);
        // Across and up the face, from its own corners: which ones its picture lies along.
        const up = Math.abs(face.normal[1]!) > 0.9 ? 2 : 1, across = Math.abs(face.normal[0]!) > 0.9 ? 2 : 0;
        const range = (axis: number) => { const all = [0, 1, 2, 3, 4, 5].map(k => face.corners[k * 3 + axis]!); return [Math.min(...all), Math.max(...all)] as const; };
        const [left, right] = range(across), [low, high] = range(up);
        for (let k = 0; k < 6; k++) {
          point.fromArray(face.corners, k * 3);
          live.push((point.getComponent(across) - left) / (right - left || 1), (point.getComponent(up) - low) / (high - low || 1), seed, face.screen ? 1 : 0);
          point.addScaledVector(normal, OVER).applyMatrix4(frame);
          positions.push(point.x, point.y, point.z);
          colors.push(...face.tint);
        }
      });
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    geometry.setAttribute('agiLive', new T.Float32BufferAttribute(live, 4));
    geometry.computeBoundingSphere();
    this.mesh = new T.Mesh(geometry, new T.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { agiTick: { value: 0 }, agiStir: { value: 0 }, agiFast: { value: 0 } }, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    this.mesh.material.name = 'living-machines';
    this.mesh.name = 'living-machines';
    this.mesh.raycast = () => undefined;
  }

  /** How many machines live in the room. */
  get count() {
    return this.spots.length;
  }

  /** How many pictures a second they ask for while in sight. */
  get pace() { return this.mesh.material.uniforms.agiStir!.value ? PANIC.pace : 1 / TICK; }

  /** `on`: not in Éco. `calm`: « animations réduites », lit without a change. `signs`: the messages said so far, and the network where R-01 is (0 to 3). */
  update(seconds: number, camera: T.Camera, on: boolean, calm: boolean, signs?: { readonly said: number; readonly network: number }) {
    if (signs && this.signs) {
      if (signs.said !== this.signs.said) this.spoke = seconds;
      if (!signs.network && this.signs.network) this.lost = seconds;
      if (signs.network) this.lost = -Infinity;
    }
    this.signs = signs;
    const { agiStir, agiFast } = this.mesh.material.uniforms;
    agiStir!.value = calm ? 0 : seconds - this.lost < PANIC.lost ? 2 : seconds - this.spoke < PANIC.said ? 1 : 0;
    agiFast!.value = Math.floor(seconds * PANIC.pace) % 4096;
    this.mesh.visible = on;
    this.sight.setFromProjectionMatrix(this.toClip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem);
    this.inSight = on && !calm && this.spots.some(spot => spot.center.distanceTo(camera.position) < NEAR && this.sight.intersectsSphere(spot));
    if (!calm) this.mesh.material.uniforms.agiTick!.value = Math.floor(seconds / TICK) % 4096;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
