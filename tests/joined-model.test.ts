import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { BoxGeometry, Group, Mesh, MeshStandardMaterial, Object3D, SkinnedMesh, Vector3, type BufferGeometry } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { modelManifestSchema } from '../src/content/model-manifest';
import { ROOM_SCHEMA_VERSION, type Entity } from '../src/content/room';
import { roomSchema } from '../src/content/room-migrations';
import { staticEntity } from '../src/content/static-entity';
import { ImportedModels, type AnalysedModel } from '../src/rendering/imported-model';
import { joinPieces } from '../src/rendering/joined-model';
import { KitLibrary } from '../src/rendering/kit/scene';
import { OUTLINE_NORMAL, Outlines } from '../src/rendering/outline';
import { BETA_ROBOT_FILE, BetaRobot } from '../src/rendering/robot-beta';
import { RobotPart } from '../src/rendering/robot-skin';

// Lot DESSINS-1 (docs/141) : mêmes triangles aux mêmes places, en moins de dessins.

const entity = (over: Record<string, unknown>) => roomSchema.parse({
  schemaVersion: ROOM_SCHEMA_VERSION, id: 'essai', title: 'Essai', spawn: [0, 0, 0], links: [],
  entities: [{ id: 'objet', label: 'Objet', position: [1, 0.5, 2], size: [1, 1, 1], color: '#8899aa', solid: true, ...over }],
}).entities[0] as Entity;

/** An arm: a base in two colours, a shoulder that turns, a clamp that slides at its end, a plate left alone (textured or not). */
function arm() {
  const paint = (color: number) => new MeshStandardMaterial({ color, roughness: 0.85 });
  const piece = (name: string, color: number, [x, y, z]: [number, number, number]) => {
    const mesh = new Mesh(new BoxGeometry(0.2, 0.3, 0.1), paint(color));
    mesh.name = name;
    mesh.position.set(x, y, z);
    return mesh;
  };
  const scene = new Group();
  const shoulder = piece('PIVOT_epaule', 0x3355ff, [0, 0.4, 0]);
  const clamp = new Object3D();
  clamp.name = 'SLIDE_pince';
  clamp.position.set(0, 0.35, 0);
  clamp.add(piece('pince', 0x22aa44, [0.05, 0, 0]));
  shoulder.add(clamp);
  const glass = piece('vitre', 0xffffff, [0.3, 0, 0]);
  glass.material.transparent = true;
  scene.add(piece('base', 0x222222, [0, 0, 0]), piece('socle', 0xffcc00, [0, -0.1, 0]), shoulder, glass);
  return scene;
}
const manifest = modelManifestSchema.parse({
  version: 1, label: 'Bras', size: [1, 1, 1], center: [0, 0, 0], role: 'articulated',
  parts: [
    { id: 'epaule', node: 'PIVOT_epaule', kind: 'turn', axis: 'z', travel: 90, input: 'in' },
    { id: 'pince', node: 'SLIDE_pince', kind: 'slide', axis: 'y', travel: 0.2, input: 'in' },
  ],
});

/** Every corner drawn under `root`, in the world. */
function corners(root: Object3D) {
  root.updateMatrixWorld(true);
  const points: string[] = [];
  const point = new Vector3();
  root.traverse(node => {
    const mesh = node as Mesh;
    if (!mesh.isMesh) return;
    const index = mesh.geometry.index;
    for (let i = 0; i < (index?.count ?? mesh.geometry.attributes.position!.count); i++) {
      mesh.getVertexPosition(index?.getX(i) ?? i, point).applyMatrix4(mesh.matrixWorld);
      points.push(point.toArray().map(value => (Math.round(value * 1e4) / 1e4 + 0).toFixed(4)).join(','));
    }
  });
  return points.sort();
}
const meshes = (root: Object3D) => {
  const found: Mesh[] = [];
  root.traverse(node => { if ((node as Mesh).isMesh) found.push(node as Mesh); });
  return found;
};
const library = (scene: Group) => {
  const models = new ImportedModels();
  models.add('mdl-0123456789abcdef', { scene, animations: [] } as unknown as AnalysedModel, manifest);
  return models;
};

test('un modèle articulé se dessine en un maillage qui suit ses articulations, sans changer de place', () => {
  const placed = entity({ importedModel: 'mdl-0123456789abcdef', mechanism: { type: 'articulated' }, size: [2, 1, 1] });
  const { object, rig } = library(arm()).instantiate(placed)!;
  // Quatre pièces de couleurs différentes ensemble ; la vitre transparente reste seule.
  expect(meshes(object)).toHaveLength(2);
  const joined = meshes(object).find(mesh => mesh instanceof SkinnedMesh)!;
  expect(joined.geometry.getAttribute('color')).toBeDefined();
  for (const share of [0, 0.4, 1]) {
    rig!.pose('epaule', share);
    rig!.pose('pince', share);
    // Le même modèle, pièce par pièce, dans la même pose.
    const apart = arm();
    apart.scale.set(2, 1, 1);
    apart.getObjectByName('PIVOT_epaule')!.rotation.z = share * Math.PI / 2;
    apart.getObjectByName('SLIDE_pince')!.position.y += share * 0.2;
    expect(corners(object)).toEqual(corners(apart));
    // La sphère qui décide si le modèle est à l'écran le contient dans toutes les poses.
    const point = new Vector3();
    for (let i = 0; i < joined.geometry.attributes.position!.count; i++) expect((joined as SkinnedMesh).boundingSphere!.containsPoint(joined.getVertexPosition(i, point))).toBe(true);
  }
  // Un seul contour, sur les mêmes os.
  const outlines = new Outlines();
  outlines.add(object, 'bras');
  const hull = joined.children[0] as SkinnedMesh;
  expect(outlines.hulls).toBe(1);
  expect(hull.isSkinnedMesh).toBe(true);
  expect(hull.skeleton).toBe((joined as SkinnedMesh).skeleton);
  // Sa coque porte le jumeau du matériau de contour (lot OPTIM-IMAGE), montré et caché avec lui.
  expect(hull.material).toBe(outlines.joined);
  expect(outlines.joined).not.toBe(outlines.material);
  expect(outlines.joined.customProgramCacheKey()).toBe(outlines.material.customProgramCacheKey());
  outlines.material.visible = false;
  expect(outlines.joined.visible).toBe(false);
  outlines.joined.visible = true;
  expect(outlines.material.visible).toBe(true);
  rig!.dispose();
});

test('deux copies d’un modèle partagent leur géométrie et bougent chacune pour soi', () => {
  const models = library(arm());
  const placed = entity({ importedModel: 'mdl-0123456789abcdef', mechanism: { type: 'articulated' } });
  const [a, b] = [models.instantiate(placed)!, models.instantiate(placed)!];
  const rest = corners(b.object);
  a.rig!.pose('epaule', 1);
  expect(corners(b.object)).toEqual(rest);
  expect(corners(a.object)).not.toEqual(rest);
  const skin = (root: Object3D) => meshes(root).find(mesh => mesh instanceof SkinnedMesh)!;
  expect(skin(a.object).geometry).toBe(skin(b.object).geometry);
});

test('ce qui ne peut pas se dessiner ensemble reste à part : grain, marque de voyant, pièce étirée sous une articulation', () => {
  const grained = arm();
  for (const mesh of meshes(grained)) (mesh.material as MeshStandardMaterial).userData.agirMaterialGrain = { pattern: 'x' };
  expect(joinPieces(grained, [])).toEqual([]);
  const marked = arm();
  for (const mesh of meshes(marked)) mesh.userData.agirIndicator = true;
  expect(joinPieces(marked, [])).toEqual([]);
  const stretched = arm();
  const shoulder = stretched.getObjectByName('PIVOT_epaule')!;
  shoulder.scale.set(1, 2, 1);
  expect(joinPieces(stretched, [{ node: shoulder, travel: 0 }])).toEqual([]);
  expect(meshes(stretched)).toHaveLength(5);
});

test('R-01 : le corps et les chenilles en deux maillages, chaque sommet suit sa pièce dans tous les modes', async () => {
  const bytes = readFileSync(`public/${BETA_ROBOT_FILE}`);
  const gltf = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
  const robot = new BetaRobot(gltf.scene);
  const skins = meshes(robot.group).filter((mesh): mesh is SkinnedMesh => mesh instanceof SkinnedMesh);
  expect(skins).toHaveLength(2);
  const parts: RobotPart[] = [];
  robot.group.traverse(node => { if (node instanceof RobotPart) parts.push(node); });
  // Nine from the model, and the neck's second tube (RIG-15).
  expect(parts).toHaveLength(10);
  for (const mode of ['compact', 'tall', 'humanoid'] as const) {
    robot.mode(mode);
    robot.snap();
    robot.group.updateMatrixWorld(true);
    const at = (place: Vector3) => place.toArray().map(value => (Math.round(value * 1e4) / 1e4 + 0).toFixed(4)).join(',');
    const point = new Vector3();
    const expected = parts.flatMap(part => Array.from({ length: part.geometry.attributes.position!.count }, (_, i) => at(point.fromBufferAttribute(part.geometry.attributes.position!, i).applyMatrix4(part.matrixWorld))));
    const drawn = skins.flatMap(skin => Array.from({ length: skin.geometry.attributes.position!.count }, (_, i) => at(skin.getVertexPosition(i, point).applyMatrix4(skin.matrixWorld))));
    expect(drawn.sort()).toEqual(expected.sort());
    for (const skin of skins) for (let i = 0; i < skin.geometry.attributes.position!.count; i++) expect(skin.boundingSphere!.containsPoint(skin.getVertexPosition(i, point))).toBe(true);
  }
  // Le contour : un par maillage ; les yeux, dans celui de la tête, n'en ont pas.
  const outlines = new Outlines();
  outlines.add(robot.group, 'robot');
  expect(outlines.hulls).toBe(2);
  expect(skins.every(skin => skin.geometry.getAttribute(OUTLINE_NORMAL))).toBe(true);
  // Lot OPTIM-IMAGE : aucun matériau n'habille deux sortes de maillage (à os, instancié, simple).
  // Three.js garde un programme par matériau : porté par deux sortes, il en change à chaque image.
  const kinds = new Map<unknown, Set<string>>();
  robot.group.traverse(node => {
    const mesh = node as Mesh;
    if (!mesh.isMesh) return;
    const kind = mesh instanceof SkinnedMesh ? 'os' : (mesh as { isInstancedMesh?: boolean }).isInstancedMesh ? 'instances' : 'simple';
    for (const material of [mesh.material].flat()) kinds.set(material, (kinds.get(material) ?? new Set()).add(kind));
  });
  expect([...kinds.values()].filter(set => set.size > 1)).toEqual([]);
  expect([...kinds.values()].some(set => set.has('instances'))).toBe(true);
  robot.dispose();
});

test('un objet du kit posé en biais rejoint le décor fixe, à la même place que seul', () => {
  const carton = entity({ model: 'cardboard-box', size: [0.4, 0.3, 0.3], angle: 25, yaw: 1 });
  expect(staticEntity(carton)).toBe(true);
  // Une boîte peinte garde ses motifs dans le repère de la salle : elle reste seule.
  expect(staticEntity({ ...carton, model: undefined, finish: 'industrial-wall' } as Entity)).toBe(false);
  const kit = new KitLibrary();
  const alone = kit.instantiate(carton).object;
  alone.position.set(...carton.position);
  alone.rotation.y += carton.angle! * Math.PI / 180;
  const merged = new Group();
  merged.add(...kit.buildStatic([carton]));
  expect(corners(merged)).toEqual(corners(alone));
  const normals = (root: Object3D) => meshes(root).flatMap(mesh => {
    const normal = (mesh.geometry as BufferGeometry).getAttribute('normal');
    return Array.from({ length: normal.count }, (_, i) => new Vector3().fromBufferAttribute(normal, i).transformDirection(mesh.matrixWorld).toArray().map(value => (Math.round(value * 1e3) / 1e3 + 0).toFixed(3)).join(','));
  }).sort();
  expect(normals(merged)).toEqual(normals(alone));
  kit.dispose();
});
