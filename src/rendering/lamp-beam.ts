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
/** Share of the box the grains drift each second. */
const DRIFT = new T.Vector3(0.012, -0.008, 0.009);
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

/**
 * Grains of dust floating in the beam (GRAPHISME-6, docs/257): one cloud of points that stays where
 * it is in the room while the lamp sweeps through it. Each grain is placed by the vertex shader: a
 * box ahead of the lamp, which the same grains fill again as R-01 moves on. Outside the cone they
 * are not drawn. No texture, nothing to send each picture but where the lamp is.
 */
/** The colour of the dust itself, as what the tracks raise: never white (greg, 2027-01-02), whatever the lamp. */
const DUST = new T.Color(0x8f7552);
export const GRAINS = { count: 420, box: 2.6, size: 0.008, strength: 0.32 } as const;

const GRAIN_VERTEX = /* glsl */ `
uniform vec3 agiLamp;
uniform vec3 agiAim;
uniform vec3 agiDrift;
uniform vec2 agiCone;
uniform float agiPixels;
varying float vAgiGrain;
void main() {
  const float box = ${GRAINS.box.toFixed(2)};
  vec3 heart = agiLamp + agiAim * box * 0.5;
  vec3 grain = heart + ( fract( position + agiDrift * ( 0.5 + position.yzx ) - heart / box ) - 0.5 ) * box;
  vec3 away = grain - agiLamp;
  float along = dot( away, agiAim );
  float aside = length( away - agiAim * along ) / max( along * agiCone.x, 0.001 );
  vec4 view = viewMatrix * vec4( grain, 1.0 );
  vAgiGrain = ( 1.0 - smoothstep( 0.7, 1.0, aside ) ) * smoothstep( 0.1, 0.35, along ) * ( 1.0 - smoothstep( 0.5, 1.0, along / min( agiCone.y, box ) ) ) * ( 0.35 + 0.65 * position.x ) * smoothstep( 0.15, 0.4, -view.z );
  gl_Position = vAgiGrain > 0.01 ? projectionMatrix * view : vec4( 2.0, 2.0, 2.0, 1.0 );
  gl_PointSize = clamp( ${GRAINS.size} * ( 0.6 + 0.8 * position.z ) * agiPixels * projectionMatrix[1][1] / max( -view.z, 0.1 ), 1.5, 7.0 );
}`;

const GRAIN_FRAGMENT = /* glsl */ `
uniform vec3 agiBeam;
varying float vAgiGrain;
void main() {
  float round = 1.0 - smoothstep( 0.2, 0.5, length( gl_PointCoord - 0.5 ) );
  gl_FragColor = vec4( agiBeam * vAgiGrain * round, 1.0 );
  #include <colorspace_fragment>
}`;

export class LampBeam {
  readonly mesh: T.Mesh;
  /** The dust in the beam, seen from R-01's own eye too. */
  readonly grains: T.Points<T.BufferGeometry, T.ShaderMaterial>;
  private drawn = NaN;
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
    const cloud = new T.BufferGeometry();
    // The same cloud each time: pictures can be compared.
    cloud.setAttribute('position', new T.BufferAttribute(new Float32Array(GRAINS.count * 3).map((_, k) => Math.abs(Math.sin((k + 1) * 78.233) * 43758.5453) % 1), 3));
    this.grains = new T.Points(cloud, new T.ShaderMaterial({
      vertexShader: GRAIN_VERTEX, fragmentShader: GRAIN_FRAGMENT,
      uniforms: { agiBeam: { value: new T.Vector3() }, agiLamp: { value: this.at }, agiAim: { value: new T.Vector3() }, agiDrift: { value: new T.Vector3() }, agiCone: { value: new T.Vector2(Math.tan(angle), 1) }, agiPixels: { value: 0 } },
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false, toneMapped: false,
    }));
    this.grains.material.name = 'lamp-grains';
    this.grains.name = 'lamp-grains';
    this.grains.renderOrder = 2;
    this.grains.frustumCulled = false;
    this.grains.raycast = () => undefined;
    this.grains.visible = false;
  }

  /**
   * The grains of this picture. `pixels`: half the height of the picture. They drift with the
   * pictures drawn for another reason, and never ask for one: a view at rest stays at rest.
   */
  float(lamp: T.SpotLight, on: boolean, seconds: number, pixels: number) {
    this.grains.visible = on && lamp.intensity > 0;
    if (!this.grains.visible) return;
    const { agiBeam, agiAim, agiDrift, agiCone, agiPixels } = this.grains.material.uniforms;
    const gone = Math.min(0.05, Math.max(0, seconds - this.drawn)) || 0;
    this.drawn = seconds;
    lamp.getWorldPosition(this.at);
    lamp.target.getWorldPosition(agiAim!.value as T.Vector3).sub(this.at).normalize();
    (agiDrift!.value as T.Vector3).addScaledVector(DRIFT, gone);
    (agiCone!.value as T.Vector2).y = lamp.distance;
    agiPixels!.value = pixels;
    (agiBeam!.value as T.Vector3).set(lamp.color.r * DUST.r, lamp.color.g * DUST.g, lamp.color.b * DUST.b).multiplyScalar(GRAINS.strength);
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
    this.grains.removeFromParent();
    this.grains.geometry.dispose();
    this.grains.material.dispose();
  }
}
