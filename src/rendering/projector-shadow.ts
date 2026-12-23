import * as T from 'three';
import type { ProjectedPicture } from '../runtime/projected-picture';
import { OUTLINE_HULL } from './outline';

/**
 * What stands in the light of a projector (lot PROJ-2, docs/135): R-01, the mobile robots, a pushed
 * crate, the furniture. The scene seen from the lens, framed on the picture, in a small image that
 * says for each point of the picture whether something stops its light, and how far from the lens.
 * The picture goes dark there, and so does the beam beyond the object.
 *
 * No light and no shadow map: one small pass per lit projector, drawn again only while something
 * moves in its beam; the still decor has its own image, drawn once.
 *
 * What stands in the light also receives the picture: its meshes are drawn once more over the
 * finished view, with the light that falls on them.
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
  /** Everything solid in it stops the light, whatever its shadow role: R-01 casts none of its own (its shadow on the floor is painted). */
  readonly whole?: boolean | undefined;
  /** Seen in the view: it shows the light it receives. */
  readonly seen: boolean;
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

/** Share of the picture's light an object facing the lens gives back. */
const GLEAM = 0.6;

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
  private readonly gleam: T.MeshBasicMaterial;
  private readonly picture = { value: nothing() as T.Texture };
  /** From the space of the player's camera to the picture (its uv and depth) and to the lens. */
  private readonly toPicture = { value: new T.Matrix4() };
  private readonly toLens = { value: new T.Matrix4() };
  private inside: readonly Caster[] = [];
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
    // The picture on what it meets: its colour at that point, by how much the surface faces the
    // lens, and nothing on what another object already hides.
    this.gleam = new T.MeshBasicMaterial({
      side: T.DoubleSide, forceSinglePass: true, fog: false, toneMapped: false, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
      blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcColorFactor,
    });
    this.gleam.name = 'projector-gleam';
    this.gleam.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, this.uniforms, { agiPicture: this.picture, agiToPicture: this.toPicture, agiToLens: this.toLens, agiDepth: this.depth });
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vAgiSeen;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvAgiSeen = mvPosition.xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>
varying vec3 vAgiSeen;
uniform sampler2D agiPicture;
uniform sampler2D agiStill;
uniform sampler2D agiMoving;
uniform mat4 agiToPicture;
uniform mat4 agiToLens;
uniform float agiDepth;
float agiReached( sampler2D mask, vec2 at, float away ) {
  vec2 stop = texture2D( mask, at ).rg;
  return stop.r > 0.5 ? 1.0 - smoothstep( 0.012, 0.02, away - stop.g / stop.r ) : 1.0;
}`)
        .replace('#include <opaque_fragment>', `vec3 agiAt = ( agiToLens * vec4( vAgiSeen, 1.0 ) ).xyz;
vec4 agiOn = agiToPicture * vec4( vAgiSeen, 1.0 );
vec2 agiUv = agiOn.xy / agiOn.w * 0.5 + 0.5;
if ( agiAt.z > - ${NEAR.toFixed(3)} || agiUv.x < 0.0 || agiUv.x > 1.0 || agiUv.y < 0.0 || agiUv.y > 1.0 ) discard;
vec3 agiNormal = normalize( cross( dFdx( agiAt ), dFdy( agiAt ) ) );
// Turned to the camera by the derivatives; lit only if the lens is on that side too.
vec3 agiEye = ( agiToLens * vec4( 0.0, 0.0, 0.0, 1.0 ) ).xyz - agiAt;
agiNormal *= sign( dot( agiNormal, agiEye ) );
float agiFacing = max( dot( agiNormal, normalize( - agiAt ) ), 0.0 );
float agiAway = - agiAt.z / agiDepth;
gl_FragColor = vec4( texture2D( agiPicture, agiUv ).rgb * ${GLEAM} * sqrt( agiFacing ) * agiReached( agiStill, agiUv, agiAway ) * agiReached( agiMoving, agiUv, agiAway ), 1.0 );`);
    };
    this.gleam.customProgramCacheKey = () => 'agi-projector-gleam';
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

  /** Over the finished view: the picture on what stands in its light and is seen; true when something was drawn. */
  light(renderer: T.WebGLRenderer, camera: T.Camera, picture: T.Texture) {
    const seen = this.placed ? this.inside.filter(caster => caster.seen) : [];
    if (!seen.length) return false;
    this.picture.value = picture;
    this.toLens.value.multiplyMatrices(this.camera.matrixWorldInverse, camera.matrixWorld);
    this.toPicture.value.multiplyMatrices(this.camera.projectionMatrix, this.toLens.value);
    const layers = camera.layers.mask;
    const { autoClear } = renderer;
    renderer.autoClear = false;
    camera.layers.set(CASTER_LAYER);
    this.pass.overrideMaterial = this.gleam;
    this.borrow(seen, () => renderer.render(this.pass, camera));
    this.pass.overrideMaterial = this.material;
    camera.layers.mask = layers;
    renderer.autoClear = autoClear;
    return true;
  }

  /** Draws what changed; true when an image was drawn. `decor`: the still meshes of the room (one list per build). */
  update(renderer: T.WebGLRenderer, casters: Iterable<Caster>, decor: readonly T.Object3D[]) {
    if (!this.placed) {
      this.inside = [];
      this.uniforms.agiStill.value = this.uniforms.agiMoving.value = nothing();
      return false;
    }
    let drawn = false;
    if (this.stillOf !== decor) {
      this.stillOf = decor;
      if (decor.length) {
        this.still ??= this.target();
        this.draw(renderer, this.still, decor.map(object => ({ object, radius: 0, hidden: object, seen: false })));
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
    this.inside = inside;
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
    this.borrow(casters, () => renderer.render(this.pass, this.camera));
    renderer.setRenderTarget(before);
    renderer.setClearColor(colour, alpha);
    renderer.clippingPlanes = planes;
    renderer.shadowMap.needsUpdate = maps;
  }

  /** The solid meshes of the casters, alone on the spare layer, the time of `render`. */
  private borrow(casters: readonly Caster[], render: () => void) {
    const joined: T.Object3D[] = [];
    const shown: T.Object3D[] = [];
    for (const { object, hidden, whole } of casters) {
      object.updateWorldMatrix(true, true);
      if (hidden && !hidden.visible) {
        hidden.visible = true;
        shown.push(hidden);
      }
      object.traverseVisible(node => {
        if (!(node as T.Mesh).isMesh || !(node.castShadow || (whole && solid(node as T.Mesh)))) return;
        node.layers.enable(CASTER_LAYER);
        joined.push(node);
      });
    }
    // The pass borrows the objects: they keep their parent in the room's scene.
    this.pass.children = casters.map(caster => caster.object);
    render();
    this.pass.children = [];
    for (const node of joined) node.layers.disable(CASTER_LAYER);
    for (const node of shown) node.visible = false;
  }

  dispose() {
    this.still?.dispose();
    this.moving?.dispose();
    this.material.dispose();
    this.gleam.dispose();
  }
}

/** Neither the line around an object nor a glow. */
const solid = (mesh: T.Mesh) => !mesh.userData[OUTLINE_HULL] && !(Array.isArray(mesh.material) ? mesh.material.some(one => one.transparent) : mesh.material.transparent);

const sphere = new T.Sphere();
const clear = new T.Color();
