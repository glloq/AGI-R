import { readFileSync } from 'node:fs';
import { Matrix4, Object3D, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { describe, expect, test } from 'vitest';
import { subtree } from '../src/content/mesh-asset';
import { partLayout, posedMatrices } from '../src/content/mesh-asset-parts';
import { transformPoint } from '../src/geometry/matrix';
import { prefabLibrary } from '../src/content/prefabs';
import { EQUIPMENT } from '../src/content/equipment';
import { catalogFamilies } from '../src/content/catalog-sections';
import { ROBOT_ARM_MODEL } from '../src/content/bundled-models';
import { riggedYellowArm } from '../src/rendering/mesh-asset/bundled-arm-rig';

/** Lot BRAS-JAUNE (greg 2026-12-21): the yellow arm of the animations, in Construire and in Meshs. */
const NOW = '2026-12-21T00:00:00.000Z';
const file = () => { const bytes = readFileSync('public/robot/agi-r-bras.glb'); return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer; };

describe('bras robotique jaune (BRAS-JAUNE)', () => {
  test('dans Meshs : six liaisons en chaîne, les ids du jeu, les pièces à leur place', async () => {
    const asset = await riggedYellowArm(file(), 'ast-00000000000000c1', NOW);
    expect(asset.config.role).toBe('articulated');
    expect(partLayout(asset).parts.map(bucket => [bucket.part.id, bucket.parent])).toEqual([
      ['base', undefined], ['epaule', 'base'], ['coude', 'epaule'], ['poignet', 'coude'], ['pince-gauche', 'poignet'], ['pince-droite', 'poignet'],
    ]);
    for (const part of asset.config.parts) expect(part.min).toBeLessThan(part.travel);
    // At its modelled pose, each piece is where the file draws it (world bounds of each mesh compared).
    const gltf = await new GLTFLoader().parseAsync(file(), '');
    gltf.scene.updateMatrixWorld(true);
    const matrices = posedMatrices(asset, new Map());
    const labels = ['Socle', 'Base', 'Épaule', 'Coude', 'Poignet', 'Doigt gauche', 'Doigt droit'];
    expect(asset.nodes.filter(node => node.mesh)).toHaveLength(14);
    let checked = 0;
    gltf.scene.traverse((object: Object3D) => {
      const index = ['base', 'pivot_base', 'pivot_epaule', 'pivot_coude', 'pivot_poignet', 'pince_gauche', 'pince_droite'].indexOf(object.name);
      if (index < 0) return;
      const node = asset.nodes.find(item => item.mesh && item.label.replace(/ \d$/, '') === labels[index])!;
      const expected = new Vector3().applyMatrix4(new Matrix4().copy(object.matrixWorld));
      const got = transformPoint(matrices.get(node.id)!, [0, 0, 0]);
      expect(got[0]).toBeCloseTo(expected.x, 4);
      expect(got[1]).toBeCloseTo(expected.y, 4);
      expect(got[2]).toBeCloseTo(expected.z, 4);
      const far = new Vector3(0, 0.3, 0).applyMatrix4(object.matrixWorld);
      const farGot = transformPoint(matrices.get(node.id)!, [0, 0.3, 0]);
      expect(farGot[0]).toBeCloseTo(far.x, 4);
      expect(farGot[1]).toBeCloseTo(far.y, 4);
      checked++;
    });
    expect(checked).toBe(7);
    expect(subtree(asset, asset.nodes[0]!.id)).toHaveLength(asset.nodes.length);
  });

  test('dans Construire : seul dans Outils › Industrie et dans Assemblages › Ateliers', () => {
    const arm = prefabLibrary['robot-arm']!;
    expect(arm.entities).toHaveLength(1);
    expect(arm.entities[0]!.importedModel).toBe(ROBOT_ARM_MODEL);
    expect(arm.entities[0]!.mechanism?.type).toBe('articulated');
    expect(EQUIPMENT.industry.models.map(model => model.value)).toContain('prefab:robot-arm');
    const items = catalogFamilies.flatMap(family => family.sections.flatMap(section => section.items.flatMap(item => typeof item === 'string' ? [item] : [...item])));
    expect(items.filter(item => item === 'prefab:robot-arm')).toHaveLength(1);
  });
});
