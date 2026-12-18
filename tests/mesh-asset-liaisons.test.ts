import { Box3, Vector3 } from 'three';
import { beforeAll, describe, expect, test } from 'vitest';
import { migrateMeshAsset, subtree, type MeshAsset } from '../src/content/mesh-asset';
import { bakeLimits, partAmount, partLayout, posedMatrices } from '../src/content/mesh-asset-parts';
import { modelMotions } from '../src/content/model-manifest';
import { keyModelParts, newClip, partTrack } from '../src/content/animation/edit';
import { transformPoint } from '../src/geometry/matrix';
import { analyseModel, findPartNode, ModelRig } from '../src/rendering/imported-model';
import { compileAssetGlb } from '../src/rendering/mesh-asset/glb';
import { riggedRobotArm } from '../src/rendering/mesh-asset/robot-arm-rig';
import { buildKitAsset } from '../src/rendering/kit/build';
import { loadKitAssets } from '../src/rendering/kit/decor-lots';

/** Liaisons (lots AR-1 et AR-2, docs/105): angle min/max of a moving part, the articulated workshop arm. */
beforeAll(async () => {
  class NodeFileReader {
    result: ArrayBuffer | null = null;
    onloadend: (() => void) | null = null;
    readAsArrayBuffer(blob: Blob) {
      void blob.arrayBuffer().then(buffer => {
        this.result = buffer;
        this.onloadend?.();
      });
    }
  }
  globalThis.FileReader ??= NodeFileReader as unknown as typeof FileReader;
  await loadKitAssets(['robot-arm']);
});

const NOW = '2026-12-18T00:00:00.000Z';
const buffer = (bytes: Uint8Array) => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;

/** The box of the meshes under `node`, posed as the atelier shows them. */
function posedBox(asset: MeshAsset, node: string, shares: Map<string, number>) {
  const matrices = posedMatrices(asset, shares);
  const box = new Box3();
  for (const id of subtree(asset, node)) {
    const mesh = asset.nodes.find(item => item.id === id)!.mesh;
    if (!mesh) continue;
    const matrix = matrices.get(id)!;
    for (let v = 0; v < mesh.positions.length / 3; v++) box.expandByPoint(new Vector3(...transformPoint(matrix, [mesh.positions[v * 3]!, mesh.positions[v * 3 + 1]!, mesh.positions[v * 3 + 2]!])));
  }
  return box;
}

describe('bras robotisé articulé (AR-2)', () => {
  test('les pièces du kit, accrochées en chaîne, six liaisons réglées', () => {
    const asset = riggedRobotArm('ast-00000000000000a1', NOW);
    expect(asset.config.role).toBe('articulated');
    expect(asset.config.parts.map(part => part.id)).toEqual(['tourelle', 'epaule', 'coude', 'poignet', 'pince-gauche', 'pince-droite']);
    expect(partLayout(asset).parts.map(bucket => [bucket.part.id, bucket.parent])).toEqual([
      ['tourelle', undefined], ['epaule', 'tourelle'], ['coude', 'epaule'], ['poignet', 'coude'], ['pince-gauche', 'poignet'], ['pince-droite', 'poignet'],
    ]);
    // Same triangles as the decor arm of the kit: the pieces are the kit's own.
    const triangles = asset.nodes.reduce((sum, node) => sum + (node.mesh?.faces.length ?? 0), 0);
    expect(triangles).toBeGreaterThan(0);
    const kit = buildKitAsset('robot-arm', { size: [0.6, 1.2, 0.5], color: '#e07b24' }, true);
    expect(asset.nodes.reduce((sum, node) => sum + (node.mesh ? node.mesh.positions.length : 0), 0)).toBeLessThanOrEqual(kit.body.positions.length);
    // At its modelled pose (no share asked) the arm stands where the kit draws it: on the ground.
    const all = new Box3();
    for (const node of asset.nodes.filter(item => !item.parent)) all.union(posedBox(asset, node.id, new Map()));
    expect(all.min.y).toBeCloseTo(0, 4);
    // The upper arm a third shorter than the decor's, the forearm as long (greg 2026-12-18).
    const groups = (label: string) => asset.nodes.find(node => node.label === `Liaison · ${label}`)!.position;
    const length = (v: readonly number[]) => Math.hypot(v[0]!, v[1]!, v[2]!);
    const decorUpper = Math.hypot(0.05 * 0.6 - (-0.3 + Math.min(0.12, 0.2)), 0.56 * 1.2);
    expect(length(groups('Avant-bras'))).toBeCloseTo(decorUpper * 2 / 3, 4);
    expect(length(groups('Poignet'))).toBeCloseTo(Math.hypot(0.25 * 0.6, 0.24 * 1.2), 4);
    expect(all.max.y).toBeCloseTo(0.24 * 1.2 + 0.56 * 1.2 * 2 / 3 + 1.2 * 0.036, 2);
  });
});

describe('angle min et max d’une pièce mobile (AR-1)', () => {
  test('part 0 au min, part 1 au max ; sans min, rien ne change', () => {
    expect(partAmount({ travel: 50, min: -20 }, 0)).toBe(-20);
    expect(partAmount({ travel: 50, min: -20 }, 1)).toBe(50);
    expect(partAmount({ travel: 50, min: -20 }, 0.5)).toBe(15);
    expect(partAmount({ travel: 90 }, 0.5)).toBe(45);
    const asset = riggedRobotArm('ast-00000000000000a2', NOW);
    const plain = migrateMeshAsset({ ...asset, config: { ...asset.config, parts: asset.config.parts.map(part => ({ ...part, min: undefined })) } });
    expect(bakeLimits(plain)).toBe(plain);
  });

  test('un min égal au max est refusé', () => {
    const asset = riggedRobotArm('ast-00000000000000a3', NOW);
    expect(() => migrateMeshAsset({ ...asset, config: { ...asset.config, parts: asset.config.parts.map(part => (part.id === 'coude' ? { ...part, min: part.travel } : part)) } })).toThrow(/même minimum et maximum/);
  });

  test('publié : le modèle repose au min, Animer lit les deux bouts, le rig des salles suit l’atelier', async () => {
    const asset = riggedRobotArm('ast-00000000000000a4', NOW);
    const compiled = await compileAssetGlb(asset);
    const epaule = compiled.manifest.parts.find(part => part.id === 'epaule')!;
    expect(epaule).toMatchObject({ min: -20, travel: 70 });
    const motion = modelMotions(compiled.manifest).find(item => item.id === 'epaule')!;
    expect(motion.range).toEqual({ from: -20, to: 50, unit: '°', axis: 'z' });
    expect(motion.label).toContain('de -20 à 50 °');
    // The source rides along unchanged (the author's min and max).
    const analysed = await analyseModel(buffer(compiled.bytes), 'bras.glb', compiled.manifest);
    try {
      expect(analysed.report.errors).toEqual([]);
      const rig = new ModelRig(analysed.scene, compiled.manifest, []);
      const group = asset.config.parts.find(part => part.id === 'epaule')!.node;
      // Every other part at its min, as the published model rests.
      const rest = new Map(asset.config.parts.map(part => [part.id, 0]));
      const body = new Box3().setFromObject(analysed.scene.getObjectByName('mesh')!, true);
      const bodyExpected = posedBox(asset, asset.nodes[0]!.id, rest);
      const offset = body.min.clone().sub(bodyExpected.min);
      for (const share of [0, 0.4, 1]) {
        rig.pose('epaule', share);
        analysed.scene.updateMatrixWorld(true);
        const drawn = new Box3().setFromObject(findPartNode(analysed.scene, epaule)!, true);
        const expected = posedBox(asset, group, new Map([...rest, ['epaule', share]]));
        expect(drawn.min.clone().sub(offset).distanceTo(expected.min)).toBeLessThan(1e-3);
        expect(drawn.max.clone().sub(offset).distanceTo(expected.max)).toBeLessThan(1e-3);
      }
    } finally {
      analysed.dispose();
    }
  });
});

describe('curseurs d’articulations dans Animer (AR-3)', () => {
  test('une clé par articulation, sur sa propre piste « Pièce articulée »', () => {
    const clip = newClip(undefined, 'Geste');
    const first = keyModelParts(clip, 'bras', new Map([['epaule', 1]]), 1)!;
    expect(first.tracks).toHaveLength(1);
    expect(partTrack(first, 'bras', 'epaule')).toMatchObject({ property: 'model.part', part: 'epaule', targets: ['bras'], keys: [{ t: 0, v: 0 }, { t: 1, v: 1 }] });
    // The same joint again: the same track; another joint: a track of its own; out of range: clamped.
    const second = keyModelParts(first, 'bras', new Map([['epaule', 0.5], ['coude', 2]]), 1.5)!;
    expect(second.tracks).toHaveLength(2);
    expect(partTrack(second, 'bras', 'epaule')!.keys.map(key => key.v)).toEqual([0, 1, 0.5]);
    expect(partTrack(second, 'bras', 'coude')!.keys).toEqual([{ t: 0, v: 0 }, { t: 1.5, v: 1 }]);
  });
});
