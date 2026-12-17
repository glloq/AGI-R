import { expect, test } from 'vitest';
import { MeshStandardMaterial, ShaderLib, ShaderChunk, Texture, type WebGLRenderer } from 'three';
import { SurfaceLibrary } from '../src/rendering/surfaces/library';
import { materialKey } from '../src/rendering/surfaces/geometry';
import { applyReflectivity, reflectivityOf } from '../src/rendering/surfaces/reflectivity';

const compile = (material: MeshStandardMaterial) => {
  const shader = { fragmentShader: ShaderLib.physical.fragmentShader, vertexShader: ShaderLib.physical.vertexShader, uniforms: {} as Record<string, { value: unknown }> };
  material.onBeforeCompile(shader as never, {} as WebGLRenderer);
  return shader;
};

test('Reflectivity : la face garde sa couleur (pas de metalness Three.js), son reflet grandit', () => {
  expect(ShaderChunk.lights_physical_fragment).toContain('material.specularColorBlended = mix( material.specularColor, diffuseColor.rgb, metalnessFactor );');
  const material = applyReflectivity(new MeshStandardMaterial({ metalness: 0.7 }), 0.6);
  expect(material.metalness).toBe(0);
  expect(reflectivityOf(material)).toBe(0.6);
  const shader = compile(material);
  expect(shader.uniforms.agiReflectivity?.value).toBe(0.6);
  expect(shader.fragmentShader).toContain('uniform float agiReflectivity;');
  expect(shader.fragmentShader).toMatch(/#include <lights_physical_fragment>\n\/\/ Reflectivity/);
  // Every reflectivity shares one program: the value is a uniform, not part of the key.
  const other = applyReflectivity(new MeshStandardMaterial(), 0.2);
  expect(other.customProgramCacheKey()).toBe(material.customProgramCacheKey());
});

test('Reflectivity 0 : matériau inchangé, aucun correctif', () => {
  const plain = applyReflectivity(new MeshStandardMaterial(), 0);
  expect(plain.userData.agiReflectivity).toBe(0);
  expect(compile(plain).fragmentShader).not.toContain('agiReflectivity');
});

test('les surfaces lisent la valeur enregistrée (metalness) comme reflectivity', () => {
  const library = new SurfaceLibrary();
  const texture = new Texture();
  library.texture = () => texture;
  try {
    const floor = library.material(materialKey({ material: 'resin', metalness: 0.9 }));
    expect(floor.metalness).toBe(0);
    expect(reflectivityOf(floor)).toBe(0.9);
  } finally { library.dispose(); texture.dispose(); }
});
