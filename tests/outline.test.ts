import { BoxGeometry, BufferAttribute, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, NotEqualStencilFunc, PlaneGeometry, ReplaceStencilOp } from 'three';
import { beforeAll, expect, test } from 'vitest';
import { loadAllKitAssets } from '../src/rendering/kit/decor-lots';
import type { Entity } from '../src/content/room';
import { KitLibrary, TURNING_PART } from '../src/rendering/kit/scene';

// The controls of « Actionneurs » are drawn by a decor lot (lot ACT-2): the game loads it with the room.
beforeAll(loadAllKitAssets);
import { NO_OUTLINE, OUTLINE_NORMAL, OUTLINE_WHOLE, OUTLINE_WIDTH, Outlines, outlinedEntity, outlineNormals, unionHull } from '../src/rendering/outline';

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
  const crate = entity('caisse', { model: 'cargo-crate', position: [1, 0.5, 0] });
  for (const structure of ['wall', 'floor', 'ceiling', 'lintel', 'pillar'] as const) expect(outlinedEntity({ ...crate, structure })).toBe(false);
  expect(outlinedEntity(crate)).toBe(true);
  expect(outlinedEntity({ ...crate, structure: 'door' })).toBe(true);
  // Bare masonry (a plain block, as the walls of the rooms older than the plan): no outline;
  // the same block with a mechanism is an object again.
  expect(outlinedEntity(entity('cloison', {}))).toBe(false);
  // A block that names an imported model (Blender or the mesh workshop) is an object.
  expect(outlinedEntity(entity('statue', { importedModel: 'statue' }))).toBe(true);
  expect(outlinedEntity(entity('bloc', { mechanism: { type: 'push-block' } as Entity['mechanism'] }))).toBe(true);
  expect(outlinedEntity(entity('marquage', { mechanism: { type: 'decal' } as Entity['mechanism'] }))).toBe(false);
  const kit = new KitLibrary();
  const meshes = kit.buildStatic([
    entity('mur', { structure: 'wall', position: [0, 1.5, -2], size: [4, 3, 0.2] }),
    crate,
  ]);
  // Same material, two batches: the wall keeps apart so that it can stay without outline.
  expect(meshes).toHaveLength(2);
  expect(meshes.filter(mesh => mesh.userData[NO_OUTLINE])).toHaveLength(1);
  const outlines = new Outlines();
  const scene = new Group().add(...meshes);
  const [hull] = outlines.decor(scene, [{ key: 'caisse', batches: meshes }]);
  expect(outlines.hulls).toBe(1);
  // The hull holds the crate only, not the wall.
  const batch = meshes.find(mesh => !mesh.userData[NO_OUTLINE])!;
  expect(hull!.geometry.getAttribute('position').count).toBe(batch.geometry.getAttribute('position').count);
  // A decor built again replaces its hull.
  expect(outlines.decor(scene, [{ key: 'caisse', batches: meshes }])[0]).not.toBe(hull);
  expect(outlines.hulls).toBe(1);
  expect(hullsOf(scene as unknown as Mesh)).toHaveLength(1);
  outlines.dispose();
  kit.dispose();
});

test('un objet du kit n’a qu’une coque pour son corps et son voyant ; tout le décor fixe n’en a qu’une', () => {
  const kit = new KitLibrary();
  const button = { id: 'bouton', label: 'Bouton', position: [0, 0.5, 0], size: [0.3, 0.3, 0.3], color: '#e0a030', solid: true, mechanism: { type: 'switch', initial: false } } as unknown as Entity;
  const { object } = kit.instantiate(button);
  const parts = object.children.filter(child => (child as Mesh).isMesh) as Mesh[];
  expect(parts.length).toBe(2);
  expect(object.userData[OUTLINE_WHOLE]).toBe(true);
  const outlines = new Outlines();
  outlines.add(object);
  outlines.add(object);
  // One hull for both parts, under the group: one draw call instead of two.
  expect(outlines.hulls).toBe(1);
  const [hull] = hullsOf(object as unknown as Mesh);
  expect(hull!.geometry.getAttribute('position').count).toBe(parts.reduce((sum, mesh) => sum + mesh.geometry.getAttribute('position').count, 0));
  expect(parts.flatMap(hullsOf)).toHaveLength(0);
  // The same parts again (a second button of the same size): the hull geometry is shared.
  const twin = kit.instantiate({ ...button, id: 'bouton-2' }).object;
  outlines.add(twin);
  expect(hullsOf(twin as unknown as Mesh)[0]!.geometry).toBe(hull!.geometry);
  // One part fading out hides the hull of the whole object.
  const worn = parts[0]!.material as MeshStandardMaterial;
  parts[0]!.material = new MeshStandardMaterial({ transparent: true });
  expect(hull!.visible).toBe(false);
  parts[0]!.material = worn;
  expect(hull!.visible).toBe(true);
  outlines.dispose();
  kit.dispose();
});

test('la coque commune soude deux matières d’une même boîte', () => {
  // Two halves of a box in two meshes (two materials): alone, each would open at the seam.
  const box = new BoxGeometry(1, 1, 1).toNonIndexed();
  const half = (from: number, to: number) => {
    const geometry = new BoxGeometry(1, 1, 1).toNonIndexed();
    geometry.setAttribute('position', new BufferAttribute((box.getAttribute('position').array as Float32Array).slice(from * 9, to * 9), 3));
    geometry.deleteAttribute('normal');
    geometry.deleteAttribute('uv');
    return new Mesh(geometry, new MeshStandardMaterial());
  };
  const union = unionHull([half(0, 6), half(6, 12)]);
  const normals = union.getAttribute(OUTLINE_NORMAL);
  expect(normals.count).toBe(36);
  for (let vertex = 0; vertex < normals.count; vertex++) expect(Math.abs(normals.getX(vertex))).toBeCloseTo(1 / Math.sqrt(3), 1);
});

test('RENDU-1 : un assemblage écrit son numéro dans le stencil, sa coque n’est tracée qu’ailleurs', () => {
  const kit = new KitLibrary();
  const crate = { id: 'caisse', label: 'Caisse', position: [0, 0.5, 0], size: [0.6, 0.6, 0.6], color: '#a07040', solid: true, model: 'cargo-crate' } as unknown as Entity;
  const one = kit.instantiate(crate).object;
  const two = kit.instantiate({ ...crate, id: 'caisse-2' }).object;
  const other = kit.instantiate({ ...crate, id: 'caisse-3' }).object;
  const outlines = new Outlines();
  outlines.add(one, 'assembly:pile-1');
  outlines.add(two, 'assembly:pile-1');
  outlines.add(other, 'caisse-3');
  const hullOf = (object: typeof one) => {
    let found: Mesh | undefined;
    object.traverse(node => { if (node.userData.agirOutlineHull) found = node as Mesh; });
    return found!;
  };
  const idOf = (object: typeof one) => hullOf(object).userData.agirInkId as number;
  // Same assembly, same number; another object, another one.
  expect(idOf(one)).toBe(idOf(two));
  expect(idOf(other)).not.toBe(idOf(one));
  // A body draws its number (stencil set for its draw only: the material is shared).
  let body!: Mesh;
  one.traverse(node => { if ((node as Mesh).isMesh && !node.userData.agirOutlineHull && !body) body = node as Mesh; });
  const material = body.material as MeshStandardMaterial;
  body.onBeforeRender(null as never, null as never, null as never, body.geometry, material, null as never);
  expect(material.stencilWrite).toBe(true);
  expect(material.stencilRef).toBe(idOf(one));
  expect(material.stencilZPass).toBe(ReplaceStencilOp);
  body.onAfterRender(null as never, null as never, null as never, body.geometry, material, null as never);
  expect(material.stencilWrite).toBe(false);
  // The hull is drawn where the stencil differs from its number, and writes nothing.
  const hull = hullOf(other);
  hull.onBeforeRender(null as never, null as never, null as never, hull.geometry, outlines.material, null as never);
  expect(outlines.material.stencilFunc).toBe(NotEqualStencilFunc);
  expect(outlines.material.stencilRef).toBe(idOf(other));
  expect(outlines.material.stencilWriteMask).toBe(0);
  outlines.dispose();
  kit.dispose();
});

test('un levier (lot ACT-2) : sa poignée tourne seule et porte sa propre coque ; la platine et le voyant en partagent une', () => {
  const kit = new KitLibrary();
  const lever = { id: 'levier', label: 'Levier', position: [0, 0.9, 0], size: [0.16, 0.36, 0.16], color: '#d84a3a', solid: false, mechanism: { type: 'lever', axis: 'x', detents: [-0.6, 0, 0.6] } } as unknown as Entity;
  const { object } = kit.instantiate(lever);
  const handle = object.userData[TURNING_PART] as Mesh;
  expect(handle.isMesh).toBe(true);
  expect(object.children.filter(child => (child as Mesh).isMesh)).toHaveLength(3);
  expect(object.userData[OUTLINE_WHOLE]).toBe(true);
  const outlines = new Outlines();
  outlines.add(object);
  // The handle's hull hangs under the handle: it turns with it. Plate and light share one hull.
  expect(handle.children.length).toBe(1);
  let meshes = 0;
  object.traverse(node => { if ((node as Mesh).isMesh) meshes++; });
  expect(meshes).toBe(5);
  outlines.dispose();
  // Posed as decor (no axis), the same model is one piece again.
  const still = kit.instantiate({ ...lever, id: 'levier-2', model: 'wall-lever', mechanism: undefined } as unknown as Entity).object;
  expect(still.userData[TURNING_PART]).toBeUndefined();
  expect(still.children.filter(child => (child as Mesh).isMesh)).toHaveLength(1);
  kit.dispose();
});

test('a wall wipes the number of the prop it hides: the line of a prop in front of it is whole (TRAIT-1)', () => {
  const outlines = new Outlines();
  const wall = new Mesh(new BoxGeometry(), new MeshStandardMaterial());
  wall.userData[NO_OUTLINE] = true;
  const film = new Mesh(new PlaneGeometry(), new MeshStandardMaterial({ transparent: true }));
  const sticker = new Mesh(new PlaneGeometry(), new MeshStandardMaterial({ polygonOffset: true }));
  const none = wall.onBeforeRender;
  outlines.shell([wall, film, sticker]);
  const draw = (mesh: Mesh) => mesh.onBeforeRender(...([undefined, undefined, undefined, mesh.geometry, mesh.material] as unknown as Parameters<Mesh['onBeforeRender']>));
  draw(wall);
  const material = wall.material as MeshStandardMaterial;
  expect([material.stencilWrite, material.stencilRef, material.stencilZPass]).toEqual([true, 0, ReplaceStencilOp]);
  // What lies on an object leaves the number of that object.
  expect([film.onBeforeRender, sticker.onBeforeRender]).toEqual([none, none]);
});
