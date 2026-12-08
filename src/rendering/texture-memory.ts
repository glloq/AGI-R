import * as T from 'three';
import { shadowMapBytes } from '../core/graphics-profiles';

/** Budget of resident textures in the normal profile (docs/03-performance.md). */
export const TEXTURE_BUDGET_BYTES = 128 * 1024 * 1024;

/** Mipmapped minification filters: the texture keeps a full mip chain (+1/3). */
const MIPMAPPED = new Set<T.TextureFilter>([T.NearestMipmapNearestFilter, T.NearestMipmapLinearFilter, T.LinearMipmapNearestFilter, T.LinearMipmapLinearFilter]);

function imageSize(image: unknown): [number, number] | undefined {
  const source = image as { width?: unknown; height?: unknown; videoWidth?: unknown; videoHeight?: unknown } | null | undefined;
  const width = Number(source?.videoWidth ?? source?.width);
  const height = Number(source?.videoHeight ?? source?.height);
  return Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0 ? [width, height] : undefined;
}

/**
 * Estimated GPU bytes of one texture: 4 bytes per texel (RGBA8, what the engine uploads), ×4/3
 * with a mip chain, ×6 for a cube map. Compressed or unsized textures count 0 (none in the engine).
 */
export function textureBytes(texture: T.Texture) {
  const image = (texture as T.CubeTexture).isCubeTexture ? (texture.image as unknown[])[0] : texture.image;
  const size = imageSize(image);
  if (!size) return 0;
  const faces = (texture as T.CubeTexture).isCubeTexture ? 6 : 1;
  const mips = texture.generateMipmaps && MIPMAPPED.has(texture.minFilter) ? 4 / 3 : 1;
  return Math.round(size[0] * size[1] * 4 * mips * faces);
}

/**
 * Textures used by the materials of a scene (each counted once, however many materials share
 * it) and the shadow maps of its lights: an estimate of resident texture memory.
 */
export function estimateTextureMemory(root: T.Object3D) {
  const seen = new Set<T.Texture>();
  let shadows = 0;
  root.traverse(object => {
    const light = object as T.Light & { shadow?: T.LightShadow };
    // A shadow map exists once its light has cast (or is about to: casting and visible).
    if (light.isLight && light.shadow && (light.shadow.map || (light.castShadow && light.visible))) {
      const { width, height } = light.shadow.mapSize;
      // Depth and the colour attachment (shadow-target.ts); six faces for a point light.
      shadows += Math.round(shadowMapBytes(Math.sqrt(width * height), (light as T.PointLight).isPointLight === true));
    }
    const material = (object as T.Mesh).material;
    if (!material) return;
    for (const item of Array.isArray(material) ? material : [material]) {
      for (const value of Object.values(item)) if (value instanceof T.Texture) seen.add(value);
      const uniforms = (item as T.ShaderMaterial).uniforms;
      if (uniforms) for (const uniform of Object.values(uniforms)) if (uniform?.value instanceof T.Texture) seen.add(uniform.value);
    }
  });
  let textures = 0;
  for (const texture of seen) textures += textureBytes(texture);
  return { textures, shadows, total: textures + shadows, count: seen.size };
}
