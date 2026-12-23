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

/** `agiShape`: across, along (-1 to 1), and 1 for a flash (round), 0 for a ribbon. */
const FRAGMENT = /* glsl */ `
varying vec3 vAgiGlow;
varying vec3 vAgiShape;
void main() {
  float away = clamp(mix(abs(vAgiShape.x), length(vAgiShape.xy), vAgiShape.z), 0.0, 1.0);
  float halo = (1.0 - away) * (1.0 - away);
  float core = smoothstep(0.42, 0.1, away);
  float strength = max(max(vAgiGlow.r, vAgiGlow.g), vAgiGlow.b);
  gl_FragColor = vec4(vAgiGlow * halo * 0.9 + vec3(strength) * core * 0.85, 1.0);
  #include <colorspace_fragment>
}`;

export class LaserShow {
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
      vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false, toneMapped: false,
    });
    material.name = 'laser-shots';
    this.rays = new T.Mesh(this.geometry, material);
    this.rays.name = 'laser-shots';
    this.rays.frustumCulled = false;
    this.rays.castShadow = this.rays.receiveShadow = false;
    this.rays.renderOrder = 3;
    this.rays.raycast = () => undefined;
    this.rays.visible = false;
    scene.add(this.rays);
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
        side.node.add(this.hatch.group);
      }
      this.hatch.show(open);
    }
    this.rays.visible = shots.length > 0;
    if (!shots.length) { this.drawn = 0; return; }
    let quads = 0;
    for (const shot of shots) quads += shot.segments.length + shot.ends.length;
    if (quads > this.room) this.grow(quads);
    this.drawn = 0;
    for (const shot of shots) {
      const fade = Math.min(1, shot.left / total * 1.4);
      let glow = RED;
      shot.segments.forEach((segment, index) => {
        this.from.fromArray(segment.start);
        if (!index && shot.shooter === undefined && seen && this.head) this.hatch.muzzle(this.from);
        this.to.fromArray(segment.end);
        glow = this.colour(segment.rgb);
        this.ribbon(camera, glow, fade * Math.min(1, 0.35 + segment.intensity));
      });
      for (const { at } of shot.ends) this.flash(camera, at, glow, fade);
    }
    for (const attribute of Object.values(this.geometry.attributes)) attribute.needsUpdate = true;
    this.geometry.setDrawRange(0, this.drawn * 6);
  }

  private colour(rgb: readonly [number, number, number]) {
    return rgb[0] > 0.9 && rgb[1] > 0.9 && rgb[2] > 0.9 ? RED : rgb;
  }

  private ribbon(camera: T.Camera, glow: readonly [number, number, number], strength: number) {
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
    this.corner(this.to, b, 0, glow, strength, 1, 0, 0);
    this.corner(this.to, -b, 0, glow, strength, -1, 0, 0);
    this.drawn++;
  }

  private flash(camera: T.Camera, at: readonly [number, number, number], glow: readonly [number, number, number], strength: number) {
    this.to.fromArray(at);
    const distance = this.to.distanceTo(camera.position);
    const size = (RAY.flash + RAY.flashPerMetre * distance) * (0.6 + 0.4 * strength);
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
    this.rays.removeFromParent();
    this.geometry.dispose();
    (this.rays.material as T.Material).dispose();
  }
}
