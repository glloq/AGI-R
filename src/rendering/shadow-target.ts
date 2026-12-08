import {
  CubeDepthTexture, DepthFormat, DepthTexture, GreaterEqualCompare, LessEqualCompare, LinearFilter, NearestFilter, PCFShadowMap, RedFormat,
  UnsignedByteType, UnsignedIntType, WebGLCubeRenderTarget, WebGLRenderTarget, type Camera, type LightShadow, type WebGLRenderer,
} from 'three';

/**
 * Shadow maps without the colour image nobody reads (docs/engine/low-resource/09, M1).
 *
 * Three.js r187 gives each shadow a full render target: the depth texture the shaders read, and
 * an RGBA colour texture of the same size that nothing reads. That colour is half the memory of
 * every shadow map (4 MiB for a 1024² map, 6 MiB for the six 512² faces of a point light).
 *
 * A framebuffer needs a colour attachment here, so it cannot go; it can be one byte per texel.
 * Three.js creates a map only when `shadow.map` is null: a target put there first is used as it
 * is. This builds that target exactly as `WebGLShadowMap` does, colour format aside. The image
 * is the same to the pixel (measured in rooms with spot, sun and point shadows).
 *
 * Only the filtering the engine uses is rebuilt (`PCFShadowMap`, the default of the renderer):
 * with any other type the map is left to Three.js.
 */
const COLOUR = { format: RedFormat, type: UnsignedByteType, generateMipmaps: false, minFilter: NearestFilter, magFilter: NearestFilter } as const;

/** A light whose shadow may get a lean target. */
export interface ShadowCaster {
  readonly castShadow: boolean;
  readonly visible: boolean;
  readonly shadow: LightShadow;
  readonly isPointLight?: boolean;
}

/**
 * Gives a casting, visible light its shadow map, when it has none; true when one was created.
 * To call before the frame that draws the shadows, for every light that may cast.
 */
export function leanShadowMap(renderer: WebGLRenderer, light: ShadowCaster) {
  const shadow = light.shadow;
  if (shadow.map !== null || !light.castShadow || !light.visible || renderer.shadowMap.type !== PCFShadowMap) return false;
  // The size Three.js would give: the map size times the frame extents, when the driver allows it.
  const extents = shadow.getFrameExtents();
  const width = shadow.mapSize.x * extents.x;
  const height = shadow.mapSize.y * extents.y;
  if (width > renderer.capabilities.maxTextureSize || height > renderer.capabilities.maxTextureSize) return false;
  const map = light.isPointLight ? new WebGLCubeRenderTarget(width, COLOUR) : new WebGLRenderTarget(width, height, COLOUR);
  const depth = light.isPointLight ? new CubeDepthTexture(width, UnsignedIntType) : new DepthTexture(width, height, UnsignedIntType);
  depth.format = DepthFormat;
  depth.compareFunction = renderer.state.buffers.depth.getReversed() ? GreaterEqualCompare : LessEqualCompare;
  depth.minFilter = LinearFilter;
  depth.magFilter = LinearFilter;
  // The setter makes the target the owner of the depth texture: disposing the map frees both.
  map.depthTexture = depth as DepthTexture;
  shadow.map = map as WebGLRenderTarget;
  // Three.js refreshes the projection of the shadow camera only when it creates the map itself:
  // without this, a point light keeps the projection of its construction, not its near and far.
  (shadow.camera as Camera & { updateProjectionMatrix(): void }).updateProjectionMatrix();
  return true;
}
