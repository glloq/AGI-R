import * as T from 'three';

/**
 * The visible beam of the robot's head lamp (lot GR-14, docs/61 § 15): a faint cone of light in
 * the air, brightest at the lamp, gone at its far end and at its edges. One open cone, additive,
 * never written in the depth buffer, no texture and no pass: a dozen instructions per pixel it
 * covers. Seen from outside only (third person, photos): from the robot's own eye it would fill
 * the screen, so it hides up close.
 */

/** Share of the lamp's colour at the heart of the beam, and how far it shows (share of its range, at most m). */
export const BEAM = { strength: 0.07, reach: 0.55, maxLength: 4, segments: 18 } as const;
/** Closer than this to the camera (m), the beam hides (the robot's eye, first person). */
export const BEAM_HIDE_NEAR = 0.8;

const VERTEX = /* glsl */ `
varying float vAgiAlong;
varying float vAgiFacing;
void main() {
  vAgiAlong = position.z;
  vec4 view = modelViewMatrix * vec4(position, 1.0);
  vec3 normal = normalize(normalMatrix * normal);
  vAgiFacing = abs(dot(normal, normalize(-view.xyz)));
  gl_Position = projectionMatrix * view;
}`;

const FRAGMENT = /* glsl */ `
uniform vec3 agiBeam;
varying float vAgiAlong;
varying float vAgiFacing;
void main() {
  // Brightest at the lamp, nothing at the far end; the sides seen edge-on fade away.
  float along = 1.0 - clamp(vAgiAlong, 0.0, 1.0);
  float glow = along * along * vAgiFacing * vAgiFacing;
  gl_FragColor = vec4(agiBeam * glow, 1.0);
  #include <colorspace_fragment>
}`;

export class LampBeam {
  readonly mesh: T.Mesh;
  private readonly colour: T.Vector3;
  private readonly at = new T.Vector3();
  private readonly aim = new T.Vector3();

  /** `angle`: half-angle of the lamp's cone (rad). The cone is one unit long, scaled to the beam. */
  constructor(angle: number) {
    const geometry = new T.ConeGeometry(Math.tan(angle), 1, BEAM.segments, 1, true);
    // Apex at the origin, opening along +Z (Object3D.lookAt turns +Z towards the target).
    geometry.translate(0, -0.5, 0);
    geometry.rotateX(-Math.PI / 2);
    this.colour = new T.Vector3();
    const material = new T.ShaderMaterial({
      vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { agiBeam: { value: this.colour } },
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false, toneMapped: false,
    });
    material.name = 'lamp-beam';
    this.mesh = new T.Mesh(geometry, material);
    this.mesh.name = 'lamp-beam';
    this.mesh.renderOrder = 2;
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false;
    this.mesh.receiveShadow = false;
    this.mesh.raycast = () => undefined;
    this.mesh.visible = false;
  }

  /**
   * Follows the lamp (world place, aim, colour, range, lit or not) and hides it up close to the
   * camera. Returns true when something drawn changed.
   */
  update(lamp: T.SpotLight, camera: T.Camera, lit: boolean) {
    const was = this.mesh.visible;
    lamp.getWorldPosition(this.at);
    const visible = lit && lamp.intensity > 0 && camera.position.distanceTo(this.at) > BEAM_HIDE_NEAR;
    this.mesh.visible = visible;
    if (!visible) return was;
    lamp.target.getWorldPosition(this.aim);
    const length = Math.min(BEAM.maxLength, lamp.distance * BEAM.reach);
    const moved = !this.mesh.position.equals(this.at) || this.mesh.scale.z !== length;
    this.mesh.position.copy(this.at);
    this.mesh.scale.setScalar(length);
    this.mesh.lookAt(this.aim);
    this.colour.set(lamp.color.r, lamp.color.g, lamp.color.b).multiplyScalar(BEAM.strength);
    return moved || !was;
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    (this.mesh.material as T.Material).dispose();
  }
}
