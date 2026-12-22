import * as T from 'three';
import type { ProjectedPicture } from '../runtime/projected-picture';

/**
 * What stands in the light of a projector (lot PROJ-2, docs/135): R-01, the mobile robots, a pushed
 * crate, the furniture. The scene seen from the lens, framed on the picture, in a small image that
 * says for each point of the picture whether something stops its light, and how far from the lens.
 * The picture goes dark there, and so does the beam beyond the object.
 *
 * No light and no shadow map: one small pass per lit projector, drawn again only while something
 * moves in its beam; the still decor has its own image, drawn once.
 */

/** Height of the masks: about a centimetre on the wall for a picture of 1.5 m. */
const HEIGHT = 144;
/** Spare layer of the pass: only the meshes that cast a shadow join it, the time of the pass. */
const CASTER_LAYER = 5;
/** Nothing nearer than this to the lens (m): the glass of the projector itself. */
const NEAR = 0.04;
/** Nothing nearer than this to the picture (m): its surface, a canvas, what hangs flat on it. */
const FAR_GAP = 0.03;

/** Something that may stand in the light. */
export interface Caster {
  readonly object: T.Object3D;
  /** Of a sphere around its position (m). */
  readonly radius: number;
  /** Changes shape without changing place (R-01, legs, arms): drawn again at each frame while in the light. */
  readonly live?: boolean | undefined;
  /** Hidden from the player but there: R-01 in its own view, a piece the editor draws in a batch or cuts away. */
  readonly hidden?: T.Object3D | undefined;
}

/** Uniforms the picture and its beam share. */
export interface ShadowUniforms {
  readonly agiStill: { value: T.Texture };
  readonly agiMoving: { value: T.Texture };
}

/** GLSL: (stopped, how far from the lens, 0 to 1) at a point of the picture, over a few texels (soft edge). */
export const SHADOW_GLSL = /* glsl */ `
uniform sampler2D agiStill;
uniform sampler2D agiMoving;
vec2 agiStop( vec2 at ) {
  vec2 a = texture2D( agiStill, at ).rg;
  vec2 b = texture2D( agiMoving, at ).rg;
  return a.r > b.r ? a : b;
}
`;

let blank: T.DataTexture | undefined;
/** Nothing in the light. Shared, never disposed: four bytes. */
const nothing = () => {
  if (!blank) {
    blank = new T.DataTexture(new Uint8Array(4), 1, 1);
    blank.needsUpdate = true;
  }
  return blank;
};

export class ProjectorShadow {
  readonly uniforms: ShadowUniforms = { agiStill: { value: nothing() }, agiMoving: { value: nothing() } };
  private readonly camera = new T.PerspectiveCamera();
  private readonly frustum = new T.Frustum();
  private readonly pass = new T.Scene();
  private readonly depth = { value: 1 };
  private readonly material: T.MeshBasicMaterial;
  private still: T.WebGLRenderTarget | undefined;
  private moving: T.WebGLRenderTarget | undefined;
  private stillOf: readonly T.Object3D[] | undefined;
  private key = '';
  private placed = false;

  constructor() {
    this.material = new T.MeshBasicMaterial({ side: T.DoubleSide, fog: false, toneMapped: false });
    this.material.name = 'projector-shadow';
    this.material.onBeforeCompile = shader => {
      shader.uniforms.agiDepth = this.depth;
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float agiDepth;')
        .replace('#include <opaque_fragment>', 'gl_FragColor = vec4( 1.0, clamp( 1.0 / gl_FragCoord.w / agiDepth, 0.0, 1.0 ), 0.0, 1.0 );')
        .replace('#include <colorspace_fragment>', '');
    };
    this.material.customProgramCacheKey = () => 'agi-projector-shadow';
    this.pass.overrideMaterial = this.material;
    this.pass.matrixWorldAutoUpdate = false;
    this.camera.matrixAutoUpdate = false;
    this.camera.layers.set(CASTER_LAYER);
  }

  /** Frames the pass on a picture (undefined: nothing receives it). */
  place(picture: ProjectedPicture | undefined) {
    this.placed = false;
    this.stillOf = undefined;
    this.key = '';
    if (!picture) return;
    const [right, up, normal] = [picture.right, picture.up, picture.normal].map(axis => new T.Vector3(...axis)) as [T.Vector3, T.Vector3, T.Vector3];
    const lens = new T.Vector3(...picture.lens);
    const to = new T.Vector3(...picture.center).sub(lens);
    const depth = -to.dot(normal);
    if (depth < 2 * (NEAR + FAR_GAP)) return;
    const k = NEAR / depth;
    const [x, y] = [to.dot(right), to.dot(up)];
    this.camera.projectionMatrix.makePerspective((x - picture.width / 2) * k, (x + picture.width / 2) * k, (y + picture.height / 2) * k, (y - picture.height / 2) * k, NEAR, depth - FAR_GAP);
    this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert();
    this.camera.matrixWorld.makeBasis(right, up, normal).setPosition(lens);
    this.camera.matrixWorldInverse.copy(this.camera.matrixWorld).invert();
    this.camera.matrixWorldAutoUpdate = false;
    this.frustum.setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse));
    this.depth.value = depth;
    const width = Math.max(8, Math.round(HEIGHT * Math.min(2, picture.width / picture.height)));
    for (const target of [this.still, this.moving]) target?.setSize(width, HEIGHT);
    this.size = [width, HEIGHT];
    this.placed = true;
  }

  private size: readonly [number, number] = [HEIGHT, HEIGHT];

  /** Draws what changed; true when an image was drawn. `decor`: the still meshes of the room (one list per build). */
  update(renderer: T.WebGLRenderer, casters: Iterable<Caster>, decor: readonly T.Object3D[]) {
    if (!this.placed) {
      this.uniforms.agiStill.value = this.uniforms.agiMoving.value = nothing();
      return false;
    }
    let drawn = false;
    if (this.stillOf !== decor) {
      this.stillOf = decor;
      if (decor.length) {
        this.still ??= this.target();
        this.draw(renderer, this.still, decor.map(object => ({ object, radius: 0, hidden: object })));
        drawn = true;
      }
      this.uniforms.agiStill.value = decor.length && this.still ? this.still.texture : nothing();
    }
    const inside: Caster[] = [];
    let key = '';
    let live = false;
    for (const caster of casters) {
      const { object, radius } = caster;
      if (!object.visible && !caster.hidden) continue;
      // Moved by this frame, not drawn yet.
      object.updateWorldMatrix(true, false);
      sphere.center.setFromMatrixPosition(object.matrixWorld);
      sphere.radius = radius;
      if (!this.frustum.intersectsSphere(sphere)) continue;
      inside.push(caster);
      live ||= caster.live === true;
      key += `${object.id}:${object.matrixWorld.elements.map(value => Math.round(value * 1000)).join(',')};`;
    }
    if (!live && key === this.key) return drawn;
    this.key = key;
    if (!inside.length) {
      this.uniforms.agiMoving.value = nothing();
      return drawn;
    }
    this.moving ??= this.target();
    this.draw(renderer, this.moving, inside);
    this.uniforms.agiMoving.value = this.moving.texture;
    return true;
  }

  private target() {
    const target = new T.WebGLRenderTarget(...this.size, { type: T.UnsignedByteType, generateMipmaps: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter, stencilBuffer: false });
    target.texture.name = 'projector-shadow';
    return target;
  }

  private draw(renderer: T.WebGLRenderer, target: T.WebGLRenderTarget, casters: readonly Caster[]) {
    for (const { object } of casters) object.updateWorldMatrix(true, true);
    const joined: T.Object3D[] = [];
    const shown: T.Object3D[] = [];
    for (const { object, hidden } of casters) {
      if (hidden && !hidden.visible) {
        hidden.visible = true;
        shown.push(hidden);
      }
      object.traverseVisible(node => {
        if (!node.castShadow || !(node as T.Mesh).isMesh) return;
        node.layers.enable(CASTER_LAYER);
        joined.push(node);
      });
    }
    // The pass borrows the objects: they keep their parent in the room's scene.
    this.pass.children = casters.map(caster => caster.object);
    const before = renderer.getRenderTarget();
    const colour = renderer.getClearColor(clear);
    const alpha = renderer.getClearAlpha();
    const planes = renderer.clippingPlanes;
    const maps = renderer.shadowMap.needsUpdate;
    // What the camera cuts away (storeys above) still stops the light.
    renderer.clippingPlanes = [];
    renderer.shadowMap.needsUpdate = false;
    renderer.setRenderTarget(target);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(this.pass, this.camera);
    renderer.setRenderTarget(before);
    renderer.setClearColor(colour, alpha);
    renderer.clippingPlanes = planes;
    renderer.shadowMap.needsUpdate = maps;
    this.pass.children = [];
    for (const node of joined) node.layers.disable(CASTER_LAYER);
    for (const node of shown) node.visible = false;
  }

  dispose() {
    this.still?.dispose();
    this.moving?.dispose();
    this.material.dispose();
  }
}

const sphere = new T.Sphere();
const clear = new T.Color();
