import * as T from 'three';

/**
 * Soft glows round the lit lamps (lot GR-13, docs/61 § 13): the cheap « blur » of a light greg
 * asked for. One instanced quad per lamp, turned towards the camera, drawn in one call, additive,
 * never written in the depth buffer: no post-processing pass, no render target, a few hundred
 * pixels per lamp. Each glow takes its lamp's colour and power and goes out with it.
 */

/** Radius of a glow (m) for a lamp of power 1, and what each step of power adds. */
export const GLOW_RADIUS = { base: 0.22, perPower: 0.05, max: 0.6 } as const;
/** Brightness at the heart of a glow, for a lamp of power 1 and at most. */
export const GLOW_STRENGTH = { base: 0.16, perPower: 0.03, max: 0.32 } as const;

export interface GlowLamp {
  readonly position: T.Vector3;
  readonly color: T.Color;
  /** Power of the lamp in room data (1 soft, 5 strong). */
  readonly power: number;
  /** 0 off, 1 lit at its power (a dimmed or opening lamp between). */
  readonly level: number;
  /** It moves (the robot's head lamp): its place is read again at each update. */
  readonly moving?: boolean;
  /** Radius and heart brightness of its own (a small indicator light), instead of those of its power. */
  readonly radius?: number;
  readonly strength?: number;
  /** An indicator's glow (counted apart: `data-indicator-glows`). */
  readonly indicator?: boolean;
  /** The object that glows: a click on its glow chooses it in the Lab (`LampGlows.hit`). */
  readonly id?: string;
}

/** Part of a glow's radius that a click hits (the bright heart; the faint rim lets the click through). */
export const GLOW_HIT = 0.6;

/** The glow of a lit indicator (switch, button, sensor: lot GR-15): a small bright dot of light. */
export const INDICATOR_GLOW = { radius: 0.09, strength: 0.24 } as const;

export const glowRadius = (power: number) => Math.min(GLOW_RADIUS.max, GLOW_RADIUS.base + GLOW_RADIUS.perPower * Math.max(0, power - 1));
export const glowStrength = (power: number) => Math.min(GLOW_STRENGTH.max, GLOW_STRENGTH.base + GLOW_STRENGTH.perPower * Math.max(0, power - 1));

const VERTEX = /* glsl */ `
attribute vec4 agiGlow;
varying vec2 vAgiUv;
varying vec3 vAgiGlow;
void main() {
  vAgiUv = position.xy * 2.0;
  vAgiGlow = agiGlow.rgb;
  float radius = agiGlow.a;
  vec4 centre = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  // Brought towards the eye by its radius: the ceiling a lamp hangs on never cuts its glow in half.
  float pull = min(radius, max(0.0, -centre.z - 0.05));
  centre.xyz += normalize(-centre.xyz) * pull;
  centre.xy += position.xy * 2.0 * radius;
  gl_Position = projectionMatrix * centre;
}`;

const FRAGMENT = /* glsl */ `
varying vec2 vAgiUv;
varying vec3 vAgiGlow;
void main() {
  float d2 = dot(vAgiUv, vAgiUv);
  if (d2 >= 1.0) discard;
  // A soft bell, brightest at the heart, nothing at the rim.
  float fall = 1.0 - d2;
  gl_FragColor = vec4(vAgiGlow * fall * fall * fall, 1.0);
  #include <colorspace_fragment>
}`;

const MATRIX = new T.Matrix4();
const PLACE = new T.Vector3();

export class LampGlows {
  readonly mesh: T.InstancedMesh;
  private readonly glow: T.InstancedBufferAttribute;
  /** What each instance last showed: rewritten only when a lamp changed. */
  private readonly shown: Float32Array;
  /** Lamps glowing now (diagnostics: `data-lamp-glows`), and indicators (`data-indicator-glows`). */
  lit = 0;
  indicators = 0;

  constructor(private readonly lamps: readonly GlowLamp[]) {
    const geometry = new T.PlaneGeometry(1, 1);
    this.glow = new T.InstancedBufferAttribute(new Float32Array(lamps.length * 4), 4);
    geometry.setAttribute('agiGlow', this.glow);
    const material = new T.ShaderMaterial({
      vertexShader: VERTEX, fragmentShader: FRAGMENT,
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false, toneMapped: false,
    });
    material.name = 'lamp-glows';
    this.mesh = new T.InstancedMesh(geometry, material, Math.max(1, lamps.length));
    this.mesh.count = lamps.length;
    this.mesh.name = 'lamp-glows';
    // Drawn after the room and its posters; never picked, never casting, never inked (transparent).
    this.mesh.renderOrder = 2;
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = false;
    this.mesh.raycast = () => undefined;
    const matrix = new T.Matrix4();
    lamps.forEach((lamp, index) => this.mesh.setMatrixAt(index, matrix.makeTranslation(lamp.position)));
    this.mesh.instanceMatrix.needsUpdate = true;
    this.shown = new Float32Array(lamps.length * 4).fill(-1);
    this.mesh.visible = false;
  }

  /** Follows the lamps' state; returns true when a glow changed (a new frame is due). */
  update() {
    let changed = false;
    let lit = 0;
    let indicators = 0;
    const array = this.glow.array as Float32Array;
    let moved = false;
    this.lamps.forEach((lamp, index) => {
      if (!lamp.moving || lamp.level <= 0) return;
      this.mesh.getMatrixAt(index, MATRIX);
      PLACE.setFromMatrixPosition(MATRIX);
      if (PLACE.distanceToSquared(lamp.position) < 1e-8) return;
      this.mesh.setMatrixAt(index, MATRIX.makeTranslation(lamp.position));
      moved = true;
    });
    if (moved) {
      this.mesh.instanceMatrix.needsUpdate = true;
      changed = true;
    }
    this.lamps.forEach((lamp, index) => {
      const strength = (lamp.strength ?? glowStrength(lamp.power)) * Math.max(0, Math.min(1, lamp.level));
      const values = [lamp.color.r * strength, lamp.color.g * strength, lamp.color.b * strength, lamp.radius ?? glowRadius(lamp.power)];
      if (strength > 0 && lamp.indicator) indicators++;
      else if (strength > 0) lit++;
      for (let k = 0; k < 4; k++) {
        if (Math.abs(this.shown[index * 4 + k]! - values[k]!) < 1e-4) continue;
        this.shown[index * 4 + k] = array[index * 4 + k] = values[k]!;
        changed = true;
      }
    });
    if (changed) this.glow.needsUpdate = true;
    this.lit = lit;
    this.indicators = indicators;
    const visible = lit + indicators > 0;
    if (this.mesh.visible !== visible) {
      this.mesh.visible = visible;
      changed = true;
    }
    return changed;
  }

  /**
   * The object whose glow a ray goes through nearest (the Lab picks it like the object itself), with
   * the distance along the ray to the glow's centre; undefined when no lit glow is on the ray.
   */
  hit(origin: T.Vector3, direction: T.Vector3): { id: string; distance: number } | undefined {
    let best: { id: string; distance: number } | undefined;
    this.lamps.forEach((lamp, index) => {
      const glow = this.shown.subarray(index * 4, index * 4 + 4);
      if (!lamp.id || glow[0]! + glow[1]! + glow[2]! <= 0) return;
      this.mesh.getMatrixAt(index, MATRIX);
      PLACE.setFromMatrixPosition(MATRIX).sub(origin);
      const along = PLACE.dot(direction);
      if (along <= 0) return;
      const reach = glow[3]! * GLOW_HIT;
      if (PLACE.lengthSq() - along * along > reach * reach) return;
      if (!best || along < best.distance) best = { id: lamp.id, distance: along };
    });
    return best;
  }

  dispose() {
    this.mesh.removeFromParent();
    // The instance matrices are a buffer of the mesh itself, freed by its own dispose.
    this.mesh.dispose();
    this.mesh.geometry.dispose();
    (this.mesh.material as T.Material).dispose();
  }
}
