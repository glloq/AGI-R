import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, Texture, Vector3, Mesh, MeshStandardMaterial, type Object3D } from 'three';
import { grainPatterns, grainSchema, grainStrength, type GrainPattern, type MaterialGrain } from '../content/material-grain';
import { patchShader } from './shader-patch';

const N = 64;
function salt(x: number, y: number, seed: number) {
  let n = Math.imul(x + seed * 43, 374761393) + Math.imul(y, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}
function noise(x: number, y: number, period: number, seed: number) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const a = x - xi, b = y - yi;
  const u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b);
  const sample = (i: number, j: number) => salt(i % period, j % period, seed);
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  return lerp(lerp(sample(xi, yi), sample(xi + 1, yi), u), lerp(sample(xi, yi + 1), sample(xi + 1, yi + 1), u), v);
}

/** R: tone; G/B: the two signed slopes. A is reserved. All four channels are linear. */
export function grainPixels(pattern: GrainPattern) {
  const seed = grainPatterns.indexOf(pattern) + 1;
  const grid = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const n = noise(x / 8, y / 8, 8, seed);
    const detail = noise(x / 2, y / 2, 32, seed + 5);
    const fine = salt(x, y, seed + 11);
    grid[y * N + x] = pattern === 'resin' ? 0.25 * n + 0.6 * detail + 0.15 * fine
      : pattern === 'painted' ? 0.12 * n + 0.68 * detail + 0.2 * fine
      : pattern === 'board-concrete' ? 0.38 * n + 0.45 * detail + 0.17 * fine
      : 0.5 * n + 0.3 * detail + 0.2 * fine;
  }
  const at = (x: number, y: number) => grid[((y + N) % N) * N + ((x + N) % N)]!;
  const bytes = new Uint8Array(N * N * 4);
  const byte = (value: number) => Math.round(255 * Math.max(0, Math.min(1, value)));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4;
    bytes[i] = byte(at(x, y));
    bytes[i + 1] = byte(0.5 + 0.9 * (at(x + 1, y) - at(x - 1, y)));
    bytes[i + 2] = byte(0.5 + 0.9 * (at(x, y + 1) - at(x, y - 1)));
    bytes[i + 3] = 255;
  }
  return bytes;
}

export function grainFromExtras(value: unknown): MaterialGrain | undefined {
  const result = grainSchema.safeParse(value);
  return result.success && result.data.level !== 'off' ? result.data : undefined;
}

const OVERLAY = '#include <map_fragment>';
const NORMAL = '#include <normal_fragment_maps>';

/** One cache per owning view; variants change uniforms, never the number of images. */
export class GrainTextures {
  private readonly textures = new Map<GrainPattern, Texture>();

  texture(pattern: GrainPattern) {
    let texture = this.textures.get(pattern);
    if (!texture) {
      texture = new DataTexture(grainPixels(pattern), N, N);
      texture.name = `material-grain:${pattern}`;
      texture.wrapS = texture.wrapT = RepeatWrapping;
      texture.magFilter = LinearFilter;
      texture.minFilter = LinearMipmapLinearFilter;
      texture.generateMipmaps = true;
      texture.needsUpdate = true;
      this.textures.set(pattern, texture);
    }
    return texture;
  }

  /** Apply after ResourceLease clones the materials; Three does not clone shader callbacks. */
  applyModel(root: Object3D) {
    root.traverse(node => {
      if (!(node instanceof Mesh) || !node.geometry.hasAttribute('normal')) return;
      for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
        if (material instanceof MeshStandardMaterial && !material.map && !material.emissive.getHex() && !material.transparent) {
          this.apply(material, grainFromExtras(material.userData.agirMaterialGrain));
        }
      }
    });
  }

  apply(material: MeshStandardMaterial, grain?: MaterialGrain) {
    if (!grain || grain.level === 'off') return;
    patchShader(material, 'agiGrainPatch', OVERLAY, shader => {
      shader.uniforms.agiGrainMap = { value: this.texture(grain.pattern) };
      shader.uniforms.agiGrain = { value: new Vector3(1 / grain.tile, grainStrength[grain.level], grain.relief) };
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 agiGrainPos;\nvarying vec3 agiGrainNormal;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nagiGrainPos = position; agiGrainNormal = normal;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 agiGrainPos;\nvarying vec3 agiGrainNormal;\nuniform sampler2D agiGrainMap;\nuniform vec3 agiGrain;')
        .replace(OVERLAY, `${OVERLAY}
          vec3 agiAxis = abs(agiGrainNormal);
          vec3 agiP = agiGrainPos * agiGrain.x;
          vec3 agiDX = dFdx(agiP), agiDY = dFdy(agiP);
          bool agiY = agiAxis.y >= max(agiAxis.x, agiAxis.z);
          bool agiX = !agiY && agiAxis.x >= agiAxis.z;
          vec2 agiUV = agiY ? agiP.xz : (agiX ? agiP.zy : agiP.xy);
          vec2 agiTX = agiY ? agiDX.xz : (agiX ? agiDX.zy : agiDX.xy);
          vec2 agiTY = agiY ? agiDY.xz : (agiX ? agiDY.zy : agiDY.xy);
          vec3 agiDetail = textureGrad(agiGrainMap, agiUV, agiTX, agiTY).rgb - vec3(128.0 / 255.0);
          diffuseColor.rgb *= 1.0 + agiDetail.r * (0.50 * agiGrain.y);
        `)
        .replace(NORMAL, `${NORMAL}
          vec3 agiVx = dFdx(-vViewPosition), agiVy = dFdy(-vViewPosition);
          vec3 agiPerpX = cross(agiVy, normal), agiPerpY = cross(normal, agiVx);
          vec3 agiT = agiPerpX * agiTX.x + agiPerpY * agiTY.x;
          vec3 agiB = agiPerpX * agiTX.y + agiPerpY * agiTY.y;
          float agiInv = inversesqrt(max(1e-20, max(dot(agiT, agiT), dot(agiB, agiB))));
          normal = normalize(normal - (agiT * agiDetail.g + agiB * agiDetail.b) * (agiInv * agiGrain.y * agiGrain.z));
        `);
    });
  }

  dispose() {
    for (const texture of this.textures.values()) texture.dispose();
    this.textures.clear();
  }
}
