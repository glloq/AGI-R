import type { Material } from 'three';

/**
 * Whether the program of a material depends on the lights of the scene: the rule of Three.js
 * r187 (`materialNeedsLights` in WebGLRenderer.js), which it does not export.
 */
export function needsLights(material: Material) {
  const kind = material as Partial<Record<'isMeshLambertMaterial' | 'isMeshToonMaterial' | 'isMeshPhongMaterial' | 'isMeshStandardMaterial' | 'isShadowMaterial' | 'isShaderMaterial', boolean>> & { lights?: boolean };
  return Boolean(kind.isMeshLambertMaterial || kind.isMeshToonMaterial || kind.isMeshPhongMaterial || kind.isMeshStandardMaterial || kind.isShadowMaterial ||
    (kind.isShaderMaterial && kind.lights === true));
}
