import * as T from 'three';
import type { Entity } from '../content/room';

/**
 * Light that runs down the walls of a lift's cabin on the way up, and up them on the way down
 * (GRAPHISME-35, docs/257): that of the landings it passes. The bands stay where they are in the
 * shaft and the cabin goes through them: no clock, and nothing at all drawn while it stands still.
 * On demand (`visuals.ts`).
 */
/** One band every so often (m), and the speed of the lift (m/s) from which they are in full. */
const EVERY = 1.3, FULL = 0.3;

interface Cabin { readonly entity: Entity; readonly mesh: T.Mesh<T.BufferGeometry, T.ShaderMaterial>; y: number; glow: number }

export class LiftLights {
  readonly cabins: Cabin[] = [];
  private seconds = 0;

  constructor(entities: readonly Entity[]) {
    for (const lift of entities) {
      if (lift.mechanism?.type !== 'elevator') continue;
      const walls = entities.filter(item => item.parent === lift.id && item.solid && !item.mechanism && item.size[1] > 0.3 && Math.min(item.size[0], item.size[2]) < 0.1);
      if (!walls.length) continue;
      const positions: number[] = [], index: number[] = [];
      for (const { position: p, size: s } of walls) {
        // The side that looks at the middle of the cabin.
        const thin = s[0] < s[2] ? 0 : 2, wide = 2 - thin, way = Math.sign(lift.position[thin]! - p[thin]!) || 1, first = positions.length / 3;
        for (const [a, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
          const at = [0, p[1] - lift.position[1] + y * s[1] / 2, 0];
          at[thin] = p[thin]! - lift.position[thin]! + way * (s[thin]! / 2 + 0.004);
          at[wide] = p[wide]! - lift.position[wide]! + a * s[wide]! / 2;
          positions.push(...at);
        }
        index.push(first, first + 1, first + 2, first, first + 2, first + 3);
      }
      const geometry = new T.BufferGeometry();
      geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
      geometry.setIndex(index);
      geometry.computeBoundingSphere();
      const mesh = new T.Mesh(geometry, new T.ShaderMaterial({
        uniforms: { agiGlow: { value: 0 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false, toneMapped: false,
        vertexShader: 'varying float vAgiHigh;\nvoid main() {\n  vec4 at = modelMatrix * vec4( position, 1.0 );\n  vAgiHigh = at.y;\n  gl_Position = projectionMatrix * viewMatrix * at;\n}',
        fragmentShader: `uniform float agiGlow;\nvarying float vAgiHigh;\nvoid main() {\n  float at = abs( fract( vAgiHigh / ${EVERY.toFixed(2)} ) - 0.5 ) * ${EVERY.toFixed(2)};\n  float band = smoothstep( 0.16, 0.03, at );\n  gl_FragColor = vec4( vec3( 1.0, 0.86, 0.62 ) * band * agiGlow, 1.0 );\n  #include <colorspace_fragment>\n}`,
      }));
      mesh.name = mesh.material.name = 'lift-lights';
      mesh.renderOrder = 2;
      mesh.visible = false;
      mesh.raycast = () => undefined;
      this.cabins.push({ entity: lift, mesh, y: Number.NaN, glow: 0 });
    }
  }

  /** `place`: where a lift is now. True while bands are drawn. */
  update(seconds: number, place: (lift: Entity) => readonly [number, number, number], on: boolean) {
    const step = Math.min(0.1, Math.max(0, seconds - this.seconds));
    this.seconds = seconds;
    let drawn = false;
    for (const cabin of this.cabins) {
      const at = place(cabin.entity), { mesh } = cabin;
      if (step) {
        const speed = Math.abs(at[1] - cabin.y) / step || 0, goal = on ? Math.min(1, speed / FULL) : 0;
        cabin.glow += (goal - cabin.glow) * (1 - Math.exp(-step * 5));
        if (!goal && cabin.glow < 0.02) cabin.glow = 0;
      }
      cabin.y = at[1];
      drawn ||= mesh.visible;
      mesh.visible = cabin.glow > 0;
      mesh.position.set(...at);
      mesh.material.uniforms.agiGlow!.value = cabin.glow * 0.11;
    }
    return drawn;
  }

  dispose() {
    for (const { mesh } of this.cabins) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
}
