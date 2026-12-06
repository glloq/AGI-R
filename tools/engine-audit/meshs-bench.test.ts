/**
 * Cost of the Meshs atelier's data path (docs/49 § 19): primitives, editing commands, compilation
 * per material, diagnostics, GLB publication and re-import, undo memory — on the reference assets
 * of docs/49 § 20 (A: electrical cabinet; B: a machine of linked parts near its family budget).
 * Without WebGL nor DOM; best of several runs.
 *
 *   npm run bench:meshs   → docs/engine/data/meshs-bench.json
 *
 * Node on the development machine: times compare variants on one machine, they qualify no
 * hardware (docs/03).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { MeshEditorModel } from '../../src/apps/mesh-editor/model';
import { newMeshAsset, summarize, type MeshAsset } from '../../src/content/mesh-asset';
import { addMaterial, addMeshNode, arrayCircular, duplicateNodes, setProtected } from '../../src/content/mesh-asset-edit';
import { compileMesh } from '../../src/geometry/compile';
import { diagnose } from '../../src/geometry/diagnostics';
import { extrudeFaces, insetFaces, paintFaces } from '../../src/geometry/operations';
import { buildPrimitive, primitives, type PrimitiveId } from '../../src/geometry/primitives';
import { triangleCount } from '../../src/geometry/triangulate';
import { compileAssetGlb, editableFromGlb } from '../../src/rendering/mesh-asset/glb';

const RUNS = Number(process.env.AGI_R_BENCH_RUNS ?? 7);
const NOW = '2026-12-06T00:00:00.000Z';

class NodeFileReader {
  result: ArrayBuffer | null = null;
  onloadend: (() => void) | null = null;
  readAsArrayBuffer(blob: Blob) {
    void blob.arrayBuffer().then(buffer => { this.result = buffer; this.onloadend?.(); });
  }
}
globalThis.FileReader ??= NodeFileReader as unknown as typeof FileReader;

const best = (action: () => void) => {
  let min = Infinity;
  for (let i = 0; i < RUNS; i++) {
    const start = performance.now();
    action();
    min = Math.min(min, performance.now() - start);
  }
  return Math.round(min * 1000) / 1000;
};
const bestAsync = async (action: () => Promise<unknown>) => {
  let min = Infinity;
  for (let i = 0; i < RUNS; i++) {
    const start = performance.now();
    await action();
    min = Math.min(min, performance.now() - start);
  }
  return Math.round(min * 1000) / 1000;
};

/** A: armoire électrique — corps extrudé, porte en inset, pieds liés, voyant émissif, faces protégées. */
function cabinet(): MeshAsset {
  let asset = { ...newMeshAsset('ast-00000000000000a1', 'Armoire électrique', NOW), family: 'door' as const };
  let body = buildPrimitive('box', { w: 0.6, h: 1.6, d: 0.4 }, { color: 0x6c7a83 });
  const front = body.faces.find(face => face.verts.every(v => body.positions[v * 3 + 2]! > 0.19))!;
  body = insetFaces(body, [front.id], 0.03);
  body = extrudeFaces(body, [front.id], -0.01);
  body = paintFaces(body, [front.id], 0x4f7d5c);
  const made = addMeshNode(asset, body, 'Corps', { position: [0, 0.85, 0] });
  asset = setProtected(made.asset, made.id, [front.id], true);
  const foot = addMeshNode(asset, buildPrimitive('cylinder', { r: 0.03, h: 0.05, n: 8 }), 'Pied', { position: [-0.25, 0.025, -0.15] });
  asset = duplicateNodes(foot.asset, [foot.id], true, [0.5, 0, 0]).asset;
  const lamp = addMaterial(asset, { label: 'Voyant', color: 0x5ee07a, roughness: 0.3, metalness: 0, emissive: 0x5ee07a });
  const light = buildPrimitive('sphere', { r: 0.03, n: 8, rings: 4 });
  return addMeshNode(lamp.asset, { ...light, faces: light.faces.map(face => ({ ...face, material: lamp.index })) }, 'Voyant', { position: [0.2, 1.5, 0.23] }).asset;
}

/** B: machine — socle, roue dentée, 12 boulons liés en cercle, poulie, axe (famille « Machine »). */
function machine(): MeshAsset {
  let asset = { ...newMeshAsset('ast-00000000000000b1', 'Machine', NOW), family: 'machine' as const };
  asset = addMeshNode(asset, buildPrimitive('box', { w: 1.2, h: 0.2, d: 0.8 }), 'Socle', { position: [0, 0.1, 0] }).asset;
  asset = addMeshNode(asset, buildPrimitive('gear', {}), 'Roue', { position: [0, 0.6, 0] }).asset;
  const bolt = addMeshNode(asset, buildPrimitive('cylinder', { r: 0.02, h: 0.04, n: 6 }), 'Boulon', { position: [0.5, 0.22, 0] });
  asset = arrayCircular(bolt.asset, bolt.id, 12).asset;
  asset = addMeshNode(asset, buildPrimitive('pulley', {}), 'Poulie', { position: [0.4, 0.6, 0] }).asset;
  return addMeshNode(asset, buildPrimitive('axle', {}), 'Axe', { position: [0, 0.6, 0] }).asset;
}

it('mesure le chemin de données de l’atelier Meshs', async () => {
  const materialColor = (index: number) => [0x8fa3ad, 0x5ee07a][index] ?? 0x8fa3ad;
  const primitiveRows = (Object.keys(primitives) as PrimitiveId[]).map(id => {
    const mesh = buildPrimitive(id);
    return { id, triangles: triangleCount(mesh), buildMs: best(() => buildPrimitive(id)), compileMs: best(() => compileMesh(mesh, { materialColor })) };
  });

  const assets = [];
  for (const asset of [cabinet(), machine()]) {
    const summary = summarize(asset);
    const compiled = await compileAssetGlb(asset);
    const bytes = compiled.bytes.buffer.slice(compiled.bytes.byteOffset, compiled.bytes.byteOffset + compiled.bytes.byteLength) as ArrayBuffer;
    const stripped = { ...asset };
    assets.push({
      label: asset.label, family: asset.family, nodes: asset.nodes.length, triangles: summary.triangles, drawCalls: compiled.drawCalls, glbBytes: compiled.bytes.byteLength,
      sourceBytes: JSON.stringify(asset).length,
      summarizeMs: best(() => summarize(asset)),
      diagnoseMs: best(() => { for (const node of asset.nodes) if (node.mesh) diagnose(node.mesh); }),
      publishCompileMs: await bestAsync(() => compileAssetGlb(asset)),
      reopenMs: await bestAsync(() => editableFromGlb(bytes, 'x', 'ast-00000000000000c1', NOW)),
    });
    expect(stripped).toBeDefined();
  }

  // Undo memory: 120 edits of a 1 000-face mesh (the history's budget is 32 Mio).
  let clock = 0;
  const model = new MeshEditorModel({ newId: () => 'ast-00000000000000d1', now: () => NOW, clock: () => (clock += 1000) });
  model.addPrimitive('sphere', { r: 0.3, n: 32, rings: 16 });
  model.setMode('model');
  const id = model.selection.active!;
  const faces = model.activeMesh!.faces.length;
  globalThis.gc?.();
  const heap = process.memoryUsage().heapUsed;
  const start = performance.now();
  for (let i = 0; i < 120; i++) {
    model.selectElements(id, [model.activeMesh!.faces[i % model.activeMesh!.faces.length]!.id], []);
    model.pushPull(0.001);
  }
  const editMs = (performance.now() - start) / 120;
  globalThis.gc?.();
  const history = { faces, edits: 120, estimatedBytes: model.historyBytes, heapGrowthBytes: process.memoryUsage().heapUsed - heap, meanEditMs: Math.round(editMs * 1000) / 1000 };

  const report = { generated: 'npm run bench:meshs', date: new Date().toISOString().slice(0, 10), node: process.version, runs: RUNS, primitives: primitiveRows, assets, history };
  mkdirSync('docs/engine/data', { recursive: true });
  writeFileSync('docs/engine/data/meshs-bench.json', `${JSON.stringify(report, null, 1)}\n`);
  for (const asset of assets) expect(asset.drawCalls).toBeLessThanOrEqual(2);
  console.log(JSON.stringify({ assets, history }, null, 1));
}, 120_000);
