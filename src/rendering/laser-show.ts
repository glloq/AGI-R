import * as T from 'three';
import type { LaserShot } from '../runtime/laser';
import type { RobotRig } from './robot-rig';

/**
 * What the lasers look like (docs/165): the hatch on the side of R-01's head, a panel that slides
 * back and lets the emitter out, and the shots in the air, whoever fired them. Loaded with the
 * first level that has a laser. The shots are one additive mesh (one draw, no light, no shadow):
 * a ribbon per segment turned to the camera, and a flash where each branch stopped.
 */

/** Sizes on the head (m, model scale): the opening, how far the panel slides and the emitter comes out. */
const HATCH = { height: 0.026, length: 0.044, slide: 0.041, out: 0.018 } as const;
/** Half-width of a ribbon (m) and the least it keeps per metre from the camera; the flash's radius. */
const RAY = { half: 0.016, perMetre: 0.006, flash: 0.075, flashPerMetre: 0.02 } as const;
/** The light of a laser no filter coloured: white for the receivers, red to the eye. */
const RED: readonly [number, number, number] = [1, 0.07, 0.04];

/** The panel, its opening and the emitter, on the right of R-01's head (−Z is ahead, +X its right). */
class Hatch {
  readonly group = new T.Group();
  private readonly panel: T.Mesh;
  private readonly inside = new T.Group();
  private readonly tip: T.Mesh;
  private readonly parts: T.Mesh[] = [];
  private readonly emitter = new T.Group();

  constructor() {
    this.group.name = 'laser-hatch';
    const add = (parent: T.Object3D, geometry: T.BufferGeometry, material: T.Material) => {
      const mesh = new T.Mesh(geometry, material);
      mesh.castShadow = mesh.receiveShadow = false;
      parent.add(mesh);
      this.parts.push(mesh);
      return mesh;
    };
    const { height, length } = HATCH;
    this.panel = add(this.group, new T.BoxGeometry(0.004, height, length), new T.MeshStandardMaterial({ color: 0xd99a1c, roughness: 0.5, metalness: 0.25 }));
    this.panel.position.x = 0.003;
    add(this.inside, new T.BoxGeometry(0.002, height, length), new T.MeshStandardMaterial({ color: 0x0b0d0e, roughness: 0.9 })).position.x = 0.0012;
    const barrel = new T.CylinderGeometry(0.0068, 0.0082, length * 0.74, 10).rotateX(-Math.PI / 2);
    add(this.emitter, barrel, new T.MeshStandardMaterial({ color: 0x30383c, roughness: 0.35, metalness: 0.7 }));
    // The arm it slides out on, and the red core that runs through it: seen from behind R-01 as well.
    const arm = add(this.emitter, new T.BoxGeometry(HATCH.out, 0.009, length * 0.3), this.panel.material as T.Material);
    arm.position.x = -HATCH.out / 2;
    this.tip = add(this.emitter, new T.CylinderGeometry(0.0052, 0.0052, length * 0.74 + 0.004, 10).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0xff2a14 }));
    this.inside.add(this.emitter);
    this.group.add(this.inside);
  }

  /** `open`: 0 shut, 1 out. The panel moves first, the emitter comes out behind it. */
  show(open: number) {
    const ease = (value: number) => { const t = Math.min(1, Math.max(0, value)); return t * t * (3 - 2 * t); };
    this.panel.position.z = HATCH.slide * ease(open / 0.6);
    this.inside.visible = open > 0;
    this.emitter.position.x = -0.006 + HATCH.out * ease((open - 0.4) / 0.6);
    this.tip.visible = open >= 0.95;
  }

  muzzle(out: T.Vector3) {
    this.emitter.updateWorldMatrix(true, false);
    return this.emitter.localToWorld(out.set(0, 0, -HATCH.length * 0.4));
  }

  dispose() {
    this.group.removeFromParent();
    for (const mesh of this.parts) {
      mesh.geometry.dispose();
      (mesh.material as T.Material).dispose();
    }
  }
}

const VERTEX = /* glsl */ `
attribute vec3 agiGlow;
attribute vec3 agiShape;
varying vec3 vAgiGlow;
varying vec3 vAgiShape;
void main() {
  vAgiGlow = agiGlow;
  vAgiShape = agiShape;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
}`;

/** `agiShape`: for a flash, across and up (-1 to 1), then 1; for a ribbon, across, metres along, then 0. */
const FRAGMENT = /* glsl */ `
uniform float agiNow;
varying vec3 vAgiGlow;
varying vec3 vAgiShape;
void main() {
  // Along a ribbon, the light runs ahead by beats (GRAPHISME-33).
  float beat = mix(1.0 + 0.45 * sin(vAgiShape.y * 21.0 - agiNow * 70.0), 1.0, vAgiShape.z);
  float away = clamp(mix(abs(vAgiShape.x), length(vAgiShape.xy), vAgiShape.z), 0.0, 1.0);
  float halo = (1.0 - away) * (1.0 - away);
  float core = smoothstep(0.42, 0.1, away);
  float strength = max(max(vAgiGlow.r, vAgiGlow.g), vAgiGlow.b);
  gl_FragColor = vec4(vAgiGlow * halo * 0.9 * beat + vec3(strength) * core * 0.85 * mix(beat, 1.0, 0.6), 1.0);
  #include <colorspace_fragment>
}`;

/** Burns at once, how long one stays (s), how long it glows, its radius (m). */
export const BURN = { most: 12, stays: 12, glows: 1.2, radius: 0.06 } as const;

const BURN_VERTEX = /* glsl */ `
attribute vec3 agiBurn;
varying vec3 vAgiBurn;
void main() {
  vAgiBurn = agiBurn;
  gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
}`;

/** `agiBurn`: across, up (-1 to 1), and when it was made. Soot, uneven at its edge, and embers that cool. */
const BURN_FRAGMENT = /* glsl */ `
uniform float agiNow;
varying vec3 vAgiBurn;
void main() {
  float age = agiNow - vAgiBurn.z;
  float turn = atan(vAgiBurn.y, vAgiBurn.x);
  float away = length(vAgiBurn.xy) * (1.0 + 0.12 * sin(turn * 5.0 + vAgiBurn.z * 7.0) + 0.07 * sin(turn * 11.0));
  float left = 1.0 - clamp(age / ${BURN.stays.toFixed(1)}, 0.0, 1.0);
  float soot = smoothstep(1.0, 0.25, away) * 0.85 * min(1.0, left * 1.6);
  float ember = smoothstep(0.55, 0.0, away) * (1.0 - clamp(age / ${BURN.glows.toFixed(1)}, 0.0, 1.0));
  if (soot < 0.01) discard;
  gl_FragColor = vec4(mix(vec3(0.008, 0.007, 0.006), vec3(1.0, 0.28, 0.04), ember), soot);
  #include <colorspace_fragment>
}`;

/** What a shot can burn: a box of the room that stays where it is. */
export type Burnable = { readonly position: readonly number[]; readonly size: readonly number[] } | undefined;

/** The side of a box a point lies on: its axis and way. Undefined inside or off it (a shape that is no box). */
export function sideOf(at: readonly number[], { position, size }: NonNullable<Burnable>) {
  let axis = 0, near = Infinity;
  for (let k = 0; k < 3; k++) {
    const gap = Math.abs(Math.abs(at[k]! - position[k]!) - size[k]! / 2);
    if (gap < near) [axis, near] = [k, gap];
  }
  return near > 0.02 ? undefined : { axis, way: Math.sign(at[axis]! - position[axis]!) || 1 };
}

/** The marks the shots leave where they stop (GRAPHISME-8, docs/257): one draw, gone after a while. */
class Burns {
  readonly mesh: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  private made = 0;
  private seen = 0;
  private lastAt = -Infinity;

  constructor() {
    const geometry = new T.BufferGeometry();
    for (const name of ['position', 'agiBurn']) geometry.setAttribute(name, new T.BufferAttribute(new Float32Array(BURN.most * 12), 3).setUsage(T.DynamicDrawUsage));
    geometry.setIndex(Array.from({ length: BURN.most }, (_, quad) => [0, 1, 2, 0, 2, 3].map(corner => quad * 4 + corner)).flat());
    this.mesh = new T.Mesh(geometry, new T.ShaderMaterial({
      vertexShader: BURN_VERTEX, fragmentShader: BURN_FRAGMENT, uniforms: { agiNow: { value: 0 } }, transparent: true, depthWrite: false, side: T.DoubleSide, fog: false, toneMapped: false,
      polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
    }));
    this.mesh.name = this.mesh.material.name = 'laser-burns';
    this.mesh.frustumCulled = this.mesh.visible = false;
    this.mesh.renderOrder = 1;
    this.mesh.raycast = () => undefined;
  }

  update(shots: readonly LaserShot[], seconds: number, burnable: (id: string) => Burnable) {
    for (const shot of shots) {
      if (shot.id <= this.seen) continue;
      this.seen = shot.id;
      for (const { at, entity } of shot.ends) {
        const box = entity === undefined ? undefined : burnable(entity), side = box && sideOf(at, box);
        if (side) this.burn(at, side, seconds);
      }
    }
    this.mesh.material.uniforms.agiNow!.value = seconds;
    this.mesh.visible = this.cooling(seconds);
  }

  /** One of them still fades. */
  cooling(seconds: number) {
    return seconds - this.lastAt < BURN.stays;
  }

  private burn(at: readonly number[], { axis, way }: { axis: number; way: number }, seconds: number) {
    const slot = this.made++ % BURN.most, { position, agiBurn } = this.mesh.geometry.attributes as Record<'position' | 'agiBurn', T.BufferAttribute>;
    const [u, v] = [(axis + 1) % 3, (axis + 2) % 3];
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([x, y], corner) => {
      const point = [...at];
      point[axis]! += way * 0.003;
      point[u]! += x! * BURN.radius;
      point[v]! += y! * BURN.radius;
      position.setXYZ(slot * 4 + corner, point[0]!, point[1]!, point[2]!);
      agiBurn.setXYZ(slot * 4 + corner, x!, y!, seconds);
    });
    position.needsUpdate = agiBurn.needsUpdate = true;
    this.mesh.geometry.setDrawRange(0, Math.min(this.made, BURN.most) * 6);
    this.lastAt = seconds;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}

export class LaserShow {
  readonly burns = new Burns();
  private readonly hatch = new Hatch();
  private head: T.Object3D | undefined;
  private readonly geometry = new T.BufferGeometry();
  private readonly rays: T.Mesh;
  /** Quads the buffers hold; they grow with the first burst that needs more. */
  private room = 0;
  private drawn = 0;
  private readonly from = new T.Vector3();
  private readonly to = new T.Vector3();
  private readonly along = new T.Vector3();
  private readonly side = new T.Vector3();
  private readonly up = new T.Vector3();

  constructor(scene: T.Scene) {
    const material = new T.ShaderMaterial({
      vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { agiNow: { value: 0 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false, toneMapped: false,
    });
    material.name = 'laser-shots';
    this.rays = new T.Mesh(this.geometry, material);
    this.rays.name = 'laser-shots';
    this.rays.frustumCulled = false;
    this.rays.castShadow = this.rays.receiveShadow = false;
    this.rays.renderOrder = 3;
    this.rays.raycast = () => undefined;
    this.rays.visible = false;
    // Room for a first shot: the warm-up has something to draw.
    this.grow(4);
    // Out of sight until R-01 wears it: the warm-up finds it there.
    this.hatch.group.visible = false;
    scene.add(this.rays, this.burns.mesh, this.hatch.group);
  }

  /**
   * `open`: R-01's hatch (undefined: it has no laser), on the side of its head; `seen`: R-01 is drawn, its shots
   * then leave from the emitter as drawn. `total`: the ticks a shot stays, for its fading.
   */
  update(shots: readonly LaserShot[], total: number, camera: T.Camera, open: number | undefined, side: RobotRig['headSide'], seen: boolean) {
    if (open === undefined || !side) {
      if (this.head) this.hatch.group.removeFromParent();
      this.head = undefined;
    } else {
      if (this.head !== side.node) {
        this.head = side.node;
        this.hatch.group.position.fromArray(side.at);
        this.hatch.group.visible = true;
        side.node.add(this.hatch.group);
      }
      this.hatch.show(open);
    }
    this.rays.visible = shots.length > 0;
    if (!shots.length) { this.drawn = 0; return; }
    let quads = 0;
    for (const shot of shots) quads += shot.segments.length + shot.ends.length + 1;
    // Its own clock: the ticks left of the shot.
    (this.rays.material as T.ShaderMaterial).uniforms.agiNow!.value = -shots[0]!.left / 60;
    if (quads > this.room) this.grow(quads);
    this.drawn = 0;
    for (const shot of shots) {
      const fade = Math.min(1, shot.left / total * 1.4);
      let glow = RED;
      shot.segments.forEach((segment, index) => {
        this.from.fromArray(segment.start);
        if (!index && shot.shooter === undefined && seen && this.head) this.hatch.muzzle(this.from);
        glow = this.colour(segment.rgb);
        // A glare where it leaves, at the start only.
        const start = index ? 0 : 1 - (1 - shot.left / total) * 3;
        if (start > 0) this.flash(camera, this.from.toArray(), glow, start, 1.6);
        this.ribbon(camera, segment.end, glow, fade * Math.min(1, 0.35 + segment.intensity));
      });
      for (const { at } of shot.ends) this.flash(camera, at, glow, fade);
    }
    for (const attribute of Object.values(this.geometry.attributes)) attribute.needsUpdate = true;
    this.geometry.setDrawRange(0, this.drawn * 6);
  }

  private colour(rgb: readonly [number, number, number]) {
    return rgb[0] > 0.9 && rgb[1] > 0.9 && rgb[2] > 0.9 ? RED : rgb;
  }

  private ribbon(camera: T.Camera, to: readonly [number, number, number], glow: readonly [number, number, number], strength: number) {
    this.to.fromArray(to);
    this.along.subVectors(this.to, this.from);
    // Turned to the camera, seen from the middle of the segment.
    this.up.addVectors(this.from, this.to).multiplyScalar(0.5).sub(camera.position);
    this.side.crossVectors(this.along, this.up);
    if (this.side.lengthSq() < 1e-10) this.side.set(1, 0, 0).applyQuaternion(camera.quaternion);
    this.side.normalize();
    const width = (at: T.Vector3) => RAY.half + RAY.perMetre * at.distanceTo(camera.position);
    const [a, b] = [width(this.from), width(this.to)];
    this.up.set(0, 0, 0);
    this.corner(this.from, -a, 0, glow, strength, -1, 0, 0);
    this.corner(this.from, a, 0, glow, strength, 1, 0, 0);
    const far = this.along.length();
    this.corner(this.to, b, 0, glow, strength, 1, far, 0);
    this.corner(this.to, -b, 0, glow, strength, -1, far, 0);
    this.drawn++;
  }

  private flash(camera: T.Camera, at: readonly [number, number, number], glow: readonly [number, number, number], strength: number, wide = 1) {
    this.to.fromArray(at);
    const distance = this.to.distanceTo(camera.position);
    const size = (RAY.flash + RAY.flashPerMetre * distance) * (0.6 + 0.4 * strength) * wide;
    // A little in front of the surface it burns, so that the surface does not cut it.
    this.to.lerp(camera.position, Math.min(0.5, 0.04 / Math.max(distance, 1e-3)));
    this.side.set(1, 0, 0).applyQuaternion(camera.quaternion);
    this.up.set(0, 1, 0).applyQuaternion(camera.quaternion);
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) this.corner(this.to, x * size, y * size, glow, strength, x, y, 1);
    this.drawn++;
  }

  private index = 0;
  /** One corner of the quad being written: `across` along `side`, `rise` along `up`. */
  private corner(at: T.Vector3, across: number, rise: number, glow: readonly [number, number, number], strength: number, x: number, y: number, round: number) {
    const vertex = this.drawn * 4 + this.index;
    this.index = (this.index + 1) % 4;
    const { side, up } = this;
    const { position, agiGlow, agiShape } = this.geometry.attributes as Record<'position' | 'agiGlow' | 'agiShape', T.BufferAttribute>;
    position.setXYZ(vertex, at.x + side.x * across + up.x * rise, at.y + side.y * across + up.y * rise, at.z + side.z * across + up.z * rise);
    agiGlow.setXYZ(vertex, glow[0] * strength, glow[1] * strength, glow[2] * strength);
    agiShape.setXYZ(vertex, x, y, round);
  }

  private grow(quads: number) {
    this.room = Math.max(8, quads * 2);
    // A buffer of another size is another buffer: the old ones are given back first.
    this.geometry.dispose();
    for (const name of ['position', 'agiGlow', 'agiShape']) this.geometry.setAttribute(name, new T.BufferAttribute(new Float32Array(this.room * 12), 3).setUsage(T.DynamicDrawUsage));
    const faces: number[] = [];
    for (let quad = 0; quad < this.room; quad++) faces.push(...[0, 1, 2, 0, 2, 3].map(corner => quad * 4 + corner));
    this.geometry.setIndex(faces);
  }

  dispose() {
    this.hatch.dispose();
    this.burns.dispose();
    this.rays.removeFromParent();
    this.geometry.dispose();
    (this.rays.material as T.Material).dispose();
  }
}
