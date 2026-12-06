import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { Box3, Vector3, type Object3D } from 'three';
import { readGlbJson, writeGlbJson } from '../src/content/glb-json';
import { diffModel, mergeManifest, unresolved, type ModelShape } from '../src/content/model-diff';
import {
  clipTarget, eased, MODEL_ID, modelIdOf, modelManifestSchema, nodeRole, partIdOf, partTarget, type ModelManifest,
} from '../src/content/model-manifest';
import { createModelPiece, setKnownModels } from '../src/content/model-pieces';
import { createPiece } from '../src/content/pieces';
import { ROOM_SCHEMA_VERSION } from '../src/content/room';
import { migrateRoom, readRoom, roomSchema } from '../src/content/room-migrations';
import { analyseModel, findPartNode, ImportedModels, loadImportedModels, ModelRig } from '../src/rendering/imported-model';
import { modelForBlender } from '../src/rendering/model-export';
import { World } from '../src/runtime/world';

const fixture = (name: string) => {
  const bytes = readFileSync(`tests/fixtures/models/${name}`);
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
};
const ID = 'mdl-0123456789abcdef';
const room = (entities: unknown[], links: unknown[] = []) => roomSchema.parse({
  schemaVersion: ROOM_SCHEMA_VERSION, id: 'essai', title: 'Essai', spawn: [0, 0, 0], entities, links,
});

test('le manifeste valide ses budgets, ses identifiants et exige le rôle articulé pour des pièces', () => {
  expect(MODEL_ID.test(ID)).toBe(true);
  const base = { version: 1, label: 'Coffre', size: [0.6, 0.4, 0.4], center: [0, 0.2, 0] };
  expect(modelManifestSchema.parse(base).role).toBe('decor');
  const part = { id: 'couvercle', node: 'PIVOT_Couvercle', kind: 'turn', axis: 'x', travel: -100, input: 'in' };
  expect(modelManifestSchema.safeParse({ ...base, parts: [part] }).success).toBe(false);
  expect(modelManifestSchema.parse({ ...base, role: 'articulated', parts: [part] }).parts[0]!.seconds).toBe(0.4);
  expect(modelManifestSchema.safeParse({ ...base, role: 'articulated', parts: [part, { ...part, node: 'Autre' }] }).success).toBe(false);
  expect(modelManifestSchema.safeParse({ ...base, role: 'articulated', parts: [{ ...part, kind: 'slide', travel: 12 }] }).success).toBe(false);
  expect(modelManifestSchema.safeParse({ ...base, size: [11, 1, 1] }).success).toBe(false);
});

test('rôles des nœuds, identifiants de pièces, cibles et lissage déterministes', () => {
  expect(nodeRole('COL_Corps')).toBe('collider');
  expect(nodeRole('PIVOT_Couvercle')).toBe('pivot');
  expect(nodeRole('SLIDE_Tiroir')).toBe('slide');
  expect(nodeRole('INT_Poignee')).toBe('ignored');
  expect(nodeRole('LOD1_Corps')).toBe('ignored');
  expect(nodeRole('Couvercle', { agirRole: 'pivot' })).toBe('pivot');
  expect(partIdOf('PIVOT_Couvercle.001')).toBe('couvercle-001');
  expect(partIdOf('PIVOT_Été', new Set(['ete']))).toBe('ete-2');
  expect(partIdOf('PIVOT_3')).toBe('p-3');
  const turn = { kind: 'turn', input: 'value', positions: { start: 0, step: 50 } } as const;
  expect(partTarget(turn, false, 3)).toBe(1);
  expect(partTarget(turn, false, 5)).toBe(2);
  expect(partTarget({ ...turn, kind: 'slide' }, false, 5)).toBe(1);
  expect(partTarget({ kind: 'turn', input: 'in' }, true, undefined)).toBe(1);
  expect(partTarget({ kind: 'turn', input: 'value' }, true, undefined)).toBe(0);
  expect(clipTarget({ input: 'value', positions: { start: 0, step: 25 } }, false, 3)).toBe(0.5);
  expect(eased(0, 1, 10, 10, 0.4)).toBe(0);
  expect(eased(0, 1, 10, 10.2, 0.4)).toBeCloseTo(0.5);
  expect(eased(0, 1, 10, 10.4, 0.4)).toBe(1);
  expect(eased(0.3, 1, 0, 5, 0)).toBe(1);
});

test('le bloc JSON d’un GLB se relit et se réécrit sans toucher au bloc binaire', () => {
  const bytes = new Uint8Array(fixture('coffre.glb'));
  const json = readGlbJson(bytes);
  json.asset = { ...(json.asset as object), extras: { note: 'é' } };
  const written = writeGlbJson(bytes, json);
  expect(written.byteLength % 4).toBe(0);
  expect(new DataView(written.buffer).getUint32(8, true)).toBe(written.byteLength);
  expect(readGlbJson(written).asset).toMatchObject({ extras: { note: 'é' } });
  const tail = (data: Uint8Array) => data.subarray(20 + new DataView(data.buffer, data.byteOffset).getUint32(12, true));
  expect(Buffer.from(tail(written)).equals(Buffer.from(tail(bytes)))).toBe(true);
  expect(() => readGlbJson(new Uint8Array(24))).toThrow(/GLB/);
});

test('P3a : un décor simple de Blender passe les budgets et donne sa taille réelle', async () => {
  const model = await analyseModel(fixture('borne.glb'), 'borne.glb');
  try {
    expect(model.report.errors).toEqual([]);
    expect(model.report.meshes).toBe(2);
    const manifest = modelManifestSchema.parse(model.manifest);
    expect(manifest.label).toBe('borne');
    expect(manifest.role).toBe('decor');
    expect(manifest.size.map(v => Number(v.toFixed(2)))).toEqual([0.3, 0.9, 0.3]);
    expect(manifest.center[1]).toBeCloseTo(0.45);
    expect(manifest.parts).toEqual([]);
  } finally {
    model.dispose();
  }
});

test('P3b/P3c : le coffre donne ses pièces PIVOT_ et SLIDE_, sa collision COL_ et son clip', async () => {
  const model = await analyseModel(fixture('coffre.glb'), 'coffre.glb');
  try {
    const { report } = model;
    expect(report.errors).toEqual([]);
    expect(report.warnings.join(' ')).toMatch(/INT_/);
    expect(report.nodes.find(node => node.name === 'COL_Corps')?.role).toBe('collider');
    // Colliders and ignored nodes leave the visual.
    const names: string[] = [];
    model.scene.traverse(node => { names.push(node.name); });
    expect(names).not.toContain('COL_Corps');
    expect(names).not.toContain('INT_Poignee');
    const manifest = modelManifestSchema.parse(model.manifest);
    expect(manifest.role).toBe('articulated');
    expect(manifest.parts).toEqual([
      expect.objectContaining({ id: 'couvercle', node: 'PIVOT_Couvercle', kind: 'turn', axis: 'x', travel: -100 }),
      expect.objectContaining({ id: 'tiroir', node: 'SLIDE_Tiroir', kind: 'slide', axis: 'z', travel: 0.25 }),
    ]);
    expect(manifest.clips).toEqual([{ id: 'tourne', name: 'Tourne', input: 'in' }]);
    expect(report.clips[0]!.duration).toBeCloseTo(1, 1);
    expect(manifest.colliders).toHaveLength(1);
    const [box] = manifest.colliders;
    expect(box!.min[1]).toBeCloseTo(0);
    expect(box!.max[1]).toBeLessThan(1);
    // The lid opens upward around its hinge (−100° around X).
    const rig = new ModelRig(model.scene, manifest, model.animations);
    const lid = findPartNode(model.scene, { id: 'couvercle', node: 'Couvercle' })!;
    const top = (node: Object3D) => {
      model.scene.updateMatrixWorld(true);
      return new Box3().setFromObject(node).max.y;
    };
    const closed = top(lid);
    rig.pose('couvercle', 1);
    expect(top(lid)).toBeGreaterThan(closed + 0.3);
    rig.pose('couvercle', 0);
    expect(top(lid)).toBeCloseTo(closed, 5);
    const drawer = findPartNode(model.scene, { id: 'tiroir', node: 'SLIDE_Tiroir' })!;
    const front = () => {
      model.scene.updateMatrixWorld(true);
      return drawer.getWorldPosition(new Vector3()).z;
    };
    const shut = front();
    rig.pose('tiroir', 1);
    expect(front() - shut).toBeCloseTo(0.25, 5);
    rig.pose('tiroir', 0);
    rig.dispose();
  } finally {
    model.dispose();
  }
});

test('P3b/P3c : le rig suit les entrées au temps de simulation, sans horloge propre', async () => {
  const model = await analyseModel(fixture('coffre.glb'), 'coffre.glb');
  const manifest = modelManifestSchema.parse({
    ...model.manifest,
    parts: [{ id: 'couvercle', node: 'PIVOT_Couvercle', kind: 'turn', axis: 'x', travel: -100, input: 'in', seconds: 0.5 },
      { id: 'tiroir', node: 'SLIDE_Tiroir', kind: 'slide', axis: 'z', travel: 0.25, input: 'value', positions: { start: 0, step: 50 } }],
    clips: [{ id: 'tourne', name: 'Tourne', input: 'loop' }],
  });
  try {
    const rig = new ModelRig(model.scene, manifest, model.animations);
    const lid = findPartNode(model.scene, manifest.parts[0]!)!;
    const angle = () => 2 * Math.acos(Math.min(1, Math.abs(lid.quaternion.w))) * 180 / Math.PI;
    expect(rig.update(false, undefined, 0)).toEqual({ changed: false, moving: false });
    expect(rig.update(true, undefined, 1).moving).toBe(true);
    rig.update(true, undefined, 1.25);
    expect(angle()).toBeCloseTo(50, 0);
    expect(rig.update(true, undefined, 1.5)).toMatchObject({ moving: true });
    expect(angle()).toBeCloseTo(100, 0);
    // The loop runs while `in` is on, holds while off (no free clock).
    const fan = findPartNode(model.scene, { id: 'x', node: 'Ventilateur' })!;
    expect(Math.abs(fan.quaternion.x)).toBeGreaterThan(0.5);
    rig.update(false, undefined, 2);
    const held = fan.quaternion.clone();
    // The lid closes after `in` went off; the fan holds where it stopped.
    expect(rig.update(false, undefined, 3).changed).toBe(true);
    expect(rig.update(false, undefined, 9)).toEqual({ changed: false, moving: false });
    expect(fan.quaternion.equals(held)).toBe(true);
    expect(rig.update(true, undefined, 10).moving).toBe(true);
    rig.update(true, undefined, 10.25);
    expect(fan.quaternion.equals(held)).toBe(false);
    rig.update(false, undefined, 11);
    // The drawer follows the number received: step 2 → 50 % of its travel.
    const drawer = findPartNode(model.scene, manifest.parts[1]!)!;
    const z0 = drawer.position.z;
    rig.update(false, 2, 20);
    rig.update(false, 2, 21);
    expect(drawer.position.z - z0).toBeCloseTo(0.125, 5);
    rig.dispose();
  } finally {
    model.dispose();
  }
});

test('P3a : l’instance s’ajuste à la boîte de l’entité, centrée, et le rig est propre à chaque instance', async () => {
  const model = await analyseModel(fixture('coffre.glb'), 'coffre.glb');
  const manifest = modelManifestSchema.parse(model.manifest);
  const library = new ImportedModels();
  library.add(ID, model, manifest);
  try {
    const entity = createModelPiece({ entities: [] }, ID, manifest, 1, 2);
    const scaled = { ...entity, size: [1.2, 0.8, 0.8] as [number, number, number] };
    const first = library.instantiate(scaled)!;
    first.object.position.set(0, 0, 0);
    first.object.updateMatrixWorld(true);
    const bounds = new Box3().setFromObject(first.object);
    expect(bounds.getSize(new Vector3()).toArray().map(v => Number(v.toFixed(3)))).toEqual([1.2, 0.8, 0.8]);
    expect(bounds.getCenter(new Vector3()).length()).toBeLessThan(1e-6);
    expect(first.rig).toBeDefined();
    const second = library.instantiate(entity)!;
    first.rig!.pose('couvercle', 1);
    const lidOf = (object: Object3D) => findPartNode(object, manifest.parts[0]!)!;
    expect(lidOf(second.object).quaternion.equals(lidOf(first.object).quaternion)).toBe(false);
    // A decor role gets no rig; an unknown model keeps the kit.
    expect(library.instantiate({ ...entity, mechanism: undefined })!.rig).toBeUndefined();
    expect(library.instantiate({ ...entity, importedModel: 'mdl-ffffffffffffffff' })).toBeUndefined();
  } finally {
    library.dispose();
  }
});

test('P3a : chaque rôle donne une entité valide du moteur, au sol et à la taille réelle', async () => {
  const base = modelManifestSchema.parse({ version: 1, label: 'Coffre à outils', size: [0.6, 0.4, 0.4], center: [0, 0.2, 0], colliders: [{ min: [0, 0, 0], max: [1, 0.5, 1] }] });
  const roles = ['decor', 'item', 'switch', 'door', 'slider', 'lever', 'crank', 'articulated'] as const;
  const entities = roles.map((role, index) => createModelPiece({ entities: [] }, ID, { ...base, role, solid: true }, index, 0));
  const parsed = room(entities.map((entity, index) => ({ ...entity, id: `${entity.id}-${index}` })));
  expect(parsed.entities.map(entity => entity.mechanism?.type ?? 'decor')).toEqual(['decor', 'item', 'switch', 'door', 'slider', 'lever', 'crank', 'articulated']);
  expect(entities[0]!.id).toBe('coffre-a-outils-1');
  expect(entities[0]!.colliders).toHaveLength(1);
  expect(entities[0]!.position[1]).toBeCloseTo(0.2);
  expect(entities.every(entity => entity.importedModel === ID)).toBe(true);
  // The catalogue entry `model:<id>` goes through the same palette function.
  setKnownModels([{ id: ID, label: 'Coffre à outils', manifest: base }]);
  expect(createPiece({ entities: [] }, `model:${ID}`).importedModel).toBe(ID);
  setKnownModels([]);
  expect(() => createPiece({ entities: [] }, `model:${ID}`)).toThrow(/inconnu/);
});

test('schéma v19 : migration exacte depuis v18, un modèle articulé désigne un modèle importé', () => {
  const v18 = { schemaVersion: 18, id: 'ancienne', title: 'Ancienne', spawn: [0, 0, 0], entities: [{ id: 'b', label: 'B', position: [0, 0.2, 0], size: [0.4, 0.4, 0.4], color: '#808080', solid: true }], links: [] };
  // v18 → v19 and every later step only change the version number of such a document.
  expect(ROOM_SCHEMA_VERSION).toBeGreaterThanOrEqual(19);
  expect(migrateRoom(v18)).toEqual({ ...v18, schemaVersion: ROOM_SCHEMA_VERSION });
  const chest = { id: 'coffre', label: 'Coffre', position: [0, 0.2, 0], size: [0.6, 0.4, 0.4], color: '#808080', solid: true, mechanism: { type: 'articulated' } };
  expect(roomSchema.safeParse({ ...v18, schemaVersion: ROOM_SCHEMA_VERSION, entities: [chest] }).success).toBe(false);
  expect(roomSchema.safeParse({ ...v18, schemaVersion: 19, entities: [{ ...chest, importedModel: 'mdl-xyz' }] }).success).toBe(false);
  const parsed = room([{ ...chest, importedModel: ID }, { id: 'inter', label: 'Inter', position: [1, 0.2, 0], size: [0.2, 0.2, 0.2], color: '#808080', solid: false, mechanism: { type: 'switch', initial: false } },
    { id: 'levier', label: 'Levier', position: [2, 0.2, 0], size: [0.1, 0.4, 0.1], color: '#808080', solid: false, mechanism: { type: 'lever', axis: 'x', detents: [0, 0.5, 1] } }],
  [{ from: 'inter', to: 'coffre', input: 'in' }, { from: 'levier', to: 'coffre', input: 'value' }]);
  // The world gives the articulated model its yes/no and its number, like any receiver.
  const world = new World(parsed);
  expect(world.active('coffre')).toBe(false);
  expect(world.inputValue('coffre', 'value')).toBe(1);
  expect(roomSchema.safeParse({ ...parsed, links: [{ from: 'levier', to: 'coffre', input: 'in' }] }).success).toBe(false);
});

test('export pour Blender : réglages dans les extras, relus à l’import suivant sans réglage stocké', async () => {
  const first = await analyseModel(fixture('coffre.glb'), 'coffre.glb');
  const manifest = modelManifestSchema.parse({ ...first.manifest, label: 'Coffre réglé', parts: [{ ...first.manifest.parts![0]!, input: 'value', seconds: 1 }] });
  first.dispose();
  const exported = modelForBlender(fixture('coffre.glb'), manifest);
  const json = readGlbJson(exported);
  expect(json.nodes!.find(node => node.name === 'PIVOT_Couvercle')?.extras).toMatchObject({ agirPart: 'couvercle', agirRole: 'pivot', agirAxis: 'x' });
  const again = await analyseModel(exported.buffer, 'autre-nom.glb');
  try {
    const read = modelManifestSchema.parse(again.manifest);
    expect(read.label).toBe('Coffre réglé');
    expect(read.parts).toHaveLength(1);
    expect(read.parts[0]).toMatchObject({ input: 'value', seconds: 1 });
    expect(again.match.broken).toEqual([]);
  } finally {
    again.dispose();
  }
});

test('P3d : diff par identifiant puis par nom, références cassées bloquantes, fusion non destructive', () => {
  const previous: ModelManifest = modelManifestSchema.parse({
    version: 1, label: 'Coffre', size: [0.6, 0.4, 0.4], center: [0, 0.2, 0], role: 'articulated', solid: false,
    parts: [
      { id: 'couvercle', node: 'PIVOT_Couvercle', kind: 'turn', axis: 'x', travel: -100, input: 'in', seconds: 0.8 },
      { id: 'tiroir', node: 'SLIDE_Tiroir', kind: 'slide', axis: 'z', travel: 0.25, input: 'value' },
      { id: 'trappe', node: 'PIVOT_Trappe', kind: 'turn', axis: 'y', travel: 45, input: 'in' },
    ],
    clips: [{ id: 'tourne', name: 'Tourne', input: 'loop' }, { id: 'vieux', name: 'Vieux', input: 'in' }],
  });
  const shape: ModelShape = {
    nodes: [
      { name: 'Coffre', role: 'mesh' }, { name: 'PIVOT_Couvercle', role: 'pivot' },
      // Renamed in Blender, found by its stable id.
      { name: 'PIVOT_Tiroir_v2', role: 'slide', partId: 'tiroir' },
      { name: 'PIVOT_Poignee', role: 'pivot' }, { name: 'Socle', role: 'mesh' }, { name: 'COL_Corps', role: 'collider' },
    ],
    clips: ['Tourne', 'Ouvre'], size: [0.66, 0.4, 0.4], center: [0, 0.2, 0], colliders: [],
  };
  const diff = diffModel(previous, shape);
  expect(diff.kept.map(part => part.id)).toEqual(['couvercle']);
  expect(diff.renamed).toEqual([{ part: previous.parts[1], node: 'PIVOT_Tiroir_v2' }]);
  expect(diff.broken.map(part => part.id)).toEqual(['trappe']);
  expect(diff.added.map(part => part.node)).toEqual(['PIVOT_Poignee']);
  expect(diff.clipsBroken.map(clip => clip.id)).toEqual(['vieux']);
  expect(diff.clipsAdded.map(clip => clip.name)).toEqual(['Ouvre']);
  expect(diff.sizeChange).toBeCloseTo(0.1);
  expect(diff.free).toEqual(['Coffre', 'PIVOT_Poignee', 'Socle']);
  expect(unresolved(diff, {}, {})).toHaveLength(2);
  expect(() => mergeManifest(previous, shape, diff, {}, {})).toThrow(/Références cassées/);
  const merged = mergeManifest(previous, shape, diff, { trappe: 'Socle' }, { vieux: 'remove' });
  // The author's settings stay; only node names follow the new file.
  expect(merged.label).toBe('Coffre');
  expect(merged.solid).toBe(false);
  expect(merged.parts.map(part => [part.id, part.node, part.seconds])).toEqual([
    ['couvercle', 'PIVOT_Couvercle', 0.8], ['tiroir', 'PIVOT_Tiroir_v2', 0.4], ['trappe', 'Socle', 0.4], ['poignee', 'PIVOT_Poignee', 0.4],
  ]);
  expect(merged.clips.map(clip => clip.name)).toEqual(['Tourne', 'Ouvre']);
  expect(merged.size).toEqual([0.66, 0.4, 0.4]);
  const removed = mergeManifest(previous, shape, diff, { trappe: 'remove' }, { vieux: 'remove' }, false);
  expect(removed.parts.map(part => part.id)).toEqual(['couvercle', 'tiroir']);
});

test('chargement : un modèle absent ou refusé laisse le kit, les autres sont chargés et validés à nouveau', async () => {
  const bytes = fixture('borne.glb');
  const id = await modelIdOf(new Uint8Array(bytes));
  expect(MODEL_ID.test(id)).toBe(true);
  const manifest = modelManifestSchema.parse({ version: 1, label: 'Borne', size: [0.3, 0.9, 0.3], center: [0, 0.45, 0] });
  const store = new Map([[id, { bytes: new Blob([bytes]), manifest, label: 'Borne' }], ['mdl-aaaaaaaaaaaaaaaa', { bytes: new Blob([new Uint8Array(40)]), manifest, label: 'Cassé' }]]);
  const { library, missing } = await loadImportedModels([id, 'mdl-aaaaaaaaaaaaaaaa', 'mdl-bbbbbbbbbbbbbbbb'], async key => store.get(key));
  try {
    expect(library.ids).toEqual([id]);
    expect(missing.sort()).toEqual(['mdl-aaaaaaaaaaaaaaaa', 'mdl-bbbbbbbbbbbbbbbb']);
  } finally {
    library.dispose();
  }
});

/** Real Blender (AGI_R_BLENDER: `blender`, or a bpy shim, docs/37 § 8): skipped without it. */
const blender = process.env.AGI_R_BLENDER;
async function runBlender(script: string, ...args: string[]) {
  const { execFileSync } = await import('node:child_process');
  execFileSync(blender!, ['--background', '--python-exit-code', '1', '--python', script, '--', ...args], { timeout: 120_000, stdio: 'pipe' });
}
async function scratch(name: string) {
  const { mkdtempSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  return join(mkdtempSync(join(tmpdir(), 'agir-models-')), name);
}
const readBuffer = (path: string) => {
  const bytes = readFileSync(path);
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
};

test.skipIf(!blender)('Blender réel : l’addon AGI-R nomme les rôles, refuse un modèle hors budget et exporte ce que le jeu lit', { timeout: 180_000 }, async () => {
  const output = await scratch('addon.glb');
  await runBlender('tools/blender/test_addon.py', output);
  const model = await analyseModel(readBuffer(output), 'addon.glb');
  try {
    expect(model.report.errors).toEqual([]);
    expect(model.report.warnings.join(' ')).toMatch(/INT_/);
    const manifest = modelManifestSchema.parse(model.manifest);
    expect(manifest.role).toBe('articulated');
    expect(manifest.parts).toEqual([expect.objectContaining({ node: 'PIVOT_Couvercle', kind: 'turn', axis: 'x', travel: -90 })]);
    expect(manifest.colliders).toHaveLength(1);
  } finally {
    model.dispose();
  }
});

test.skipIf(!blender)('Blender réel : un modèle réglé fait l’aller-retour, sa pièce renommée est retrouvée par son identifiant', { timeout: 180_000 }, async () => {
  const first = await analyseModel(fixture('coffre.glb'), 'coffre.glb');
  const manifest = modelManifestSchema.parse({ ...first.manifest, label: 'Coffre réglé', parts: first.manifest.parts!.map(part => ({ ...part, seconds: 0.9 })) });
  first.dispose();
  const source = await scratch('coffre-agir.glb');
  const { writeFileSync } = await import('node:fs');
  writeFileSync(source, modelForBlender(fixture('coffre.glb'), manifest));
  const output = source.replace('coffre-agir.glb', 'coffre-blender.glb');
  await runBlender('tools/blender/model_roundtrip.py', source, output);
  // As « Remplacer… » does: the stored settings win, parts are matched by id, then by name.
  const back = await analyseModel(readBuffer(output), 'coffre-blender.glb', manifest);
  try {
    expect(back.report.errors).toEqual([]);
    expect(back.match.broken).toEqual([]);
    const shape: ModelShape = { nodes: back.report.nodes, clips: back.report.clips.map(clip => clip.name), size: manifest.size, center: manifest.center, colliders: [] };
    const diff = diffModel(manifest, shape);
    expect(diff.broken).toEqual([]);
    expect(diff.renamed.map(item => [item.part.id, item.node])).toEqual([['couvercle', 'Charniere_v2']]);
    const merged = mergeManifest(manifest, shape, diff, {}, {});
    expect(merged.label).toBe('Coffre réglé');
    expect(merged.parts.map(part => [part.id, part.node, part.seconds])).toEqual([['couvercle', 'Charniere_v2', 0.9], ['tiroir', 'SLIDE_Tiroir', 0.9]]);
    // The settings embedded in the file also came back from Blender (custom properties).
    const alone = await analyseModel(readBuffer(output), 'sans-reglages.glb');
    expect(modelManifestSchema.parse(alone.manifest).label).toBe('Coffre réglé');
    alone.dispose();
    const rig = new ModelRig(back.scene, merged, back.animations);
    expect(findPartNode(back.scene, merged.parts[0]!)?.name).toBe('Charniere_v2');
    rig.dispose();
  } finally {
    back.dispose();
  }
});

test('paquet de salle v2 : les modèles voyagent avec la salle, vérifiés à la lecture ; le v1 reste lu', async () => {
  const { packRoomBundle, unpackRoomBundle, toBase64 } = await import('../src/content/room-bundle');
  const manifest = modelManifestSchema.parse({ version: 1, label: 'Borne', size: [0.3, 0.9, 0.3], center: [0, 0.45, 0] });
  const parsed = room([{ id: 'borne', label: 'Borne', position: [0, 0.45, 0], size: [0.3, 0.9, 0.3], color: '#808080', solid: true, importedModel: ID }]);
  const bytes = new Uint8Array(fixture('borne.glb'));
  const unused = { id: 'mdl-ffffffffffffffff', label: 'Autre', bytes, manifest };
  const { bundle, missingModels } = packRoomBundle(parsed, [], [{ id: ID, label: 'Borne', bytes, manifest }, unused]);
  expect(bundle.version).toBe(2);
  expect(bundle.models?.map(model => model.id)).toEqual([ID]);
  expect(missingModels).toEqual([]);
  const read = unpackRoomBundle(JSON.parse(JSON.stringify(bundle)), readRoom);
  expect(read.models).toHaveLength(1);
  expect(Buffer.from(read.models[0]!.bytes).equals(Buffer.from(bytes))).toBe(true);
  expect(read.models[0]!.manifest.label).toBe('Borne');
  expect(packRoomBundle(parsed, []).missingModels).toEqual([ID]);
  // Not used by the room, not a GLB, a broken manifest: refused before anything is stored.
  expect(() => unpackRoomBundle({ ...bundle, models: [{ ...bundle.models![0]!, id: 'mdl-ffffffffffffffff' }] }, readRoom)).toThrow(/pas utilisé/);
  expect(() => unpackRoomBundle({ ...bundle, models: [{ ...bundle.models![0]!, data: toBase64(new Uint8Array(32)) }] }, readRoom)).toThrow(/GLB/);
  expect(() => unpackRoomBundle({ ...bundle, models: [{ ...bundle.models![0]!, manifest: { version: 1 } }] }, readRoom)).toThrow();
  const { models: _models, ...v1 } = bundle;
  void _models;
  expect(unpackRoomBundle({ ...v1, version: 1 }, readRoom).missingModels).toEqual([ID]);
});
