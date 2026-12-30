import { Box3, Object3D } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { entityMotions } from '../src/content/clerk-copy';
import type { Entity } from '../src/content/room';
import { analyseModel, ImportedModels } from '../src/rendering/imported-model';
import { loadKitAssets } from '../src/rendering/kit/decor-lots';
import { kitRigs } from '../src/rendering/kit/rigs';
import { compileAssetGlb } from '../src/rendering/mesh-asset/glb';
import { machineAsset } from '../src/rendering/mesh-asset/machine-source';

/** ROBOTS-6 (docs/238 § 10): a mobile robot opened in Meshs and published keeps its animated body and its wheels. */
beforeAll(async () => {
  class NodeFileReader {
    result: ArrayBuffer | null = null;
    onloadend: (() => void) | null = null;
    readAsArrayBuffer(blob: Blob) { void blob.arrayBuffer().then(buffer => { this.result = buffer; this.onloadend?.(); }); }
  }
  globalThis.FileReader ??= NodeFileReader as unknown as typeof FileReader;
  await loadKitAssets(['agv', 'robot-vacuum', 'drone', 'pallet-agv', 'pallet-truck']);
});
const SIZES = { agv: [0.6, 0.2, 0.6], 'robot-vacuum': [0.34, 0.09, 0.34], drone: [0.56, 0.16, 0.56], 'pallet-agv': [1.2, 0.3, 0.8], 'pallet-truck': [1, 1.2, 1.6] } as const;
const copyOf = async (id: keyof typeof SIZES) => {
  const size = [...SIZES[id]] as [number, number, number], MODEL = 'mdl-00000000000000c4';
  const { bytes, manifest } = await compileAssetGlb(machineAsset(id, 'ast-0123456789abcdef', '2026-12-30T00:00:00.000Z', { size, color: '#e9ad20', solid: true }).asset);
  const analysed = await analyseModel(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer, 'copie.glb', manifest);
  expect(analysed.report.errors).toEqual([]);
  const library = new ImportedModels();
  library.add(MODEL, analysed, manifest);
  const entity = { id: 'r', label: 'R', position: [0, size[1] / 2, 0], size, color: '#e9ad20', solid: true, model: id, importedModel: MODEL } as unknown as Entity;
  const { object, model, rig } = library.instantiate(entity)!;
  const walker = kitRigs[id]!({ size, color: '#e9ad20', home: size[1] / 2, takesOff: false, model: model! });
  const box = () => { object.updateMatrixWorld(true); return new Box3().setFromObject(object, true); };
  return { entity, manifest, object, walker, rig, box, size };
};

describe('la copie d’un robot mobile faite dans Meshs', () => {
  it.each(Object.keys(SIZES) as (keyof typeof SIZES)[])('%s : une animation penche et lève son corps, le bas au sol, puis le rend', async id => {
    const { entity, manifest, object, walker, box, size } = await copyOf(id);
    expect(entityMotions(entity, manifest)!.map(motion => motion.id)).toEqual(expect.arrayContaining(['corps-monte', 'corps-cabre', 'corps-penche', 'corps-tourne', ...manifest.parts.map(part => part.id)]));
    walker.update(object, 0);
    const rest = box();
    walker.pose!('corps-monte', 0.6);
    walker.update(object, 0);
    expect(box().min.y - rest.min.y).toBeCloseTo(0.3, 2);
    walker.release!('corps-monte');
    walker.pose!('corps-cabre', 0.75);
    walker.update(object, 0);
    const tilted = box();
    expect(tilted.max.y - tilted.min.y).toBeGreaterThan(rest.max.y - rest.min.y + 0.04);
    // Nothing under the floor, but for the corners of a box a little wider than what it holds.
    expect(tilted.min.y).toBeGreaterThan(-size[1] / 2 - 0.02);
    walker.release!('corps-cabre');
    walker.update(object, 0);
    expect(box().min.distanceTo(rest.min)).toBeLessThan(1e-3);
  });

  it('ses roues tournent quand il avance, et se tiennent quand une animation les prend', async () => {
    const { object, walker, rig } = await copyOf('agv');
    const says = () => rig!.describe();
    walker.update(object, 0);
    const before = says();
    object.position.z += 0.05;
    expect(walker.update(object, 0.1)).toBe(true);
    const rolled = says();
    expect(rolled).not.toBe(before);
    expect(walker.update(object, 0.2)).toBe(false);
    const id = rolled.split('=')[0]!;
    walker.pose!(id, 0.25);
    object.position.z += 0.05;
    walker.update(object, 0.3);
    expect(says()).toContain(`${id}=0.25`);
  });

  it('un drone pique du nez en avançant, se redresse à l’arrêt et se repose à plat', async () => {
    const { object, walker, box, size } = await copyOf('drone');
    const height = () => { const { min, max } = box(); return max.y - min.y; };
    let seconds = 0;
    const fly = (steps: number, ahead: number, up = 0) => { for (let k = 0; k < steps; k++) { object.position.z += ahead; object.position.y += up; walker.update(object, seconds += 0.05); } };
    fly(1, 0);
    const flat = height();
    fly(60, 0.05);
    // 1 m/s: 0.28 rad over half a metre.
    expect(height()).toBeGreaterThan(flat + 0.08);
    const nose = new Box3().setFromObject(object, true);
    expect(nose.min.y).toBeGreaterThan(object.position.y - size[1] / 2 - 0.12);
    fly(80, 0);
    expect(height()).toBeCloseTo(flat, 2);
  });

  it('un modèle sans pièce mobile penche aussi', () => {
    const body = new Object3D(), walker = kitRigs.agv!({ size: [0.6, 0.2, 0.6], color: '#ffffff', home: 0.1, takesOff: false, model: { matrix: body.matrix.clone(), body, parts: [], pose: () => undefined } });
    walker.pose!('corps-penche', 1);
    expect(walker.update(body, 0)).toBe(true);
    expect(body.matrix.elements[1]).not.toBe(0);
  });
});
