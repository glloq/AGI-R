import { Box3, Matrix4, Vector3 } from 'three';
import { beforeAll, describe, expect, test } from 'vitest';
import { kitAssets } from '../src/content/kit-catalog';
import { MOVING_MACHINES } from '../src/content/moving-machines';
import { clipShares, clipDuration, posedMatrices } from '../src/content/mesh-asset-parts';
import { summarize, worldMatrix, type MeshAsset } from '../src/content/mesh-asset';
import type { Entity } from '../src/content/room';
import { analyseModel, ImportedModels } from '../src/rendering/imported-model';
import { buildKitAsset } from '../src/rendering/kit/build';
import { loadKitAssets } from '../src/rendering/kit/decor-lots';
import { kitRigs } from '../src/rendering/kit/rigs';
import { compileAssetGlb } from '../src/rendering/mesh-asset/glb';
import { machineAsset } from '../src/rendering/mesh-asset/machine-source';

/** MESHS-9 (docs/169): the machines and robots of the kit open in Meshs in parts that move as in the game. */
beforeAll(async () => {
  class NodeFileReader {
    result: ArrayBuffer | null = null;
    onloadend: (() => void) | null = null;
    readAsArrayBuffer(blob: Blob) {
      void blob.arrayBuffer().then(buffer => { this.result = buffer; this.onloadend?.(); });
    }
  }
  globalThis.FileReader ??= NodeFileReader as unknown as typeof FileReader;
  await loadKitAssets([...MOVING_MACHINES]);
});

const NOW = '2026-12-23T00:00:00.000Z';
const ID = 'ast-0123456789abcdef';
const make = (id: (typeof MOVING_MACHINES)[number], size?: number[]) => machineAsset(id, ID, NOW, { color: '#5b8bb0', solid: true, ...(size ? { size } : {}) }).asset;

function box(asset: MeshAsset, matrices: ReadonlyMap<string, number[]>) {
  const out = new Box3(), point = new Vector3(), matrix = new Matrix4();
  for (const node of asset.nodes) {
    if (!node.mesh) continue;
    matrix.fromArray(matrices.get(node.id)!);
    for (const v of new Set(node.mesh.faces.flatMap(face => face.verts))) out.expandByPoint(point.fromArray(node.mesh.positions, v * 3).applyMatrix4(matrix));
  }
  return out;
}
const close = (a: Box3, b: Box3, within: number) => {
  for (const side of ['min', 'max'] as const) a[side].toArray().forEach((value, k) => expect(Math.abs(value - b[side].toArray()[k]!), `${side} ${'xyz'[k]!}`).toBeLessThan(within));
};

describe('machines et robots du kit dans Meshs', () => {
  // CLERK and the Z-PET have gestures in place of a cycle: tests/clerk-copy.test.ts, tests/z-pet-copy.test.ts.
  test.each(MOVING_MACHINES.filter(id => id !== 'clerk-station' && id !== 'z-pet'))('%s : la pose de repos est celle du kit, chaque pièce bouge', id => {
    for (const size of [[...kitAssets[id].size], kitAssets[id].size.map((value, k) => value * [1.5, 1.2, 1.1][k]!)]) {
      const asset = make(id, size);
      const { body } = buildKitAsset(id, { size: size as [number, number, number], color: '#5b8bb0' });
      const still = new Box3().setFromArray(body.positions).translate(new Vector3(0, size[1]! / 2, 0));
      const rest = box(asset, new Map(asset.nodes.map(node => [node.id, worldMatrix(asset, node.id)])));
      if (id !== 'check-gantry') close(rest, still, 0.004);
      const [clip] = asset.config.clips;
      expect(clip!.parts).toHaveLength(asset.config.parts.length);
      expect(asset.config.parts.length).toBeGreaterThan(0);
      // A part the cycle leaves alone (the head of the quadruped, CHIEN-1) only moves by hand, from where it is modelled.
      clip!.parts.forEach((_, k) => asset.config.parts[k]!.rest === 'model' || expect(Math.max(...clip!.keys.map(key => key.shares[k]!)) - Math.min(...clip!.keys.map(key => key.shares[k]!))).toBeGreaterThan(0.2));
      if (clip!.input === 'loop') {
        // Its end is its start: whole turns, or the same place.
        const [first, last] = [0, clipDuration(clip!)].map(time => box(asset, posedMatrices(asset, clipShares(clip!, time))));
        close(first!, last!, 0.002);
      }
      expect(summarize(asset).size.every(value => value < 10)).toBe(true);
    }
  });

  test('la presse suit le vérin du jeu', () => {
    const asset = make('cube-press');
    const [clip] = asset.config.clips, [part] = asset.config.parts;
    const rig = kitRigs['cube-press']!({ size: [1.4, 2.3, 1.4], color: '#5b8bb0', home: 1.15, takesOff: false });
    expect(rig).toBeDefined();
    rig.dispose();
    expect(part).toMatchObject({ kind: 'slide', axis: 'y' });
    expect(part!.travel).toBeCloseTo(-0.35, 4);
    // Down at 48 % of its cycle, the jaws and the gates shut around the piece.
    expect(asset.config.parts.map(({ id }) => id)).toEqual(['verin', 'machoire-arriere', 'machoire-avant', 'porte-entree', 'porte-sortie']);
    for (const { id } of asset.config.parts) expect(clipShares(clip!, clipDuration(clip!) * 0.48).get(id)).toBeCloseTo(1, 1);
    expect(clipShares(clip!, clipDuration(clip!) * 0.48).get('verin')).toBeCloseTo(1, 4);
  });

  test('la main du bras pend toujours droite et descend sur les pièces', () => {
    for (const id of ['stacker-arm', 'fork-arm'] as const) {
      const asset = make(id);
      const [clip] = asset.config.clips;
      const hand = asset.nodes.find(node => node.label === 'Main')!;
      const heights: number[] = [];
      for (const key of clip!.keys) {
        const matrix = posedMatrices(asset, clipShares(clip!, key.at)).get(hand.id)!;
        expect(matrix[5]).toBeCloseTo(1, 3);
        heights.push(matrix[13]!);
      }
      expect(Math.max(...heights) - Math.min(...heights)).toBeGreaterThan(0.4);
    }
  });

  test('publiée, une machine de ligne suit son travail, sans tourner seule', async () => {
    const { bytes, manifest } = await compileAssetGlb(make('cube-press'));
    const buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    const model = await analyseModel(buffer, 'presse.glb', manifest);
    expect(model.report.errors).toEqual([]);
    const library = new ImportedModels();
    library.add('mdl-0000000000000001', model, manifest);
    const entity = { id: 'press', label: 'Presse', position: [0, 1.15, 0], size: [1.4, 2.3, 1.4], color: '#d0492f', solid: true, importedModel: 'mdl-0000000000000001', mechanism: { type: 'part-station', seconds: 2 } } as unknown as Entity;
    const { rig } = library.instantiate(entity)!;
    expect(rig).toBeDefined();
    expect(rig!.update(true, undefined, 5, {}).moving).toBe(false);
    expect(rig!.describe()).toBe('cycle=0.00');
    expect(rig!.update(true, undefined, 6, { share: 0.5 }).changed).toBe(true);
    expect(rig!.describe()).toBe('cycle=0.50');
    library.dispose();
  });
});
