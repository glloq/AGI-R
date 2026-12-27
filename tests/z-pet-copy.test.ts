import { Box3, Vector3 } from 'three';
import { beforeAll, expect, test } from 'vitest';
import { entityMotions, gestureKeysFor } from '../src/content/clerk-copy';
import { zPetGestureKeys } from '../src/content/z-pet-gestures';
import type { Entity } from '../src/content/room';
import { analyseModel, ImportedModels } from '../src/rendering/imported-model';
import { loadKitAssets } from '../src/rendering/kit/decor-lots';
import { kitRigs, type RigWork } from '../src/rendering/kit/rigs';
import { compileAssetGlb } from '../src/rendering/mesh-asset/glb';
import { zPetAsset } from '../src/rendering/mesh-asset/z-pet-source';

/** Lot Z-PET-1 (docs/199): the toy opened in Meshs with its joints; a published copy is moved by the game as its own. */
beforeAll(async () => {
  class NodeFileReader {
    result: ArrayBuffer | null = null;
    onloadend: (() => void) | null = null;
    readAsArrayBuffer(blob: Blob) { void blob.arrayBuffer().then(buffer => { this.result = buffer; this.onloadend?.(); }); }
  }
  globalThis.FileReader ??= NodeFileReader as unknown as typeof FileReader;
  await loadKitAssets(['z-pet']);
});
const SIZE: [number, number, number] = [0.3624, 0.3048, 0.227], MODEL = 'mdl-00000000000000c2';

test('sa copie a la pose et la taille du kit, et suit ses gestes point par point', async () => {
  const { asset } = zPetAsset('ast-0123456789abcdef', '2026-12-27T00:00:00.000Z', { color: '#465267', solid: true });
  expect(asset.config.parts).toHaveLength(12);
  const { bytes, manifest } = await compileAssetGlb(asset);
  const model = await analyseModel(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer, 'z-pet.glb', manifest);
  expect(model.report.errors).toEqual([]);
  const library = new ImportedModels();
  library.add(MODEL, model, manifest);
  const entity = { id: 'pet', label: 'Z-PET', position: [0, 0.1524, 0], size: SIZE, color: '#465267', solid: true, model: 'z-pet', importedModel: MODEL, mechanism: { type: 'z-pet', range: 2 } } as unknown as Entity;
  const { object, model: copy } = library.instantiate(entity)!;
  const spec = { size: SIZE, color: '#465267', home: 0.1524, takesOff: false };
  const own = kitRigs['z-pet']!(spec), moved = kitRigs['z-pet']!({ ...spec, model: copy });
  const boxes = (seconds: number, pet: object) => {
    const work = { on: true, pet: { awake: true, near: false, robot: [0, 0, 9], far: false, hidden: false, still: true, ...pet } } as RigWork;
    for (const rig of [own, moved]) rig.update(object, seconds, work);
    object.updateMatrixWorld(true);
    own.geometry.computeBoundingBox();
    // Both seen in the frame of the object.
    return [own.geometry.boundingBox!.clone(), new Box3().setFromObject(object, true).applyMatrix4(object.matrixWorld.clone().invert())] as const;
  };
  let seconds = 1;
  for (const pet of [{}, { gesture: { id: 'joy', seconds: 0.4 } }, { gesture: { id: 'tired', seconds: 0.95 } }, { gesture: { id: 'surprise', seconds: 0.25 } }, { gesture: { id: 'laugh', seconds: 0.62 } }]) {
    const [kit, made] = boxes(seconds += 1, pet);
    for (const corner of ['min', 'max'] as const) expect(kit[corner].distanceTo(made[corner] as Vector3), JSON.stringify(pet)).toBeLessThan(0.0015);
  }
  // « Animer » lists its joints by their names, and lays the gestures on its parts.
  expect(entityMotions(entity, manifest)!.filter(motion => motion.kind === 'part').map(motion => motion.id)).toContain('regard-cote');
  const laid = gestureKeysFor(zPetGestureKeys('joy'), manifest);
  expect(laid).toHaveLength(8);
  expect(laid.every(track => track.keys.every(([, share]) => share >= 0 && share <= 1))).toBe(true);
});
