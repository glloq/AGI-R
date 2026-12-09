import { BoxGeometry, MeshStandardMaterial } from 'three';
import { expect, test } from 'vitest';
import { bdTones, patchTones } from '../src/rendering/bd-tones';
import { FOOT, INK_FAR, INK_FULL, footOf, inkWidth, patchFeet, setFoot } from '../src/rendering/ink-feet';
import { KitLibrary } from '../src/rendering/kit/scene';
import { OUTLINE_WIDTH, Outlines, inkedFoot } from '../src/rendering/outline';
import { subdivide } from '../src/rendering/subdivide';
import type { Entity } from '../src/content/room';

const FRAGMENT = '#include <common>\nvoid main() {\nvec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;\n#include <tonemapping_fragment>\n}';
const VERTEX = '#include <common>\nvoid main() {\n#include <begin_vertex>\n}';
const compile = (material: MeshStandardMaterial) => {
  const shader = { uniforms: {} as Record<string, unknown>, vertexShader: VERTEX, fragmentShader: FRAGMENT };
  material.onBeforeCompile(shader as never, undefined as never);
  return shader;
};

test('le pied d’un objet : hauteur au-dessus de sa base sur les côtés, rien sur le dessus ni le dessous', () => {
  const box = setFoot(new BoxGeometry(1, 2, 1).toNonIndexed(), 2);
  const foot = box.getAttribute(FOOT);
  const position = box.getAttribute('position');
  const normal = box.getAttribute('normal');
  for (let i = 0; i < position.count; i++) {
    if (Math.abs(normal.getY(i)) > 0.5) expect(foot.getX(i)).toBe(0);
    // Plus one: 0 is kept for « no ink » (meshes without the attribute read 0).
    else expect(foot.getX(i)).toBeCloseTo(position.getY(i) + 1 + 1, 6);
  }
  expect(footOf(-1, 0, 2)).toBe(1);
  expect(footOf(1, 1, 2)).toBe(0);
});

test('le pied suit le découpage des grandes faces (lampes au sommet)', () => {
  // A wall face 4 m wide, 3 m high: cut in cells of 1 m, its feet are interpolated exactly.
  const positions = [0, 0, 0, 4, 0, 0, 4, 3, 0, 0, 0, 0, 4, 3, 0, 0, 3, 0];
  const normals = Array.from({ length: 6 }, () => [0, 0, 1]).flat();
  const colors = Array.from({ length: 18 }, () => 1);
  const feet = positions.filter((_, index) => index % 3 === 1).map(y => y + 1);
  const cut = subdivide({ positions, normals, colors, uvs: [], feet }, 1);
  expect(cut.feet!.length).toBe(cut.positions.length / 3);
  for (let i = 0; i < cut.feet!.length; i++) expect(cut.feet![i]).toBeCloseTo(cut.positions[i * 3 + 1]! + 1, 6);
  // A soup without feet stays without.
  expect(subdivide({ positions, normals, colors, uvs: [] }, 1).feet).toEqual([]);
});

test('le trait du pied : une fois, avant le rendu des tons, sous l’interrupteur du mode BD, avec les aplats', () => {
  const material = new MeshStandardMaterial();
  expect(patchTones(material)).toBe(true);
  expect(patchFeet(material)).toBe(true);
  expect(patchFeet(material)).toBe(false);
  const shader = compile(material);
  expect(shader.uniforms.agiBdTones).toBe(bdTones);
  expect(shader.uniforms.agiInkWidth).toBe(inkWidth);
  // The uniform of the mode is declared once, whichever patch declares it.
  expect(shader.fragmentShader.match(/uniform float agiBdTones;/g)).toHaveLength(1);
  expect(shader.vertexShader).toContain(`attribute float ${FOOT};`);
  expect(shader.vertexShader).toContain(`vAgiFoot = ${FOOT};`);
  const ink = shader.fragmentShader.indexOf('fwidth( vAgiFoot )');
  expect(ink).toBeGreaterThan(0);
  expect(ink).toBeLessThan(shader.fragmentShader.indexOf('#include <tonemapping_fragment>'));
  // Nothing is read: no texture, no extra pass.
  expect(shader.fragmentShader.slice(ink - 200, shader.fragmentShader.indexOf('#include <tonemapping_fragment>'))).not.toMatch(/texture/);
  // Alone, it declares the uniform itself.
  const own = new MeshStandardMaterial();
  patchFeet(own);
  expect(compile(own).fragmentShader.match(/uniform float agiBdTones;/g)).toHaveLength(1);
});

test('les corps du kit portent le trait du pied, les objets posés comme les murs', () => {
  const kit = new KitLibrary();
  expect(kit.bodyMaterial.userData.agiInkFeet).toBe(true);
  expect(kit.body('metal').userData.agiInkFeet).toBe(true);
  const entity = (more: Partial<Entity>) => ({ structure: undefined, mechanism: undefined, model: undefined, importedModel: undefined, shape: undefined, size: [1, 1, 1], tilt: undefined, ...more }) as Entity;
  expect(inkedFoot(entity({ structure: 'wall' }))).toBe(true);
  expect(inkedFoot(entity({ structure: 'pillar' }))).toBe(true);
  expect(inkedFoot(entity({ structure: 'floor' }))).toBe(false);
  expect(inkedFoot(entity({ structure: 'lintel' }))).toBe(false);
  expect(inkedFoot(entity({ mechanism: { type: 'door' } } as Partial<Entity>))).toBe(true);
  expect(inkedFoot(entity({ mechanism: { type: 'door' }, tilt: [90, 0] } as Partial<Entity>))).toBe(false);
  kit.dispose();
});

test('le contour s’affine au loin, sans passer sous un pixel dessiné', () => {
  const outlines = new Outlines();
  const shader = { uniforms: {} as Record<string, { value: unknown }>, vertexShader: 'void main() {\n#include <project_vertex>\n}' };
  outlines.material.onBeforeCompile(shader as never, undefined as never);
  expect(shader.vertexShader).toContain('agiInkScale(gl_Position.w)');
  outlines.setViewport(1280, 720, 720);
  expect(shader.uniforms.agiOutlineLeast!.value).toBeCloseTo(1 / OUTLINE_WIDTH, 6);
  expect(inkWidth.value).toBeCloseTo(OUTLINE_WIDTH, 6);
  // Rendered at half size: the line counts half as many drawn pixels.
  outlines.setViewport(1280, 720, 360);
  expect(inkWidth.value).toBeCloseTo(OUTLINE_WIDTH / 2, 6);
  // The scale: full near the eye, a quarter at 10 m, never under INK_FAR (thinner far away, greg).
  const scale = (depth: number) => Math.min(1, Math.max(INK_FAR, INK_FULL / depth));
  expect(scale(2)).toBe(1);
  expect(scale(10)).toBeCloseTo(0.25, 6);
  expect(scale(40)).toBe(INK_FAR);
  outlines.dispose();
});
