import { BoxGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry } from 'three';
import { expect, test } from 'vitest';
import type { Entity } from '../src/content/room';
import { KitLibrary } from '../src/rendering/kit/scene';
import { NO_OUTLINE, OUTLINE_NORMAL, OUTLINE_WIDTH, Outlines, outlinedEntity, outlineNormals } from '../src/rendering/outline';

const hullsOf = (mesh: Mesh) => mesh.children.filter(child => child.userData.agirOutlineHull) as Mesh[];

test('les normales de contour ferment la coque : un coin de boîte pousse en diagonale', () => {
  // A box holds three vertices per corner, one per face: each must leave along the same diagonal.
  const box = new BoxGeometry(1, 2, 3);
  const normals = outlineNormals(box);
  expect(normals.count).toBe(box.getAttribute('position').count);
  expect(normals.normalized).toBe(true);
  const position = box.getAttribute('position');
  for (let vertex = 0; vertex < normals.count; vertex++) {
    const expected = [position.getX(vertex), position.getY(vertex), position.getZ(vertex)].map(value => Math.sign(value) / Math.sqrt(3));
    expect(normals.getX(vertex)).toBeCloseTo(expected[0]!, 1);
    expect(normals.getY(vertex)).toBeCloseTo(expected[1]!, 1);
    expect(normals.getZ(vertex)).toBeCloseTo(expected[2]!, 1);
  }
  // Without an index the result is the same: the weld works on positions.
  const flat = box.toNonIndexed();
  const again = outlineNormals(flat);
  for (let vertex = 0; vertex < again.count; vertex++) expect(Math.abs(again.getX(vertex))).toBeCloseTo(1 / Math.sqrt(3), 1);
});

test('chaque objet éclairé et opaque reçoit une coque, une seule, sur sa propre géométrie', () => {
  const outlines = new Outlines();
  const body = new Mesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial());
  const glass = new Mesh(new BoxGeometry(1, 1, 1), new MeshStandardMaterial({ transparent: true, opacity: 0.4 }));
  const screen = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial());
  const wall = new Mesh(new BoxGeometry(4, 3, 0.2), new MeshStandardMaterial());
  wall.userData[NO_OUTLINE] = true;
  const root = new Group().add(body, glass, screen, wall);
  outlines.add(root);
  outlines.add(root);
  expect(outlines.hulls).toBe(1);
  const [hull] = hullsOf(body);
  expect(hull!.geometry).toBe(body.geometry);
  expect(hull!.material).toBe(outlines.material);
  expect(body.geometry.getAttribute(OUTLINE_NORMAL)).toBeDefined();
  expect([glass, screen, wall].flatMap(hullsOf)).toHaveLength(0);
  // A hull is neither picked nor a shadow caster, whatever the view sets by walking its objects.
  root.traverse(node => { node.castShadow = true; });
  expect(hull!.castShadow).toBe(false);
  // An object that turns transparent (fade-out) loses its hull for as long as it is.
  expect(hull!.visible).toBe(true);
  (body.material as MeshStandardMaterial).transparent = true;
  expect(hull!.visible).toBe(false);
  (body.material as MeshStandardMaterial).transparent = false;
  // The shader warm-up compiles the object without its hull, and finds it back afterwards.
  expect(outlines.without(body, () => body.children.length)).toBe(0);
  expect(hullsOf(body)).toHaveLength(1);
  // One switch for the whole view.
  outlines.material.visible = false;
  expect((hullsOf(body)[0]!.material as MeshBasicMaterial).visible).toBe(false);
  outlines.dispose();
});

test('la largeur du trait suit la hauteur de l’image et ne passe jamais sous un pixel dessiné', () => {
  const outlines = new Outlines();
  const shader = { uniforms: {} as Record<string, { value: { x: number; y: number } }>, vertexShader: 'void main() {\n#include <project_vertex>\n}' };
  outlines.material.onBeforeCompile(shader as never, undefined as never);
  expect(shader.vertexShader).toContain(`attribute vec3 ${OUTLINE_NORMAL};`);
  const pixel = shader.uniforms.agiOutlinePixel!.value;
  outlines.setViewport(1280, 720, 720);
  // The width is given for a picture 720 pixels high: in clip space, twice the share of the picture.
  expect(pixel.y).toBeCloseTo(2 * OUTLINE_WIDTH / 720, 6);
  expect(pixel.x).toBeCloseTo(2 * OUTLINE_WIDTH / 1280, 6);
  // A picture drawn at a tenth of its size: one drawn pixel is 10 CSS pixels.
  outlines.setViewport(1280, 720, 72);
  expect(pixel.y).toBeCloseTo(2 * 10 / 720, 6);
  outlines.dispose();
});

test('la coque de la salle n’a pas de contour, les objets en ont un', () => {
  const entity = (id: string, extra: Partial<Entity>): Entity =>
    ({ id, label: id, position: [0, 0.5, 0], size: [1, 1, 1], color: '#888888', solid: true, ...extra }) as Entity;
  for (const structure of ['wall', 'floor', 'ceiling', 'lintel'] as const) expect(outlinedEntity({ structure })).toBe(false);
  for (const structure of ['door', 'pillar', undefined] as const) expect(outlinedEntity({ structure })).toBe(true);
  const kit = new KitLibrary();
  const meshes = kit.buildStatic([
    entity('mur', { structure: 'wall', position: [0, 1.5, -2], size: [4, 3, 0.2] }),
    entity('caisse', { model: 'block', position: [1, 0.5, 0] }),
  ]);
  // Same material, two batches: the wall keeps apart so that it can stay without outline.
  expect(meshes).toHaveLength(2);
  expect(meshes.filter(mesh => mesh.userData[NO_OUTLINE])).toHaveLength(1);
  const outlines = new Outlines();
  for (const mesh of meshes) outlines.add(mesh);
  expect(outlines.hulls).toBe(1);
  outlines.dispose();
  kit.dispose();
});
