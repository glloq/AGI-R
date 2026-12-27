import * as T from 'three';
import type { Entity } from '../content/room';
import { formatRatio, defaultProjection, isProjector } from '../content/projectors';
import { screenColours } from '../content/zia-screens';
import { screenKey, type ScreenView } from '../runtime/console-screen';
import { projectedPicture } from '../runtime/projected-picture';
import { ConsoleScreen } from './screen-visuals';
import { ProjectorShadow, SHADOW_GLSL, type Caster } from './projector-shadow';

/**
 * What a projector throws (lot PROJ-1, docs/135): the picture, a plane of its own just in front of
 * the surface, and its beam, four faint triangles from the lens to its corners. No light: two draw
 * calls while lit, none while dark. What stands in the light stops both (projector-shadow.ts).
 * Loaded with the first projector that shows something.
 */

/** Pictures are painted 240 pixels high: read at a metre or two, on a wall (the rows of the scores: twice that). */
const PIXELS = 240;
/** Share of the surface's own light a black part keeps out: enough to read a picture on a white wall. */
const SHADE = 0.62;
const FACE_SHADE = 0.25;

const BEAM_VERTEX = /* glsl */ `
attribute float along;
attribute vec2 edge;
varying float vAlong;
varying vec2 vEdge;
#include <clipping_planes_pars_vertex>
void main() {
  vAlong = along;
  vEdge = edge;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <clipping_planes_vertex>
}`;
const BEAM_FRAGMENT = /* glsl */ `
varying float vAlong;
varying vec2 vEdge;
${SHADOW_GLSL}
#include <clipping_planes_pars_fragment>
void main() {
  #include <clipping_planes_fragment>
  // Brightest at the lens, a trace of it at the picture.
  float glow = mix(0.05, 0.007, sqrt(vAlong));
  // Beyond what stands in the light, on the ray to this edge of the picture, nothing is left of it.
  vec2 stop = agiStop(clamp(vEdge / max(vAlong, 0.001), 0.01, 0.99));
  float from = stop.g / max(stop.r, 0.01);
  glow *= 1.0 - smoothstep(0.3, 0.7, stop.r) * smoothstep(from, from + 0.02, vAlong);
  gl_FragColor = vec4(vec3(0.8, 0.9, 1.0) * glow, 1.0);
  #include <colorspace_fragment>
}`;

export class ProjectorPicture {
  readonly group = new T.Group();
  private readonly screen: ConsoleScreen;
  private readonly beam: T.Mesh<T.BufferGeometry, T.ShaderMaterial> | undefined;
  private readonly shadow = new ProjectorShadow();
  private readonly at = new T.Vector3(Infinity, 0, 0);
  private stale = true;
  /** What it showed last (its view is not read again while it is far). */
  private last: ScreenView | undefined;
  /** Where the picture lies now, for the diagnostics of the tests. */
  placed = '';

  constructor(readonly entity: Entity, private readonly entities: () => Iterable<Entity>) {
    const settings = entity.projection ?? defaultProjection(isProjector(entity.model) ? entity.model : 'ceiling-projector');
    const ratio = formatRatio(settings.format);
    const height = Math.round(PIXELS * (entity.screen?.show === 'scores' ? 2 : 1) * Math.min(1, 1.2 / Math.sqrt(ratio)));
    this.screen = new ConsoleScreen([1, 1, 1], {
      rect: { center: [0, 0, 0], width: 1, height: 1 }, canvas: [Math.round(height * ratio), height],
      colours: screenColours(entity.zia), who: entity.zia?.who, eyes: entity.zia?.eyes,
    });
    const { mesh } = this.screen;
    mesh.position.set(0, 0, 0);
    mesh.name = 'projected-picture';
    const material = mesh.material;
    // The picture's light over the surface's: a bright part covers it, a black one only shades it.
    Object.assign(material, {
      transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor,
    });
    const shade = { value: entity.screen ? SHADE : FACE_SHADE };
    material.onBeforeCompile = shader => {
      shader.uniforms.agiShade = shade;
      Object.assign(shader.uniforms, this.shadow.uniforms);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\nuniform float agiShade;\n${SHADOW_GLSL}`)
        .replace('#include <opaque_fragment>', `vec2 agiEdge = smoothstep( vec2( 0.0 ), vec2( 0.012 ), min( vMapUv, 1.0 - vMapUv ) );
float agiIn = agiEdge.x * agiEdge.y;
vec2 agiTexel = vec2( 0.004, 0.006 );
float agiStopped = 0.25 * ( agiStop( vMapUv + agiTexel ).r + agiStop( vMapUv - agiTexel ).r + agiStop( vMapUv + agiTexel * vec2( 1.0, -1.0 ) ).r + agiStop( vMapUv + agiTexel * vec2( -1.0, 1.0 ) ).r );
outgoingLight *= 1.0 - agiStopped;
float agiLit = max( outgoingLight.r, max( outgoingLight.g, outgoingLight.b ) );
gl_FragColor = vec4( outgoingLight * agiIn, agiIn * mix( agiShade, 1.0, agiLit ) );`);
    };
    material.customProgramCacheKey = () => 'agi-projected-picture';
    mesh.renderOrder = 1;
    mesh.castShadow = mesh.receiveShadow = false;
    mesh.raycast = () => undefined;
    this.group.add(mesh);
    if (settings.beam !== false) {
      const geometry = new T.BufferGeometry();
      geometry.setAttribute('position', new T.BufferAttribute(new Float32Array(15), 3));
      geometry.setAttribute('along', new T.BufferAttribute(new Float32Array([0, 1, 1, 1, 1]), 1));
      // Its place on the picture times `along`: straight along each side, whatever the angle.
      geometry.setAttribute('edge', new T.BufferAttribute(new Float32Array([0, 0, 0, 0, 1, 0, 1, 1, 0, 1]), 2));
      geometry.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 1]);
      this.beam = new T.Mesh(geometry, new T.ShaderMaterial({
        uniforms: { ...this.shadow.uniforms }, vertexShader: BEAM_VERTEX, fragmentShader: BEAM_FRAGMENT, transparent: true, depthWrite: false,
        // Clear on what is dark, barely seen on a wall already lit (« screen » rather than a plain sum).
        blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcColorFactor, side: T.DoubleSide, fog: false, toneMapped: false, clipping: true,
      }));
      this.beam.material.name = 'projector-beam';
      this.beam.name = 'projector-beam';
      this.beam.renderOrder = 2;
      this.beam.raycast = () => undefined;
      this.group.add(this.beam);
    }
    this.group.name = `projection-${entity.id}`;
    this.group.visible = false;
  }

  /** The surfaces changed (Lab): the picture is laid again at the next frame. */
  invalidate() {
    this.stale = true;
  }

  /** What the frame signature needs to know of it. */
  signature(view: ScreenView | undefined, lit: boolean, seconds: number) {
    return `${this.stale ? 'n' : ''}${!view ? lit : lit ? screenKey(view) + this.screen.motionKey(view, seconds) : 'off'}`;
  }

  /** Whether it was drawn once: from then on it may keep its last picture. */
  get painted() {
    return this.last !== undefined;
  }

  /** Follows its projector (`at`, carried or dragged), its command and what it shows (undefined: as before); true when the picture changed. */
  update(view: ScreenView | undefined, lit: boolean, at: T.Vector3, seconds: number) {
    let changed = false;
    if (this.stale || this.at.distanceToSquared(at) > 1e-6) {
      this.stale = false;
      this.at.copy(at);
      this.place();
      changed = true;
    }
    if (view) this.last = view;
    const visible = lit && this.placed !== '' && this.last !== undefined && this.last.mode !== 'off';
    if (visible !== this.group.visible) {
      this.group.visible = visible;
      changed = true;
    }
    if (visible && this.last && (view || changed) && this.screen.update(this.last, seconds)) changed = true;
    return changed;
  }

  /** Before the frame is drawn: the shadow of what stands in the light. */
  shade(renderer: T.WebGLRenderer, casters: Iterable<Caster>, decor: readonly T.Object3D[]) {
    return this.group.visible && this.shadow.update(renderer, casters, decor);
  }

  /** After the frame is drawn: the picture on what stands in its light. */
  light(renderer: T.WebGLRenderer, camera: T.Camera) {
    return this.group.visible && this.shadow.light(renderer, camera, this.screen.mesh.material.map!);
  }

  private place() {
    const found = projectedPicture(this.entities(), { ...this.entity, position: [this.at.x, this.at.y, this.at.z] });
    this.placed = found ? `${found.surface}@${found.center.map(value => value.toFixed(2)).join(',')}:${found.width.toFixed(2)}x${found.height.toFixed(2)}` : '';
    this.shadow.place(found);
    if (!found) return;
    const { mesh } = this.screen;
    const [right, up, normal] = [found.right, found.up, found.normal].map(axis => new T.Vector3(...axis)) as [T.Vector3, T.Vector3, T.Vector3];
    mesh.position.set(...found.center);
    mesh.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(right, up, normal));
    mesh.scale.set(found.width, found.height, 1);
    if (!this.beam) return;
    const points = this.beam.geometry.getAttribute('position') as T.BufferAttribute;
    points.setXYZ(0, ...found.lens);
    ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).forEach(([a, b], index) => {
      const corner = mesh.position.clone().addScaledVector(right, a * found.width / 2).addScaledVector(up, b * found.height / 2);
      points.setXYZ(index + 1, corner.x, corner.y, corner.z);
    });
    points.needsUpdate = true;
    this.beam.geometry.computeBoundingSphere();
  }

  dispose() {
    this.group.removeFromParent();
    this.screen.dispose();
    this.shadow.dispose();
    this.beam?.geometry.dispose();
    this.beam?.material.dispose();
  }
}
