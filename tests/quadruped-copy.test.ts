import { Box3, Vector3 } from 'three';
import { beforeAll, describe, expect, test } from 'vitest';
import { COMPANION_GESTURES, COMPANION_SIZE, companionGestures } from '../src/content/companion';
import { kitAssets } from '../src/content/kit-catalog';
import { gestureKeysFor } from '../src/content/clerk-copy';
import { puppetIn } from '../src/content/puppets';
import { QUADRUPED_JOINTS } from '../src/content/kit-joints';
import type { MeshAsset } from '../src/content/mesh-asset';
import type { Entity } from '../src/content/room';
import { analyseModel, ImportedModels } from '../src/rendering/imported-model';
import { loadKitAssets } from '../src/rendering/kit/decor-lots';
import { quadrupedGestureKeys } from '../src/rendering/kit/quadruped';
import { kitRigs, type RigWork } from '../src/rendering/kit/rigs';
import { compileAssetGlb } from '../src/rendering/mesh-asset/glb';
import { quadrupedAsset } from '../src/rendering/mesh-asset/quadruped-source';

/** Lot CHIEN-2 (docs/201 § 8): the quadruped opened in Meshs with its joints; the game walks a published copy, feet on the ground. */
beforeAll(async () => {
  class NodeFileReader {
    result: ArrayBuffer | null = null;
    onloadend: (() => void) | null = null;
    readAsArrayBuffer(blob: Blob) { void blob.arrayBuffer().then(buffer => { this.result = buffer; this.onloadend?.(); }); }
  }
  globalThis.FileReader ??= NodeFileReader as unknown as typeof FileReader;
  await loadKitAssets(['quadruped']);
});
const SIZE: [number, number, number] = [0.56, 0.5, 0.56], MODEL = 'mdl-00000000000000c3';
const make = () => quadrupedAsset('ast-0123456789abcdef', '2026-12-27T00:00:00.000Z', { color: '#e9ad20', solid: true }).asset;

async function pair(asset: MeshAsset) {
  const { bytes, manifest } = await compileAssetGlb(asset);
  const model = await analyseModel(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer, 'chien.glb', manifest);
  expect(model.report.errors).toEqual([]);
  const library = new ImportedModels();
  library.add(MODEL, model, manifest);
  const entity = { id: 'chien', label: 'Chien', position: [0, 0.25, 0], size: SIZE, color: '#e9ad20', solid: true, model: 'quadruped', importedModel: MODEL } as unknown as Entity;
  const { object: holder, model: copy } = library.instantiate(entity)!;
  const spec = { size: SIZE, color: '#e9ad20', home: 0.25, takesOff: false };
  const own = kitRigs.quadruped!(spec), moved = kitRigs.quadruped!({ ...spec, model: copy });
  const boxes = (seconds: number, work?: RigWork) => {
    for (const rig of [own, moved]) rig.update(holder, seconds, work);
    holder.updateMatrixWorld(true);
    own.geometry.computeBoundingBox();
    return [own.geometry.boundingBox!.clone(), new Box3().setFromObject(holder, true).applyMatrix4(holder.matrixWorld.clone().invert())] as const;
  };
  return { manifest, holder, own, moved, boxes };
}
const same = ([kit, made]: readonly [Box3, Box3], what: string) => {
  for (const corner of ['min', 'max'] as const) expect(kit[corner].distanceTo(made[corner] as Vector3), `${what} ${corner}`).toBeLessThan(0.0015);
};
const asked = (id: (typeof companionGestures)[number], seconds: number) => ({ on: true, companion: { watch: false, robot: [0, 0, 9], gesture: { id, seconds, lasts: COMPANION_GESTURES[id].seconds } } }) as unknown as RigWork;

describe('copie du robot chien', () => {
  test('elle a la pose du kit, le suit dans ses gestes et dans sa marche', async () => {
    const { boxes, holder, manifest, own, moved } = await pair(make());
    expect(manifest.parts).toHaveLength(QUADRUPED_JOINTS.length);
    same(boxes(0), 'au repos');
    let seconds = 0;
    for (const gesture of companionGestures) for (const part of [0.2, 0.5, 0.8]) same(boxes(seconds += 1, asked(gesture, COMPANION_GESTURES[gesture].seconds * part)), `${gesture} ${part}`);
    seconds += 2;
    boxes(seconds);
    for (let k = 1; k <= 20; k++) { holder.position.z += 0.02; same(boxes(seconds + k / 30), `pas ${k}`); }
    // An animation holds a joint of both, then gives it back.
    for (const rig of [own, moved]) rig.pose!('tete-tourne', 0.9);
    seconds += 5;
    same(boxes(seconds), 'tête tenue');
    for (const rig of [own, moved]) rig.release!('tete-tourne');
    same(boxes(seconds + 1), 'tête rendue');
  });

  test('ses gestes se posent sur ses pièces, la marche comprise', async () => {
    const { manifest } = await compileAssetGlb(make());
    expect(puppetIn(manifest.parts)!.puppet.id).toBe('companion');
    for (const gesture of ['walk', ...companionGestures] as const) {
      const laid = gestureKeysFor(quadrupedGestureKeys(gesture, true), manifest);
      expect(laid).toHaveLength(QUADRUPED_JOINTS.length);
      for (const { keys } of laid) for (const [, share] of keys) expect(share >= 0 && share <= 1).toBe(true);
    }
    // Its walk ends as it starts.
    for (const { part, keys } of quadrupedGestureKeys('walk', true)) expect(keys.at(-1)![1], part).toBeCloseTo(keys[0]![1], 2);
  });

  test('sa boîte est celle du catalogue', () => expect([...COMPANION_SIZE]).toEqual([...kitAssets.quadruped.size]));

  test('une copie d’avant, sans son corps articulé, n’en est pas une', () => {
    expect(puppetIn(make().config.parts.filter(({ id }) => !id.startsWith('corps')))).toBeUndefined();
  });
});
