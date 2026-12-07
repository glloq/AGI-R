import { MeshStandardMaterial } from 'three';
import { expect, test, vi } from 'vitest';
import { bdTones, patchTones } from '../src/rendering/bd-tones';
import { KitLibrary } from '../src/rendering/kit/scene';
import { LowPolyRobot } from '../src/rendering/robot-lowpoly';
import { SurfaceLibrary } from '../src/rendering/surfaces/library';

const ANCHOR = 'vec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;';
const compile = (material: MeshStandardMaterial, fragmentShader = `#include <common>\nvoid main() {\n${ANCHOR}\n}`) => {
  const shader = { uniforms: {} as Record<string, unknown>, vertexShader: '', fragmentShader };
  material.onBeforeCompile(shader as never, undefined as never);
  return shader;
};

test('les aplats du mode BD s’ajoutent une fois, avant la somme de la lumière diffuse, sous un seul interrupteur', () => {
  const material = new MeshStandardMaterial();
  const plain = material.customProgramCacheKey();
  expect(patchTones(material)).toBe(true);
  expect(patchTones(material)).toBe(false);
  // Another source: another program key, or the plain program would be reused.
  expect(material.customProgramCacheKey()).not.toBe(plain);
  const shader = compile(material);
  // The switch is the shared uniform: turning the mode off rebuilds nothing.
  expect(shader.uniforms.agiBdTones).toBe(bdTones);
  expect(shader.fragmentShader).toContain('uniform float agiBdTones;');
  const tones = shader.fragmentShader.indexOf('agiToneFlat');
  expect(tones).toBeGreaterThan(0);
  expect(tones).toBeLessThan(shader.fragmentShader.indexOf(ANCHOR));
  // Only the light of the lamps is banded: no texture is read, the ambient light is not touched.
  const added = shader.fragmentShader.slice(shader.fragmentShader.indexOf('{', shader.fragmentShader.indexOf('main')), shader.fragmentShader.indexOf(ANCHOR));
  expect(added).not.toMatch(/texture|indirectDiffuse|Specular/);
  // A shader without the expected line (another Three.js) is refused loudly, not drawn wrong.
  expect(() => compile(material, 'void main() {}')).toThrow(/Mode BD/);
});

test('le facteur d’un aplat reste entre 0,71 et 1,41 : rien ne devient noir, rien ne s’allume', () => {
  // The same arithmetic as the shader, for one tone per doubling and an edge of 12 %.
  const smoothstep = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const factor = (light: number) => {
    const step = Math.log2(Math.max(light, 0.00001));
    const flat = Math.floor(step) - 0.5 + smoothstep(0, 0.12, step - Math.floor(step));
    return 2 ** (flat - step);
  };
  let previous = factor(0.001) * 0.001;
  for (let light = 0.001; light < 16; light *= 1.01) {
    const value = factor(light);
    expect(value).toBeGreaterThan(0.70);
    expect(value).toBeLessThan(1.42);
    // More light never gives a darker tone, and no jump between two neighbours.
    expect(value * light).toBeGreaterThanOrEqual(previous * 0.999);
    expect(value * light).toBeLessThan(previous * 1.2);
    previous = value * light;
  }
  // Inside a tone the result does not move: that is the flat tint.
  expect(factor(2.6) * 2.6).toBeCloseTo(factor(3.6) * 3.6, 6);
});

test('les corps du kit et de R-01 portent les aplats, pas les voyants', () => {
  const kit = new KitLibrary();
  expect(kit.bodyMaterial.userData.agiBdTones).toBe(true);
  expect(kit.stateMaterial('#ff0000', 'active').userData.agiBdTones).toBeUndefined();
  kit.dispose();
  const robot = new LowPolyRobot();
  const materials = new Set<MeshStandardMaterial>();
  robot.group.traverse(node => { const material = (node as { material?: MeshStandardMaterial }).material; if (material) materials.add(material); });
  // The body takes the tones, the glowing parts keep their light.
  expect([...materials].filter(material => material.userData.agiBdTones)).toHaveLength(1);
  expect(materials.size).toBeGreaterThan(1);
});

test('murs, sols et plafonds portent les aplats (ADR 0130), une fois par matériau partagé', () => {
  // No canvas outside a browser: the picture of the surface stays empty, the material is the same.
  vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => null }) });
  try {
    const surfaces = new SurfaceLibrary();
    const wall = surfaces.material('concrete');
    expect(wall.userData.agiBdTones).toBe(true);
    expect(surfaces.material('concrete')).toBe(wall);
    expect(surfaces.material('concrete|0.4|0').userData.agiBdTones).toBe(true);
    expect(compile(wall).fragmentShader).toContain('agiToneFlat');
    surfaces.dispose();
  } finally {
    vi.unstubAllGlobals();
  }
});

test('la lumière est rapportée à la couleur de la surface jusqu’aux textures les plus sombres', () => {
  // A floor of 0.04 made the edge of a tone follow the dark grain of a floor texture.
  const material = new MeshStandardMaterial();
  patchTones(material);
  expect(compile(material).fragmentShader).toMatch(/material\.diffuseContribution, vec3\( 0\.2126, 0\.7152, 0\.0722 \) \), 0\.0005 \)/);
});
