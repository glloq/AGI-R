import {
  BackSide, BufferAttribute, BufferGeometry, ClampToEdgeWrapping, Color,
  DataTexture, DynamicDrawUsage, Euler, Group, InstancedBufferAttribute,
  InstancedMesh, InterleavedBuffer, InterleavedBufferAttribute, LinearMipmapLinearFilter,
  Matrix4, MeshBasicMaterial, MeshStandardMaterial, NearestFilter, Quaternion,
  RepeatWrapping, RGBAFormat, SRGBColorSpace, UnsignedByteType, Vector3,
} from 'three';
import { buildSlimeGeometry, buildSlimeTread, SLIME_RADIUS, SLIME_TEXTURE_SIZE, type SlimeLod } from './model';

/** Input is already resolved by the world/route and visibility system.
 * position is the rendered centre, not the physical entity's foot position. */
export interface SlimeRenderState {
  id: string;
  lod: SlimeLod;
  x: number;
  y: number;
  z: number;
  yaw: number;
  lean: number;
  /** Forward tilt (rad), and tiles its track is turned by besides its way: from an animation alone. */
  pitch?: number;
  turned?: number;
  sx: number;
  sy: number;
  phase: number;
  gazeX: number;
  gazeY: number;
  blink: number;
  visible?: boolean;
  /** Colour of its body (`#rrggbb`), the reference red when absent. */
  color?: string;
  /** Its own radius (m), the batch's when absent. */
  radius?: number;
}

interface LodBucket {
  geometry: BufferGeometry;
  body: InstancedMesh<BufferGeometry, MeshStandardMaterial>;
  ink: InstancedMesh<BufferGeometry, MeshBasicMaterial>;
  state: InstancedBufferAttribute;
  tint: InstancedBufferAttribute;
  ids: string[];
  count: number;
  matrixDirty: boolean;
  stateDirty: boolean;
  tintDirty: boolean;
}
const MAX_BATCH = 128;
const DEFAULT_TINT = '#ef1b17';

function createGeometry(lod: SlimeLod): BufferGeometry {
  const data = buildSlimeGeometry(lod);
  const buffer = new InterleavedBuffer(data.vertices,8);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position',new InterleavedBufferAttribute(buffer,3,0));
  geometry.setAttribute('normal',new InterleavedBufferAttribute(buffer,3,3));
  geometry.setAttribute('slimeUv',new InterleavedBufferAttribute(buffer,2,6));
  geometry.setIndex(new BufferAttribute(data.indices,1));
  geometry.computeBoundingSphere();
  return geometry;
}

function createTreadTexture(): DataTexture {
  const texture = new DataTexture(buildSlimeTread(),SLIME_TEXTURE_SIZE,SLIME_TEXTURE_SIZE,RGBAFormat,UnsignedByteType);
  texture.colorSpace = SRGBColorSpace;
  texture.wrapS = ClampToEdgeWrapping;
  texture.wrapT = RepeatWrapping;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = NearestFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

function createBodyMaterial(tread: DataTexture): MeshStandardMaterial {
  const material = new MeshStandardMaterial({color: 0xffffff,roughness: .88,metalness: 0});
  material.customProgramCacheKey = () => 'agi-r/slime-body-v2';
  material.onBeforeCompile = shader => {
    shader.uniforms['slimeTread'] = {value: tread};
    shader.uniforms['slimeWhite'] = {value: new Color(0xfffcf4)};
    shader.uniforms['slimeBlack'] = {value: new Color(0x181816)};
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>',`#include <common>
attribute vec2 slimeUv;
attribute vec4 slimeState;
attribute vec3 slimeTint;
varying vec3 vSlimeTint;
varying vec2 vSlimeUv;
varying vec4 vSlimeState;`)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
vSlimeUv = slimeUv;
vSlimeState = slimeState;
vSlimeTint = slimeTint;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>',`#include <common>
uniform sampler2D slimeTread;
uniform vec3 slimeWhite, slimeBlack;
varying vec3 vSlimeTint;
varying vec2 vSlimeUv;
varying vec4 vSlimeState;`)
      .replace('#include <map_fragment>',`#include <map_fragment>
if (vSlimeUv.x > 1.5) {
  diffuseColor.rgb *= texture2D(slimeTread, vec2(vSlimeUv.x-2.0,vSlimeUv.y-vSlimeState.x)).rgb;
} else {
  float a = (vSlimeUv.x-0.5)*3.14159265;
  vec2 p = vec2((a-sign(a)*0.615)/0.305,(1.48-vSlimeUv.y*6.2831853)/0.45);
  float rr = dot(p,p);
  vec3 c = vSlimeTint;
  if (rr < 1.0) {
    c = slimeBlack;
    if (rr < 0.7056 && abs(p.y) < 0.84*vSlimeState.w) {
      vec2 eye = p-vSlimeState.yz;
      c = dot(eye,eye) < 0.1156 ? slimeBlack : slimeWhite;
    }
  }
  diffuseColor.rgb *= c;
}`);
  };
  return material;
}

function createInkMaterial(): MeshBasicMaterial {
  const material = new MeshBasicMaterial({color: 0x121010,side: BackSide});
  material.customProgramCacheKey = () => 'agi-r/slime-ink-v1';
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ntransformed *= 1.035;');
  };
  return material;
}

/** One owner per room initially. Resources are shared across the two LOD buckets;
 * not across rooms until reference-counting is wired to the room lifecycle.
 * No tick, no autonomous physics, no event or global scene registration. */
export class SlimeBatch {
  readonly root = new Group();
  readonly capacity: number;
  private readonly tread = createTreadTexture();
  private readonly bodyMaterial = createBodyMaterial(this.tread);
  private readonly inkMaterial = createInkMaterial();
  private readonly buckets: [LodBucket,LodBucket];
  private readonly matrix = new Matrix4();
  private readonly position = new Vector3();
  private readonly scale = new Vector3();
  private readonly color = new Color();
  private readonly rotation = new Euler(0,0,0,'YXZ');
  private readonly quaternion = new Quaternion();
  private disposed = false;

  constructor(capacity = MAX_BATCH, private readonly radius = SLIME_RADIUS, private outline = true) {
    if (!Number.isInteger(capacity) || capacity<1 || capacity>MAX_BATCH || !Number.isFinite(radius) || radius<=0)
      throw new RangeError('SlimeBatch: invalid capacity or radius');
    this.capacity = capacity;
    this.root.name = 'slime-monochenille';
    this.buckets = [this.createBucket(0),this.createBucket(1)];
  }

  private createBucket(lod: SlimeLod): LodBucket {
    const geometry = createGeometry(lod);
    const state = new InstancedBufferAttribute(new Float32Array(this.capacity*4),4).setUsage(DynamicDrawUsage);
    geometry.setAttribute('slimeState',state);
    const tint = new InstancedBufferAttribute(new Float32Array(this.capacity*3),3).setUsage(DynamicDrawUsage);
    geometry.setAttribute('slimeTint',tint);
    const body = new InstancedMesh(geometry,this.bodyMaterial,this.capacity);
    body.instanceMatrix.setUsage(DynamicDrawUsage);
    const ink = new InstancedMesh(geometry,this.inkMaterial,this.capacity);
    // Both passes reuse exactly the same geometry and matrix buffer.
    ink.instanceMatrix = body.instanceMatrix;
    // The caller supplies conservative visible entities. Default outline system skips InstancedMesh.
    body.frustumCulled = ink.frustumCulled = false;
    body.castShadow = false;
    body.receiveShadow = true;
    ink.castShadow = ink.receiveShadow = false;
    body.count = ink.count = 0;
    body.visible = ink.visible = false;
    this.root.add(body,ink);
    return {geometry,body,ink,state,tint,ids:[],count:0,matrixDirty:false,stateDirty:false,tintDirty:false};
  }

  setOutline(enabled: boolean): void {
    this.outline = enabled;
    for (const bucket of this.buckets) bucket.ink.visible = enabled && bucket.count>0;
  }

  update(entries: readonly SlimeRenderState[]): void {
    if (this.disposed) return;
    if (entries.length>this.capacity) throw new RangeError('SlimeBatch: capacity exceeded');
    for (const b of this.buckets) {
      b.count=0; b.matrixDirty=false; b.stateDirty=false; b.tintDirty=false;
    }
    for (const e of entries) {
      if (e.visible===false) continue;
      const b = this.buckets[e.lod];
      const index = b.count++;
      b.ids[index] = e.id;
      this.position.set(e.x,e.y,e.z);
      this.rotation.set(e.pitch ?? 0,e.yaw,e.lean,'YXZ');
      this.quaternion.setFromEuler(this.rotation);
      const radius = e.radius ?? this.radius;
      this.scale.set(radius*e.sx,radius*e.sy,radius*e.sx);
      this.matrix.compose(this.position,this.quaternion,this.scale);
      const mat = b.body.instanceMatrix.array;
      let changed = false;
      for (let k=0;k<16;k++) {
        const value = Math.fround(this.matrix.elements[k]!);
        if (mat[index*16+k]!==value) { mat[index*16+k]=value; changed=true; }
      }
      b.matrixDirty ||= changed;
      const state = b.state.array;
      const offset = index*4;
      const phase = Math.fround(e.phase+(e.turned ?? 0)-Math.floor(e.phase+(e.turned ?? 0)));
      const gx = Math.fround(e.gazeX), gy = Math.fround(e.gazeY), blink = Math.fround(e.blink);
      if (state[offset]!==phase || state[offset+1]!==gx || state[offset+2]!==gy || state[offset+3]!==blink) {
        state[offset]=phase; state[offset+1]=gx; state[offset+2]=gy; state[offset+3]=blink;
        b.stateDirty=true;
      }
      this.color.set(e.color ?? DEFAULT_TINT);
      const tint = b.tint.array, at = index*3;
      const r = Math.fround(this.color.r), g = Math.fround(this.color.g), blue = Math.fround(this.color.b);
      if (tint[at]!==r || tint[at+1]!==g || tint[at+2]!==blue) {
        tint[at]=r; tint[at+1]=g; tint[at+2]=blue;
        b.tintDirty=true;
      }
    }
    for (const b of this.buckets) {
      if (b.matrixDirty) {
        b.body.instanceMatrix.clearUpdateRanges();
        b.body.instanceMatrix.addUpdateRange(0,b.count*16);
        b.body.instanceMatrix.needsUpdate=true;
      }
      if (b.stateDirty) {
        b.state.clearUpdateRanges();
        b.state.addUpdateRange(0,b.count*4);
        b.state.needsUpdate=true;
      }
      if (b.tintDirty) b.tint.needsUpdate=true;
      if (b.matrixDirty || b.body.count!==b.count) {
        // Recompute only if Three's raycaster is explicitly used.
        b.body.boundingSphere = null;
        b.ink.boundingSphere = null;
      }
      b.ids.length=b.count;
      b.body.count=b.ink.count=b.count;
      b.body.visible=b.count>0;
      b.ink.visible=this.outline && b.count>0;
    }
  }

  /** Render slot is not a gameplay ID; use this mapping for selection in a batch. */
  entityId(lod: SlimeLod, instanceId: number): string | undefined {
    return this.buckets[lod].ids[instanceId];
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed=true;
    this.root.removeFromParent();
    for (const b of this.buckets) {
      b.body.dispose();
      b.ink.dispose();
      b.geometry.dispose();
      b.ids.length=0;
    }
    this.root.clear();
    this.bodyMaterial.dispose();
    this.inkMaterial.dispose();
    this.tread.dispose();
  }
}
