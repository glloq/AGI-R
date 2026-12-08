import type { Material } from 'three';

type Shader = Parameters<Material['onBeforeCompile']>[0];

/**
 * One shader patch of the engine on a material (fixed lamps, room mask, flat tones, matte
 * lighting). Applied once: `tag` marks the material and names its program, so that a patched
 * material never reuses the plain program; the patches already there run first. `anchor` is the
 * line of Three.js the patch hangs on: a shader without it (another Three.js) is refused loudly
 * rather than drawn wrong. The material recompiles once.
 */
export function patchShader(material: Material, tag: string, anchor: string, edit: (shader: Shader) => void) {
  if (material.userData[tag]) return false;
  material.userData[tag] = true;
  const previous = material.onBeforeCompile.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    previous(shader, renderer);
    if (!shader.fragmentShader.includes(anchor)) throw new Error(`Three.js : « ${anchor} » introuvable, correctif ${tag} non appliqué.`);
    edit(shader);
  };
  const key = material.customProgramCacheKey.bind(material);
  material.customProgramCacheKey = () => `${key()}|${tag}`;
  material.needsUpdate = true;
  return true;
}
