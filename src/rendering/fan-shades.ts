import * as T from 'three';
import { ceilingsOf } from './ink-feet';
import type { Entity } from '../content/room';
import { localSize, orientationMatrix } from '../content/room-edit';
import { patchShader } from './shader-patch';

/**
 * The shade that fans and grilles throw on the floor before them (GRAPHISME-27, docs/257): that of
 * the blades turns, and the blades themselves are blurred; that of the bars stays. Painted, not
 * computed: one draw call for the level, its own pixels only, dark in the light and nothing in the
 * dark. On demand (`visuals.ts`); still when the author turned the air of the fan off.
 */
type Shape = (size: readonly [number, number, number]) => { readonly y: number; readonly radius: number; readonly front: number; readonly blades: number; /** Its blades are seen: blurred. */ readonly blur: boolean };
const FANS: Readonly<Record<string, Shape>> = {
  fan: ([w, h, d]) => ({ y: 0, radius: Math.min(w, h) * 0.44, front: d * 0.34, blades: 4, blur: true }),
  'greenhouse-fan': ([w, h, d]) => ({ y: 0, radius: Math.min(w, h) * 0.42, front: d * 0.24, blades: 3, blur: true }),
  'pedestal-fan': ([w, h, d]) => { const radius = Math.min(0.45 * w, 0.32 * h); return { y: h / 2 - radius, radius, front: d * 0.28, blades: 3, blur: true }; },
  'extractor-fan': ([w, h, d]) => ({ y: 0, radius: Math.min(w, h) * 0.4, front: d * 0.4, blades: 4, blur: false }),
};
/** Grilles: how many bars, upright or lying. */
const GRILLES: Readonly<Record<string, { readonly bars: number; readonly upright: boolean }>> = {
  vent: { bars: 6, upright: false }, 'vent-cover': { bars: 6, upright: false }, 'cell-bars': { bars: 8, upright: true },
};
export const SHADING = [...Object.keys(FANS), ...Object.keys(GRILLES)];
/** Higher than this above the floor (m), its shade is lost. */
const HIGH = 3.2;
/** Pictures a second while a fan is seen, and how far it is (m). */
export const FAN_PACE = 12;
const NEAR = 9, SPEED = 2.6;

const FRAGMENT = /* glsl */ `
float agiShade;
if ( vAgiFan.z > 50.0 ) {
  // Bars, as many as said, softer and wider further from the foot.
  float agiSoft = 0.05 + 0.2 * vAgiFan.y;
  float agiBar = abs( fract( vAgiFan.x * ( vAgiFan.z - 50.0 ) ) - 0.5 );
  agiShade = smoothstep( 0.24 - agiSoft, 0.24 + agiSoft, agiBar ) * smoothstep( 0.0, 0.04, vAgiFan.x ) * smoothstep( 1.0, 0.96, vAgiFan.x ) * smoothstep( 0.0, 0.05, vAgiFan.y ) * smoothstep( 1.0, 0.35, vAgiFan.y );
} else {
  vec2 agiAt = vAgiFan.xy * 2.0 - 1.0;
  float agiR = length( agiAt ), agiBlur = vAgiFan.w > 1.5 ? 1.0 : 0.0;
  float agiTurn = atan( agiAt.y, agiAt.x ) * vAgiFan.z + agiSpin * vAgiFan.z * vAgiTurns;
  float agiBlade = smoothstep( -0.35, 0.45, cos( agiTurn + agiR * 1.4 ) );
  agiShade = agiBlur > 0.5
    ? ( 0.35 + 0.4 * agiBlade ) * smoothstep( 1.0, 0.94, agiR ) * smoothstep( 0.2, 0.26, agiR )
    : max( agiBlade * smoothstep( 1.0, 0.82, agiR ), smoothstep( 0.24, 0.16, agiR ) );
}
diffuseColor.a *= agiShade;
`;

export class FanShades {
  readonly mesh: T.Mesh<T.BufferGeometry, T.MeshLambertMaterial>;
  private readonly spin = { value: 0 };
  private readonly spots: T.Sphere[] = [];
  private readonly sight = new T.Frustum();
  private readonly toClip = new T.Matrix4();
  private step = -1;
  count = 0;

  constructor(entities: readonly Entity[]) {
    const positions: number[] = [], normals: number[] = [], colors: number[] = [], fans: number[] = [], turns: number[] = [], index: number[] = [];
    const floors = ceilingsOf(entities).filter(({ structure }) => structure === 'floor');
    const quad = (corners: readonly T.Vector3[], normal: T.Vector3, strength: number, kind: number, blur: number, turning: boolean) => {
      const first = positions.length / 3;
      corners.forEach((corner, k) => {
        positions.push(...corner.toArray());
        normals.push(...normal.toArray());
        colors.push(0.01, 0.01, 0.012, strength);
        fans.push(k === 1 || k === 2 ? 1 : 0, k > 1 ? 1 : 0, kind, blur);
        turns.push(turning ? 1 : 0);
      });
      index.push(first, first + 1, first + 2, first, first + 2, first + 3);
    };
    for (const entity of entities) {
      const model = entity.model ?? '', shape = FANS[model], grille = GRILLES[model];
      if ((!shape && !grille) || entity.surface || entity.mechanism || entity.tilt || entity.route || entity.mount !== undefined) continue;
      const size = localSize(entity), m = orientationMatrix(entity), at = new T.Vector3(...entity.position);
      // A grille laid flat throws nothing ahead.
      if (size[1] < size[2]) continue;
      const turn = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), (entity.angle ?? 0) * Math.PI / 180);
      const way = (x: number, z: number) => new T.Vector3(m[0]! * x + m[2]! * z, 0, m[6]! * x + m[8]! * z).applyQuaternion(turn);
      const side = way(1, 0), out = way(0, 1), { y = 0, radius = size[1] / 2, front = size[2] / 2, blades = 0, blur = false } = shape?.(size) ?? {};
      const turning = Boolean(shape) && entity.breeze !== 'off', half = shape ? radius : size[0] * 0.46;
      if (blur) {
        const middle = at.clone().addScaledVector(out, front).setY(at.y + y), up = new T.Vector3(0, radius, 0), right = side.clone().multiplyScalar(radius);
        quad([middle.clone().sub(right).sub(up), middle.clone().add(right).sub(up), middle.clone().add(right).add(up), middle.clone().sub(right).add(up)], out, 0.8, blades, 2, turning);
      }
      // The floor under it, all of its shade on one slab: none goes through a wall.
      const low = at.y + y - radius, from = front + 0.02 + Math.max(0, low - 0.4) * 0.12;
      const under = (x: number, z: number) => floors.filter(({ position: p, size: s }) => Math.abs(p[0] - x) <= s[0] / 2 && Math.abs(p[2] - z) <= s[2] / 2 && p[1] + s[1] / 2 <= low + 0.1).sort((a, b) => b.position[1] + b.size[1] / 2 - a.position[1] - a.size[1] / 2)[0];
      const foot = at.clone().addScaledVector(out, from), slab = under(foot.x, foot.z), ground = slab ? slab.position[1] + slab.size[1] / 2 : 0;
      const high = at.y + y - ground, strength = 0.42 * (1 - high / HIGH);
      if (!slab || strength <= 0.05) continue;
      let long = shape ? radius * 2.4 : Math.min(1.5, size[1] * 1.5);
      while (long > 0.2 && under(foot.x + out.x * long, foot.z + out.z * long) !== slab) long -= 0.1;
      if (long <= 0.2) continue;
      const wide = 1.25, base = foot.setY(ground + 0.0035), ahead = out.clone().multiplyScalar(long);
      const corner = (x: number, z: number) => base.clone().addScaledVector(side, x * half * (1 + (wide - 1) * z)).addScaledVector(ahead, z);
      if (shape) quad([corner(-1, 0), corner(1, 0), corner(1, 1), corner(-1, 1)], new T.Vector3(0, 1, 0), strength, blades, 0, turning);
      else if (grille!.upright) quad([corner(-1, 0), corner(1, 0), corner(1, 1), corner(-1, 1)], new T.Vector3(0, 1, 0), strength, 50 + grille!.bars, 0, false);
      else {
        // Lying bars: the same picture, a quarter turn round.
        quad([corner(-1, 0), corner(-1, 1), corner(1, 1), corner(1, 0)], new T.Vector3(0, 1, 0), strength, 50 + grille!.bars, 0, false);
      }
      this.count++;
      if (turning) this.spots.push(new T.Sphere(at, Math.max(...size) / 2 + 0.6));
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
    geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 4));
    geometry.setAttribute('agiFan', new T.Float32BufferAttribute(fans, 4));
    geometry.setAttribute('agiTurns', new T.Float32BufferAttribute(turns, 1));
    geometry.setIndex(index);
    geometry.computeBoundingSphere();
    const material = new T.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    material.name = 'fan-shades';
    patchShader(material, 'agiFanShade', '#include <color_fragment>', shader => {
      shader.uniforms.agiSpin = this.spin;
      shader.vertexShader = shader.vertexShader.replace('void main() {', 'attribute vec4 agiFan;\nattribute float agiTurns;\nvarying vec4 vAgiFan;\nvarying float vAgiTurns;\nvoid main() {\n  vAgiFan = agiFan;\n  vAgiTurns = agiTurns;');
      shader.fragmentShader = `uniform float agiSpin;\nvarying vec4 vAgiFan;\nvarying float vAgiTurns;\n${shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n${FRAGMENT}`)}`;
    });
    this.mesh = new T.Mesh(geometry, material);
    this.mesh.name = 'fan-shades';
    this.mesh.renderOrder = 1;
    this.mesh.raycast = () => undefined;
  }

  /** `on`: the blades turn; true when the picture changes. */
  update(seconds: number, camera: T.Camera, on: boolean) {
    if (!on || !this.spots.length) return false;
    const step = Math.floor(seconds * FAN_PACE);
    if (step === this.step) return false;
    this.sight.setFromProjectionMatrix(this.toClip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem);
    if (!this.spots.some(spot => spot.center.distanceTo(camera.position) < NEAR && this.sight.intersectsSphere(spot))) return false;
    this.step = step;
    this.spin.value = (step / FAN_PACE * SPEED) % (Math.PI * 2);
    return true;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
