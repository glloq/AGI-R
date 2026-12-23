import { BoxGeometry, MeshStandardMaterial } from 'three';
import { expect, test } from 'vitest';
import { bdTones, patchTones } from '../src/rendering/bd-tones';
import { FOOT, FOOT_ITEMS, INK_FAR, INK_FULL, RIM, SHADE, ceilingsOf, edgeShade, footOf, inkWidth, patchFeet, rimCuts, rimOf, setFoot, shellOf, splitBands } from '../src/rendering/ink-feet';
import { KitLibrary } from '../src/rendering/kit/scene';
import { OUTLINE_WIDTH, Outlines, inkedFoot, outlinable, outlinedEntity } from '../src/rendering/outline';
import { meshSchema } from '../src/content/mesh-config';
import { subdivide } from '../src/rendering/subdivide';
import { surfacePatches } from '../src/rendering/surfaces/patches';
import type { Entity } from '../src/content/room';

const FRAGMENT = '#include <common>\nvoid main() {\n#include <aomap_fragment>\nvec3 totalDiffuse = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse;\n#include <tonemapping_fragment>\n}';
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
    expect(foot.itemSize).toBe(FOOT_ITEMS);
    expect([foot.getY(i), foot.getZ(i), foot.getW(i)]).toEqual([0, 0, 0]);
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
  // Foot and the edge distances of GR-7: all linear on the face, all interpolated exactly.
  const feet = Array.from({ length: 6 }, (_, v) => [positions[v * 3 + 1]! + 1, 3 - positions[v * 3 + 1]! + RIM, positions[v * 3]! + RIM, 4 - positions[v * 3]! + RIM]).flat();
  const cut = subdivide({ positions, normals, colors, uvs: [], feet }, 1);
  expect(cut.feet!.length).toBe(cut.positions.length / 3 * FOOT_ITEMS);
  for (let i = 0; i < cut.positions.length / 3; i++) {
    const [x, y] = [cut.positions[i * 3]!, cut.positions[i * 3 + 1]!];
    expect(cut.feet!.slice(i * 4, i * 4 + 4).map(value => +value.toFixed(6))).toEqual([y + 1, 3 - y + RIM, x + RIM, 4 - x + RIM].map(value => +value.toFixed(6)));
  }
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
  expect(shader.vertexShader).toContain(`attribute vec4 ${FOOT};`);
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
  // GR-6: an author takes the outline away from one object (a puzzle piece): no hull, no foot line.
  const hidden = entity({ mechanism: { type: 'door' }, mesh: { outline: false } } as Partial<Entity>);
  expect(outlinedEntity(hidden)).toBe(false);
  expect(inkedFoot(hidden)).toBe(false);
  expect(outlinable(hidden)).toBe(true);
  expect(meshSchema.parse({ outline: false })).toEqual({ outline: false });
  expect(() => meshSchema.parse({ outline: true })).toThrow();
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

/** The inner face of a wall along x, at z = `z`, from `a` to `b`, 3 m high (outward normal +z). */
const face = (a: number, b: number, z = 0.1) => [a, 0, z, b, 0, z, b, 3, z, a, 0, z, b, 3, z, a, 3, z];
const wall = (min: [number, number, number], max: [number, number, number]) => ({ structure: 'wall' as const, position: min.map((value, axis) => (value + max[axis]!) / 2) as [number, number, number], size: min.map((value, axis) => max[axis]! - value) as [number, number, number] });

test('angles de la pièce (GR-7) : le trait est au coin visible, pas dans le mur voisin', () => {
  // A wall along x (z from -0.1 to 0.1), a wall across its west end (x from -0.1 to 0.1), going in front.
  const shell = shellOf([wall([-0.1, 0, -0.1], [6, 3, 0.1]), wall([-0.1, 0, -0.1], [0.1, 3, 5])]);
  const rim = rimOf(face(-0.1, 6), [0, 0, 1], shell);
  // Vertex 0: x = -0.1, inside the wall across: its start distance is negative (hidden), linear.
  expect(rim[1]! - RIM).toBeCloseTo(-0.2, 6);
  // Vertex 1: x = 6, the free east end: 5.9 m from the corner (x = 0.1); the free end is an edge of
  // the wall and takes its line too (RENDU-1b): 0 at the end, 6.1 m away at the west vertex.
  expect(rim[4]! - RIM).toBeCloseTo(5.9, 6);
  expect(rim[5]! - RIM).toBeCloseTo(0, 6);
  expect(rim[2]! - RIM).toBeCloseTo(6.1, 6);
  // Under the ceiling: 3 m below the top at the floor, 0 at the top.
  expect(rim[0]! - RIM).toBeCloseTo(3, 6);
  expect(rim[6]! - RIM).toBeCloseTo(0, 6);
});

test('angles (GR-7) : deux segments dans le même plan continuent le mur, sans trait au joint', () => {
  const shell = shellOf([wall([0, 0, -0.1], [4, 3, 0.1]), wall([4, 0, -0.1], [8, 3, 0.1])]);
  const rim = rimOf(face(0, 4), [0, 0, 1], shell);
  // The joint at x = 4 takes no line: the wall goes on, as high, in the same plane.
  expect(rim[2]).toBe(0);
  expect(rim[5]).toBe(0);
  // The free start at x = 0 (the side of an opening) is an edge: its line (RENDU-1b, greg).
  expect(rim[1]! - RIM).toBeCloseTo(0, 6);
  expect(rim[4]! - RIM).toBeCloseTo(4, 6);
  // Beside a lower piece over a doorway (a lintel), the side of the doorway takes its line too.
  const lintel = shellOf([wall([0, 0, -0.1], [4, 3, 0.1]), wall([4, 2.2, -0.1], [5, 3, 0.1])]);
  expect(rimOf(face(0, 4), [0, 0, 1], lintel)[5]! - RIM).toBeCloseTo(0, 6);
  // The far side of the doorway, a wall from x = 5: its start at x = 5 as well.
  const far = shellOf([wall([0, 0, -0.1], [4, 3, 0.1]), wall([4, 2.2, -0.1], [5, 3, 0.1]), wall([5, 0, -0.1], [9, 3, 0.1])]);
  expect(rimOf(face(5, 9), [0, 0, 1], far)[1]! - RIM).toBeCloseTo(0, 6);
  // The piece over the doorway, between both sides: no vertical line (the walls go on at its ends).
  const over = rimOf([4, 2.2, 0.1, 5, 2.2, 0.1, 5, 3, 0.1, 4, 2.2, 0.1, 5, 3, 0.1, 4, 3, 0.1], [0, 0, 1], far);
  expect(over.filter((_, index) => index % 3 !== 0).every(value => value === 0)).toBe(true);
});

test('angles (GR-7) : un mur qui bute contre l’extrémité d’une face en fait un coin', () => {
  // A wall along x from 0 to 4; a wall across, from x = 4 to 4.2, standing in front of the face.
  const shell = shellOf([wall([0, 0, -0.1], [4, 3, 0.1]), wall([4, 0, -0.1], [4.2, 3, 5])]);
  const rim = rimOf(face(0, 4), [0, 0, 1], shell);
  expect(rim[1]! - RIM).toBeCloseTo(0, 6);
  expect(rim[2]! - RIM).toBeCloseTo(4, 6);
  expect(rim[5]! - RIM).toBeCloseTo(0, 6);
});

test('angles (GR-7) : les faces étroites et horizontales n’ont pas de trait vertical', () => {
  // The end of a wall, 0.2 m wide: the line under the ceiling only.
  const end = rimOf([0, 0, -0.1, 0, 0, 0.1, 0, 3, 0.1], [-1, 0, 0], []);
  expect(end[0]).toBeGreaterThan(2);
  expect([end[1], end[2]]).toEqual([0, 0]);
  // The top of a wall: nothing.
  expect(rimOf([0, 3, 0, 4, 3, 0, 4, 3, 1], [0, 1, 0], []).every(value => value === 0)).toBe(true);
});

test('angles (GR-7) : les faces peintes d’un mur portent leurs coins là où il touche ses voisins', () => {
  const walls = [wall([-0.1, 0, -0.1], [6, 3, 0.1]), wall([-0.1, 0, -0.1], [0.1, 3, 5])].map(item => ({ ...item, surface: { material: 'concrete' } }));
  const shell = shellOf(walls);
  const south = surfacePatches(walls[0]!).find(patch => patch.face === 'south')!;
  const world = south.positions.map((value, index) => value + walls[0]!.position[index % 3]!);
  const rim = rimOf(world, south.normals.slice(0, 3), shell);
  // Every vertex: the corner at x = 0.1 (start); the free end at x = 6 its edge (RENDU-1b).
  for (let v = 0; v < world.length / 3; v++) {
    expect(rim[v * 3 + 1]! - RIM).toBeCloseTo(world[v * 3]! - 0.1, 6);
    expect(rim[v * 3 + 2]! - RIM).toBeCloseTo(6 - world[v * 3]!, 6);
  }
});

test('côtés des portes (RENDU-1b) : le trait du côté de la porte s’arrête sous le linteau', () => {
  // A wall from x = 0 to 4, a doorway from 4 to 5 under a lintel (2.2 m to 3 m), a wall from x = 5.
  const shell = shellOf([
    wall([0, 0, -0.1], [4, 3, 0.1]), wall([5, 0, -0.1], [9, 3, 0.1]),
    { ...wall([4, 2.2, -0.1], [5, 3, 0.1]), structure: 'lintel' as const },
  ]);
  expect(shell).toHaveLength(3);
  // The face of the first wall is cut at the lintel's underside only.
  expect(rimCuts(face(0, 4), [0, 0, 1], shell)).toEqual([2.2]);
  // A frame (a lintel with colliders) is no part of the shell.
  expect(shellOf([{ ...wall([4, 0, -0.2], [5, 2.4, 0.2]), structure: 'lintel', colliders: [{ min: [0, 0, 0], max: [1, 1, 1] }] }])).toHaveLength(0);
  const uvs = [0, 0, 4, 0, 4, 3, 0, 0, 4, 3, 0, 3];
  const [below, above] = splitBands(face(0, 4), uvs, [0, 0, 1], [2.2]);
  expect(below!.positions.filter((_, index) => index % 3 === 1)).toEqual([0, 0, 2.2, 0, 2.2, 2.2]);
  expect(above!.positions.filter((_, index) => index % 3 === 1)).toEqual([2.2, 2.2, 3, 2.2, 3, 3]);
  // The texture keeps its place: v follows the height.
  expect(below!.uvs[5]).toBeCloseTo(2.2, 6);
  expect(above!.uvs[1]).toBeCloseTo(2.2, 6);
  // Below: the side of the doorway (x = 4) takes its line; above, the lintel goes on: none.
  const low = rimOf(below!.positions, [0, 0, 1], shell, 3);
  expect(low[5]! - RIM).toBeCloseTo(0, 6);
  expect(low[2]! - RIM).toBeCloseTo(4, 6);
  // The line under the ceiling stays measured from the ceiling, not from the cut.
  expect(low[6]! - RIM).toBeCloseTo(0.8, 6);
  const high = rimOf(above!.positions, [0, 0, 1], shell, 3);
  expect(high.filter((_, index) => index % 3 === 2).every(value => value === 0)).toBe(true);
});

test('coins ombrés (COINS-1) : un vrai coin prend l’ombre, le côté d’une porte garde son seul trait', () => {
  const shade = { foot: true, top: true, corners: true };
  const shell = shellOf([wall([-0.1, 0, -0.1], [6, 3, 0.1]), wall([-0.1, 0, -0.1], [0.1, 3, 5])]);
  const rim = rimOf(face(-0.1, 6), [0, 0, 1], shell, undefined, shade);
  // The corner at x = 0.1, and the ceiling: shaded. The free end at x = 6: its line only.
  expect(rim[4]! - SHADE).toBeCloseTo(5.9, 6);
  expect(rim[3]! - SHADE).toBeCloseTo(3, 6);
  expect(rim[5]! - RIM).toBeCloseTo(0, 6);
  // Without a ceiling over it, the top of the wall keeps its line only.
  expect(rimOf(face(-0.1, 6), [0, 0, 1], shell, undefined, { ...shade, top: false })[3]! - RIM).toBeCloseTo(3, 6);
});

test('coins ombrés (COINS-1) : le plafond compte s’il est posé sur le mur, les murs bas n’ont pas d’ombre', () => {
  const tall = wall([0, 0, 0], [4, 3, 0.2]);
  const slab = { structure: 'ceiling' as const, position: [2, 3.1, 2] as [number, number, number], size: [4, 0.2, 4] as [number, number, number] };
  expect(edgeShade(tall, true, ceilingsOf([tall, slab]))).toEqual({ foot: true, top: true, corners: true });
  expect(edgeShade(tall, true, ceilingsOf([tall]))?.top).toBe(false);
  expect(edgeShade(tall, true, [{ ...slab, position: [20, 3.1, 2] }])?.top).toBe(false);
  expect(edgeShade(wall([0, 0, 0], [4, 0.6, 0.05]), true, [slab])).toBeUndefined();
  expect(edgeShade({ ...wall([1, 2.2, 0], [2, 3, 0.2]), structure: 'lintel' }, false, [slab])).toEqual({ foot: false, top: true, corners: true });
});

test('coins ombrés (COINS-1) : dans la lumière reçue, sans texture, sur les surfaces de la pièce seulement', () => {
  const plain = new MeshStandardMaterial();
  patchFeet(plain);
  expect(compile(plain).fragmentShader).not.toContain('agiCorner');
  const surface = new MeshStandardMaterial();
  patchFeet(surface, true);
  expect(surface.customProgramCacheKey()).not.toBe(plain.customProgramCacheKey());
  const { fragmentShader } = compile(surface);
  const at = fragmentShader.indexOf('float agiCorner');
  expect(at).toBeGreaterThan(fragmentShader.indexOf('#include <aomap_fragment>'));
  expect(fragmentShader.slice(at, at + 400)).toContain('reflectedLight.directDiffuse *= agiCorner');
  expect(fragmentShader.slice(at, at + 400)).not.toMatch(/texture/);
});
