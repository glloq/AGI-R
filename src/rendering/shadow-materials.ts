import { Object3D, type Material, type WebGLRenderer } from 'three';

/**
 * Three.js draws the shadow maps with materials of its own, kept as long as the renderer. They
 * remember the last picture they were given: an object without one, drawn next, sends that
 * picture to the graphics card again. When the renderer passes from a closed view to the next
 * (renderer-pool.ts), it was the picture of a room already freed: two textures more at every
 * change of room, never given back. Those materials are only handed to `onBeforeShadow`: noted
 * there, and reset when the view closes (`keepPrograms` keeps their programs linked).
 */
const used = new WeakMap<WebGLRenderer, Set<Material>>();
let last: Material | undefined;

Object3D.prototype.onBeforeShadow = (renderer, _object, _camera, _shadowCamera, _geometry, depthMaterial) => {
  if (depthMaterial === last) return;
  last = depthMaterial;
  const known = used.get(renderer as WebGLRenderer);
  if (known) known.add(depthMaterial);
  else used.set(renderer as WebGLRenderer, new Set([depthMaterial]));
};

/** Forgets what the shadow materials of this renderer hold: to call once its view has freed its own resources. */
export function resetShadowMaterials(renderer: WebGLRenderer) {
  for (const material of used.get(renderer) ?? []) material.dispose();
  used.delete(renderer);
  last = undefined;
}
